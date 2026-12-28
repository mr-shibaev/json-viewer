// Draws the images in this folder: the icons and the promo tile from icons/icon.svg,
// and the screenshots for the Chrome Web Store in both languages. Run with make images.
const fs = require('node:fs');
const path = require('node:path');
const { test, expect, row } = require('../e2e/fixtures');

const NAME = require('../_locales/en/messages.json').name.message;
const icon = (size) => fs.readFileSync(path.join(__dirname, 'icons/icon.svg'), 'utf8').replace('<svg', `<svg width="${size}" height="${size}"`);

const LIBRARY = {
  library: 'Riverside Public Library',
  open: true,
  updated: '2026-12-20T09:30:00Z',
  website: 'https://example.com/library',
  books: [
    { title: 'Pride and Prejudice', author: 'Jane Austen', year: 1813, available: true, copies: 4, tags: ['novel', 'classic'] },
    { title: 'The Time Machine', author: 'H. G. Wells', year: 1895, available: false, copies: 0, tags: ['science fiction'], nextReturn: '2027-01-08' },
    { title: 'Мёртвые души', author: 'Николай Гоголь', year: 1842, available: true, copies: 2, tags: ['novel', 'classic'] },
  ],
  hours: { weekdays: '09:00-20:00', saturday: '10:00-18:00', sunday: null },
};
const XML = `<?xml version="1.0" encoding="UTF-8"?><library name="${LIBRARY.library}" updated="${LIBRARY.updated}">`
  + LIBRARY.books.map((book, i) => `<book id="${i + 1}" available="${book.available}"><title>${book.title}</title><author>${book.author}</author>`
    + `<year>${book.year}</year><tags>${book.tags.map((tag) => `<tag>${tag}</tag>`).join('')}</tags></book>`).join('')
  + '</library>';

test('icons', async ({ page }) => {
  const draw = async (size, file) => {
    await page.setContent(`<body style="margin:0">${icon(size)}`);
    await page.locator('svg').screenshot({ path: path.join(__dirname, file), omitBackground: true });
  };
  for (const size of [16, 48, 128]) await draw(size, `icons/${size}.png`);
  // The Mac app around the Safari extension: its icon in every size, and the picture in its window.
  for (const size of [16, 32, 128, 256, 512]) {
    for (const scale of [1, 2]) await draw(size * scale, `../safari/JSONViewer/Assets.xcassets/AppIcon.appiconset/mac-icon-${size}@${scale}x.png`);
  }
  await draw(256, '../safari/JSONViewer/Resources/Icon.png');
});

test('promo tile', async ({ page }) => {
  await page.setContent(`<body style="margin:0"><div style="width:440px;height:280px;display:flex;align-items:center;justify-content:center;gap:24px;
    background:#2b2d30;color:#dfe1e5;font:bold 28px/38px 'JetBrains Mono',Menlo,Consolas,monospace">
    ${icon(128)}<div>${NAME.replace(/ (JSON|Viewer)/g, '<br>$1')}</div></div>`);
  await page.locator('div').first().screenshot({ path: path.join(__dirname, 'promo-440x280.png') });
});

for (const language of ['en', 'ru']) {
  test(`screenshots, ${language}`, async ({ page, open, options, context }) => {
    const file = (name) => path.join(__dirname, `screenshots/${language}-${name}.png`);
    // Opens the document in the given theme with one line selected, so the path is shown.
    const show = async (theme, body, type) => {
      await options.locator('#theme').selectOption(theme);
      await open(body, type);
      await row(page, 'The Time Machine').click();
      await page.mouse.move(640, 790);
      await page.bringToFront();
    };
    await page.setViewportSize({ width: 1280, height: 800 });
    await options.locator('#language').selectOption(language);
    await options.locator('#fontSize').fill('15');
    await options.locator('#fontSize').press('Tab');

    await show('dark', JSON.stringify(LIBRARY));
    await page.screenshot({ path: file('1-json-dark') });

    await page.keyboard.press('ControlOrMeta+f');
    await page.keyboard.type('novel');
    await expect(page.locator('.row.hit mark').first()).toBeVisible();
    await page.screenshot({ path: file('3-search') });

    await show('dark', XML, 'application/xml');
    await page.screenshot({ path: file('4-xml') });

    await show('light', JSON.stringify(LIBRARY));
    await page.screenshot({ path: file('2-json-light') });

    // The settings window opens over the page, which a screenshot of the page does not catch, so it is put there.
    await options.bringToFront();
    const data = (image) => 'data:image/png;base64,' + image.toString('base64');
    const sheet = await context.newPage();
    await sheet.setViewportSize({ width: 1280, height: 800 });
    await sheet.setContent(`<body style="margin:0"><img style="display:block" src="${data(fs.readFileSync(file('2-json-light')))}">
      <img style="position:absolute;top:52px;right:24px;border:1px solid #c9ccd6;box-shadow:0 8px 24px #0004" src="${data(await options.locator('main').screenshot())}">`);
    await sheet.screenshot({ path: file('5-settings') });
  });
}
