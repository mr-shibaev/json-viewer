// Documents of the kinds real sites send: other encodings, entities, deep nesting, empty and long values.
const { test, expect, row, button } = require('./fixtures');

const first = (page) => page.locator('.row').first();
const long = 'x'.repeat(14000);

const samples = {
  'XML in ISO-8859-1': [Buffer.from('<?xml version="1.0" encoding="ISO-8859-1"?><r>café</r>', 'latin1'), 'application/xml', async (page) => {
    await expect(first(page)).toContainText('encoding="ISO-8859-1"');
    await expect(row(page, '<r>')).toContainText('<r>café</r>');
  }],
  'XML in UTF-16': [Buffer.from('\ufeff<?xml version="1.0" encoding="UTF-16"?><r>Привет</r>', 'utf16le'), 'application/xml', async (page) => {
    await expect(first(page)).toContainText('encoding="UTF-16"');
    await expect(row(page, '<r>')).toContainText('<r>Привет</r>');
  }],
  'XML with a byte order mark': ['\ufeff<r>ok</r>', 'text/xml', async (page) => {
    await expect(first(page)).toHaveText(/<r>ok<\/r>$/);
  }],
  'XML with its own entities': ['<!DOCTYPE r [<!ENTITY who "World">]><r>Hello &who;</r>', 'application/xml', async (page) => {
    await expect(row(page, '<r>')).toContainText('<r>Hello World</r>');
  }],
  'XML nested 200 levels deep': ['<a>'.repeat(200) + 'x' + '</a>'.repeat(200), 'application/xml', async (page) => {
    await page.locator('#jv input').fill('x');
    await expect(page.locator('.dim')).toHaveText('1 of 1');
    await expect(page.locator('.path')).toHaveText('/a'.repeat(200));
  }],
  'XML with empty elements': ['<r><a/><b></b><c x="1"/></r>', 'text/xml', async (page) => {
    await expect(page.locator('.row')).toHaveText([/<r>$/, /<a\/>$/, /<b\/>$/, /<c x="1"\/>$/, /<\/r>$/]);
  }],
  'an empty object': ['{}', 'application/json', async (page) => {
    await expect(page.locator('.row')).toHaveText(/{}$/);
  }],
  'an empty array in spaces': [' [ ] ', 'application/json', async (page) => {
    await expect(page.locator('.row')).toHaveText(/\[]$/);
  }],
  'JSON with a byte order mark': ['\ufeff{"a":1}', 'application/json', async (page) => {
    await expect(page.locator('.row')).toHaveCount(3);
  }],
  'JSON nested 100 levels deep': ['['.repeat(100) + '1' + ']'.repeat(100), 'application/json', async (page) => {
    await page.locator('#jv input').fill('1');
    await expect(page.locator('.dim')).toHaveText('1 of 1');
    await expect(page.locator('.path')).toHaveText('$' + '[0]'.repeat(100));
  }],
  'a long string': [JSON.stringify({ text: long }), 'application/json', async (page, clipboard) => {
    await row(page, '"text"').click();
    expect((await row(page, '"text"').innerText()).length).toBeLessThan(6000); // drawn cut
    await button(page, 'Copy value').click();
    expect(await clipboard()).toBe(long); // copied whole
  }],
};

for (const [name, [body, type, check]] of Object.entries(samples)) {
  test('opens ' + name, async ({ open, page, clipboard }) => {
    await open(body, type);
    await check(page, clipboard);
  });
}
