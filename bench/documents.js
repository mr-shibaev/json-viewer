// Documents for the benchmarks. They are built from the index alone, so every run gets the same text.
const words = ['alpha', 'bravo', 'charlie', 'delta', 'echo', 'foxtrot', 'golf'];

// 21 display lines.
const record = (i) => ({
  id: i,
  name: 'User ' + i,
  email: `user${i}@example.com`,
  active: i % 3 === 0,
  score: i * 1.37,
  balance: null,
  url: 'https://example.com/users/' + i,
  tags: [words[i % 7], words[(i + 3) % 7]],
  address: { city: 'Город ' + (i % 100), zip: String(10000 + (i % 90000)), geo: { lat: 55 + i / 1e6, lon: 37 - i / 1e6 } },
});

const list = (length, item) => Array.from({ length }, (_, i) => item(i));

// The sizes stay under JV.MAX_LINES (1.5 million), above it the viewer does not start.
const json = {
  records: () => JSON.stringify(list(60000, record)),
  'records, indented': () => JSON.stringify(list(60000, record), null, 2),
  numbers: () => JSON.stringify(list(1000000, (i) => i * 1.000001)),
  // Long values with escapes: ASCII as \uXXXX, quotes and line breaks.
  strings: () => JSON.stringify(list(2000, (i) => `"${i}"\n`.padEnd(5000, 'текст ')))
    .replace(/[\u0400-\u04ff]/g, (c) => '\\u0' + c.charCodeAt(0).toString(16)),
  'JSON Lines': () => list(200000, (i) => JSON.stringify({ id: i, level: words[i % 7], message: 'Request ' + i + ' done' })).join('\n'),
};

const xml = (count) => '<?xml version="1.0" encoding="UTF-8"?>\n<users>' + list(count, (i) => {
  const r = record(i);
  return `<user id="${i}" active="${r.active}"><name>${r.name}</name><email>${r.email}</email><url>${r.url}</url>`
    + `<tags><tag>${r.tags[0]}</tag><tag>${r.tags[1]}</tag></tags><address city="${r.address.city}"><zip>${r.address.zip}</zip></address></user>`;
}).join('') + '</users>';

// Flat records, about 30 MB in each format. The counts differ, because XML takes more text for a record.
const person = (i) => ({
  id: i,
  name: 'User ' + String(i).padStart(8, '0'),
  email: `user${i}@example.com`,
  city: 'Город ' + (i % 100),
  note: `Request ${i} is done, ${words[i % 7]} and ${words[(i + 3) % 7]} were checked`,
  score: i * 1.37,
  active: i % 3 === 0,
});
const big = {
  json: () => JSON.stringify(list(160000, person)),
  xml: () => '<?xml version="1.0" encoding="UTF-8"?>\n<records>' + list(130000, (i) => {
    const p = person(i);
    return `<record id="${i}"><name>${p.name}</name><email>${p.email}</email><city>${p.city}</city><note>${p.note}</note><score>${p.score}</score><active>${p.active}</active></record>`;
  }).join('') + '</records>',
};

module.exports = { json, xml, big };
