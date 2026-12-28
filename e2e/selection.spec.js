// Text selection and Cmd+C. Only the rows near the screen exist in the page,
// so a long selection has to survive scrolling and be copied from the lines.
const { test, expect, row, button } = require('./fixtures');

const numbers = Array.from({ length: 3000 }, (_, i) => i);
const selected = (page) => page.evaluate(() => getSelection().toString());

test('a selection survives scrolling', async ({ open, page, clipboard }) => {
  await open(JSON.stringify(numbers));
  const a = await row(page, ' 5,').locator('.code').boundingBox();
  const b = await row(page, ' 8,').locator('.code').boundingBox();
  await page.mouse.move(a.x + 2, a.y + 8);
  await page.mouse.down();
  await page.mouse.move(b.x + 60, b.y + 8, { steps: 5 });
  await page.mouse.up();
  const before = await selected(page);
  expect(before).toContain('6,');

  await page.mouse.wheel(0, 100);
  await expect(page.locator('.row', { hasText: /^\d+ {3}5,$/ })).not.toBeInViewport();
  expect(await selected(page)).toBe(before);
  // Far away the rows in the middle are gone, but the selection stays and copies in full.
  await page.mouse.wheel(0, 14000);
  await expect(row(page, ' 710,')).toBeInViewport();
  expect(await selected(page)).not.toBe('');
  await page.keyboard.press('ControlOrMeta+c');
  expect(await clipboard()).toBe(before);
});

test('copies a selection longer than the screen', async ({ open, page, clipboard }) => {
  await open(JSON.stringify(numbers));
  // Put the caret at the start of the line with 5, scroll away and Shift+click far below.
  await row(page, ' 5,').locator('.code').evaluate((code) => getSelection().collapse(code.firstChild, 0));
  await page.mouse.move(400, 300);
  await page.mouse.wheel(0, 14000);
  const far = row(page, ' 710,');
  await expect(far).toBeInViewport();
  const box = await far.locator('.code').boundingBox();
  await page.keyboard.down('Shift');
  await page.mouse.click(box.x + box.width - 5, box.y + 8);
  await page.keyboard.up('Shift');

  await page.keyboard.press('ControlOrMeta+c');
  const text = await clipboard();
  expect(text.split('\n')).toEqual(numbers.slice(5, 711).map((n) => `  ${n},`));
});

test('Cmd+A and Cmd+C copy the whole document', async ({ open, page, clipboard }) => {
  await open(JSON.stringify(numbers));
  await page.keyboard.press('ControlOrMeta+a');
  await page.keyboard.press('ControlOrMeta+c');
  expect(await clipboard()).toBe(JSON.stringify(numbers, null, 2));
  // A click on a button does not shrink what is copied to the rows on screen.
  await page.locator('#jv').getByRole('button', { name: 'Match case' }).click();
  await page.locator('#jv .view').focus();
  await page.keyboard.press('ControlOrMeta+c');
  expect(await clipboard()).toBe(JSON.stringify(numbers, null, 2));
});

test('Cmd+A and Cmd+C copy collapsed blocks in full', async ({ open, page, clipboard }) => {
  const data = { a: { b: [1, 2] }, c: 3 };
  await open(JSON.stringify(data));
  await button(page, 'Collapse all').click();
  await expect(page.locator('.row')).toHaveCount(4);
  await page.locator('#jv .view').focus();
  await page.keyboard.press('ControlOrMeta+a');
  await page.keyboard.press('ControlOrMeta+c');
  expect(await clipboard()).toBe(JSON.stringify(data, null, 2));
});

test('a selection copies the collapsed blocks in it in full, at its ends too', async ({ open, page, clipboard }) => {
  const data = { x: 1, a: { b: [1, 2] }, c: { d: 4 }, e: 5 };
  const lines = JSON.stringify(data, null, 2).split('\n');
  await open(JSON.stringify(data));
  await row(page, '"a"').locator('.arr').click();
  await row(page, '"c"').locator('.arr').click();
  await expect(page.locator('.row')).toHaveCount(6);
  // From the start of one line to the end of another, with Shift+click.
  const copied = async (from, to) => {
    await row(page, from).locator('.code').evaluate((code) => getSelection().collapse(code.firstChild, 0));
    const box = await row(page, to).locator('.code').boundingBox();
    await page.keyboard.down('Shift');
    await page.mouse.click(box.x + box.width - 3, box.y + 8);
    await page.keyboard.up('Shift');
    await page.keyboard.press('ControlOrMeta+c');
    return (await clipboard()).split('\n');
  };
  // A collapsed block in the middle and one at the end.
  expect(await copied('"x"', '"c"')).toEqual(lines.slice(1, 11));
  // A collapsed block at the start.
  expect(await copied('"a"', '"e"')).toEqual(lines.slice(2, 12));
});

test('copying inside one row is left to the browser', async ({ open, page, clipboard }) => {
  await open('{"name":"Привет"}');
  await page.locator('.row .s').dblclick();
  await page.keyboard.press('ControlOrMeta+c');
  expect((await clipboard()).trim()).toBe('Привет');
});

test('Cmd+A works on XML pages too', async ({ open, page, clipboard }) => {
  await open('<r><a>1</a><b/></r>', 'text/xml');
  await page.keyboard.press('ControlOrMeta+a');
  await page.keyboard.press('ControlOrMeta+c');
  expect(await clipboard()).toBe('<r>\n  <a>1</a>\n  <b/>\n</r>');
});
