const test = require('node:test');
const assert = require('node:assert');
require('../src/i18n.js');
require('../src/themes.js');
require('../src/settings.js');
require('../src/parser.js');
const { JV } = globalThis;

const join = (text) => JV.toLines(text).map((l) => (l.k === null ? '' : l.k + ':') + l.v + (l.comma ? ',' : '')).join('');

test('keeps source values exactly', () => {
  for (const s of ['{"id":12345678901234567890,"p":1.10}', '{"a":1,"a":2}', '[]', '{}', '"x"', 'null', '[[],{},[1,{"b":[null]}]]', '{"q":"a\\"b\\\\","r":"}],"}']) {
    assert.equal(join(s), s);
  }
});

test('links blocks to their closing lines', () => {
  const lines = JV.toLines('{"a":[1,2]}');
  assert.equal(lines[0].end, 5);
  assert.equal(lines[1].end, 4);
  assert.equal(lines[4].open, 1);
  assert.equal(lines[1].n, 2);
});

test('survives deep nesting', () => {
  assert.equal(JV.toLines('['.repeat(5000) + '1' + ']'.repeat(5000)).length, 10001);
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
