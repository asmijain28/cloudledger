const Resource = require('../src/models/Resource');
const Project = require('../src/models/Project');
const { app, request, createUser, createProject, createResource } = require('./helpers');

describe('Projects API', () => {
  it('requires authentication', async () => {
    expect((await request(app).get('/api/projects')).status).toBe(401);
  });

  it('creates a project and saves it in the database', async () => {
    const { auth, user } = await createUser();
    const res = await auth(request(app).post('/api/projects')).send({
      name: 'Payments API',
      monthlyBudget: '5000',
    });

    expect(res.status).toBe(201);
    expect(res.body.data.monthlyBudget).toBe(5000); // string coerced to number

    const saved = await Project.findById(res.body.data._id);
    expect(saved.name).toBe('Payments API');
    expect(String(saved.owner)).toBe(user._id);
  });

  it('rejects a negative budget with 400', async () => {
    const { auth } = await createUser();
    const res = await auth(request(app).post('/api/projects')).send({ name: 'Bad', monthlyBudget: -1 });

    expect(res.status).toBe(400);
    expect(res.body.errors[0].field).toBe('monthlyBudget');
  });

  it('rejects a duplicate project name for the same user with 409', async () => {
    const { auth } = await createUser();
    await createProject(auth, { name: 'Staging' });
    const res = await auth(request(app).post('/api/projects')).send({ name: 'Staging', monthlyBudget: 10 });

    expect(res.status).toBe(409);
    expect(res.body.message).toBe('A record with this name already exists');
    expect(res.body.errors).toEqual([{ field: 'name', message: 'This name is already in use' }]);
  });

  it('lets two different users use the same project name', async () => {
    const first = await createUser();
    const second = await createUser();
    await createProject(first.auth, { name: 'Staging' });
    const res = await second
      .auth(request(app).post('/api/projects'))
      .send({ name: 'Staging', monthlyBudget: 10 });

    expect(res.status).toBe(201);
  });

  it('lists projects with their spend and budget status', async () => {
    const { auth } = await createUser();
    const project = await createProject(auth, { monthlyBudget: 1000 });
    await createResource(auth, project._id, { monthlyCost: 850 });

    const res = await auth(request(app).get('/api/projects'));

    expect(res.status).toBe(200);
    expect(res.body.data[0]).toMatchObject({
      spent: 850,
      resourceCount: 1,
      usagePercent: 85,
      status: 'WARNING',
    });
  });

  it("does not let one user read, update or delete another user's project", async () => {
    const owner = await createUser();
    const other = await createUser();
    const project = await createProject(owner.auth);

    expect((await other.auth(request(app).get(`/api/projects/${project._id}`))).status).toBe(404);
    expect(
      (await other.auth(request(app).put(`/api/projects/${project._id}`)).send({ name: 'Hacked' })).status
    ).toBe(404);
    expect((await other.auth(request(app).delete(`/api/projects/${project._id}`))).status).toBe(404);
    expect((await Project.findById(project._id)).name).toBe('Payments API');
  });

  it('returns 400 for an invalid id', async () => {
    const { auth } = await createUser();
    expect((await auth(request(app).get('/api/projects/not-an-id'))).status).toBe(400);
  });

  it('updates a project', async () => {
    const { auth } = await createUser();
    const project = await createProject(auth);
    const res = await auth(request(app).put(`/api/projects/${project._id}`)).send({ monthlyBudget: 2000 });

    expect(res.status).toBe(200);
    expect(res.body.data.monthlyBudget).toBe(2000);
  });

  it('deletes a project together with its resources', async () => {
    const { auth } = await createUser();
    const project = await createProject(auth);
    await createResource(auth, project._id);
    await createResource(auth, project._id, { name: 'db' });

    const res = await auth(request(app).delete(`/api/projects/${project._id}`));

    expect(res.status).toBe(200);
    expect(res.body.data.deletedResources).toBe(2);
    expect(await Resource.countDocuments({ project: project._id })).toBe(0);
  });
});
