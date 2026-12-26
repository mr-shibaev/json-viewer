// Draws the lines and handles folding, search, copying and keys.
globalThis.JV = globalThis.JV || {};

JV.MAX_CHARS = 5000; // longest value drawn in one row (copying is always full)

JV.render = (lines, settings) => {
  const { readable } = JV;
  let ROW;
  const el = (tag, cls, txt) => {
    const e = document.createElement(tag);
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
  let cur = 0;
  let query = '';
  let hits = [];
  let hit = -1;

  const root = el('div'); root.id = 'jv';
  const top = el('div', 'bar top');
  const view = el('div', 'view'); view.tabIndex = 0;
  const spacer = el('div');
  const rows = el('div', 'rows');
  const bottom = el('div', 'bar bottom');
  const path = el('span', 'path');
  const search = el('input'); search.type = 'text'; search.spellcheck = false;
  const count = el('span', 'dim');

  top.append(
    button('expandAll', () => foldAll(false)),
    button('collapseAll', () => foldAll(true)),
    el('span', 'gap'), count, search,
    button('previous', () => go(-1), '↑'),
    button('next', () => go(1), '↓'),
    button('copyAll', (e) => copy(pretty(0, lines.length - 1), e.target)),
    button('raw', showRaw),
  );
  bottom.append(
    path,
    button('copyPath', (e) => copy(pathOf(cur), e.target)),
    button('copyValue', (e) => copy(valueOf(cur), e.target)),
  );
  view.append(spacer, rows);
  root.append(top, view, bottom);
  document.body.append(root);

  // Chrome cuts elements taller than about 33.5 million pixels,
  // so rows get tighter in huge files with a large font.
  function applySettings(next) {
    JV.settings.apply(next, document.documentElement);
    ROW = Math.min(JV.settings.rowHeight(next), Math.floor(33e6 / lines.length));
    document.documentElement.style.setProperty('--jv-row', ROW + 'px');
  }

  function label() {
    for (const { b, key, icon } of buttons) {
      b.textContent = icon || JV.t(key);
      b.title = JV.t(key + 'Hint');
      if (icon) b.setAttribute('aria-label', b.title);
    }
    search.placeholder = JV.t('search');
    search.setAttribute('aria-label', JV.t('search'));
    showCount();
  }

  function showCount() {
    count.textContent = hits.length ? JV.t('matches', hit + 1, hits.length) : query ? JV.t('noMatches') : '';
  }

  const digits = String(lines.length).length;

  function showRaw() {
    root.remove();
    document.documentElement.classList.remove('jv');
    document.documentElement.removeAttribute('style');
    document.removeEventListener('keydown', onFind, true);
  }

  function refresh() {
    visible = [];
    for (let i = 0; i < lines.length; i++) {
      visible.push(i);
      if (lines[i].f) i = lines[i].end;
    }
    spacer.style.height = visible.length * ROW + 'px';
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

  function put(parent, cls, raw) {
    let txt = readable(raw);
    if (txt.length > JV.MAX_CHARS) txt = txt.slice(0, JV.MAX_CHARS) + '…';
    const span = el('span', cls);
    if (query) {
      const low = txt.toLowerCase();
      let from = 0;
      // Lowercasing can change length for a few letters; then skip marking.
      for (let at; low.length === txt.length && (at = low.indexOf(query, from)) >= 0; from = at + query.length) {
        span.append(txt.slice(from, at), el('mark', '', txt.slice(at, at + query.length)));
      }
      span.append(txt.slice(from));
    } else span.textContent = txt;
    parent.append(span);
    return span;
  }

  function drawRow(i) {
    const l = lines[i];
    const row = el('div', 'row' + (i === cur ? ' cur' : '') + (hit >= 0 && hits[hit] === i ? ' hit' : ''));
    row.dataset.i = i;
    const gut = el('span', 'gut');
    gut.append(el('span', '', String(i + 1).padStart(digits)));
    gut.append(el('span', 'arr' + (l.t === 'o' ? ' on' : ''), l.t === 'o' ? (l.f ? '▶' : '▼') : ''));
    const code = el('span', 'code', '  '.repeat(l.d));
    if (l.k !== null) { put(code, 'k', l.k); code.append(': '); }
    if (l.t === 'o' && l.f) {
      code.append(el('span', 'fold', l.v + '...' + lines[l.end].v));
      if (lines[l.end].comma) code.append(',');
      code.append(el('span', 'cnt', '  ' + l.n));
    } else {
      const c = l.v[0];
      if (l.t !== 'v' || c === '{' || c === '[') code.append(l.v);
      else {
        const span = put(code, c === '"' ? 's' : /[tfn]/.test(c) ? 'w' : 'n', l.v);
        if (/^"https?:/.test(l.v) && l.v.length < 2000) {
          const url = JSON.parse(l.v);
          if (!/\s/.test(url)) {
            const a = el('a'); a.href = url; a.target = '_blank'; a.rel = 'noopener noreferrer';
            a.append(...span.childNodes);
            span.append(a);
          }
        }
      }
      if (l.comma) code.append(',');
    }
    row.append(gut, code);
    return row;
  }

  function draw() {
    const first = Math.max(0, Math.floor(view.scrollTop / ROW) - 10);
    const last = Math.min(visible.length, first + Math.ceil(view.clientHeight / ROW) + 20);
    const out = [];
    for (let p = first; p < last; p++) out.push(drawRow(visible[p]));
    rows.style.top = first * ROW + 'px';
    rows.replaceChildren(...out);
    // Keep the widest width seen, so sideways scroll does not jump.
    const w = rows.scrollWidth;
    if (w > (parseFloat(rows.style.minWidth) || 0) && w > view.clientWidth) rows.style.minWidth = w + 'px';
    path.textContent = pathOf(cur);
    path.title = path.textContent;
  }

  function reveal(i) {
    const y = posOf(i) * ROW;
    if (y < view.scrollTop + ROW || y > view.scrollTop + view.clientHeight - 3 * ROW) view.scrollTop = Math.max(0, y - view.clientHeight / 3);
    draw();
  }

  function toggle(i, deep) {
    const l = lines[i];
    if (l.t !== 'o') return;
    l.f = !l.f;
    if (deep) for (let j = i + 1; j < l.end; j++) if (lines[j].t === 'o') lines[j].f = l.f;
    cur = i;
    refresh();
  }

  function foldAll(on) {
    for (const l of lines) if (l.t === 'o') l.f = on && l.d > 0;
    if (on) cur = visibleOwner(cur);
    refresh();
    reveal(cur);
  }

  // Nearest line that is not hidden inside a folded block.
  function visibleOwner(i) {
    let res = lines[i].t === 'c' && lines[lines[i].open].f ? lines[i].open : i;
    for (let p = lines[i].p; p >= 0; p = lines[p].p) if (lines[p].f) res = p;
    return res;
  }

  function pathOf(i) {
    const parts = [];
    for (let l = lines[i]; l.p >= 0; l = lines[l.p]) {
      const own = l.t === 'c' ? lines[l.open] : l;
      if (own.k === null) parts.push('[' + l.i + ']');
      else {
        const k = JSON.parse(own.k);
        parts.push(/^[\p{L}_$][\p{L}\p{N}_$]*$/u.test(k) ? '.' + k : '[' + JSON.stringify(k) + ']');
      }
    }
    return '$' + parts.reverse().join('');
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

  function valueOf(i) {
    if (lines[i].t === 'c') i = lines[i].open;
    const l = lines[i];
    if (l.t === 'o') return pretty(i, l.end);
    return l.v[0] === '"' ? JSON.parse(l.v) : l.v;
  }

  async function copy(txt, btn) {
    let ok = true;
    try { await navigator.clipboard.writeText(txt); } catch {
      // Plain http pages have no clipboard API.
      const t = el('textarea'); t.value = txt; root.append(t); t.select();
      ok = document.execCommand('copy');
      t.remove();
    }
    btn.textContent = JV.t(ok ? 'copied' : 'copyFailed');
    setTimeout(label, 1200);
  }

  function find() {
    query = search.value.toLowerCase();
    hits = [];
    hit = -1;
    if (query) {
      lines.forEach((l, i) => {
        if ((l.k !== null && readable(l.k).toLowerCase().includes(query)) || (l.t === 'v' && readable(l.v).toLowerCase().includes(query))) hits.push(i);
      });
    }
    if (hits.length) go(1); else { showCount(); draw(); }
  }

  function go(step) {
    if (!hits.length) return;
    if (hit < 0) { hit = hits.findIndex((i) => i >= cur); if (hit < 0) hit = 0; }
    else hit = (hit + step + hits.length) % hits.length;
    cur = hits[hit];
    let opened = false;
    for (let p = lines[cur].p; p >= 0; p = lines[p].p) if (lines[p].f) { lines[p].f = false; opened = true; }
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

  // Rows are drawn on demand, so the browser's own search would miss most of them.
  function onFind(e) {
    if ((e.metaKey || e.ctrlKey) && !e.shiftKey && !e.altKey && e.code === 'KeyF') { e.preventDefault(); search.focus(); search.select(); }
  }
  document.addEventListener('keydown', onFind, true);

  view.addEventListener('keydown', (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    const l = lines[cur];
    const pos = posOf(cur);
    if (e.key === 'ArrowDown') cur = visible[Math.min(pos + 1, visible.length - 1)];
    else if (e.key === 'ArrowUp') cur = visible[Math.max(pos - 1, 0)];
    else if (e.key === 'ArrowLeft') { if (l.t === 'o' && !l.f) toggle(cur); else if (l.t === 'c') cur = l.open; else if (l.p >= 0) cur = l.p; }
    else if (e.key === 'ArrowRight') { if (l.f) toggle(cur); }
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

  // Repaint in place when the theme or font size changes.
  JV.settings.watch((next) => {
    if (!root.isConnected) return;
    const top = view.scrollTop / ROW;
    applySettings(next);
    label();
    rows.style.minWidth = '';
    spacer.style.height = visible.length * ROW + 'px';
    view.scrollTop = top * ROW;
    draw();
  });

  label();
  refresh();
  view.focus();
};
