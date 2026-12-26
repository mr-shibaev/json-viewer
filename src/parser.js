// Turns JSON source text into display lines. No DOM here, so it can be tested in Node.
globalThis.JV = globalThis.JV || {};

// Larger files are left to the browser.
JV.MAX_LINES = 1500000;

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

  Object.assign(JV, { validate, toLines, readable });
})();
