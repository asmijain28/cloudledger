const asyncHandler = require('../utils/asyncHandler');
const analyticsService = require('../services/analytics.service');

const summary = asyncHandler(async (req, res) => {
  const data = await analyticsService.getSummary(req.user._id);
  res.json({ success: true, data });
});

module.exports = { summary };
