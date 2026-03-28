const path = require('path');
const dotenv = require('dotenv');

dotenv.config();

const toNumber = (value, fallback) => {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
};

const rootDir = path.resolve(__dirname, '..', '..');
const defaultDatabaseUrl = process.env.DATABASE_URL
  || 'postgres://postgres:postgres@localhost:5432/youtube_api';

module.exports = {
  nodeEnv: process.env.NODE_ENV || 'development',
  port: toNumber(process.env.PORT, 3000),
  databaseUrl: defaultDatabaseUrl,
  awsRegion: process.env.AWS_REGION || 'us-east-1',
  awsS3Bucket: process.env.AWS_S3_BUCKET || '',
  awsAccessKeyId: process.env.AWS_ACCESS_KEY_ID || '',
  awsSecretAccessKey: process.env.AWS_SECRET_ACCESS_KEY || '',
  awsSessionToken: process.env.AWS_SESSION_TOKEN || '',
  downloadTtlMs: toNumber(process.env.DOWNLOAD_TTL_MS, 60 * 60 * 1000),
  cleanupIntervalMs: toNumber(process.env.CLEANUP_INTERVAL_MS, 5 * 60 * 1000),
  queuePollIntervalMs: toNumber(process.env.QUEUE_POLL_INTERVAL_MS, 5 * 1000),
  tempDir: process.env.TEMP_DIR || path.join(rootDir, 'storage', 'tmp'),
  ytDlpBinary: process.env.YT_DLP_BINARY || 'yt-dlp',
  ffmpegBinary: process.env.FFMPEG_BINARY || 'ffmpeg',
  appBaseUrl: process.env.APP_BASE_URL || '',
};
