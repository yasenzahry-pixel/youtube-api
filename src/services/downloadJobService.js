const fs = require('fs/promises');
const path = require('path');
const env = require('../config/env');
const HttpError = require('../utils/httpError');
const { normalizeSource } = require('../utils/youtube');
const { resolveOptionById } = require('../utils/downloadOptions');
const ytDlpService = require('./ytDlpService');
const repository = require('./downloadJobRepository');
const storageService = require('./storageService');

async function getMetadata(input) {
  const source = await normalizeSource(input);
  const metadata = await ytDlpService.fetchMetadata(source.url);

  return {
    videoId: source.videoId,
    url: source.url,
    title: metadata.title,
    description: metadata.description,
    duration: metadata.duration,
    thumbnails: metadata.thumbnails,
    uploader: metadata.uploader,
    channel: metadata.channel,
    channelId: metadata.channelId,
    uploadDate: metadata.uploadDate,
    viewCount: metadata.viewCount,
    webpageUrl: metadata.webpageUrl,
    downloadOptions: metadata.downloadOptions.map((option) => ({
      optionId: option.optionId,
      ext: option.ext,
      resolution: option.resolution,
      fps: option.fps,
      filesize: option.filesize,
      formatNote: option.formatNote,
      codecSummary: option.codecSummary,
    })),
    _internal: metadata,
  };
}

async function createDownloadJob(input) {
  const source = await normalizeSource(input);
  const optionId = typeof input.optionId === 'string' ? input.optionId.trim() : '';

  if (!optionId) {
    throw new HttpError(400, 'optionId is required.');
  }

  const metadata = await ytDlpService.fetchMetadata(source.url);
  const selectedOption = resolveOptionById(metadata.downloadOptions, optionId);

  if (!selectedOption) {
    throw new HttpError(400, 'Invalid optionId for this video.');
  }

  const job = await repository.createJob({
    sourceUrl: source.url,
    videoId: source.videoId,
    metadata: {
      videoId: metadata.videoId,
      title: metadata.title,
      duration: metadata.duration,
      uploader: metadata.uploader,
      channel: metadata.channel,
      webpageUrl: metadata.webpageUrl,
    },
    selectedOptionId: selectedOption.optionId,
    selectedSelector: selectedOption.selector,
  });

  return job;
}

function serializeJob(job) {
  return {
    jobId: job.jobId,
    status: job.status,
    progress: job.progress,
    selectedOptionId: job.selectedOptionId,
    filename: job.publicFilename,
    error: job.failureReason,
    expiresAt: job.expiresAt,
    createdAt: job.createdAt,
    completedAt: job.completedAt,
    metadata: job.metadata,
  };
}

async function getJobOrThrow(jobId) {
  const job = await repository.getJob(jobId);

  if (!job) {
    throw new HttpError(404, 'Download job not found.');
  }

  return job;
}

async function getDownloadUrl(jobId) {
  const job = await getJobOrThrow(jobId);

  if (job.status === 'expired') {
    throw new HttpError(410, 'This download has expired.');
  }

  if (job.status !== 'completed') {
    throw new HttpError(409, 'The file is not ready for download yet.');
  }

  if (!job.s3ObjectKey) {
    throw new HttpError(404, 'Download file is missing.');
  }

  if (job.expiresAt && new Date(job.expiresAt).getTime() <= Date.now()) {
    await repository.markExpired(job.jobId);
    throw new HttpError(410, 'This download has expired.');
  }

  const url = await storageService.createDownloadUrl(job.s3ObjectKey);
  return { url, job };
}

async function processNextJob() {
  const job = await repository.getNextQueuedJob();

  if (!job) {
    return false;
  }

  const jobDir = path.join(env.tempDir, job.jobId);

  try {
    const result = await ytDlpService.downloadVideo({
      sourceUrl: job.sourceUrl,
      selector: job.selectedSelector,
      jobId: job.jobId,
      outputDir: jobDir,
      onProgress: (progress) => repository.updateJobProgress(job.jobId, progress),
    });

    const objectKey = await storageService.uploadFile({
      jobId: job.jobId,
      filePath: result.filePath,
      filename: result.filename,
    });

    await repository.markJobCompleted(job.jobId, {
      localFilePath: result.filePath,
      s3ObjectKey: objectKey,
      publicFilename: result.filename,
      expiresAt: new Date(Date.now() + env.downloadTtlMs),
    });

    await fs.rm(jobDir, { recursive: true, force: true });
    return true;
  } catch (error) {
    await repository.markJobFailed(job.jobId, error.message);
    await fs.rm(jobDir, { recursive: true, force: true });
    return true;
  }
}

async function cleanupExpiredAssets() {
  const expiredJobs = await repository.findExpiredCompletedJobs();

  for (const job of expiredJobs) {
    try {
      await storageService.deleteObject(job.s3ObjectKey);
    } finally {
      await repository.markExpired(job.jobId);
    }
  }

  const staleJobs = await repository.findStaleTemporaryJobs();
  for (const job of staleJobs) {
    if (job.localFilePath) {
      const jobDir = path.dirname(job.localFilePath);
      await fs.rm(jobDir, { recursive: true, force: true }).catch(() => {});
    }
  }
}

module.exports = {
  getMetadata,
  createDownloadJob,
  serializeJob,
  getJobOrThrow,
  getDownloadUrl,
  processNextJob,
  cleanupExpiredAssets,
};
