// Testler her zaman ayrı test veritabanını kullanır; geliştirme verisine asla dokunmaz.
import 'dotenv/config';

const url = process.env.TEST_DATABASE_URL;
if (!url) throw new Error('TEST_DATABASE_URL tanımlı değil.');
const dbName = new URL(url).pathname.replace('/', '');
if (!dbName.endsWith('_test')) throw new Error(`Test veritabanı adı "_test" ile bitmeli: ${dbName}`);

process.env.NODE_ENV = 'test';
process.env.DATABASE_URL = url;
process.env.JWT_SECRET = process.env.JWT_SECRET && process.env.JWT_SECRET.length >= 32 ? process.env.JWT_SECRET : 'test-secret-test-secret-test-secret-1234';
process.env.STORAGE_DRIVER = 'local';
process.env.UPLOAD_DIR = 'uploads-test';
