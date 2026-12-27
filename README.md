# Fast JSON & XML Viewer

[Русский](README.ru.md)

A Chrome extension for viewing JSON and XML: highlighting, folding, search, path to any line, light and dark themes, English and Russian interface.
It runs locally and sends your data nowhere. The extension itself has no dependencies; the tools in `package.json` are only for tests.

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
| Enter, Cmd+G / Ctrl+G | Next match, with Shift the previous one |
| Cmd+A, Cmd+C / Ctrl+A, Ctrl+C | Select and copy everything as shown |
| Option+click / Alt+click the ▼ mark of a block | Collapse the block with every block inside it. On a collapsed block: open everything inside |

The first key in a pair is for Mac, the second for Windows and Linux.

Text selected with the mouse can be longer than the screen: it stays while you scroll and is copied in full.
In a file with several JSON documents (JSON Lines) the path starts with the number of the document: `$[1].name`.
Invalid JSON is shown as plain text under the error, at the line with the error when Chrome names it.

## XML

The path is an XPath. An element of a default namespace (`xmlns="..."`) has no name XPath could use,
so it is written as `*[local-name()='entry']`; such a path works in strict tools too.

While an XML page loads, it stays hidden under a moving bar: Chrome spends most of the loading time on drawing
the unfinished page, so a big file opens many times faster this way.

XML with errors is shown as plain text under the error, at the line with it. Chrome does not keep the text of such a page,
so the extension asks the same address for it again, from the browser's cache when it is there. This is the only request
the extension ever makes. When it fails (a local file, a link that works once), Chrome's own error page stays.

SVG images and XHTML pages are left as they are.
Chrome does not give extensions the DOCTYPE of an XML page, or a declaration without an encoding, so they are not shown.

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
| `test/` | Unit tests, run by Node |
| `e2e/` | Tests in a real Chromium with the extension loaded |
| `bench/` | Speed measurements on big documents, in Node and in Chromium |
| `static/` | Icons, and the screenshots and promo tile for the Chrome Web Store |

## Development

```sh
make install  # once: ESLint and Playwright with Chromium
make check    # linter, unit tests and browser tests
make bench    # speed on big documents, to compare before and after a change
make images   # draw the icons from static/icons/icon.svg, the promo tile and the screenshots again
make build    # package for the Chrome Web Store: dist/json-viewer.zip
```

`make` alone lists all commands. Unit tests need Node 26+.

## Releases

```sh
make bump V=1.3.0  # writes the version to manifest.json and package.json
git commit -am "Version 1.3.0" && git push
make release       # tags the commit and pushes the tag
```

GitHub then runs the tests and publishes a release with the archive. Upload that archive to the Chrome Web Store.

## Permissions

- Access to all sites lets it recognize JSON and XML at any address. On other pages the script exits at once.
  To narrow it, edit `matches` in `manifest.json`.
- `storage` keeps the language, theme and font size on this computer.

Theme colors follow the open IntelliJ Platform schemes. This project is not affiliated with JetBrains or any other company.

## Privacy

See [PRIVACY.md](PRIVACY.md).

## License

[MIT](LICENSE)
