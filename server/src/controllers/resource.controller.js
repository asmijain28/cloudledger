const asyncHandler = require('../utils/asyncHandler');
const resourceService = require('../services/resource.service');
const importService = require('../services/import.service');
const ApiError = require('../utils/ApiError');

const list = asyncHandler(async (req, res) => {
  const { items, pagination } = await resourceService.listResources(req.user._id, req.validatedQuery);
  res.json({ success: true, data: items, pagination });
});

const importCsv = asyncHandler(async (req, res) => {
  if (!req.file) throw new ApiError(400, 'Attach a CSV file in the "file" field');
  const report = await importService.importResourcesFromCsv(req.user._id, req.file.buffer, req.body.project);
  res.status(report.imported > 0 ? 201 : 200).json({ success: true, data: report });
});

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

module.exports = { list, importCsv, getOne, create, update, remove };
