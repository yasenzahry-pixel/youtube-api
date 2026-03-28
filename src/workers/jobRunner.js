const env = require('../config/env');
const downloadJobService = require('../services/downloadJobService');

let processing = false;

async function tick() {
  if (processing) {
    return;
  }

  processing = true;

  try {
    let hadWork = false;

    do {
      hadWork = await downloadJobService.processNextJob();
    } while (hadWork);
  } finally {
    processing = false;
  }
}

function startJobRunner() {
  setInterval(() => {
    tick().catch((error) => {
      console.error('Job runner failed:', error);
    });
  }, env.queuePollIntervalMs);

  tick().catch((error) => {
    console.error('Initial job runner tick failed:', error);
  });
}

module.exports = {
  startJobRunner,
};
