// Speed and memory of the JSON format code. Run with make bench.
require('../src/json.js');
const documents = require('./documents');
const { JV } = globalThis;

// Median time in ms.
function time(fn) {
  const times = [];
  for (let n = 0; n < 5; n++) {
    const start = performance.now();
    fn();
    times.push(performance.now() - start);
  }
  return Math.round(times.sort((a, b) => a - b)[2]);
}

// Arrays of numbers live outside the heap of objects.
const memory = () => { globalThis.gc(); const { heapUsed, arrayBuffers } = process.memoryUsage(); return heapUsed + arrayBuffers; };
const mb = (bytes) => Math.round(bytes / 1e5) / 10;

const table = {};
for (const [name, build] of Object.entries(documents.json)) {
  const text = build();
  const before = memory();
  const doc = JV.json(text);
  const used = memory() - before;
  const lines = doc.kind.length;
  table[name] = {
    'text MB': mb(text.length),
    lines,
    'validate ms': time(() => JV.validate(text)),
    'lines ms': time(() => JV.json(text)),
    // The same pass over the lines as a search in viewer.js that finds nothing.
    'search ms': time(() => {
      for (let i = 0; i < lines; i++) doc.kind[i] !== JV.CLOSE && doc.parts(i, false).some(([cls, txt]) => cls !== '' && txt.toLowerCase().includes('no such text'));
    }),
    'copy all ms': time(() => doc.all()),
    'lines MB': mb(used),
  };
}
console.table(table);
