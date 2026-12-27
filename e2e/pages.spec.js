const http = require('node:http');
const { test, expect } = require('./fixtures');

const ignored = {
  'HTML': ['<pre>{"a":1}</pre>', 'text/html'],
  'plain text': ['hello <a>', 'text/plain'],
  'unfinished HTML as text': ['<div><br>hello', 'text/plain'],
  'XHTML': ['<html xmlns="http://www.w3.org/1999/xhtml"><body>x</body></html>', 'application/xhtml+xml'],
  'SVG': ['<svg xmlns="http://www.w3.org/2000/svg"/>', 'image/svg+xml'],
};
for (const [name, [body, type]] of Object.entries(ignored)) {
  test('leaves alone: ' + name, async ({ page, serve }) => {
    await page.goto(serve(body, type));
    await page.waitForTimeout(300);
    await expect(page.locator('#jv')).toHaveCount(0);
  });
}

test('leaves broken XML to Chrome when its text cannot be asked for again', async ({ page }) => {
  let asked = 0;
  const server = http.createServer((req, res) => {
    if (req.url !== '/' || asked++) res.writeHead(404).end(); // Chrome asks for the icon of the site too
    else res.writeHead(200, { 'Content-Type': 'application/xml', 'Cache-Control': 'no-store' }).end('<r><a></r>');
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  await page.goto(`http://site.test:${server.address().port}/`);
  await expect(page.getByText('This page contains the following errors')).toBeVisible();
  expect(asked).toBe(2);
  await expect(page.locator('#jv')).toHaveCount(0);
  server.closeAllConnections();
  server.close();
});

test('hides an XML page that is still loading under a moving bar', async ({ page }) => {
  let finish;
  const server = http.createServer((req, res) => {
    res.writeHead(200, { 'Content-Type': 'application/xml' });
    res.write('<r><a>1</a>');
    finish = () => res.end('</r>');
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  await page.goto(`http://site.test:${server.address().port}/`, { waitUntil: 'commit' });
  // The bar, and whether the first element of the page is drawn.
  const state = () => page.evaluate(() => {
    const root = document.documentElement;
    return [getComputedStyle(root, '::before').animationName, getComputedStyle(root.firstElementChild).display];
  });
  await expect.poll(state).toEqual(['jv-wait', 'none']);
  finish();
  await expect(page.locator('#jv')).toBeVisible();
  expect((await state())[0]).toBe('none');
  server.closeAllConnections();
  server.close();
});

for (const [name, body] of [['JSON', '{"a":[1,2]}'], ['JSON Lines', '{"a":1}\n{"a":2}\n']]) {
  test('opens text/plain with ' + name, async ({ open }) => { await open(body, 'text/plain'); });
}
