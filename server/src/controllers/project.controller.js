const asyncHandler = require('../utils/asyncHandler');
const projectService = require('../services/project.service');

const list = asyncHandler(async (req, res) => {
  const projects = await projectService.listProjects(req.user._id);
  res.json({ success: true, data: projects });
});

const getOne = asyncHandler(async (req, res) => {
  const project = await projectService.getProjectWithBudget(req.user._id, req.params.id);
  res.json({ success: true, data: project });
});

const create = asyncHandler(async (req, res) => {
  const project = await projectService.createProject(req.user._id, req.body);
  res.status(201).json({ success: true, data: project });
});

const update = asyncHandler(async (req, res) => {
  const project = await projectService.updateProject(req.user._id, req.params.id, req.body);
  res.json({ success: true, data: project });
});

const remove = asyncHandler(async (req, res) => {
  const result = await projectService.deleteProject(req.user._id, req.params.id);
  res.json({ success: true, message: 'Project deleted', data: result });
});

module.exports = { list, getOne, create, update, remove };
