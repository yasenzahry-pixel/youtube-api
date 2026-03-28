function createOptionId(format) {
  const parts = [
    format.format_id || 'unknown',
    format.ext || 'na',
    format.height || 'na',
    format.fps || 'na',
  ];

  return parts.join('_');
}

function normalizeDownloadOptions(info) {
  const bestAudio = info.formats
    .filter((format) => format.vcodec === 'none' && format.acodec !== 'none')
    .sort((a, b) => (b.abr || 0) - (a.abr || 0))[0];

  const videoFormats = info.formats
    .filter((format) => format.vcodec && format.vcodec !== 'none' && format.acodec === 'none')
    .filter((format) => format.height)
    .sort((a, b) => (b.height || 0) - (a.height || 0) || (b.fps || 0) - (a.fps || 0));

  const seen = new Set();
  const options = [];

  for (const format of videoFormats) {
    const optionId = createOptionId(format);

    if (seen.has(optionId)) {
      continue;
    }

    seen.add(optionId);

    options.push({
      optionId,
      ext: format.ext || 'mp4',
      resolution: format.height ? `${format.height}p` : 'unknown',
      fps: format.fps || null,
      filesize: format.filesize || format.filesize_approx || null,
      formatNote: format.format_note || null,
      codecSummary: [format.vcodec, bestAudio ? bestAudio.acodec : null].filter(Boolean).join(' + '),
      selector: bestAudio ? `${format.format_id}+${bestAudio.format_id}` : format.format_id,
      prefersMp4: format.ext === 'mp4',
    });
  }

  return options.sort((a, b) => {
    const resolutionA = Number.parseInt(a.resolution, 10) || 0;
    const resolutionB = Number.parseInt(b.resolution, 10) || 0;

    if (resolutionB !== resolutionA) {
      return resolutionB - resolutionA;
    }

    if (a.prefersMp4 !== b.prefersMp4) {
      return a.prefersMp4 ? -1 : 1;
    }

    return (b.fps || 0) - (a.fps || 0);
  });
}

function resolveOptionById(options, optionId) {
  return options.find((option) => option.optionId === optionId) || null;
}

module.exports = {
  normalizeDownloadOptions,
  resolveOptionById,
};
