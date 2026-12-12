const { defineConfig } = require('vitest/config');

module.exports = defineConfig({
  test: {
    globals: true, // describe / it / expect without importing them (same style as Jest)
    environment: 'node',
    setupFiles: ['./tests/setup.js'],
    testTimeout: 30000,
    hookTimeout: 60000, // the first run may download the in-memory MongoDB binary
    fileParallelism: false, // run test files one after another for predictable database use
  },
});
