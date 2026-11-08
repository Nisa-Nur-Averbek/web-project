import request from 'supertest';
import { beforeAll, beforeEach, afterAll, describe, expect, it } from 'vitest';
import {
  app, client, days, jobPayload, makeAdmin, makeApprovedAssociation, makeCategory, makeMember, makePublishedJob,
  PASSWORD, prisma, registerUser, resetDb, assocPayload,
} from './helpers.js';

// Geçerli 1x1 PNG
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==', 'base64');

let admin;
beforeAll(async () => { await resetDb(); });
beforeEach(async () => { await resetDb(); admin = await makeAdmin(); });
afterAll(async () => { await prisma.$disconnect(); });

describe('1-2. Kayıt ve giriş', () => {
  it('kullanıcı kaydolur, giriş yapar ve çıkışta eski oturum çerezi geçersiz olur', async () => {
    const { c, email } = await registerUser('VOLUNTEER');
    expect((await c.get('/api/auth/me')).status).toBe(200);
    // Çıkıştan önceki geçerli çerezi yakala
    const loginRes = await client().raw.post('/api/auth/login').set('X-Requested-With', 'XMLHttpRequest').send({ email, password: PASSWORD });
    expect(loginRes.status).toBe(200);
    const cookie = loginRes.headers['set-cookie'][0].split(';')[0];
    expect((await request(app).get('/api/auth/me').set('Cookie', cookie)).status).toBe(200);
    expect((await c.post('/api/auth/logout')).status).toBe(200);
    expect((await c.get('/api/auth/me')).status).toBe(401);
    // Aynı çerez sunucu tarafında da geçersizdir (tokenVersion arttı)
    expect((await request(app).get('/api/auth/me').set('Cookie', cookie)).status).toBe(401);
  });
  it('mükerrer e-posta reddedilir', async () => {
    const { email } = await registerUser('VOLUNTEER');
    const res = await client().post('/api/auth/register', { email, password: PASSWORD, firstName: 'A', lastName: 'B' });
    expect(res.status).toBe(409);
  });
  it('yanlış parola ile giriş başarısız olur', async () => {
    const { email } = await registerUser('VOLUNTEER');
    const res = await client().post('/api/auth/login', { email, password: 'YanlisParola1' });
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('INVALID_CREDENTIALS');
  });
  it('parola düz metin saklanmaz', async () => {
    const { email } = await registerUser('VOLUNTEER');
    const u = await prisma.user.findUnique({ where: { email } });
    expect(u.passwordHash).not.toContain(PASSWORD);
    expect(u.passwordHash.startsWith('$2')).toBe(true);
  });
});

describe('3-4. Yetkisiz erişim ve rol atama', () => {
  it('oturumsuz ve gönüllü kullanıcı yönetim endpointlerine erişemez', async () => {
    const v = await registerUser('VOLUNTEER');
    expect((await client().get('/api/admin/stats')).status).toBe(401);
    expect((await v.c.get('/api/admin/stats')).status).toBe(403);
    expect((await v.c.get('/api/manager/jobs')).status).toBe(403);
  });
  it('gönüllü kayıtta kendini superadmin yapamaz', async () => {
    const res = await client().post('/api/auth/register', { email: 'hack@test.com', password: PASSWORD, firstName: 'H', lastName: 'K', role: 'SUPERADMIN' });
    expect(res.status).toBe(400);
    expect(await prisma.user.findUnique({ where: { email: 'hack@test.com' } })).toBeNull();
  });
  it('CSRF başlığı olmayan değiştirici istek reddedilir', async () => {
    const res = await client().raw.post('/api/auth/login').send({ email: 'a@b.com', password: 'x' });
    expect(res.status).toBe(403);
  });
});

describe('5-6. Dernek başvurusu ve onay', () => {
  it('dernek başvurusu PENDING olur; superadmin onaylayınca APPROVED ve bildirim oluşur', async () => {
    const cat = await makeCategory();
    const m = await registerUser('ASSOCIATION_MANAGER');
    const created = await m.c.post('/api/manager/association', assocPayload(cat.id));
    expect(created.status).toBe(201);
    expect(created.body.data.status).toBe('PENDING');
    const id = created.body.data.id;
    // Onaysız dernek herkese açık listede yok
    expect((await client().get(`/api/associations/${id}`)).status).toBe(404);
    expect((await admin.c.post(`/api/admin/associations/${id}/decision`, { decision: 'REJECTED' })).status).toBe(400); // ret nedeni zorunlu
    expect((await admin.c.post(`/api/admin/associations/${id}/decision`, { decision: 'APPROVED' })).status).toBe(200);
    expect((await client().get(`/api/associations/${id}`)).status).toBe(200);
    const notes = await m.c.get('/api/notifications');
    expect(notes.body.data.some((n) => n.type === 'ASSOCIATION_APPROVED')).toBe(true);
    expect(await prisma.auditLog.count({ where: { action: 'ASSOCIATION_APPROVED' } })).toBe(1);
  });
  it('onaylanmamış dernek ilan yayımlayamaz', async () => {
    const cat = await makeCategory();
    const m = await registerUser('ASSOCIATION_MANAGER');
    await m.c.post('/api/manager/association', assocPayload(cat.id));
    const job = await m.c.post('/api/manager/jobs', jobPayload(cat.id));
    expect(job.status).toBe(201); // taslak kaydedilebilir
    expect((await m.c.post(`/api/manager/jobs/${job.body.data.id}/publish`)).status).toBe(403);
  });
  it('askıya alınan dernek ilan yayımlayamaz ve üyelik başvurusu alamaz', async () => {
    const { manager, assocId, category } = await makeApprovedAssociation(admin);
    const draft = await manager.c.post('/api/manager/jobs', jobPayload(category.id));
    expect((await admin.c.post(`/api/admin/associations/${assocId}/suspend`, { reason: 'Denetim nedeniyle' })).status).toBe(200);
    expect((await manager.c.post(`/api/manager/jobs/${draft.body.data.id}/publish`)).status).toBe(403);
    const v = await registerUser('VOLUNTEER');
    expect((await v.c.post(`/api/associations/${assocId}/join`, {})).status).toBe(409);
  });
});

describe('7. Kaynak sahipliği', () => {
  it('yönetici başka derneğin ilanını göremez ve değiştiremez', async () => {
    const a = await makeApprovedAssociation(admin, 'Dernek A');
    const b = await makeApprovedAssociation(admin, 'Dernek B');
    const jobId = await makePublishedJob(a.manager, a.category.id);
    expect((await b.manager.c.get(`/api/manager/jobs/${jobId}`)).status).toBe(404);
    expect((await b.manager.c.patch(`/api/manager/jobs/${jobId}`, jobPayload(b.category.id, { title: 'Ele geçirildi!!' }))).status).toBe(404);
    expect((await b.manager.c.post(`/api/manager/jobs/${jobId}/cancel`)).status).toBe(404);
    const job = await prisma.volunteerJob.findUnique({ where: { id: jobId } });
    expect(job.title).not.toBe('Ele geçirildi!!');
    expect(job.status).toBe('PUBLISHED');
  });
});

describe('8-10. İlan başvuru kuralları', () => {
  it('üyelik onayı olmadan ilana başvurulamaz', async () => {
    const { manager, category } = await makeApprovedAssociation(admin);
    const jobId = await makePublishedJob(manager, category.id);
    const v = await registerUser('VOLUNTEER');
    const res = await v.c.post(`/api/jobs/${jobId}/apply`, {});
    expect(res.status).toBe(403);
  });
  it('üye başvurabilir; mükerrer başvuru engellenir', async () => {
    const { manager, assocId, category } = await makeApprovedAssociation(admin);
    const jobId = await makePublishedJob(manager, category.id);
    const v = await makeMember(manager, assocId);
    expect((await v.c.post(`/api/jobs/${jobId}/apply`, {})).status).toBe(201);
    expect((await v.c.post(`/api/jobs/${jobId}/apply`, {})).status).toBe(409);
    expect(await prisma.jobApplication.count({ where: { jobId } })).toBe(1);
  });
  it('kapalı, iptal edilmiş ve süresi geçmiş ilana başvurulamaz; kontenjan dolunca da', async () => {
    const { manager, assocId, category } = await makeApprovedAssociation(admin);
    const v = await makeMember(manager, assocId);
    const closed = await makePublishedJob(manager, category.id);
    await manager.c.post(`/api/manager/jobs/${closed}/close`);
    expect((await v.c.post(`/api/jobs/${closed}/apply`, {})).status).toBe(409);
    const cancelled = await makePublishedJob(manager, category.id);
    await manager.c.post(`/api/manager/jobs/${cancelled}/cancel`);
    expect((await v.c.post(`/api/jobs/${cancelled}/apply`, {})).status).toBe(409);
    const expired = await prisma.volunteerJob.create({ data: { ...jobPayload(category.id), associationId: assocId, status: 'PUBLISHED', applicationDeadline: new Date(Date.now() - 86400000), startDate: new Date(Date.now() - 86400000), endDate: new Date() } });
    const r = await v.c.post(`/api/jobs/${expired.id}/apply`, {});
    expect(r.status).toBe(409);
    expect(r.body.error.code).toBe('DEADLINE_PASSED');
    // kontenjan 1
    const full = await makePublishedJob(manager, category.id, { quota: 1 });
    const v2 = await makeMember(manager, assocId);
    const a1 = await v.c.post(`/api/jobs/${full}/apply`, {});
    await manager.c.post(`/api/manager/job-applications/${a1.body.data.id}/decision`, { decision: 'ACCEPTED' });
    const r2 = await v2.c.post(`/api/jobs/${full}/apply`, {});
    expect(r2.status).toBe(409);
    expect(r2.body.error.code).toBe('QUOTA_FULL');
  });
  it('eş zamanlı başvuruda kabul edilen sayısı kontenjanı aşmaz', async () => {
    const { manager, assocId, category } = await makeApprovedAssociation(admin);
    const jobId = await makePublishedJob(manager, category.id, { quota: 1 });
    const vols = await Promise.all([makeMember(manager, assocId), makeMember(manager, assocId), makeMember(manager, assocId)]);
    const apps = [];
    for (const v of vols) apps.push((await v.c.post(`/api/jobs/${jobId}/apply`, {})).body.data.id);
    const results = await Promise.all(apps.map((id) => manager.c.post(`/api/manager/job-applications/${id}/decision`, { decision: 'ACCEPTED' })));
    expect(results.filter((r) => r.status === 200).length).toBe(1);
    expect(await prisma.jobApplication.count({ where: { jobId, status: 'ACCEPTED' } })).toBe(1);
  });
});

describe('11. Profil paylaşım izinleri', () => {
  it('izin verilmeyen alanlar yönetici API yanıtında bulunmaz; izin verilince ve geri çekilince güncel olur', async () => {
    const { manager, assocId } = await makeApprovedAssociation(admin);
    const v = await registerUser('VOLUNTEER');
    await v.c.put('/api/me/profile', { firstName: 'Ayşe', lastName: 'Demir', phone: '05551112233', city: 'Ankara', profession: 'Hemşire', skills: ['ilk yardım'], interests: [] });
    const join = await v.c.post(`/api/associations/${assocId}/join`, {});
    let list = (await manager.c.get('/api/manager/membership-applications')).body.data;
    const vol = list[0].volunteer;
    expect(vol.firstName).toBe('Ayşe');
    for (const f of ['email', 'phone', 'city', 'profession', 'skills']) expect(vol).not.toHaveProperty(f);
    expect(JSON.stringify(list)).not.toContain('05551112233');

    await v.c.put('/api/me/consents', { items: [{ field: 'phone', purpose: 'MEMBERSHIP_APPLICATION', associationId: assocId, granted: true }] });
    list = (await manager.c.get('/api/manager/membership-applications')).body.data;
    expect(list[0].volunteer.phone).toBe('05551112233');
    expect(list[0].volunteer).not.toHaveProperty('email');

    // Amaç ayrımı: üyelik izni, ilan başvurusu için geçerli değildir
    await manager.c.post(`/api/manager/membership-applications/${join.body.data.id}/decision`, { decision: 'APPROVED' });
    const jobId = await makePublishedJob(manager, (await makeCategory()).id);
    await v.c.post(`/api/jobs/${jobId}/apply`, {});
    const apps = (await manager.c.get('/api/manager/job-applications')).body.data;
    expect(apps[0].volunteer).not.toHaveProperty('phone');

    await v.c.put('/api/me/consents', { items: [{ field: 'phone', purpose: 'MEMBERSHIP_APPLICATION', associationId: assocId, granted: false }] });
    const members = (await manager.c.get('/api/manager/members')).body.data;
    expect(members[0].volunteer).not.toHaveProperty('phone');
    expect(await prisma.consentLog.count({ where: { userId: v.id } })).toBe(2);
  });
});

describe('12-13. Faaliyet doğrulama ve gönüllülük geçmişi', () => {
  async function setupCompletedJob() {
    const a = await makeApprovedAssociation(admin, 'Dernek A');
    const v = await makeMember(a.manager, a.assocId);
    const job = await prisma.volunteerJob.create({
      data: { ...jobPayload(a.category.id), associationId: a.assocId, status: 'PUBLISHED', startDate: new Date(Date.now() - 3 * 86400000), endDate: new Date(Date.now() - 2 * 86400000), applicationDeadline: new Date(Date.now() - 4 * 86400000) },
    });
    const app = await prisma.jobApplication.create({ data: { userId: v.id, jobId: job.id, status: 'ACCEPTED' } });
    return { a, v, job, app };
  }
  it('yalnızca yetkili dernek yöneticisi doğrulayabilir', async () => {
    const { a, app } = await setupCompletedJob();
    const other = await makeApprovedAssociation(admin, 'Dernek B');
    const volunteer = await registerUser('VOLUNTEER');
    expect((await other.manager.c.post(`/api/manager/job-applications/${app.id}/verify`, {})).status).toBe(404);
    expect((await volunteer.c.post(`/api/manager/job-applications/${app.id}/verify`, {})).status).toBe(403);
    expect((await a.manager.c.post(`/api/manager/job-applications/${app.id}/verify`, { roleDescription: 'Saha gönüllüsü' })).status).toBe(201);
    expect((await prisma.jobApplication.findUnique({ where: { id: app.id } })).status).toBe('COMPLETED');
  });
  it('faaliyet bitmeden doğrulanamaz', async () => {
    const a = await makeApprovedAssociation(admin);
    const v = await makeMember(a.manager, a.assocId);
    const jobId = await makePublishedJob(a.manager, a.category.id);
    const apply = await v.c.post(`/api/jobs/${jobId}/apply`, {});
    await a.manager.c.post(`/api/manager/job-applications/${apply.body.data.id}/decision`, { decision: 'ACCEPTED' });
    expect((await a.manager.c.post(`/api/manager/job-applications/${apply.body.data.id}/verify`, {})).status).toBe(409);
  });
  it('kendi eklenen deneyim doğrulanmış gibi görünmez', async () => {
    const { a, v, app } = await setupCompletedJob();
    await v.c.post('/api/me/experiences', { title: 'Mahalle temizliği', organization: 'Kendi grubum' });
    await a.manager.c.post(`/api/manager/job-applications/${app.id}/verify`, {});
    const h = (await v.c.get('/api/me/history')).body.data;
    expect(h.verified).toHaveLength(1);
    expect(h.verified[0].verified).toBe(true);
    expect(h.selfReported).toHaveLength(1);
    expect(h.selfReported[0].verified).toBe(false);
    expect(h.selfReported[0]).not.toHaveProperty('verifiedAt');
  });
});

describe('14. Favoriler', () => {
  it('favoriler kullanıcıya özeldir ve mükerrer kayıt oluşmaz', async () => {
    const { manager, category } = await makeApprovedAssociation(admin);
    const jobId = await makePublishedJob(manager, category.id);
    const v1 = await registerUser('VOLUNTEER');
    const v2 = await registerUser('VOLUNTEER');
    await v1.c.put(`/api/me/favorites/${jobId}`);
    await v1.c.put(`/api/me/favorites/${jobId}`);
    expect(await prisma.favorite.count({ where: { userId: v1.id, jobId } })).toBe(1);
    expect((await v1.c.get('/api/me/favorites')).body.data).toHaveLength(1);
    expect((await v2.c.get('/api/me/favorites')).body.data).toHaveLength(0);
    await v2.c.delete(`/api/me/favorites/${jobId}`); // başkasının favorisini silemez
    expect((await v1.c.get('/api/me/favorites')).body.data).toHaveLength(1);
    expect((await client().put(`/api/me/favorites/${jobId}`)).status).toBe(401);
  });
});

describe('15. Raporlama', () => {
  it('yönetici yalnızca kendi derneğinin istatistiklerini görür', async () => {
    const a = await makeApprovedAssociation(admin, 'Dernek A');
    const b = await makeApprovedAssociation(admin, 'Dernek B');
    const jobA = await makePublishedJob(a.manager, a.category.id);
    await makePublishedJob(b.manager, b.category.id);
    const v = await makeMember(a.manager, a.assocId);
    await v.c.post(`/api/jobs/${jobA}/apply`, {});
    const ra = (await a.manager.c.get('/api/manager/reports/overview')).body.data;
    const rb = (await b.manager.c.get('/api/manager/reports/overview')).body.data;
    expect(ra.cards.activeJobs).toBe(1);
    expect(ra.cards.pendingJobApplications).toBe(1);
    expect(ra.monthlyApplications).toHaveLength(12);
    expect(rb.cards.pendingJobApplications).toBe(0);
    expect(rb.applicationsPerJob.every((j) => j.jobId !== jobA)).toBe(true);
    expect((await v.c.get('/api/manager/reports/overview')).status).toBe(403);
    expect((await a.manager.c.get('/api/admin/stats')).status).toBe(403);
    expect((await admin.c.get('/api/admin/stats')).status).toBe(200);
  });
});

describe('16. Bildirimler', () => {
  it('bildirimler başka kullanıcılar tarafından görüntülenemez veya okundu yapılamaz', async () => {
    const { manager, assocId } = await makeApprovedAssociation(admin);
    const v = await registerUser('VOLUNTEER');
    const other = await registerUser('VOLUNTEER');
    const join = await v.c.post(`/api/associations/${assocId}/join`, {});
    await manager.c.post(`/api/manager/membership-applications/${join.body.data.id}/decision`, { decision: 'APPROVED' });
    const mine = (await v.c.get('/api/notifications')).body.data;
    expect(mine.length).toBeGreaterThan(0);
    expect((await other.c.get('/api/notifications')).body.data).toHaveLength(0);
    expect((await other.c.post(`/api/notifications/${mine[0].id}/read`)).status).toBe(404);
    expect((await v.c.post(`/api/notifications/${mine[0].id}/read`)).status).toBe(200);
    expect((await client().get('/api/notifications')).status).toBe(401);
  });
});

describe('17. Dosya yükleme', () => {
  it('geçerli görseli yükler ve profilde gösterir; yetkisiz ve desteklenmeyen dosyaları reddeder', async () => {
    const { manager } = await makeApprovedAssociation(admin);
    const up = await manager.raw.post('/api/manager/association/logo').set('X-Requested-With', 'XMLHttpRequest').attach('file', PNG, { filename: '../../evil.png', contentType: 'image/png' });
    expect(up.status).toBe(200);
    expect(up.body.data.logoUrl).toMatch(/^\/uploads\/logos\/[0-9a-f-]{36}\.png$/); // dosya adı sunucuda üretilir
    const me = (await manager.c.get('/api/manager/association')).body.data;
    expect(me.logoUrl).toBe(up.body.data.logoUrl);

    const fakePng = await manager.raw.post('/api/manager/association/cover').set('X-Requested-With', 'XMLHttpRequest').attach('file', Buffer.from('<?php echo 1; ?>'), { filename: 'x.png', contentType: 'image/png' });
    expect(fakePng.status).toBe(400);
    const svg = await manager.raw.post('/api/manager/association/cover').set('X-Requested-With', 'XMLHttpRequest').attach('file', Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"></svg>'), { filename: 'x.svg', contentType: 'image/svg+xml' });
    expect(svg.status).toBe(400);
    const big = Buffer.concat([PNG, Buffer.alloc(3 * 1024 * 1024)]);
    const tooBig = await manager.raw.post('/api/manager/association/cover').set('X-Requested-With', 'XMLHttpRequest').attach('file', big, { filename: 'b.png', contentType: 'image/png' });
    expect(tooBig.status).toBe(400);

    const vol = await registerUser('VOLUNTEER');
    const denied = await vol.raw.post('/api/manager/association/logo').set('X-Requested-With', 'XMLHttpRequest').attach('file', PNG, 'a.png');
    expect(denied.status).toBe(403);
    const anon = await client().raw.post('/api/manager/association/logo').set('X-Requested-With', 'XMLHttpRequest').attach('file', PNG, 'a.png');
    expect(anon.status).toBe(401);
  });
});

describe('Üyelik kuralları', () => {
  it('tek aktif üyelik, çoklu dernek üyeliği ve ayrılmanın diğer üyelikleri etkilememesi', async () => {
    const a = await makeApprovedAssociation(admin, 'Dernek A');
    const b = await makeApprovedAssociation(admin, 'Dernek B');
    const v = await makeMember(a.manager, a.assocId);
    const joinB = await v.c.post(`/api/associations/${b.assocId}/join`, {});
    await b.manager.c.post(`/api/manager/membership-applications/${joinB.body.data.id}/decision`, { decision: 'APPROVED' });
    expect((await v.c.post(`/api/associations/${a.assocId}/join`, {})).status).toBe(409); // zaten üye
    const ms = (await v.c.get('/api/me/memberships')).body.data;
    expect(ms).toHaveLength(2);
    await v.c.post(`/api/me/memberships/${ms.find((m) => m.associationId === a.assocId).id}/leave`);
    const after = (await v.c.get('/api/me/memberships')).body.data;
    expect(after.find((m) => m.associationId === b.assocId).status).toBe('ACTIVE');
    expect(after.find((m) => m.associationId === a.assocId).status).toBe('LEFT');
  });
});
