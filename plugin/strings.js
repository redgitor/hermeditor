/* hermeditor — строки интерфейса (i18n) и выбор языка.
 *
 * Русский текст — ключ словаря. Английский словарь заполнен полностью (HERMEDITOR_STRINGS.en),
 * русский работает «как есть» (ключ = перевод). Добавить язык: скопируй en, переведи значения
 * и добавь <option> в select#langSel в index.html.
 * По умолчанию язык английский (I18N_LANG = 'en'); выбранный язык хранится в настройках (ключ lang).
 * Строки кода обёрнуты в T('...'); статические надписи index.html переводит localizeDom()
 * (он запоминает оригинал, поэтому переключение языка туда-обратно работает без перезагрузки).
 */
var HERMEDITOR_STRINGS = {
"ru": {},
"en": {
" (в папке данных плагина)": " (in plugin data folder)",
" (выкл)": " (off)",
" (клик — переключить: выкл → маски → названия)": " (click to cycle: off → masks → neutral names)",
" (ключ и настройки не входят)": " (key and settings not included)",
" вкладок / ": " tabs / ",
" кнопок / ": " buttons / ",
" кнопок и её папки.": " buttons and its folders.",
" кнопок останутся во вкладке (в корне).": " buttons will stay in the tab (at root).",
" папок) — лишнее отброшено": " folders) — extra dropped",
" с)": " s)",
" сессий": " sessions",
" симв.": " chars.",
" симв.)": " chars.)",
"#2b4a6b (пусто — стандартный)": "#2b4a6b (empty — default)",
"(новая)": "(new)",
"(пустой ответ)": "(empty response)",
") — заполни «Модели (список)» вручную": ") — fill “Models (list)” manually",
"), пробую /chat…": "), trying /chat…",
"); ответ не дублирую": "); not duplicating the response",
", вкладок ": ", tabs ",
", вкладок — ": ", tabs — ",
", папок ": ", folders ",
", папок — ": ", folders — ",
".\nAPI-ключ, список моделей и сессия останутся твоими.": ".\nAPI key, model list and session stay yours.",
"; остальные впиши в «Модели (список)»": "; add the rest in “Models (list)”",
"API-ключ": "API key",
"API_SERVER_KEY из .env": "API_SERVER_KEY from .env",
"PNG, квадрат · лучше 64×64 или 128×128 px (можно больше — впишется без искажений)": "PNG, square · best 64×64 or 128×128 px (bigger is fine — fits without distortion)",
"SSE не сработал (": "SSE failed (",
"SSE недоступен в рантайме (нет ReadableStream)": "SSE unavailable in runtime (no ReadableStream)",
"SSE оборвался после отправки (": "SSE dropped after sending (",
"gateway не вернул run_id: ": "gateway returned no run_id: ",
"gateway: не проверен": "gateway: not tested",
"store.json повреждён — копия сохранена: ": "store.json is corrupted — a copy was saved: ",
"» → корень «": "” → root “",
"Будет заменено: кнопок — ": "Will be replaced: buttons — ",
"Вернуться к встроенной иконке": "Back to built-in icon",
"Вид: квадратные плитки": "View: tiles",
"Вид: список": "View: list",
"Вкл": "On",
"Вкладка": "Tab",
"Вкладка ": "Tab ",
"Вкладка пуста.": "Tab is empty.",
"Вместе с ней удалятся ": "Its ",
"Выбрать картинку PNG для этой кнопки (квадратную)": "Pick a PNG image for this button (square)",
"Выключенные кнопки": "Disabled buttons",
"Выключенных кнопок нет. Все кнопки правятся по ПКМ во вкладке.": "No disabled buttons. All buttons are edited via right-click in a tab.",
"Готов": "Ready",
"Да": "Yes",
"Её ": "It has ",
"Журнал прогона": "Run log",
"Загрузить кнопки, вкладки и папки из hermeditor-buttons.json": "Load buttons, tabs and folders from hermeditor-buttons.json",
"Задача": "Task",
"Иконка": "Icon",
"Импортировать": "Import",
"Импортировать набор кнопок?": "Import the button set?",
"Имя": "Name",
"Как будет выглядеть кнопка": "Button preview",
"Клиент 1": "Client 1",
"Клиент 2": "Client 2",
"Клиент 3": "Client 3",
"Кнопка": "Button",
"Кнопка ": "Button ",
"Кнопок нет — ПКМ по этому месту → «Новая кнопка» / «Создать папку»": "No buttons — right-click here → “New button” / “New folder”",
"Копировать весь чат": "Copy whole chat",
"Копировать сообщение": "Copy message",
"Масштаб текста": "Text scale",
"Модели (список)": "Models (list)",
"Модель по умолчанию": "Default model",
"Модель сессии": "Session model",
"Набор кнопок": "Button set",
"Название новой вкладки": "New tab name",
"Название новой папки (вкладка «": "New folder name (tab “",
"Написать задачу Hermes…": "Type a task for Hermes…",
"Настройки": "Settings",
"Настройки и кнопки": "Settings and buttons",
"Нет": "No",
"Ничего не найдено": "Nothing found",
"Новая вкладка (или ПКМ по вкладке)": "New tab (or right-click a tab)",
"Новая кнопка": "New button",
"ОК": "OK",
"Общие": "General",
"Остановить выполнение": "Stop",
"Открыть": "Open",
"Отмена": "Cancel",
"Отправить": "Send",
"Ошибка: ": "Error: ",
"Папка": "Folder",
"Папка ": "Folder ",
"Папка пуста — перетащите сюда кнопку из вкладки или ПКМ → «Переместить в…»": "Folder is empty — drag a button here from the tab or right-click → “Move to…”",
"Папка пуста.": "Folder is empty.",
"Переименовать вкладку": "Rename tab",
"Переименовать папку": "Rename folder",
"Поиск команды…": "Search command…",
"Показать / скрыть ключ": "Show / hide key",
"Потяни мышкой — изменить высоту поля «Задача»": "Drag to resize the Task field",
"Потяни мышкой — изменить высоту чата": "Drag to resize the chat",
"Потяни — изменить высоту поля ввода": "Drag to resize the input field",
"Приватный режим": "Privacy mode",
"Проверить SSE-поток журнала": "Test the SSE log stream",
"Проверить связь с Hermes API": "Test connection to Hermes API",
"Размер иконок": "Icon size",
"Размер иконок кнопок и папок (px при 100%)": "Button and folder icon size (px at 100%)",
"Размер текста интерфейса": "UI text scale",
"Редактировать кнопку": "Edit button",
"Режим конфиденциальности (маски XXX)": "Privacy mode (XXX masks)",
"Режим конфиденциальности: ": "Privacy mode: ",
"Сбросить": "Reset",
"Сбросить сессию (начать новую)": "Reset session (start new)",
"Свой HEX": "Custom HEX",
"Своя PNG": "Custom PNG",
"Сессия сброшена.": "Session reset.",
"Сохранить": "Save",
"Сохранить кнопки, вкладки и папки в файл hermeditor-buttons.json (без API-ключа)": "Save buttons, tabs and folders to hermeditor-buttons.json (no API key)",
"Текст промпта": "Prompt text",
"Удалить": "Delete",
"Удалить «": "Delete “",
"Удалить вкладку «": "Delete tab “",
"Удалить кнопку «": "Delete button “",
"Удалить папку «": "Delete folder “",
"Фон": "Background",
"выкл": "off",
"готово: ": "done: ",
"запуск: ": "run: ",
"импорт отменён": "import cancelled",
"импорт: ": "import: ",
"импорт: в файле не JSON": "import: file is not JSON",
"импорт: в файле нет списка кнопок (commands)": "import: no button list (commands) in file",
"импорт: диалог открытия недоступен": "import: open dialog unavailable",
"импорт: не тот файл": "import: wrong file",
"импорт: файл больше лимитов (": "import: file exceeds limits (",
"импорт: файл не JSON": "import: file is not JSON",
"история недоступна: ": "history unavailable: ",
"корень вкладки «": "tab root “",
"маски XXX": "XXX masks",
"модель сессии: ": "session model: ",
"модель: ": "model: ",
"не удалось скопировать": "copy failed",
"не удалось создать сессию": "could not create session",
"нейтральные названия": "neutral names",
"нельзя удалить последнюю вкладку": "cannot delete the last tab",
"остановлено пользователем": "stopped by user",
"ошибка прогона: ": "run error: ",
"ошибка: ": "error: ",
"память — НЕ сохраняется": "memory — NOT saved",
"папка · кнопок: ": "folder · buttons: ",
"по одной на строку: provider::model (напр. nous::deepseek/deepseek-v4.1-flash-1214) или просто id; пусто = все из gateway": "one per line: provider::model (e.g. nous::deepseek/deepseek-v4.1-flash-1214) or plain id; empty = all from gateway",
"показать": "show",
"сессия не создана": "session not created",
"скопировано: ": "copied: ",
"скрыть": "hide",
"список моделей с gateway недоступен (": "model list from gateway unavailable (",
"стандартный": "default",
"стоп: ": "stop: ",
"таймаут запроса (": "request timeout (",
"таймаут ожидания прогона": "run wait timeout",
"уже выполняется дождись конца": "already running, wait for it to finish",
"файл данных плагина (": "plugin data file (",
"хранилище недоступно — настройки не сохраняются": "storage unavailable — settings are not saved",
"шлюз не локальный: ключ уходит по сети": "gateway is not local: the key goes over the network",
"экспорт отменён": "export cancelled",
"экспорт: ": "export: ",
"экспорт: диалог сохранения недоступен": "export: save dialog unavailable",
"… показаны первые ": "… showing first ",
"…выбрать…": "…select…",
"↑ Импорт": "↑ Import",
"↑ Импортировать кнопки…": "↑ Import buttons…",
"↑ импортировано: кнопок ": "↑ imported: buttons ",
"→ SSE-тест: создаю временную сессию…": "→ SSE test: creating a temporary session…",
"→ запуск новой сессии: «": "→ starting new session: “",
"→ чат-сообщение в сессию ": "→ chat message to session ",
"↓ Экспорт": "↓ Export",
"↓ Экспортировать кнопки…": "↓ Export buttons…",
"↓ кнопки экспортированы в hermeditor-buttons.json (без ключа)": "↓ buttons exported to hermeditor-buttons.json (no key)",
"↓ кнопки экспортированы: ": "↓ buttons exported: ",
"↕ порядок кнопок изменён": "↕ button order changed",
"↺ Сбросить иконку": "↺ Reset icon",
"↺ иконка папки сброшена: «": "↺ folder icon reset: “",
"↻ История чата": "↻ Chat history",
"⎘ копия прежнего набора: ": "⎘ previous set backup: ",
"■ остановка прогона ": "■ stopping run ",
"▣ Создать папку…": "▣ New folder…",
"▶ Запустить": "▶ Run",
"● TEST: gateway доступен, сессий ": "● TEST: gateway ok, sessions ",
"● нажми TEST для проверки gateway": "● press TEST to check gateway",
"● панель запущена; хранилище: ": "● panel started; storage: ",
"● прогон ": "● run ",
"⚠ store.json не разобрался; исходный текст сохранён в ": "⚠ store.json could not be parsed; original text saved to ",
"⚠ шлюз указан не на локальном адресе — API-ключ уходит по сети; так делать только если доверяешь этому адресу": "⚠ gateway is not on a local address — the API key goes over the network; do this only if you trust that address",
"✎ Переименовать…": "✎ Rename…",
"✎ Редактировать…": "✎ Edit…",
"✎ кнопка обновлена: «": "✎ button updated: “",
"✓ SSE-тест: получено событий ": "✓ SSE test: events received ",
"✓ вкл": "✓ on",
"✓ ответ получен": "✓ response received",
"✓ прогон завершён": "✓ run finished",
"✗ SSE-тест: ": "✗ SSE test: ",
"✗ выкл": "✗ off",
"✗ диалог открытия файла недоступен: ": "✗ file open dialog unavailable: ",
"✗ диалог сохранения недоступен: ": "✗ save dialog unavailable: ",
"✗ иконка: ": "✗ icon: ",
"✗ не удалось скопировать (буфер недоступен)": "✗ copy failed (clipboard unavailable)",
"✗ экспорт не удался": "✗ export failed",
"➜ Переместить в…": "➜ Move to…",
"⟲ новая сессия чата: ": "⟲ new chat session: ",
"⧉ скопировано в буфер (": "⧉ copied to clipboard (",
"＋ Новая вкладка…": "＋ New tab…",
"＋ Новая кнопка…": "＋ New button…",
"＋ Новая папка…": "＋ New folder…",
"＋ вкладка добавлена: «": "＋ tab added: “",
"＋ кнопка добавлена: «": "＋ button added: “",
"＋ папка добавлена: «": "＋ folder added: “",
"🖼 Своя иконка (PNG, квадрат 64–128 px)…": "🖼 Custom icon (PNG, square 64–128 px)…",
"🖼 иконка папки: «": "🖼 folder icon: “",
"🗑 Удалить вкладку…": "🗑 Delete tab…",
"🗑 Удалить кнопку…": "🗑 Delete button…",
"🗑 Удалить папку…": "🗑 Delete folder…",
"🗑 вкладка удалена: «": "🗑 tab deleted: “",
"🗑 кнопка удалена": "🗑 button deleted",
"🗑 кнопка удалена: «": "🗑 button deleted: “",
"🗑 папка удалена: «": "🗑 folder deleted: “",
"Язык": "Language",
"Русский": "Русский",
"Язык интерфейса": "Interface language",
  "не принято прогоном": "not accepted by the run",
  "→ дополнение принято текущим прогоном": "→ follow-up accepted by the running task",
  "дополнение не принято (": "follow-up not accepted (",
  "), отправлю после ответа": "), will send after the answer",
  "дополнение отправлено": "follow-up sent",
  "дополнение в очереди": "follow-up queued",
  "→ дополнение в очереди — уйдёт следующим сообщением": "→ follow-up queued — it will be sent as the next message",
"Отправить в чат": "Send to chat",
"промпт в поле чата — отредактируй и отправь": "prompt is in the chat field — edit and send",
"→ промпт кнопки «": "→ button prompt moved to chat field: “",
"» перенесён в поле чата": "”",
"Добавить в чат": "Add to chat",
"промпт добавлен в поле чата": "prompt added to the chat field",
"» добавлен в поле чата": "” added to the chat field",
"Отправить в проект": "Send to project",
"ПКМ — отправить в проект или вставить на таймлайн; перетаскивание — в Premiere 27+": "Right-click: send to project or insert on the timeline; drag-and-drop requires Premiere 27+",
"Premiere API недоступен": "Premiere API is not available",
"✗ Premiere API недоступен": "✗ Premiere API is not available",
"нет активного проекта": "no active project",
"✗ нет активного проекта": "✗ no active project",
"не удалось импортировать изображение": "failed to import the image",
"✗ не удалось импортировать ": "✗ failed to import ",
"изображение отправлено в проект: ": "image sent to the project: ",
"→ изображение в проект: ": "→ image to project: ",
"✗ dragstart: нет dataTransfer": "✗ dragstart: no dataTransfer",
"→ dragstart: ": "→ dragstart: ",
"→ dragend: dropEffect=": "→ dragend: dropEffect=",
"в очереди…": "queued…",
"ждёт подтверждения…": "waiting for approval…",
"изображение в папке проекта ": "image is in the project bin ",
"→ картинка в папке проекта ": "→ image is in the project bin ",
"изображение уже есть в проекте: ": "image is already in the project: ",
"→ изображение уже есть в проекте: ": "→ image is already in the project: ",
"не удалось создать папку для картинок в проекте": "failed to create the image bin in the project",
"Папка в проекте": "Project bin",
"Папка в проекте Premiere для картинок из чата (внутри — подпапка pics)": "Premiere project bin for chat images (contains a pics subfolder)",
"Вставить на таймлайн": "Insert on timeline",
"нет активной секвенции": "no active sequence",
"✗ нет активной секвенции": "✗ no active sequence",
"не удалось прочитать позицию плейхеда": "failed to read the playhead position",
"✗ не удалось прочитать позицию плейхеда": "✗ failed to read the playhead position",
"не удалось найти изображение в проекте": "failed to find the image in the project",
"✗ не удалось найти изображение в проекте": "✗ failed to find the image in the project",
"все видеодорожки заняты в позиции плейхеда": "all video tracks are busy at the playhead",
"✗ нет свободной видеодорожки от плейхеда на ": "✗ no free video track from the playhead for ",
"изображение вставлено на таймлайн: ": "image inserted on the timeline: ",
"→ таймлайн: ": "→ timeline: ",
" с": " s",
"Копировать журнал": "Copy log",
"журнал пуст": "the log is empty",
"длина ": "length ",
"проверка по чтению не удалась": "readback check failed",
"Токены в контексте сессии": "Tokens in session context",
"сжато": "compressed",
"токены в контексте: появятся после следующего ответа": "context tokens: will appear after the next reply",
"токены в контексте сессии: ": "tokens in session context: ",
" (точно)": " (exact)",
" (≈ оценка)": " (≈ estimate)",
"было до автосжатия: ": "before auto-compression: ",
"⚡ автосжатие: контекст ": "⚡ auto-compression: context ",
" → пересчитываю после ответа": " → recalculating after the reply",
"контекст после автосжатия: ": "context after auto-compression: ",
"Автосжатие": "Auto-compression",
"пересчёт…": "recalculating…",
"контекст сжат автосжатием": "context compressed automatically"
}
};
var I18N_LANG = 'en';

var _i18nRev = null;
function _i18nReverse() {
  /* английское значение → русский ключ: чтобы T() понимал уже переведённые строки при смене языка */
  if (_i18nRev) return _i18nRev;
  _i18nRev = {};
  try {
    var en = HERMEDITOR_STRINGS.en || {};
    Object.keys(en).forEach(function (k) { _i18nRev[en[k]] = k; });
  } catch (e) { /* ignore */ }
  return _i18nRev;
}
function T(s) {
  try {
    var d = HERMEDITOR_STRINGS[I18N_LANG];
    if (d && Object.prototype.hasOwnProperty.call(d, s)) return d[s];
    if (I18N_LANG === 'ru') {
      var rev = _i18nReverse();
      if (Object.prototype.hasOwnProperty.call(rev, s)) return rev[s];
    }
  } catch (e) { /* ignore */ }
  return s;
}

/* язык по коду: 'en' | 'ru' (неизвестный → 'en') */
function normLang(v) { return v === 'ru' ? 'ru' : 'en'; }

/* перевод статических надписей index.html: текстовые узлы, placeholder, title */
function localizeDom(root) {
  try {
    if (!root) return;
    var d = HERMEDITOR_STRINGS[I18N_LANG] || {};
    var rev = _i18nReverse();
    var tr = function (s) {
      if (s === undefined || s === null) return s;
      var t = String(s).replace(/^\s+|\s+$/g, '');
      if (!t) return s;
      if (Object.prototype.hasOwnProperty.call(d, t)) return String(s).replace(t, d[t]);
      if (I18N_LANG === 'ru' && Object.prototype.hasOwnProperty.call(rev, t)) return String(s).replace(t, rev[t]);
      return s;
    };
    var walk = function (node) {
      if (!node) return;
      if (node.nodeType === 3) {
        if (node.__i18nOrig === undefined) node.__i18nOrig = node.nodeValue;
        var nv = tr(node.__i18nOrig);
        if (node.nodeValue !== nv) node.nodeValue = nv;
        return;
      }
      if (node.nodeType !== 1) return;
      try {
        if (node.getAttribute) {
          var attrs = ['placeholder', 'title'];
          for (var a = 0; a < attrs.length; a++) {
            var key = '__i18nOrig_' + attrs[a];
            var cur = node.getAttribute(attrs[a]);
            if (node[key] === undefined) node[key] = cur;
            var orig = node[key];
            if (orig) {
              var nv2 = tr(orig);
              if (cur !== nv2) node.setAttribute(attrs[a], nv2);
            }
          }
        }
      } catch (e) { /* ignore */ }
      var kids = node.childNodes;
      for (var i = 0; i < kids.length; i++) walk(kids[i]);
    };
    walk(root);
  } catch (e) { /* ignore */ }
}
