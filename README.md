# YouTube Downloading API

Express API for YouTube metadata lookup and async download jobs using `yt-dlp`, Postgres, and S3.

## Endpoints

### `POST /api/v1/metadata`

Request:

```json
{
  "url": "https://www.youtube.com/watch?v=dQw4w9WgXcQ"
}
```

Response:

```json
{
  "videoId": "dQw4w9WgXcQ",
  "url": "https://www.youtube.com/watch?v=dQw4w9WgXcQ",
  "title": "Example title",
  "description": "Example description",
  "duration": 213,
  "thumbnails": [],
  "uploader": "Example uploader",
  "channel": "Example channel",
  "channelId": "UC123",
  "uploadDate": "20240101",
  "viewCount": 12345,
  "webpageUrl": "https://www.youtube.com/watch?v=dQw4w9WgXcQ",
  "downloadOptions": [
    {
      "optionId": "137_mp4_1080_30",
      "ext": "mp4",
      "resolution": "1080p",
      "fps": 30,
      "filesize": 12345678,
      "formatNote": "1080p",
      "codecSummary": "avc1.640028 + mp4a.40.2"
    }
  ]
}
```

### `POST /api/v1/downloads`

Request:

```json
{
  "url": "https://www.youtube.com/watch?v=dQw4w9WgXcQ",
  "optionId": "137_mp4_1080_30"
}
```

Response:

```json
{
  "jobId": "uuid",
  "status": "queued"
}
```

### `GET /api/v1/downloads/:jobId`

Returns job state, progress, metadata snapshot, and expiry.

### `GET /api/v1/downloads/:jobId/file`

Redirects to a signed S3 download URL when the job is completed and not expired.

### `GET /health`

Basic health check.

## Local development

1. Copy `.env.example` to `.env`.
2. Set your AWS S3 credentials and bucket.
3. If you run the API directly on your machine, keep `DATABASE_URL` pointing at `localhost`.
4. If you run through Docker Compose/Coolify, the API service overrides `DATABASE_URL` to use the internal `postgres` hostname automatically.
5. Start the stack:

```bash
docker compose up --build
```

The API container installs `yt-dlp` and `ffmpeg`. Finished downloads are uploaded to S3, and expired assets are deleted automatically after the configured TTL.

## Coolify / EC2 notes

- Deploy this repo as a Docker Compose service in Coolify.
- Add all `.env` variables in Coolify, especially S3 credentials and bucket name.
- Use a persistent volume for Postgres.
- Keep the S3 bucket in the same AWS region as the EC2 instance when possible.
