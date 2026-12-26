const { test, expect } = require('./fixtures');

const ignored = {
  'HTML': ['<pre>{"a":1}</pre>', 'text/html'],
  'plain text': ['hello <a>', 'text/plain'],
  'unfinished HTML as text': ['<div><br>hello', 'text/plain'],
  'XHTML': ['<html xmlns="http://www.w3.org/1999/xhtml"><body>x</body></html>', 'application/xhtml+xml'],
  'SVG': ['<svg xmlns="http://www.w3.org/2000/svg"/>', 'image/svg+xml'],
  'broken XML': ['<r><a></r>', 'application/xml'],
};
for (const [name, [body, type]] of Object.entries(ignored)) {
  test('leaves alone: ' + name, async ({ page, serve }) => {
    await page.goto(serve(body, type));
    await page.waitForTimeout(300);
    await expect(page.locator('#jv')).toHaveCount(0);
  });
}

for (const [name, body] of [['JSON', '{"a":[1,2]}'], ['JSON Lines', '{"a":1}\n{"a":2}\n']]) {
  test('opens text/plain with ' + name, async ({ open }) => { await open(body, 'text/plain'); });
}
