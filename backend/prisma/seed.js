// Güvenli seed: kategoriler + (isteğe bağlı) ilk superadmin.
// Superadmin bilgileri yalnızca ortam değişkenlerinden okunur; kaynak koduna yazılmaz.
import 'dotenv/config';
import bcrypt from 'bcryptjs';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();
const CATEGORIES = ['Çevre', 'Eğitim', 'Sağlık', 'Hayvan Hakları', 'Afet ve Acil Durum', 'Sosyal Yardım', 'Kültür ve Sanat', 'Spor', 'Teknoloji', 'Çocuk ve Gençlik', 'Yaşlı Bakımı', 'Engelli Hakları'];

async function main() {
  for (const name of CATEGORIES) {
    await prisma.category.upsert({ where: { name }, update: {}, create: { name } });
  }
  console.log(`${CATEGORIES.length} kategori hazır.`);

  const email = process.env.SUPERADMIN_EMAIL?.trim().toLowerCase();
  const password = process.env.SUPERADMIN_PASSWORD;
  if (!email || !password) {
    console.log('SUPERADMIN_EMAIL / SUPERADMIN_PASSWORD tanımlı değil; superadmin oluşturulmadı.');
    return;
  }
  if (password.length < 12) throw new Error('SUPERADMIN_PASSWORD en az 12 karakter olmalıdır.');
  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) {
    console.log('Superadmin zaten var; değiştirilmedi.');
    return;
  }
  const passwordHash = await bcrypt.hash(password, 12);
  await prisma.user.create({
    data: { email, passwordHash, role: 'SUPERADMIN', profile: { create: { firstName: 'Sistem', lastName: 'Yöneticisi' } } },
  });
  console.log(`Superadmin oluşturuldu: ${email}`);
}

main().finally(() => prisma.$disconnect());
