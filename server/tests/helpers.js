const request = require('supertest');
const app = require('../src/app');

let counter = 0;

/** Registers a new user and returns { token, user, auth } where auth(req) adds the Bearer header. */
async function createUser(overrides = {}) {
  counter += 1;
  const body = {
    name: 'Test User',
    email: `user${counter}@example.com`,
    password: 'secret123',
    ...overrides,
  };
  const res = await request(app).post('/api/auth/register').send(body);
  const { token, user } = res.body.data;
  return { token, user, auth: (req) => req.set('Authorization', `Bearer ${token}`) };
}

async function createProject(auth, body = {}) {
  const res = await auth(request(app).post('/api/projects')).send({
    name: 'Payments API',
    monthlyBudget: 1000,
    ...body,
  });
  return res.body.data;
}

async function createResource(auth, projectId, body = {}) {
  const res = await auth(request(app).post('/api/resources')).send({
    name: 'web-server',
    provider: 'AWS',
    type: 'VM',
    monthlyCost: 100,
    project: projectId,
    ...body,
  });
  return res.body.data;
}

module.exports = { app, request, createUser, createProject, createResource };
