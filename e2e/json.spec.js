const { test, expect, row, button } = require('./fixtures');

const SAMPLE = '{"id":12345678901234567890,"name":"\\u041f\\u0440\\u0438\\u0432\\u0435\\u0442","list":[1,{"weird key":true}],"link":"https://example.com/a","last":{"x":null}}';

test('shows highlighted lines and keeps big numbers', async ({ open, page }) => {
  await open(SAMPLE);
  await expect(page.locator('.row')).toHaveCount(14);
  await expect(page.locator('.n').first()).toHaveText('12345678901234567890');
  await expect(page.locator('.s').first()).toHaveText('"Привет"');
  await expect(page.locator('.row a')).toHaveAttribute('href', 'https://example.com/a');
});

test('collapses and expands a block', async ({ open, page }) => {
  await open(SAMPLE);
  await row(page, '"list"').locator('.arr').click();
  await expect(row(page, '"list"')).toContainText('[...],  2');
  await expect(page.locator('.row')).toHaveCount(9);
  await row(page, '"list"').locator('.fold').click();
  await expect(page.locator('.row')).toHaveCount(14);
});

test('Option+click collapses a block with everything inside, and opens it the same way', async ({ open, page }) => {
  await open('{"a":{"b":{"c":[1,2]},"d":[3]},"e":1}');
  await expect(page.locator('.row')).toHaveCount(14);
  await row(page, '"a"').locator('.arr').click({ modifiers: ['Alt'] });
  await expect(page.locator('.row')).toHaveCount(4);
  await row(page, '"a"').locator('.arr').click();
  await expect(page.locator('.row')).toHaveText([/{$/, /"a": {$/, /"b": {\.\.\.},\s+1$/, /"d": \[\.\.\.]\s+1$/, /},$/, /"e": 1$/, /}$/]);
  await row(page, '"a"').locator('.arr').click();
  await row(page, '"a"').locator('.fold').click({ modifiers: ['Alt'] });
  await expect(page.locator('.row')).toHaveCount(14);
});

test('collapsing the last block does not freeze the page', async ({ open, page }) => {
  await open(SAMPLE);
  await row(page, '"last"').locator('.arr').click();
  await expect(row(page, '"last"')).toContainText('{...}  1');
  await expect(page.locator('.row')).toHaveCount(12);
});

test('collapse all, expand all', async ({ open, page }) => {
  await open(SAMPLE);
  await button(page, 'Collapse all').click();
  await expect(page.locator('.row')).toHaveCount(7);
  await button(page, 'Expand all').click();
  await expect(page.locator('.row')).toHaveCount(14);
});

test('search opens the collapsed block with the match', async ({ open, page }) => {
  await open(SAMPLE);
  await button(page, 'Collapse all').click();
  await page.keyboard.press('ControlOrMeta+f');
  await page.keyboard.type('WEIRD');
  await expect(page.locator('.row.hit mark')).toHaveText('weird');
  await expect(page.locator('.dim')).toHaveText('1 of 1');
  await page.locator('#jv input').fill('nothing here');
  await expect(page.locator('.dim')).toHaveText('No matches');
});

test('moves and folds with the keyboard', async ({ open, page }) => {
  await open(SAMPLE);
  for (let i = 0; i < 3; i++) await page.keyboard.press('ArrowDown');
  await expect(page.locator('.path')).toHaveText('$.list');
  await page.keyboard.press('ArrowLeft');
  await expect(page.locator('.row')).toHaveCount(9);
  await page.keyboard.press('ArrowRight');
  await expect(page.locator('.row')).toHaveCount(14);
});

test('keys: up, to the parent, the search with Enter, Shift+Enter and Escape, in any keyboard layout', async ({ open, page }) => {
  await open('{"a":["ab","ab"],"b":"ab"}');
  const path = page.locator('.path');
  const count = page.locator('.dim');
  for (let i = 0; i < 3; i++) await page.keyboard.press('ArrowDown');
  await expect(path).toHaveText('$.a[1]');
  await page.keyboard.press('ArrowUp');
  await expect(path).toHaveText('$.a[0]');
  await page.keyboard.press('ArrowLeft'); // from a value to its block
  await expect(path).toHaveText('$.a');
  await page.keyboard.press('ArrowLeft');
  await expect(page.locator('.row')).toHaveCount(4);
  await page.keyboard.press('ArrowRight');
  await expect(page.locator('.row')).toHaveCount(7);

  // In a Russian layout the F key types another letter, and Ctrl works like Cmd.
  await page.evaluate(() => document.querySelector('#jv .view').dispatchEvent(new KeyboardEvent('keydown', { key: 'а', code: 'KeyF', ctrlKey: true, bubbles: true })));
  await expect(page.locator('#jv input')).toBeFocused();
  await page.keyboard.type('ab');
  await expect(count).toHaveText('1 of 3');
  await page.keyboard.press('Enter');
  await expect(count).toHaveText('2 of 3');
  await page.keyboard.press('Shift+Enter');
  await expect(count).toHaveText('1 of 3');
  await page.keyboard.press('Escape');
  await expect(count).toHaveText('');
  await page.keyboard.press('ArrowDown'); // the keys are back in the document
  await expect(path).toHaveText('$.a[1]');
});

test('copies the path, the value and the document', async ({ open, page, clipboard }) => {
  await open(SAMPLE);
  await row(page, 'weird key').click();
  await button(page, 'Copy path').click();
  expect(await clipboard()).toBe('$.list[1]["weird key"]');
  await row(page, '"name"').click();
  await button(page, 'Copy value').click();
  expect(await clipboard()).toBe('Привет');
  await button(page, 'Copy all').click();
  const all = await clipboard();
  expect(JSON.parse(all)).toEqual(JSON.parse(SAMPLE));
  expect(all).toContain('12345678901234567890');
});

test('raw shows the original page and comes back', async ({ open, page }) => {
  await open(SAMPLE);
  await row(page, '"list"').locator('.arr').click();
  await button(page, 'Raw').click();
  await expect(page.locator('#jv')).toHaveCount(0);
  await expect(page.locator('body > pre')).toBeVisible();
  await page.getByRole('button', { name: 'Formatted' }).click();
  await expect(page.locator('body > pre')).toBeHidden();
  await expect(page.locator('.row')).toHaveCount(9); // still collapsed
});

test('search can match case', async ({ open, page }) => {
  await open(SAMPLE);
  await page.locator('#jv input').fill('WEIRD');
  await expect(page.locator('.dim')).toHaveText('1 of 1');
  await page.locator('#jv').getByRole('button', { name: 'Match case' }).click();
  await expect(page.locator('.dim')).toHaveText('No matches');
  await page.locator('#jv input').fill('weird');
  await expect(page.locator('.dim')).toHaveText('1 of 1');
});

test('Cmd+G goes to the next match', async ({ open, page }) => {
  await open('["ab","ab","ab"]');
  await page.locator('#jv input').fill('ab');
  await expect(page.locator('.dim')).toHaveText('1 of 3');
  await page.locator('#jv .view').focus();
  await page.keyboard.press('ControlOrMeta+g');
  await expect(page.locator('.dim')).toHaveText('2 of 3');
  await page.keyboard.press('ControlOrMeta+Shift+g');
  await expect(page.locator('.dim')).toHaveText('1 of 3');
});

test('JSON Lines paths start with the number of the document', async ({ open, page }) => {
  await open('{"a":1}\n{"a":2}\n', 'text/plain');
  await row(page, '"a": 2').click();
  await expect(page.locator('.path')).toHaveText('$[1].a');
});

test('shows invalid JSON as text under the error, at the line with it', async ({ open, page, options }) => {
  await open('{\n  "a": 1,\n}');
  const error = page.locator('#jv .err');
  await expect(error).toContainText('Invalid JSON');
  await expect(page.locator('.row')).toHaveText([/{$/, /"a": 1,$/, /}$/]);
  await expect(page.locator('.row.cur')).toHaveText(/}$/);
  // The error is drawn in the colors of the theme.
  await expect(error).toHaveCSS('background-color', 'rgb(64, 41, 41)');
  await options.locator('#theme').selectOption('light');
  await expect(error).toHaveCSS('background-color', 'rgb(255, 247, 247)');
});

test('opens a file with more than a million lines and finds the last item', async ({ open, page }) => {
  await open(JSON.stringify(Array.from({ length: 100000 }, (_, i) => ({ i, name: 'user' + i, tags: ['a', 'b'], o: { x: i } }))));
  await page.locator('#jv input').fill('user99999');
  await expect(page.locator('.dim')).toHaveText('1 of 1', { timeout: 15000 });
  await expect(page.locator('.row.hit')).toBeInViewport();
});
