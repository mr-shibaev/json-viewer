// XML format: DOM nodes to display lines. The format object is described in json.js.
globalThis.JV = globalThis.JV || {};

(() => {
  const ELEMENT = 1, TEXT = 3, CDATA = 4, INSTRUCTION = 7, COMMENT = 8, DOCTYPE = 10;
  const isText = (node) => node.nodeType === TEXT || node.nodeType === CDATA;

  const escapeText = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const escapeAttribute = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;')
    .replace(/[\t\n\r]/g, (c) => '&#' + c.charCodeAt(0) + ';');

  // Source text of a node other than an element, and its color class.
  function source(node) {
    switch (node.nodeType) {
      case TEXT: return ['txt', escapeText(node.data)];
      case CDATA: return ['txt', '<![CDATA[' + node.data + ']]>'];
      case COMMENT: return ['com', '<!--' + node.data + '-->'];
      case INSTRUCTION: return ['tag', '<?' + node.target + (node.data ? ' ' + node.data : '') + '?>'];
      case DOCTYPE: return ['tag', new XMLSerializer().serializeToString(node)];
      default: return ['txt', ''];
    }
  }

  // Splits into lines, without empty lines around and the shared indent.
  function splitLines(text) {
    const rows = text.replace(/^(\s*\n)+|\s+$/g, '').split('\n');
    const indents = rows.slice(/^\s/.test(rows[0]) ? 0 : 1).filter((r) => r.trim()).map((r) => r.match(/^\s*/)[0].length);
    const shared = indents.length ? Math.min(...indents) : 0;
    return rows.map((r) => (/^\s/.test(r) ? r.slice(Math.min(shared, r.match(/^\s*/)[0].length)) : r));
  }

  // The line fields t, d, p, n, end, open and f mean the same as in json.js.
  // node: DOM node. v and cls: text and color of a line that is not an element.
  // exact: formatting this element would change its text.
  function toLines(nodes) {
    const lines = [];
    const add = (t, node, d, p, more) => {
      lines.push({ t, node, d, p, n: 0, end: -1, open: -1, f: false, v: null, cls: '', exact: false, ...more });
      return lines.length - 1;
    };

    function walk(node, d, p) {
      if (lines.length > JV.MAX_LINES) return;
      if (node.nodeType !== ELEMENT) {
        const [cls, text] = source(node);
        for (const v of splitLines(text)) add('v', node, d, p, { v, cls });
        return;
      }
      const all = [...node.childNodes];
      const hasText = all.some((c) => isText(c) && c.data.trim());
      if (!all.length || (all.length === 1 && isText(all[0]) && !all[0].data.includes('\n'))) { add('v', node, d, p); return; }

      const children = all.filter((c) => c.nodeType !== TEXT || c.data.trim());
      const at = add('o', node, d, p, { n: children.length, exact: hasText || node.getAttribute('xml:space') === 'preserve' });
      for (const c of children) walk(c, d + 1, at);
      lines[at].end = add('c', node, d, p, { open: at });
    }

    for (const node of nodes) if (node.nodeType !== TEXT) walk(node, 0, -1);
    return lines.length > JV.MAX_LINES ? null : lines;
  }

  function openTag(node, selfClosing) {
    const out = [['br', '<'], ['tag', node.nodeName]];
    for (const a of node.attributes) {
      const link = /^xmlns(:|$)/.test(a.name) ? undefined : JV.link(a.value);
      out.push(['', ' '], ['attr', a.name], ['', '='], ['s', '"' + escapeAttribute(a.value) + '"', link]);
    }
    out.push(['br', selfClosing ? '/>' : '>']);
    return out;
  }

  const closeTag = (node) => [['br', '</'], ['tag', node.nodeName], ['br', '>']];

  // XPath step, with an index when there are siblings of the same kind.
  function step(node) {
    // XPath cannot name an element of a default namespace (xmlns="...") directly, so it is matched by local name.
    const bare = node.nodeType === ELEMENT && node.namespaceURI && !node.prefix;
    const same = (n) => {
      if (isText(node)) return isText(n) && !(n.previousSibling && isText(n.previousSibling));
      if (bare) return n.nodeType === ELEMENT && n.localName === node.localName;
      return n.nodeName === node.nodeName && n.nodeType === node.nodeType;
    };
    while (isText(node) && node.previousSibling && isText(node.previousSibling)) node = node.previousSibling; // one node in XPath
    let index = 1;
    for (let n = node.previousSibling; n; n = n.previousSibling) if (same(n)) index++;
    let more = index > 1;
    for (let n = node.nextSibling; n && !more; n = n.nextSibling) more = same(n);
    const name = isText(node) ? 'text()' : node.nodeType === COMMENT ? 'comment()'
      : node.nodeType === INSTRUCTION ? `processing-instruction('${node.target}')`
        : bare ? `*[local-name()='${node.localName}']` : node.nodeName;
    return '/' + name + (more ? '[' + index + ']' : '');
  }

  // container: a Document, or the element where Chrome keeps the source nodes.
  // declaration: the <?xml ...?> line, or '' if there is none.
  // Returns the format object, or null when the file is too large.
  JV.xml = (container, declaration) => {
    const nodes = [...container.childNodes];
    const lines = toLines(nodes);
    if (!lines) return null;

    if (declaration) {
      for (const l of lines) {
        if (l.p >= 0) l.p++;
        if (l.end >= 0) l.end++;
        if (l.open >= 0) l.open++;
      }
      lines.unshift({ t: 'v', node: null, d: 0, p: -1, n: 0, end: -1, open: -1, f: false, v: declaration, cls: 'tag', exact: false });
    }

    function parts(l, folded) {
      if (l.v !== null) return [[l.cls, l.v]];
      if (l.t === 'c') return closeTag(l.node);
      if (folded) return [...openTag(l.node), ['fold', '...'], ...closeTag(l.node), ['cnt', '  ' + l.n]];
      if (l.t === 'o') return openTag(l.node);
      const text = l.node.firstChild;
      if (!text) return openTag(l.node, true);
      return [...openTag(l.node), [...source(text), JV.link(text.data)], ...closeTag(l.node)];
    }

    function path(i) {
      let node = lines[i].node;
      if (!node || node.nodeType === DOCTYPE) return '/';
      let out = '';
      for (; node && node !== container; node = node.parentNode) out = step(node) + out;
      return out;
    }

    function pretty(a, b) {
      const out = [];
      for (let i = a; i <= b; i++) {
        const l = lines[i];
        out.push('  '.repeat(l.d - lines[a].d) + parts(l, false).map((p) => p[1]).join(''));
      }
      return out.join('\n');
    }

    // Formatting adds spaces. Where that would change the text, copy the source as it is.
    const isExact = (a, b) => { for (let i = a; i <= b; i++) if (lines[i].exact) return true; return false; };

    function value(i) {
      const l = lines[lines[i].t === 'c' ? lines[i].open : i];
      if (!l.node || l.node.nodeType === DOCTYPE) return l.v;
      if (l.node.nodeType !== ELEMENT) return l.node.data;
      if (l.t === 'v') return l.node.textContent;
      const at = lines.indexOf(l);
      return isExact(at, l.end) ? new XMLSerializer().serializeToString(l.node) : pretty(at, l.end);
    }

    function all() {
      if (!isExact(0, lines.length - 1)) return pretty(0, lines.length - 1);
      const text = nodes.filter((n) => n.nodeType !== TEXT).map((n) => new XMLSerializer().serializeToString(n));
      return [declaration, ...text].filter(Boolean).join('\n');
    }

    return { lines, parts, path, value, all };
  };
})();
