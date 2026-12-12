const Resource = require('../src/models/Resource');
const { app, request, createUser, createProject } = require('./helpers');

const upload = (auth, csv, filename = 'billing.csv', fields = {}) => {
  let req = auth(request(app).post('/api/resources/import'));
  Object.entries(fields).forEach(([k, v]) => {
    req = req.field(k, v);
  });
  return req.attach('file', Buffer.from(csv), filename);
};

describe('POST /api/resources/import', () => {
  let auth;
  let payments;

  beforeEach(async () => {
    ({ auth } = await createUser());
    payments = await createProject(auth, { name: 'Payments' });
    await createProject(auth, { name: 'Staging' });
  });

  it('imports valid rows and reports invalid ones by line number', async () => {
    const csv = [
      'name,provider,type,region,monthlyCost,status,tags,project',
      'web-1,aws,vm,ap-south-1,1200,running,prod;web,Payments',
      'db-1,Amazon Web Services,database,ap-south-1,800,RUNNING,prod,payments',
      'bad-cost,gcp,vm,us-east1,abc,running,,Staging',
      'lost,azure,storage,eastus,50,stopped,,Unknown',
    ].join('\n');

    const res = await upload(auth, csv);

    expect(res.status).toBe(201);
    expect(res.body.data).toMatchObject({ totalRows: 4, imported: 2, failedCount: 2 });
    expect(res.body.data.failed.map((f) => f.line)).toEqual([4, 5]);
    expect(await Resource.countDocuments()).toBe(2);

    const web = await Resource.findOne({ name: 'web-1' });
    expect(web.tags).toEqual(['prod', 'web']);
  });

  it('accepts FOCUS-style column names with a default project', async () => {
    const csv =
      'ResourceName,ProviderName,ServiceCategory,RegionName,BilledCost\nvm-focus,Google Cloud,Compute,asia-south1,99.5';

    const res = await upload(auth, csv, 'focus.csv', { project: payments._id });

    expect(res.body.data.imported).toBe(1);
    const saved = await Resource.findOne({ name: 'vm-focus' });
    expect(saved).toMatchObject({ provider: 'GCP', type: 'VM', monthlyCost: 99.5 });
  });

  it('rejects non-CSV files, missing files and empty files', async () => {
    expect((await upload(auth, 'hello', 'notes.txt')).status).toBe(400);
    expect((await auth(request(app).post('/api/resources/import'))).status).toBe(400);
    expect((await upload(auth, 'name,provider\n')).status).toBe(400);
  });

  it('refuses a default project that belongs to someone else', async () => {
    const other = await createUser();
    const csv = 'name,provider,type,monthlyCost\nx,aws,vm,1';

    const res = await upload(other.auth, csv, 'b.csv', { project: payments._id });

    expect(res.status).toBe(404);
    expect(await Resource.countDocuments()).toBe(0);
  });
  
  it('rejects a file with more than 1000 data rows and inserts nothing', async () => {
    const header = 'name,provider,type,monthlyCost,project';
    const rows = Array.from({ length: 1001 }, (_, i) => `r${i},aws,vm,1,Payments`);

    const res = await upload(auth, [header, ...rows].join('\n'));

    expect(res.status).toBe(400);
    expect(res.body.message).toBe('Too many rows (max 1000)');
    expect(await Resource.countDocuments()).toBe(0);
  });
});
