const { test, expect, button } = require('./fixtures');

test('settings change open pages at once and are kept', async ({ open, page, options }) => {
  await open('{"a":{"b":1}}');
  const background = () => page.locator('#jv').evaluate((e) => getComputedStyle(e).backgroundColor);
  expect(await background()).toBe('rgb(30, 31, 34)'); // dark, same as the system

  await options.locator('#theme').selectOption('light');
  await options.locator('#language').selectOption('ru');
  await options.locator('#fontSize').fill('20');
  await options.locator('#fontSize').press('Tab');
  await expect(options.getByText('Размер шрифта')).toBeVisible();

  await expect(button(page, 'Свернуть всё')).toBeVisible();
  await expect.poll(background).toBe('rgb(255, 255, 255)');
  await expect(page.locator('.row').first()).toHaveCSS('height', '31px');

  await page.reload();
  await expect(button(page, 'Свернуть всё')).toBeVisible();
  expect(await background()).toBe('rgb(255, 255, 255)');
});

test('the settings window links to the page for donations, with pictures from the extension itself', async ({ options }) => {
  const links = options.locator('a[href="https://buymeacoffee.com/shibaev"]');
  await expect(links).toHaveCount(2);
  for (const link of await links.all()) {
    await expect(link).toBeVisible();
    await expect(link).toHaveAttribute('href', 'https://buymeacoffee.com/shibaev');
  }
  const loaded = (images) => images.map((image) => image.complete && image.naturalWidth > 0 && new URL(image.src).protocol);
  await expect.poll(() => links.locator('img').evaluateAll(loaded)).toEqual(['chrome-extension:', 'chrome-extension:']);
});

test('the settings window links to the code on GitHub', async ({ options }) => {
  await expect(options.locator('#github')).toBeVisible();
  await expect(options.locator('#github')).toHaveText('Star on GitHub');
  await expect(options.locator('#github')).toHaveAttribute('href', 'https://github.com/mr-shibaev/json-viewer');
  // It stands next to the button for donations and is the same size.
  const coffee = await options.locator('#coffee').boundingBox();
  const github = await options.locator('#github').boundingBox();
  expect([github.y, github.width, github.height]).toEqual([coffee.y, coffee.width, coffee.height]);
  expect(github.x).toBeGreaterThan(coffee.x + coffee.width);
});

test('the QR code can be closed and stays closed, the button under it stays', async ({ options }) => {
  await options.locator('#qr button').click();
  await expect(options.locator('#qr')).toBeHidden();
  await options.reload();
  await expect(options.locator('#coffee')).toBeVisible();
  await expect(options.locator('#qr')).toBeHidden();
});

test('the menu has a small link for donations, and the settings take it away', async ({ open, page, options }) => {
  await open('{"a":1}');
  const link = page.locator('#jv .top a.donate');
  await expect(link).toBeVisible();
  await expect(link).toHaveAttribute('href', 'https://buymeacoffee.com/shibaev');
  await expect(link).toHaveAttribute('title', 'Buy me a coffee');
  // The cup of Buy Me a Coffee: a yellow body, and lines in the color of the menu texts so they show in a dark theme too.
  await expect(link.locator('path.body')).toHaveCSS('fill', 'rgb(255, 221, 0)');
  await expect(link.locator('path.lines')).toHaveCSS('fill', await link.evaluate((e) => getComputedStyle(e.parentElement).color));
  expect((await link.boundingBox()).height).toBeLessThanOrEqual(18);

  // The switch is with the other settings, right under the font size.
  await expect(options.locator('label:has(#fontSize) + label #donateIcon')).toBeChecked();
  await options.locator('#donateIcon').uncheck();
  await expect(link).toBeHidden();
  await page.reload();
  await expect(page.locator('#jv')).toBeVisible();
  await expect(link).toBeHidden();
});

test('a wrong font size goes back to the default',async ({ options }) => {
  await options.locator('#fontSize').fill('500');
  await options.locator('#fontSize').press('Tab');
  await expect(options.locator('#fontSize')).toHaveValue('13');
});
