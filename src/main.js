// Entry point: decides whether the page is JSON and starts the viewer.
(() => {
  const type = document.contentType;
  const isJson = /^(application|text)\/([\w.-]+\+)?json$/i.test(type);
  if (!isJson && type !== 'text/plain') return;

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start, { once: true });
  else start();

  async function start() {
    const pre = document.querySelector('body > pre');
    if (!pre) return;
    const text = pre.textContent.replace(/^\ufeff/, '');
    if (!text.trim()) return;
    if (!isJson && !/^\s*[{[]/.test(text)) return;

    const error = JV.validate(text);
    if (error) {
      if (isJson) showError(error);
      return;
    }
    const lines = JV.toLines(text);
    if (lines) JV.render(lines, await JV.settings.load());
  }

  async function showError(error) {
    JV.language = (await JV.settings.load()).language;
    JV.addStyles();
    const box = document.createElement('div');
    box.id = 'jv-err';
    box.textContent = JV.t('invalid', error.message);
    document.body.append(box);
  }
})();
