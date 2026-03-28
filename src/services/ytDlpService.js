const { spawn } = require('child_process');
const path = require('path');
const fs = require('fs/promises');
const env = require('../config/env');
const HttpError = require('../utils/httpError');
const { normalizeDownloadOptions } = require('../utils/downloadOptions');

function runYtDlp(args, { onStdout, onStderr } = {}) {
  return new Promise((resolve, reject) => {
    const child = spawn(env.ytDlpBinary, args, {
      env: {
        ...process.env,
        FFMPEG_LOCATION: env.ffmpegBinary,
      },
    });

    let stdout = '';
    let stderr = '';

    child.stdout.on('data', (chunk) => {
      const text = chunk.toString();
      stdout += text;
      if (onStdout) {
        onStdout(text);
      }
    });

    child.stderr.on('data', (chunk) => {
      const text = chunk.toString();
      stderr += text;
      if (onStderr) {
        onStderr(text);
      }
    });

    child.on('error', reject);
    child.on('close', (code) => {
      if (code === 0) {
        resolve({ stdout, stderr });
      } else {
        reject(new Error(stderr || stdout || `yt-dlp exited with code ${code}`));
      }
    });
  });
}

async function fetchMetadata(sourceUrl) {
  try {
    const { stdout } = await runYtDlp(['-J', '--no-playlist', sourceUrl]);
    const info = JSON.parse(stdout);
    const downloadOptions = normalizeDownloadOptions(info);

    return {
      videoId: info.id,
      url: info.webpage_url || sourceUrl,
      title: info.title || '',
      description: info.description || '',
      duration: info.duration || null,
      thumbnails: info.thumbnails || [],
      uploader: info.uploader || null,
      channel: info.channel || null,
      channelId: info.channel_id || null,
      uploadDate: info.upload_date || null,
      viewCount: info.view_count || null,
      webpageUrl: info.webpage_url || sourceUrl,
      downloadOptions,
      rawInfo: info,
    };
  } catch (error) {
    throw new HttpError(502, `Failed to fetch metadata from yt-dlp: ${error.message}`);
  }
}

async function downloadVideo({
  sourceUrl,
  selector,
  jobId,
  outputDir,
  onProgress,
}) {
  const template = path.join(outputDir, `${jobId}.%(ext)s`);
  const progressRegex = /\[download\]\s+(\d+(?:\.\d+)?)%/;

  try {
    await fs.mkdir(outputDir, { recursive: true });

    await runYtDlp(
      [
        '--no-playlist',
        '-f',
        selector,
        '--merge-output-format',
        'mp4',
        '-o',
        template,
        sourceUrl,
      ],
      {
        onStdout: (chunk) => {
          if (!onProgress) {
            return;
          }

          const match = chunk.match(progressRegex);
          if (match) {
            onProgress(Number.parseFloat(match[1]));
          }
        },
        onStderr: (chunk) => {
          if (!onProgress) {
            return;
          }

          const match = chunk.match(progressRegex);
          if (match) {
            onProgress(Number.parseFloat(match[1]));
          }
        },
      }
    );

    const files = await fs.readdir(outputDir);
    const filename = files.find((file) => file.startsWith(`${jobId}.`));

    if (!filename) {
      throw new Error('Downloaded file not found after yt-dlp completed.');
    }

    return {
      filePath: path.join(outputDir, filename),
      filename,
    };
  } catch (error) {
    throw new HttpError(502, `Failed to download video with yt-dlp: ${error.message}`);
  }
}

module.exports = {
  fetchMetadata,
  downloadVideo,
};
