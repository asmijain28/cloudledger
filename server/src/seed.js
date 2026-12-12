/**
 * Fills the database with a demo account and realistic sample data.
 * Run with: npm run seed
 * It only replaces the demo user's own data; other users are not touched.
 */
require('dotenv').config({ quiet: true });
const mongoose = require('mongoose');
const connectDB = require('./config/db');
const User = require('./models/User');
const Project = require('./models/Project');
const Resource = require('./models/Resource');

const DEMO = { name: 'Demo User', email: 'demo@cloudledger.dev', password: 'Demo1234' };

const daysAgo = (n) => new Date(Date.now() - n * 24 * 60 * 60 * 1000);

const PROJECTS = [
  { name: 'Payments API', description: 'Production payment service', monthlyBudget: 2500 },
  { name: 'Analytics Pipeline', description: 'Nightly data jobs and warehouse', monthlyBudget: 1200 },
  { name: 'Staging', description: 'Pre-production testing environment', monthlyBudget: 400 },
  { name: 'Marketing Site', description: 'Public website and CDN', monthlyBudget: 300 },
];

// [project, name, provider, type, region, monthlyCost, status, tags, lastActive (days ago)]
const RESOURCES = [
  ['Payments API', 'payments-api-1', 'AWS', 'VM', 'ap-south-1', 410, 'RUNNING', ['prod', 'api'], 0],
  ['Payments API', 'payments-api-2', 'AWS', 'VM', 'ap-south-1', 410, 'RUNNING', ['prod', 'api'], 0],
  ['Payments API', 'payments-db', 'AWS', 'DATABASE', 'ap-south-1', 890, 'RUNNING', ['prod', 'db'], 0],
  ['Payments API', 'payments-lb', 'AWS', 'NETWORK', 'ap-south-1', 120, 'RUNNING', ['prod'], 0],
  ['Payments API', 'payments-backups', 'AWS', 'STORAGE', 'ap-south-1', 160, 'RUNNING', ['prod', 'backup'], 1],
  ['Analytics Pipeline', 'etl-worker', 'GCP', 'VM', 'asia-south1', 380, 'RUNNING', ['data'], 0],
  ['Analytics Pipeline', 'bigquery-warehouse', 'GCP', 'DATABASE', 'asia-south1', 520, 'RUNNING', ['data'], 0],
  [
    'Analytics Pipeline',
    'raw-events-bucket',
    'GCP',
    'STORAGE',
    'asia-south1',
    210,
    'RUNNING',
    ['data', 'logs'],
    2,
  ],
  ['Analytics Pipeline', 'old-spark-cluster', 'GCP', 'VM', 'us-central1', 240, 'STOPPED', ['legacy'], 75],
  ['Staging', 'staging-app', 'AZURE', 'VM', 'centralindia', 180, 'RUNNING', ['staging'], 3],
  ['Staging', 'staging-db', 'AZURE', 'DATABASE', 'centralindia', 150, 'RUNNING', ['staging'], 3],
  ['Staging', 'load-test-vm', 'AZURE', 'VM', 'centralindia', 95, 'RUNNING', ['test'], 45],
  ['Staging', 'unused-disk', 'AZURE', 'STORAGE', 'centralindia', 40, 'STOPPED', ['test'], 60],
  ['Marketing Site', 'website-cdn', 'AWS', 'NETWORK', 'us-east-1', 65, 'RUNNING', ['web'], 0],
  ['Marketing Site', 'website-bucket', 'AWS', 'STORAGE', 'us-east-1', 25, 'RUNNING', ['web'], 0],
];

async function seed() {
  await connectDB();

  const existing = await User.findOne({ email: DEMO.email });
  if (existing) {
    await Resource.deleteMany({ owner: existing._id });
    await Project.deleteMany({ owner: existing._id });
    await existing.deleteOne();
  }

  const user = await User.create(DEMO);
  const projects = await Project.insertMany(PROJECTS.map((p) => ({ ...p, owner: user._id })));
  const idByName = Object.fromEntries(projects.map((p) => [p.name, p._id]));

  await Resource.insertMany(
    RESOURCES.map(([project, name, provider, type, region, monthlyCost, status, tags, days]) => ({
      project: idByName[project],
      owner: user._id,
      name,
      provider,
      type,
      region,
      monthlyCost,
      status,
      tags,
      lastActiveAt: daysAgo(days),
    }))
  );

  console.log(`Seeded ${projects.length} projects and ${RESOURCES.length} resources.`);
  console.log(`Log in with ${DEMO.email} / ${DEMO.password}`);
}

seed()
  .catch((err) => {
    console.error('Seeding failed:', err.message);
    process.exitCode = 1;
  })
  .finally(() => mongoose.disconnect());
