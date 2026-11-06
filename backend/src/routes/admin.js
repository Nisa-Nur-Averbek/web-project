import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../db.js';
import { asyncHandler, conflict, forbidden, HttpError, notFound } from '../utils/errors.js';
import { idParam, validate } from '../utils/validate.js';
import { authenticate, requireRole } from '../middleware/auth.js';
import { audit, notify } from '../utils/audit.js';
import { pageParams, presentAssociation } from '../utils/present.js';

const router = Router();
router.use(authenticate, requireRole('SUPERADMIN'));

const monthKeys = () => {
  const out = [];
  const base = new Date();
  base.setDate(1);
  for (let i = 11; i >= 0; i--) {
    const d = new Date(base.getFullYear(), base.getMonth() - i, 1);
    out.push(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`);
  }
  return out;
};
const toMap = (groups) => Object.fromEntries(groups.map((g) => [g.role ?? g.status, g._count._all]));

/* ---------------- Platform istatistikleri ---------------- */
router.get('/stats', asyncHandler(async (_req, res) => {
  const since = new Date();
  since.setMonth(since.getMonth() - 11, 1);
  since.setHours(0, 0, 0, 0);
  const [users, assocs, jobs, jobApps, memApps, activities, recentUsers, recentApps] = await Promise.all([
    prisma.user.groupBy({ by: ['role'], _count: { _all: true } }),
    prisma.association.groupBy({ by: ['status'], _count: { _all: true } }),
    prisma.volunteerJob.groupBy({ by: ['status'], _count: { _all: true } }),
    prisma.jobApplication.groupBy({ by: ['status'], _count: { _all: true } }),
    prisma.membershipApplication.groupBy({ by: ['status'], _count: { _all: true } }),
    prisma.volunteerActivity.count(),
    prisma.user.findMany({ where: { createdAt: { gte: since } }, select: { createdAt: true } }),
    prisma.jobApplication.findMany({ where: { createdAt: { gte: since } }, select: { createdAt: true } }),
  ]);
  const keys = monthKeys();
  const bucket = (rows) => {
    const m = Object.fromEntries(keys.map((k) => [k, 0]));
    for (const r of rows) {
      const k = `${r.createdAt.getFullYear()}-${String(r.createdAt.getMonth() + 1).padStart(2, '0')}`;
      if (k in m) m[k]++;
    }
    return m;
  };
  const u = bucket(recentUsers);
  const a = bucket(recentApps);
  res.json({
    data: {
      usersByRole: toMap(users),
      associationsByStatus: toMap(assocs),
      jobsByStatus: toMap(jobs),
      jobApplicationsByStatus: toMap(jobApps),
      membershipApplicationsByStatus: toMap(memApps),
      verifiedActivities: activities,
      monthly: keys.map((month) => ({ month, newUsers: u[month], jobApplications: a[month] })),
    },
  });
}));

/* ---------------- Dernek başvuruları ve yönetimi ---------------- */
router.get('/associations', asyncHandler(async (req, res) => {
  const { page, pageSize, skip, take } = pageParams(req.query);
  const where = {};
  if (['PENDING', 'APPROVED', 'REJECTED', 'SUSPENDED'].includes(req.query.status)) where.status = req.query.status;
  if (req.query.q) where.name = { contains: String(req.query.q) };
  const [total, rows] = await Promise.all([
    prisma.association.count({ where }),
    prisma.association.findMany({
      where, skip, take, orderBy: { createdAt: 'desc' },
      include: { category: true, managers: { include: { user: { select: { id: true, email: true } } } } },
    }),
  ]);
  res.json({ data: rows.map(presentAssociation), meta: { page, pageSize, total } });
}));

const decisionSchema = z.object({
  decision: z.enum(['APPROVED', 'REJECTED']),
  reason: z.string().trim().max(500).optional().nullable(),
}).refine((d) => d.decision !== 'REJECTED' || (d.reason && d.reason.length >= 5), { path: ['reason'], message: 'Ret nedeni zorunludur.' });

async function changeAssociationStatus(req, res, { from, to, action, reason, appUpdate = true, titles }) {
  const assoc = await prisma.association.findUnique({ where: { id: req.params.id }, include: { managers: true } });
  if (!assoc) throw notFound('Dernek bulunamadı.');
  if (!from.includes(assoc.status)) throw conflict(`Bu işlem mevcut durumda (${assoc.status}) yapılamaz.`);
  await prisma.$transaction(async (tx) => {
    await tx.association.update({ where: { id: assoc.id }, data: { status: to, rejectionReason: to === 'REJECTED' || to === 'SUSPENDED' ? reason : null } });
    if (appUpdate) {
      await tx.associationApplication.updateMany({
        where: { associationId: assoc.id },
        data: { status: to, rejectionReason: to === 'REJECTED' ? reason : null, reviewedById: req.user.id, reviewedAt: new Date() },
      });
    }
    await audit(tx, req.user.id, action, 'Association', assoc.id, { from: assoc.status, to, reason: reason ?? null });
    for (const m of assoc.managers) await notify(tx, m.userId, action, titles.title, titles.body(assoc.name, reason), '/dernek-paneli');
  });
  res.json({ data: { id: assoc.id, status: to } });
}

router.post('/associations/:id/decision', idParam(), validate(decisionSchema), asyncHandler(async (req, res) => {
  const { decision, reason } = req.valid.body;
  const approved = decision === 'APPROVED';
  await changeAssociationStatus(req, res, {
    from: ['PENDING', 'REJECTED'], to: decision, reason: approved ? null : reason,
    action: approved ? 'ASSOCIATION_APPROVED' : 'ASSOCIATION_REJECTED',
    titles: {
      title: approved ? 'Dernek başvurunuz onaylandı' : 'Dernek başvurunuz reddedildi',
      body: (name, r) => (approved ? `${name} artık yayında; ilan oluşturabilirsiniz.` : `${name} başvurusu reddedildi. Neden: ${r}`),
    },
  });
}));

router.post('/associations/:id/suspend', idParam(), validate(z.object({ reason: z.string().trim().min(5, 'Askıya alma nedeni zorunludur.').max(500) })), asyncHandler(async (req, res) => {
  await changeAssociationStatus(req, res, {
    from: ['APPROVED'], to: 'SUSPENDED', reason: req.valid.body.reason, action: 'ASSOCIATION_SUSPENDED', appUpdate: false,
    titles: { title: 'Dernek hesabınız askıya alındı', body: (name, r) => `${name} askıya alındı. Neden: ${r}` },
  });
}));

router.post('/associations/:id/reactivate', idParam(), asyncHandler(async (req, res) => {
  await changeAssociationStatus(req, res, {
    from: ['SUSPENDED'], to: 'APPROVED', reason: null, action: 'ASSOCIATION_REACTIVATED', appUpdate: false,
    titles: { title: 'Dernek hesabınız yeniden etkinleştirildi', body: (name) => `${name} yeniden aktif.` },
  });
}));

/* ---------------- Kullanıcı yönetimi ---------------- */
router.get('/users', asyncHandler(async (req, res) => {
  const { page, pageSize, skip, take } = pageParams(req.query);
  const where = {};
  if (['VOLUNTEER', 'ASSOCIATION_MANAGER', 'SUPERADMIN'].includes(req.query.role)) where.role = req.query.role;
  if (req.query.q) where.email = { contains: String(req.query.q) };
  const [total, rows] = await Promise.all([
    prisma.user.count({ where }),
    prisma.user.findMany({
      where, skip, take, orderBy: { createdAt: 'desc' },
      select: { id: true, email: true, role: true, isActive: true, createdAt: true, profile: { select: { firstName: true, lastName: true } } },
    }),
  ]);
  res.json({ data: rows, meta: { page, pageSize, total } });
}));

router.patch('/users/:id', idParam(), validate(z.object({ isActive: z.boolean() })), asyncHandler(async (req, res) => {
  if (req.params.id === req.user.id) throw forbidden('Kendi hesabınızı devre dışı bırakamazsınız.');
  const target = await prisma.user.findUnique({ where: { id: req.params.id } });
  if (!target) throw notFound();
  if (target.role === 'SUPERADMIN') throw forbidden('Superadmin hesapları panelden değiştirilemez.');
  const { isActive } = req.valid.body;
  await prisma.$transaction(async (tx) => {
    // Devre dışı bırakılan kullanıcının açık oturumları da sonlanır.
    await tx.user.update({ where: { id: target.id }, data: { isActive, ...(isActive ? {} : { tokenVersion: { increment: 1 } }) } });
    await audit(tx, req.user.id, isActive ? 'USER_ENABLED' : 'USER_DISABLED', 'User', target.id, null);
  });
  res.json({ data: { id: target.id, isActive } });
}));

/* ---------------- İlan denetimi ---------------- */
router.get('/jobs', asyncHandler(async (req, res) => {
  const { page, pageSize, skip, take } = pageParams(req.query);
  const where = {};
  if (['DRAFT', 'PUBLISHED', 'CLOSED', 'CANCELLED'].includes(req.query.status)) where.status = req.query.status;
  if (req.query.q) where.title = { contains: String(req.query.q) };
  const [total, rows] = await Promise.all([
    prisma.volunteerJob.count({ where }),
    prisma.volunteerJob.findMany({
      where, skip, take, orderBy: { createdAt: 'desc' },
      include: { association: { select: { id: true, name: true } }, _count: { select: { applications: true, reports: true } } },
    }),
  ]);
  res.json({ data: rows, meta: { page, pageSize, total } });
}));

router.post('/jobs/:id/take-down', idParam(), validate(z.object({ reason: z.string().trim().min(5, 'Neden zorunludur.').max(500) })), asyncHandler(async (req, res) => {
  const job = await prisma.volunteerJob.findUnique({ where: { id: req.params.id }, include: { association: { include: { managers: true } } } });
  if (!job) throw notFound();
  if (job.status !== 'PUBLISHED') throw conflict('Yalnızca yayındaki ilanlar kaldırılabilir.');
  await prisma.$transaction(async (tx) => {
    await tx.volunteerJob.update({ where: { id: job.id }, data: { status: 'CLOSED' } });
    await audit(tx, req.user.id, 'JOB_TAKEN_DOWN', 'VolunteerJob', job.id, { reason: req.valid.body.reason });
    for (const m of job.association.managers) await notify(tx, m.userId, 'JOB_TAKEN_DOWN', 'İlanınız yayından kaldırıldı', `"${job.title}" ilanı denetim nedeniyle kapatıldı: ${req.valid.body.reason}`, '/dernek-paneli/ilanlar');
  });
  res.json({ data: { id: job.id, status: 'CLOSED' } });
}));

/* ---------------- Kategoriler ---------------- */
const catSchema = z.object({ name: z.string().trim().min(2).max(80), isActive: z.boolean().optional() });
router.get('/categories', asyncHandler(async (_req, res) => {
  res.json({ data: await prisma.category.findMany({ orderBy: { name: 'asc' }, include: { _count: { select: { associations: true, jobs: true } } } }) });
}));
router.post('/categories', validate(catSchema), asyncHandler(async (req, res) => {
  const c = await prisma.$transaction(async (tx) => {
    const created = await tx.category.create({ data: { name: req.valid.body.name } });
    await audit(tx, req.user.id, 'CATEGORY_CREATED', 'Category', created.id, { name: created.name });
    return created;
  }).catch((e) => { if (e.code === 'P2002') throw conflict('Bu kategori zaten var.'); throw e; });
  res.status(201).json({ data: c });
}));
router.patch('/categories/:id', idParam(), validate(catSchema.partial()), asyncHandler(async (req, res) => {
  const c = await prisma.$transaction(async (tx) => {
    const updated = await tx.category.update({ where: { id: req.params.id }, data: req.valid.body });
    await audit(tx, req.user.id, 'CATEGORY_UPDATED', 'Category', updated.id, req.valid.body);
    return updated;
  }).catch((e) => {
    if (e.code === 'P2025') throw notFound();
    if (e.code === 'P2002') throw conflict('Bu kategori adı zaten var.');
    throw e;
  });
  res.json({ data: c });
}));

/* ---------------- Bildirilen içerikler ---------------- */
router.get('/reports', asyncHandler(async (req, res) => {
  const where = ['OPEN', 'RESOLVED', 'DISMISSED'].includes(req.query.status) ? { status: req.query.status } : {};
  const rows = await prisma.contentReport.findMany({
    where, orderBy: { createdAt: 'desc' }, take: 200,
    include: {
      job: { select: { id: true, title: true, status: true } },
      association: { select: { id: true, name: true, status: true } },
      reporter: { select: { id: true, email: true } },
    },
  });
  res.json({ data: rows });
}));
router.post('/reports/:id/resolve', idParam(), validate(z.object({ status: z.enum(['RESOLVED', 'DISMISSED']), note: z.string().trim().max(500).optional().nullable() })), asyncHandler(async (req, res) => {
  const r = await prisma.contentReport.findUnique({ where: { id: req.params.id } });
  if (!r) throw notFound();
  if (r.status !== 'OPEN') throw conflict('Bu bildirim zaten sonuçlandırılmış.');
  const updated = await prisma.$transaction(async (tx) => {
    const u = await tx.contentReport.update({ where: { id: r.id }, data: { status: req.valid.body.status, resolutionNote: req.valid.body.note ?? null, resolvedById: req.user.id, resolvedAt: new Date() } });
    await audit(tx, req.user.id, 'REPORT_' + req.valid.body.status, 'ContentReport', r.id, null);
    return u;
  });
  res.json({ data: updated });
}));

/* ---------------- İşlem geçmişi ---------------- */
router.get('/audit-logs', asyncHandler(async (req, res) => {
  const { page, pageSize, skip, take } = pageParams({ ...req.query, pageSize: req.query.pageSize || 30 });
  const [total, rows] = await Promise.all([
    prisma.auditLog.count(),
    prisma.auditLog.findMany({ skip, take, orderBy: { createdAt: 'desc' }, include: { actor: { select: { email: true } } } }),
  ]);
  res.json({ data: rows, meta: { page, pageSize, total } });
}));

export default router;
