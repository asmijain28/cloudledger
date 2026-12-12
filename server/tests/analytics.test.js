const { budgetStatus, idleReason } = require('../src/services/analytics.service');
const { app, request, createUser, createProject, createResource } = require('./helpers');

describe('budgetStatus (unit)', () => {
  it.each([
    [0, 1000, 0, 'OK'],
    [799, 1000, 79.9, 'OK'],
    [800, 1000, 80, 'WARNING'],
    [1000, 1000, 100, 'OVER_BUDGET'],
    [1500, 1000, 150, 'OVER_BUDGET'],
  ])('spent %d of %d -> %d%% %s', (spent, budget, percent, status) => {
    expect(budgetStatus(spent, budget)).toEqual({ usagePercent: percent, status });
  });

  it('handles a zero budget without dividing by zero', () => {
    expect(budgetStatus(0, 0)).toEqual({ usagePercent: null, status: 'OK' });
    expect(budgetStatus(10, 0)).toEqual({ usagePercent: null, status: 'OVER_BUDGET' });
  });
});

describe('idleReason (unit)', () => {
  const now = new Date('2026-06-30T00:00:00Z');

  it('flags a stopped resource that still costs money', () => {
    expect(idleReason({ status: 'STOPPED', monthlyCost: 20, lastActiveAt: now }, now)).toMatch(/Stopped/);
  });

  it('flags a resource with no activity for more than 30 days', () => {
    const old = new Date('2026-05-01T00:00:00Z');
    expect(idleReason({ status: 'RUNNING', monthlyCost: 20, lastActiveAt: old }, now)).toMatch(/30 days/);
  });

  it('does not flag an active running resource or a free stopped one', () => {
    expect(idleReason({ status: 'RUNNING', monthlyCost: 20, lastActiveAt: now }, now)).toBeNull();
    expect(idleReason({ status: 'STOPPED', monthlyCost: 0, lastActiveAt: now }, now)).toBeNull();
  });
});

describe('GET /api/analytics/summary', () => {
  it('returns correct totals, breakdowns, alerts and idle resources', async () => {
    const { auth } = await createUser();
    const payments = await createProject(auth, { name: 'Payments', monthlyBudget: 1000 });
    const staging = await createProject(auth, { name: 'Staging', monthlyBudget: 500 });
    await createProject(auth, { name: 'Empty', monthlyBudget: 100 });

    await createResource(auth, payments._id, { name: 'web', provider: 'AWS', type: 'VM', monthlyCost: 600 });
    await createResource(auth, payments._id, {
      name: 'db',
      provider: 'AWS',
      type: 'DATABASE',
      monthlyCost: 250,
    });
    await createResource(auth, staging._id, {
      name: 'old-vm',
      provider: 'GCP',
      monthlyCost: 400,
      status: 'STOPPED',
    });
    await createResource(auth, staging._id, {
      name: 'bucket',
      provider: 'AZURE',
      type: 'STORAGE',
      monthlyCost: 150.5,
      lastActiveAt: '2020-01-01',
    });

    const res = await auth(request(app).get('/api/analytics/summary'));
    const s = res.body.data;

    expect(res.status).toBe(200);
    // 600 + 250 + 400 + 150.5, worked out by hand
    expect(s.totalMonthlyCost).toBe(1400.5);
    expect(s.totalBudget).toBe(1600);
    expect(s).toMatchObject({ resourceCount: 4, runningCount: 3, projectCount: 3 });
    expect(s.byProvider).toEqual([
      { name: 'AWS', total: 850, count: 2 },
      { name: 'GCP', total: 400, count: 1 },
      { name: 'AZURE', total: 150.5, count: 1 },
    ]);
    expect(s.alerts.map((a) => [a.projectName, a.status])).toEqual([
      ['Payments', 'WARNING'],
      ['Staging', 'OVER_BUDGET'],
    ]);
    expect(s.idleResources.map((r) => r.name)).toEqual(['old-vm', 'bucket']);
    expect(s.potentialSavings).toBe(550.5);
  });

  it('returns zeros for a new user and only counts the caller’s data', async () => {
    const owner = await createUser();
    const project = await createProject(owner.auth);
    await createResource(owner.auth, project._id, { monthlyCost: 999 });

    const other = await createUser();
    const res = await other.auth(request(app).get('/api/analytics/summary'));

    expect(res.body.data).toMatchObject({
      totalMonthlyCost: 0,
      resourceCount: 0,
      byProvider: [],
      alerts: [],
    });
  });
});
