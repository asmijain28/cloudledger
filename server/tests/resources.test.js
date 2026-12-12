const Resource = require('../src/models/Resource');
const { app, request, createUser, createProject, createResource } = require('./helpers');

describe('Resources API', () => {
  it('creates a resource, normalising provider, type and tags', async () => {
    const { auth } = await createUser();
    const project = await createProject(auth);

    const res = await auth(request(app).post('/api/resources')).send({
      name: 'web-1',
      provider: 'aws',
      type: 'vm',
      monthlyCost: '1200',
      tags: 'Prod, backend, prod',
      project: project._id,
    });

    expect(res.status).toBe(201);
    expect(res.body.data).toMatchObject({
      provider: 'AWS',
      type: 'VM',
      monthlyCost: 1200,
      tags: ['prod', 'backend'],
    });
    expect(res.body.data.project.name).toBe('Payments API');
    expect(await Resource.countDocuments()).toBe(1);
  });

  it('rejects an unknown provider and a negative cost', async () => {
    const { auth } = await createUser();
    const project = await createProject(auth);

    const res = await auth(request(app).post('/api/resources')).send({
      name: 'x',
      provider: 'IBM',
      type: 'VM',
      monthlyCost: -5,
      project: project._id,
    });

    expect(res.status).toBe(400);
    expect(res.body.errors.map((e) => e.field)).toEqual(expect.arrayContaining(['provider', 'monthlyCost']));
  });

  it("refuses to add a resource to another user's project", async () => {
    const owner = await createUser();
    const other = await createUser();
    const project = await createProject(owner.auth);

    const res = await other.auth(request(app).post('/api/resources')).send({
      name: 'sneaky',
      provider: 'AWS',
      type: 'VM',
      monthlyCost: 1,
      project: project._id,
    });

    expect(res.status).toBe(404);
    expect(await Resource.countDocuments()).toBe(0);
  });

  it('updates and deletes a resource', async () => {
    const { auth } = await createUser();
    const project = await createProject(auth);
    const resource = await createResource(auth, project._id);

    const updated = await auth(request(app).put(`/api/resources/${resource._id}`)).send({
      status: 'stopped',
    });
    expect(updated.status).toBe(200);
    expect(updated.body.data.status).toBe('STOPPED');

    const empty = await auth(request(app).put(`/api/resources/${resource._id}`)).send({});
    expect(empty.status).toBe(400);

    expect((await auth(request(app).delete(`/api/resources/${resource._id}`))).status).toBe(200);
    expect(await Resource.findById(resource._id)).toBeNull();
  });

  describe('listing', () => {
    let auth;

    beforeEach(async () => {
      ({ auth } = await createUser());
      const project = await createProject(auth);
      await createResource(auth, project._id, {
        name: 'web-1',
        provider: 'AWS',
        monthlyCost: 300,
        tags: ['prod'],
      });
      await createResource(auth, project._id, {
        name: 'db-1',
        provider: 'GCP',
        type: 'DATABASE',
        monthlyCost: 500,
      });
      await createResource(auth, project._id, {
        name: 'cache',
        provider: 'AZURE',
        monthlyCost: 100,
        status: 'STOPPED',
      });
    });

    it('paginates and sorts', async () => {
      const res = await auth(request(app).get('/api/resources?limit=2&page=1&sortBy=monthlyCost&order=desc'));

      expect(res.status).toBe(200);
      expect(res.body.data.map((r) => r.name)).toEqual(['db-1', 'web-1']);
      expect(res.body.pagination).toEqual({ page: 1, limit: 2, total: 3, totalPages: 2 });

      const page2 = await auth(
        request(app).get('/api/resources?limit=2&page=2&sortBy=monthlyCost&order=desc')
      );
      expect(page2.body.data.map((r) => r.name)).toEqual(['cache']);
    });

    it('filters by provider and status', async () => {
      const byProvider = await auth(request(app).get('/api/resources?provider=gcp'));
      expect(byProvider.body.data.map((r) => r.name)).toEqual(['db-1']);

      const stopped = await auth(request(app).get('/api/resources?status=STOPPED'));
      expect(stopped.body.data.map((r) => r.name)).toEqual(['cache']);
    });

    it('searches name and tags, and treats regex characters literally', async () => {
      const byTag = await auth(request(app).get('/api/resources?search=PROD'));
      expect(byTag.body.data.map((r) => r.name)).toEqual(['web-1']);

      const weird = await auth(request(app).get('/api/resources?search=(['));
      expect(weird.status).toBe(200);
      expect(weird.body.data).toHaveLength(0);
    });

    it('rejects an out-of-range limit', async () => {
      expect((await auth(request(app).get('/api/resources?limit=500'))).status).toBe(400);
    });

    it("never lists another user's resources", async () => {
      const other = await createUser();
      const res = await other.auth(request(app).get('/api/resources'));
      expect(res.body.data).toHaveLength(0);
    });
  });
});
