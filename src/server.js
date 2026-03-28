const fs = require('fs/promises');
const env = require('./config/env');
const createApp = require('./app');
const { initDb } = require('./db/init');
const repository = require('./services/downloadJobRepository');
const { startJobRunner } = require('./workers/jobRunner');
const { startCleanupWorker } = require('./workers/cleanupWorker');

async function start() {
  await fs.mkdir(env.tempDir, { recursive: true });
  await initDb();
  await repository.markInterruptedJobsFailed();

  const app = createApp();
  app.listen(env.port, () => {
    console.log(`Server listening on port ${env.port}`);
  });

  startJobRunner();
  startCleanupWorker();
}

start().catch((error) => {
  console.error('Failed to start server:', error);
  process.exit(1);
});
