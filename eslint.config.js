const js = require('@eslint/js');
const globals = require('globals');

module.exports = [
  // safari/ holds the Mac app around the extension, as Xcode made it.
  { ignores: ['dist/', 'test-results/', 'playwright-report/', 'safari/'] },
  js.configs.recommended,
  {
    // The extension: plain scripts that share the JV object.
    files: ['src/**/*.js', 'options/**/*.js'],
    languageOptions: { sourceType: 'script', globals: { ...globals.browser, chrome: 'readonly', JV: 'readonly' } },
  },
  {
    files: ['test/**/*.js', 'e2e/**/*.js', 'bench/**/*.js', 'static/**/*.js','*.config.js'],
    languageOptions: { sourceType: 'commonjs', globals: { ...globals.node, ...globals.browser, chrome: 'readonly' } },
  },
  {
    // Playwright wants a fixture's first argument written as {} even when nothing is taken from it.
    files: ['e2e/fixtures.js'],
    rules: { 'no-empty-pattern': 'off' },
  },
];
