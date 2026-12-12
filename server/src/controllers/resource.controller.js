const asyncHandler = require('../utils/asyncHandler');
const resourceService = require('../services/resource.service');

const getOne = asyncHandler(async (req, res) => {
  const resource = await resourceService.getOwnedResource(req.user._id, req.params.id);
  res.json({ success: true, data: resource });
});

const create = asyncHandler(async (req, res) => {
  const resource = await resourceService.createResource(req.user._id, req.body);
  res.status(201).json({ success: true, data: resource });
});

const update = asyncHandler(async (req, res) => {
  const resource = await resourceService.updateResource(req.user._id, req.params.id, req.body);
  res.json({ success: true, data: resource });
});

const remove = asyncHandler(async (req, res) => {
  await resourceService.deleteResource(req.user._id, req.params.id);
  res.json({ success: true, message: 'Resource deleted' });
});

module.exports = { getOne, create, update, remove };
