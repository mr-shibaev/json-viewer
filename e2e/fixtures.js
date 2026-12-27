// Starts Chromium with the extension and a local server with test pages.
const http = require('node:http');
const path = require('node:path');
const { test: base, chromium, expect } = require('@playwright/test');

const ROOT = path.join(__dirname, '..');

const test = base.extend({
  // serve(body, type) puts a page on the server and returns its address.
  // A text goes out as UTF-8. Bytes go out as they are, and the page itself names its encoding.
  // The host is not localhost, so like any http site it has no clipboard API.
  serve: [async ({}, use) => {
    const pages = new Map();
    const server = http.createServer((req, res) => {
      const page = pages.get(req.url);
      if (!page) { res.writeHead(404).end(); return; }
      res.writeHead(200, { 'Content-Type': page.type + (typeof page.body === 'string' ? '; charset=utf-8' : '') }).end(page.body);
    });
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
    await use((body, type = 'application/json') => {
      const url = '/' + pages.size;
      pages.set(url, { body, type });
      return `http://site.test:${server.address().port}${url}`;
    });
    server.closeAllConnections();
    server.close();
  }, { scope: 'worker' }],

  context: async ({}, use) => {
    const context = await chromium.launchPersistentContext('', {
      channel: 'chromium', // the headless shell cannot load extensions
      colorScheme: 'dark',
      viewport: { width: 1100, height: 620 },
      args: [`--disable-extensions-except=${ROOT}`, `--load-extension=${ROOT}`, '--host-resolver-rules=MAP site.test 127.0.0.1'],
    });
    await use(context);
    await context.close();
  },

  // open(body, type) opens a page and waits for the viewer.
  open: async ({ page, serve }, use) => {
    const errors = [];
    page.on('pageerror', (e) => errors.push(e));
    await use(async (body, type) => {
      await page.goto(serve(body, type));
      await expect(page.locator('#jv')).toBeVisible();
    });
    expect(errors).toEqual([]);
  },

  // The settings page of the extension.
  options: async ({ context }, use) => {
    const page = await context.newPage();
    await page.goto('chrome://extensions');
    const id = await page.evaluate(async () => (await chrome.developerPrivate.getExtensionsInfo())[0].id);
    await page.goto(`chrome-extension://${id}/options/options.html`);
    await use(page);
  },

  // Reads the clipboard by pasting into an empty page.
  clipboard: async ({ context, page }, use) => {
    await use(async () => {
      const other = await context.newPage();
      await other.setContent('<textarea></textarea>');
      await other.locator('textarea').press('ControlOrMeta+v');
      const text = await other.locator('textarea').inputValue();
      await other.close();
      await page.bringToFront();
      return text;
    });
  },
});

// Row by the text in it.
const row = (page, text) => page.locator('.row', { hasText: text }).first();
const button = (page, name) => page.locator('#jv').getByRole('button', { name, exact: true });

module.exports = { test, expect, row, button };
