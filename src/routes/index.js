const express = require('express');
const metadataController = require('../controllers/metadataController');
const downloadController = require('../controllers/downloadController');

const router = express.Router();

router.get('/health', (req, res) => {
  res.json({ ok: true });
});

router.post('/api/v1/metadata', metadataController.fetchMetadata);
router.post('/api/v1/downloads', downloadController.createDownload);
router.get('/api/v1/downloads/:jobId', downloadController.getDownloadStatus);
router.get('/api/v1/downloads/:jobId/file', downloadController.getDownloadFile);

module.exports = router;
