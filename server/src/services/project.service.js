const Project = require('../models/Project');
const Resource = require('../models/Resource');
const ApiError = require('../utils/ApiError');

/**
 * Every query includes { owner: userId }, so a user can only ever see their own projects.
 * Someone else's project returns 404 (not 403) so we don't reveal that it exists.
 */
async function getOwnedProject(userId, projectId) {
  const project = await Project.findOne({ _id: projectId, owner: userId });
  if (!project) throw new ApiError(404, 'Project not found');
  return project;
}

function listProjects(userId) {
  return Project.find({ owner: userId }).sort({ createdAt: -1 });
}

function createProject(userId, data) {
  return Project.create({ ...data, owner: userId });
}

async function updateProject(userId, projectId, data) {
  const project = await getOwnedProject(userId, projectId);
  Object.assign(project, data);
  return project.save(); // save() runs schema validation
}

/** Deletes the project and all of its resources. */
async function deleteProject(userId, projectId) {
  const project = await getOwnedProject(userId, projectId);
  const { deletedCount } = await Resource.deleteMany({ project: project._id, owner: userId });
  await project.deleteOne();
  return { deletedResources: deletedCount };
}

module.exports = { getOwnedProject, listProjects, createProject, updateProject, deleteProject };
