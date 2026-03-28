const asyncHandler = require('../utils/asyncHandler');
const downloadJobService = require('../services/downloadJobService');

const fetchMetadata = asyncHandler(async (req, res) => {
  const metadata = await downloadJobService.getMetadata(req.body || {});
  delete metadata._internal;
  res.json(metadata);
});

module.exports = {
  fetchMetadata,
};
