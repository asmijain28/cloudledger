const Resource = require('../models/Resource');
const ApiError = require('../utils/ApiError');
const { getOwnedProject } = require('./project.service');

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

module.exports = { getOwnedResource, createResource, updateResource, deleteResource };
