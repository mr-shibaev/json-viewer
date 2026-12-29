const language = document.getElementById('language');
const theme = document.getElementById('theme');
const fontSize = document.getElementById('fontSize');
const donateIcon = document.getElementById('donateIcon');

for (const [id, l] of Object.entries(JV.languages)) language.append(new Option(l.name, id));
for (const id of ['auto', ...Object.keys(JV.themes)]) theme.append(new Option('', id));

const sample = [
  ['', '{\n  '], ['key', '"name"'], ['', ': '], ['string', '"example"'], ['', ',\n  '],
  ['key', '"count"'], ['', ': '], ['number', '42'], ['', ',\n  '],
  ['key', '"done"'], ['', ': '], ['keyword', 'false'], ['', '\n}'],
];
for (const [cls, text] of sample) {
  const span = document.createElement('span');
  span.className = cls;
  span.textContent = text;
  document.getElementById('sample').append(span);
}

const qr = document.getElementById('qr');

// Not in the Mac app for the App Store, which lets an app ask for money only as a purchase inside the app.
// That app has its own button, and static/donate/on.js and the two pictures are not packed into it:
// the pictures are asked for only here, or Safari would report them as missing.
if (JV.donate) {
  qr.hidden = localStorage.qr === 'off';
  document.getElementById('coffee').hidden = false;
  donateIcon.parentElement.hidden = false;
  for (const image of document.querySelectorAll('img[data-src]')) image.src = image.dataset.src;
}

// The QR code can be closed, and it stays closed. The button under it is always there.
qr.querySelector('button').addEventListener('click', () => {
  qr.hidden = true;
  localStorage.qr = 'off';
});

function apply(settings) {
  JV.settings.apply(settings, document.documentElement);
  document.documentElement.lang = settings.language;
  document.title = JV.t('settings');
  for (const el of document.querySelectorAll('[data-text]')) el.textContent = JV.t(el.dataset.text);
  for (const o of theme.options) {
    o.text = o.value === 'auto' ? JV.t('themeAuto') : JV.t(JV.themes[o.value].label);
  }
  document.getElementById('sample').setAttribute('aria-label', JV.t('sample'));
  qr.querySelector('button').title = JV.t('hideQr');
  qr.querySelector('button').setAttribute('aria-label', JV.t('hideQr'));
}

function show(settings) {
  language.value = settings.language;
  theme.value = settings.theme;
  if (document.activeElement !== fontSize) fontSize.value = settings.fontSize;
  donateIcon.checked = settings.donate;
  apply(settings);
}

async function save() {
  const settings = JV.settings.clean({ language: language.value, theme: theme.value, fontSize: fontSize.value, donate: donateIcon.checked });
  apply(settings);
  await chrome.storage.local.set(settings);
}

language.addEventListener('change', save);
theme.addEventListener('change', save);
donateIcon.addEventListener('change', save);
fontSize.addEventListener('change', async () => {
  await save();
  fontSize.value = (await JV.settings.load()).fontSize;
});

JV.settings.load().then(show);
JV.settings.watch(show);
