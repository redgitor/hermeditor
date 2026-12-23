# hermeditor — prompt buttons and Hermes chat panel for Adobe Premiere Pro

English | [Русский](README.ru.md)

![hermeditor](docs/logo.png)

A local UXP panel for Premiere Pro: task buttons and a chat send your request to a local
**Hermes** agent (via its gateway) and Hermes does the work — including driving Premiere
itself through the `premiere-pro` MCP. No internet needed, everything runs on your machine.

Version in this bundle — **1.2.0** (shown in the top-left corner of the panel).
What's new — in [`CHANGELOG.md`](CHANGELOG.md).

![hermeditor panel: buttons, the Send to chat menu and a chat with Hermes](docs/screenshot.png)

*Buttons and the "Send to chat" menu — and the chat with Hermes in the same window.*

---

## Requirements

1. **Adobe Premiere Pro** (manifest declares minimum 25.6; tested on 26.5).
2. **Hermes Agent** on the same computer:
   - local gateway enabled (`api_server`, default `http://127.0.0.1:1862`);
   - `.env` of Hermes (`C:\Users\<Name>\AppData\Local\hermes\.env`) has `API_SERVER_KEY=...`
     — the panel sends it in the `Authorization` header;
   - for controlling Premiere, Hermes needs the `premiere-pro` MCP connected
     (the panel itself only forwards the task to Hermes).
3. Administrator rights — only to put the plugin files into Adobe's system folder.

---

## Installation (first time)

The bundle (`hermeditor-1.2.0.7z`) contains:

| File | What it is |
|---|---|
| `install.cmd`, `install.ps1` | installer — double-click `install.cmd` |
| `manifest.json`, `index.html`, `styles.css`, `strings.js`, `png.js`, `index.js` | the plugin itself — 6 files |
| `assets\` | logo and UI PNG icons |
| `hermeditor-1.2.0.ccx` | the same plugin as a single package for ZXP/UXP installers |
| `README.md`, `README.ru.md`, `CHANGELOG.md`, `CHANGELOG.ru.md`, `LICENSE` | this guide (EN/RU), changelog (EN/RU) and the GPL-3.0 license text |

### Option 1 — installer (recommended)

1. Unpack the archive into any folder (files must sit next to each other).
2. Close Premiere Pro.
3. Run **`install.cmd`** and click "Yes" in the UAC prompt.
4. The installer does the rest:
   - checks that Premiere is closed (if not, asks to close it and exit);
   - removes the previous hermeditor version if installed;
   - copies the plugin files and `assets` into
     `C:\Program Files\Common Files\Adobe\UXP\Plugins\External\com.redgitor.hermeditor_<version>`;
   - registers the plugin in Premiere (`PluginsInfo\premierepro.json`);
   - migrates settings of the previous version (buttons, key, model list) if the new one has none yet.
5. Start Premiere Pro and open the panel: **Window → Extensions → hermeditor**.

### Option 2 — manual (if the installer fails)

1. Close Premiere Pro.
2. Create the folder:
   ```
   C:\Program Files\Common Files\Adobe\UXP\Plugins\External\com.redgitor.hermeditor_1.2.0
   ```
   (writing to `Program Files` needs administrator confirmation).
3. Copy `manifest.json`, `index.html`, `styles.css`, `strings.js`, `png.js`, `index.js` and the `assets` folder there.
4. Start Premiere Pro and open the panel: **Window → Extensions → hermeditor**.

> The folder name is `com.redgitor.hermeditor_<version>`, the suffix matches the plugin
> version. When updating manually, delete the old folder, put the new one in its place,
> restart Premiere. The version is also shown in the panel header.

### Option 3 — via .ccx package

1. Close Premiere Pro.
2. Open `hermeditor-1.2.0.ccx` with a UXP package installer (e.g. ZXP/UXP Installer
   by AEScripts).
3. Start Premiere Pro and open the panel: **Window → Extensions → hermeditor**.

If the panel does not appear after installing the .ccx (installers sometimes put files into
the user folder while Premiere looks in the system one), copy the files into the system
folder using option 2 — the .ccx is just a zip archive with these files.

---

## First run — step by step

1. **Open the panel**: Premiere → **Window → Extensions → hermeditor**.
   You can dock it anywhere or keep it as a floating window.
2. **Test the connection to Hermes.** Press **TEST** in the diagnostics row — the indicator
   should turn green and a line like "gateway ok: N sessions" should appear.
   If not, do step 3 first and press TEST again.
3. **Settings** (gear button in the top-right corner of the panel):
   - **Gateway** — local Hermes address: `http://127.0.0.1:1862` (pre-filled);
   - **API key** — the `API_SERVER_KEY` value from `C:\Users\<Name>\AppData\Local\hermes\.env`
     (whole, without quotes). The field shows the key as dots; the "show" / "hide" button next
     to the label reveals it for editing. If "Gateway" is not a local address, the panel warns
     that the key goes over the network;
   - **Models (list)** — which models to show in the chat model picker: one per line.
     Empty — the panel asks Hermes for the list (all models of its connected providers; that
     can be several hundred, so the list is capped at the first 400 — add the ones you need
     manually). Line format: `provider::model` — the provider is passed as is, the model goes
     to the gateway together with it (`::` is parsed by the gateway itself). Examples:
     ```
     nous::deepseek/deepseek-v4.1-flash-1214
     openrouter::anthropic/claude-haiku-5.5
     llamacpp::Qwen4-35B-A3B-UD-IQ4_XS
     ```
     A plain id without `::` (legacy format) still works: vendor-prefixed names (`openai/…`,
     `deepseek/…`) map to `nous`, short names without `/` map to `llamacpp`; for other
     providers use `provider::model`.
   - **Language** — English (default) or Русский; switches instantly, no restart needed, and
     applies to the whole UI including default tab names ("General" ↔ "Общие");
   - the same page has **Text scale** (100–150 %), **Icon size** (16–64 px),
     **Button set** (export/import) and the list of **disabled** buttons (to enable or edit).
     Enabled buttons live in tabs and are edited via right-click on a button.
4. **Pick a model** in the list above the chat: "Default model" (as configured in Hermes)
   or a specific one from the list.
5. **Try a button**: pick a tab, click your button (or type "do …" in the chat) — the task
   goes to Hermes, progress is shown in the log at the bottom, the answer appears in the chat.

There are no buttons out of the box — create your own: **right-click an empty spot in the
button list → "＋ New button…"** (same menu: "New folder…", export/import of the set).

---

## Using the panel

- **Tabs** — groups of buttons (e.g. per client). **Right-click a tab**: rename, delete
  (with its buttons and folders), create new. The **＋** button at the end of the tab list
  does the same. Default tabs: "General" and "Client 1…3".
- **Folders** inside a tab. **Right-click an empty spot** → "New folder…".
  Click a folder to open it; the "← Tab" crumb returns back. Buttons can be dragged into a
  folder and back. **Right-click a folder**: open, rename, change icon, delete (buttons stay
  in the tab).
- **Button** — click runs the task: a Hermes session is created, the answer appears in the chat.
  **Right-click a button**: run, **Send to chat** (puts the prompt into the chat field, selected —
  edit it and send), **Add to chat** (appends the prompt on a new line to what is already in the
  field — assemble one request from several buttons), edit, move to a folder or another tab, delete.
  In the button editor: name, task text (the field can be dragged by the corner), icon from
  the built-in PNG set or a **custom PNG** (square), background colour (8 swatches or own HEX),
  enabled/disabled.
- **Chat** (under the buttons): pick a model, type a message and press ▶ (Enter also sends);
  **■** stops a running request; **↻** starts a new session; the chat height can be dragged
  with the handle bar above the chat. The chat pulls new messages by itself if desktop Hermes
  writes to the same session.
- **Follow-up while a request is running**: the field stays active while Hermes works — type an
  addition and send it without waiting. The text goes into the current run as an out-of-band user
  message (the agent gets it after its current step, without stopping the task); several
  follow-ups in a row are fine. If the run is already finishing, the message is queued and sent
  as the next one after the answer.
- **Search** — the field above the button list: searches names and task texts across all tabs.
- **View** — buttons right of the search: list or square tiles.
- **Run log** — at the bottom: what is happening (send, run, errors); collapsible.
- **Eye** in the header — privacy mode: off → name masks → neutral names ("Button N",
  "Folder N", "Tab N"; prompt text becomes "Prompt text"). Display only — data is untouched,
  handy for screenshots and screen recordings.
- **Icon palette** in the editor + custom PNG icons: the chosen picture is downscaled to
  64×64 with area averaging; 16 % rounded corners are added automatically only when the
  source corners are opaque (an icon that is already rounded is not rounded twice).
  Button and folder icon size — in settings (16–64 px).
- **Button set**: settings "Export" / "Import" — saves buttons, tabs and folders into
  `hermeditor-buttons.json` without the API key, model list or session (backup, moving to
  another computer, sharing with a colleague). Import replaces buttons/tabs/folders (asks
  for confirmation) and keeps the rest of your settings.

---

## Where the data lives

Buttons, tabs, folders, the key, the selected model, icon size and text scale are stored in
`store.json` in the plugin data folder:
`C:\Users\<Name>\AppData\Roaming\Adobe\UXP\PluginsStorage\PPRO\26\External\com.redgitor.hermeditor\PluginData\store.json`
and survive updates and Premiere restarts. **The API key is stored in this file as plain
text** — just like in Hermes' `.env`: the file is local, do not share it.

---

## Updating

1. Close Premiere Pro.
2. **Easiest** — unpack the new archive and run `install.cmd`: the installer removes the
   previous version, installs the new one and registers it (settings in `store.json` are kept).
3. Or manually: replace the files and the `assets` folder inside the plugin folder with the
   new version, rename the folder to `_<new version>` and fix the path in
   `PluginsInfo\premierepro.json`.
4. Start Premiere Pro. Buttons, tabs, folders, key and model list are preserved.
   The panel header must show the new version.

To roll back, simply install the previous archive again.

---

## Limitations

- UXP has no canvas methods (`drawImage`, `toDataURL`) — icon downscaling and rounding are
  implemented in pure JS (own PNG codec: 8-bit PNGs, palette PNG-4/PNG-8, deflate compression).
- UI languages are Russian and English (English by default); strings live in `strings.js`
  next to the other plugin files: Russian text is the key, the English dictionary
  `HERMEDITOR_STRINGS.en` is complete. A new language is added there plus an entry in the
  language selector.
- The minimum Premiere version in the manifest (25.6) is the manifest format's lower bound,
  not a tested fact; testing was done on 26.5.

---

## Troubleshooting

| Symptom | What to check |
|---|---|
| **TEST** says `Failed to fetch` / no connection | Is Hermes running? Is the gateway enabled? Does the port in "Gateway" match Hermes' port (usually 1862)? |
| **TEST** says `Invalid gateway API key` (401) | The key in the panel settings must match `API_SERVER_KEY` in Hermes' `.env`. Copy it again, without spaces and quotes. |
| Button clicked, nothing changed in Premiere | The panel forwards the task, Hermes acts. Check that the `premiere-pro` MCP is connected and working in Hermes — see the log at the bottom. |
| Chat shows the template phrase "Your request was not processed…" | The Hermes turn failed. Most often the model belongs to another provider: pick the model again in the list above the chat. |
| Model list in the chat is empty | Add model ids manually in "Models (list)" in settings and go back to the buttons. |
| Panel did not appear after installing the .ccx | The installer put files into the user folder — copy the files into the system folder (option 2) and restart Premiere. |
| Panel exists but is not in Window → Extensions | Make sure the files are in `...\UXP\Plugins\External\com.redgitor.hermeditor_<version>\` and `manifest.json` is there; restart Premiere. |
| Empty panel on start / "Error: …" text | The panel now shows the error text — send it to the channel and we'll look into it. |
| Typing does not work in the input field | Click inside the field; if focus does not stick — drag the panel or restart Premiere. |

---

## License

hermeditor is distributed under the **GNU General Public License v3.0** (GPL-3.0) — see the
`LICENSE` file in this bundle. You may use, study, modify and redistribute the program;
derivative works must be distributed under the same license with source code available.
The program comes "as is", without warranty.

Source code: https://github.com/redgitor/hermeditor

---

hermeditor · by redgitor · [github.com/redgitor/hermeditor](https://github.com/redgitor/hermeditor)
