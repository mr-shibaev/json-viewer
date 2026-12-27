// Speed of the viewer in a real Chromium with the extension loaded. Run with make bench.
const { test } = require('../e2e/fixtures');
const documents = require('./documents');

const pages = {
  JSON: [documents.json.records(), 'application/json'],
  XML: [documents.xml(30000), 'text/xml'],
  'JSON, 30 MB': [documents.big.json(), 'application/json'],
  'XML, 30 MB': [documents.big.xml(), 'text/xml'],
};

for (const [name, [body, type]] of Object.entries(pages)) {
  test(name, async ({ page, serve }) => {
    test.setTimeout(300000);
    // Notes the moment the first row appears.
    await page.addInitScript(() => {
      new MutationObserver((_, observer) => {
        if (!document.querySelector('#jv .row')) return;
        window.jvShown = performance.now();
        observer.disconnect();
      }).observe(document, { childList: true, subtree: true });
    });

    const url = serve(body, type);
    const opened = [];
    for (let n = 0; n < 3; n++) {
      await page.goto(url);
      await page.waitForFunction(() => window.jvShown, null, { timeout: 0 });
      opened.push(await page.evaluate(() => {
        // The extension starts when the page is ready, so the time before that is the browser's own.
        const ready = performance.getEntriesByType('navigation')[0].domContentLoadedEventStart;
        return [Math.round(ready), Math.round(window.jvShown - ready)];
      }));
    }
    const [ready, shown] = opened.sort((a, b) => a[1] - b[1])[1];

    // The viewer handles a click or a key at once, so the time of dispatchEvent is the time of its work.
    const actions = await page.evaluate(async () => {
      const view = document.querySelector('#jv .view');
      const search = document.querySelector('#jv input');
      const [expandAll, collapseAll] = document.querySelectorAll('#jv .top button');
      const frame = () => new Promise((done) => requestAnimationFrame(() => setTimeout(done)));

      // Median time in ms of an action with the layout it causes. undo: brings the page back for the next run.
      async function time(action, undo, runs = 5) {
        const times = [];
        for (let n = 0; n < runs; n++) {
          const start = performance.now();
          action();
          void view.offsetHeight;
          times.push(performance.now() - start);
          await frame();
          if (undo) { undo(); await frame(); }
        }
        return Math.round(times.sort((a, b) => a - b)[runs >> 1] * 10) / 10;
      }

      const find = (text) => {
        search.value = text;
        search.dispatchEvent(new Event('input'));
        search.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' })); // skips the pause after typing
      };
      const click = (target) => target.dispatchEvent(new MouseEvent('click', { bubbles: true }));
      const key = (name) => view.dispatchEvent(new KeyboardEvent('keydown', { key: name }));
      // The viewer draws on a resize at once, and on a scroll only in the next frame.
      const scrollTo = (top) => { view.scrollTop = top; dispatchEvent(new Event('resize')); };
      const row = document.querySelector('#jv .row').offsetHeight;

      const out = {};
      out['search, no match'] = await time(() => find('no such text'));
      out['search, many matches'] = await time(() => find('user'), () => find(''));
      out['collapse all'] = await time(() => click(collapseAll), () => click(expandAll));
      click(collapseAll);
      out['expand all'] = await time(() => click(expandAll), () => click(collapseAll));
      click(expandAll);
      await frame();
      // The second arrow: the first one is the root, and folding it leaves nothing to count.
      out['fold one block'] = await time(() => click(document.querySelectorAll('#jv .arr.on')[1]));
      let top = 0;
      out['draw a new screen'] = await time(() => scrollTo(top += 100 * row), null, 50);
      out['scroll by 3 lines'] = await time(() => scrollTo(top += 3 * row), null, 50);
      // From the end of the document, where the path is the longest to find.
      scrollTo(view.scrollHeight);
      await frame();
      click(document.querySelector('#jv .row:nth-last-child(15) .code'));
      out['move by a line'] = await time(() => key('ArrowUp'), null, 50);
      return out;
    });

    console.table({ [name]: { 'page ready': ready, 'viewer shown': shown, ...actions } });
  });
}
