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

test('a wrong font size goes back to the default', async ({ options }) => {
  await options.locator('#fontSize').fill('500');
  await options.locator('#fontSize').press('Tab');
  await expect(options.locator('#fontSize')).toHaveValue('13');
});
