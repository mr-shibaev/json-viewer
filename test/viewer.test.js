const test = require('node:test');
const assert = require('node:assert');
require('../src/viewer.js');
const { JV } = globalThis;

test('an empty query or text does not loop forever', () => {
  assert.deepEqual(JV.splitMatches('', ''), [['', false]]);
  assert.deepEqual(JV.splitMatches('abc', ''), [['abc', false]]);
  assert.deepEqual(JV.splitMatches('', 'a'), [['', false]]);
});

test('marks every match, ignoring case', () => {
  assert.deepEqual(JV.splitMatches('aBcab', 'ab'), [['', false], ['aB', true], ['c', false], ['ab', true], ['', false]]);
});

test('can match case', () => {
  assert.deepEqual(JV.splitMatches('aBcab', 'ab', true), [['aBc', false], ['ab', true], ['', false]]);
  assert.deepEqual(JV.splitMatches('aBcab', 'aB', true), [['', false], ['aB', true], ['cab', false]]);
});
