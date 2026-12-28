// Settings live in chrome.storage.local, so they never leave this computer.
globalThis.JV = globalThis.JV || {};

JV.settings = {
  // theme: 'auto' or an id from themes.js. donate: whether the menu of the viewer has the link for donations.
  defaults: { language: 'en', theme: 'auto', fontSize: 13, donate: true },

  async load() {
    try { return this.clean(await chrome.storage.local.get(this.defaults)); } catch { return { ...this.defaults }; }
  },

  clean(raw) {
    const size = Math.round(Number(raw.fontSize));
    return {
      language: Object.hasOwn(JV.languages, raw.language) ? raw.language : this.defaults.language,
      theme: Object.hasOwn(JV.themes, raw.theme) ? raw.theme : 'auto',
      fontSize: size >= 10 && size <= 24 ? size : this.defaults.fontSize,
      donate: raw.donate !== false,
    };
  },

  resolveTheme(id) {
    if (id !== 'auto') return JV.themes[id];
    return matchMedia('(prefers-color-scheme: dark)').matches ? JV.themes.dark : JV.themes.light;
  },

  // Writes the theme as CSS variables: currentLine becomes --jv-current-line.
  apply(settings, target) {
    JV.language = settings.language;
    const theme = this.resolveTheme(settings.theme);
    for (const [name, value] of Object.entries(theme.colors)) {
      target.style.setProperty('--jv-' + name.replace(/[A-Z]/g, (c) => '-' + c.toLowerCase()), value);
    }
    target.style.setProperty('--jv-font-size', settings.fontSize + 'px');
    target.style.setProperty('--jv-row', JV.settings.rowHeight(settings) + 'px');
    target.style.colorScheme = theme.scheme;
  },

  rowHeight: (settings) => Math.round(settings.fontSize * 1.54),

  // Calls back when the settings or the system theme change.
  watch(callback) {
    const reload = async () => callback(await this.load());
    try { chrome.storage.onChanged.addListener(reload); } catch { /* storage unavailable */ }
    matchMedia('(prefers-color-scheme: dark)').addEventListener('change', reload);
  },
};
