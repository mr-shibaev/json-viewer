// JSON format: source text to display lines. No DOM here, so it can be tested in Node.
//
// A format is an object the viewer works with:
//   lines          display lines, see toLines below for the fields
//   parts(l, f)    what to draw: [class, text, link] triples; f: the block is folded
//   path(i)        path to line i
//   value(i)       text for "Copy value"
//   all()          text for "Copy all"
globalThis.JV = globalThis.JV || {};

// Larger files are left to the browser.
JV.MAX_LINES = 1500000;

// Address for a value that is a web link as a whole, else undefined.
JV.link = (text) => (text.length < 2000 && /^https?:\/\/\S+$/.test(text) ? text : undefined);

(() => {
  // JSON.parse only validates. Drawing uses the source text, so big
  // numbers, key order and duplicate keys stay exactly as they were sent.
  function validate(text) {
    try { JSON.parse(text); return null; } catch (err) {
      const rows = text.split('\n').filter((l) => l.trim());
      if (rows.length > 1) {
        try { rows.forEach((l) => JSON.parse(l)); return null; } catch { /* not JSON Lines */ }
      }
      return err;
    }
  }

  // Splits valid JSON into display lines.
  // o: open bracket, c: close bracket, v: value. p: parent line, i: index in parent.
  function toLines(text) {
    const lines = [];
    const stack = [];
    let key = null;
    let rootCount = 0;
    const emit = (t, v) => {
      const p = stack.length ? stack[stack.length - 1] : -1;
      const line = { t, v, k: key, d: stack.length, p, i: p < 0 ? rootCount++ : lines[p].n++, comma: false, n: 0, end: -1, f: false };
      key = null;
      lines.push(line);
      return line;
    };
    for (let i = 0; i < text.length;) {
      if (lines.length > JV.MAX_LINES) return null;
      const c = text[i];
      if (c === ' ' || c === '\n' || c === '\r' || c === '\t' || c === ':') { i++; continue; }
      if (c === ',') { lines[lines.length - 1].comma = true; i++; continue; }
      if (c === '{' || c === '[') { emit('o', c); stack.push(lines.length - 1); i++; continue; }
      if (c === '}' || c === ']') {
        const at = stack.pop();
        const open = lines[at];
        if (open.n === 0) { open.t = 'v'; open.v += c; } else {
          open.end = lines.length;
          lines.push({ t: 'c', v: c, k: null, d: stack.length, p: open.p, i: open.i, open: at, comma: false, n: 0, end: -1, f: false });
        }
        i++; continue;
      }
      let j = i + 1;
      if (c === '"') {
        for (;; j++) {
          j = text.indexOf('"', j);
          let b = j - 1;
          while (text[b] === '\\') b--;
          if ((j - b) % 2 === 1) break;
        }
        const raw = text.slice(i, ++j);
        if (stack.length && lines[stack[stack.length - 1]].v === '{' && key === null) key = raw;
        else emit('v', raw);
      } else {
        while (j < text.length && !/[\s,\]}]/.test(text[j])) j++;
        emit('v', text.slice(i, j));
      }
      i = j;
    }
    return lines;
  }

  // Show \u0440 as a letter; keep control and invisible characters escaped.
  const readable = (raw) => !raw.includes('\\') ? raw : raw.replace(/\\(u[0-9a-fA-F]{4}|.)/g, (m, e) => {
    if (e === '/') return '/';
    if (e.length < 5) return m;
    const ch = String.fromCharCode(parseInt(e.slice(1), 16));
    return ch < '\u00a0' || /[\p{Cc}\p{Cf}\p{Z}]/u.test(ch) ? m : ch;
  });

  // Returns the format object, or null when the file is too large.
  JV.json = (text) => {
    const lines = toLines(text);
    if (!lines) return null;

    function parts(l, folded) {
      const out = l.k === null ? [] : [['k', readable(l.k)], ['', ': ']];
      if (folded) {
        const end = lines[l.end];
        out.push(['fold', l.v + '...' + end.v], ['', end.comma ? ',' : ''], ['cnt', '  ' + l.n]);
        return out;
      }
      const c = l.v[0];
      if (l.t !== 'v' || c === '{' || c === '[') out.push(['', l.v]);
      else if (c === '"') out.push(['s', readable(l.v), /^"https?:/.test(l.v) ? JV.link(JSON.parse(l.v)) : undefined]);
      else out.push([/[tfn]/.test(c) ? 'w' : 'n', l.v]);
      if (l.comma) out.push(['', ',']);
      return out;
    }

    // JSON Lines holds several documents, so there the path starts with the number of the document.
    const many = lines.some((l) => l.p < 0 && l.i > 0);

    function path(i) {
      const parts = [];
      let l = lines[i];
      for (; l.p >= 0; l = lines[l.p]) {
        const own = l.t === 'c' ? lines[l.open] : l;
        if (own.k === null) parts.push('[' + l.i + ']');
        else {
          const k = JSON.parse(own.k);
          parts.push(/^[\p{L}_$][\p{L}\p{N}_$]*$/u.test(k) ? '.' + k : '[' + JSON.stringify(k) + ']');
        }
      }
      return '$' + (many ? '[' + l.i + ']' : '') + parts.reverse().join('');
    }

    function pretty(a, b) {
      const base = lines[a].d;
      const out = [];
      for (let i = a; i <= b; i++) {
        const l = lines[i];
        out.push('  '.repeat(l.d - base) + (l.k !== null && i !== a ? l.k + ': ' : '') + l.v + (l.comma && i !== b ? ',' : ''));
      }
      return out.join('\n');
    }

    function value(i) {
      if (lines[i].t === 'c') i = lines[i].open;
      const l = lines[i];
      if (l.t === 'o') return pretty(i, l.end);
      return l.v[0] === '"' ? JSON.parse(l.v) : l.v;
    }

    return { lines, parts, path, value, all: () => pretty(0, lines.length - 1) };
  };

  Object.assign(JV, { validate, toLines, readable });
})();
