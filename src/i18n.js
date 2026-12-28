// Interface texts. To add a language, copy a block, change its id and translate.
// The name and description in the Chrome Web Store live in _locales.
globalThis.JV = globalThis.JV || {};

JV.languages = {
  en: {
    name: 'English',
    texts: {
      expandAll: 'Expand all',
      expandAllHint: 'Open every block',
      collapseAll: 'Collapse all',
      collapseAllHint: 'Keep only the top level open',
      search: 'Search',
      previousHint: 'Previous match (Shift+Enter)',
      nextHint: 'Next match (Enter)',
      matchCaseHint: 'Match case',
      matches: '{0} of {1}',
      noMatches: 'No matches',
      copyAll: 'Copy all',
      copyAllHint: 'Copy the formatted document',
      raw: 'Raw',
      rawHint: 'Show the original page',
      formatted: 'Formatted',
      formattedHint: 'Back to the formatted view',
      copyPath: 'Copy path',
      copyPathHint: 'Copy the path to this line',
      copyValue: 'Copy value',
      copyValueHint: 'Copy the value or the whole block',
      copied: 'Copied',
      copyFailed: 'Copy failed',
      invalid: 'Invalid {0}: {1}',
      settings: 'JSON Viewer settings',
      language: 'Language',
      theme: 'Theme',
      themeAuto: 'Same as system',
      themeDark: 'Dark',
      themeLight: 'Light',
      fontSize: 'Font size',
      sample: 'Preview',
      hideQr: 'Hide the QR code',
    },
  },
  ru: {
    name: 'Русский',
    texts: {
      expandAll: 'Развернуть всё',
      expandAllHint: 'Раскрыть все блоки',
      collapseAll: 'Свернуть всё',
      collapseAllHint: 'Оставить открытым только верхний уровень',
      search: 'Поиск',
      previousHint: 'Предыдущее совпадение (Shift+Enter)',
      nextHint: 'Следующее совпадение (Enter)',
      matchCaseHint: 'Учитывать регистр',
      matches: '{0} из {1}',
      noMatches: 'Не найдено',
      copyAll: 'Копировать всё',
      copyAllHint: 'Скопировать отформатированный документ',
      raw: 'Исходник',
      rawHint: 'Показать страницу как есть',
      formatted: 'Просмотр',
      formattedHint: 'Вернуться к просмотру с подсветкой',
      copyPath: 'Копировать путь',
      copyPathHint: 'Скопировать путь к строке',
      copyValue: 'Копировать значение',
      copyValueHint: 'Скопировать значение или весь блок',
      copied: 'Скопировано',
      copyFailed: 'Не удалось',
      invalid: 'Невалидный {0}: {1}',
      settings: 'Настройки JSON Viewer',
      language: 'Язык',
      theme: 'Тема',
      themeAuto: 'Как в системе',
      themeDark: 'Тёмная',
      themeLight: 'Светлая',
      fontSize: 'Размер шрифта',
      sample: 'Пример',
      hideQr: 'Скрыть QR-код',
    },
  },
};

JV.language = 'en';

JV.t = (key, ...values) => {
  const text = JV.languages[JV.language].texts[key] ?? JV.languages.en.texts[key] ?? key;
  return text.replace(/\{(\d)}/g, (_, i) => values[i]);
};
