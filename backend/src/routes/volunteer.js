import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../db.js';
import { asyncHandler, conflict, forbidden, HttpError, notFound } from '../utils/errors.js';
import { idParam, validate } from '../utils/validate.js';
import { authenticate, requireRole } from '../middleware/auth.js';
import { notify } from '../utils/audit.js';
import { CONSENT_FIELDS, CONSENT_PURPOSES } from '../utils/consent.js';
import { presentAssociation, withJobCounts } from '../utils/present.js';

const router = Router();
const vol = [authenticate, requireRole('VOLUNTEER')];
const key = (userId, assocId) => `${userId}:${assocId}`;

/* ---------------- Profil ---------------- */
const tagList = z.array(z.string().trim().min(1).max(60)).max(30).default([]);
const profileSchema = z.object({
  firstName: z.string().trim().min(1, 'Ad zorunludur.').max(80),
  lastName: z.string().trim().min(1, 'Soyad zorunludur.').max(80),
  phone: z.string().trim().max(30).regex(/^[0-9+()\-\s]*$/, 'Telefon numarası geçersiz.').optional().nullable(),
  city: z.string().trim().max(80).optional().nullable(),
  profession: z.string().trim().max(120).optional().nullable(),
  skills: tagList,
  interests: tagList,
});

router.get('/me/profile', ...vol, asyncHandler(async (req, res) => {
  const user = await prisma.user.findUnique({ where: { id: req.user.id }, include: { profile: true } });
  res.json({ data: { email: user.email, ...user.profile } });
}));

router.put('/me/profile', ...vol, validate(profileSchema), asyncHandler(async (req, res) => {
  const d = req.valid.body;
  const profile = await prisma.volunteerProfile.upsert({
    where: { userId: req.user.id },
    update: d,
    create: { userId: req.user.id, ...d },
  });
  res.json({ data: profile });
}));

/* ---------------- Paylaşım izinleri ---------------- */
const consentSchema = z.object({
  items: z.array(z.object({
    field: z.enum(CONSENT_FIELDS),
    purpose: z.enum(CONSENT_PURPOSES),
    associationId: z.number().int().positive().nullable().optional(),
    granted: z.boolean(),
  })).min(1).max(100),
});

router.get('/me/consents', ...vol, asyncHandler(async (req, res) => {
  const [rows, logs] = await Promise.all([
    prisma.profileConsent.findMany({ where: { userId: req.user.id }, include: { association: { select: { id: true, name: true } } } }),
    prisma.consentLog.findMany({ where: { userId: req.user.id }, orderBy: { createdAt: 'desc' }, take: 50 }),
  ]);
  res.json({ data: { fields: CONSENT_FIELDS, purposes: CONSENT_PURPOSES, consents: rows, history: logs } });
}));

router.put('/me/consents', ...vol, validate(consentSchema), asyncHandler(async (req, res) => {
  const { items } = req.valid.body;
  const assocIds = [...new Set(items.map((i) => i.associationId).filter(Boolean))];
  if (assocIds.length) {
    const found = await prisma.association.count({ where: { id: { in: assocIds } } });
    if (found !== assocIds.length) throw notFound('Dernek bulunamadı.');
  }
  await prisma.$transaction(async (tx) => {
    for (const it of items) {
      const scopeKey = it.associationId ? String(it.associationId) : 'ALL';
      await tx.profileConsent.upsert({
        where: { userId_field_purpose_scopeKey: { userId: req.user.id, field: it.field, purpose: it.purpose, scopeKey } },
        update: { granted: it.granted },
        create: { userId: req.user.id, field: it.field, purpose: it.purpose, scopeKey, associationId: it.associationId ?? null, granted: it.granted },
      });
      await tx.consentLog.create({ data: { userId: req.user.id, field: it.field, purpose: it.purpose, scopeKey, granted: it.granted } });
    }
  });
  const rows = await prisma.profileConsent.findMany({ where: { userId: req.user.id } });
  res.json({ data: { consents: rows } });
}));

/* ---------------- Kendi eklediği deneyimler (doğrulanmamış) ---------------- */
const expSchema = z.object({
  title: z.string().trim().min(1).max(160),
  organization: z.string().trim().min(1).max(160),
  description: z.string().trim().max(1000).optional().nullable(),
  startDate: z.coerce.date().optional().nullable(),
  endDate: z.coerce.date().optional().nullable(),
});
router.get('/me/experiences', ...vol, asyncHandler(async (req, res) => {
  const rows = await prisma.volunteerExperience.findMany({ where: { userId: req.user.id }, orderBy: { createdAt: 'desc' } });
  res.json({ data: rows.map((r) => ({ ...r, verified: false })) });
}));
router.post('/me/experiences', ...vol, validate(expSchema), asyncHandler(async (req, res) => {
  const row = await prisma.volunteerExperience.create({ data: { ...req.valid.body, userId: req.user.id } });
  res.status(201).json({ data: { ...row, verified: false } });
}));
router.delete('/me/experiences/:id', ...vol, idParam(), asyncHandler(async (req, res) => {
  const r = await prisma.volunteerExperience.deleteMany({ where: { id: req.params.id, userId: req.user.id } });
  if (!r.count) throw notFound();
  res.json({ data: { ok: true } });
}));

/* ---------------- Gönüllülük geçmişi ---------------- */
router.get('/me/history', ...vol, asyncHandler(async (req, res) => {
  const [activities, experiences] = await Promise.all([
    prisma.volunteerActivity.findMany({
      where: { userId: req.user.id },
      orderBy: { activityDate: 'desc' },
      include: {
        association: { select: { id: true, name: true } },
        verifiedBy: { select: { profile: { select: { firstName: true, lastName: true } } } },
      },
    }),
    prisma.volunteerExperience.findMany({ where: { userId: req.user.id }, orderBy: { createdAt: 'desc' } }),
  ]);
  res.json({
    data: {
      // Doğrulanmış faaliyetler ve kişinin kendi eklediği deneyimler ayrı listelerde ve açık etiketle döner.
      verified: activities.map((a) => ({
        id: a.id, title: a.title, activityDate: a.activityDate, roleDescription: a.roleDescription,
        association: a.association, verifiedAt: a.verifiedAt,
        verifiedByName: [a.verifiedBy.profile?.firstName, a.verifiedBy.profile?.lastName].filter(Boolean).join(' '),
        verified: true, status: 'VERIFIED',
      })),
      selfReported: experiences.map((e) => ({ ...e, verified: false })),
    },
  });
}));

/* ---------------- Favoriler ---------------- */
router.get('/me/favorites', ...vol, asyncHandler(async (req, res) => {
  const favs = await prisma.favorite.findMany({
    where: { userId: req.user.id },
    orderBy: { createdAt: 'desc' },
    include: { job: { include: { category: true, association: { select: { id: true, name: true, city: true, logoPath: true, coverPath: true } } } } },
  });
  res.json({ data: await withJobCounts(favs.map((f) => f.job)) });
}));
router.put('/me/favorites/:jobId', ...vol, idParam('jobId'), asyncHandler(async (req, res) => {
  const job = await prisma.volunteerJob.findUnique({ where: { id: req.params.jobId }, include: { association: true } });
  if (!job || job.status === 'DRAFT' || job.association.status !== 'APPROVED') throw notFound('İlan bulunamadı.');
  await prisma.favorite.upsert({
    where: { userId_jobId: { userId: req.user.id, jobId: job.id } },
    update: {},
    create: { userId: req.user.id, jobId: job.id },
  });
  res.json({ data: { jobId: job.id, isFavorite: true } });
}));
router.delete('/me/favorites/:jobId', ...vol, idParam('jobId'), asyncHandler(async (req, res) => {
  await prisma.favorite.deleteMany({ where: { userId: req.user.id, jobId: req.params.jobId } });
  res.json({ data: { jobId: req.params.jobId, isFavorite: false } });
}));

/* ---------------- Üyelik başvurusu ve üyelikler ---------------- */
const messageSchema = z.object({ message: z.string().trim().max(500).optional().nullable() });

router.post('/associations/:id/join', ...vol, idParam(), validate(messageSchema), asyncHandler(async (req, res) => {
  const assoc = await prisma.association.findUnique({ where: { id: req.params.id }, include: { managers: true } });
  if (!assoc || assoc.status !== 'APPROVED') throw new HttpError(409, 'ASSOCIATION_UNAVAILABLE', 'Bu dernek şu anda başvuru kabul etmiyor.');
  const k = key(req.user.id, assoc.id);
  const active = await prisma.membership.findUnique({ where: { activeKey: k } });
  if (active) throw conflict('Bu derneğin zaten aktif üyesisiniz.');
  const created = await prisma.$transaction(async (tx) => {
    const app = await tx.membershipApplication.create({
      data: { userId: req.user.id, associationId: assoc.id, message: req.valid.body.message ?? null, pendingKey: k },
    }).catch((e) => {
      if (e.code === 'P2002') throw conflict('Bu dernek için bekleyen bir üyelik başvurunuz var.');
      throw e;
    });
    for (const m of assoc.managers) {
      await notify(tx, m.userId, 'MEMBERSHIP_APPLICATION_RECEIVED', 'Yeni üyelik başvurusu', 'Derneğinize yeni bir üyelik başvurusu yapıldı.', '/dernek-paneli/uyelik-basvurulari');
    }
    return app;
  });
  res.status(201).json({ data: created });
}));

router.get('/me/membership-applications', ...vol, asyncHandler(async (req, res) => {
  const rows = await prisma.membershipApplication.findMany({
    where: { userId: req.user.id }, orderBy: { createdAt: 'desc' },
    include: { association: { select: { id: true, name: true, logoPath: true } } },
  });
  res.json({ data: rows.map((r) => ({ ...r, association: presentAssociation(r.association) })) });
}));

router.post('/me/membership-applications/:id/withdraw', ...vol, idParam(), asyncHandler(async (req, res) => {
  const app = await prisma.membershipApplication.findFirst({ where: { id: req.params.id, userId: req.user.id } });
  if (!app) throw notFound();
  if (app.status !== 'PENDING') throw conflict('Yalnızca bekleyen başvurular geri çekilebilir.');
  const updated = await prisma.membershipApplication.update({ where: { id: app.id }, data: { status: 'WITHDRAWN', pendingKey: null } });
  res.json({ data: updated });
}));

router.get('/me/memberships', ...vol, asyncHandler(async (req, res) => {
  const rows = await prisma.membership.findMany({
    where: { userId: req.user.id }, orderBy: { joinedAt: 'desc' },
    include: { association: { select: { id: true, name: true, city: true, logoPath: true } } },
  });
  res.json({ data: rows.map((r) => ({ ...r, association: presentAssociation(r.association) })) });
}));

// Üyelikten ayrılma yalnızca o dernekteki kayıtları etkiler; bekleyen ilan başvuruları geri çekilir.
router.post('/me/memberships/:id/leave', ...vol, idParam(), asyncHandler(async (req, res) => {
  const m = await prisma.membership.findFirst({ where: { id: req.params.id, userId: req.user.id, status: 'ACTIVE' } });
  if (!m) throw notFound('Aktif üyelik bulunamadı.');
  await prisma.$transaction(async (tx) => {
    await tx.membership.update({ where: { id: m.id }, data: { status: 'LEFT', activeKey: null, leftAt: new Date() } });
    await tx.jobApplication.updateMany({
      where: { userId: req.user.id, status: 'PENDING', job: { associationId: m.associationId } },
      data: { status: 'WITHDRAWN' },
    });
  });
  res.json({ data: { ok: true } });
}));

/* ---------------- İlan başvurusu ---------------- */
router.post('/jobs/:id/apply', ...vol, idParam(), validate(messageSchema), asyncHandler(async (req, res) => {
  const jobId = req.params.id;
  const result = await prisma.$transaction(async (tx) => {
    // Eş zamanlı başvurularda kontenjan tutarlılığı için ilan satırı kilitlenir.
    await tx.$queryRaw`SELECT id FROM VolunteerJob WHERE id = ${jobId} FOR UPDATE`;
    const job = await tx.volunteerJob.findUnique({ where: { id: jobId }, include: { association: { include: { managers: true } } } });
    if (!job || job.status === 'DRAFT') throw notFound('İlan bulunamadı.');
    if (job.association.status !== 'APPROVED') throw new HttpError(409, 'ASSOCIATION_UNAVAILABLE', 'Bu dernek şu anda başvuru kabul etmiyor.');
    if (job.status !== 'PUBLISHED') throw new HttpError(409, 'JOB_CLOSED', 'Bu ilan başvuruya kapalı.');
    if (job.applicationDeadline < new Date()) throw new HttpError(409, 'DEADLINE_PASSED', 'Son başvuru tarihi geçmiş.');
    const membership = await tx.membership.findUnique({ where: { activeKey: key(req.user.id, job.associationId) } });
    if (!membership) throw forbidden('Başvurmak için bu derneğin aktif üyesi olmanız gerekir.');
    const dup = await tx.jobApplication.findUnique({ where: { userId_jobId: { userId: req.user.id, jobId } } });
    if (dup) throw conflict('Bu ilana zaten başvurdunuz.');
    const taken = await tx.jobApplication.count({ where: { jobId, status: { in: ['ACCEPTED', 'COMPLETED'] } } });
    if (taken >= job.quota) throw new HttpError(409, 'QUOTA_FULL', 'Bu ilanın kontenjanı dolmuş.');
    const app = await tx.jobApplication.create({ data: { userId: req.user.id, jobId, message: req.valid.body.message ?? null } });
    for (const m of job.association.managers) {
      await notify(tx, m.userId, 'JOB_APPLICATION_RECEIVED', 'Yeni ilan başvurusu', `"${job.title}" ilanına yeni bir başvuru yapıldı.`, '/dernek-paneli/ilan-basvurulari');
    }
    return app;
  });
  res.status(201).json({ data: result });
}));

router.get('/me/job-applications', ...vol, asyncHandler(async (req, res) => {
  const rows = await prisma.jobApplication.findMany({
    where: { userId: req.user.id }, orderBy: { createdAt: 'desc' },
    include: { job: { select: { id: true, title: true, city: true, startDate: true, endDate: true, status: true, association: { select: { id: true, name: true } } } } },
  });
  res.json({ data: rows });
}));

router.post('/me/job-applications/:id/withdraw', ...vol, idParam(), asyncHandler(async (req, res) => {
  const app = await prisma.jobApplication.findFirst({ where: { id: req.params.id, userId: req.user.id } });
  if (!app) throw notFound();
  if (!['PENDING', 'ACCEPTED'].includes(app.status)) throw conflict('Bu başvuru geri çekilemez.');
  const updated = await prisma.jobApplication.update({ where: { id: app.id }, data: { status: 'WITHDRAWN' } });
  res.json({ data: updated });
}));

/* ---------------- İçerik bildirme (tüm giriş yapmış kullanıcılar) ---------------- */
const reportSchema = z.object({ reason: z.string().trim().min(5, 'Lütfen nedeni kısaca yazın.').max(500) });
router.post('/jobs/:id/report', authenticate, idParam(), validate(reportSchema), asyncHandler(async (req, res) => {
  const job = await prisma.volunteerJob.findUnique({ where: { id: req.params.id } });
  if (!job || job.status === 'DRAFT') throw notFound();
  const r = await prisma.contentReport.create({ data: { reporterId: req.user.id, jobId: job.id, reason: req.valid.body.reason } });
  res.status(201).json({ data: { id: r.id } });
}));
router.post('/associations/:id/report', authenticate, idParam(), validate(reportSchema), asyncHandler(async (req, res) => {
  const a = await prisma.association.findUnique({ where: { id: req.params.id } });
  if (!a || a.status !== 'APPROVED') throw notFound();
  const r = await prisma.contentReport.create({ data: { reporterId: req.user.id, associationId: a.id, reason: req.valid.body.reason } });
  res.status(201).json({ data: { id: r.id } });
}));

/* ---------------- Bildirimler (her rol, yalnızca kendi bildirimleri) ---------------- */
router.get('/notifications', authenticate, asyncHandler(async (req, res) => {
  const where = { userId: req.user.id, ...(req.query.unread === 'true' ? { isRead: false } : {}) };
  const [items, unread] = await Promise.all([
    prisma.notification.findMany({ where, orderBy: { createdAt: 'desc' }, take: 100 }),
    prisma.notification.count({ where: { userId: req.user.id, isRead: false } }),
  ]);
  res.json({ data: items, meta: { unread } });
}));
router.post('/notifications/read-all', authenticate, asyncHandler(async (req, res) => {
  await prisma.notification.updateMany({ where: { userId: req.user.id, isRead: false }, data: { isRead: true } });
  res.json({ data: { ok: true } });
}));
router.post('/notifications/:id/read', authenticate, idParam(), asyncHandler(async (req, res) => {
  const r = await prisma.notification.updateMany({ where: { id: req.params.id, userId: req.user.id }, data: { isRead: true } });
  if (!r.count) throw notFound();
  res.json({ data: { ok: true } });
}));

export default router;
