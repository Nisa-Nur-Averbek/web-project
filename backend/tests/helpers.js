import request from 'supertest';
import bcrypt from 'bcryptjs';
import { createApp } from '../src/app.js';
import { prisma } from '../src/db.js';

export const app = createApp();
export { prisma };

/** Çerezleri koruyan, CSRF başlığını otomatik ekleyen test istemcisi. */
export function client() {
  const agent = request.agent(app);
  const c = { raw: agent };
  for (const m of ['get', 'post', 'put', 'patch', 'delete']) {
    c[m] = (url, body) => {
      const r = agent[m](url).set('X-Requested-With', 'XMLHttpRequest');
      return body !== undefined ? r.send(body) : r;
    };
  }
  return c;
}

export async function resetDb() {
  const tables = [
    'ContentReport', 'AuditLog', 'Notification', 'VolunteerActivity', 'VolunteerExperience', 'ConsentLog', 'ProfileConsent',
    'Favorite', 'JobApplication', 'VolunteerJob', 'Membership', 'MembershipApplication', 'AssociationApplication',
    'AssociationManager', 'Association', 'Category', 'VolunteerProfile', 'User',
  ];
  await prisma.$executeRawUnsafe('SET FOREIGN_KEY_CHECKS = 0');
  for (const t of tables) await prisma.$executeRawUnsafe(`TRUNCATE TABLE \`${t}\``);
  await prisma.$executeRawUnsafe('SET FOREIGN_KEY_CHECKS = 1');
}

export const PASSWORD = 'Parola12345';
let counter = 0;
const uniq = () => `${Date.now()}${counter++}`;

export async function registerUser(role = 'VOLUNTEER', overrides = {}) {
  const c = client();
  const email = overrides.email ?? `u${uniq()}@test.com`;
  const res = await c.post('/api/auth/register', { email, password: PASSWORD, firstName: 'Test', lastName: 'Kullanıcı', role });
  if (res.status !== 201) throw new Error('register failed: ' + JSON.stringify(res.body));
  return { c, email, id: res.body.data.id };
}

export async function makeAdmin() {
  const email = `admin${uniq()}@test.com`;
  const user = await prisma.user.create({
    data: { email, passwordHash: await bcrypt.hash(PASSWORD, 4), role: 'SUPERADMIN', profile: { create: { firstName: 'Ad', lastName: 'Min' } } },
  });
  const c = client();
  const res = await c.post('/api/auth/login', { email, password: PASSWORD });
  if (res.status !== 200) throw new Error('admin login failed');
  return { c, email, id: user.id };
}

export async function makeCategory(name = 'Çevre') {
  return prisma.category.upsert({ where: { name }, update: {}, create: { name } });
}

export const days = (n) => new Date(Date.now() + n * 86400000).toISOString();

export function assocPayload(categoryId, name = 'Yeşil Gelecek Derneği') {
  return {
    name, description: 'Doğa koruma ve çevre eğitimi faaliyetleri yürüten dernek.', categoryId, city: 'İstanbul',
    contactEmail: 'iletisim@yesil.org',
  };
}
export function jobPayload(categoryId, overrides = {}) {
  return {
    title: 'Sahil temizliği etkinliği', description: 'Hafta sonu sahil temizliği için gönüllüler aranıyor.', categoryId,
    city: 'İstanbul', startDate: days(10), endDate: days(11), applicationDeadline: days(5), quota: 5, requiredSkills: [], ...overrides,
  };
}

/** Onaylı dernek + yöneticisi döner. */
export async function makeApprovedAssociation(admin, name) {
  const cat = await makeCategory();
  const manager = await registerUser('ASSOCIATION_MANAGER');
  const created = await manager.c.post('/api/manager/association', assocPayload(cat.id, name));
  if (created.status !== 201) throw new Error('assoc create failed: ' + JSON.stringify(created.body));
  const assocId = created.body.data.id;
  const dec = await admin.c.post(`/api/admin/associations/${assocId}/decision`, { decision: 'APPROVED' });
  if (dec.status !== 200) throw new Error('approve failed: ' + JSON.stringify(dec.body));
  return { manager, assocId, category: cat };
}

export async function makePublishedJob(manager, categoryId, overrides = {}) {
  const j = await manager.c.post('/api/manager/jobs', jobPayload(categoryId, overrides));
  if (j.status !== 201) throw new Error('job create failed: ' + JSON.stringify(j.body));
  const p = await manager.c.post(`/api/manager/jobs/${j.body.data.id}/publish`);
  if (p.status !== 200) throw new Error('publish failed: ' + JSON.stringify(p.body));
  return j.body.data.id;
}

/** Gönüllüyü derneğe üye yapar (başvuru + yönetici onayı). */
export async function makeMember(manager, assocId) {
  const v = await registerUser('VOLUNTEER');
  const join = await v.c.post(`/api/associations/${assocId}/join`, {});
  if (join.status !== 201) throw new Error('join failed: ' + JSON.stringify(join.body));
  const dec = await manager.c.post(`/api/manager/membership-applications/${join.body.data.id}/decision`, { decision: 'APPROVED' });
  if (dec.status !== 200) throw new Error('membership approve failed: ' + JSON.stringify(dec.body));
  return v;
}
