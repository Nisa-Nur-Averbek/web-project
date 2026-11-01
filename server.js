import { assertConfig, config } from './config.js';
import { createApp } from './app.js';
import { prisma } from './db.js';

assertConfig();
const app = createApp();
const server = app.listen(config.port, () => {
  console.log(`GönüllüNet API http://localhost:${config.port} (${config.env})`);
});

const shutdown = async () => {
  server.close();
  await prisma.$disconnect();
  process.exit(0);
};
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
