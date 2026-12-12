const Resource = require('../models/Resource');
const ApiError = require('../utils/ApiError');
const { getOwnedProject } = require('./project.service');
const escapeRegex = require('../utils/escapeRegex');

/**
 * Lists the user's resources with optional filters, name/tag search, sorting and pagination.
 * Returns the page of items plus pagination details for the UI.
 */
async function listResources(userId, query) {
  const { page, limit, search, provider, type, status, project, sortBy, order } = query;

  const filter = { owner: userId };
  if (provider) filter.provider = provider;
  if (type) filter.type = type;
  if (status) filter.status = status;
  if (project) filter.project = project;
  if (search) {
    const pattern = new RegExp(escapeRegex(search), 'i'); // case-insensitive, matched literally
    filter.$or = [{ name: pattern }, { region: pattern }, { tags: pattern }];
  }

  // Run the page query and the count in parallel.
  const [items, total] = await Promise.all([
    Resource.find(filter)
      .populate('project', 'name')
      .sort({ [sortBy]: order === 'asc' ? 1 : -1, _id: 1 }) // _id keeps the order stable between pages
      .skip((page - 1) * limit)
      .limit(limit),
    Resource.countDocuments(filter),
  ]);

  return {
    items,
    pagination: { page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) },
  };
}

async function getOwnedResource(userId, resourceId) {
  const resource = await Resource.findOne({ _id: resourceId, owner: userId }).populate('project', 'name');
  if (!resource) throw new ApiError(404, 'Resource not found');
  return resource;
}

async function createResource(userId, data) {
  // The target project must belong to the same user.
  await getOwnedProject(userId, data.project);
  const resource = await Resource.create({ ...data, owner: userId });
  return resource.populate('project', 'name');
}

async function updateResource(userId, resourceId, data) {
  const resource = await Resource.findOne({ _id: resourceId, owner: userId });
  if (!resource) throw new ApiError(404, 'Resource not found');
  if (data.project) await getOwnedProject(userId, data.project); // moving to another project
  Object.assign(resource, data);
  await resource.save();
  return resource.populate('project', 'name');
}

async function deleteResource(userId, resourceId) {
  const resource = await Resource.findOneAndDelete({ _id: resourceId, owner: userId });
  if (!resource) throw new ApiError(404, 'Resource not found');
}

module.exports = { listResources, getOwnedResource, createResource, updateResource, deleteResource };
