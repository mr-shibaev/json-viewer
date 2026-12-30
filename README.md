# Fast JSON & XML Viewer

[Русский](README.ru.md)

An extension for Chrome and Safari for viewing JSON and XML: highlighting, folding, search, path to any line, light and dark themes, English and Russian interface.
It runs locally and sends your data nowhere. The extension itself has no dependencies; the tools in `package.json` are only for tests.

This is a small independent project with no company behind it. It does not collect, send or save your data.
You can read all the code here and install the extension from source.

## Install

Chrome: add it from the [Chrome Web Store](https://chromewebstore.google.com/detail/fast-json-xml-viewer/mpjbjpadfbljjdgdanaadboknfpeoonc).

From source:

1. Clone the repository.
2. Open `chrome://extensions` and turn on Developer mode.
3. Click "Load unpacked" and pick the repository folder.

Click the extension icon to change the language, theme and font size.
For local files, allow access to file URLs in the extension's details.

### Safari on a Mac

Safari takes an extension only inside an app, so `safari/` holds a small Mac app around the same files.

With [Homebrew](https://brew.sh):

```sh
brew install --cask mr-shibaev/tap/json-viewer
```

Open the app "Fast JSON & XML Viewer" once. Then in Safari open Settings, Extensions, turn the extension on
and allow it on the websites you want.

From source:

1. Open `safari/JSONViewer.xcodeproj` in Xcode and pick your own team under Signing & Capabilities.
2. Run `make safari` and open the app it names.
3. In Safari open Settings, Extensions, turn the extension on and allow it on the websites you want.

## Keys

| Key | Action |
| --- | --- |
| ↑ ↓ | Move between lines |
| ← → | Collapse, expand |
| Cmd+F / Ctrl+F | Search |
| Enter, Cmd+G / Ctrl+G | Next match, with Shift the previous one |
| Cmd+A, Cmd+C / Ctrl+A, Ctrl+C | Select and copy everything |
| Option+click / Alt+click the ▼ mark of a block | Collapse the block with every block inside it. On a collapsed block: open everything inside |

The first key in a pair is for Mac, the second for Windows and Linux.

Text selected with the mouse can be longer than the screen: it stays while you scroll and is copied in full.
A collapsed block in a selection is copied in full too, with the lines it hides.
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

Safari draws its own tree over an XML page when the page has loaded, which takes it about three minutes for 30 MB.
The extension takes the source first and Safari's tree is built only when you ask for "Raw", so the same file opens in two or three seconds.

SVG images and XHTML pages are left as they are.
The browsers do not give extensions the DOCTYPE of an XML page, or a declaration without an encoding, so they are not shown.

## Speed

Time from opening a 30 MB document to the moment it is drawn:

| Document | Browser | Browser alone | With the extension |
|---|---|---|---|
| JSON, 30 MB | Chrome | 48 s | 4.1 s |
| XML, 30 MB | Chrome | 44 s | 2.4 s |

Alone, Chrome shows JSON as plain text and XML as its own tree.
`make bench` prints the times with the extension.

Safari does not let a test read the times of a page without the extension, so there the measure is the processor time
the process of the page uses until it is done:

| Document | Safari alone | With the extension |
|---|---|---|
| JSON, 30 MB | 5.7 s | 0.5 s |
| XML, 30 MB | 184 to 247 s | 1.7 to 3.1 s |

Measured on a MacBook Pro with M2 Max, Chrome for Testing 161 and Safari 27.3, with the documents of `make bench` from a local server.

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
| `static/` | Icons, the pictures of the donation link, and the screenshots and promo tile for the Chrome Web Store |
| `safari/` | The Mac app that carries the extension into Safari, an Xcode project |

## Development

```sh
make install  # once: ESLint and Playwright with Chromium
make check    # linter, unit tests and browser tests
make bench    # speed on big documents, to compare before and after a change
make images   # draw the icons from static/icons/icon.svg, the promo tile and the screenshots again
make build    # package for the Chrome Web Store: dist/json-viewer.zip
make safari   # the Mac app with the extension for Safari, needs Xcode
make brew     # the same app for Homebrew: signed with Developer ID and checked by Apple
```

`make` alone lists all commands. Unit tests need Node 26+.
The browser tests run in Chromium only: Playwright cannot load an extension into Safari, so Safari is checked by hand.

## Releases

```sh
make bump V=1.3.0  # writes the version to manifest.json, package.json and the Xcode project
git commit -am "Version 1.3.0" && git push
make release       # tags the commit and pushes the tag
```

GitHub then runs the tests and publishes a release with the archive. Upload that archive to the Chrome Web Store.
For Safari, open `safari/JSONViewer.xcodeproj` in Xcode, choose Product, Archive and send the archive to App Store Connect.
The Mac app has a button for donations. It is a consumable in-app purchase with the product ID `dev.shibaev.jsonviewer.coffee`,
made in App Store Connect; until the App Store knows it, the button stays hidden.

For Homebrew, run `make brew`. It builds the app with the donation link in place of the purchase, signs it with Developer ID
and waits until Apple has checked it. Upload the archive it names to the GitHub release (`gh release upload v1.3.0 <archive>`),
then write the new version and the checksum it prints into `Casks/json-viewer.rb` of
[mr-shibaev/homebrew-tap](https://github.com/mr-shibaev/homebrew-tap).

## Permissions

- Access to all sites lets it recognize JSON and XML at any address. On other pages the script exits at once.
  To narrow it, edit `matches` in `manifest.json`.
- `storage` keeps the language, theme and font size on this computer.

Theme colors follow the open IntelliJ Platform schemes. This project is not affiliated with JetBrains or any other company.

## Support

If the viewer saves you time, you can buy me a coffee.

<a href="https://buymeacoffee.com/shibaev"><img src="static/donate/qr.png" alt="QR code of the same link" width="140"></a>

<a href="https://buymeacoffee.com/shibaev"><img src="static/donate/button.svg" alt="Buy Me a Coffee" height="45"></a>

## Privacy

See [PRIVACY.md](PRIVACY.md).

## License

[MIT](LICENSE)
