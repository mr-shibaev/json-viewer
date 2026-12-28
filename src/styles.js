// Styles of the viewer page. Colors come from themes.js through CSS variables.
// Kept in JS because a CSS file in the manifest would be added to every page.
globalThis.JV = globalThis.JV || {};

JV.css = `
html.jv,
html.jv body {
  margin: 0;
  padding: 0;
  height: 100%;
  overflow: hidden;
  background: var(--jv-background);
}

html.jv body > :not(#jv) {
  display: none !important;
}

#jv {
  position: fixed;
  inset: 0;
  display: flex;
  flex-direction: column;
  background: var(--jv-background);
  color: var(--jv-text);
  font: var(--jv-font-size)/var(--jv-row) "JetBrains Mono", Menlo, Consolas, monospace;
  font-variant-ligatures: none;
}

#jv .bar {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 6px 10px;
  background: var(--jv-panel);
  flex: none;
  font: 12px/18px -apple-system, "Segoe UI", sans-serif;
  color: var(--jv-panel-text);
}

#jv .top {
  border-bottom: 1px solid var(--jv-panel-line);
}

#jv .bottom {
  border-top: 1px solid var(--jv-panel-line);
}

#jv button {
  font: inherit;
  color: inherit;
  background: transparent;
  border: 1px solid var(--jv-control);
  border-radius: 4px;
  padding: 2px 9px;
  cursor: pointer;
  white-space: nowrap;
}

#jv button:hover {
  background: var(--jv-hover);
}

#jv button[aria-pressed="true"] {
  background: var(--jv-hover);
  border-color: var(--jv-focus);
}

#jv .donate:not([hidden]) {
  display: flex;
  margin-left: 4px;
  border-radius: 4px;
  color: inherit;
}

#jv .donate svg {
  height: 18px;
}

/* The lines of the cup are black on its own button. Here they take the color of the menu, to show in a dark theme. */
#jv .donate .lines {
  fill: currentColor;
}

#jv .donate .body {
  fill: #FFDD00;
}

#jv button:focus-visible,
#jv .donate:focus-visible,
#jv input:focus-visible {
  outline: 2px solid var(--jv-focus);
  outline-offset: 0;
}

#jv input {
  font: inherit;
  color: inherit;
  background: var(--jv-field);
  border: 1px solid var(--jv-control);
  border-radius: 4px;
  padding: 2px 8px;
  width: 220px;
  min-width: 80px;
}

#jv .gap {
  flex: 1;
}

#jv .dim {
  color: var(--jv-panel-hint);
  white-space: nowrap;
}

#jv .path {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-family: "JetBrains Mono", Menlo, Consolas, monospace;
  user-select: text;
}

#jv .view {
  flex: 1;
  overflow: auto;
  position: relative;
  outline: none;
}

#jv .rows {
  position: relative;
  min-width: 100%;
}

#jv .row {
  position: absolute;
  left: 0;
  min-width: 100%;
  width: max-content;
  height: var(--jv-row);
  white-space: pre;
  display: flex;
}

#jv .row.cur,
#jv .row.cur .gut {
  background: var(--jv-current-line);
}

#jv .gut {
  position: sticky;
  left: 0;
  flex: none;
  background: var(--jv-background);
  color: var(--jv-line-number);
  text-align: right;
  user-select: none;
  padding-left: 10px;
  z-index: 1;
}

#jv .row.cur .gut {
  color: var(--jv-current-line-number);
}

#jv .arr {
  display: inline-block;
  width: 22px;
  text-align: center;
  color: var(--jv-hint);
  font-size: 10px;
  vertical-align: top;
}

#jv .arr.on {
  cursor: pointer;
}

#jv .arr.on:hover {
  color: var(--jv-text);
}

#jv .code {
  padding-right: 30px;
}

#jv .k {
  color: var(--jv-key);
}

#jv .s {
  color: var(--jv-string);
}

#jv .n {
  color: var(--jv-number);
}

#jv .w {
  color: var(--jv-keyword);
}

#jv .tag {
  color: var(--jv-tag);
}

#jv .br {
  color: var(--jv-bracket);
}

#jv .attr {
  color: var(--jv-attribute);
}

#jv .com {
  color: var(--jv-comment);
  font-style: italic;
}

#jv .fold {
  color: var(--jv-fold-text);
  background: var(--jv-fold-background);
  border-radius: 3px;
  cursor: pointer;
}

#jv .cnt {
  color: var(--jv-hint);
  font-style: italic;
}

#jv a {
  color: inherit;
  text-decoration: underline;
  text-underline-offset: 3px;
}

#jv mark {
  background: var(--jv-match);
  color: var(--jv-match-text);
}

#jv .row.hit mark {
  background: var(--jv-current-match);
}

#jv-back {
  position: fixed;
  top: 10px;
  right: 10px;
  z-index: 2147483647;
  font: 12px/18px -apple-system, "Segoe UI", sans-serif;
  color: var(--jv-panel-text);
  background: var(--jv-panel);
  border: 1px solid var(--jv-control);
  border-radius: 4px;
  padding: 2px 9px;
  cursor: pointer;
}

#jv .err {
  background: var(--jv-error);
  border-bottom: 1px solid var(--jv-error-line);
  cursor: pointer;
  user-select: text;
}
`;

JV.addStyles = () => {
  const sheet = new CSSStyleSheet();
  sheet.replaceSync(JV.css);
  document.adoptedStyleSheets = [...document.adoptedStyleSheets, sheet];
};
