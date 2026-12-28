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
  // Safari swaps an XML page for its own tree and moves the source into an element outside the page.
  // That element is found through the root of the page, which is there when the extension starts.
  const first = document.documentElement;
  // Safari builds its tree when the page has loaded, a minute for 30 MB. While this is set, it is not told.
  let held = false;
  if (document.readyState === 'loading') {
    if (isXml) {
      addEventListener('load', (e) => { if (held) e.stopImmediatePropagation(); }, true);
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
    const doc = isXml ? readXmlPage() || await readBrokenXml() : readText();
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
  // It is missing when the page draws itself (XHTML, SVG) or has errors.
  function readXmlPage() {
    let source = document.getElementById('webkit-xml-viewer-source-xml');
    // Safari: its tree is known by this style. The root is still in the page
    // when the extension started on a page that was already open, and then the source cannot be found.
    const safari = !source && first !== document.documentElement && !!document.getElementById('xml-viewer-style');
    if (safari) source = first.parentNode;
    if (!source) return null;
    // The page does not tell whether a declaration without an encoding was there, so only one with it is shown.
    const { xmlVersion, xmlEncoding, xmlStandalone } = document;
    const declaration = xmlEncoding ? `<?xml version="${xmlVersion}" encoding="${xmlEncoding}"${xmlStandalone ? ' standalone="yes"' : ''}?>` : '';
    const doc = JV.xml(source, declaration);
    // Both browsers build their tree when the page has loaded, which takes long for a big one.
    // So the tree waits until it is asked for. Safari is not told that the page has loaded.
    if (doc && safari) {
      held = true;
      doc.raw = () => {
        if (!held) return;
        held = false;
        dispatchEvent(new Event('load'));
      };
    }
    // Chrome skips the tree when it does not find the element.
    if (doc && !safari && document.readyState !== 'complete') {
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

  // A text that could not be read, as plain lines under the error. format: 'JSON' or 'XML'.
  function plain(text, format, message) {
    const rows = text.split('\n');
    if (rows.length > JV.MAX_LINES) return null;
    const zeros = new Int32Array(rows.length);
    return {
      kind: zeros, depth: zeros, parent: zeros.map(() => -1), pair: zeros,
      parts: (i) => [['txt', rows[i]]],
      path: () => '',
      value: (i) => rows[i],
      all: () => text,
      error: [format, message],
      // ponytail: Chrome names the place in most messages, "... line 3 ..."; without it the first line is taken.
      errorLine: Math.min((/line (\d+)/.exec(message)?.[1] ?? 1) - 1, rows.length - 1),
    };
  }

  // A page with broken XML: Chrome shows the error and the part before it, and does not keep the text.
  // So the text is asked for again at the same address, from the cache of the browser when it is there.
  async function readBrokenXml() {
    const xhtml = 'http://www.w3.org/1999/xhtml';
    const error = document.getElementsByTagNameNS(xhtml, 'parsererror')[0];
    if (!error) return null;
    let text;
    try {
      const response = await fetch(location.href, { cache: 'force-cache' });
      if (!response.ok) return null;
      text = new TextDecoder(document.characterSet).decode(await response.arrayBuffer());
    } catch { return null; } // a local file, or an address that answers only once: Chrome's page stays
    const doc = plain(text, 'XML', (error.querySelector('div') || error).textContent.trim());
    if (!doc) return null;
    // The page has no body to draw in. It moves into a new one, where "Raw" shows it.
    const html = document.createElementNS(xhtml, 'html');
    const body = document.createElementNS(xhtml, 'body');
    const page = document.documentElement;
    document.replaceChild(html, page);
    html.append(body);
    body.append(page);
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
      // Text that only looks like JSON is left alone.
      return isJson ? plain(text, 'JSON', error.message) : null;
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
