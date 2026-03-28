const axios = require('axios');
const HttpError = require('./httpError');

const VIDEO_ID_PATTERN = /^[a-zA-Z0-9_-]{11}$/;

function buildWatchUrl(videoId) {
  return `https://www.youtube.com/watch?v=${videoId}`;
}

async function normalizeSource(input = {}) {
  const rawVideoId = typeof input.videoId === 'string' ? input.videoId.trim() : '';
  const rawUrl = typeof input.url === 'string' ? input.url.trim() : '';

  if (!rawVideoId && !rawUrl) {
    throw new HttpError(400, 'Provide either videoId or url.');
  }

  if (rawVideoId) {
    if (!VIDEO_ID_PATTERN.test(rawVideoId)) {
      throw new HttpError(400, 'Invalid YouTube videoId.');
    }

    return {
      videoId: rawVideoId,
      url: buildWatchUrl(rawVideoId),
    };
  }

  let parsedUrl;

  try {
    parsedUrl = new URL(rawUrl);
  } catch (error) {
    throw new HttpError(400, 'Invalid URL.');
  }

  if (!['http:', 'https:'].includes(parsedUrl.protocol)) {
    throw new HttpError(400, 'Only HTTP(S) URLs are supported.');
  }

  const resolvedUrl = await resolvePotentialRedirect(rawUrl);
  const resolved = new URL(resolvedUrl);
  const hostname = resolved.hostname.replace(/^www\./, '').toLowerCase();

  let videoId = '';

  if (hostname === 'youtube.com' || hostname === 'm.youtube.com') {
    videoId = resolved.searchParams.get('v') || '';
  } else if (hostname === 'youtu.be') {
    videoId = resolved.pathname.replace(/\//g, '');
  } else {
    throw new HttpError(400, 'Only YouTube URLs are supported.');
  }

  if (!VIDEO_ID_PATTERN.test(videoId)) {
    throw new HttpError(400, 'Could not extract a valid YouTube videoId from the URL.');
  }

  return {
    videoId,
    url: buildWatchUrl(videoId),
  };
}

async function resolvePotentialRedirect(url) {
  try {
    const response = await axios.head(url, {
      maxRedirects: 5,
      timeout: 5000,
      validateStatus: () => true,
    });

    if (response.request && response.request.res && response.request.res.responseUrl) {
      return response.request.res.responseUrl;
    }
  } catch (error) {
    return url;
  }

  return url;
}

module.exports = {
  normalizeSource,
  buildWatchUrl,
};
