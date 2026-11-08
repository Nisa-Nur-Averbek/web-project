# AI_LOG.md — Yapay Zekâ Destekli Geliştirme Kaydı

Bu dosya, projede yapay zekâ desteğiyle yapılan önemli işleri kayıt altına alır.
**İnsan tarafından yapılan değişiklikler ve gerekçeleri alanlarını öğrenciler gerçekte yaptıklarında doldurmalıdır.**
Doldurulmamış alanlar bilinçli olarak boş bırakılmıştır; bu alanlara tahmini içerik yazılmamalıdır.

## Kayıt 1

| Alan | İçerik |
|---|---|
| Tarih | 2026-10-11 |
| Görev | GönüllüNet'in ilk tam iskeletinin oluşturulması (backend, veritabanı şeması, frontend, testler, belgeler) |
| Yapay zekâdan istenen | Proje gereksinim promptundaki (rol tabanlı yetkilendirme, görsel yükleme, raporlama, KVKK odaklı izin yönetimi vb.) tüm özelliklerin React + Express + Prisma/MySQL ile geliştirilmesi |
| Üretilen sonuç | `backend/` (Express API, Prisma şeması, seed, vitest/supertest testleri), `frontend/` (React + Vite arayüzü, Recharts grafikleri, bileşen testleri), README, PROBLEM.md şablonu, GitHub şablonları |
| İnsan tarafından yapılan değişiklikler | _(Öğrenciler dolduracak)_ |
| Değişikliklerin gerekçesi | _(Öğrenciler dolduracak)_ |
| Test veya doğrulama yöntemi | AI ortamında: Prisma şema doğrulaması (`prisma validate`) geçti; frontend production build ve 6 frontend bileşen testi çalıştırıldı ve geçti; backend için veritabanı gerektirmeyen 8 duman testi (CSRF, doğrulama, yetkisiz erişim, 404) elle çalıştırıldı ve geçti. **MySQL gerektiren 17 senaryolu backend testleri AI ortamında çalıştırılamadı** (Prisma motor indirmesi ağ kısıtı nedeniyle engellendi). Öğrenciler yerelde `npm test` ile çalıştırıp sonucu buraya yazmalıdır: _(sonuç)_ |

## Kayıt şablonu (kopyalayıp kullanın)

| Alan | İçerik |
|---|---|
| Tarih | |
| Görev | |
| Yapay zekâdan istenen | |
| Üretilen sonuç | |
| İnsan tarafından yapılan değişiklikler | |
| Değişikliklerin gerekçesi | |
| Test veya doğrulama yöntemi | |
