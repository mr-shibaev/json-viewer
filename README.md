# Local JSON Viewer

[Русский](README.ru.md)

A Chrome extension for viewing JSON and XML: highlighting, folding, search, path to any line, light and dark themes, English and Russian interface.
It runs locally, sends nothing over the network and has no dependencies.

This is a small independent project with no company behind it. It does not collect, send or save your data.
You can read all the code here and install the extension from source.

## Install

1. Clone the repository.
2. Open `chrome://extensions` and turn on Developer mode.
3. Click "Load unpacked" and pick the repository folder.

Click the extension icon to change the language, theme and font size.
For local files, allow access to file URLs in the extension's details.

## Keys

| Key | Action |
| --- | --- |
| ↑ ↓ | Move between lines |
| ← → | Collapse, expand |
| Cmd+F / Ctrl+F | Search |
| Alt+click an arrow | Collapse a block with everything inside |

## XML

The path is an XPath. SVG images and XHTML pages are left as they are.
Chrome does not give extensions the DOCTYPE of an XML page, so it is not shown.

## Structure

| File | Contents |
| --- | --- |
| `src/i18n.js` | Interface texts in both languages |
| `src/themes.js` | Themes. To add one, copy a block and change the colors |
| `src/settings.js` | Storing and applying settings |
| `src/json.js` | JSON: lines, paths, copying. Describes what a format must provide |
| `src/xml.js` | The same for XML |
| `src/viewer.js` | Drawing, folding, search, copying |
| `src/styles.js` | Styles |
| `src/main.js` | Entry point, detects JSON and XML pages |
| `options/` | Settings window |
| `_locales/` | Name and description for Chrome |

## Development

```sh
npm ci                           # Playwright, only for the browser tests
npx playwright install chromium  # once
npm test                         # unit tests, need Node 22+
npm run test:e2e                 # tests in Chromium
npm run build                    # package for the Chrome Web Store: dist/json-viewer.zip
```

## Permissions

- Access to all sites lets it recognize JSON and XML at any address. On other pages the script exits at once.
  To narrow it, edit `matches` in `manifest.json`.
- `storage` keeps the language, theme and font size on this computer.

Theme colors follow the open IntelliJ Platform schemes. This project is not affiliated with JetBrains or any other company.

## Privacy

See [PRIVACY.md](PRIVACY.md).

## License

[MIT](LICENSE)
