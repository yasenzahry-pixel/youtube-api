const env = require('../config/env');
const downloadJobService = require('../services/downloadJobService');

function startCleanupWorker() {
  setInterval(() => {
    downloadJobService.cleanupExpiredAssets().catch((error) => {
      console.error('Cleanup worker failed:', error);
    });
  }, env.cleanupIntervalMs);
}

module.exports = {
  startCleanupWorker,
};
