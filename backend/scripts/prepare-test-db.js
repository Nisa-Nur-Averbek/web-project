// Test veritabanına migration uygular. Yalnızca adı "_test" ile biten veritabanlarında çalışır.
import 'dotenv/config';
import { spawnSync } from 'node:child_process';

const url = process.env.TEST_DATABASE_URL;
if (!url) {
  console.error('TEST_DATABASE_URL tanımlı değil (.env dosyasına ekleyin, örn: mysql://root:parola@localhost:3306/gonullunet_test).');
  process.exit(1);
}
const dbName = new URL(url).pathname.replace('/', '');
if (!dbName.endsWith('_test')) {
  console.error(`Güvenlik: test veritabanı adı "_test" ile bitmelidir (şu an: "${dbName}"). Geliştirme verisi silinmesin diye durduruldu.`);
  process.exit(1);
}
const cmd = process.platform === 'win32' ? 'npx.cmd' : 'npx';
const r = spawnSync(cmd, ['prisma', 'migrate', 'deploy'], { stdio: 'inherit', env: { ...process.env, DATABASE_URL: url }, shell: process.platform === 'win32' });
process.exit(r.status ?? 1);
