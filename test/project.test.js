// Checks that hold the project together: versions and interface texts.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
require('../src/i18n.js');
require('../src/themes.js');
const { JV } = globalThis;

const root = path.join(__dirname, '..');
const read = (file) => fs.readFileSync(path.join(root, file), 'utf8');
const sources = [...fs.readdirSync(path.join(root, 'src')).map((f) => 'src/' + f), 'options/options.js', 'options/options.html'];
const code = sources.filter((f) => f !== 'src/i18n.js').map(read).join('\n');

test('the version is the same everywhere', () => {
  const { version } = JSON.parse(read('manifest.json'));
  assert.match(version, /^\d+\.\d+\.\d+$/);
  assert.equal(JSON.parse(read('package.json')).version, version);
  assert.equal(JSON.parse(read('package-lock.json')).version, version);
  // The Mac app for Safari: its build number and its version.
  assert.deepEqual(read('safari/JSONViewer.xcodeproj/project.xcproj').match(/"(MARKETING|CURRENT_PROJECT)_VERSION": "[^"]+"/g),
    [`"CURRENT_PROJECT_VERSION": "${version}"`, `"MARKETING_VERSION": "${version}"`]);
});

test('the cup in the menu of the viewer is the one on the donation button', () => {
  require('../static/donate/on.js');
  const button = read('static/donate/button.svg');
  assert.deepEqual(Object.keys(JV.donate), ['lines', 'body']);
  for (const d of Object.values(JV.donate)) assert.ok(button.includes(`d="${d}"`));
});

// Keys the code asks for: JV.t('key'), button('key') with its hint, data-text="key" and theme labels.
function usedKeys() {
  const keys = new Set();
  for (const m of code.matchAll(/JV\.t\('(\w+)'/g)) keys.add(m[1]);
  for (const m of code.matchAll(/JV\.t\(\w+ \? '(\w+)' : '(\w+)'\)/g)) keys.add(m[1]).add(m[2]);
  for (const m of code.matchAll(/data-text="(\w+)"/g)) keys.add(m[1]);
  for (const m of code.matchAll(/\bbutton\('(\w+)'(.*)/g)) {
    keys.add(m[1] + 'Hint');
    const hasIcon = /, '[^']+'\)[,;]?\s*$/.test(m[2]);
    if (!hasIcon) keys.add(m[1]);
  }
  for (const theme of Object.values(JV.themes)) keys.add(theme.label);
  return keys;
}

test('every text the code asks for exists, and no text is left unused', () => {
  const used = usedKeys();
  assert.ok(used.size > 20, 'the search for keys found too little');
  for (const [id, language] of Object.entries(JV.languages)) {
    const defined = new Set(Object.keys(language.texts));
    assert.deepEqual([...used].filter((k) => !defined.has(k)), [], 'missing in ' + id);
    assert.deepEqual([...defined].filter((k) => !used.has(k)), [], 'unused in ' + id);
  }
});
