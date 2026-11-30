# GönüllüNet

Dernekler ile gönüllüleri buluşturan bir ilan ve başvuru platformu. Dernekler ilan açıp başvuruları yönetiyor, gönüllüler ilanlara başvurup katıldıkları faaliyetlerin geçmişini tutuyor.

Canlı site: https://gonullunet.vercel.app/

Problem tanımı ve kullanıcı görüşmeleri: [PROBLEM.md](PROBLEM.md)

## Neden böyle bir proje?

Gönüllü arayan dernekler çoğunlukla WhatsApp grupları ve Excel tablolarıyla çalışıyor. Başvurular dağınık kalıyor, kimin hangi faaliyete katıldığı belgelenemiyor. GönüllüNet bu süreci tek yerde toplamayı hedefliyor.

## Neler yapılabiliyor?

Üç kullanıcı rolü var.

**Gönüllü**
- Dernekleri ve ilanları arama, favorilere ekleme
- Derneğe üyelik başvurusu, ilana başvuru, başvuruyu geri çekme
- Profil ve deneyim yönetimi, dernek tarafından doğrulanmış faaliyet geçmişi
- Hangi kişisel bilginin hangi derneğe gösterileceğini kendisi belirler (KVKK)

**Dernek yöneticisi**
- Dernek profili, logo ve kapak görseli yönetimi
- İlan oluşturma, yayımlama, kapatma ve iptal
- Üyelik ve ilan başvurularını onaylama/reddetme
- Katılımı doğrulama, dernek istatistikleri

**Süper admin**
- Dernek başvurularını onaylama/reddetme, dernekleri askıya alma
- Kullanıcı, ilan ve kategori yönetimi
- Bildirilen içeriklerin incelenmesi, işlem kayıtları

Birkaç iş kuralı: dernek onaylanmadan ilan yayımlayamaz. Gönüllü bir ilana başvurmadan önce o derneğe üye olmalı. Kontenjanı dolan veya süresi geçen ilana başvurulamaz. Yönetici yalnızca kendi derneğinin verilerine erişir. Gönüllünün profil bilgileri ancak verdiği izin kadar dernek yöneticisine görünür, izin geri çekilince erişim de kalkar.

## Kullanılan teknolojiler

- Frontend: React 18, Vite, React Router, Recharts
- Backend: Node.js, Express, Zod, Multer
- Veritabanı: MySQL, Prisma
- Kimlik doğrulama: JWT (HTTP-only çerez), bcryptjs
- Güvenlik: Helmet, CORS, CSRF başlığı kontrolü, rate limiting
- Test: Vitest, Supertest, Testing Library

## Kurulum

Node.js 18+ ve çalışan bir MySQL sunucusu gerekiyor.

```bash
git clone https://github.com/Nisa-Nur-Averbek/web-project.git
cd web-project
npm run install:all
cp backend/.env.example backend/.env
```

`backend/.env` içinde en az şunları doldurun:

- `DATABASE_URL`: örn. `mysql://root:parola@localhost:3306/gonullunet`
- `TEST_DATABASE_URL`: testler için ayrı bir veritabanı, adı `_test` ile bitmeli
- `JWT_SECRET`: en az 32 karakter (`node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"` ile üretilebilir)
- `CLIENT_ORIGIN`: geliştirmede `http://localhost:5173`
- `SUPERADMIN_EMAIL` ve `SUPERADMIN_PASSWORD`: ilk süper admin hesabı için (parola en az 12 karakter)

Diğer ayarlar `backend/.env.example` içinde açıklanıyor.

MySQL'de `gonullunet` ve `gonullunet_test` adlı iki boş veritabanı oluşturduktan sonra:

```bash
npm run db:migrate
npm run db:seed
npm run dev
```

Frontend `http://localhost:5173`, API `http://localhost:4000/api` adresinde açılır. Geliştirme sırasında Vite, `/api` isteklerini backend'e yönlendirir.

## Komutlar

| Komut | Ne yapar |
|---|---|
| `npm run dev` | Backend ve frontend'i birlikte başlatır |
| `npm run db:migrate` | Migration'ları uygular |
| `npm run db:seed` | Kategorileri ve süper admini ekler |
| `npm test` | Backend ve frontend testlerini çalıştırır |
| `npm run build` | Frontend'i derler |
| `npm start` | Backend'i production modunda başlatır |

## Testler

Backend testleri Supertest ile yazıldı ve `TEST_DATABASE_URL` ile verilen ayrı veritabanında çalışır, geliştirme verisine dokunmaz. Kapsadığı konular: kayıt ve giriş, yetkilendirme, CSRF, dernek onay akışı, başvuru kuralları ve kontenjan, profil paylaşım izinleri, faaliyet doğrulama, dosya yükleme. Frontend tarafında bileşen testleri var.

## Klasör yapısı

```
backend/
  prisma/       şema ve seed
  src/routes/   auth, public, volunteer, manager, admin
  src/middleware/, src/utils/, src/storage/
  tests/
frontend/
  src/public/   giriş yapmadan görülen sayfalar
  src/pages/    gönüllü, yönetici ve admin panelleri
  src/components/, src/context/, src/lib/
```

## Yayına alma

Frontend Vercel'de yayında. Backend için `NODE_ENV=production` ile `npm start` çalıştırılır, veritabanı şeması `npm run db:deploy --prefix backend` ile güncellenir. Frontend ve backend farklı alan adlarındaysa `COOKIE_SAMESITE=none` ve frontend tarafında `VITE_API_URL` ayarlanmalı. Production'da görseller için `STORAGE_DRIVER=s3` kullanılabilir.

## Ekip

Nisa Nur Averbek, Elif Tunçay

## Yapay zekâ kullanımı

Geliştirme sürecinde yapay zekâ araçlarından yararlandık. Hangi kısımlarda kullanıldığı ve bizim yaptığımız değişiklikler [AI_LOG.md](AI_LOG.md) dosyasında.
