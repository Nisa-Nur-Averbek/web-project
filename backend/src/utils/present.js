import { prisma } from '../db.js';
import { storage } from '../storage/index.js';

export const presentAssociation = (a) => {
  if (!a) return a;
  const { logoPath, coverPath, ...rest } = a;
  return { ...rest, logoUrl: storage.url(logoPath), coverUrl: storage.url(coverPath) };
};

export const isJobOpen = (job, acceptedCount = 0) =>
  job.status === 'PUBLISHED' && new Date(job.applicationDeadline) >= new Date() && acceptedCount < job.quota;

/** İlanlara kabul edilmiş başvuru sayısı ve açık/kapalı bilgisini ekler. */
export async function withJobCounts(jobs) {
  if (!jobs.length) return [];
  const counts = await prisma.jobApplication.groupBy({
    by: ['jobId'],
    where: { jobId: { in: jobs.map((j) => j.id) }, status: { in: ['ACCEPTED', 'COMPLETED'] } },
    _count: { _all: true },
  });
  const map = new Map(counts.map((c) => [c.jobId, c._count._all]));
  return jobs.map((j) => {
    const acceptedCount = map.get(j.id) ?? 0;
    const out = { ...j, acceptedCount, isOpen: isJobOpen(j, acceptedCount) };
    if (j.association) out.association = presentAssociation(j.association);
    return out;
  });
}

export const pageParams = (q) => {
  const page = Math.max(1, Number(q.page) || 1);
  const pageSize = Math.min(50, Math.max(1, Number(q.pageSize) || 12));
  return { page, pageSize, skip: (page - 1) * pageSize, take: pageSize };
};
