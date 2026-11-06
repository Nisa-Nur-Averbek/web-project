import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../db.js';
import { asyncHandler, conflict, HttpError, notFound } from '../utils/errors.js';
import { idParam, validate } from '../utils/validate.js';
import { authenticate, loadManagedAssociation, requireApprovedAssociation, requireRole } from '../middleware/auth.js';
import { imageUpload } from '../middleware/upload.js';
import { storage } from '../storage/index.js';
import { audit, notify } from '../utils/audit.js';
import { buildApplicantView } from '../utils/consent.js';
import { presentAssociation, withJobCounts } from '../utils/present.js';

const router = Router();
router.use(authenticate, requireRole('ASSOCIATION_MANAGER'));

const optStr = (max) => z.string().trim().max(max).optional().nullable().transform((v) => v || null);
const assocSchema = z.object({
  name: z.string().trim().min(3, 'Dernek adı en az 3 karakter olmalıdır.').max(160),
  description: z.string().trim().min(20, 'Açıklama en az 20 karakter olmalıdır.').max(5000),
  categoryId: z.number().int().positive(),
  city: z.string().trim().min(2).max(80),
  address: optStr(255),
  contactEmail: z.string().trim().email('Geçerli bir iletişim e-postası girin.').max(160),
  contactPhone: optStr(30),
  website: optStr(255).refine((v) => !v || /^https?:\/\//i.test(v), 'Web sitesi http:// veya https:// ile başlamalıdır.'),
  verificationInfo: optStr(2000),
});

/* ---------------- Dernek kaydı ve profili ---------------- */
router.post('/association', validate(assocSchema), asyncHandler(async (req, res) => {
  const existing = await prisma.associationManager.findFirst({ where: { userId: req.user.id } });
  if (existing) throw conflict('Zaten bir derneğe bağlısınız.');
  const cat = await prisma.category.findFirst({ where: { id: req.valid.body.categoryId, isActive: true } });
  if (!cat) throw new HttpError(400, 'BAD_CATEGORY', 'Geçersiz kategori.');
  const assoc = await prisma.$transaction(async (tx) => {
    const a = await tx.association.create({ data: { ...req.valid.body, status: 'PENDING' } });
    await tx.associationManager.create({ data: { userId: req.user.id, associationId: a.id } });
    await tx.associationApplication.create({ data: { associationId: a.id, submittedById: req.user.id } });
    const admins = await tx.user.findMany({ where: { role: 'SUPERADMIN', isActive: true }, select: { id: true } });
    for (const ad of admins) await notify(tx, ad.id, 'ASSOCIATION_APPLICATION_RECEIVED', 'Yeni dernek başvurusu', `${a.name} onay bekliyor.`, '/yonetim/dernek-basvurulari');
    return a;
  });
  res.status(201).json({ data: presentAssociation(assoc) });
}));

router.get('/association', loadManagedAssociation, asyncHandler(async (req, res) => {
  const a = await prisma.association.findUnique({ where: { id: req.association.id }, include: { category: true } });
  res.json({ data: presentAssociation(a) });
}));

router.patch('/association', loadManagedAssociation, validate(assocSchema.partial()), asyncHandler(async (req, res) => {
  const a = await prisma.association.update({ where: { id: req.association.id }, data: req.valid.body });
  res.json({ data: presentAssociation(a) });
}));

// Reddedilen başvuru düzeltilip yeniden incelemeye gönderilebilir.
router.post('/association/resubmit', loadManagedAssociation, asyncHandler(async (req, res) => {
  if (req.association.status !== 'REJECTED') throw conflict('Yalnızca reddedilen başvurular yeniden gönderilebilir.');
  await prisma.$transaction([
    prisma.association.update({ where: { id: req.association.id }, data: { status: 'PENDING', rejectionReason: null } }),
    prisma.associationApplication.update({ where: { associationId: req.association.id }, data: { status: 'PENDING', rejectionReason: null, reviewedAt: null, reviewedById: null } }),
  ]);
  res.json({ data: { status: 'PENDING' } });
}));

const imageHandler = (field, column, folder) => [
  loadManagedAssociation,
  ...imageUpload('file', folder),
  asyncHandler(async (req, res) => {
    const old = req.association[column];
    await storage.save(req.image.key, req.image.buffer, req.image.mime);
    const a = await prisma.association.update({ where: { id: req.association.id }, data: { [column]: req.image.key } });
    if (old) await storage.remove(old);
    res.json({ data: { [field]: storage.url(a[column]) } });
  }),
];
router.post('/association/logo', ...imageHandler('logoUrl', 'logoPath', 'logos'));
router.post('/association/cover', ...imageHandler('coverUrl', 'coverPath', 'covers'));

/* ---------------- İlanlar ---------------- */
const jobSchema = z.object({
  title: z.string().trim().min(5, 'Başlık en az 5 karakter olmalıdır.').max(200),
  description: z.string().trim().min(20, 'Açıklama en az 20 karakter olmalıdır.').max(8000),
  categoryId: z.number().int().positive(),
  city: z.string().trim().min(2).max(80),
  startDate: z.coerce.date(),
  endDate: z.coerce.date(),
  applicationDeadline: z.coerce.date(),
  quota: z.number().int().min(1, 'Kontenjan en az 1 olmalıdır.').max(10000),
  requiredSkills: z.array(z.string().trim().min(1).max(60)).max(30).default([]),
  conditions: optStr(3000),
}).refine((d) => d.endDate >= d.startDate, { path: ['endDate'], message: 'Bitiş tarihi başlangıçtan önce olamaz.' })
  .refine((d) => d.applicationDeadline <= d.endDate, { path: ['applicationDeadline'], message: 'Son başvuru tarihi bitiş tarihinden sonra olamaz.' });

async function ownJob(req) {
  // Başka derneğin ilanı "bulunamadı" olarak yanıtlanır; kimlik tahmini ile veri sızmaz.
  const job = await prisma.volunteerJob.findFirst({ where: { id: req.params.id, associationId: req.association.id } });
  if (!job) throw notFound('İlan bulunamadı.');
  return job;
}

router.get('/jobs', loadManagedAssociation, asyncHandler(async (req, res) => {
  const jobs = await prisma.volunteerJob.findMany({
    where: { associationId: req.association.id }, orderBy: { createdAt: 'desc' }, include: { category: true, _count: { select: { applications: true } } },
  });
  res.json({ data: await withJobCounts(jobs) });
}));

router.post('/jobs', loadManagedAssociation, validate(jobSchema), asyncHandler(async (req, res) => {
  const cat = await prisma.category.findFirst({ where: { id: req.valid.body.categoryId, isActive: true } });
  if (!cat) throw new HttpError(400, 'BAD_CATEGORY', 'Geçersiz kategori.');
  const job = await prisma.volunteerJob.create({ data: { ...req.valid.body, associationId: req.association.id, status: 'DRAFT' } });
  res.status(201).json({ data: job });
}));

router.get('/jobs/:id', loadManagedAssociation, idParam(), asyncHandler(async (req, res) => {
  res.json({ data: await ownJob(req) });
}));

router.patch('/jobs/:id', loadManagedAssociation, idParam(), validate(jobSchema), asyncHandler(async (req, res) => {
  const job = await ownJob(req);
  if (!['DRAFT', 'PUBLISHED'].includes(job.status)) throw conflict('Kapalı veya iptal edilmiş ilan düzenlenemez.');
  const taken = await prisma.jobApplication.count({ where: { jobId: job.id, status: { in: ['ACCEPTED', 'COMPLETED'] } } });
  if (req.valid.body.quota < taken) throw conflict(`Kontenjan, kabul edilen başvuru sayısından (${taken}) az olamaz.`);
  const updated = await prisma.volunteerJob.update({ where: { id: job.id }, data: req.valid.body });
  res.json({ data: updated });
}));

router.post('/jobs/:id/publish', loadManagedAssociation, idParam(), requireApprovedAssociation, asyncHandler(async (req, res) => {
  const job = await ownJob(req);
  if (job.status !== 'DRAFT') throw conflict('Yalnızca taslak ilanlar yayımlanabilir.');
  if (job.applicationDeadline < new Date()) throw new HttpError(400, 'DEADLINE_PASSED', 'Son başvuru tarihi geçmiş bir ilan yayımlanamaz.');
  res.json({ data: await prisma.volunteerJob.update({ where: { id: job.id }, data: { status: 'PUBLISHED' } }) });
}));

router.post('/jobs/:id/close', loadManagedAssociation, idParam(), asyncHandler(async (req, res) => {
  const job = await ownJob(req);
  if (job.status !== 'PUBLISHED') throw conflict('Yalnızca yayındaki ilanlar kapatılabilir.');
  res.json({ data: await prisma.volunteerJob.update({ where: { id: job.id }, data: { status: 'CLOSED' } }) });
}));

// İptalde bekleyen ve kabul edilmiş başvurular REJECTED yapılır (not düşülür) ve gönüllülere bildirim gider.
router.post('/jobs/:id/cancel', loadManagedAssociation, idParam(), asyncHandler(async (req, res) => {
  const job = await ownJob(req);
  if (!['DRAFT', 'PUBLISHED', 'CLOSED'].includes(job.status)) throw conflict('Bu ilan zaten iptal edilmiş.');
  await prisma.$transaction(async (tx) => {
    await tx.volunteerJob.update({ where: { id: job.id }, data: { status: 'CANCELLED' } });
    const affected = await tx.jobApplication.findMany({ where: { jobId: job.id, status: { in: ['PENDING', 'ACCEPTED'] } } });
    await tx.jobApplication.updateMany({
      where: { jobId: job.id, status: { in: ['PENDING', 'ACCEPTED'] } },
      data: { status: 'REJECTED', decisionNote: 'İlan iptal edildi.', decidedAt: new Date() },
    });
    for (const a of affected) await notify(tx, a.userId, 'JOB_CANCELLED', 'İlan iptal edildi', `"${job.title}" ilanı dernek tarafından iptal edildi.`, '/panel/ilan-basvurularim');
    await audit(tx, req.user.id, 'JOB_CANCELLED', 'VolunteerJob', job.id, { affectedApplications: affected.length });
  });
  res.json({ data: { ok: true } });
}));

/* ---------------- Üyelik başvuruları ve üyeler ---------------- */
const decisionSchema = z.object({
  decision: z.enum(['APPROVED', 'REJECTED']),
});

router.get('/membership-applications', loadManagedAssociation, asyncHandler(async (req, res) => {
  const status = ['PENDING', 'APPROVED', 'REJECTED', 'WITHDRAWN'].includes(req.query.status) ? req.query.status : undefined;
  const rows = await prisma.membershipApplication.findMany({
    where: { associationId: req.association.id, ...(status ? { status } : {}) }, orderBy: { createdAt: 'desc' }, take: 200,
  });
  const data = [];
  for (const r of rows) data.push({ ...r, volunteer: await buildApplicantView(prisma, r.userId, 'MEMBERSHIP_APPLICATION', req.association.id) });
  res.json({ data });
}));

router.post('/membership-applications/:id/decision', loadManagedAssociation, idParam(), requireApprovedAssociation, validate(decisionSchema), asyncHandler(async (req, res) => {
  const app = await prisma.membershipApplication.findFirst({ where: { id: req.params.id, associationId: req.association.id } });
  if (!app) throw notFound();
  if (app.status !== 'PENDING') throw conflict('Bu başvuru zaten sonuçlandırılmış.');
  const approve = req.valid.body.decision === 'APPROVED';
  await prisma.$transaction(async (tx) => {
    await tx.membershipApplication.update({
      where: { id: app.id },
      data: { status: req.valid.body.decision, pendingKey: null, decidedById: req.user.id, decidedAt: new Date() },
    });
    if (approve) {
      await tx.membership.create({ data: { userId: app.userId, associationId: app.associationId, activeKey: `${app.userId}:${app.associationId}` } });
    }
    await notify(tx, app.userId, approve ? 'MEMBERSHIP_APPROVED' : 'MEMBERSHIP_REJECTED',
      approve ? 'Üyelik başvurunuz kabul edildi' : 'Üyelik başvurunuz reddedildi',
      `${req.association.name} derneği üyelik başvurunuzu ${approve ? 'kabul etti' : 'reddetti'}.`, '/panel/uyeliklerim');
  });
  res.json({ data: { id: app.id, status: req.valid.body.decision } });
}));

router.get('/members', loadManagedAssociation, asyncHandler(async (req, res) => {
  const rows = await prisma.membership.findMany({ where: { associationId: req.association.id, status: 'ACTIVE' }, orderBy: { joinedAt: 'desc' } });
  const data = [];
  for (const r of rows) data.push({ id: r.id, joinedAt: r.joinedAt, volunteer: await buildApplicantView(prisma, r.userId, 'MEMBERSHIP_APPLICATION', req.association.id) });
  res.json({ data });
}));

/* ---------------- İlan başvuruları ve faaliyet doğrulama ---------------- */
router.get('/job-applications', loadManagedAssociation, asyncHandler(async (req, res) => {
  const where = { job: { associationId: req.association.id } };
  if (['PENDING', 'ACCEPTED', 'REJECTED', 'WITHDRAWN', 'COMPLETED'].includes(req.query.status)) where.status = req.query.status;
  if (Number(req.query.jobId)) where.jobId = Number(req.query.jobId);
  const rows = await prisma.jobApplication.findMany({
    where, orderBy: { createdAt: 'desc' }, take: 200,
    include: { job: { select: { id: true, title: true, startDate: true, endDate: true, quota: true, status: true } }, activity: { select: { id: true, verifiedAt: true } } },
  });
  const data = [];
  for (const r of rows) data.push({ ...r, volunteer: await buildApplicantView(prisma, r.userId, 'JOB_APPLICATION', req.association.id) });
  res.json({ data });
}));

router.post('/job-applications/:id/decision', loadManagedAssociation, idParam(), requireApprovedAssociation,
  validate(z.object({ decision: z.enum(['ACCEPTED', 'REJECTED']), note: z.string().trim().max(500).optional().nullable() })),
  asyncHandler(async (req, res) => {
    const found = await prisma.jobApplication.findFirst({ where: { id: req.params.id, job: { associationId: req.association.id } }, include: { job: true } });
    if (!found) throw notFound();
    const { decision, note } = req.valid.body;
    await prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM VolunteerJob WHERE id = ${found.jobId} FOR UPDATE`;
      const app = await tx.jobApplication.findUnique({ where: { id: found.id } });
      if (app.status !== 'PENDING') throw conflict('Bu başvuru zaten sonuçlandırılmış.');
      if (found.job.status === 'CANCELLED') throw conflict('İptal edilmiş ilanın başvuruları değiştirilemez.');
      if (decision === 'ACCEPTED') {
        const taken = await tx.jobApplication.count({ where: { jobId: found.jobId, status: { in: ['ACCEPTED', 'COMPLETED'] } } });
        if (taken >= found.job.quota) throw new HttpError(409, 'QUOTA_FULL', 'Kontenjan dolu; başvuru kabul edilemez.');
      }
      await tx.jobApplication.update({ where: { id: app.id }, data: { status: decision, decisionNote: note ?? null, decidedById: req.user.id, decidedAt: new Date() } });
      await notify(tx, app.userId, decision === 'ACCEPTED' ? 'JOB_APPLICATION_ACCEPTED' : 'JOB_APPLICATION_REJECTED',
        decision === 'ACCEPTED' ? 'İlan başvurunuz kabul edildi' : 'İlan başvurunuz reddedildi',
        `"${found.job.title}" ilanına yaptığınız başvuru ${decision === 'ACCEPTED' ? 'kabul edildi' : 'reddedildi'}.`, '/panel/ilan-basvurularim');
    });
    res.json({ data: { id: found.id, status: decision } });
  }));

// Faaliyet doğrulama: yalnızca kendi derneğinin, kabul edilmiş ve faaliyeti bitmiş katılımları için.
router.post('/job-applications/:id/verify', loadManagedAssociation, idParam(),
  validate(z.object({ roleDescription: z.string().trim().max(255).optional().nullable() })),
  asyncHandler(async (req, res) => {
    const app = await prisma.jobApplication.findFirst({ where: { id: req.params.id, job: { associationId: req.association.id } }, include: { job: true } });
    if (!app) throw notFound();
    if (app.status !== 'ACCEPTED') throw conflict('Yalnızca kabul edilmiş katılımlar doğrulanabilir.');
    if (app.job.status === 'CANCELLED') throw conflict('İptal edilmiş faaliyet doğrulanamaz.');
    if (app.job.endDate > new Date()) throw conflict('Faaliyet henüz tamamlanmadığı için doğrulanamaz.');
    const activity = await prisma.$transaction(async (tx) => {
      const a = await tx.volunteerActivity.create({
        data: {
          jobApplicationId: app.id, userId: app.userId, associationId: req.association.id, jobId: app.jobId,
          title: app.job.title, activityDate: app.job.startDate, roleDescription: req.valid.body.roleDescription ?? null, verifiedById: req.user.id,
        },
      });
      await tx.jobApplication.update({ where: { id: app.id }, data: { status: 'COMPLETED' } });
      await notify(tx, app.userId, 'ACTIVITY_VERIFIED', 'Faaliyetiniz doğrulandı', `"${app.job.title}" faaliyetine katılımınız ${req.association.name} tarafından doğrulandı.`, '/panel/gecmis');
      await audit(tx, req.user.id, 'ACTIVITY_VERIFIED', 'VolunteerActivity', a.id, { jobApplicationId: app.id });
      return a;
    });
    res.status(201).json({ data: activity });
  }));

/* ---------------- Raporlama (yalnızca kendi derneği) ---------------- */
router.get('/reports/overview', loadManagedAssociation, asyncHandler(async (req, res) => {
  const aid = req.association.id;
  const since = new Date();
  since.setMonth(since.getMonth() - 11, 1);
  since.setHours(0, 0, 0, 0);
  const jobWhere = { associationId: aid };
  const [activeJobs, pendingMemberships, pendingJobApps, verifiedActivities, statusGroups, recent, jobs, members] = await Promise.all([
    prisma.volunteerJob.count({ where: { ...jobWhere, status: 'PUBLISHED', applicationDeadline: { gte: new Date() } } }),
    prisma.membershipApplication.count({ where: { associationId: aid, status: 'PENDING' } }),
    prisma.jobApplication.count({ where: { job: jobWhere, status: 'PENDING' } }),
    prisma.volunteerActivity.count({ where: { associationId: aid } }),
    prisma.jobApplication.groupBy({ by: ['status'], where: { job: jobWhere }, _count: { _all: true } }),
    prisma.jobApplication.findMany({ where: { job: jobWhere, createdAt: { gte: since } }, select: { createdAt: true } }),
    prisma.volunteerJob.findMany({ where: jobWhere, select: { id: true, title: true, _count: { select: { applications: true } } }, orderBy: { createdAt: 'desc' }, take: 15 }),
    prisma.membership.count({ where: { associationId: aid, status: 'ACTIVE' } }),
  ]);
  const monthly = new Map();
  for (let i = 0; i < 12; i++) {
    const d = new Date(since); d.setMonth(since.getMonth() + i);
    monthly.set(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`, 0);
  }
  for (const r of recent) {
    const k = `${r.createdAt.getFullYear()}-${String(r.createdAt.getMonth() + 1).padStart(2, '0')}`;
    if (monthly.has(k)) monthly.set(k, monthly.get(k) + 1);
  }
  const byStatus = Object.fromEntries(statusGroups.map((g) => [g.status, g._count._all]));
  res.json({
    data: {
      cards: { activeJobs, pendingMemberships, pendingJobApplications: pendingJobApps, verifiedActivities, activeMembers: members },
      applicationsByStatus: byStatus,
      accepted: (byStatus.ACCEPTED ?? 0) + (byStatus.COMPLETED ?? 0),
      rejected: byStatus.REJECTED ?? 0,
      monthlyApplications: [...monthly].map(([month, count]) => ({ month, count })),
      applicationsPerJob: jobs.map((j) => ({ jobId: j.id, title: j.title, count: j._count.applications })),
    },
  });
}));

export default router;
