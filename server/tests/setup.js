const path = require('path');
const mongoose = require('mongoose');

process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test-secret';
process.env.JWT_EXPIRES_IN = '1h';

let mongo;

/**
 * Database for the tests:
 * - by default a throwaway in-memory MongoDB (mongodb-memory-server), so no setup is needed;
 * - or, if MONGO_TEST_URI is set, an existing MongoDB server (e.g. a local mongod or Docker container).
 *   Each test file gets its own database name, which is dropped at the end.
 * Never point MONGO_TEST_URI at a database with real data: tests delete everything in it.
 */
beforeAll(async () => {
  let uri = process.env.MONGO_TEST_URI;
  if (!uri) {
    const { MongoMemoryServer } = require('mongodb-memory-server');
    mongo = await MongoMemoryServer.create();
    uri = mongo.getUri();
  }
  const dbName = `cloudledger_test_${path.basename(expect.getState().testPath, '.test.js')}`;
  await mongoose.connect(uri, { dbName });
  // Make sure unique indexes exist before tests rely on them.
  await Promise.all(Object.values(mongoose.models).map((model) => model.init()));
});

// Each test starts with empty collections, so tests cannot affect each other.
afterEach(async () => {
  const collections = await mongoose.connection.db.collections();
  await Promise.all(collections.map((c) => c.deleteMany({})));
});

afterAll(async () => {
  if (mongoose.connection.db) await mongoose.connection.db.dropDatabase();
  await mongoose.disconnect();
  if (mongo) await mongo.stop();
});
