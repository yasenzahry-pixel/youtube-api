const asyncHandler = require('../utils/asyncHandler');
const downloadJobService = require('../services/downloadJobService');

const createDownload = asyncHandler(async (req, res) => {
  const job = await downloadJobService.createDownloadJob(req.body || {});
  res.status(202).json({
    jobId: job.jobId,
    status: job.status,
  });
});

const getDownloadStatus = asyncHandler(async (req, res) => {
  const job = await downloadJobService.getJobOrThrow(req.params.jobId);
  res.json(downloadJobService.serializeJob(job));
});

const getDownloadFile = asyncHandler(async (req, res) => {
  const result = await downloadJobService.getDownloadUrl(req.params.jobId);
  res.redirect(result.url);
});

module.exports = {
  createDownload,
  getDownloadStatus,
  getDownloadFile,
};
