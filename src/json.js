// JSON format: source text to display lines. No DOM here, so it can be tested in Node.
//
// A format is an object the viewer works with. A line is its number, and what the viewer
// needs to know about the lines is kept in arrays of numbers: an object for every line
// takes several times more memory.
//   kind[i]        JV.VALUE, JV.OPEN for an open bracket or JV.CLOSE for a close one
//   depth[i]       how deep the line is nested
//   parent[i]      line of the open bracket around it, -1 at the top
//   pair[i]        the close line of an open one, and the open line of a close one
//   parts(i, f)    what to draw: [class, text, link] triples; f: the block is folded
//   path(i)        path to line i
//   value(i)       text for "Copy value"
//   all()          text for "Copy all"
//   raw()          optional: gets the original page ready to be shown
//   error          optional: [name of the format, why the text could not be read], shown above the lines
//   errorLine      with error: the line to start at
globalThis.JV = globalThis.JV || {};

JV.VALUE = 0;
JV.OPEN = 1;
JV.CLOSE = 2;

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

  // Splits valid JSON into display lines. Besides the arrays of a format:
  //   index            number of the line among the children of its parent
  //   comma            a comma follows
  //   from, to         where the value is in the text. Equal for an empty {} or []: the text may have spaces inside
  //   keyFrom, keyTo   where the key is; keyTo is 0 when there is none
  function toLines(text) {
    // A line takes at least one character, and one line over the limit is enough to give up.
    const room = Math.min(text.length, JV.MAX_LINES + 1);
    const cols = {
      kind: new Uint8Array(room), comma: new Uint8Array(room),
      depth: new Int32Array(room), parent: new Int32Array(room), index: new Int32Array(room), pair: new Int32Array(room),
      from: new Int32Array(room), to: new Int32Array(room), keyFrom: new Int32Array(room), keyTo: new Int32Array(room),
    };
    const { kind, comma, depth, parent, index, pair, from, to, keyFrom, keyTo } = cols;
    const stack = []; // open lines around the current place
    const counts = [0]; // children seen so far: of the top level, then of every line in the stack
    let size = 0;
    let keyAt = 0;
    let keyEnd = 0; // a key that waits for its value
    const emit = (k, a, b) => {
      kind[size] = k;
      from[size] = a;
      to[size] = b;
      keyFrom[size] = keyAt;
      keyTo[size] = keyEnd;
      keyEnd = 0;
      depth[size] = stack.length;
      parent[size] = stack.length ? stack[stack.length - 1] : -1;
      index[size] = counts[counts.length - 1]++;
      return size++;
    };
    for (let i = 0; i < text.length;) {
      if (size > JV.MAX_LINES) return null;
      const c = text[i];
      if (c === ' ' || c === '\n' || c === '\r' || c === '\t' || c === ':') { i++; continue; }
      if (c === ',') { comma[size - 1] = 1; i++; continue; }
      if (c === '{' || c === '[') { stack.push(emit(JV.OPEN, i, i + 1)); counts.push(0); i++; continue; }
      if (c === '}' || c === ']') {
        const at = stack.pop();
        if (counts.pop() === 0) { kind[at] = JV.VALUE; to[at] = from[at]; } else {
          pair[at] = size;
          kind[size] = JV.CLOSE;
          from[size] = i;
          to[size] = i + 1;
          depth[size] = stack.length;
          parent[size] = parent[at];
          index[size] = index[at];
          pair[size++] = at;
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
        j++;
        if (stack.length && text[from[stack[stack.length - 1]]] === '{' && !keyEnd) { keyAt = i; keyEnd = j; }
        else emit(JV.VALUE, i, j);
      } else {
        // A number or a word ends at a comma, a bracket or white space, which all sort up to a space.
        for (let e; j < text.length && (e = text[j]) !== ',' && e !== ']' && e !== '}' && e > ' '; j++);
        emit(JV.VALUE, i, j);
      }
      i = j;
    }
    for (const name in cols) cols[name] = cols[name].slice(0, size);
    return cols;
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
    const cols = toLines(text);
    if (!cols) return null;
    const { kind, comma, depth, parent, index, pair, from, to, keyFrom, keyTo } = cols;

    const val = (i) => (to[i] > from[i] ? text.slice(from[i], to[i]) : text[from[i]] === '{' ? '{}' : '[]');
    const key = (i) => (keyTo[i] ? text.slice(keyFrom[i], keyTo[i]) : null);
    // Long escaped text is slow to read, and a search asks for it on every change of the query.
    const decoded = new Map();

    function parts(i, folded) {
      const k = key(i);
      const out = k === null ? [] : [['k', readable(k)], ['', ': ']];
      const v = val(i);
      if (folded) {
        const end = pair[i];
        // The line before the close one is the last child, or the close line of the last child.
        out.push(['fold', v + '...' + val(end)], ['', comma[end] ? ',' : ''], ['cnt', '  ' + (index[end - 1] + 1)]);
        return out;
      }
      const c = v[0];
      if (kind[i] !== JV.VALUE || c === '{' || c === '[') out.push(['', v]);
      else if (c === '"') {
        let shown = v;
        if (v.includes('\\') && (shown = decoded.get(i)) === undefined) decoded.set(i, shown = readable(v));
        out.push(['s', shown, /^"https?:/.test(v) ? JV.link(JSON.parse(v)) : undefined]);
      } else out.push([/[tfn]/.test(c) ? 'w' : 'n', v]);
      if (comma[i]) out.push(['', ',']);
      return out;
    }

    // JSON Lines holds several documents, so there the path starts with the number of the document.
    // The last line is always at the top level.
    const many = index[index.length - 1] > 0;

    function path(i) {
      const steps = [];
      for (; parent[i] >= 0; i = parent[i]) {
        const k = key(kind[i] === JV.CLOSE ? pair[i] : i);
        if (k === null) steps.push('[' + index[i] + ']');
        else {
          const name = JSON.parse(k);
          steps.push(/^[\p{L}_$][\p{L}\p{N}_$]*$/u.test(name) ? '.' + name : '[' + JSON.stringify(name) + ']');
        }
      }
      return '$' + (many ? '[' + index[i] + ']' : '') + steps.reverse().join('');
    }

    function pretty(a, b) {
      const out = [];
      for (let i = a; i <= b; i++) {
        const k = key(i);
        out.push('  '.repeat(depth[i] - depth[a]) + (k !== null && i !== a ? k + ': ' : '') + val(i) + (comma[i] && i !== b ? ',' : ''));
      }
      return out.join('\n');
    }

    function value(i) {
      if (kind[i] === JV.CLOSE) i = pair[i];
      if (kind[i] === JV.OPEN) return pretty(i, pair[i]);
      const v = val(i);
      return v[0] === '"' ? JSON.parse(v) : v;
    }

    return { kind, depth, parent, pair, parts, path, value, all: () => pretty(0, kind.length - 1) };
  };

  Object.assign(JV, { validate, readable });
})();
