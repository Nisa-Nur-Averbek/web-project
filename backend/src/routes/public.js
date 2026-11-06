import { Router } from 'express';
import { prisma } from '../db.js';
import { asyncHandler, notFound } from '../utils/errors.js';
import { idParam } from '../utils/validate.js';
import { optionalAuth } from '../middleware/auth.js';
import { pageParams, presentAssociation, withJobCounts } from '../utils/present.js';

const router = Router();

router.get(
  '/categories',
  asyncHandler(async (_req, res) => {
    const data = await prisma.category.findMany({ where: { isActive: true }, orderBy: { name: 'asc' } });
    res.json({ data });
  }),
);

router.get(
  '/associations',
  asyncHandler(async (req, res) => {
    const { q, categoryId, city } = req.query;
    const { page, pageSize, skip, take } = pageParams(req.query);
    // Yalnızca onaylı ve aktif dernekler herkese açıktır.
    const where = { status: 'APPROVED' };
    if (q) where.OR = [{ name: { contains: String(q) } }, { description: { contains: String(q) } }];
    if (categoryId && Number(categoryId)) where.categoryId = Number(categoryId);
    if (city) where.city = { contains: String(city) };
    const [total, rows] = await Promise.all([
      prisma.association.count({ where }),
      prisma.association.findMany({
        where,
        skip,
        take,
        orderBy: { name: 'asc' },
        include: { category: true },
        omit: { verificationInfo: true },
      }),
    ]);
    res.json({ data: rows.map(presentAssociation), meta: { page, pageSize, total } });
  }),
);

router.get(
  '/associations/:id',
  idParam(),
  optionalAuth,
  asyncHandler(async (req, res) => {
    const a = await prisma.association.findUnique({
      where: { id: req.params.id },
      include: { category: true, _count: { select: { memberships: { where: { status: 'ACTIVE' } } } } },
      omit: { verificationInfo: true },
    });
    if (!a || a.status !== 'APPROVED') throw notFound('Dernek bulunamadı.');
    const out = presentAssociation(a);
    out.memberCount = a._count.memberships;
    delete out._count;
    if (req.user) {
      const [membership, pending] = await Promise.all([
        prisma.membership.findFirst({ where: { userId: req.user.id, associationId: a.id, status: 'ACTIVE' } }),
        prisma.membershipApplication.findFirst({
          where: { userId: req.user.id, associationId: a.id },
          orderBy: { id: 'desc' },
        }),
      ]);
      out.myMembership = membership ? 'ACTIVE' : null;
      out.myMembershipApplication = pending ? { id: pending.id, status: pending.status } : null;
    }
    res.json({ data: out });
  }),
);

router.get(
  '/jobs',
  asyncHandler(async (req, res) => {
    const { q, categoryId, city, from, to, associationId, includeClosed } = req.query;
    const { page, pageSize, skip, take } = pageParams(req.query);
    const where = { association: { status: 'APPROVED' } };
    if (includeClosed === 'true') where.status = { in: ['PUBLISHED', 'CLOSED'] };
    else {
      where.status = 'PUBLISHED';
      where.applicationDeadline = { gte: new Date() };
    }
    if (q) where.OR = [{ title: { contains: String(q) } }, { description: { contains: String(q) } }];
    if (categoryId && Number(categoryId)) where.categoryId = Number(categoryId);
    if (associationId && Number(associationId)) where.associationId = Number(associationId);
    if (city) where.city = { contains: String(city) };
    const fromD = from ? new Date(String(from)) : null;
    const toD = to ? new Date(String(to)) : null;
    if (fromD && !isNaN(fromD) && toD && !isNaN(toD)) where.startDate = { gte: fromD, lte: toD };
    else if (fromD && !isNaN(fromD)) where.startDate = { gte: fromD };
    else if (toD && !isNaN(toD)) where.startDate = { lte: toD };

    const [total, rows] = await Promise.all([
      prisma.volunteerJob.count({ where }),
      prisma.volunteerJob.findMany({
        where,
        skip,
        take,
        orderBy: { startDate: 'asc' },
        include: { category: true, association: { select: { id: true, name: true, city: true, logoPath: true, coverPath: true } } },
      }),
    ]);
    res.json({ data: await withJobCounts(rows), meta: { page, pageSize, total } });
  }),
);

router.get(
  '/jobs/:id',
  idParam(),
  optionalAuth,
  asyncHandler(async (req, res) => {
    const job = await prisma.volunteerJob.findUnique({
      where: { id: req.params.id },
      include: { category: true, association: { omit: { verificationInfo: true } } },
    });
    if (!job) throw notFound('İlan bulunamadı.');
    // Taslak/iptal ilanlar yalnızca kendi dernek yöneticisi ve superadmin tarafından görülebilir.
    const publiclyVisible = ['PUBLISHED', 'CLOSED'].includes(job.status) && job.association.status === 'APPROVED';
    if (!publiclyVisible) {
      let allowed = req.user?.role === 'SUPERADMIN';
      if (!allowed && req.user?.role === 'ASSOCIATION_MANAGER') {
        allowed = !!(await prisma.associationManager.findFirst({ where: { userId: req.user.id, associationId: job.associationId } }));
      }
      if (!allowed) throw notFound('İlan bulunamadı.');
    }
    const [out] = await withJobCounts([job]);
    if (req.user) {
      const [app, fav, membership] = await Promise.all([
        prisma.jobApplication.findUnique({ where: { userId_jobId: { userId: req.user.id, jobId: job.id } } }),
        prisma.favorite.findUnique({ where: { userId_jobId: { userId: req.user.id, jobId: job.id } } }),
        prisma.membership.findFirst({ where: { userId: req.user.id, associationId: job.associationId, status: 'ACTIVE' } }),
      ]);
      out.myApplication = app ? { id: app.id, status: app.status } : null;
      out.isFavorite = !!fav;
      out.isMember = !!membership;
    }
    res.json({ data: out });
  }),
);

export default router;
