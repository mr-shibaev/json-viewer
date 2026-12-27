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
  expect(await clipboard()).toBe("/*[local-name()='library']/*[local-name()='book'][2]/*[local-name()='raw']");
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

test('shows comments, instructions and mixed content', async ({ open, page }) => {
  await open('<?xml version="1.0" encoding="UTF-8"?><!-- note --><?style soft?><r><p>Hello <b>big</b> world</p></r>', 'application/xml');
  await expect(page.locator('.row').first()).toContainText('<?xml version="1.0" encoding="UTF-8"?>');
  await expect(row(page, 'note')).toContainText('<!-- note -->');
  await row(page, '<?style').click();
  await expect(page.locator('.path')).toHaveText("/processing-instruction('style')");
  await row(page, 'world').click();
  await expect(page.locator('.path')).toHaveText('/r/p/text()[2]');
});

test('the path works for a default namespace', async ({ open, page }) => {
  const atom = '<feed xmlns="http://www.w3.org/2005/Atom" xmlns:m="urn:m"><entry><title>A</title></entry><entry><title>B</title><m:tag>x</m:tag></entry></feed>';
  await open(atom, 'application/xml');
  await row(page, '>B<').click();
  const path = await page.locator('.path').innerText();
  expect(path).toBe("/*[local-name()='feed']/*[local-name()='entry'][2]/*[local-name()='title']");
  const found = await page.evaluate(([source, xpath]) => {
    const xml = new DOMParser().parseFromString(source, 'application/xml');
    return xml.evaluate(xpath, xml, null, XPathResult.STRING_TYPE, null).stringValue;
  }, [atom, path]);
  expect(found).toBe('B');
  await row(page, 'm:tag').click();
  await expect(page.locator('.path')).toHaveText("/*[local-name()='feed']/*[local-name()='entry'][2]/m:tag");
});

test('keeps a declaration without an encoding when the source is known', async ({ open, page, clipboard }) => {
  await open('<?xml version="1.0"?>\n<rss><channel><title>News</title></channel></rss>', 'application/rss+xml');
  await expect(page.locator('.row').first()).toContainText('<?xml version="1.0"?>');
  await button(page, 'Copy all').click();
  expect(await clipboard()).toMatch(/^<\?xml version="1.0"\?>\n<rss>/);
});

test('shows broken XML as text under the error, at the line with it', async ({ open, page }) => {
  await open('<r>\n  <a>1</a>\n  <b>\n</r>', 'application/xml');
  await expect(page.locator('#jv .err')).toContainText('Invalid XML: error on line 4');
  await expect(page.locator('.row')).toHaveText([/<r>$/, /<a>1<\/a>$/, /<b>$/, /<\/r>$/]);
  await expect(page.locator('.row.cur')).toHaveText(/<\/r>$/);
  await button(page, 'Raw').click();
  await expect(page.getByText('This page contains the following errors')).toBeVisible();
  await page.getByRole('button', { name: 'Formatted' }).click();
  await expect(page.locator('.row')).toHaveCount(4);
});

test('reads broken XML in the encoding of the page', async ({ open, page }) => {
  await open(Buffer.from('<?xml version="1.0" encoding="ISO-8859-1"?>\n<r>café<r>', 'latin1'), 'application/xml');
  await expect(row(page, 'café')).toContainText('<r>café<r>');
});

test('raw shows Chrome\'s own XML tree and comes back', async ({ open, page }) => {
  await open('<r><a>1</a></r>', 'text/xml');
  await button(page, 'Raw').click();
  await expect(page.locator('#jv')).toHaveCount(0);
  await expect(page.getByText('This XML file does not appear to have any style information')).toBeVisible();
  await expect(page.locator('.pretty-print')).toContainText('<a>1</a>'); // Chrome builds its tree only now
  await page.getByRole('button', { name: 'Formatted' }).click();
  await expect(row(page, '<a>')).toContainText('<a>1</a>');
});
