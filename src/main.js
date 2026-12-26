// Entry point: decides whether the page is JSON or XML and starts the viewer.
(() => {
  const type = document.contentType;
  const isJson = /^(application|text)\/([\w.-]+\+)?json$/i.test(type);
  const isXml = /^(application|text)\/([\w.-]+\+)?xml$/i.test(type) && type !== 'application/xhtml+xml';
  if (!isJson && !isXml && type !== 'text/plain') return;

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start, { once: true });
  else start();

  async function start() {
    const doc = isXml ? readXmlPage() : readText();
    if (doc) JV.render(doc, await JV.settings.load());
  }

  // Chrome replaces an XML page with its own tree and keeps the parsed source in this element.
  // It is missing when the page draws itself (XHTML, SVG) or has errors, which Chrome shows.
  function readXmlPage() {
    const source = document.getElementById('webkit-xml-viewer-source-xml');
    if (!source) return null;
    // The page does not tell whether a declaration without an encoding was there, so only one with it is shown.
    const { xmlVersion, xmlEncoding, xmlStandalone } = document;
    const declaration = xmlEncoding ? `<?xml version="${xmlVersion}" encoding="${xmlEncoding}"${xmlStandalone ? ' standalone="yes"' : ''}?>` : '';
    return JV.xml(source, declaration);
  }

  function readText() {
    const pre = document.querySelector('body > pre');
    if (!pre) return null;
    const text = pre.textContent.replace(/^\ufeff/, '');
    if (!text.trim()) return null;

    if (isJson || /^\s*[{[]/.test(text)) {
      const error = JV.validate(text);
      if (!error) return JV.json(text);
      if (isJson) showError(error);
      return null;
    }
    // Chrome opens RSS and some other XML as plain text.
    if (!/^\s*<[?!\p{L}_]/u.test(text)) return null;
    const source = text.trim();
    const xml = new DOMParser().parseFromString(source, 'application/xml');
    if (xml.querySelector('parsererror')) return null;
    const declaration = source.match(/^<\?xml\s[^?]*\?>/);
    return JV.xml(xml, declaration ? declaration[0] : '');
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
