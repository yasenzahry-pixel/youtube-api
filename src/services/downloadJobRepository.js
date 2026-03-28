const crypto = require('crypto');
const pool = require('../db/pool');

function mapRow(row) {
  if (!row) {
    return null;
  }

  return {
    jobId: row.job_id,
    sourceUrl: row.source_url,
    videoId: row.video_id,
    metadata: row.metadata,
    selectedOptionId: row.selected_option_id,
    selectedSelector: row.selected_selector,
    status: row.status,
    progress: Number(row.progress || 0),
    localFilePath: row.local_file_path,
    s3ObjectKey: row.s3_object_key,
    publicFilename: row.public_filename,
    failureReason: row.failure_reason,
    createdAt: row.created_at,
    completedAt: row.completed_at,
    expiresAt: row.expires_at,
    deletedAt: row.deleted_at,
  };
}

async function createJob({
  sourceUrl,
  videoId,
  metadata,
  selectedOptionId,
  selectedSelector,
}) {
  const jobId = crypto.randomUUID();
  const result = await pool.query(
    `INSERT INTO download_jobs (
      job_id, source_url, video_id, metadata, selected_option_id, selected_selector, status
    )
    VALUES ($1, $2, $3, $4, $5, $6, 'queued')
    RETURNING *`,
    [jobId, sourceUrl, videoId, JSON.stringify(metadata), selectedOptionId, selectedSelector]
  );

  return mapRow(result.rows[0]);
}

async function getJob(jobId) {
  const result = await pool.query('SELECT * FROM download_jobs WHERE job_id = $1', [jobId]);
  return mapRow(result.rows[0]);
}

async function getNextQueuedJob() {
  const client = await pool.connect();

  try {
    await client.query('BEGIN');
    const result = await client.query(
      `SELECT * FROM download_jobs
       WHERE status = 'queued'
       ORDER BY created_at ASC
       FOR UPDATE SKIP LOCKED
       LIMIT 1`
    );

    if (!result.rows[0]) {
      await client.query('COMMIT');
      return null;
    }

    await client.query(
      `UPDATE download_jobs
       SET status = 'processing', updated_at = NOW()
       WHERE job_id = $1`,
      [result.rows[0].job_id]
    );

    await client.query('COMMIT');
    return getJob(result.rows[0].job_id);
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}

async function updateJobProgress(jobId, progress) {
  await pool.query(
    `UPDATE download_jobs
     SET progress = $2, updated_at = NOW()
     WHERE job_id = $1`,
    [jobId, progress]
  );
}

async function markJobCompleted(jobId, { localFilePath, s3ObjectKey, publicFilename, expiresAt }) {
  const result = await pool.query(
    `UPDATE download_jobs
     SET status = 'completed',
         progress = 100,
         local_file_path = $2,
         s3_object_key = $3,
         public_filename = $4,
         completed_at = NOW(),
         expires_at = $5,
         updated_at = NOW()
     WHERE job_id = $1
     RETURNING *`,
    [jobId, localFilePath, s3ObjectKey, publicFilename, expiresAt]
  );

  return mapRow(result.rows[0]);
}

async function markJobFailed(jobId, failureReason) {
  const result = await pool.query(
    `UPDATE download_jobs
     SET status = 'failed',
         failure_reason = $2,
         updated_at = NOW()
     WHERE job_id = $1
     RETURNING *`,
    [jobId, failureReason]
  );

  return mapRow(result.rows[0]);
}

async function markExpired(jobId) {
  const result = await pool.query(
    `UPDATE download_jobs
     SET status = 'expired',
         deleted_at = NOW(),
         updated_at = NOW()
     WHERE job_id = $1
     RETURNING *`,
    [jobId]
  );

  return mapRow(result.rows[0]);
}

async function findExpiredCompletedJobs() {
  const result = await pool.query(
    `SELECT * FROM download_jobs
     WHERE status = 'completed'
       AND expires_at IS NOT NULL
       AND expires_at <= NOW()`
  );

  return result.rows.map(mapRow);
}

async function findStaleTemporaryJobs() {
  const result = await pool.query(
    `SELECT * FROM download_jobs
     WHERE status IN ('failed', 'processing', 'queued')
       AND local_file_path IS NOT NULL`
  );

  return result.rows.map(mapRow);
}

async function markInterruptedJobsFailed() {
  await pool.query(
    `UPDATE download_jobs
     SET status = 'failed',
         failure_reason = COALESCE(failure_reason, 'Processing interrupted by server restart.'),
         updated_at = NOW()
     WHERE status IN ('queued', 'processing')`
  );
}

module.exports = {
  createJob,
  getJob,
  getNextQueuedJob,
  updateJobProgress,
  markJobCompleted,
  markJobFailed,
  markExpired,
  findExpiredCompletedJobs,
  findStaleTemporaryJobs,
  markInterruptedJobsFailed,
};
