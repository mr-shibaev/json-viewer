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

  // Besides the arrays of a format, described in json.js:
  //   node         DOM node of the line, null for the declaration
  //   text, cls    text and color of a line that is not an element, else null and ''
  //   count        number of children of an open line
  //   exact        formatting this element would change its text
  // declaration: the <?xml ...?> line, or '' if there is none.
  function toLines(nodes, declaration) {
    const cols = { kind: [], depth: [], parent: [], pair: [], node: [], text: [], cls: [], count: [], exact: [] };
    const add = (kind, node, depth, parent, text = null, cls = '') => {
      cols.kind.push(kind);
      cols.depth.push(depth);
      cols.parent.push(parent);
      cols.pair.push(-1);
      cols.node.push(node);
      cols.text.push(text);
      cols.cls.push(cls);
      cols.count.push(0);
      cols.exact.push(false);
      return cols.kind.length - 1;
    };

    function walk(node, d, p) {
      if (cols.kind.length > JV.MAX_LINES) return;
      if (node.nodeType !== ELEMENT) {
        const [cls, text] = source(node);
        for (const row of splitLines(text)) add(JV.VALUE, node, d, p, row, cls);
        return;
      }
      const all = [...node.childNodes];
      const hasText = all.some((c) => isText(c) && c.data.trim());
      if (!all.length || (all.length === 1 && isText(all[0]) && !all[0].data.includes('\n'))) { add(JV.VALUE, node, d, p); return; }

      const children = all.filter((c) => c.nodeType !== TEXT || c.data.trim());
      const at = add(JV.OPEN, node, d, p);
      cols.count[at] = children.length;
      cols.exact[at] = hasText || node.getAttribute('xml:space') === 'preserve';
      for (const c of children) walk(c, d + 1, at);
      const end = add(JV.CLOSE, node, d, p);
      cols.pair[at] = end;
      cols.pair[end] = at;
    }

    if (declaration) add(JV.VALUE, null, 0, -1, declaration, 'tag');
    for (const node of nodes) if (node.nodeType !== TEXT) walk(node, 0, -1);
    return cols.kind.length > JV.MAX_LINES ? null : cols;
  }

  function openTag(node, selfClosing) {
    const out = [['br', '<'], ['tag', node.nodeName]];
    // By name: going over node.attributes makes an object for every attribute, which is slow in a search.
    for (const name of node.getAttributeNames()) {
      const value = node.getAttribute(name);
      const link = /^xmlns(:|$)/.test(name) ? undefined : JV.link(value);
      out.push(['', ' '], ['attr', name], ['', '='], ['s', '"' + escapeAttribute(value) + '"', link]);
    }
    out.push(['br', selfClosing ? '/>' : '>']);
    return out;
  }

  const closeTag = (node) => [['br', '</'], ['tag', node.nodeName], ['br', '>']];

  // XPath steps of the nodes asked for so far. They are found for all the children of a parent at once:
  // counting the siblings again for every line is slow among 100 000 of them.
  const steps = new Map();

  // XPath step, with an index when there are siblings of the same kind.
  function step(node) {
    if (!steps.has(node)) {
      const found = [];
      const count = new Map(); // name -> nodes with it so far
      for (let n = node.parentNode.firstChild; n; n = n.nextSibling) {
        const element = n.nodeType === ELEMENT;
        // XPath cannot name an element of a default namespace (xmlns="...") directly, so it is matched by local name.
        // That matches the elements with a prefix too, so every element is counted under both names.
        const local = element && `*[local-name()='${n.localName}']`;
        const name = isText(n) ? 'text()' : n.nodeType === COMMENT ? 'comment()'
          : n.nodeType === INSTRUCTION ? `processing-instruction('${n.target}')`
            : element && n.namespaceURI && !n.prefix ? local : n.nodeName;
        // Text nodes side by side are one node in XPath.
        const joined = isText(n) && n.previousSibling && isText(n.previousSibling);
        for (const key of element ? [n.nodeName, local] : [name]) count.set(key, (count.get(key) || 0) + (joined ? 0 : 1));
        found.push([n, name, count.get(name)]);
      }
      for (const [n, name, index] of found) steps.set(n, '/' + name + (count.get(name) > 1 ? '[' + index + ']' : ''));
    }
    return steps.get(node);
  }

  // container: a Document, or the element where Chrome keeps the source nodes.
  // declaration: the <?xml ...?> line, or '' if there is none.
  // Returns the format object, or null when the file is too large.
  JV.xml = (container, declaration) => {
    const nodes = [...container.childNodes];
    const cols = toLines(nodes, declaration);
    if (!cols) return null;
    const { kind, depth, parent, pair, node, text, cls, count, exact } = cols;

    function parts(i, folded) {
      if (text[i] !== null) return [[cls[i], text[i]]];
      const element = node[i];
      if (kind[i] === JV.CLOSE) return closeTag(element);
      if (folded) return [...openTag(element), ['fold', '...'], ...closeTag(element), ['cnt', '  ' + count[i]]];
      if (kind[i] === JV.OPEN) return openTag(element);
      const child = element.firstChild;
      if (!child) return openTag(element, true);
      return [...openTag(element), [...source(child), JV.link(child.data)], ...closeTag(element)];
    }

    function path(i) {
      let at = node[i];
      if (!at || at.nodeType === DOCTYPE) return '/';
      let out = '';
      for (; at && at !== container; at = at.parentNode) out = step(at) + out;
      return out;
    }

    function pretty(a, b) {
      const out = [];
      for (let i = a; i <= b; i++) out.push('  '.repeat(depth[i] - depth[a]) + parts(i, false).map((p) => p[1]).join(''));
      return out.join('\n');
    }

    // Formatting adds spaces. Where that would change the text, copy the source as it is.
    const isExact = (a, b) => { for (let i = a; i <= b; i++) if (exact[i]) return true; return false; };

    function value(i) {
      if (kind[i] === JV.CLOSE) i = pair[i];
      const at = node[i];
      if (!at || at.nodeType === DOCTYPE) return text[i];
      if (at.nodeType !== ELEMENT) return at.data;
      if (kind[i] === JV.VALUE) return at.textContent;
      return isExact(i, pair[i]) ? new XMLSerializer().serializeToString(at) : pretty(i, pair[i]);
    }

    function all() {
      if (!isExact(0, kind.length - 1)) return pretty(0, kind.length - 1);
      const sources = nodes.filter((n) => n.nodeType !== TEXT).map((n) => new XMLSerializer().serializeToString(n));
      return [declaration, ...sources].filter(Boolean).join('\n');
    }

    return { kind, depth, parent, pair, parts, path, value, all };
  };
})();
