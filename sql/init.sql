CREATE TABLE IF NOT EXISTS download_jobs (
  job_id UUID PRIMARY KEY,
  source_url TEXT NOT NULL,
  video_id TEXT NOT NULL,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  selected_option_id TEXT NOT NULL,
  selected_selector TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('queued', 'processing', 'completed', 'failed', 'expired')),
  progress NUMERIC(5,2) NOT NULL DEFAULT 0,
  local_file_path TEXT,
  s3_object_key TEXT,
  public_filename TEXT,
  failure_reason TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  completed_at TIMESTAMPTZ,
  expires_at TIMESTAMPTZ,
  deleted_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_download_jobs_status_created_at
  ON download_jobs (status, created_at);

CREATE INDEX IF NOT EXISTS idx_download_jobs_expires_at
  ON download_jobs (expires_at);
