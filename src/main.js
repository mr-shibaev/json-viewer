// Entry point: decides whether the page is JSON or XML and starts the viewer.
(() => {
  const type = document.contentType;
  const isJson = /^(application|text)\/([\w.-]+\+)?json$/i.test(type);
  const isXml = /^(application|text)\/([\w.-]+\+)?xml$/i.test(type) && type !== 'application/xhtml+xml';
  if (!isJson && !isXml && type !== 'text/plain') return;

  // While an XML page loads, Chrome draws what has arrived so far again and again: 30 MB take
  // half a minute that way and a second without. So the page stays hidden until it is ready, under
  // a moving bar. The bar waits a little, so small pages do not blink.
  // Not for JSON: there Chrome starts extensions only when the whole page has arrived.
  // Not for plain text: most of it is not for the viewer.
  const wait = new CSSStyleSheet();
  if (document.readyState === 'loading') {
    if (isXml) {
      wait.replaceSync(`
        :root { display: block; }
        :root > * { display: none; }
        :root::before {
          content: ""; position: fixed; top: 0; left: 0; width: 100%; height: 3px; opacity: 0;
          background: linear-gradient(90deg, transparent, #3574f0, transparent);
          animation: jv-wait 1.2s 0.3s infinite linear;
        }
        @keyframes jv-wait { from { opacity: 1; transform: translateX(-100%); } to { opacity: 1; transform: translateX(100%); } }
      `);
      document.adoptedStyleSheets = [wait];
      // The wait is drawn on the background of the theme, not on white.
      JV.settings.load().then((settings) => {
        const theme = JV.settings.resolveTheme(settings.theme);
        wait.insertRule(`:root { background: ${theme.colors.background}; color-scheme: ${theme.scheme}; }`);
      });
    }
    document.addEventListener('DOMContentLoaded', start, { once: true });
  } else start();

  async function start() {
    const doc = isXml ? readXmlPage() : readText();
    // Hidden for the wait: otherwise Chrome uses the pause to lay out the whole
    // original page, which takes seconds for a big one, and the viewer hides it anyway.
    if (doc) document.body.hidden = true;
    const settings = doc && await JV.settings.load();
    document.adoptedStyleSheets = document.adoptedStyleSheets.filter((sheet) => sheet !== wait);
    if (!doc) return;
    document.body.hidden = false;
    JV.render(doc, settings);
  }

  // Chrome replaces an XML page with its own tree and keeps the parsed source in this element.
  // It is missing when the page draws itself (XHTML, SVG) or has errors, which Chrome shows.
  function readXmlPage() {
    const source = document.getElementById('webkit-xml-viewer-source-xml');
    if (!source) return null;
    // The page does not tell whether a declaration without an encoding was there, so only one with it is shown.
    const { xmlVersion, xmlEncoding, xmlStandalone } = document;
    const declaration = xmlEncoding ? `<?xml version="${xmlVersion}" encoding="${xmlEncoding}"${xmlStandalone ? ' standalone="yes"' : ''}?>` : '';
    const doc = JV.xml(source, declaration);
    // Chrome builds its tree when the page has loaded, which takes seconds for a big one,
    // and skips that when it does not find the element. So the tree waits until it is asked for.
    if (doc && document.readyState !== 'complete') {
      const { id } = source;
      source.removeAttribute('id');
      doc.raw = () => {
        if (source.id) return;
        source.id = id;
        dispatchEvent(new Event('load'));
      };
    }
    return doc;
  }

  function readText() {
    const pre = document.querySelector('body > pre');
    if (!pre) return null;
    const text = pre.textContent.replace(/^\ufeff/, '');
    if (!text.trim()) return null;

    if (isJson || /^\s*[{[]/.test(text)) {
      const error = JV.validate(text);
      if (!error) return JV.json(text);
      // Invalid JSON is shown as plain text under the error. Text that only looks like JSON is left alone.
      const rows = text.split('\n');
      if (!isJson || rows.length > JV.MAX_LINES) return null;
      const zeros = new Int32Array(rows.length);
      return {
        kind: zeros, depth: zeros, parent: zeros.map(() => -1), pair: zeros,
        parts: (i) => [['txt', rows[i]]],
        path: () => '',
        value: (i) => rows[i],
        all: () => text,
        error: error.message,
        // ponytail: Chrome names the place in most messages, "... (line 3 column 5)"; without it the first line is taken.
        errorLine: (/line (\d+)/.exec(error.message)?.[1] ?? 1) - 1,
      };
    }
    // Chrome opens RSS and some other XML as plain text.
    if (!/^\s*<[?!\p{L}_]/u.test(text)) return null;
    const source = text.trim();
    const xml = new DOMParser().parseFromString(source, 'application/xml');
    if (xml.querySelector('parsererror')) return null;
    const declaration = source.match(/^<\?xml\s[^?]*\?>/);
    return JV.xml(xml, declaration ? declaration[0] : '');
  }
})();
