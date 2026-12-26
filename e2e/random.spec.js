// Random clicks and scrolling. The page must stay responsive and never go blank.
const { test, expect } = require('./fixtures');

// A fixed seed, so a failure can be repeated.
function randomizer(seed) {
  return () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };
}

function report(random, depth) {
  const children = {};
  for (let i = 0; i <= random() * 3; i++) children['child' + i] = depth ? report(random, depth - 1) : {};
  return { failed: random() < 0.2, log: ['ok', { request: { a: 1, b: [] }, response: null }], children: depth ? children : null };
}

const xml = '<r>' + Array.from({ length: 200 }, (_, i) => `<a i="${i}"><b><c/></b><d>t</d></a>`).join('') + '</r>';
const documents = { JSON: [JSON.stringify(report(randomizer(1), 6)), 'application/json'], XML: [xml, 'text/xml'] };

for (const [name, [body, type]] of Object.entries(documents)) {
  test('survives random actions: ' + name, async ({ open, page }) => {
    await open(body, type);
    const random = randomizer(7);
    for (let n = 0; n < 200; n++) {
      const visibleRows = await page.evaluate(async ([action, pick, deep]) => {
        const view = document.querySelector('#jv .view');
        const box = view.getBoundingClientRect();
        const shown = (e) => { const r = e.getBoundingClientRect(); return r.bottom > box.top && r.top < box.bottom; };
        const arrows = [...view.querySelectorAll('.arr.on')].filter(shown);
        if (action < 0.75 && arrows.length) {
          arrows[Math.floor(pick * arrows.length)].dispatchEvent(new MouseEvent('click', { bubbles: true, altKey: deep > 0.85 }));
        } else if (action < 0.95) view.scrollTop = pick * view.scrollHeight;
        else document.querySelectorAll('#jv .top button')[pick < 0.7 ? 0 : 1].click();
        for (let i = 0; i < 3; i++) await new Promise(requestAnimationFrame);
        return [...view.querySelectorAll('.row')].filter(shown).length;
      }, [random(), random(), random()]);
      expect(visibleRows, 'step ' + n).toBeGreaterThan(0);
    }
  });
}
