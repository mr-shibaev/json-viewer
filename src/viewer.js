// Draws the lines and handles folding, search, copying and keys.
globalThis.JV = globalThis.JV || {};

JV.MAX_CHARS = 5000; // longest value drawn in one row (copying is always full)

// Cuts text into [piece, isMatch] pairs. Without matchCase the query is in lower case.
JV.splitMatches = (text, query, matchCase) => {
  const hay = matchCase ? text : text.toLowerCase();
  // An empty query would match forever. Lowercasing can change length for a few letters; then nothing is marked.
  if (!query || hay.length !== text.length) return [[text, false]];
  const out = [];
  let from = 0;
  for (let at; (at = hay.indexOf(query, from)) >= 0; from = at + query.length) {
    out.push([text.slice(from, at), false], [text.slice(at, at + query.length), true]);
  }
  out.push([text.slice(from), false]);
  return out;
};

// doc: a format object, described in json.js.
JV.render = (doc, settings) => {
  const { kind, depth, parent, pair } = doc;
  const size = kind.length;
  const folded = new Uint8Array(size); // 1 at the open line of a folded block
  let ROW;
  const el = (tag, cls, txt) => {
    const e = document.createElementNS('http://www.w3.org/1999/xhtml', tag); // XML pages need the namespace
    if (cls) e.className = cls;
    if (txt != null) e.textContent = txt;
    return e;
  };
  // key: a text from i18n.js, its hint is key + 'Hint'. icon: shown instead of the text.
  const buttons = [];
  const button = (key, fn, icon) => {
    const b = el('button');
    buttons.push({ b, key, icon });
    b.addEventListener('click', fn);
    return b;
  };

  // Ask Dark Reader to leave this page alone.
  const lock = el('meta');
  lock.name = 'darkreader-lock';
  (document.head || document.documentElement).append(lock);
  JV.addStyles();
  applySettings(settings);
  document.documentElement.classList.add('jv');

  let visible = [];
  let cur = doc.errorLine || 0;
  let query = '';
  let hits = [];
  let matchCase = false;
  let hit = -1;
  let shownPath = -1;
  let allSelected = false; // Cmd+A was pressed: the whole document, not only the rows on screen
  let paint = 0; // grows when every row has to be drawn again
  let widest = 0;
  const drawn = new Map(); // line number -> { row, f, paint }

  const root = el('div'); root.id = 'jv';
  const top = el('div', 'bar top');
  const view = el('div', 'view'); view.tabIndex = 0;
  const rows = el('div', 'rows');
  const bottom = el('div', 'bar bottom');
  const path = el('span', 'path');
  const search = el('input'); search.type = 'text'; search.spellcheck = false;
  const count = el('span', 'dim');

  const caseButton = button('matchCase', toggleCase, 'Aa');
  caseButton.setAttribute('aria-pressed', 'false');

  top.append(
    button('expandAll', () => foldAll(false)),
    button('collapseAll', () => foldAll(true)),
    el('span', 'gap'), count, search, caseButton,
    button('previous', () => go(-1), '↑'),
    button('next', () => go(1), '↓'),
    button('copyAll', (e) => copy(doc.all(), e.target)),
    button('raw', showRaw),
  );
  // A link for donations at the far right: the small cup of Buy Me a Coffee.
  // Only where static/donate/on.js is packed, which also holds the cup, and the settings can take it away.
  const coffee = el('a', 'donate');
  if (JV.donate) {
    coffee.href = 'https://buymeacoffee.com/shibaev';
    coffee.target = '_blank';
    coffee.rel = 'noopener';
    const cup = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    cup.setAttribute('viewBox', '0 0 16.58 24');
    for (const [part, d] of Object.entries(JV.donate)) {
      const shape = document.createElementNS(cup.namespaceURI, 'path');
      shape.setAttribute('class', part);
      shape.setAttribute('d', d);
      cup.append(shape);
    }
    coffee.append(cup);
    top.append(coffee);
  }
  // Shown over the original page to come back from it.
  const back = button('formatted', showFormatted);
  back.id = 'jv-back';
  bottom.append(
    path,
    button('copyPath', (e) => copy(doc.path(cur), e.target)),
    button('copyValue', (e) => copy(doc.value(cur), e.target)),
  );
  view.append(rows);
  // What is wrong with a text that could not be read. A click goes to the place.
  const problem = el('div', 'bar err');
  problem.setAttribute('role', 'alert');
  problem.addEventListener('click', () => { if (getSelection().isCollapsed) { cur = doc.errorLine; reveal(cur); } });
  root.append(top, ...(doc.error ? [problem] : []), view, bottom);
  document.body.append(root);

  // Chrome cuts elements taller than about 33.5 million pixels,
  // so rows get tighter in huge files with a large font.
  function applySettings(next) {
    JV.settings.apply(next, document.documentElement);
    ROW = Math.min(JV.settings.rowHeight(next), Math.floor(33e6 / size));
    document.documentElement.style.setProperty('--jv-row', ROW + 'px');
  }

  function label() {
    for (const { b, key, icon } of buttons) {
      b.textContent = icon || JV.t(key);
      b.title = JV.t(key + 'Hint');
      if (icon) b.setAttribute('aria-label', b.title);
    }
    coffee.hidden = !settings.donate;
    coffee.title = JV.t('donate');
    coffee.setAttribute('aria-label', coffee.title);
    search.placeholder = JV.t('search');
    search.setAttribute('aria-label', JV.t('search'));
    if (doc.error) problem.textContent = JV.t('invalid', ...doc.error);
    showCount();
  }

  function showCount() {
    count.textContent = hits.length ? JV.t('matches', hit + 1, hits.length) : query ? JV.t('noMatches') : '';
  }

  const digits = String(size).length;

  function showRaw() {
    doc.raw?.();
    lastTop = view.scrollTop;
    root.remove();
    document.documentElement.classList.remove('jv');
    document.documentElement.style.colorScheme = '';
    document.body.append(back);
  }

  function showFormatted() {
    back.remove();
    document.documentElement.classList.add('jv');
    applySettings(settings);
    document.body.append(root);
    view.scrollTop = lastTop;
    draw();
    view.focus();
  }

  function refresh() {
    visible = [];
    for (let i = 0; i < size; i++) {
      visible.push(i);
      if (folded[i]) i = pair[i];
    }
    rows.style.height = visible.length * ROW + 'px';
    draw();
  }

  // Position of a line among the visible ones (binary search).
  function posOf(i) {
    let lo = 0, hi = visible.length - 1;
    while (lo < hi) {
      const mid = (lo + hi + 1) >> 1;
      if (visible[mid] <= i) lo = mid; else hi = mid - 1;
    }
    return lo;
  }

  // Punctuation and fold marks are drawn but not searched.
  const searchable = (cls) => cls !== '' && cls !== 'fold' && cls !== 'cnt' && cls !== 'br';

  function drawPart([cls, full, link]) {
    const txt = full.length > JV.MAX_CHARS ? full.slice(0, JV.MAX_CHARS) + '…' : full;
    const span = el('span', cls);
    let target = span;
    if (link) {
      target = el('a');
      target.href = link;
      target.target = '_blank';
      target.rel = 'noopener noreferrer';
      span.append(target);
    }
    for (const [piece, match] of JV.splitMatches(txt, searchable(cls) ? query : '', matchCase)) {
      target.append(match ? el('mark', '', piece) : piece);
    }
    return span;
  }

  function drawRow(i) {
    const open = kind[i] === JV.OPEN;
    const row = el('div', 'row');
    row.dataset.i = i;
    const gut = el('span', 'gut');
    gut.append(el('span', '', String(i + 1).padStart(digits)));
    gut.append(el('span', 'arr' + (open ? ' on' : ''), open ? (folded[i] ? '▶' : '▼') : ''));
    const code = el('span', 'code', '  '.repeat(depth[i]));
    code.append(...doc.parts(i, folded[i]).map(drawPart));
    row.append(gut, code);
    return row;
  }

  const rowOf = (node) => {
    const row = node && (node.nodeType === 1 ? node : node.parentElement)?.closest('.row');
    return row && row.parentNode === rows ? row : null;
  };

  // Only the rows near the screen exist. Rows that are still needed are kept as they are,
  // because replacing a row would drop the text selection in it.
  function draw() {
    const first = Math.max(0, Math.floor(view.scrollTop / ROW) - 10);
    const last = Math.min(visible.length, first + Math.ceil(view.clientHeight / ROW) + 20);
    const wanted = new Map(); // line number -> position on screen
    for (let p = first; p < last; p++) wanted.set(visible[p], p);
    // The rows where a selection starts and ends stay even when scrolled away.
    const selection = getSelection();
    for (const node of [selection.anchorNode, selection.focusNode]) {
      const row = rowOf(node);
      if (!row) continue;
      const i = +row.dataset.i;
      const p = posOf(i);
      if (visible[p] === i) wanted.set(i, p);
    }

    for (const [i, rec] of drawn) {
      if (wanted.has(i) && rec.f === folded[i] && rec.paint === paint) continue;
      rec.row.remove();
      drawn.delete(i);
    }
    const fresh = [];
    let next = rows.firstChild;
    for (const i of [...wanted.keys()].sort((a, b) => a - b)) {
      let rec = drawn.get(i);
      if (!rec) {
        rec = { row: drawRow(i), f: folded[i], paint };
        drawn.set(i, rec);
        fresh.push(rec.row);
      }
      if (rec.row === next) next = next.nextSibling; else rows.insertBefore(rec.row, next);
      rec.row.style.top = wanted.get(i) * ROW + 'px';
      rec.row.classList.toggle('cur', i === cur);
      rec.row.classList.toggle('hit', hit >= 0 && hits[hit] === i);
    }
    // Keep the widest width seen, so sideways scroll does not jump.
    let width = 0;
    for (const row of fresh) width = Math.max(width, row.offsetWidth);
    if (width > widest) {
      widest = width;
      rows.style.width = width + 'px';
    }
    if (allSelected) selection.selectAllChildren(rows);
    if (shownPath !== cur) {
      shownPath = cur;
      path.textContent = path.title = doc.path(cur);
    }
  }

  function reveal(i) {
    const y = posOf(i) * ROW;
    if (y < view.scrollTop + ROW || y > view.scrollTop + view.clientHeight - 3 * ROW) view.scrollTop = Math.max(0, y - view.clientHeight / 3);
    draw();
  }

  function toggle(i, deep) {
    if (kind[i] !== JV.OPEN) return;
    folded[i] ^= 1;
    if (deep) for (let j = i + 1; j < pair[i]; j++) if (kind[j] === JV.OPEN) folded[j] = folded[i];
    cur = i;
    refresh();
  }

  function foldAll(on) {
    for (let i = 0; i < size; i++) if (kind[i] === JV.OPEN) folded[i] = on && depth[i] > 0;
    if (on) cur = visibleOwner(cur);
    refresh();
    reveal(cur);
  }

  // Nearest line that is not hidden inside a folded block.
  function visibleOwner(i) {
    let res = kind[i] === JV.CLOSE && folded[pair[i]] ? pair[i] : i;
    for (let p = parent[i]; p >= 0; p = parent[p]) if (folded[p]) res = p;
    return res;
  }

  // Plain http pages have no clipboard API, only the older execCommand, and XML pages
  // lack even that. They borrow it from an empty HTML frame. The frame must exist
  // before the click, or Chrome does not let it copy.
  let frame = null;
  if (!navigator.clipboard && !(document instanceof HTMLDocument)) {
    frame = el('iframe');
    frame.tabIndex = -1;
    frame.style.cssText = 'position:fixed;width:1px;height:1px;border:0;opacity:0';
    root.append(frame);
  }

  function copyOld(txt) {
    const page = frame ? frame.contentDocument : document;
    const t = page.createElement('textarea');
    t.value = txt;
    (frame ? page.body : root).append(t);
    try {
      t.focus();
      t.select();
      return page.execCommand('copy');
    } catch { return false; } finally {
      t.remove();
      view.focus();
    }
  }

  async function copy(txt, btn) {
    let ok = true;
    try { await navigator.clipboard.writeText(txt); } catch { ok = copyOld(txt); }
    btn.textContent = JV.t(ok ? 'copied' : 'copyFailed');
    setTimeout(label, 1200);
  }

  function toggleCase() {
    matchCase = !matchCase;
    caseButton.setAttribute('aria-pressed', matchCase);
    find();
  }

  function find() {
    const fold = (s) => (matchCase ? s : s.toLowerCase());
    query = fold(search.value);
    hits = [];
    hit = -1;
    paint++;
    if (query) {
      for (let i = 0; i < size; i++) {
        if (kind[i] !== JV.CLOSE && doc.parts(i, false).some(([cls, txt]) => searchable(cls) && fold(txt).includes(query))) hits.push(i);
      }
    }
    if (hits.length) go(1); else { showCount(); draw(); }
  }

  function go(step) {
    if (!hits.length) return;
    if (hit < 0) { hit = hits.findIndex((i) => i >= cur); if (hit < 0) hit = 0; }
    else hit = (hit + step + hits.length) % hits.length;
    cur = hits[hit];
    let opened = false;
    for (let p = parent[cur]; p >= 0; p = parent[p]) if (folded[p]) { folded[p] = 0; opened = true; }
    if (opened) refresh();
    showCount();
    reveal(cur);
  }

  let timer;
  search.addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(() => { timer = 0; find(); }, 150); });
  search.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      if (timer) { clearTimeout(timer); timer = 0; find(); } else go(e.shiftKey ? -1 : 1);
    } else if (e.key === 'Escape') { clearTimeout(timer); timer = 0; search.value = ''; find(); view.focus(); }
  });

  search.addEventListener('focus', () => { allSelected = false; });

  // Rows are drawn on demand, so the browser's own search would miss most of them.
  function onShortcut(e) {
    if (!root.isConnected || !(e.metaKey || e.ctrlKey) || e.altKey) return;
    if (e.code === 'KeyF' && !e.shiftKey) { e.preventDefault(); search.focus(); search.select(); }
    else if (e.code === 'KeyG') { e.preventDefault(); go(e.shiftKey ? -1 : 1); }
  }
  document.addEventListener('keydown', onShortcut, true);

  // The text of a line, without the limit on long values. A collapsed block is given in full,
  // with the lines inside it: folding hides lines, it does not change the document.
  const textOf = (i) => {
    const out = [];
    for (let j = i; j <= (folded[i] ? pair[i] : i); j++) out.push('  '.repeat(depth[j]) + doc.parts(j, false).map((p) => p[1]).join(''));
    return out.join('\n');
  };
  // Number of characters in a collapsed row before the mark that stands for the hidden lines.
  // Up to there the row and the block in full are the same text.
  const head = (i) => {
    let n = 2 * depth[i];
    for (const [cls, txt] of doc.parts(i, true)) { if (cls === 'fold') break; n += txt.length; }
    return n;
  };

  // What Cmd+C should copy, or null to leave it to the browser.
  // The browser only knows the rows that exist, so a long selection is put together from the lines.
  function selectedText() {
    const selection = getSelection();
    const range = selection.rangeCount ? selection.getRangeAt(0) : null;
    // After Cmd+A the selection covers the rows as a whole, even if a click on a button has ended that mode.
    if (allSelected || (range && range.startContainer === rows && range.endContainer === rows && !range.collapsed)) {
      return visible.map(textOf).join('\n');
    }
    if (!range || selection.isCollapsed) return null;
    const a = rowOf(range.startContainer);
    const b = rowOf(range.endContainer);
    if (!a || !b || a === b) return null;
    // Number of characters of the row's text before the point.
    const before = (row, node, offset) => {
      const code = row.lastChild;
      if (node === row) return offset >= row.childNodes.length ? code.textContent.length : 0;
      if (!code.contains(node)) return 0;
      const r = document.createRange();
      r.setStart(code, 0);
      r.setEnd(node, offset);
      return r.toString().length;
    };
    // A collapsed row at an end of the selection is copied in full when its mark is selected.
    const [ia, ib] = [+a.dataset.i, +b.dataset.i];
    const start = before(a, range.startContainer, range.startOffset);
    const end = before(b, range.endContainer, range.endOffset);
    const out = [(folded[ia] && start <= head(ia) ? textOf(ia) : a.lastChild.textContent).slice(start)];
    for (let p = posOf(ia) + 1; p < posOf(ib); p++) out.push(textOf(visible[p]));
    out.push(folded[ib] && end > head(ib) ? textOf(ib) : b.lastChild.textContent.slice(0, end));
    return out.join('\n');
  }

  document.addEventListener('copy', (e) => {
    if (!root.isConnected || document.activeElement === search) return;
    const text = selectedText();
    if (text === null) return;
    e.clipboardData.setData('text/plain', text);
    e.preventDefault();
  });
  root.addEventListener('mousedown', () => { allSelected = false; });

  view.addEventListener('keydown', (e) => {
    if ((e.metaKey || e.ctrlKey) && !e.shiftKey && !e.altKey && e.code === 'KeyA') {
      e.preventDefault();
      allSelected = true;
      getSelection().selectAllChildren(rows);
      return;
    }
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.key === 'Escape') { allSelected = false; getSelection().removeAllRanges(); return; }
    const pos = posOf(cur);
    if (e.key === 'ArrowDown') cur = visible[Math.min(pos + 1, visible.length - 1)];
    else if (e.key === 'ArrowUp') cur = visible[Math.max(pos - 1, 0)];
    else if (e.key === 'ArrowLeft') { if (kind[cur] === JV.OPEN && !folded[cur]) toggle(cur); else if (kind[cur] === JV.CLOSE) cur = pair[cur]; else if (parent[cur] >= 0) cur = parent[cur]; }
    else if (e.key === 'ArrowRight') { if (folded[cur]) toggle(cur); }
    else return;
    e.preventDefault();
    reveal(cur);
  });

  rows.addEventListener('click', (e) => {
    const row = e.target.closest('.row');
    if (!row || e.target.closest('a')) return;
    const i = +row.dataset.i;
    if (e.target.closest('.arr.on, .fold')) { toggle(i, e.altKey); return; }
    if (!getSelection().isCollapsed) return; // the user is selecting text
    cur = i;
    draw();
  });

  let queued = false;
  let lastTop = 0;
  view.addEventListener('scroll', () => {
    if (queued || view.scrollTop === lastTop) return;
    queued = true;
    requestAnimationFrame(() => { queued = false; lastTop = view.scrollTop; draw(); });
  });
  addEventListener('resize', draw);

  // Repaint in place when the settings change.
  JV.settings.watch((next) => {
    settings = next;
    if (!root.isConnected) { // the original page is shown
      JV.language = next.language;
      label();
      return;
    }
    const top = view.scrollTop / ROW;
    applySettings(next);
    label();
    paint++;
    widest = 0;
    rows.style.width = '';
    rows.style.height = visible.length * ROW + 'px';
    view.scrollTop = top * ROW;
    draw();
  });

  label();
  refresh();
  if (doc.error) reveal(cur);
  view.focus();
};
