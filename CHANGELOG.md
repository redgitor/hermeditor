# Changelog — hermeditor

English | [Русский](CHANGELOG.ru.md)

All notable changes of the panel. Versions are in order, newest first.
Version format: `MAJOR.MINOR.PATCH`, dates — 2026.

## 1.3.1 — January 2, 2027

- **Context indicator in the chat header.** Shows the session context size: an exact value after a single call and an approximate `≈` value after a tool chain. During automatic compression it shows `⚡ compressed`; details are in the tooltip and log.
- **Rounded corners without clipped edges.** In Premiere, the right and bottom edges of every framed element looked cut off. Borders are now drawn with a filled outline and a nested inner fill; text fields and secondary surfaces have no outline. The design and custom button colours are preserved.

## 1.3.0 — December 27, 2026

- **Images in chat.** The panel shows pictures from Hermes replies: `MEDIA:<path>`, markdown images and desktop screenshot attachments. PNG is downscaled to the chat width (crisp, no pixel stairs), other formats are scaled. A file that cannot be read stays as a `MEDIA:…` line.
- **Right-click an image → "Send to project".** Imports into the `<Project bin>/pics` bin (default `hermeditor/pics`); folders are created automatically and re-sending the same picture does not create duplicates.
- **Right-click an image → "Insert on timeline".** Overwrites the image at the playhead on the first free video track (V1 → V2 → …): the track whose span under the image length has no clips; existing clips are neither shifted nor overwritten. If no track is free, a status message is shown and nothing changes.
- **Dragging an image with the mouse** into the Project panel or Timeline (HTML5 drag with a local file) — works in Premiere Pro 27.0 and newer.
- **"Project bin" setting** — name of the root project bin for pictures (default `hermeditor`, `pics` subfolder inside).
- **Step indicator in chat.** While a run is in progress the agent bubble shows the current tool and step time (`web_search… (3 с)`, `execute_code… (12 с)`); for tool-less replies a local timer ticks (`… (N с)`).
- **Run log:** right-click → **Copy log** copies the whole log to the clipboard; timeline insert entries show the playhead position as Premiere timecode (`HH:MM:SS`) and the clip length in seconds.
- **Chat ergonomics:** the input field height is remembered across restarts (and scales with the text size); both resize handles look and feel the same.
- **New manifest permission `fullAccess`** (reading images by path) — updating requires reinstalling via `install.cmd`.

## 1.2.0 — December 23, 2026

- **Follow-up while a request is running**: the chat field stays active while Hermes works — type an addition and send it without waiting. The text goes into the running task (an out-of-band user message for the agent, delivered after its current step without stopping the work); several follow-ups in a row are fine. If the run is already finishing and does not accept it, the message is queued and sent automatically as the next message after the answer.
- **"Send to chat"** in the button right-click menu: puts the button's prompt into the chat field and selects it — edit the text and send.
- **"Add to chat"** in the button right-click menu: appends the button's prompt to the text already in the field, on a new line (the selection is collapsed to the end). Lets you assemble one request from several buttons.
- In the chat, follow-ups are shown as plain user messages — Hermes' service wrapper around steer texts is stripped from history.

## 1.1.0 — December 20, 2026

Fixes and improvements after an independent code audit — a major pass over reliability, security, PNG pipeline, models, import/export and tooling.

- **Panel startup**: the endless 1.5 s redraw loop is gone; window-size tracking now stops once the panel is shown and its size is stable. A finite series of catch-up redraws (60/400/1200 ms) and show/focus reaction remain.
- **Gateway requests**: `fetch` with a 20 s timeout — a hung gateway no longer blocks the chat forever.
- **Storage**: if `store.json` is corrupted, the original text is saved to `store.json.broken-<date>.json` and the panel shows a warning (before, the file was silently overwritten with an empty one). The log is capped at 300 lines. History polling never overlaps and does not run while the panel is hidden.
- **Models**: the gateway list (`/api/model/options`) is now parsed properly — providers and their models, connected providers first. The `provider::model` format is supported (the gateway splits `::` itself); the old provider heuristic remains only for entries without `::`. The list is capped at 400 items with a hint.
- **Button set import**: custom icons (`iconImg`) and background colour (`bg`) are preserved — they were lost before; before replacing, an automatic copy of the previous set is made (`buttons-backup-<date>.json` in the plugin data folder — import it back with the same "Import"); generous limits: 3000 buttons, 60 tabs, 500 folders, 8 MB per icon.
- **PNG icons**: the own codec learned palette PNGs (type 3, 1/2/4/8-bit, tRNS) and compression — deflate with fixed Huffman codes and per-row filter selection; a 64×64 icon takes ~3 KB instead of 16 KB. 16 % rounding is added only when the source corners are opaque.
- **i18n**: UI strings moved to `strings.js` (`T('...')`), static labels are translated by `localizeDom()`. English dictionary is complete (222 strings), Russian works by key; `T()` understands already translated strings when switching languages back and forth.
- **English UI and language selector** in settings ("Language" → English / Русский). English is the default; the choice is saved (`lang`) and applied immediately without restarting the panel. Every string is translated: buttons, menus, button editor, settings, tooltips, log, chat, error messages; default tabs are General / Client 1–3 in English and show as «Общие» / «Клиент 1–3» in Russian.
- **Models without runtime guessing**: old values without `provider::` are migrated once at load (`deepseek/...` → `nous::deepseek/...`, `Qwen4...` → `llamacpp::Qwen4...`) and saved; the manual list in settings is normalized on read. The heuristic remains only in the migration.
- **API key hidden**: the settings field shows dots by default, with a "show" / "hide" button next to the label; typing and saving work while revealed (`-webkit-text-security`, which does not work in UXP, is no longer used).
- **Gateway warning**: if "Gateway" is not `127.0.0.1`/`localhost`, the panel writes to the log and status that the API key goes over the network.
- **Codec moved to `png.js`** (pure JS, no DOM; `index.js` is 2081 lines instead of 2419); included in `index.html` before `index.js`, in the bundle and in the installer.
- **Automated tests** of the PNG codec (11 checks: encode/decode 1:1, compression, decompression, garbage → null, rounding by corner opacity, palette PNG-4 and PNG-8, downscaling) — in the project sources.
- **Linter** (in the project sources): syntax check, ban on `console.*`, `debugger`, `eval`, `new Function`, `document.write`, script load order, version cross-check across files, translation completeness.
- **Cleanup**: dead code removed (`setSess`, `.chat-model`, `.sess-val`, `.msym` CSS classes), double `applyIconSize` call; the "gateway: …" header line is now updated by TEST; `release.py` cross-checks the version in manifest, `index.js`, README and CHANGELOG (and ships `strings.js`).
- README updated: bundle contents, `provider::model` format, limitations section.
- **License — GNU GPL v3.0**: the `LICENSE` text is included in the archive, README has a "License" section; source code — https://github.com/redgitor/hermeditor
- Documentation in two languages: `README.md` / `README.ru.md` and `CHANGELOG.md` / `CHANGELOG.ru.md` (English is the primary README).
- **Plugin id**: now `com.redgitor.hermeditor`, the install folder is `com.redgitor.hermeditor_<version>`; the installer migrates settings from the previous id and removes the old registration.

## 1.0.1 — December 20, 2026

- **README**: the empty file replaced by a full user guide — requirements, installation (installer / manual / .ccx), first run step by step, usage (tabs, folders, buttons, chat, model, search, views, log, privacy, custom icons, background, icon size, text scale, export/import), where data lives, updating, troubleshooting table, bundle contents.

## 1.0.0 — December 20, 2026

First major release: new design, custom PNG icons and UXP behaviour cleanup.

- **New design (variant B)**: background `#1f1f1f`, header `#262626`, cards `#2a2a2a`, accent `#1473e6`, 4–5 px rounding; all service icons (eye, gear, search, list/tiles, send, stop, chevrons) are PNG files.
- **Custom PNG icons** for buttons and folders: the picked image is downscaled to 64×64 with area averaging and 16 % rounded corners; the PNG decoder/encoder is written in pure JS because canvas methods (`drawImage`/`toDataURL`) are unavailable in UXP.
- **Icon size** in settings: 16–64 px, recalculated as whole pixels for the text scale.
- **Button background**: palette of 8 swatches, preview and colour label + custom HEX field.
- **Buttons on panel start**: rendering no longer crashes on `textarea.value = null` in UXP (fields are read via safe `fieldVal`), startup errors are shown in the panel, and a catch-up redraw runs after the panel appears.
- **Model after restart**: the saved choice is read before the model list loads, the button label no longer lies "Default model".
- **Context menu**: input fields under the menu are temporarily hidden — UXP paints native fields above layers.
- **Fractional pixels**: all element sizes are multiples of 10 px so borders and icons are not clipped at 100–150 % scale; `crisp()` rounds both width and height.
- Minor fixes: Stop button in the chat, resizable chat input, privacy mode 2 replaces prompt text with "Prompt text" in long mode, search and tabs per the mockup.

## 0.9.7 — December 20, 2026

- **Header plate is bigger** — matches the header height: 32 px (asset 111×32, 1:1), the header is more compact (padding 4 px), the plate sticks out slightly, version on the right.

## 0.9.6 — December 20, 2026

- **Header plate without pixels**: the image was 360×104 and UXP downscaled it to 90×26 without smoothing. Now the asset is exactly 90×26 px and shown 1:1 (26 px high, not scaled).
- **"Task" field** in the button editor is finally resizable/growing: in a flex column `flex: 1` squeezed it to 64 px — now `flex: none`, height 150 px and auto-grow with text.

## 0.9.5 — December 20, 2026

- **"Task" field in the button editor** is tall now (150 px by default) and grows automatically with text; a drag handle appeared below it — drag with the mouse to see more text.

## 0.9.4 — December 20, 2026

- **Search and chat fields no longer show through the editor window**: in UXP input fields are painted above modal windows. Now, while any modal is open, the panel background is hidden (`body.modal-open`) and restored on close.

## 0.9.3 — December 20, 2026

- **API key field** — explicit height (4 rows) and long-key wrapping: UXP ignores the `rows` attribute on textarea, so the field stayed one line and the key was clipped.

## 0.9.2 — December 20, 2026

- **Modal backdrop is opaque**: the backdrop used to be semi-transparent and the plugin UI (search, buttons) showed through under "Edit button" / "Settings" — now the background is solid and covers everything.

## 0.9.1 — December 20, 2026

- **Header plate fixed**: the bright neon word HERMEDITOR used to fall out of the mask (stayed transparent) and looked dark — now the plate is rendered as a whole.
- **Buttons visible right on start**: the panel catches the moment it is actually shown (watches the window size) and redraws the list — no more switching tabs.
- **Hint about custom icon size** in the button editor: "PNG, square · best 64×64 or 128×128 px"; in the folder menu — "Custom icon (PNG, square 64–128 px)…".

## 0.9.0 — December 20, 2026

- **Header logo plate** (from the source with the stone: background removed, rounded corners), 26 px high.
- **Built-in PNG icon set expanded to 79**: added player (pause, record, rewind, forward, loop), audio (volume, mute, mic, headphones, wave), editing (film, clapper, crop, zoom-in, zoom-out, rotate, flip, palette, sun, contrast, wand, fx, speed), timeline (timeline, keyframe, bookmark, flag, tag), layers/files (layers, link, folder-open, file, cloud, upload, download), UI (eye, lock, bell, info, warning, question, arrow-left, arrow-right, undo, redo, paste, sliders, funnel, text, subtitle, image, robot, sparkles).
- **API key field — 4 rows**: a long key is fully visible at 130 % text scale.

## 0.8.0 — December 20, 2026

- **Icons are PNG pictures instead of font glyphs**: built-in set of 26 square icons (play, stop, folder, edit, list, grid, plus, cross, check, trash, save, copy, search, scissors, refresh, star, heart, clock, chat, video, music, dot, up, down, bolt, gear). Old buttons with symbols (▶, ☰, ⚙…) show the new PNG icons automatically.
- **Custom PNG icon** for a button (button editor: "…choose PNG…" / "Reset") and for a folder (right-click → "Custom icon (PNG)…"). Proportions are kept: the picture fits a square frame without stretching. The icon is stored inside the button/folder (data URL) — travels with `hermeditor-buttons.json`.
- **Header logo** — solid word HERMEDITOR with violet→cyan gradient (Bahnschrift SemiBold font) next to the icon.
- The "Custom symbol" field was removed from the editor; the installer and `.ccx` copy `assets` entirely including `assets/icons`.

## 0.7.0 — December 20, 2026

- **Full logo in the header** (icon + word HERMEDITOR) instead of a small icon; version on its right.
- **Watermark removed** from the empty button list.
- **Authorship**: at the bottom of settings — "hermeditor · by redgitor"; `author` in the manifest; a signature at the very bottom of README and CHANGELOG.
- Removed the double initialization when the panel opens.

## 0.6.9 — December 20, 2026

- **Watermark — clean outline**: previously the insides of the stripes were filled (the fill brightness fell into the threshold); now only the lines are taken (white top-hat by luminance), the middle of the stripes and the bubble is transparent.

## 0.6.8 — December 20, 2026

- **Buttons can be dragged into a folder**: drag a button onto a folder card — it highlights and the button moves inside. Inside an open folder drag a button onto the "← Tab" row — the button leaves the folder to the root.
- **Folder icon** — now a folder glyph (solid, blue) in list and tiles, instead of the `▣` symbol.
- **Watermark** — monochrome logo outline (transparent inside), 22 % opacity.

## 0.6.7 — December 20, 2026

- **Cleaner icon and logo**: the light halo on the sides is gone (the edge is built with an even rounded mask, the source is taken with a margin from the edge).
- **Watermark became visible**: instead of a dark square in the empty list — a neon logo from the light version of the source, 32 % opacity, 84 px size.

## 0.6.6 — December 20, 2026

- **Panel logo** (chat bubble with a wing):
  - plugin icon in Premiere's panel list (Window → Extensions) — takes no space inside the panel;
  - small 18 px icon in the header left of the version;
  - 24 px glyph near the "Settings" title;
  - faint watermark in an empty button list / empty folder / empty search.
- The `assets` folder (icon and logo) was added to the bundle — the installer and .ccx copy it together with the plugin.

## 0.6.5 — December 20, 2026

- **Default tabs are now**: "General", "Client 1", "Client 2", "Client 3" (previously a single "General"). Tabs are renamed and deleted via right-click; there are no default buttons — they are created manually via right-click.
- Technical changes for the public build (internal identifiers without names); behaviour unchanged.

## 0.6.4 — December 18, 2026

- **Second privacy mode** — the eye button now cycles: off → "XXX masks" → "neutral names" → off. In "neutral names" tabs show as "Tab 1", "Tab 2"…, buttons as "Button 1", "Button 2"…, folders as "Folder 1", "Folder 2"… (the number is the position), while chat and log stay visible. The same neutral labels are used in settings, folder breadcrumbs, the "Move to…" menu and delete confirmations.

## 0.6.3 — December 18, 2026

- **Buttons can be dragged with the mouse** — reorder them inside a tab or folder (hold and drag a button onto another one, the order is saved). Clicking a button still runs it.

## 0.6.2 — December 18, 2026

- **Fields in dialogs (new folder, button, etc.) are readable now**: the modal window is no longer a flex column (UXP squeezed fields inside it), and all single-line fields are made exactly like the working chat field (same class and 2-row height, no min-height crutches).
- **Buttons appear right on panel start** — before they could stay unrendered until tabs were switched or the panel was toggled; a catch-up redraw after the panel appears was added.

## 0.6.1 — December 18, 2026

- **Input fields in the new/edit button dialog (and other single-line fields) got a normal height and their text is readable**: in UXP a `textarea` with `rows="1"` clips its inner text area to one line — all such fields were switched to `rows="2"` (search, Gateway, API key, button name, custom symbol, dialog field).

## 0.6.0 — December 18, 2026

- **Button editor is a popup window now.** "New button…" and "Edit…" via right-click open a window over the panel — settings are not opened (the editor used to appear at the bottom of the settings page).
- **Settings show disabled buttons only**: working buttons are edited via right-click in a tab, while disabled ones stay in settings (can be enabled/deleted); the "＋ Add button" button was removed — a new button is created via right-click on an empty spot.
- **All input fields show their text in full**: button name and "custom symbol" in the editor became single-line textareas (text was clipped before), the field in modals is no longer squeezed.
- **Modal windows are centered in the panel** (new folder dialog, name prompt, confirmations and the editor). The window used to stick to the top — UXP does not support CSS `inset`.

## 0.5.14 — December 18, 2026

- In settings the **"Models (list)"** label is now above the field, and the field itself spans the full panel width (the label used to sit on the left and narrow the field).

## 0.5.13 — December 18, 2026

- **Gateway** and **API key** fields in settings got a normal size and their text is fully visible (switched to single-line text blocks like search and chat — plain `<input>` in Premiere clips text vertically).
- The **"Chat session"** row was removed from settings.

## 0.5.12 — December 18, 2026

- The eye glyph is centered in its button: icon buttons in the header now center their content with flex (the eye used a manual `vertical-align: -2px` shift that sat it above the center), the glyph itself is block-level with `line-height: 1`.

## 0.5.11 — December 18, 2026

- **Copying from the chat via right-click now works in Premiere**: the `clipboard: readAndWrite` permission was added to the manifest, and copying uses the UXP standard `navigator.clipboard.setContent({ "text/plain": ... })` (before, a non-existent `require('uxp').clipboard` was called — hence "clipboard unavailable" in the log).
- The "Select all chat text" item was removed from the menu — text selection in UXP panels is not supported by the engine. To copy, right-click a message: "Copy message" / "Copy whole chat".

## 0.5.10 — December 18, 2026

- **Right-click menus open at the cursor** (in the chat — above the message): in Premiere `window.innerWidth/innerHeight` can be empty, which broke coordinate clamping and threw the menu into the top corner. Now sizes have fallbacks, and if the mouse coordinates are missing entirely — the menu opens at the element itself (above it for the chat).
- **The session reset button ↻ is no longer clipped** on the right: the model picker is wrapped so it always shrinks to the panel width.
- Chat copying switched to the UXP standard clipboard (`require('uxp').clipboard`) — "Copy message" / "Copy whole chat" via right-click should work in Premiere. Mouse text selection in UXP panels is unfortunately not supported by the engine — an Adobe limitation, not the panel's.

## 0.5.9 — December 18, 2026

- The privacy mode glyph is the ready system eye glyph from the Windows **Segoe MDL2 Assets** font (E7B3): a neat outline eye with a pupil instead of homemade CSS shapes. Scales with the text.

## 0.5.8 — December 18, 2026

- The privacy mode glyph was redrawn: an even schematic "almond" eye (two eyelid arcs meeting at the corners) with a centered pupil instead of a crooked oval.

## 0.5.7 — December 18, 2026

- The session reset button in the chat row is now just a **↻** glyph (with a tooltip) instead of a wide text button: the model picker takes the whole row and long model names are fully visible.

## 0.5.6 — December 18, 2026

- **Text scale now scales the elements too**: when increased (110–150 %) tiles, icons, buttons, fields and paddings grow proportionally with the text — text in tiles is no longer clipped and looks neat.
- The privacy mode glyph is a **schematic eye** (outline icon instead of an emoji), in the header and in settings.

## 0.5.5 — December 18, 2026

- **Text scale**: settings (⚙) got a UI text size selector — 100% (as before), 110%, 120%, 130%, 140%, 150%. All panel text scales (buttons, chat, log, settings), the choice is remembered.
- **The chat row got simpler**: the session id was removed — the model picker now takes almost the whole width and the model name is fully visible, with the "↻ reset session" button next to it. The session id moved to settings (the "Chat session" row).
- The privacy mode glyph is now an **eye** (👁).

## 0.5.4 — December 18, 2026

- **Button set export and import always ask for a file now**: export opens a "where to save" dialog, import — a "which file to open" dialog. Before, the dialog could fail to appear in Premiere (the manifest lacked the user file picker permission) — now the permission is granted. If the dialog is still unavailable, the panel logs it and does not save silently.
- **Right-click menus open at the cursor** (above the cursor in the chat) instead of the panel's top corner.

## 0.5.3 — December 18, 2026

- **The installer became universal**: the one-time migration from the old plugin id was removed (it was needed only to move from 0.4.x). Now `install.cmd` simply installs hermeditor: checks that Premiere is closed, removes the previous hermeditor version, copies files and registers the plugin in Premiere. Settings (buttons, tabs, key, model list) live in the user profile and survive updates by themselves.

## 0.5.2 — December 18, 2026

- Settings (⚙) got a **"Button set"** section: **↓ Export** saves buttons, tabs and folders to `hermeditor-buttons.json` (without the API key, model list and session), **↑ Import** loads such a file (with confirmation; replaces buttons, tabs and folders while settings stay yours). The same items are in the right-click menu on an empty spot of the button list.
- A user with clean settings sees a single tab **"General"** (client names used to be baked into the defaults).

## 0.5.1 — December 18, 2026

- **`install.cmd` installer** included: unpack the archive, close Premiere, run `install.cmd` and confirm UAC — the plugin installs itself into the UXP system folder, registers in Premiere and migrates settings of the old version. No more copying files by hand.
- The other installation methods (manual and .ccx) remain in README in case the installer fails.

## 0.5.0 — December 17, 2026

- The plugin is officially called **hermeditor**: the panel name in Premiere's menu (Window → Extensions → hermeditor) and in the manifest is `hermeditor`, the plugin id is `com.hermeditor.ai-action-panel`.
- The plugin folder now carries the real version: `com.hermeditor.ai-action-panel_<version>` (previously an old id with an eternal `_0.1.0` suffix).
- **Updating from 0.4.x:** the settings file `PluginData\store.json` is moved from the storage folder
  of the old plugin id to `com.hermeditor.ai-action-panel` — then buttons, key and model list
  are preserved. The old plugin folder is deleted. Details in README.
- The project switched to git: all changes are committed, version history lives in tags (`v0.4.1`, `v0.5.0`, …).

## 0.4.1 — December 15, 2026

- **Line breaks in the chat are displayed properly** — answers and messages are no longer a wall of text: paragraphs, lists and blank lines are visible just like in Hermes.
- **Chat text can be selected and copied**: select with the mouse as usual, and right-click on a message gives "Copy message", "Copy whole chat" and "Select all chat text".

## 0.4.0 — December 15, 2026

**Tabs and folders, right-click controls.**

- Tabs can now be **renamed, added and deleted** — right-click a tab → "Rename…", "Delete tab…", "New tab…". A **＋** button for quick adding appeared next to the tabs.
- Inside tabs you can create **folders**: right-click an empty spot of the list → "New folder…". A folder is shown as a card with the number of buttons; click opens its content, a "← Tab / Folder" crumb at the top returns back.
- Buttons move into folders and between tabs: right-click a button → **"Move to…"**.
- Right-click a folder: "Open", "Rename…", "Delete folder…" (its buttons do not disappear, they stay in the tab root), "New folder…".
- Right-click a button: "Run", "Edit…", "Move to…", "Delete button…". Right-click an empty spot: "New button…", "New folder…".
- The chat became more compact: session, model picker and reset button in one row. In a short panel the run log starts collapsed so buttons and chat have enough room.

## 0.3.2 — December 15, 2026

- **Fixed overlapping messages in the chat** when answers streamed while a button was edited in parallel: text no longer runs over itself, and normal scrolling appeared.
- **Chat height can be changed with the mouse**: drag the bar above the "session …" row (or the row itself). The height is remembered.
- **The chat refreshes itself** every few seconds: if desktop Hermes writes to the same session, its messages and answers appear in the panel without switching tabs.

## 0.3.1 — December 15, 2026

- **Settings no longer reset after an update or restart**: buttons, API key, model list, selected model, tab and chat session are stored in `store.json` in the plugin data folder.
- On panel start the log says where settings are stored.

## 0.3.0 — December 15, 2026

- **The chat moved from its own tab right into the buttons window** — it now sits under the button list and above the run log, always in sight. The "Buttons / Chat" switch was removed.
- Pressing a button: the result is shown in the chat, and you can **keep writing** in the same session — the dialogue is not lost.

## 0.2.7 — December 15, 2026

- **Service noise** (skill JSON and tool results) no longer gets into the chat — only user messages and model answers are shown.
- Added a **stop button** (red ■ next to send): you can interrupt long model thinking.

## 0.2.6 — December 11, 2026

- The model list **stopped duplicating** — each model is shown once.
- The **button search** field now shows text as clearly as the chat field (text was clipped before).
- **Model picker moved from settings to the chat window** — right above the input field.

## 0.2.5 — December 11, 2026

- **"No answer" fixed**: the model is now applied together with its provider (local — to the local server, cloud — to Nous). Before, a local model tried to go to the cloud and got a 404 error.
- Duplicate messages caused by server retries after that error are gone too.

## 0.2.4 — December 11, 2026

- **Fixed chat duplicates and "hanging" answers**: sending is a single request, the answer is pulled from the session history and appears within 90 seconds.
- Input text enlarged (13 px) and readable without clipping.
- If Hermes does not return a model list, a hint appears in the log — the list can be filled manually.

## 0.2.3 — December 11, 2026

- Input fields returned to **plain text fields** (the contenteditable experiment did not work in Premiere — the field did not activate with the mouse).
- Enter in the chat sends the message and does not insert an extra line break.

## 0.2.2 — December 11, 2026

- Settings got a **model list**: one model per line. Filled — the dropdown shows only those; empty — all available.
- The selected model applies to the chat and buttons.

## 0.2.1 — December 11, 2026

- **Fixed connection TEST in Premiere**: the manifest network permission is set as the string `"domains": "all"` (Premiere did not accept an array).
- Input fields became taller and more contrasty.

## 0.2.0 — December 11, 2026

- **UI reworked for Premiere (UXP)**: pill buttons replaced with own elements, the grid with flexible layout, emojis with neat glyphs plus the ability to insert a custom symbol.
- The panel header shows the **version**.

## 0.1.0 — December 10, 2026

- First build of the panel: list of command buttons, search, chat, run log, settings, privacy mode (XXX for screenshots), TEST/SSE diagnostics.

---

hermeditor · by redgitor · [github.com/redgitor/hermeditor](https://github.com/redgitor/hermeditor)
