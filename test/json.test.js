const test = require('node:test');
const assert = require('node:assert');
require('../src/i18n.js');
require('../src/themes.js');
require('../src/settings.js');
require('../src/json.js');
const { JV } = globalThis;

// The lines as they are copied, without the line breaks and indents.
const join = (text) => JV.json(text).all().split('\n').map((l) => l.trim().replace(/^("(?:[^"\\]|\\.)*"): /, '$1:')).join('');

test('keeps source values exactly', () => {
  for (const s of ['{"id":12345678901234567890,"p":1.10}', '{"a":1,"a":2}', '[]', '{}', '"x"', 'null', '[[],{},[1,{"b":[null]}]]', '{"q":"a\\"b\\\\","r":"}],"}']) {
    assert.equal(join(s), s);
  }
});

test('draws an empty block without the spaces inside it', () => {
  assert.equal(join('{"a":[ ],"b":{\n}}'), '{"a":[],"b":{}}');
});

test('links blocks to their closing lines', () => {
  const doc = JV.json('{"a":[1,2]}');
  assert.deepEqual([...doc.kind], [JV.OPEN, JV.OPEN, JV.VALUE, JV.VALUE, JV.CLOSE, JV.CLOSE]);
  assert.deepEqual([...doc.depth], [0, 1, 2, 2, 1, 0]);
  assert.deepEqual([...doc.parent], [-1, 0, 1, 1, 0, -1]);
  assert.equal(doc.pair[0], 5);
  assert.equal(doc.pair[1], 4);
  assert.equal(doc.pair[4], 1);
  assert.equal(doc.pair[5], 0);
});

test('survives deep nesting', () => {
  assert.equal(JV.json('['.repeat(5000) + '1' + ']'.repeat(5000)).kind.length, 10001);
});

test('gives up on a file with too many lines', () => {
  assert.equal(JV.json('[' + '1,'.repeat(JV.MAX_LINES) + '1]'), null);
});

test('accepts JSON Lines and reports errors', () => {
  assert.equal(JV.validate('{"a":1}\n{"a":2}\n'), null);
  assert.ok(JV.validate('{"a":1,}'));
});

test('decodes letters but not control or invisible characters', () => {
  assert.equal(JV.readable('"\\u041f\\n\\/"'), '"П\\n/"');
  assert.equal(JV.readable('"\\u202e\\u0000"'), '"\\u202e\\u0000"');
  assert.equal(JV.readable('"\\\\u041f"'), '"\\\\u041f"');
});

// Line number by the text drawn in it.
const lineWith = (doc, text) => doc.kind.findIndex((_, i) => doc.parts(i, false).map((p) => p[1]).join('').includes(text));

test('builds paths', () => {
  const doc = JV.json('{"a":{"b":[10,{"c d":1,"имя":2}]}}');
  assert.equal(doc.path(0), '$');
  assert.equal(doc.path(lineWith(doc, '10')), '$.a.b[0]');
  assert.equal(doc.path(lineWith(doc, 'c d')), '$.a.b[1]["c d"]');
  assert.equal(doc.path(lineWith(doc, 'имя')), '$.a.b[1].имя');
  const open = lineWith(doc, '"b"');
  assert.equal(doc.path(doc.pair[open]), '$.a.b', 'a closing line has the path of its block');
});

test('JSON Lines paths start with the number of the document', () => {
  const doc = JV.json('{"a":1}\n{"a":{"b":2}}\n');
  assert.equal(doc.path(lineWith(doc, '"a": 1')), '$[0].a');
  assert.equal(doc.path(lineWith(doc, '"b"')), '$[1].a.b');
  assert.equal(doc.path(doc.kind.length - 1), '$[1]');
});

test('copies values', () => {
  const doc = JV.json('{"s":"a\\n\\u0416","n":1.10,"big":12345678901234567890,"o":{"x":[1,2],"y":{}},"e":[]}');
  assert.equal(doc.value(lineWith(doc, '"s"')), 'a\nЖ');
  assert.equal(doc.value(lineWith(doc, '"n"')), '1.10');
  assert.equal(doc.value(lineWith(doc, '"e"')), '[]');
  const block = '{\n  "x": [\n    1,\n    2\n  ],\n  "y": {}\n}';
  const open = lineWith(doc, '"o"');
  assert.equal(doc.value(open), block);
  assert.equal(doc.value(doc.pair[open]), block, 'a closing line copies its block');
});

test('copying everything matches JSON.stringify', () => {
  const data = { a: [1, 'x', null, { b: [], c: {} }], d: { e: false } };
  assert.equal(JV.json(JSON.stringify(data)).all(), JSON.stringify(data, null, 2));
});

test('draws collapsed blocks with and without a comma', () => {
  const doc = JV.json('{"a":[1,2],"b":{"c":1}}');
  const drawn = (text) => doc.parts(lineWith(doc, text), true).map((p) => p[1]).join('');
  assert.equal(drawn('"a"'), '"a": [...],  2');
  assert.equal(drawn('"b"'), '"b": {...}  1');
});

test('links only whole web addresses', () => {
  assert.equal(JV.link('https://example.com/a?b=1'), 'https://example.com/a?b=1');
  for (const s of ['see https://example.com', 'https://example.com and more', 'javascript:alert(1)', 'https://']) assert.equal(JV.link(s), undefined);
});

test('themes define the same colors', () => {
  const keys = Object.keys(JV.themes.dark.colors).sort();
  for (const t of Object.values(JV.themes)) assert.deepEqual(Object.keys(t.colors).sort(), keys);
});

test('languages have the same texts', () => {
  const keys = Object.keys(JV.languages.en.texts).sort();
  for (const l of Object.values(JV.languages)) assert.deepEqual(Object.keys(l.texts).sort(), keys);
});

test('bad settings fall back to defaults', () => {
  assert.deepEqual(JV.settings.clean({ theme: 'nope', fontSize: 'x' }), JV.settings.defaults);
});
