// Gönüllü profil alanlarının paylaşım izni mantığı.
// Ad ve soyad, başvuru yapıldığı için her zaman görünür. Diğer alanlar yalnızca izin varsa döner.
export const CONSENT_FIELDS = ['phone', 'email', 'city', 'profession', 'skills', 'interests', 'experiences'];
export const CONSENT_PURPOSES = ['MEMBERSHIP_APPLICATION', 'JOB_APPLICATION'];

/** Belirli bir amaç ve dernek için izin verilmiş alanları döndürür. Dernek özel kaydı "ALL" kaydını ezer. */
export async function grantedFields(db, userId, purpose, associationId) {
  const rows = await db.profileConsent.findMany({
    where: { userId, purpose, scopeKey: { in: ['ALL', String(associationId)] } },
  });
  const result = {};
  for (const r of rows.filter((r) => r.scopeKey === 'ALL')) result[r.field] = r.granted;
  for (const r of rows.filter((r) => r.scopeKey !== 'ALL')) result[r.field] = r.granted;
  return new Set(Object.keys(result).filter((f) => result[f]));
}

/** Dernek yöneticisine dönecek gönüllü görünümü: izinsiz alanlar yanıta hiç eklenmez. */
export async function buildApplicantView(db, userId, purpose, associationId) {
  const user = await db.user.findUnique({ where: { id: userId }, include: { profile: true } });
  const allowed = await grantedFields(db, userId, purpose, associationId);
  const p = user.profile;
  const view = { id: user.id, firstName: p?.firstName ?? '', lastName: p?.lastName ?? '' };
  if (allowed.has('email')) view.email = user.email;
  if (allowed.has('phone')) view.phone = p?.phone ?? null;
  if (allowed.has('city')) view.city = p?.city ?? null;
  if (allowed.has('profession')) view.profession = p?.profession ?? null;
  if (allowed.has('skills')) view.skills = p?.skills ?? [];
  if (allowed.has('interests')) view.interests = p?.interests ?? [];
  if (allowed.has('experiences')) {
    const exps = await db.volunteerExperience.findMany({ where: { userId }, orderBy: { createdAt: 'desc' } });
    view.experiences = exps.map((e) => ({ ...e, verified: false }));
  }
  view.sharedFields = [...allowed];
  return view;
}
