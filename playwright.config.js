const { defineConfig } = require('@playwright/test');

module.exports = defineConfig({
  testDir: 'e2e',
  timeout: 30000,
  workers: 1, // the tests share the system clipboard
  forbidOnly: !!process.env.CI,
  reporter: 'list',
});
