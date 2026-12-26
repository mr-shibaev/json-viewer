const { test, expect, row, button } = require('./fixtures');

const SAMPLE = `<?xml version="1.0" encoding="UTF-8"?>
<!-- books -->
<library xmlns="http://example.com/ns" note="1 &amp; 2">
  <book id="1"><title>A &lt; B</title><empty/></book>
  <book id="2"><title>Мёртвые души</title><raw><![CDATA[<b>x</b>]]></raw></book>
  <text>Hello <b>big</b> world</text>
</library>`;

test('shows, folds and searches', async ({ open, page }) => {
  await open(SAMPLE, 'application/xml');
  await expect(row(page, 'A &lt; B')).toContainText('<title>A &lt; B</title>');
  await expect(row(page, '<empty')).toContainText('<empty/>');
  await row(page, 'id="2"').locator('.arr').click();
  await expect(row(page, 'id="2"')).toContainText('<book id="2">...</book>  2');
  await page.locator('#jv input').fill('души');
  await expect(page.locator('.row.hit')).toContainText('Мёртвые души');
});

test('copies an XPath, a value and the exact source', async ({ open, page, clipboard }) => {
  await open(SAMPLE, 'text/xml');
  await row(page, 'CDATA').click();
  await button(page, 'Copy path').click();
  expect(await clipboard()).toBe('/library/book[2]/raw');
  await button(page, 'Copy value').click();
  expect(await clipboard()).toBe('<b>x</b>');
  // Formatting would add spaces inside <text>, so the source is copied as it is.
  await button(page, 'Copy all').click();
  expect(await clipboard()).toBe(SAMPLE);
});

test('formats XML when that does not change the text', async ({ open, page, clipboard }) => {
  await open('<r><a x="1"><b>t</b></a><c/></r>', 'text/xml');
  await button(page, 'Copy all').click();
  expect(await clipboard()).toBe('<r>\n  <a x="1">\n    <b>t</b>\n  </a>\n  <c/>\n</r>');
});

test('opens RSS, which Chrome shows as plain text', async ({ open, page }) => {
  await open('<?xml version="1.0"?><rss><channel><title>News</title></channel></rss>', 'application/rss+xml');
  await expect(row(page, 'News')).toContainText('<title>News</title>');
});
