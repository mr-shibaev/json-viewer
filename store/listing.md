# Chrome Web Store: что куда вставить

Dashboard: https://chrome.google.com/webstore/devconsole

Архив для загрузки: `npm run build`, файл `dist/json-viewer.zip`.
Название и короткое описание магазин берёт из `_locales`.

## Store listing

- Category: Developer Tools
- Homepage URL: https://github.com/mr-shibaev/json-viewer
- Support URL: https://github.com/mr-shibaev/json-viewer/issues
- Small promo tile: `images/promo-440x280.png`
- Screenshots: `images/en-*.png` для English, `images/ru-*.png` для русского

### Description, English

```
Open a JSON link and read it like in an IDE. Local JSON Viewer replaces raw text with a highlighted, foldable view.

This is a small, simple, independent project. No company is behind it, and it does one thing: shows JSON.

FEATURES
• Syntax highlighting, line numbers and folding
• Search with match count, also inside folded blocks
• Path to the selected line, one click to copy it
• Copy one value, a whole block or the full document
• Light and dark themes, or the same as your system
• Adjustable font size
• English and Russian interface

ACCURATE
Big numbers, key order and duplicate keys are shown exactly as the server sent them. If the JSON is invalid, you see where the error is.

TRANSPARENT
• We do not collect, send or save your data. The only things kept, on your own computer, are the language, theme and font size
• No network requests, analytics, ads, accounts or paid features
• All the code is open under the MIT license. Read it, or build and install the extension from source yourself:
https://github.com/mr-shibaev/json-viewer

WHY IT ASKS FOR ACCESS TO ALL SITES
JSON can be at any address, so the extension checks the type of each page. If the page is not JSON or plain text, it stops at once.

To view local files, turn on "Allow access to file URLs" in the extension's details.
```

### Description, Русский

```
Открой ссылку на JSON и читай его как в IDE. Local JSON Viewer показывает вместо сырого текста подсвеченный документ со сворачиванием.

Это маленький, простой и независимый проект. За ним не стоит никакая компания, и делает он одно: показывает JSON.

ВОЗМОЖНОСТИ
• Подсветка, номера строк и сворачивание блоков
• Поиск со счётчиком совпадений, в том числе внутри свёрнутых блоков
• Путь к выбранной строке, копируется одной кнопкой
• Копирование значения, блока или всего документа
• Светлая и тёмная темы или как в системе
• Настройка размера шрифта
• Английский и русский интерфейс

ТОЧНОСТЬ
Большие числа, порядок ключей и повторяющиеся ключи показаны ровно так, как их прислал сервер. Если JSON невалидный, видно, где ошибка.

ПРОЗРАЧНОСТЬ
• Мы не собираем, не отправляем и не сохраняем твои данные. На твоём компьютере хранятся только язык, тема и размер шрифта
• Нет обращений к сети, аналитики, рекламы, аккаунтов и платных функций
• Весь код открыт по лицензии MIT. Его можно прочитать или самому собрать и установить расширение из исходников:
https://github.com/mr-shibaev/json-viewer

ЗАЧЕМ ДОСТУП КО ВСЕМ САЙТАМ
JSON может лежать по любому адресу, поэтому расширение проверяет тип каждой страницы. Если это не JSON и не простой текст, оно сразу завершается.

Чтобы открывать локальные файлы, включи «Разрешить доступ к файлам по URL» в карточке расширения.
```

## Privacy

**Single purpose**

```
Display JSON documents opened in the browser in a readable form, with highlighting, folding and search.
```

**Justification: storage**

```
Stores three user settings on the device: interface language, theme and font size.
```

**Justification: host permission (all sites)**

```
JSON documents can be served from any address, so the content script has to run on all sites to detect them. It first checks document.contentType and exits immediately unless the page is JSON or plain text. Page content is processed only in memory, is never stored and is never transmitted. The extension makes no network requests.
```

**Remote code:** No, I am not using remote code.

**Data usage:** отметить только `Website content`. Расширение читает текст страницы, а Google просит раскрывать даже локальную обработку. Затем отметить все три подтверждения ниже: данные не продаются, не используются не по назначению и не используются для оценки кредитоспособности.

**Privacy policy URL**

```
https://github.com/mr-shibaev/json-viewer/blob/main/PRIVACY.md
```

## Distribution

- Payments: Free of charge
- Visibility: Unlisted (только по ссылке) или Public
- Regions: All regions

## Test instructions

```
No account is needed. Open any JSON URL, for example https://api.github.com/repos/mr-shibaev/json-viewer
Click the extension icon to change the language, theme and font size.
```
