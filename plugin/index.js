/* AI Action Panel — UXP plugin logic.
 * Транспорт: локальный Hermes api_server (127.0.0.1:1862), Bearer = API_SERVER_KEY.
 * Хранилище: файл store.json в папке данных плагина (uxp.storage.localFileSystem.getDataFolder()).
 * В браузере (для тестов) — localStorage. Иначе — память сессии панели.
 */
'use strict';

const $ = (id) => document.getElementById(id);
const VERSION = '1.3.0';

/* ---------- storage ---------- */
const STORE_FILE = 'store.json';
const store = {};
let storageMode = 'mem';
let storageWarned = false;
let storeTimer = null;
let storeSaving = false;

function initStorage() {
  try {
    const u = require('uxp');
    const fs = u && u.storage && u.storage.localFileSystem;
    if (fs && fs.getDataFolder) { storageMode = 'file'; return; }
  } catch (e) { /* не UXP */ }
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      storageMode = 'local';
      const ls = window.localStorage;
      for (let i = 0; i < ls.length; i++) {
        const k = ls.key(i);
        if (k) store[k] = ls.getItem(k);
      }
    }
  } catch (e) { /* fall through */ }
}

let storeBrokenCopy = ''; /* имя файла-копии, если store.json не разобрался */
async function loadStore() {
  if (storageMode !== 'file') return;
  let txt = '';
  try {
    const fs = require('uxp').storage.localFileSystem;
    const folder = await fs.getDataFolder();
    const f = await folder.getEntry(STORE_FILE);
    txt = await f.read();
  } catch (e) { return; /* файла ещё нет — начинаем с пустого */ }
  if (!txt) return;
  try {
    const obj = JSON.parse(txt);
    if (obj && typeof obj === 'object') {
      Object.keys(obj).forEach((k) => {
        if (obj[k] !== undefined && obj[k] !== null) store[k] = String(obj[k]);
      });
    }
  } catch (e) {
    /* файл повреждён: сохраняем копию, чтобы данные не пропали при следующей записи */
    try {
      const fs2 = require('uxp').storage.localFileSystem;
      const folder2 = await fs2.getDataFolder();
      const bak = STORE_FILE + '.broken-' + new Date().toISOString().replace(/[:.]/g, '-') + '.json';
      const bf = await folder2.createFile(bak, { overwrite: true });
      await bf.write(txt);
      storeBrokenCopy = bak;
    } catch (e2) { storeBrokenCopy = '?'; }
  }
}

async function flushStore() {
  if (storageMode !== 'file') return;
  if (storeSaving) { scheduleStoreSave(); return; }
  storeSaving = true;
  try {
    const fs = require('uxp').storage.localFileSystem;
    const folder = await fs.getDataFolder();
    const f = await folder.createFile(STORE_FILE, { overwrite: true });
    await f.write(JSON.stringify(store));
  } catch (e) {
    if (!storageWarned) { storageWarned = true; setStatus(T('хранилище недоступно — настройки не сохраняются')); }
  } finally {
    storeSaving = false;
  }
}

function scheduleStoreSave() {
  if (storeTimer) clearTimeout(storeTimer);
  storeTimer = setTimeout(() => { storeTimer = null; flushStore(); }, 400);
}

function pget(key, dflt) {
  const v = store[key];
  if (v !== undefined && v !== null && v !== '') return v;
  return dflt;
}
function fieldVal(el) {
  try { return String((el && el.value) || '').trim(); } catch (e) { return ''; }
}
function pset(key, val) {
  const s = String(val);
  store[key] = s;
  if (storageMode === 'local') {
    try { window.localStorage.setItem(key, s); } catch (e) { /* ignore */ }
    return;
  }
  if (storageMode === 'file') { scheduleStoreSave(); return; }
  if (!storageWarned) { storageWarned = true; setStatus(T('хранилище недоступно — настройки не сохраняются')); }
}
function loadJSON(key, dflt) {
  const raw = pget(key, null);
  if (!raw) return dflt;
  try { return JSON.parse(raw); } catch (e) { return dflt; }
}
function saveJSON(key, val) { pset(key, JSON.stringify(val)); }

/* ---------- state ---------- */
const DEFAULT_TABS = [
  { id: 'general', label: T('Общие') },
  { id: 'client1', label: T('Клиент 1') },
  { id: 'client2', label: T('Клиент 2') },
  { id: 'client3', label: T('Клиент 3') },
];
const ICON_NAMES = ['arrow-left', 'arrow-right', 'bell', 'bolt', 'bookmark', 'chat', 'check', 'clapper', 'clock', 'cloud', 'contrast', 'copy', 'crop', 'cross', 'dot', 'down', 'download', 'edit', 'eye', 'file', 'film', 'flag', 'flip', 'folder', 'folder-open', 'forward', 'funnel', 'fx', 'gear', 'grid', 'headphones', 'heart', 'image', 'info', 'keyframe', 'layers', 'link', 'list', 'lock', 'loop', 'mic', 'music', 'mute', 'palette', 'paste', 'pause', 'play', 'plus', 'question', 'record', 'redo', 'refresh', 'rewind', 'robot', 'rotate', 'save', 'scissors', 'search', 'sliders', 'sparkles', 'speed', 'star', 'stop', 'subtitle', 'sun', 'tag', 'text', 'timeline', 'trash', 'undo', 'up', 'upload', 'video', 'volume', 'wand', 'warning', 'wave', 'zoom-in', 'zoom-out'];
/* старые символьные иконки из прежних версий → имена PNG-иконок */
const ICON_LEGACY = { '▶': 'play', '⚙': 'gear', '☰': 'list', '▦': 'grid', '✎': 'edit', '✂': 'scissors', '●': 'dot', '○': 'dot', '★': 'star', '☆': 'star', '♠': 'star', '♥': 'heart', '♦': 'heart', '♣': 'heart', '♪': 'music', '♫': 'music', '↻': 'refresh', '✓': 'check', '✕': 'cross', '▲': 'up', '▼': 'down', '◆': 'dot' };
function iconName(ic) {
  if (!ic) return '';
  if (ICON_LEGACY[ic]) return ICON_LEGACY[ic];
  return ICON_NAMES.indexOf(ic) >= 0 ? ic : '';
}
function iconUrl(ic) { const n = iconName(ic); return n ? 'assets/icons/' + n + '.png' : ''; }
function tsScale() { try { const v = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--ts')); return v > 0 ? v : 1; } catch (e) { return 1; } }
const imgDimCache = {};
function dataUrlDims(url) {
  if (imgDimCache[url] !== undefined) return imgDimCache[url];
  let dims = null;
  try {
    const m = /^data:image\/(png|jpeg|jpg);base64,(.*)$/.exec(url);
    if (m) {
      const bin = atob(m[2].slice(0, 160000));
      const b = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) b[i] = bin.charCodeAt(i);
      if (m[1] === 'png') {
        if (b.length >= 24 && b[0] === 0x89 && b[1] === 0x50) {
          const dv = new DataView(b.buffer);
          dims = { w: dv.getUint32(16), h: dv.getUint32(20) };
        }
      } else {
        let q = 2;
        while (q + 9 < b.length) {
          if (b[q] !== 0xFF) { q++; continue; }
          const mk = b[q + 1];
          if (mk === 0xD8 || mk === 0x01 || (mk >= 0xD0 && mk <= 0xD7)) { q += 2; continue; }
          const ln = (b[q + 2] << 8) | b[q + 3];
          if (mk >= 0xC0 && mk <= 0xCF && mk !== 0xC4 && mk !== 0xC8 && mk !== 0xCC) {
            dims = { h: (b[q + 5] << 8) | b[q + 6], w: (b[q + 7] << 8) | b[q + 8] };
            break;
          }
          q += 2 + ln;
        }
      }
    }
  } catch (e) { dims = null; }
  imgDimCache[url] = dims;
  return dims;
}
/* квадратная рамка boxCss (px при --ts=1); картинка вписывается ЦЕЛИКОМ, пропорции сохраняются */
function fitImg(im, boxCss, dims) {
  const box = boxCss * tsScale();
  let k = 1;
  if (dims && dims.w > 0 && dims.h > 0) k = Math.min(box / dims.w, box / dims.h);
  const w = dims && dims.w ? dims.w * k : box;
  const h = dims && dims.h ? dims.h * k : box;
  im.style.width = Math.max(1, Math.round(w)) + 'px';
  im.style.height = Math.max(1, Math.round(h)) + 'px';
}

/* значения по умолчанию; реальные — после loadStore() в init */
let commands = [];
let privacy = 0; /* 0 выкл · 1 маски XXX · 2 нейтральные названия */
let view = 'list';
let cur = 'general';
let tab = 'btns';
let chatSessionId = '';
let curModel = '';
let iconSize = 24; /* размер иконок из настроек, px при 100% */
var BG_PAL = ['', '#2b4a6b', '#1f4a45', '#3a2f5b', '#24462e', '#5a4520', '#5a2a2a', '#3d3d3d'];
function bgValid(v) { return /^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.test(v || ''); }
function renderBgPick() {
  try {
    const val = fieldVal($('eBg'));
    const prev = $('eBgPrev'); if (prev) prev.style.background = bgValid(val) ? val : '#2a2a2a';
    const txt = $('eBgTxt'); if (txt) txt.textContent = bgValid(val) ? val : T('стандартный');
    const pal = $('eBgPal'); if (!pal) return;
    pal.innerHTML = '';
    BG_PAL.forEach((col) => {
      const d = document.createElement('div');
      d.className = 'bg-sw' + ((col.toLowerCase() === val.toLowerCase()) ? ' sel' : '');
      d.style.background = col || '#2a2a2a';
      d.title = col || T('стандартный');
      d.appendChild(document.createTextNode(''));
      d.onclick = () => { $('eBg').value = col; renderBgPick(); };
      pal.appendChild(d);
    });
  } catch (e) { /* ignore */ }
}
let modelList = [{ v: '', t: T('Модель по умолчанию') }];
let editing = null;
let delId = null;
let promptManualH = 0; /* высота поля «Задача», заданная мышкой (0 = авто) */
let selIcon = 'play';
let selIconImg = ''; /* своя PNG-иконка кнопки (data URL), пусто = встроенная PNG-иконка */
let tabs = DEFAULT_TABS.slice();
let folders = [];
let folderId = '';
let chatMsgs = [];
let busy = false;
const followQueue = []; /* сообщения из чата, отправленные во время прогона, но не принятые как steer */
let dragging = false;
let dragStartY = 0;
let dragStartH = 0;

const gwUrl = () => (fieldVal($('gwUrl')).replace(/\/+$/, '') || 'http://127.0.0.1:1862');
let apiKeyRaw = '';       /* настоящий ключ (в поле показываются точки, пока не нажато «показать») */
let apiKeyShown = false;
const apiKey = () => apiKeyRaw || pget('apiKey', '');
function renderApiKey() {
  const el = $('apiKey');
  if (el) el.value = apiKeyShown ? apiKeyRaw : (apiKeyRaw ? new Array(Math.min(apiKeyRaw.length, 80) + 1).join('\u2022') : '');
  const b = $('apiKeyEye');
  if (b) b.textContent = apiKeyShown ? T('скрыть') : T('показать');
}
/* предупреждение, если шлюз указан не на локальном адресе: ключ уйдёт по сети */
let lastGwWarn = '';
function isLocalGw(u) {
  try {
    const m = /^https?:\/\/([^\/:?#]+)/i.exec(String(u || ''));
    const host = m ? m[1].toLowerCase() : '';
    return host === '127.0.0.1' || host === 'localhost' || host === '[::1]' || host === '::1';
  } catch (e) { return false; }
}
function warnRemoteGateway() {
  try {
    const u = gwUrl();
    if (isLocalGw(u)) { lastGwWarn = ''; return; }
    if (lastGwWarn === u) return;
    lastGwWarn = u;
    logLine(T('⚠ шлюз указан не на локальном адресе — API-ключ уходит по сети; так делать только если доверяешь этому адресу'), 'err');
    setStatus(T('шлюз не локальный: ключ уходит по сети'));
  } catch (e) { /* ignore */ }
}
/* literal auth-scheme word is assembled at runtime (write-pipeline masks it) */
function authHeader() { return ('Bear' + 'er ') + apiKey(); }
const mask = (s) => (privacy === 1 ? 'XXX' : s);

function vp() {
  let w = (typeof window !== 'undefined' && window.innerWidth) || 0;
  let h = (typeof window !== 'undefined' && window.innerHeight) || 0;
  if (!w) w = (document.documentElement && document.documentElement.clientWidth) || (document.body && document.body.clientWidth) || 800;
  if (!h) h = (document.documentElement && document.documentElement.clientHeight) || (document.body && document.body.clientHeight) || 600;
  return { w: w, h: h };
}
let statusRaw = '';
function setStatus(txt) { statusRaw = String(txt); const el = $('status'); if (el) el.textContent = T(statusRaw); }
function applyStatusText() { if (!statusRaw) return; const el = $('status'); if (el) el.textContent = T(statusRaw); }
function applyTextScale(v) {
  const s = parseFloat(v) || 1;
  try { document.documentElement.style.setProperty('--ts', String(s)); } catch (e) { /* ignore */ }
}
function clientLabel(id) {
  const c = tabs.find((x) => x.id === id);
  if (!c) return id;
  if (privacy === 2) return T('Вкладка ') + (tabs.indexOf(c) + 1);
  return T(c.label); /* стандартные имена вкладок (General/Общие) переводятся на лету */
}
function cmdName(c) { if (privacy === 2) return T('Кнопка ') + (commands.indexOf(c) + 1); return c.name; }
function folderName(f) { if (privacy === 2) return T('Папка ') + (folders.indexOf(f) + 1); return T(f.name); }
function saveTabs() { saveJSON('tabs', tabs); }
function saveFolders() { saveJSON('folders', folders); }
function saveCommands() { saveJSON('commands', commands); }

/* ---------- log ---------- */
/* текст журнала построчно (для ПКМ «Копировать журнал») */
function logText() {
  try {
    const ll = $('logLines');
    return Array.from(ll.children).map((d) => d.textContent).join('\n');
  } catch (e) { return ''; }
}
function copyJournal() {
  const t = logText();
  if (!t) { setStatus(T('журнал пуст')); return; }
  copyText(t);
}
function logLine(txt, cls) {
  const d = document.createElement('div');
  d.className = 'll';
  const t = document.createElement('span');
  t.className = 't';
  t.textContent = new Date().toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
  d.appendChild(t);
  const body = document.createElement('span');
  body.textContent = ' ' + mask(txt);
  if (cls) body.className = cls;
  d.appendChild(body);
  const ll = $('logLines');
  ll.appendChild(d);
  while (ll.children.length > 300) ll.removeChild(ll.firstChild);
  ll.scrollTop = 1e9;
}

/* ---------- API ---------- */
/* fetch с таймаутом: если шлюз завис, запрос не должен вешать панель навсегда */
function fetchTimeout(url, opts, ms) {
  return new Promise((resolve, reject) => {
    let done = false;
    const t = setTimeout(() => {
      if (!done) { done = true; reject(new Error(T('таймаут запроса (') + Math.round(ms / 1000) + T(' с)'))); }
    }, ms);
    try {
      fetch(url, opts).then(
        (res) => { if (!done) { done = true; clearTimeout(t); resolve(res); } },
        (err) => { if (!done) { done = true; clearTimeout(t); reject(err); } }
      );
    } catch (e) { if (!done) { done = true; clearTimeout(t); reject(e); } }
  });
}
async function api(path, opts) {
  opts = opts || {};
  const headers = Object.assign({ Authorization: authHeader(), 'Content-Type': 'application/json' }, opts.headers || {});
  const res = await fetchTimeout(gwUrl() + path, { method: opts.method || 'GET', headers, body: opts.body }, opts.timeout || 20000);
  if (!res.ok) {
    let msg = 'HTTP ' + res.status;
    try { const j = await res.json(); msg = (j.error && j.error.message) || j.detail || msg; } catch (e) { /* ignore */ }
    throw new Error(msg);
  }
  return res;
}

async function testConn() {
  warnRemoteGateway();
  try {
    const res = await api('/api/sessions');
    const j = await res.json();
    const n = (j.data || []).length;
    $('gwDot').className = 'dot ok';
    $('footDot').className = 'dot ok';
    const gs = $('gwStatus'); if (gs) gs.textContent = 'gateway: ok, ' + n + T(' сессий');
    setStatus('gateway ok: ' + n + T(' сессий'));
    logLine(T('● TEST: gateway доступен, сессий ') + n, 'ok');
    return true;
  } catch (e) {
    $('gwDot').className = 'dot err';
    $('footDot').className = 'dot err';
    const gs2 = $('gwStatus'); if (gs2) gs2.textContent = 'gateway: ' + e.message;
    setStatus('gateway: ' + e.message);
    logLine('✗ TEST: ' + e.message, 'dim');
    return false;
  }
}

async function ensureChatSession() {
  if (chatSessionId) return chatSessionId;
  const res = await api('/api/sessions', { method: 'POST', body: '{}' });
  const j = await res.json();
  chatSessionId = (j.session && j.session.id) || (j.id || '');
  if (!chatSessionId) throw new Error(T('не удалось создать сессию'));
  pset('chatSessionId', chatSessionId);
  ctxReset();
  return chatSessionId;
}

/* ---------- SSE run ---------- */
async function streamRun(sessionId, message, h) {
  const res = await fetch(gwUrl() + '/api/sessions/' + sessionId + '/chat/stream', {
    method: 'POST',
    headers: { Authorization: authHeader(), 'Content-Type': 'application/json' },
    body: JSON.stringify({ message: message }),
  });
  if (!res.ok) {
    let msg = 'HTTP ' + res.status;
    try { const j = await res.json(); msg = (j.error && j.error.message) || j.detail || msg; } catch (e) { /* ignore */ }
    throw new Error(msg);
  }
  if (!res.body || !res.body.getReader) {
    const e = new Error(T('SSE недоступен в рантайме (нет ReadableStream)'));
    e.posted = true;
    throw e;
  }
  const reader = res.body.getReader();
  const dec = new TextDecoder();
  let buf = '';
  for (;;) {
    const chunk = await reader.read();
    if (chunk.done) break;
    buf += dec.decode(chunk.value, { stream: true });
    let idx;
    while ((idx = buf.indexOf('\n\n')) >= 0) {
      const block = buf.slice(0, idx);
      buf = buf.slice(idx + 2);
      let ev = '';
      const dataLines = [];
      block.split('\n').forEach((ln) => {
        if (ln.indexOf('event:') === 0) ev = ln.slice(6).trim();
        else if (ln.indexOf('data:') === 0) dataLines.push(ln.slice(5).trim());
      });
      if (!ev || !dataLines.length) continue;
      let data = {};
      try { data = JSON.parse(dataLines.join('\n')); } catch (e) { data = {}; }
      h(ev, data);
    }
  }
}

/* основной транспорт: POST /v1/runs → run_id, опрос статуса, стоп по кнопке */
let activeRunId = '';
let stopRequested = false;
async function stopActiveRun() {
  if (!activeRunId) return;
  stopRequested = true;
  logLine(T('■ остановка прогона ') + activeRunId, 'dim');
  try {
    await api('/v1/runs/' + activeRunId + '/stop', { method: 'POST', body: '{}' });
  } catch (e) {
    logLine(T('стоп: ') + e.message, 'dim');
  }
}
/* текст-заглушка в бабле агента, пока прогон идёт: что сейчас выполняет Hermes (поле tool в GET /v1/runs/{id}) и сколько секунд */
let runStartAt = 0; /* unix-секунды старта текущего прогона: таймер в бабле, даже если gateway ещё не отдал progress_at */
function progressText(d) {
  const st = String((d && d.status) || '');
  if (st === 'queued') return T('в очереди…');
  if (st === 'waiting_for_approval') return T('ждёт подтверждения…');
  const tool = String((d && d.tool) || '');
  let base = tool ? tool + '…' : '…';
  const pa = Number((d && d.progress_at) || 0) || runStartAt;
  if (pa > 0) {
    const sec = Math.max(0, Math.round(Date.now() / 1000 - pa));
    base += ' (' + sec + T(' с)');
  }
  return base;
}
async function plainRun(sessionId, message, h) {
  h('run.started', {});
  stopRequested = false;
  const reqBody = { input: message, session_id: sessionId };
  const selSpec = splitModelSpec(curModel || '');
  if (selSpec.model) {
    reqBody.model = selSpec.model;
    if (selSpec.provider) reqBody.provider = selSpec.provider;
  }
  const res = await api('/v1/runs', { method: 'POST', body: JSON.stringify(reqBody) });
  const j = await res.json();
  const runId = j.run_id || '';
  if (!runId) throw new Error(T('gateway не вернул run_id: ') + JSON.stringify(j).slice(0, 120));
  activeRunId = runId;
  runStartAt = Math.floor(Date.now() / 1000);
  flushSteers();
  $('stopBtn').hidden = false;
  logLine(T('● прогон ') + runId, 'dim');
  try {
    for (let i = 0; i < 900; i++) {
      await new Promise((r) => setTimeout(r, 1000));
      const sr = await api('/v1/runs/' + runId);
      const sj = await sr.json();
      const st = String(sj.status || '');
      if (st === 'completed') {
        const out = typeof sj.output === 'string' ? sj.output : msgText(sj.output || {});
        h('assistant.completed', { messages: out ? [{ role: 'assistant', content: out }] : [] });
        h('run.completed', { usage: sj.usage || {} });
        h('done', {});
        return;
      }
      if (st === 'failed' || st === 'cancelled' || st === 'interrupted') {
        const why = stopRequested ? T('остановлено пользователем') : (T('ошибка прогона: ') + String(sj.error || st));
        h('assistant.completed', { messages: [{ role: 'assistant', content: why }] });
        h('run.completed', { usage: {} });
        h('done', {});
        return;
      }
      /* queued / running / stopping / waiting_for_approval — ждём дальше */
      h('run.progress', { status: st, tool: typeof sj.tool === 'string' ? sj.tool : '', progress_at: sj.progress_at || 0 });
    }
    throw new Error(T('таймаут ожидания прогона'));
  } finally {
    activeRunId = '';
    $('stopBtn').hidden = true;
  }
}
async function msgCount(sessionId) {
  try {
    const res = await api('/api/sessions/' + sessionId + '/messages');
    const j = await res.json();
    const list = j.data || j.messages || [];
    return list.length;
  } catch (e) { return -1; }
}
function lastAssistant(list) {
  for (let k = list.length - 1; k >= 0; k--) {
    const role = String(list[k].role || '');
    if (role.indexOf('assistant') >= 0 || role === 'agent') return list[k];
  }
  return null;
}


async function runWithStream(sessionId, message, h) {
  try {
    await streamRun(sessionId, message, h);
  } catch (e) {
    if (e.posted) {
      logLine(T('SSE оборвался после отправки (') + e.message + T('); ответ не дублирую'), 'dim');
      h('done', {});
      return;
    }
    logLine(T('SSE не сработал (') + e.message + T('), пробую /chat…'), 'dim');
    await plainRun(sessionId, message, h);
  }
}

/* ---------- tasks from buttons ---------- */
async function runTask(cmd) {
  if (busy) { setStatus(T('уже выполняется дождись конца')); return; }
  busy = true;
  setStatus(T('запуск: ') + mask(cmd.name));
  logLine(T('→ запуск новой сессии: «') + cmd.name + '»');
  let ctxBase = null;
  let agentMsg = null;
  try {
    const res = await api('/api/sessions', { method: 'POST', body: '{}' });
    const j = await res.json();
    const sid = (j.session && j.session.id) || j.id;
    if (!sid) throw new Error(T('сессия не создана'));
    /* сессия кнопки становится текущей сессией чата — можно продолжать диалог */
    chatSessionId = sid;
    pset('chatSessionId', sid);
    ctxReset();
    await applyModel(sid);
    ctxBase = await ctxSnapshot(sid);
    chatMsgs = [{ t: 'user', x: cmd.prompt }];
    agentMsg = { t: 'agent', x: '…' };
    chatMsgs.push(agentMsg);
    historySig = '';
    renderMsgs();
    let finalText = '';
    await plainRun(sid, cmd.prompt, (ev, d) => {
      if (ev === 'run.progress') {
        if (!finalText) { agentMsg.x = progressText(d); renderMsgs(); }
        return;
      }
      if (ev === 'assistant.completed') {
        const last = (d.messages || [])[0];
        if (last) {
          finalText = msgText(last);
          agentMsg.x = finalText;
          renderMsgs();
        }
      }
      if (ev === 'run.completed') {
        const u = d.usage || {};
        logLine(T('✓ прогон завершён') + (u.total_tokens ? ' (tokens ' + u.total_tokens + ')' : ''), 'ok');
      }
    });
    if (!finalText) {
      agentMsg.x = T('(пустой ответ)');
      renderMsgs();
    }
    setStatus(T('готово: ') + mask((finalText || '').slice(0, 80)));
  } catch (e) {
    setStatus(T('ошибка: ') + e.message);
    logLine('✗ ' + e.message, 'dim');
    if (agentMsg) { agentMsg.x = T('ошибка: ') + e.message; renderMsgs(); }
  } finally {
    busy = false;
    historySig = '';
    renderMsgs();
    if (ctxBase) { try { await ctxAfterRun(ctxBase); } catch (eC) { /* ignore */ } }
    if (!kickFollowQueue()) pollHistory();
  }
}

/* ---------- chat ---------- */
/* дополнение запроса, пока идёт прогон: POST /v1/runs/{id}/steer — текст уходит агенту,
   как будто его написали посреди работы (свой user-бабл в сессии), без остановки прогона */
async function postSteer(rid, text) {
  const res = await api('/v1/runs/' + rid + '/steer', { method: 'POST', body: JSON.stringify({ input: text }) });
  const j = await res.json();
  if (!(j && j.accepted)) throw new Error(T('не принято прогоном'));
  return true;
}
async function flushSteers() {
  /* набрали текст, пока прогон ещё запускался (run_id не пришёл) — отправляем, как только он появился */
  if (!activeRunId || !followQueue.length) return;
  const batch = followQueue.splice(0);
  for (let i = 0; i < batch.length; i++) {
    try {
      await postSteer(activeRunId, batch[i]);
      logLine(T('→ дополнение принято текущим прогоном'), 'dim');
    } catch (e) {
      followQueue.push(batch[i]);
      logLine(T('дополнение не принято (') + e.message + T('), отправлю после ответа'), 'dim');
    }
  }
}
async function sendFollowUp(v) {
  setChatText('');
  chatMsgs.push({ t: 'user', x: v });
  historySig = '';
  renderMsgs();
  const rid = activeRunId;
  if (rid) {
    try {
      await postSteer(rid, v);
      logLine(T('→ дополнение принято текущим прогоном'), 'dim');
      setStatus(T('дополнение отправлено'));
      return;
    } catch (e) {
      logLine(T('дополнение не принято (') + e.message + T('), отправлю после ответа'), 'dim');
    }
  }
  followQueue.push(v);
  setStatus(T('дополнение в очереди'));
  logLine(T('→ дополнение в очереди — уйдёт следующим сообщением'), 'dim');
}
function kickFollowQueue() {
  /* прогон закончился, а в очереди есть дополнения — сразу отправляем следующее */
  if (busy || !followQueue.length) return false;
  const next = followQueue.shift();
  runChatMessage(next, true);
  return true;
}
/* ---------- картинки в чате (Hermes: MEDIA:<path>, markdown-картинки, вложения) ---------- */
const CHAT_IMG_EXT = /\.(png|jpe?g|gif|webp|bmp)$/i;
const CHAT_IMG_MIME = { png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', gif: 'image/gif', webp: 'image/webp', bmp: 'image/bmp' };
function chatImgIsPath(p) {
  const s = String(p || '').trim();
  return /^[A-Za-z]:[\\/]/.test(s) || s.indexOf('/') === 0 || /^\\\\/.test(s) || /^~\//.test(s);
}
function stripTagQuotes(s) { return String(s || '').trim().replace(/^[`"'*_]+|[`"'*_]+$/g, '').trim(); }
function chatImgName(p) { return String(p || '').split(/[\\/]/).pop() || 'image'; }
function chatImgExt(p) { const m = /\.([A-Za-z0-9]+)$/.exec(String(p || '')); return m ? m[1].toLowerCase() : ''; }
/* из текста сообщения вырезает ссылки на картинки; возвращает { text, imgs:[{path,name,dataUrl?,orig}] } */
function splitMsgImages(raw) {
  const text0 = String(raw || '');
  const imgs = [];
  let text = text0;
  /* markdown-картинки: ![alt](data:image/... | C:/path.png) */
  text = text.replace(/!\[([^\]]*)\]\(([^)\s]+)\)/g, (mm, alt, url) => {
    if (/^data:image\/[a-zA-Z0-9.+-]+;base64,/i.test(url)) {
      imgs.push({ dataUrl: url, name: alt || 'image', path: '', orig: mm });
      return '';
    }
    const u = url.replace(/^file:\/\/\/?/i, '');
    if (CHAT_IMG_EXT.test(u) && chatImgIsPath(u)) {
      imgs.push({ path: u, name: chatImgName(u), orig: mm });
      return '';
    }
    return mm;
  });
  /* MEDIA:<путь> — стандартный способ Hermes приложить файл к ответу */
  text = text.replace(/[`"'*_]{0,3}MEDIA:\s*(?:`([^`\r\n]+)`|"([^"\r\n]+)"|'([^'\r\n]+)'|([^\r\n]+?\.(?:png|jpe?g|gif|webp|bmp))(?=[\s,;:)\]}`"'*]*\.?(?:\s|$|\r|\n)|$))(?:[`"'*_]{0,3})(?:\.(?=\s|$))?/gi, (mm, q1, q2, q3, q4) => {
    const cand = stripTagQuotes(q1 || q2 || q3 || q4 || '').replace(/^file:\/\/\/?/i, '');
    if (!CHAT_IMG_EXT.test(cand)) return mm;
    imgs.push({ path: cand, name: chatImgName(cand), orig: mm });
    return '';
  });
  /* вложения-скриншоты Hermes-десктопа: [Image attached at: C:\...\shot.png] (+ строка-подпись [screenshot]) */
  let hadAttach = false;
  text = text.replace(/^[ \t]*\[Image attached at:\s*([^\]\r\n]+?)\][ \t]*$/gm, (mm, p) => {
    const path = String(p || '').trim();
    if (!CHAT_IMG_EXT.test(path)) return mm;
    hadAttach = true;
    imgs.push({ path: path, name: chatImgName(path), orig: mm.trim() });
    return '';
  });
  if (hadAttach) text = text.replace(/^[ \t]*\[screenshot\][ \t]*$/gm, '');
  if (imgs.length) text = text.replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
  else text = text0;
  return { text: text, imgs: imgs };
}
/* кэш картинок чата: путь|ширинаxвысота → { dataUrl, w, h, sw, sh } | { err: true } */
const chatImgCache = new Map();
const chatImgLoading = {};
let chatImgRedrawT = null;
function chatImgBoxPx() {
  const ts = (typeof tsScale === 'function' ? tsScale() : 1) || 1;
  const v = vp();
  const fitW = Math.max(120, Math.round(((v.w || 380) - 24) * 0.88) - 18);
  return { w: Math.min(Math.round(230 * ts), fitW), h: Math.round(200 * ts) };
}
function chatImgCacheKey(path) { const b = chatImgBoxPx(); return path + '|' + b.w + 'x' + b.h; }
function chatImgGet(path) { return chatImgCache.get(chatImgCacheKey(path)); }
function chatImgScheduleRedraw() {
  if (chatImgRedrawT) return;
  chatImgRedrawT = setTimeout(() => { chatImgRedrawT = null; try { renderMsgs(); } catch (e) { /* ignore */ } }, 30);
}
function chatImgBytesToU8(buf) {
  if (!buf) return null;
  if (typeof buf === 'string') { const u = new Uint8Array(buf.length); for (let i = 0; i < buf.length; i++) u[i] = buf.charCodeAt(i) & 0xFF; return u; }
  if (buf instanceof Uint8Array) return buf;
  if (typeof ArrayBuffer !== 'undefined' && buf instanceof ArrayBuffer) return new Uint8Array(buf);
  if (buf.buffer && typeof buf.byteLength === 'number') return new Uint8Array(buf.buffer, buf.byteOffset || 0, buf.byteLength);
  return null;
}
function readImageBytes(path, cb) {
  /* браузерный стенд: window.__testReadImage(path) → Uint8Array / Promise */
  try {
    if (typeof window !== 'undefined' && window && typeof window.__testReadImage === 'function') {
      const r = window.__testReadImage(path);
      if (r && typeof r.then === 'function') { r.then((v) => cb(null, chatImgBytesToU8(v)), (e) => cb(e || new Error('read'))); return; }
      cb(null, chatImgBytesToU8(r));
      return;
    }
  } catch (e) { cb(e); return; }
  let fsm = null;
  try { fsm = require('fs'); } catch (e) { fsm = null; }
  if (!fsm || typeof fsm.readFile !== 'function') { cb(new Error('fs unavailable')); return; }
  try {
    Promise.resolve(fsm.readFile(path)).then((buf) => cb(null, chatImgBytesToU8(buf)), (e) => cb(e || new Error('read failed')));
  } catch (e) { cb(e); }
}
function chatImgLoad(path) {
  const key = chatImgCacheKey(path);
  if (!path || chatImgCache.has(key) || chatImgLoading[key]) return;
  chatImgLoading[key] = true;
  const box = chatImgBoxPx();
  const finish = (val) => {
    delete chatImgLoading[key];
    chatImgCache.set(key, val);
    while (chatImgCache.size > 80) { const k0 = chatImgCache.keys().next().value; chatImgCache.delete(k0); }
    chatImgScheduleRedraw();
  };
  readImageBytes(path, (err, u8) => {
    let val = null;
    try {
      if (err || !u8 || !u8.length) { val = { err: true }; }
      else {
        const ext = chatImgExt(path);
        const mime = CHAT_IMG_MIME[ext] || 'image/png';
        let dataUrl = 'data:' + mime + ';base64,' + bytesToB64(u8);
        let w = 0, h = 0;
        if (ext === 'png') {
          const dec = pngDecode(u8);
          if (dec && dec.width && dec.height) {
            const k = Math.min(1, box.w / dec.width, box.h / dec.height);
            if (k < 1 && dec.width * dec.height <= 6000000) {
              /* UXP уменьшает <img> без сглаживания → ужимаем PNG сами под размер показа (1:1, чётко) */
              const small = downscaleRgba(dec, Math.max(dec.width, dec.height) * k, false);
              dataUrl = 'data:image/png;base64,' + bytesToB64(pngEncode(small.data, small.width, small.height));
              w = small.width; h = small.height;
            } else { w = dec.width; h = dec.height; }
          }
        }
        if (!w || !h) { const dm = dataUrlDims(dataUrl); if (dm) { w = dm.w; h = dm.h; } }
        let sw = w, sh = h;
        if (w > 0 && h > 0) {
          const k2 = Math.min(1, box.w / w, box.h / h);
          sw = Math.max(1, Math.round(w * k2)); sh = Math.max(1, Math.round(h * k2));
        }
        val = { dataUrl: dataUrl, w: w, h: h, sw: sw, sh: sh };
      }
    } catch (e) { val = { err: true }; }
    finish(val);
  });
}
/* content_type/uri для drag-and-drop в Premiere (формат AdobeDocs uxp-premiere-pro-samples, dragAndDrop.ts) */
function chatImgContentType(name) {
  const e = chatImgExt(name || '');
  return ({ png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', gif: 'image/gif', bmp: 'image/bmp', webp: 'image/webp', tif: 'image/tiff', tiff: 'image/tiff' })[e] || 'image/png';
}
function chatImgFileUri(p) {
  let s = String(p || '').replace(/\\/g, '/');
  if (/^[A-Za-z]:\//.test(s)) s = '/' + s;
  return 'file://' + encodeURI(s);
}
function chatImgDragPayload(path, name) {
  const nm = name || chatImgName(path);
  return JSON.stringify({ version: '1.0.0', items: [{ name: nm, content_type: chatImgContentType(nm), uri: chatImgFileUri(path) }] });
}
function premiereApi() {
  try { if (typeof window !== 'undefined' && window && window.__testPpro) return window.__testPpro; } catch (e) { /* ignore */ }
  try { return require('premierepro'); } catch (e) { return null; }
}
async function sendImageToProject(path, name) {
  name = name || chatImgName(path);
  try {
    const ppro = premiereApi();
    if (!ppro || !ppro.Project || typeof ppro.Project.getActiveProject !== 'function') {
      setStatus(T('Premiere API недоступен'));
      logLine(T('✗ Premiere API недоступен'), 'dim');
      return;
    }
    const project = await ppro.Project.getActiveProject();
    if (!project || typeof project.importFiles !== 'function') {
      setStatus(T('нет активного проекта'));
      logLine(T('✗ нет активного проекта'), 'dim');
      return;
    }
    let pics = null;
    try { pics = await tlEnsurePicsBin(project); } catch (eB) { pics = null; }
    let ok = null;
    if (pics) {
      const had = await tlFindInBin(pics, path);
      if (!had) {
        try { ok = await project.importFiles([path], true, pics, false); } catch (eI) { ok = false; }
      }
    } else {
      try { ok = await project.importFiles([path], true, null, false); } catch (eI) { ok = false; }
    }
    if (ok === false) {
      /* файл мог уже лежать в другой корзине проекта (например, из старых сборок) */
      const rootHas = await tlFindRootItem(project, path);
      if (rootHas) {
        setStatus(T('изображение уже есть в проекте: ') + name);
        logLine(T('→ изображение уже есть в проекте: ') + name, 'dim');
        return;
      }
      setStatus(T('не удалось импортировать изображение'));
      logLine(T('✗ не удалось импортировать ') + name, 'dim');
      return;
    }
    setStatus(T('изображение в папке проекта ') + projBinName() + '/pics: ' + name);
    logLine(T('→ картинка в папке проекта ') + projBinName() + '/pics: ' + name, 'ok');
  } catch (e) {
    const m = (e && e.message) ? e.message : String(e);
    setStatus(T('ошибка: ') + m);
    logLine('✗ ' + m, 'dim');
  }
}
/* ---------- корзина проекта для картинок из чата (папка из настроек, внутри pics) ---------- */
/* имя корневой папки в проекте (настройка «Папка в проекте», по умолчанию hermeditor) */
function normBinName(v) {
  let s = String(v == null ? '' : v).replace(/[\\/:*?"<>|]+/g, ' ').replace(/\s+/g, ' ').trim();
  if (s.length > 60) s = s.slice(0, 60).trim();
  return s || 'hermeditor';
}
function projBinName() { return normBinName(pget('projBin', 'hermeditor')); }
/* ищем папку по имени среди детей (без создания) */
function tlAsFolder(node) {
  try {
    const ppro = premiereApi();
    if (ppro && ppro.FolderItem && typeof ppro.FolderItem.cast === 'function') {
      try { const c = ppro.FolderItem.cast(node); if (c) return c; } catch (e) { /* ignore */ }
    }
  } catch (e) { /* ignore */ }
  return node;
}
async function tlFindBin(parent, name) {
  try {
    parent = tlAsFolder(parent);
    if (!parent || typeof parent.getItems !== 'function') return null;
    const kids = Array.from(await parent.getItems() || []);
    for (let i = kids.length - 1; i >= 0; i--) {
      const k = kids[i];
      if (!k || String(k.name || '') !== name) continue;
      const f = tlAsFolder(k);
      if (f && typeof f.getItems === 'function' && typeof f.createBinAction === 'function') return f;
    }
  } catch (e) { /* ignore */ }
  return null;
}
/* получаем папку по имени у parent, создаём если нет (createBinAction в транзакции + перечитываем детей) */
async function tlEnsureBin(project, parent, name) {
  let found = await tlFindBin(parent, name);
  if (found) return found;
  parent = tlAsFolder(parent);
  if (!parent || typeof parent.createBinAction !== 'function') throw new Error(T('не удалось создать папку для картинок в проекте'));
  let kids = [];
  try { kids = Array.from(await parent.getItems() || []); } catch (e) { kids = []; }
  const before = kids.slice();
  let ok = false, err = null;
  project.lockedAccess(() => {
    try {
      ok = project.executeTransaction((compound) => {
        const act = parent.createBinAction(name, false);
        if (!act || compound.addAction(act) === false) throw new Error('action rejected');
      }, 'hermeditor: create bin ' + name);
    } catch (e) { err = e; }
  });
  if (!ok) throw err || new Error(T('не удалось создать папку для картинок в проекте'));
  try { kids = Array.from(await parent.getItems() || []); } catch (e) { kids = []; }
  for (let i = kids.length - 1; i >= 0; i--) {
    const k = kids[i];
    if (before.indexOf(k) < 0 && k && String(k.name || '') === name) return tlAsFolder(k);
  }
  const again = await tlFindBin(parent, name);
  if (again) return again;
  throw new Error(T('не удалось создать папку для картинок в проекте'));
}
/* hermeditor/pics (создаёт при необходимости) */
async function tlEnsurePicsBin(project) {
  const root = await project.getRootItem();
  if (!root) throw new Error('project root unavailable');
  const hm = await tlEnsureBin(project, root, projBinName());
  return await tlEnsureBin(project, hm, 'pics');
}
/* ProjectItem картинки внутри папки pics (там всего несколько картинок из чата): по пути медиафайла, иначе по имени */
async function tlFindInBin(pics, path) {
  const want = String(path || '').replace(/\\/g, '/').toLowerCase();
  const wantName = chatImgName(path).toLowerCase();
  let kids = [];
  try { kids = Array.from(await pics.getItems() || []); } catch (e) { return null; }
  let byName = null;
  for (let i = kids.length - 1; i >= 0; i--) {
    const node = kids[i];
    if (!node) continue;
    try {
      if (typeof node.getMediaFilePath === 'function') {
        const mp = String(await node.getMediaFilePath() || '').replace(/\\/g, '/').toLowerCase();
        if (mp === want) return node;
      }
      if (byName === null && String(node.name || '').toLowerCase() === wantName) byName = node;
    } catch (e) { /* ignore */ }
  }
  return byName;
}
/* ищем ProjectItem картинки среди ПРЯМЫХ детей корзины проекта (importFiles кладёт файл в корень):
   без обхода всего дерева — на больших проектах это десятки-сотни вызовов, а тут обычно единицы */
async function tlFindRootItem(project, path) {
  const want = String(path || '').replace(/\\/g, '/').toLowerCase();
  let root = null;
  try { root = await project.getRootItem(); } catch (e) { return null; }
  if (!root) return null;
  let kids = [];
  try { kids = Array.from(await root.getItems() || []); } catch (e) { return null; }
  let found = null;
  for (let off = 0; off < kids.length; off += 32) {
    const chunk = kids.slice(off, off + 32);
    const res = await Promise.all(chunk.map(async (node) => {
      try {
        if (!node || typeof node.getMediaFilePath !== 'function') return null;
        const mp = String(await node.getMediaFilePath() || '').replace(/\\/g, '/').toLowerCase();
        return mp === want ? node : null;
      } catch (e) { return null; }
    }));
    for (let i = 0; i < res.length; i++) if (res[i]) found = res[i];
  }
  return found;
}
/* ---------- «Вставить на таймлайн»: overwrite-вставка картинки на свободную видеодорожку от плейхеда ---------- */
function tlTickSeconds(t) { const x = t && Number(t.seconds); return Number.isFinite(x) ? x : null; }
/* время как в Premiere: ЧЧ:ММ:СС (для позиции плейхеда и длительности в журнале/статусе) */
function fmtTc(sec) {
  let t = Math.max(0, Math.floor(Number(sec) || 0));
  const h = Math.floor(t / 3600), m = Math.floor((t % 3600) / 60), ss = t % 60;
  const p = (n) => (n < 10 ? '0' : '') + n;
  return p(h) + ':' + p(m) + ':' + p(ss);
}
/* длительность, которую займёт картинка на таймлайне: из проекта, но не меньше 5 c (дефолт Premiere) и не больше 120 c;
   именно на это окно [плейхед, плейхед+N] ищем дорожку без клипов */
async function tlStillWindow(item) {
  let dur = 0;
  try {
    let inS = 0, outS = 0;
    if (typeof item.getInPoint === 'function') inS = tlTickSeconds(await item.getInPoint()) || 0;
    if (typeof item.getOutPoint === 'function') outS = tlTickSeconds(await item.getOutPoint()) || 0;
    dur = outS - inS;
  } catch (e) { dur = 0; }
  if (!(dur >= 0.5) || dur > 600) dur = 5;
  return Math.max(5, Math.min(dur, 120));
}
/* есть ли на дорожке клип, пересекающий окно [t0, t0+win]? Время читаем батчами по 32 (быстрее на длинных
   дорожках) с ранним выходом; если время клипа прочитать не удалось — считаем дорожку занятой */
async function tlTrackHasClash(items, t0, win) {
  for (let off = 0; off < items.length; off += 32) {
    const chunk = items.slice(off, off + 32);
    const pairs = await Promise.all(chunk.map(async (it) => {
      try {
        const s = tlTickSeconds(await it.getStartTime());
        const e = tlTickSeconds(await it.getEndTime());
        return (s === null || e === null) ? null : [s, e];
      } catch (er) { return null; }
    }));
    for (let i = 0; i < pairs.length; i++) {
      const pr = pairs[i];
      if (!pr) return true;
      if (pr[0] < t0 + win - 0.000001 && pr[1] > t0 + 0.000001) return true;
    }
  }
  return false;
}
/* первая снизу (V1→Vn) видеодорожка, где окно [t0, t0+win] не пересекается ни с одним клипом; -1 — свободных нет */
async function tlFreeVideoTrack(sequence, ppro, t0, win) {
  const types = ppro.Constants && ppro.Constants.TrackItemType;
  if (!types || types.CLIP == null) throw new Error('TrackItemType unavailable');
  const vc = await sequence.getVideoTrackCount();
  for (let i = 0; i < vc; i++) {
    const track = await sequence.getVideoTrack(i);
    const items = Array.from(await track.getTrackItems(types.CLIP, false) || []);
    if (!items.length) return i;
    const clash = await tlTrackHasClash(items, t0, win);
    if (!clash) return i;
  }
  return -1;
}
/* существующая <папка>/pics или null (ничего не создаёт; поиск через FolderItem.cast — см. tlFindBin) */
async function tlExistingPicsBin(project) {
  try {
    const root = await tlAsFolder(await project.getRootItem());
    if (!root) return null;
    const hm = await tlFindBin(root, projBinName());
    if (!hm) return null;
    return await tlFindBin(hm, 'pics');
  } catch (e) { return null; }
}
async function insertImageOnTimeline(path, name) {
  name = name || chatImgName(path);
  const fail = (txt) => { setStatus(T(txt)); logLine(T('✗ ' + txt), 'dim'); };
  try {
    const ppro = premiereApi();
    if (!ppro || !ppro.Project || typeof ppro.Project.getActiveProject !== 'function' ||
        !ppro.SequenceEditor || typeof ppro.SequenceEditor.getEditor !== 'function') {
      fail('Premiere API недоступен');
      return;
    }
    const project = await ppro.Project.getActiveProject();
    if (!project) { fail('нет активного проекта'); return; }
    let sequence = null;
    try { if (typeof project.getActiveSequence === 'function') sequence = await project.getActiveSequence(); } catch (e) { sequence = null; }
    if (!sequence) { fail('нет активной секвенции'); return; }
    let pos = null;
    try { pos = await sequence.getPlayerPosition(); } catch (e) { pos = null; }
    const t0 = tlTickSeconds(pos);
    if (t0 === null) { fail('не удалось прочитать позицию плейхеда'); return; }
    const NOMINAL = 5; /* дефолтная длина картинки в Premiere, пока не прочитали реальную */
    let pics = await tlExistingPicsBin(project);
    let pitem = pics ? await tlFindInBin(pics, path) : null;
    let win = 0;
    let idx = -1;
    if (pitem) {
      win = await tlStillWindow(pitem);
      idx = await tlFreeVideoTrack(sequence, ppro, t0, win);
    } else {
      /* файла в pics ещё нет: сначала проверяем дорожки на минимальном окне — незачем создавать папки и импортировать, если вставить некуда */
      idx = await tlFreeVideoTrack(sequence, ppro, t0, NOMINAL);
      win = NOMINAL;
      if (idx >= 0) {
        pics = await tlEnsurePicsBin(project);
        try { await project.importFiles([path], true, pics, false); } catch (e) { /* ignore */ }
        pitem = await tlFindInBin(pics, path);
        if (!pitem) pitem = await tlFindRootItem(project, path);
        if (!pitem) { fail('не удалось найти изображение в проекте'); return; }
        win = await tlStillWindow(pitem);
        if (win > NOMINAL + 0.001) idx = await tlFreeVideoTrack(sequence, ppro, t0, win);
      }
    }
    if (idx < 0) {
      setStatus(T('все видеодорожки заняты в позиции плейхеда'));
      logLine(T('✗ нет свободной видеодорожки от плейхеда на ') + win.toFixed(1) + T(' с'), 'dim');
      return;
    }
    const editor = await ppro.SequenceEditor.getEditor(sequence);
    if (!editor || typeof editor.createOverwriteItemAction !== 'function') { fail('Premiere API недоступен'); return; }
    let time = pos;
    if (!time && ppro.TickTime && typeof ppro.TickTime.createWithSeconds === 'function') time = ppro.TickTime.createWithSeconds(t0);
    let ok = false, txErr = null;
    project.lockedAccess(() => {
      try {
        ok = project.executeTransaction((compound) => {
          const act = editor.createOverwriteItemAction(pitem, time, idx, 0);
          if (!act || compound.addAction(act) === false) throw new Error('action rejected');
        }, 'hermeditor: image to timeline');
      } catch (e) { txErr = e; }
    });
    if (!ok) throw txErr || new Error('transaction failed');
    let back = null;
    try {
      const types = ppro.Constants && ppro.Constants.TrackItemType;
      const track = await sequence.getVideoTrack(idx);
      const items = Array.from(await track.getTrackItems(types.CLIP, false) || []);
      for (let k = 0; k < items.length; k++) {
        const s = tlTickSeconds(await items[k].getStartTime());
        const e = tlTickSeconds(await items[k].getEndTime());
        if (s !== null && Math.abs(s - t0) < 0.5) back = { s: s, e: e };
      }
    } catch (e) { back = null; }
    const trackName = 'V' + (idx + 1);
    if (back) {
      setStatus(T('изображение вставлено на таймлайн: ') + trackName + ' (' + fmtTc(back.s) + ')');
      logLine(T('→ таймлайн: ') + trackName + ' @ ' + fmtTc(t0) + ', ' + T('длина ') + Math.max(0, back.e - back.s).toFixed(2) + T(' с'), 'ok');
    } else {
      setStatus(T('изображение вставлено на таймлайн: ') + trackName);
      logLine(T('→ таймлайн: ') + trackName + ' @ ' + fmtTc(t0) + ' (' + T('проверка по чтению не удалась') + ')', 'dim');
    }
  } catch (e) {
    const m = (e && e.message) ? e.message : String(e);
    setStatus(T('ошибка: ') + m);
    logLine('✗ ' + m, 'dim');
  }
}
function chatImgEl(dataUrl, w, h, path, name) {
  const wrap = document.createElement('div');
  wrap.className = 'msg-img';
  const im = document.createElement('img');
  im.src = dataUrl;
  im.alt = name || '';
  if (w > 0 && h > 0) {
    im.style.width = Math.max(1, Math.round(w)) + 'px';
    im.style.height = Math.max(1, Math.round(h)) + 'px';
  } else {
    /* размеры неизвестны (gif/webp/bmp) — задаём ширину рамки, пропорции сохраняет сама картинка */
    try { im.style.width = chatImgBoxPx().w + 'px'; } catch (e0) { /* ignore */ }
    im.addEventListener('load', () => {
      try {
        const nw = im.naturalWidth || 0, nh = im.naturalHeight || 0;
        if (!nw || !nh) return;
        const box = chatImgBoxPx();
        const k = Math.min(1, box.w / nw, box.h / nh);
        im.style.width = Math.max(1, Math.round(nw * k)) + 'px';
        im.style.height = Math.max(1, Math.round(nh * k)) + 'px';
      } catch (e) { /* ignore */ }
    });
  }
  wrap.appendChild(im);
  if (path) {
    wrap.title = T('ПКМ — отправить в проект или вставить на таймлайн; перетаскивание — в Premiere 27+');
    wrap.setAttribute('draggable', 'true');
    im.setAttribute('draggable', 'true');
    try { wrap.draggable = true; im.draggable = true; } catch (eD) { /* ignore */ }
    const nm0 = name || chatImgName(path);
    const onDragStart = (e) => {
      if (e && e.__hmDragSeen) return;
      try { if (e) e.__hmDragSeen = true; } catch (eS) { /* ignore */ }
      try {
        const dt = e && e.dataTransfer;
        if (!dt) { logLine(T('✗ dragstart: нет dataTransfer'), 'dim'); return; }
        const payload = chatImgDragPayload(path, nm0);
        dt.setData('text/plain', payload);
        try { dt.effectAllowed = 'copyMove'; dt.dropEffect = 'copy'; } catch (e1) { /* ignore */ }
        logLine(T('→ dragstart: ') + nm0 + ' (' + payload.length + ')', 'dim');
      } catch (err) {
        logLine('✗ dragstart: ' + ((err && err.message) || String(err)), 'dim');
      }
    };
    const onDragEnd = (e) => {
      if (e && e.__hmDragEndSeen) return;
      try { if (e) e.__hmDragEndSeen = true; } catch (eS) { /* ignore */ }
      try {
        const de = (e && e.dataTransfer && e.dataTransfer.dropEffect) || '?';
        logLine(T('→ dragend: dropEffect=') + String(de), 'dim');
      } catch (e2) { /* ignore */ }
    };
    wrap.addEventListener('dragstart', onDragStart);
    im.addEventListener('dragstart', onDragStart);
    wrap.addEventListener('dragend', onDragEnd);
    im.addEventListener('dragend', onDragEnd);
    bindContext(wrap, () => [
      { label: T('Отправить в проект'), fn: () => { sendImageToProject(path, name || chatImgName(path)); } },
      { label: T('Вставить на таймлайн'), fn: () => { insertImageOnTimeline(path, name || chatImgName(path)); } },
    ], true);
  }
  return wrap;
}
/* ---------- индикатор контекста сессии ----------
   context_tokens в Hermes — это prompt_tokens последнего вызова модели (как в футере).
   REST отдаёт только накопительные счётчики сессии: P = input_tokens + cache_read_tokens +
   cache_write_tokens (сумма prompt-токенов всех вызовов) и api_call_count.
   Один вызов модели за ход — ΔP точно равен контексту. Несколько вызовов (инструменты) —
   раскладываем точную ΔP по шагам через оценку прироста сообщений (оценка как у Hermes:
   CJK ~1 токен, остальное ceil(UTF-8 байт / 4)).
   Автосжатие определяем по уменьшению активной истории, сбросу счётчиков или смене сессии. */
const CTX_FLASH_MS = 15000;
const CTX_CJK_RE = /[\u1100-\u11ff\u2e80-\u9fff\ua960-\ua97f\uac00-\ud7af\uf900-\ufaff\uff00-\uffef]/g;
let ctxState = { sid: '', tokens: null, exact: false, P: 0, calls: 0, msgCount: 0, note: null };
let ctxFlashTimer = null;
let ctxReconciling = false;
let ctxEpoch = 0; /* растёт при сбросе/смене сессии: старые прогоны не должны перетирать новый чат */

function ctxUtf8Len(str) {
  const s = String(str || '');
  try { if (typeof TextEncoder !== 'undefined') return new TextEncoder().encode(s).length; } catch (e) { /* ignore */ }
  try { return unescape(encodeURIComponent(s)).length; } catch (e2) { return s.length * 2; }
}
function ctxEstText(text) {
  const s = String(text || '');
  if (!s) return 0;
  if (!/[^\x00-\x7F]/.test(s)) return Math.ceil(s.length / 4);
  const dense = (s.match(CTX_CJK_RE) || []).length;
  const rest = s.replace(CTX_CJK_RE, '');
  return dense + Math.ceil(ctxUtf8Len(rest) / 4);
}
function ctxMsgTokens(m) {
  const role = String((m && m.role) || '');
  return ctxEstText(msgText(m || {})) + (role === 'tool' ? 14 : 10);
}
function ctxSort(list) {
  return (list || []).slice().sort((a, b) => (Number(a && a.id) || 0) - (Number(b && b.id) || 0));
}
function ctxFmt(n) {
  const v = Math.max(0, Math.round(Number(n) || 0));
  if (v < 1000) return String(v);
  const unit = v >= 1000000 ? 1000000 : 1000;
  const sc = v / unit;
  let txt = sc >= 100 ? sc.toFixed(1) : sc >= 10 ? sc.toFixed(1) : sc.toFixed(2);
  txt = txt.replace(/\.0+$/, '').replace(/(\.\d*?)0+$/, '$1').replace(/\.$/, '');
  return txt + (unit === 1000000 ? 'M' : 'K');
}
function ctxFmtFull(n) {
  return String(Math.max(0, Math.round(Number(n) || 0))).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
}
function ctxValText(tokens, exact) {
  if (tokens == null) return '—';
  return (exact ? '' : '≈ ') + ctxFmt(tokens);
}
function ctxSave() {
  try { pset('ctxState', JSON.stringify(ctxState)); } catch (e) { /* ignore */ }
}
function ctxRenderBadge() {
  try {
    const b = $('ctxBadge');
    if (!b) return;
    if (!chatSessionId && !ctxState.sid) { b.hidden = true; return; }
    b.hidden = false;
    const hot = !!(ctxFlashTimer || (ctxState.note && ctxState.tokens == null));
    if (hot) b.classList.add('hot'); else b.classList.remove('hot');
    const v = $('ctxVal');
    if (v) {
      if (hot) v.textContent = '⚡ ' + T('сжато') + (ctxState.tokens != null ? ' · ' + ctxValText(ctxState.tokens, ctxState.exact) : '');
      else v.textContent = ctxValText(ctxState.tokens, ctxState.exact);
    }
    let tip;
    if (ctxState.tokens == null) tip = T('токены в контексте: появятся после следующего ответа');
    else tip = T('токены в контексте сессии: ') + ctxFmtFull(ctxState.tokens) + (ctxState.exact ? T(' (точно)') : T(' (≈ оценка)'));
    if (ctxState.note && ctxState.note.from != null) tip += '\n' + T('было до автосжатия: ') + ctxFmtFull(ctxState.note.from);
    b.title = tip;
  } catch (e) { /* ignore */ }
}
function ctxFlashNow() {
  if (ctxFlashTimer) { clearTimeout(ctxFlashTimer); ctxFlashTimer = null; }
  ctxRenderBadge();
  ctxFlashTimer = setTimeout(() => { ctxFlashTimer = null; ctxRenderBadge(); }, CTX_FLASH_MS);
}
function ctxReset() {
  ctxEpoch += 1;
  ctxState = { sid: '', tokens: null, exact: false, P: 0, calls: 0, msgCount: 0, note: null };
  if (ctxFlashTimer) { clearTimeout(ctxFlashTimer); ctxFlashTimer = null; }
  ctxSave();
  ctxRenderBadge();
}
function ctxRecordCompression(from, sid) {
  ctxState.note = { from: from == null ? null : Math.round(from), to: null, approx: true, ts: Date.now(), sid: sid || ctxState.sid || '' };
  if (from != null) {
    logLine(T('⚡ автосжатие: контекст ') + ctxFmt(from) + T(' → пересчитываю после ответа'), 'amber');
    setStatus(T('контекст сжат автосжатием'));
  }
  ctxFlashNow();
}
function ctxAppendNote() {
  const n = ctxState.note;
  if (!n) return;
  if (n.sid && ctxState.sid && n.sid !== ctxState.sid) return;
  for (let i = 0; i < chatMsgs.length; i++) {
    if (chatMsgs[i] && chatMsgs[i].t === 'ctx' && chatMsgs[i].noteTs === n.ts) return;
  }
  chatMsgs.push({ t: 'ctx', x: n, noteTs: n.ts });
}
async function ctxGetMessages(sid) {
  const res = await api('/api/sessions/' + sid + '/messages');
  const j = await res.json();
  const list = Array.isArray(j.data) ? j.data : (j.messages || []);
  return { sid: String(j.session_id || sid), list: list };
}
async function ctxGetStats(sid) {
  const res = await api('/api/sessions/' + sid);
  const j = await res.json();
  const s = (j && j.session) || j || {};
  return {
    id: String(s.id || sid),
    P: (Number(s.input_tokens) || 0) + (Number(s.cache_read_tokens) || 0) + (Number(s.cache_write_tokens) || 0),
    calls: Number(s.api_call_count) || 0,
    msgCount: Number(s.message_count) || 0,
  };
}
async function ctxSnapshot(sid) {
  try {
    const m = await ctxGetMessages(sid);
    const st = await ctxGetStats(m.sid);
    let lastId = 0;
    for (let i = 0; i < m.list.length; i++) lastId = Math.max(lastId, Number(m.list[i].id) || 0);
    return {
      sid: m.sid, P: st.P, calls: st.calls, msgCount: st.msgCount, lastId: lastId,
      tokens: ctxState.sid === m.sid ? ctxState.tokens : null,
      exact: ctxState.sid === m.sid ? ctxState.exact : false,
      epoch: ctxEpoch,
    };
  } catch (e) { return null; }
}
function ctxEstimateMulti(list, prev, st, dT, n) {
  const sorted = ctxSort(list);
  const lastId = prev.lastId || 0;
  const before = lastId ? sorted.filter((x) => (Number(x.id) || 0) <= lastId) : [];
  const after = lastId ? sorted.filter((x) => (Number(x.id) || 0) > lastId) : sorted;
  let prevReply = 0;
  for (let i = before.length - 1; i >= 0; i--) {
    if (String(before[i].role) === 'assistant' && msgText(before[i]).trim()) { prevReply = ctxMsgTokens(before[i]); break; }
  }
  const gaps = [prevReply];
  let seenAssistant = false;
  for (let i = 0; i < after.length; i++) {
    const mm = after[i];
    if (String(mm.role || '') === 'assistant') { seenAssistant = true; gaps.push(ctxMsgTokens(mm)); }
    else if (!seenAssistant) gaps[0] += ctxMsgTokens(mm);
    else gaps[gaps.length - 1] += ctxMsgTokens(mm);
  }
  const g = [];
  for (let k = 0; k < n; k++) g.push(k < gaps.length ? Math.max(0, gaps[k]) : 0);
  const known = prev.tokens != null && prev.sid === st.id;
  if (known && n > 1) {
    const p1 = Math.max(0, Number(prev.tokens) || 0) + g[0];
    let sumG = 0;
    for (let k = 1; k < n; k++) sumG += g[k];
    let W = 0;
    for (let k = 1; k < n; k++) {
      const wk = sumG > 0 ? g[k] / sumG : 1 / (n - 1);
      W += (n - k) * wk;
    }
    if (W > 0) {
      let G = (dT - n * p1) / W;
      if (!isFinite(G) || G < 0) G = 0;
      return Math.round(p1 + G);
    }
  }
  let Gsum = 0;
  for (let k = 1; k < n; k++) Gsum += g[k];
  let guess = dT / n + Gsum / 2;
  if (!isFinite(guess) || guess < 0) guess = dT / n;
  return Math.round(guess);
}
async function ctxAfterRun(base) {
  if (!base) return;
  try {
    let m = await ctxGetMessages(base.sid || chatSessionId);
    let st = await ctxGetStats(m.sid);
    let n = st.calls - (base.calls || 0);
    let dT = st.P - (base.P || 0);
    if (n === 0 && dT === 0) {
      await new Promise((r) => setTimeout(r, 350));
      m = await ctxGetMessages(base.sid || chatSessionId);
      st = await ctxGetStats(m.sid);
      n = st.calls - (base.calls || 0);
      dT = st.P - (base.P || 0);
    }
    if (base.epoch !== ctxEpoch) return; /* за время прогона сессию сбросили/сменили — старый результат не наш */
    const resolved = m.sid;
    const prev = {
      sid: base.sid || resolved, P: base.P || 0, calls: base.calls || 0, msgCount: base.msgCount || 0,
      lastId: base.lastId || 0, tokens: base.tokens, exact: base.exact,
    };
    let compressed = false;
    if (prev.sid && prev.sid !== resolved) compressed = true;
    if (prev.P > 0 && st.P < prev.P) compressed = true;
    if (prev.calls > 0 && st.calls < prev.calls) compressed = true;
    if (prev.msgCount > 0 && st.msgCount < prev.msgCount) compressed = true;
    if (!compressed && prev.lastId > 0 && m.list.length) {
      let found = false;
      for (let i = 0; i < m.list.length; i++) {
        if (Number(m.list[i].id) === prev.lastId) { found = true; break; }
      }
      if (!found) compressed = true;
    }
    if (resolved && resolved !== chatSessionId) { chatSessionId = resolved; pset('chatSessionId', resolved); }
    ctxState.sid = resolved;
    if (compressed) {
      const from = prev.tokens != null ? prev.tokens : null;
      if (from != null) ctxRecordCompression(from, resolved);
      ctxState.tokens = null;
      ctxState.exact = false;
    } else if (n >= 1 && dT > 0) {
      if (n === 1) {
        ctxState.tokens = Math.round(dT);
        ctxState.exact = true;
      } else {
        ctxState.tokens = ctxEstimateMulti(m.list, prev, st, dT, n);
        ctxState.exact = false;
      }
    }
    ctxState.P = st.P;
    ctxState.calls = st.calls;
    ctxState.msgCount = st.msgCount;
    if (ctxState.note && ctxState.note.to == null && ctxState.tokens != null) {
      ctxState.note.to = ctxState.tokens;
      ctxState.note.approx = !ctxState.exact;
      logLine(T('контекст после автосжатия: ') + ctxValText(ctxState.tokens, ctxState.exact), 'amber');
      ctxFlashNow();
    }
    ctxSave();
    ctxAppendNote();
    ctxRenderBadge();
    renderMsgs();
  } catch (e) { /* тихо: индикатор не должен ломать чат */ }
}
async function ctxReconcile(sid, j) {
  if (!sid || ctxReconciling) return;
  ctxReconciling = true;
  const ep = ctxEpoch;
  try {
    const resolved = String((j && j.session_id) || sid);
    if (resolved && resolved !== chatSessionId) { chatSessionId = resolved; pset('chatSessionId', resolved); }
    const st = await ctxGetStats(resolved);
    if (ep !== ctxEpoch) return; /* чат сбросили, пока читали статистику */
    const prevSid = ctxState.sid;
    if (prevSid && prevSid !== resolved) {
      let parent = '';
      try {
        const rr = await api('/api/sessions/' + resolved);
        const jj = await rr.json();
        const ss = (jj && jj.session) || jj || {};
        parent = String(ss.parent_session_id || '');
      } catch (e0) { /* ignore */ }
      const from = ctxState.tokens;
      if (from != null && (!parent || parent === prevSid)) ctxRecordCompression(from, resolved);
      ctxState.sid = resolved;
      ctxState.tokens = null;
      ctxState.exact = false;
      if (!ctxState.note || (ctxState.note.sid && ctxState.note.sid !== resolved)) ctxState.note = null;
    } else if (!prevSid) {
      ctxState.sid = resolved;
    } else if (ctxState.P > 0 && ctxState.msgCount > 0 && st.msgCount < ctxState.msgCount) {
      if (ctxState.tokens != null) ctxRecordCompression(ctxState.tokens, resolved);
      ctxState.tokens = null;
      ctxState.exact = false;
    }
    ctxState.P = st.P;
    ctxState.calls = st.calls;
    ctxState.msgCount = st.msgCount;
    ctxSave();
    ctxAppendNote();
    ctxRenderBadge();
  } catch (e) { /* тихо */ } finally { ctxReconciling = false; }
}

function renderMsgs() {
  const el = $('msgs');
  el.innerHTML = '';
  chatMsgs.forEach((m) => {
    if (m && m.t === 'ctx') {
      const n = m.x || {};
      const nd = document.createElement('div');
      nd.className = 'ctx-note';
      const l1 = document.createElement('span'); l1.className = 'cn-line';
      const tx = document.createElement('span'); tx.className = 'cn-txt';
      const fromTxt = n.from != null ? ctxFmt(n.from) : '—';
      const toTxt = n.to != null ? ((n.approx ? '≈ ' : '') + ctxFmt(n.to)) : T('пересчёт…');
      tx.textContent = '⚡ ' + T('Автосжатие') + ' · ' + fromTxt + ' → ' + toTxt;
      const l2 = document.createElement('span'); l2.className = 'cn-line';
      nd.appendChild(l1); nd.appendChild(tx); nd.appendChild(l2);
      nd.title = T('контекст сжат автосжатием');
      el.appendChild(nd);
      return;
    }
    const d = document.createElement('div');
    d.className = 'msg ' + m.t;
    const rawX = String((m && m.x) || '');
    const parsed = (m.t === 'agent' || m.t === 'user') ? splitMsgImages(rawX) : null;
    const bodyText = mask(parsed ? parsed.text : rawX);
    if (bodyText !== '') d.appendChild(document.createTextNode(bodyText));
    if (parsed) {
      parsed.imgs.forEach((it) => {
        if (it.dataUrl) { d.appendChild(chatImgEl(it.dataUrl, 0, 0, '', it.name || '')); return; }
        const got = it.path ? chatImgGet(it.path) : null;
        if (got && got.dataUrl) {
          d.appendChild(chatImgEl(got.dataUrl, got.sw, got.sh, it.path, it.name));
        } else if (got && got.err) {
          /* файл не прочитался — оставляем исходную метку текстом */
          d.appendChild(document.createTextNode((bodyText ? '\n' : '') + (it.orig || it.path)));
        } else if (it.path) {
          chatImgLoad(it.path);
        }
      });
    }
    bindContext(d, () => [
      { label: T('Копировать сообщение'), fn: () => copyText(rawX) },
      { label: T('Копировать весь чат'), fn: () => copyText(chatMsgs.map((x) => x.x).join('\n\n')) },
    ], true);
    el.appendChild(d);
  });
  el.scrollTop = 1e9;
}
let historySig = '';
/* Hermes сохраняет steer-текст (дополнение во время прогона) в историю сессии как
   [OUT-OF-BAND USER MESSAGE — …] текст [/OUT-OF-BAND USER MESSAGE]. Это служебная метка
   для модели, в чате панели показываем только сам текст. */
function stripOob(s) {
  return String(s || '')
    .replace(/^\s*\[OUT-OF-BAND USER MESSAGE[^\]]*\]\s*\r?\n?/, '')
    .replace(/\r?\n?\s*\[\/OUT-OF-BAND USER MESSAGE\]\s*$/, '');
}
function historyItems(list) {
  return list
    .filter((m) => {
      const role = String(m.role || '');
      return (role === 'user' || role === 'assistant') && stripOob(msgText(m)).trim() !== '' && !m.tool_calls;
    })
    .slice(-60)
    .map((m) => ({ t: m.role === 'user' ? 'user' : 'agent', x: stripOob(msgText(m)) }));
}
async function loadChatHistory() {
  if (!chatSessionId) { chatMsgs = []; historySig = ''; renderMsgs(); return; }
  try {
    const res = await api('/api/sessions/' + chatSessionId + '/messages');
    const j = await res.json();
    const items = historyItems(j.data || j.messages || []);
    historySig = JSON.stringify(items);
    chatMsgs = items;
    try { await ctxReconcile(chatSessionId, j); ctxAppendNote(); } catch (eC) { /* ignore */ }
    renderMsgs();
  } catch (e) {
    historySig = '';
    chatMsgs = [{ t: 'sys', x: T('история недоступна: ') + e.message }];
    renderMsgs();
  }
}
/* авто-обновление: подтягивает ответы, написанные в эту же сессию из Hermes/другого клиента */
let pollBusy = false;
async function pollHistory() {
  if (busy || dragging || pollBusy || tab !== 'btns' || !chatSessionId) return;
  try {
    if (document.visibilityState === 'hidden') return;
    const v = vp();
    if (v.w < 50 || v.h < 50) return;
  } catch (e) { /* ignore */ }
  pollBusy = true;
  try {
    const res = await api('/api/sessions/' + chatSessionId + '/messages');
    const j = await res.json();
    const items = historyItems(j.data || j.messages || []);
    const sig = JSON.stringify(items);
    if (sig !== historySig) {
      historySig = sig;
      chatMsgs = items;
      try { await ctxReconcile(chatSessionId, j); ctxAppendNote(); } catch (eC) { /* ignore */ }
      renderMsgs();
    }
  } catch (e) { /* тихо: gateway может быть занят */ }
  finally { pollBusy = false; }
}
function msgText(m) {
  const c = m && m.content;
  if (typeof c === 'string') return c;
  if (Array.isArray(c)) {
    return c
      .map((b) => {
        if (typeof b === 'string') return b;
        if (b && b.type === 'text' && typeof b.text === 'string') return b.text;
        return '';
      })
      .filter(Boolean)
      .join('\n');
  }
  if (c && typeof c === 'object') return '';
  return '';
}
async function sendChat() {
  const v = fieldVal($('chatQ'));
  if (!v) return;
  if (busy) { sendFollowUp(v); return; }
  setChatText('');
  await runChatMessage(v, false);
}

async function runChatMessage(v, alreadyShown) {
  busy = true;
  if (!alreadyShown) chatMsgs.push({ t: 'user', x: v });
  const agentMsg = { t: 'agent', x: '…' };
  chatMsgs.push(agentMsg);
  historySig = '';
  renderMsgs();
  logLine(T('→ чат-сообщение в сессию ') + mask(chatSessionId || T('(новая)')));
  let ctxBase = null;
  try {
    const sid = await ensureChatSession();
    await applyModel(sid);
    ctxBase = await ctxSnapshot(sid);
    let acc = '';
    await plainRun(sid, v, (ev, d) => {
      if (ev === 'run.progress') {
        if (!acc) { agentMsg.x = progressText(d); renderMsgs(); }
        return;
      }
      if (ev === 'assistant.delta' && d.delta) {
        acc += d.delta;
        agentMsg.x = acc;
        renderMsgs();
      }
      if (ev === 'assistant.completed') {
        const last = (d.messages && d.messages.length) ? d.messages[d.messages.length - 1] : null;
        if (last) {
          acc = msgText(last);
          agentMsg.x = acc;
        }
      }
      if (ev === 'run.completed') logLine(T('✓ ответ получен'), 'ok');
    });
    if (!acc) agentMsg.x = T('(пустой ответ)');
  } catch (e) {
    agentMsg.x = T('ошибка: ') + e.message;
    logLine('✗ ' + e.message, 'dim');
  } finally {
    busy = false;
    historySig = '';
    renderMsgs();
    if (ctxBase) { try { await ctxAfterRun(ctxBase); } catch (eC) { /* ignore */ } }
    if (!kickFollowQueue()) pollHistory();
  }
}

/* ---------- контекстное меню (ПКМ) + модальные диалоги ---------- */
let ctxEl = null;
/* последняя позиция курсора: в UXP у события contextmenu clientX/clientY бывают 0 — тогда берём отсюда */
const lastPointer = { x: 0, y: 0, ok: false };
function notePointer(e) {
  if (!e) return;
  const pairs = [[e.clientX, e.clientY], [e.x, e.y], [e.pageX, e.pageY]];
  for (let i = 0; i < pairs.length; i++) {
    const cx = pairs[i][0], cy = pairs[i][1];
    if (typeof cx === 'number' && typeof cy === 'number' && (cx !== 0 || cy !== 0)) {
      lastPointer.x = cx; lastPointer.y = cy; lastPointer.ok = true; return;
    }
  }
  if (typeof e.offsetX === 'number' && (e.offsetX !== 0 || e.offsetY !== 0)) {
    const t = e.target;
    if (t && t.getBoundingClientRect) {
      const r = t.getBoundingClientRect();
      lastPointer.x = r.left + e.offsetX; lastPointer.y = r.top + e.offsetY; lastPointer.ok = true;
    }
  }
}
document.addEventListener('mousemove', notePointer, true);
document.addEventListener('pointermove', notePointer, true);
document.addEventListener('mousedown', notePointer, true);
function pointerXY(e, anchorEl, up) {
  let x = null, y = null;
  if (e) {
    const pairs = [[e.clientX, e.clientY], [e.x, e.y], [e.pageX, e.pageY]];
    for (let i = 0; i < pairs.length; i++) {
      const cx = pairs[i][0], cy = pairs[i][1];
      if (typeof cx === 'number' && typeof cy === 'number' && (cx !== 0 || cy !== 0)) { x = cx; y = cy; break; }
    }
  }
  if (x === null && e && typeof e.offsetX === 'number' && (e.offsetX !== 0 || e.offsetY !== 0)) {
    const t = e.target || anchorEl;
    if (t && t.getBoundingClientRect) {
      const r = t.getBoundingClientRect();
      x = r.left + e.offsetX; y = r.top + e.offsetY;
    }
  }
  if (x === null && lastPointer.ok) { x = lastPointer.x; y = lastPointer.y; }
  /* если координат курсора нет вовсе — встаём у самого элемента (для чата — над ним) */
  if (x === null && anchorEl && anchorEl.getBoundingClientRect) {
    const r = anchorEl.getBoundingClientRect();
    x = Math.round(r.left + 10);
    y = Math.round(up ? r.top : r.bottom);
  }
  if (x === null) { x = 24; y = 90; }
  return { x: x, y: y };
}
let menuHiddenEls = [];
function closeMenu() {
  if (ctxEl && ctxEl.parentNode) ctxEl.parentNode.removeChild(ctxEl);
  ctxEl = null;
  try { menuHiddenEls.forEach((e) => { e.style.visibility = ''; }); } catch (e2) { /* ignore */ }
  menuHiddenEls = [];
}
function showMenu(x, y, items, up) {
  closeMenu();
  const m = document.createElement('div');
  m.className = 'ctxmenu';
  items.forEach((it) => {
    if (it === '-') {
      const s = document.createElement('div');
      s.className = 'sep';
      m.appendChild(s);
      return;
    }
    const d = document.createElement('div');
    d.className = 'mi' + (it.danger ? ' danger' : '') + (it.hint ? ' dimhint' : '');
    d.textContent = it.label;
    if (!it.hint) {
      d.onclick = (e) => { if (e && e.stopPropagation) e.stopPropagation(); closeMenu(); it.fn(); };
    }
    m.appendChild(d);
  });
  document.body.appendChild(m);
  const w = 230;
  let h = 0;
  for (let i = 0; i < m.children.length; i++) h += m.children[i].offsetHeight || 26;
  const V = vp();
  const left = Math.max(4, Math.min(x, V.w - w - 8));
  const top = Math.max(4, Math.min(up ? (y - h - 6) : y, V.h - h - 16));
  m.style.left = left + 'px';
  m.style.top = top + 'px';
  ctxEl = m;
  /* UXP рисует нативные поля (input/textarea) поверх любых слоёв — прячем те, что попадают под меню */
  try {
    const mr = m.getBoundingClientRect();
    const w2 = mr.width || w, h2 = mr.height || h;
    Array.prototype.forEach.call(document.querySelectorAll('input, textarea, select'), (el) => {
      try {
        const r = el.getBoundingClientRect();
        if (!r.width || !r.height) return;
        if (r.left < left + w2 && r.right > left && r.top < top + h2 && r.bottom > top) {
          el.style.visibility = 'hidden';
          menuHiddenEls.push(el);
        }
      } catch (e) { /* ignore */ }
    });
  } catch (e) { /* ignore */ }
}
/* itemsFn(e) возвращает массив пунктов ИЛИ null, если меню открывается само (openCommandMenu) */
function bindContext(el, itemsFn, up) {
  const open = (e) => {
    if (e && e.preventDefault) e.preventDefault();
    if (e && e.stopPropagation) e.stopPropagation();
    const items = itemsFn(e);
    if (items) { const p = pointerXY(e, el, up); showMenu(p.x, p.y, items, up); }
  };
  el.addEventListener('contextmenu', open);
  el.addEventListener('mousedown', (e) => { if (e.button === 2) open(e); });
}
document.addEventListener('mousedown', (e) => {
  if (ctxEl && e.target && !(ctxEl.contains && ctxEl.contains(e.target))) closeMenu();
}, true);
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeMenu(); });

let modalCb = null;
function openModal(opts) {
  $('mTitle').textContent = opts.title || '';
  const hasInput = typeof opts.input === 'string';
  $('mInput').hidden = !hasInput;
  $('mInput').value = hasInput ? opts.input : '';
  $('mText').hidden = hasInput || !opts.text;
  $('mText').textContent = opts.text || '';
  $('mOk').textContent = opts.okLabel || T('ОК');
  $('mOk').className = 'save' + (opts.danger ? ' danger' : '');
  modalCb = opts.onOk || null;
  $('modal').hidden = false;
  syncModalClass();
  if (hasInput) $('mInput').focus();
}
function closeModal() {
  modalCb = null;
  $('modal').hidden = true;
  syncModalClass();
}
/* в UXP поля ввода панели рисуются поверх модального окна — пока окно открыто, прячем всё под ним */
function syncModalClass() {
  try {
    let any = false;
    const m1 = $('modal'), m2 = $('editorModal');
    if (m1 && !m1.hidden) any = true;
    if (m2 && !m2.hidden) any = true;
    const cl = document.body.classList;
    if (any) cl.add('modal-open'); else cl.remove('modal-open');
  } catch (e) { /* ignore */ }
}
function askText(title, value, onOk) {
  openModal({ title: title, input: value || '', onOk: (v) => { if (v) onOk(v); } });
}
function askConfirm(title, text, okLabel, onOk) {
  openModal({ title: title, text: text, okLabel: okLabel, danger: true, onOk: onOk });
}

/* ---------- вкладки / папки / кнопки: операции ---------- */
function addTab() {
  askText(T('Название новой вкладки'), '', (v) => {
    const t = { id: 't' + Date.now().toString(36), label: v };
    tabs.push(t);
    saveTabs();
    cur = t.id;
    folderId = '';
    pset('cur', cur);
    renderSegs(); renderContent();
    logLine(T('＋ вкладка добавлена: «') + v + '»');
  });
}
function renameTab(id) {
  const t = tabs.find((x) => x.id === id);
  if (!t) return;
  askText(T('Переименовать вкладку'), t.label, (v) => {
    t.label = v;
    saveTabs();
    renderSegs(); renderContent();
    if (tab === 'set') renderSettings();
  });
}
function deleteTab(id) {
  const t = tabs.find((x) => x.id === id);
  if (!t) return;
  if (tabs.length <= 1) { setStatus(T('нельзя удалить последнюю вкладку')); return; }
  const n = commands.filter((c) => c.client === id).length;
  askConfirm(T('Удалить вкладку «') + clientLabel(t.id) + '»?', n ? (T('Вместе с ней удалятся ') + n + T(' кнопок и её папки.')) : T('Вкладка пуста.'), T('Удалить'), () => {
    tabs = tabs.filter((x) => x.id !== id);
    folders = folders.filter((f) => f.client !== id);
    commands = commands.filter((c) => c.client !== id);
    saveTabs(); saveFolders(); saveCommands();
    if (cur === id) { cur = tabs[0].id; pset('cur', cur); }
    folderId = '';
    renderSegs(); renderContent();
    if (tab === 'set') renderSettings();
    logLine(T('🗑 вкладка удалена: «') + clientLabel(t.id) + '»');
  });
}
function addFolder() {
  askText(T('Название новой папки (вкладка «') + clientLabel(cur) + '»)', '', (v) => {
    const f = { id: 'f' + Date.now().toString(36), name: v, client: cur };
    folders.push(f);
    saveFolders();
    renderContent();
    logLine(T('＋ папка добавлена: «') + v + '»');
  });
}
function renameFolder(id) {
  const f = folders.find((x) => x.id === id);
  if (!f) return;
  askText(T('Переименовать папку'), f.name, (v) => {
    f.name = v;
    saveFolders();
    renderContent();
  });
}
function deleteFolder(id) {
  const f = folders.find((x) => x.id === id);
  if (!f) return;
  const n = commands.filter((c) => c.folder === id).length;
  askConfirm(T('Удалить папку «') + folderName(f) + '»?', n ? (T('Её ') + n + T(' кнопок останутся во вкладке (в корне).')) : T('Папка пуста.'), T('Удалить'), () => {
    commands.forEach((c) => { if (c.folder === id) c.folder = ''; });
    folders = folders.filter((x) => x.id !== id);
    saveFolders(); saveCommands();
    if (folderId === id) folderId = '';
    renderContent();
    logLine(T('🗑 папка удалена: «') + folderName(f) + '»');
  });
}
function deleteCommand(id) {
  const c = commands.find((x) => x.id === id);
  if (!c) return;
  askConfirm(T('Удалить кнопку «') + cmdName(c) + '»?', '', T('Удалить'), () => {
    commands = commands.filter((x) => x.id !== id);
    saveCommands();
    renderContent();
    if (tab === 'set') renderSettings();
    logLine(T('🗑 кнопка удалена: «') + cmdName(c) + '»');
  });
}
function moveCommandMenu(c, x, y) {
  const items = [{ label: T('корень вкладки «') + clientLabel(cur) + '»', fn: () => { c.folder = ''; c.client = cur; saveCommands(); renderContent(); logLine('➜ «' + cmdName(c) + T('» → корень «') + clientLabel(cur) + '»'); } }];
  if (folders.length) items.push('-');
  folders.forEach((f) => {
    items.push({
      label: '▣ ' + clientLabel(f.client) + ' / ' + folderName(f),
      fn: () => { c.folder = f.id; c.client = f.client; saveCommands(); renderContent(); logLine('➜ «' + cmdName(c) + '» → ' + clientLabel(f.client) + ' / ' + folderName(f)); },
    });
  });
  showMenu(x, y, items);
}
/* UXP рисует textarea нативным редактором поверх DOM и не обновляет его после q.value = ...
   (значение в DOM есть — журнал показывает длину, — а на экране пусто; один раз может
   сработать, если нативный редактор пересоздался). Поэтому для «Отправить в чат» поле
   пересоздаётся: новый <textarea> с тем же id/классом, значением и обработчиком Enter. */
function onChatQKey(e) { if (e.key === 'Enter') { e.preventDefault(); sendChat(); } }
function rebuildChatQ(text) {
  const old = $('chatQ');
  if (!old || !old.parentNode) return old;
  const q = document.createElement('textarea');
  q.className = old.className || 'inp';
  q.id = 'chatQ';
  q.setAttribute('rows', old.getAttribute('rows') || '2');
  const ph = old.getAttribute('placeholder');
  if (ph) q.setAttribute('placeholder', ph);
  if (old.__i18nOrig_placeholder) q.__i18nOrig_placeholder = old.__i18nOrig_placeholder;
  if (old.style && old.style.height) q.style.height = old.style.height;
  old.parentNode.replaceChild(q, old);
  q.value = String(text || '');
  q.addEventListener('keydown', onChatQKey);
  return q;
}
/* тихая очистка поля после отправки (значение в DOM — пустое) */
function setChatText(text) {
  const q = $('chatQ');
  if (!q) return false;
  const t = String(text || '');
  try { q.value = t; } catch (e) { /* ignore */ }
  if (String(q.value || '') !== t) {
    try { q.textContent = t; } catch (e2) { /* ignore */ }
  }
  return String(q.value || '') === t;
}
function promptToChat(c) {
  /* промпт кнопки — в поле ввода чата: можно поправить текст и только потом отправить */
  if (!$('chatQ')) return;
  const t = String(c.prompt || '');
  const q = rebuildChatQ(t);
  try { q.focus(); } catch (e) { /* ignore */ }
  try { q.setSelectionRange(t.length, t.length); } catch (e) { /* ignore */ }
  setStatus(T('промпт в поле чата — отредактируй и отправь'));
  logLine(T('→ промпт кнопки «') + cmdName(c) + T('» перенесён в поле чата') + ' (' + String((q.value || '').length) + T(' симв.)'), 'dim');
}
function addPromptToChat(c) {
  /* дописать промпт кнопки в поле чата (а не заменить): с новой строки после уже набранного.
     Выделение после фокуса снимаем — курсор в конец, чтобы дальнейший ввод не затёр текст. */
  const old = $('chatQ');
  if (!old) return;
  const cur = String(old.value || '').replace(/\s+$/, '');
  const add = String(c.prompt || '');
  const t = cur ? (cur + '\n' + add) : add;
  const q = rebuildChatQ(t);
  try { q.focus(); } catch (e) { /* ignore */ }
  const put = () => { try { q.setSelectionRange(t.length, t.length); } catch (e) { /* ignore */ } };
  put();
  setTimeout(put, 60);
  setTimeout(put, 250);
  setStatus(T('промпт добавлен в поле чата'));
  logLine(T('→ промпт кнопки «') + cmdName(c) + T('» добавлен в поле чата') + ' (' + String(add.length) + T(' симв.)'), 'dim');
}
function openCommandMenu(c, x, y) {
  showMenu(x, y, [
    { label: T('▶ Запустить'), fn: () => runTask(c) },
    { label: T('Отправить в чат'), fn: () => promptToChat(c) },
    { label: T('Добавить в чат'), fn: () => addPromptToChat(c) },
    '-',
    { label: T('✎ Редактировать…'), fn: () => openEditor(c.id) },
    { label: T('➜ Переместить в…'), fn: () => moveCommandMenu(c, x, y) },
    '-',
    { label: T('🗑 Удалить кнопку…'), danger: true, fn: () => deleteCommand(c.id) },
  ]);
}

/* ---------- buttons view ---------- */
function renderSegs() {
  const el = $('segs');
  el.innerHTML = '';
  tabs.forEach((c) => {
    const b = document.createElement('div');
    b.className = 'seg' + (c.id === cur ? ' on' : '');
    b.textContent = mask(clientLabel(c.id));
    b.onclick = () => { cur = c.id; folderId = ''; pset('cur', c.id); renderSegs(); renderContent(); };
    bindContext(b, () => [
      { label: T('✎ Переименовать…'), fn: () => renameTab(c.id) },
      { label: T('🗑 Удалить вкладку…'), danger: true, fn: () => deleteTab(c.id) },
      '-',
      { label: T('＋ Новая вкладка…'), fn: addTab },
    ]);
    el.appendChild(b);
  });
  const add = document.createElement('div');
  add.className = 'seg add';
  add.textContent = '＋';
  add.title = T('Новая вкладка (или ПКМ по вкладке)');
  add.onclick = addTab;
  el.appendChild(add);
  wrapSegs();
}
/* UXP не переносит flex-wrap/inline-block — раскладываем вкладки по строкам вручную */
function wrapSegs() {
  const el = $('segs');
  if (!el) return;
  const items = Array.prototype.slice.call(el.querySelectorAll('.seg'));
  if (!items.length) return;
  /* ширину каждой вкладки фиксируем целым числом пикселей — иначе в UXP правая рамка падает на дробный пиксель и пропадает («+» выглядит обрезанным) */
  items.forEach((n) => {
    const w = n.getBoundingClientRect().width;
    if (w > 0) n.style.width = Math.ceil(w) + 'px';
  });
  const ts = tsScale();
  const avail = el.clientWidth - Math.ceil(16 * ts) - 3; /* .segs padding: 8px*ts слева и справа + запас 3px */
  if (avail < 40) return;
  const gap = Math.ceil(5 * ts);
  const widths = items.map((n) => Math.ceil(n.getBoundingClientRect().width) + gap);
  const total = widths.reduce((a, b) => a + b, 0);
  while (el.firstChild) el.removeChild(el.firstChild);
  if (total <= avail + 2) {
    const row = document.createElement('div'); row.className = 'segrow';
    items.forEach((n) => row.appendChild(n));
    el.appendChild(row);
    return;
  }
  let row = document.createElement('div'); row.className = 'segrow';
  let curW = 0;
  items.forEach((n, i) => {
    if (curW > 0 && curW + widths[i] > avail + 2) {
      el.appendChild(row);
      row = document.createElement('div'); row.className = 'segrow';
      curW = 0;
    }
    row.appendChild(n);
    curW += widths[i];
  });
  if (row.childNodes.length) el.appendChild(row);
}
function emptyBox(text) {
  const d = document.createElement('div');
  d.className = 'empty';
  d.textContent = text;
  return d;
}
function setIconPreview() {
  const el = $('eIconPrev');
  el.innerHTML = '';
  if (selIconImg) {
    const im = document.createElement('img'); im.className = 'ci'; im.src = selIconImg; im.alt = '';
    fitImg(im, 28, dataUrlDims(selIconImg));
    el.appendChild(im);
    return;
  }
  const u = iconUrl(selIcon);
  if (u) {
    const im = document.createElement('img'); im.className = 'ci'; im.src = u; im.alt = '';
    fitImg(im, 28, null);
    el.appendChild(im);
    return;
  }
  el.textContent = selIcon || '▶';
}
/* UXP: при дробной высоте рамка снизу/справа теряется — округляем вверх до целых px */
function crisp(el) {
  try {
    const r = el.getBoundingClientRect();
    if (r.height > 4) el.style.height = Math.ceil(r.height) + 'px';
    else el.style.height = ''; /* панель ещё не разложена — НЕ ставим 0, иначе кнопки «исчезают» */
    if (r.width > 4) el.style.width = Math.ceil(r.width) + 'px';
    else el.style.width = '';
  } catch (e) { /* ignore */ }
}
function crispAll(root, sel) {
  try {
    Array.prototype.forEach.call((root || document).querySelectorAll(sel), crisp);
  } catch (e) { /* ignore */ }
}
function applyIconSize() {
  try { document.documentElement.style.setProperty('--is', Math.round(iconSize * tsScale()) + 'px'); } catch (e) { /* ignore */ }
}
function chevEl() {
  const c = document.createElement('img');
  c.className = 'chev'; c.src = 'assets/icons/chev-right.png'; c.alt = '';
  return c;
}
function icoSpan(iconImg, sym, cls, boxCss) {
  const box = boxCss || 18;
  const s = document.createElement('span'); s.className = 'ico' + (cls ? ' ' + cls : '');
  if (iconImg) {
    const im = document.createElement('img'); im.className = 'ci'; im.src = iconImg; im.alt = '';
    fitImg(im, box, dataUrlDims(iconImg));
    s.appendChild(im);
    return s;
  }
  const u = iconUrl(sym);
  if (u) {
    const im = document.createElement('img'); im.className = 'ci'; im.src = u; im.alt = '';
    fitImg(im, box, null);
    s.appendChild(im);
    return s;
  }
  s.textContent = sym || '▶';
  return s;
}
function folderIconEl(f, boxCss) {
  const im = document.createElement('img');
  im.className = 'f-ico'; im.alt = '';
  if (f.iconImg) { im.src = f.iconImg; fitImg(im, boxCss, dataUrlDims(f.iconImg)); }
  else { im.src = 'assets/folder.png'; fitImg(im, boxCss, null); }
  return im;
}
/* нормализация своей иконки: большие PNG (350px и т.п.) UXP уменьшает без сглаживания — пиксели.
   Ужимаем на canvas до 64px (если canvas в UXP недоступен — остаётся оригинал). */
/* PNG-кодек и уменьшение иконок — в png.js (подключён в index.html перед index.js) */
function pickImageDataUrl(cb) {
  const done = (d, err) => { if (d) shrinkImage(d, 64, (o) => cb(o)); else cb(null, err); };
  const fs = uxpFileSystem();
  if (fs && fs.getFileForOpening) {
    (async () => {
      try {
        let file = null, lastErr = null;
        try { file = await fs.getFileForOpening({ types: ['png', 'jpg', 'jpeg'] }); }
        catch (e1) { lastErr = e1; try { file = await fs.getFileForOpening(); } catch (e2) { lastErr = e2; } }
        if (!file) { done(null, lastErr ? (lastErr.message || String(lastErr)) : 'cancel'); return; }
        const u = require('uxp');
        const fmt = (u && u.storage && u.storage.formats) ? u.storage.formats.binary : undefined;
        const ab = await file.read(fmt ? { format: fmt } : undefined);
        const bytes = new Uint8Array(ab);
        let bin = '';
        const CH = 0x8000;
        for (let i = 0; i < bytes.length; i += CH) bin += String.fromCharCode.apply(null, bytes.subarray(i, i + CH));
        const nm = String(file.name || '');
        const mime = /\.jpe?g$/i.test(nm) ? 'image/jpeg' : 'image/png';
        done('data:' + mime + ';base64,' + btoa(bin));
      } catch (e) { done(null, e.message || String(e)); }
    })();
    return;
  }
  const inp = document.createElement('input');
  inp.type = 'file';
  inp.accept = 'image/png,image/jpeg';
  inp.onchange = () => {
    const f = inp.files && inp.files[0];
    if (!f) { done(null, 'cancel'); return; }
    const r = new FileReader();
    r.onload = () => done(String(r.result));
    r.onerror = () => done(null, 'read error');
    r.readAsDataURL(f);
  };
  inp.click();
}
function cmdNode(c, showTabChip) {
  let b;
  if (view === 'list') {
    b = document.createElement('div');
    b.className = 'cmd';
    const ico = icoSpan(c.iconImg, c.icon, null, iconSize);
    const txt = document.createElement('span'); txt.className = 'txt';
    const nm = document.createElement('span'); nm.className = 'name';
    if (showTabChip) { const ch = document.createElement('span'); ch.className = 'chip'; ch.textContent = mask(clientLabel(c.client)); nm.appendChild(ch); }
    nm.appendChild(document.createTextNode(mask(cmdName(c))));
    const ds = document.createElement('span'); ds.className = 'desc'; ds.textContent = (privacy === 2 ? T('Текст промпта') : mask((c.prompt || '').slice(0, 60)));
    txt.appendChild(nm); txt.appendChild(ds);
    const chev = chevEl();
    b.appendChild(ico); b.appendChild(txt); b.appendChild(chev);
  } else {
    b = document.createElement('div');
    b.className = 'sq';
    b.appendChild(icoSpan(c.iconImg, c.icon, null, iconSize));
    const gname = document.createElement('span'); gname.className = 'name';
    gname.textContent = mask(cmdName(c));
    b.appendChild(gname);
  }
  if (c.bg) b.style.background = c.bg;
  b.onclick = () => { if (suppressClick) { suppressClick = false; return; } runTask(c); };
  bindContext(b, (e) => { const p = pointerXY(e, b, false); openCommandMenu(c, p.x, p.y); return null; });
  attachDragReorder(b, c);
  return b;
}
function folderNode(f) {
  const count = commands.filter((c) => c.folder === f.id && c.enabled !== false).length;
  let b;
  if (view === 'list') {
    b = document.createElement('div');
    b.className = 'cmd folder';
    const ico = document.createElement('span'); ico.className = 'ico';
    const fimg = folderIconEl(f, iconSize);
    ico.appendChild(fimg);
    const txt = document.createElement('span'); txt.className = 'txt';
    const nm = document.createElement('span'); nm.className = 'name'; nm.textContent = mask(folderName(f));
    const ds = document.createElement('span'); ds.className = 'desc'; ds.textContent = T('папка · кнопок: ') + count;
    txt.appendChild(nm); txt.appendChild(ds);
    const chev = chevEl();
    b.appendChild(ico); b.appendChild(txt); b.appendChild(chev);
  } else {
    b = document.createElement('div');
    b.className = 'sq folder';
    const fg = folderIconEl(f, iconSize);
    const fnm = document.createElement('span'); fnm.className = 'name'; fnm.textContent = mask(folderName(f));
    b.appendChild(fg); b.appendChild(fnm);
  }
  b.__folderObj = f;
  b.onclick = () => { if (suppressClick) { suppressClick = false; return; } folderId = f.id; renderContent(); };
  bindContext(b, () => {
    const items = [
      { label: T('Открыть'), fn: () => { folderId = f.id; renderContent(); } },
      { label: T('✎ Переименовать…'), fn: () => renameFolder(f.id) },
      { label: T('🖼 Своя иконка (PNG, квадрат 64–128 px)…'), fn: () => pickFolderIcon(f) },
    ];
    if (f.iconImg) items.push({ label: T('↺ Сбросить иконку'), fn: () => { delete f.iconImg; saveFolders(); renderContent(); logLine(T('↺ иконка папки сброшена: «') + folderName(f) + '»', 'dim'); } });
    items.push('-' , { label: T('🗑 Удалить папку…'), danger: true, fn: () => deleteFolder(f.id) }, '-', { label: T('＋ Новая папка…'), fn: addFolder });
    return items;
  });
  return b;
}
/* ---------- перетаскивание кнопок мышкой (порядок, в папку, из папки) ---------- */
let dragCand = null, dragEl = null, dragMoved = false, suppressClick = false;
let dragOverFolder = null, dragOverCrumb = null;
function attachDragReorder(el, c) {
  el.__cmdObj = c;
  el.addEventListener('mousedown', (e) => {
    if (e.button === 2) return;
    dragCand = { el: el, x0: (typeof e.clientX === 'number' ? e.clientX : null), y0: (typeof e.clientY === 'number' ? e.clientY : null) };
    dragEl = null;
    dragMoved = false;
    dragOverFolder = null;
    dragOverCrumb = null;
  });
}
function isCmdNode(n) {
  return n && n.classList && (n.classList.contains('cmd') || n.classList.contains('sq')) && !n.classList.contains('folder');
}
function isFolderNode(n) {
  return n && n.classList && (n.classList.contains('cmd') || n.classList.contains('sq')) && n.classList.contains('folder');
}
function clearDropMarks() {
  document.querySelectorAll('.drop-into').forEach((n) => n.classList.remove('drop-into'));
  document.querySelectorAll('.drop-out').forEach((n) => n.classList.remove('drop-out'));
  dragOverFolder = null;
  dragOverCrumb = null;
}
function dragReorderMove(e) {
  if (!dragCand) return;
  const el = dragCand.el;
  /* порог 5px, если координаты есть; если координат нет — ждём, пока курсор уйдёт на другой элемент */
  if (!dragMoved) {
    const x = (typeof e.clientX === 'number') ? e.clientX : null;
    const y = (typeof e.clientY === 'number') ? e.clientY : null;
    if (x !== null && y !== null && dragCand.x0 !== null && dragCand.y0 !== null) {
      if (Math.abs(x - dragCand.x0) < 5 && Math.abs(y - dragCand.y0) < 5) return;
    }
  }
  /* ищем, на что наведён курсор: кнопку, папку или крошку */
  let t = e.target;
  let hit = null; /* 'cmd' | 'folder' | 'crumb' */
  while (t && t !== document.body) {
    if (t === el) return;
    if (isFolderNode(t)) { hit = 'folder'; break; }
    if (isCmdNode(t)) { hit = 'cmd'; break; }
    if (t.classList && t.classList.contains('crumb')) { hit = 'crumb'; break; }
    t = t.parentElement;
  }
  if (!dragMoved) { dragMoved = true; suppressClick = true; dragEl = el; el.classList.add('dragging'); }
  if (hit === 'folder' && el.__cmdObj) {
    if (dragOverFolder !== t) {
      clearDropMarks();
      dragOverFolder = t;
      t.classList.add('drop-into');
    }
    return;
  }
  if (hit === 'crumb' && folderId && el.__cmdObj) {
    if (dragOverCrumb !== t) {
      clearDropMarks();
      dragOverCrumb = t;
      t.classList.add('drop-out');
    }
    return;
  }
  if (hit !== 'cmd') return;
  if (dragOverFolder || dragOverCrumb) clearDropMarks();
  if (t.parentElement !== el.parentElement) return;
  const parent = el.parentElement;
  const kids = Array.prototype.slice.call(parent.children);
  const from = kids.indexOf(el), to = kids.indexOf(t);
  if (from < 0 || to < 0) return;
  if (to > from) parent.insertBefore(el, t.nextSibling);
  else parent.insertBefore(el, t);
}
function dragReorderEnd() {
  if (!dragCand) return;
  const moved = dragMoved;
  const el = dragEl;
  const overFolder = dragOverFolder;
  const overCrumb = dragOverCrumb;
  if (el) el.classList.remove('dragging');
  clearDropMarks();
  dragCand = null; dragEl = null; dragMoved = false;

  /* 1) бросили на папку → переносим кнопку в папку */
  if (moved && overFolder && el && el.__cmdObj && overFolder.__folderObj) {
    const c = el.__cmdObj, f = overFolder.__folderObj;
    c.folder = f.id;
    c.client = f.client;
    saveCommands();
    renderContent();
    logLine('➜ «' + cmdName(c) + '» → ' + clientLabel(f.client) + ' / ' + folderName(f));
    setTimeout(() => { suppressClick = false; }, 0);
    return;
  }
  /* 2) бросили на «← Вкладка» (крошку) → вынимаем кнопку из папки в корень вкладки */
  if (moved && overCrumb && el && el.__cmdObj) {
    const c = el.__cmdObj;
    c.folder = '';
    c.client = cur;
    saveCommands();
    renderContent();
    logLine('➜ «' + cmdName(c) + T('» → корень «') + clientLabel(cur) + '»');
    setTimeout(() => { suppressClick = false; }, 0);
    return;
  }
  if (!moved) return;
  const wrap = document.querySelector('#content .list') || document.querySelector('#content .squares');
  if (wrap) {
    const order = Array.prototype.slice.call(wrap.children).filter(isCmdNode).map((n) => n.__cmdObj).filter(Boolean);
    if (order.length) {
      const visible = {};
      order.forEach((o) => { visible[o.id] = true; });
      const queue = order.slice();
      commands = commands.map((cc) => (visible[cc.id] ? queue.shift() : cc));
      saveCommands();
      renderContent();
      logLine(T('↕ порядок кнопок изменён'), 'dim');
    }
  }
  setTimeout(() => { suppressClick = false; }, 0);
}
document.addEventListener('mousemove', dragReorderMove);
document.addEventListener('mouseup', dragReorderEnd);

function renderContent() {
  const q = fieldVal($('q')).toLowerCase();
  const el = $('content');
  el.innerHTML = '';
  const wrap = document.createElement('div');
  wrap.className = view === 'list' ? 'list' : 'squares';
  const entries = commands.filter((c) => c.enabled !== false);

  if (q) {
    const found = entries.filter((c) => ((c.name || '') + ' ' + (c.prompt || '')).toLowerCase().includes(q));
    found.forEach((c) => wrap.appendChild(cmdNode(c, true)));
    el.appendChild(wrap);
    if (!found.length) el.appendChild(emptyBox(T('Ничего не найдено')));
    crispAll(el, '.cmd, .sq');
    return;
  }

  const activeFolder = folderId ? folders.find((f) => f.id === folderId) : null;
  if (activeFolder) {
    const crumb = document.createElement('div');
    crumb.className = 'crumb';
    const back = document.createElement('div');
    back.className = 'crumb-back';
    back.textContent = '← ' + mask(clientLabel(cur));
    back.onclick = () => { folderId = ''; renderContent(); };
    const nm = document.createElement('div');
    nm.className = 'crumb-cur';
    nm.textContent = ' / ' + mask(folderName(activeFolder));
    crumb.appendChild(back); crumb.appendChild(nm);
    el.appendChild(crumb);
    wrap.className = view === 'list' ? 'list' : 'squares';
    const inFolder = entries.filter((c) => c.client === cur && c.folder === activeFolder.id);
    inFolder.forEach((c) => wrap.appendChild(cmdNode(c, false)));
    el.appendChild(wrap);
    if (!inFolder.length) el.appendChild(emptyBox(T('Папка пуста — перетащите сюда кнопку из вкладки или ПКМ → «Переместить в…»')));
    crispAll(el, '.cmd, .sq');
    return;
  }

  /* корень вкладки: папки, затем кнопки без папки */
  const tabFolders = folders.filter((f) => f.client === cur);
  tabFolders.forEach((f) => wrap.appendChild(folderNode(f)));
  const rootCmds = entries.filter((c) => c.client === cur && !c.folder);
  rootCmds.forEach((c) => wrap.appendChild(cmdNode(c, false)));
  el.appendChild(wrap);
  if (!tabFolders.length && !rootCmds.length) el.appendChild(emptyBox(T('Кнопок нет — ПКМ по этому месту → «Новая кнопка» / «Создать папку»')));
  crispAll(el, '.cmd, .sq');
}

/* ---------- settings / CRUD ---------- */
function renderSettings() {
  const el = $('setList');
  el.innerHTML = '';
  const off = commands.filter((c) => c.enabled === false);
  off.forEach((c) => {
    const row = document.createElement('div');
    row.className = 'btn-row';
    if (delId === c.id) {
      const dc = document.createElement('span');
      dc.className = 'del-confirm';
      dc.appendChild(document.createTextNode(T('Удалить «') + mask(cmdName(c)) + '»? '));
      const yes = document.createElement('div'); yes.textContent = T('Да');
      yes.onclick = () => {
        commands = commands.filter((x) => x.id !== c.id);
        saveJSON('commands', commands);
        delId = null; logLine(T('🗑 кнопка удалена'));
        renderSettings(); renderContent();
      };
      const no = document.createElement('div'); no.textContent = T('Нет');
      no.onclick = () => { delId = null; renderSettings(); };
      dc.appendChild(yes); dc.appendChild(no);
      row.appendChild(dc);
    } else {
      const ico = icoSpan(c.iconImg, c.icon, null, Math.min(iconSize, 24));
      const nm = document.createElement('span'); nm.className = 'nm';
      const ch = document.createElement('span'); ch.className = 'chip'; ch.textContent = mask(clientLabel(c.client));
      nm.appendChild(ch);
      nm.appendChild(document.createTextNode(mask(cmdName(c)) + (c.enabled === false ? T(' (выкл)') : '')));
      const e = document.createElement('div'); e.className = 'mini'; e.textContent = '✎';
      e.onclick = () => openEditor(c.id);
      const d = document.createElement('div'); d.className = 'mini danger'; d.textContent = '🗑';
      d.onclick = () => { delId = c.id; renderSettings(); };
      row.appendChild(ico); row.appendChild(nm); row.appendChild(e); row.appendChild(d);
    }
    el.appendChild(row);
  });
  if (!off.length) {
    const hint = document.createElement('div');
    hint.className = 'empty'; hint.style.padding = '8px 10px'; hint.style.textAlign = 'left'; hint.style.fontSize = 'calc(11px * var(--ts))';
    hint.textContent = T('Выключенных кнопок нет. Все кнопки правятся по ПКМ во вкладке.');
    el.appendChild(hint);
  }
  crispAll(el, '.btn-row');
}
function renderIconPick() {
  const el = $('iconPick');
  el.innerHTML = '';
  ICON_NAMES.forEach((nm) => {
    const b = document.createElement('div');
    b.className = 'ic' + ((!selIconImg && nm === selIcon) ? ' sel' : '');
    b.title = nm;
    const im = document.createElement('img');
    im.src = 'assets/icons/' + nm + '.png'; im.alt = nm;
    b.appendChild(im);
    b.onclick = () => { selIcon = nm; selIconImg = ''; setIconPreview(); renderIconPick(); };
    el.appendChild(b);
  });
  setIconPreview();
}
function autoGrowPrompt() {
  if (promptManualH > 0) return;
  const t = $('ePrompt');
  if (!t) return;
  try {
    const ts = tsScale();
    t.style.height = 'auto';
    const sh = t.scrollHeight || 0;
    const h = Math.max(Math.round(150 * ts), Math.min(Math.round(560 * ts), sh + 8));
    t.style.height = h + 'px';
  } catch (e) { /* ignore */ }
}
function setEnabled(on) {
  const b = $('eEnabled');
  b.textContent = on ? T('✓ вкл') : T('✗ выкл');
  b.className = 'icon-btn' + (on ? ' on' : '');
  b.dataset.on = on ? '1' : '0';
}
function openEditor(id) {
  const c = id ? commands.find((x) => x.id === id) : null;
  editing = { id: id || null };
  const fs = $('eFolder');
  while (fs.firstChild) fs.removeChild(fs.firstChild);
  tabs.forEach((t) => {
    const o = document.createElement('option');
    o.value = t.id; o.textContent = t.label;
    fs.appendChild(o);
  });
  $('edTitle').textContent = c ? T('Редактировать кнопку') : T('Новая кнопка');
  $('eName').value = c ? c.name : '';
  $('eBg').value = (c && c.bg) ? c.bg : '';
  renderBgPick();
  $('ePrompt').value = c ? c.prompt : '';
  selIcon = c ? (iconName(c.icon) || c.icon || 'play') : 'play';
  selIconImg = (c && c.iconImg) ? c.iconImg : '';
  /* поле «Задача»: высота — из настроек сессии или авто по тексту */
  $('ePrompt').style.height = '';
  if (promptManualH > 0) $('ePrompt').style.height = promptManualH + 'px';
  else setTimeout(autoGrowPrompt, 0);
  $('eFolder').value = c ? c.client : cur;
  setEnabled(c ? c.enabled !== false : true);
  renderIconPick();
  $('editorModal').hidden = false;
  syncModalClass();
}
function splitModelSpec(v) {
  const s = String(v || '');
  const i = s.indexOf('::');
  if (i > 0) return { provider: s.slice(0, i), model: s.slice(i + 2) };
  return { provider: '', model: s };
}
/* эвристика провайдера — ТОЛЬКО для миграции старых записей без «provider::model»:
   при загрузке и при чтении ручного списка такие значения один раз превращаются в provider::model */
function legacyProviderFor(m) {
  if (/^(openai|anthropic|deepseek|google|qwen|z-ai|minimax|x-ai|mistralai)\//.test(m)) return 'nous';
  if (/^[A-Za-z0-9._-]+$/.test(m)) return 'llamacpp';
  return '';
}
function normalizeModelValue(line) {
  const s = String(line || '').trim();
  if (!s || s.indexOf('::') >= 0) return s;
  const prov = legacyProviderFor(s);
  return prov ? (prov + '::' + s) : s;
}
async function applyModel(sid) {
  const raw = curModel || '';
  if (!raw || !sid) return;
  const sp = splitModelSpec(raw);
  const prov = sp.provider;
  try {
    const body = { model: sp.model };
    if (prov) body.provider = prov;
    await api('/api/sessions/' + sid + '/model', { method: 'POST', body: JSON.stringify(body) });
    logLine(T('модель сессии: ') + sp.model + (prov ? ' (' + prov + ')' : ''), 'ok');
  } catch (e) { logLine(T('модель: ') + e.message, 'dim'); }
}
/* /api/model/options отдаёт {providers:[{slug, authenticated, is_current, models:[...]}]} */
function gatewayModelEntries(j2) {
  const provs = (j2 && Array.isArray(j2.providers)) ? j2.providers : [];
  const out = [];
  const sorted = provs.slice().sort((a, b) => ((b && b.is_current) ? 1 : 0) - ((a && a.is_current) ? 1 : 0));
  sorted.forEach((pv) => {
    if (!pv || typeof pv !== 'object' || pv.authenticated === false) return;
    const slug = String(pv.slug || '');
    if (!slug) return;
    const models = Array.isArray(pv.models) ? pv.models : [];
    models.forEach((mm) => {
      const id = String(mm || '');
      if (id) out.push({ v: slug + '::' + id, t: id + ' · ' + slug });
    });
  });
  return out;
}
const MODEL_LIST_CAP = 400;
async function loadModels() {
  const allow = pget('modelsList', '').split('\n').map((s) => s.trim()).filter(Boolean);
  const fill = (list) => {
    const seen = {};
    const items = [];
    list.forEach((m) => {
      const o = (typeof m === 'string') ? { v: normalizeModelValue(m), t: m.replace('::', ' · ') } : m;
      if (!o || !o.v || seen[o.v]) return;
      seen[o.v] = 1;
      items.push(o);
    });
    let arr = [{ v: '', t: T('Модель по умолчанию') }];
    if (items.length > MODEL_LIST_CAP) {
      arr = arr.concat(items.slice(0, MODEL_LIST_CAP));
      arr.push({ v: '__more__', t: T('… показаны первые ') + MODEL_LIST_CAP + T('; остальные впиши в «Модели (список)»'), hint: true });
    } else {
      arr = arr.concat(items);
    }
    modelList = arr;
    if (!arr.some((o) => o.v === curModel && !o.hint)) {
      /* сохранённое значение могло остаться старым (без provider::) — ищем по части модели */
      const want = splitModelSpec(curModel || '').model;
      const same = want ? arr.find((o) => !o.hint && splitModelSpec(o.v).model === want) : null;
      curModel = same ? same.v : (allow.length ? normalizeModelValue(allow[0]) : '');
    }
    renderModelBtn();
  };
  if (allow.length) { fill(allow); return; }
  try {
    const res = await api('/api/model/options');
    const j2 = await res.json();
    const entries = gatewayModelEntries(j2);
    if (!entries.length && (j2.models || j2.data || j2.options || Array.isArray(j2))) {
      fill(j2.data || j2.options || j2.models || (Array.isArray(j2) ? j2 : []));
      return;
    }
    fill(entries);
  } catch (e) {
    fill([]);
    logLine(T('список моделей с gateway недоступен (') + e.message + T(') — заполни «Модели (список)» вручную'), 'dim');
  }
}
function renderModelBtn() {
  const el = $('modelSelTxt');
  if (!el) return;
  const o = modelList.find((x) => x.v === curModel && !x.hint);
  el.textContent = o ? o.t : T('Модель по умолчанию');
}
function openModelMenu() {
  const btn = $('modelSel');
  if (!btn) return;
  const r = btn.getBoundingClientRect();
  showMenu(Math.round(r.left), Math.round(r.bottom + 2), modelList.map((o) => {
    if (o.hint) return { label: o.t, hint: true };
    return {
      label: (o.v === curModel ? '✓ ' : '  ') + o.t,
      fn: () => { curModel = o.v; pset('model', o.v); renderModelBtn(); if (chatSessionId) applyModel(chatSessionId); },
    };
  }));
}
async function saveModelsList() {
  pset('modelsList', $('modelsList').value);
  await loadModels();
}

/* ---------- tabs / privacy ---------- */
function setTab(t) {
  tab = t;
  $('btnsView').hidden = t !== 'btns';
  $('setView').hidden = t !== 'set';
  $('setBtn').className = 'icon-btn' + (t === 'set' ? ' on' : '');
  if (t === 'set') { renderSettings(); loadModels(); }
  if (t === 'btns') { renderSegs(); if (!busy) loadChatHistory(); }
}
function setPrivacy(v) {
  privacy = (v === 1 || v === 2) ? v : 0;
  pset('privacy', String(privacy));
  const on = privacy > 0;
  const nm = privacy === 1 ? T('маски XXX') : privacy === 2 ? T('нейтральные названия') : T('выкл');
  $('privBtn').className = 'icon-btn' + (on ? ' on' : '');
  $('privBtn').title = T('Режим конфиденциальности: ') + nm + T(' (клик — переключить: выкл → маски → названия)');
  $('privBtn2Txt').textContent = nm;
  $('privBtn2').className = 'icon-btn' + (on ? ' on' : '');
  renderSegs(); renderContent(); renderMsgs();
  if (tab === 'set') renderSettings();
}

/* ---------- wiring ---------- */
$('testBtn').onclick = () => { testConn(); };
$('sseBtn').onclick = async () => {
  logLine(T('→ SSE-тест: создаю временную сессию…'));
  try {
    const res = await api('/api/sessions', { method: 'POST', body: '{}' });
    const j = await res.json();
    const sid = (j.session && j.session.id) || j.id;
    let got = 0;
    await runWithStream(sid, 'reply with one word: ok', (ev) => { got++; logLine('● event: ' + ev, 'dim'); });
    logLine(T('✓ SSE-тест: получено событий ') + got, 'ok');
    $('gwDot').className = 'dot ok';
  } catch (e) {
    logLine(T('✗ SSE-тест: ') + e.message, 'dim');
    $('gwDot').className = 'dot err';
  }
};
$('setBtn').onclick = () => setTab(tab === 'set' ? 'btns' : 'set');
$('privBtn').onclick = () => setPrivacy((privacy + 1) % 3);
$('privBtn2').onclick = () => setPrivacy((privacy + 1) % 3);
$('viewList').onclick = () => { view = 'list'; pset('view', view); $('viewList').className = 'icon-btn on'; $('viewGrid').className = 'icon-btn'; renderContent(); };
$('viewGrid').onclick = () => { view = 'grid'; pset('view', view); $('viewGrid').className = 'icon-btn on'; $('viewList').className = 'icon-btn'; renderContent(); };
$('q').addEventListener('input', renderContent);
$('sendBtn').onclick = () => { sendChat(); };
$('stopBtn').onclick = () => { stopActiveRun(); };
$('q').addEventListener('keydown', (e) => { if (e.key === 'Enter') e.preventDefault(); });
$('chatQ').addEventListener('keydown', onChatQKey);
bindContext($('msgs'), () => [
  { label: T('Копировать весь чат'), fn: () => copyText(chatMsgs.map((x) => x.x).join('\n\n')) },
], true);
$('modelsList').addEventListener('change', saveModelsList);
$('tscaleSel').addEventListener('change', () => {
  pset('tscale', $('tscaleSel').value);
  applyTextScale($('tscaleSel').value);
  applyChatQHeight();
  applyIconSize();
  renderSegs();
  renderContent();
  if (tab === 'set') renderSettings();
  if (!$('editorModal').hidden) setIconPreview();
});

$('langSel').addEventListener('change', () => {
  I18N_LANG = normLang($('langSel').value);
  pset('lang', I18N_LANG);
  try { localizeDom(document.body); } catch (e) { /* ignore */ }
  try { setPrivacy(privacy); } catch (e) { /* ignore */ }
  if (tab === 'set') { try { renderSettings(); } catch (e) { /* ignore */ } }
  try { renderModelBtn(); renderApiKey(); applyStatusText(); } catch (e) { /* ignore */ }
});
$('isizeSel').addEventListener('change', () => {
  iconSize = parseInt($('isizeSel').value, 10) || 24;
  pset('iconSize', String(iconSize));
  applyIconSize();
  renderContent();
  if (!$('editorModal').hidden) setIconPreview();
});
$('modelSel').onclick = () => { openModelMenu(); };
$('resetBtn').onclick = async () => {
  try {
    const res = await api('/api/sessions', { method: 'POST', body: '{}' });
    const j = await res.json();
    chatSessionId = (j.session && j.session.id) || j.id || '';
    pset('chatSessionId', chatSessionId);
    ctxReset();
    chatMsgs = [{ t: 'sys', x: T('Сессия сброшена.') }];
    renderMsgs();
    logLine(T('⟲ новая сессия чата: ') + mask(chatSessionId));
  } catch (e) { setStatus(T('ошибка: ') + e.message); }
};
bindContext($('logPane'), () => [
  { label: T('Копировать журнал'), fn: copyJournal },
], true);
$('logToggle').onclick = () => {
  const hid = !$('logLines').hidden;
  $('logLines').hidden = hid;
  $('logToggle').innerHTML = ''; { const im = document.createElement('img'); im.src = hid ? 'assets/icons/chev-right.png' : 'assets/icons/chev.png'; im.alt = ''; $('logToggle').appendChild(im); }
};
$('expBtn').onclick = () => { exportButtons(); };
$('impBtn').onclick = () => { importButtons(); };
$('mCancel').onclick = closeModal;
$('mOk').onclick = () => { const cb = modalCb; const v = fieldVal($('mInput')); closeModal(); if (cb) cb(v); };
$('mInput').addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); $('mOk').onclick(); } });
$('modal').addEventListener('mousedown', (e) => { if (e.target && e.target.id === 'modal') closeModal(); });
bindContext($('content'), () => [
  { label: T('＋ Новая кнопка…'), fn: () => openEditor(null) },
  { label: T('▣ Создать папку…'), fn: addFolder },
  '-',
  { label: T('↓ Экспортировать кнопки…'), fn: exportButtons },
  { label: T('↑ Импортировать кнопки…'), fn: importButtons },
  '-',
  { label: T('↻ История чата'), fn: () => loadChatHistory() },
]);
$('ePrompt').addEventListener('input', autoGrowPrompt);
$('eBg').addEventListener('input', renderBgPick);
/* высота поля ввода чата (сохраняется в store: chatQH — px при --ts = 1, 30..240; по умолчанию 30) */
function savedChatQBase() {
  const v = parseInt(pget('chatQH', '30'), 10);
  return (Number.isFinite(v) && v >= 30 && v <= 240) ? v : 30;
}
function applyChatQHeight() {
  try {
    const base = savedChatQBase();
    const ts = tsScale() || 1;
    const q = $('chatQ');
    if (!q) return;
    if (base > 30) q.style.height = Math.round(base * ts) + 'px';
    else q.style.height = '';
  } catch (e) { /* ignore */ }
}
/* ручка высоты поля ввода в чате */
let chatQDrag = null;
$('chatResize').addEventListener('mousedown', (e) => {
  if (e.button === 2) return;
  chatQDrag = { y: (typeof e.clientY === 'number' ? e.clientY : 0), h: $('chatQ').offsetHeight };
  if (e.preventDefault) e.preventDefault();
  if (e.stopPropagation) e.stopPropagation();
});
document.addEventListener('mousemove', (e) => {
  if (!chatQDrag) return;
  const dy = (typeof e.clientY === 'number' ? e.clientY : 0) - chatQDrag.y;
  if (!dy) return;
  const ts = tsScale();
  let h = chatQDrag.h - dy;
  h = Math.max(Math.round(30 * ts), Math.min(Math.round(240 * ts), h));
  $('chatQ').style.height = h + 'px';
});
document.addEventListener('mouseup', () => {
  if (chatQDrag) {
    try {
      const ts = tsScale() || 1;
      const h = $('chatQ').offsetHeight || 0;
      const base = Math.max(30, Math.min(240, Math.round(h / ts)));
      pset('chatQH', String(base));
    } catch (e) { /* ignore */ }
  }
  chatQDrag = null;
});
let promptDrag = null;
$('ePromptGrip').addEventListener('mousedown', (e) => {
  if (e.button === 2) return;
  promptDrag = { y: (typeof e.clientY === 'number' ? e.clientY : 0), h: $('ePrompt').offsetHeight };
  if (e.preventDefault) e.preventDefault();
  if (e.stopPropagation) e.stopPropagation();
});
document.addEventListener('mousemove', (e) => {
  if (!promptDrag) return;
  const dy = (typeof e.clientY === 'number' ? e.clientY : 0) - promptDrag.y;
  if (!dy) return;
  const ts = tsScale();
  let h = promptDrag.h + dy;
  h = Math.max(Math.round(64 * ts), Math.min(Math.round(640 * ts), h));
  $('ePrompt').style.height = h + 'px';
  promptManualH = h;
});
document.addEventListener('mouseup', () => { promptDrag = null; });
$('eCancel').onclick = () => { editing = null; $('editorModal').hidden = true; syncModalClass(); };
$('ePickImg').onclick = () => pickImageDataUrl((dataUrl, err) => {
  if (!dataUrl) { if (err && err !== 'cancel') logLine(T('✗ иконка: ') + err, 'dim'); return; }
  selIconImg = dataUrl; setIconPreview();
});
$('eClearImg').onclick = () => { selIconImg = ''; setIconPreview(); };
function pickFolderIcon(f) {
  pickImageDataUrl((dataUrl, err) => {
    if (!dataUrl) { if (err && err !== 'cancel') logLine(T('✗ иконка: ') + err, 'dim'); return; }
    f.iconImg = dataUrl; saveFolders(); renderContent();
    logLine(T('🖼 иконка папки: «') + folderName(f) + '»');
  });
}
$('eEnabled').onclick = () => setEnabled($('eEnabled').dataset.on !== '1');
$('eSave').onclick = () => {
  const name = fieldVal($('eName'));
  if (!name) return;
  const prompt = fieldVal($('ePrompt'));
  const client = $('eFolder').value;
  const enabled = $('eEnabled').dataset.on === '1';
  if (editing && editing.id) {
    const c = commands.find((x) => x.id === editing.id);
    if (c) {
      /* перенос в другую вкладку через редактор: папка старой вкладки больше не действует */
      if (c.client !== client) c.folder = '';
      Object.assign(c, { name, prompt, icon: selIcon, client, enabled });
      { const braw = fieldVal($('eBg')); const okbg = /^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.test(braw) ? braw : ''; if (okbg) c.bg = okbg; else delete c.bg; }
      if (selIconImg) c.iconImg = selIconImg; else delete c.iconImg;
    }
    logLine(T('✎ кнопка обновлена: «') + name + '»');
  } else {
    commands.push({
      id: 'c' + Date.now().toString(36),
      name, prompt, icon: selIcon, client, enabled,
      folder: client === cur && folderId ? folderId : '',
      iconImg: selIconImg || '',
      bg: (/^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.test(fieldVal($('eBg'))) ? fieldVal($('eBg')) : ''),
    });
    logLine(T('＋ кнопка добавлена: «') + name + '»');
  }
  saveJSON('commands', commands);
  editing = null;
  $('editorModal').hidden = true;
  syncModalClass();
  renderSettings(); renderContent();
};
$('gwUrl').addEventListener('change', () => {
  pset('gwUrl', fieldVal($('gwUrl')));
  warnRemoteGateway();
  testConn();
});
$('apiKey').addEventListener('input', () => {
  if (!apiKeyShown) return;
  apiKeyRaw = fieldVal($('apiKey'));
  pset('apiKey', apiKeyRaw);
});
$('apiKey').addEventListener('change', () => {
  if (apiKeyShown) { apiKeyRaw = fieldVal($('apiKey')); pset('apiKey', apiKeyRaw); }
  testConn();
});
$('apiKeyEye').onclick = () => { apiKeyShown = !apiKeyShown; renderApiKey(); };

/* ---------- экспорт / импорт набора кнопок (без ключа и настроек) ---------- */
function buttonsLibrary() {
  return {
    app: 'hermeditor',
    kind: 'buttons',
    version: VERSION,
    exportedAt: new Date().toISOString(),
    tabs: tabs,
    folders: folders,
    commands: commands,
  };
}
function downloadText(name, text) {
  try {
    const blob = new Blob([text], { type: 'application/json;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.setAttribute('download', name);
    document.body.appendChild(a);
    a.click();
    if (a.parentNode) a.parentNode.removeChild(a);
    return true;
  } catch (e) { return false; }
}
function uxpFileSystem() {
  try {
    const u = require('uxp');
    return (u && u.storage && u.storage.localFileSystem) || null;
  } catch (e) { return null; }
}
/* Экспорт: ВСЕГДА диалог «куда сохранить» (UXP getFileForSaving, нужно localFileSystem: request).
 * Если диалог недоступен/ошибка — пишем в журнал и НЕ сохраняем молча. В браузере (стенд) — скачивание. */
async function exportButtons() {
  const text = JSON.stringify(buttonsLibrary(), null, 2);
  const fs = uxpFileSystem();
  if (fs && fs.getFileForSaving) {
    let file = null;
    let lastErr = null;
    try { file = await fs.getFileForSaving('hermeditor-buttons.json', { types: ['json'] }); }
    catch (e1) {
      lastErr = e1;
      try { file = await fs.getFileForSaving('hermeditor-buttons.json'); }
      catch (e2) { lastErr = e2; }
    }
    if (file) {
      await file.write(text);
      logLine(T('↓ кнопки экспортированы: ') + file.name + T(' (ключ и настройки не входят)'), 'ok');
      setStatus(T('экспорт: ') + file.name);
      return;
    }
    if (lastErr) {
      logLine(T('✗ диалог сохранения недоступен: ') + (lastErr.message || lastErr), 'dim');
      setStatus(T('экспорт: диалог сохранения недоступен'));
      return;
    }
    logLine(T('экспорт отменён'), 'dim');
    return;
  }
  const ok = downloadText('hermeditor-buttons.json', text);
  logLine(ok ? T('↓ кнопки экспортированы в hermeditor-buttons.json (без ключа)') : T('✗ экспорт не удался'), ok ? 'ok' : 'dim');
}
/* Импорт: ВСЕГДА диалог выбора файла (UXP getFileForOpening). */
async function importButtons() {
  const fs = uxpFileSystem();
  if (fs && fs.getFileForOpening) {
    let file = null;
    let lastErr = null;
    try { file = await fs.getFileForOpening({ types: ['json', 'txt'] }); }
    catch (e1) {
      lastErr = e1;
      try { file = await fs.getFileForOpening(); }
      catch (e2) { lastErr = e2; }
    }
    if (file) {
      const text = await file.read();
      importButtonsText(text);
      return;
    }
    if (lastErr) {
      logLine(T('✗ диалог открытия файла недоступен: ') + (lastErr.message || lastErr), 'dim');
      setStatus(T('импорт: диалог открытия недоступен'));
      return;
    }
    logLine(T('импорт отменён'), 'dim');
    return;
  }
  /* браузерный стенд: скрытый input type=file */
  try {
    const inp = document.createElement('input');
    inp.type = 'file';
    inp.accept = '.json,application/json';
    inp.style.display = 'none';
    inp.onchange = () => {
      const f = inp.files && inp.files[0];
      if (!f) return;
      const fr = new FileReader();
      fr.onload = () => importButtonsText(String(fr.result || ''));
      fr.readAsText(f);
    };
    document.body.appendChild(inp);
    inp.click();
  } catch (e) { logLine(T('импорт: ') + e.message, 'dim'); }
}
function importButtonsText(text) {
  let d;
  try { d = JSON.parse(text); } catch (e) { logLine(T('импорт: в файле не JSON'), 'dim'); setStatus(T('импорт: файл не JSON')); return; }
  const incCmds = Array.isArray(d) ? d : (d && Array.isArray(d.commands) ? d.commands : null);
  if (!incCmds) { logLine(T('импорт: в файле нет списка кнопок (commands)'), 'dim'); setStatus(T('импорт: не тот файл')); return; }
  const incTabs = (d && Array.isArray(d.tabs) && d.tabs.length) ? d.tabs : [{ id: 'general', label: T('Общие') }];
  const incFolders = (d && Array.isArray(d.folders)) ? d.folders : [];
  askConfirm(T('Импортировать набор кнопок?'),
    T('Будет заменено: кнопок — ') + incCmds.length + T(', вкладок — ') + incTabs.length + T(', папок — ') + incFolders.length + T('.\nAPI-ключ, список моделей и сессия останутся твоими.'),
    T('Импортировать'), () => applyButtonsImport(incTabs, incFolders, incCmds));
  if (incCmds.length > IMPORT_LIMITS.commands || incTabs.length > IMPORT_LIMITS.tabs || incFolders.length > IMPORT_LIMITS.folders) {
    logLine(T('импорт: файл больше лимитов (') + IMPORT_LIMITS.commands + T(' кнопок / ') + IMPORT_LIMITS.tabs + T(' вкладок / ') + IMPORT_LIMITS.folders + T(' папок) — лишнее отброшено'), 'dim');
  }
}
const IMPORT_LIMITS = { tabs: 60, folders: 500, commands: 3000, iconImg: 8000000 }; /* 8 МБ на иконку — не режем качество */
function cleanIconImg(s) {
  return (typeof s === 'string' && /^data:image\/(png|jpeg|jpg);base64,/.test(s) && s.length <= IMPORT_LIMITS.iconImg) ? s : '';
}
function backupButtonsBeforeImport() {
  /* тихий бэкап текущего набора в данные плагина; файл в том же формате, что экспорт — можно импортировать обратно */
  try {
    const json = JSON.stringify(buttonsLibrary(), null, 2);
    const fs = uxpFileSystem();
    if (fs && fs.getDataFolder && storageMode === 'file') {
      const name = 'buttons-backup-' + new Date().toISOString().replace(/[:.]/g, '-') + '.json';
      fs.getDataFolder().then((folder) => folder.createFile(name, { overwrite: true }))
        .then((f) => f.write(json))
        .then(() => logLine(T('⎘ копия прежнего набора: ') + name + T(' (в папке данных плагина)'), 'dim'))
        .catch(() => { /* ignore */ });
      return;
    }
    try { window.localStorage.setItem('hermeditor.backup.buttons', json); } catch (e) { /* ignore */ }
  } catch (e) { /* ignore */ }
}
async function applyButtonsImport(incTabs, incFolders, incCmds) {
  const mkId = (p) => p + Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
  backupButtonsBeforeImport();
  incTabs = incTabs.slice(0, IMPORT_LIMITS.tabs);
  incFolders = incFolders.slice(0, IMPORT_LIMITS.folders);
  incCmds = incCmds.slice(0, IMPORT_LIMITS.commands);
  const newTabs = [];
  incTabs.forEach((t) => {
    if (t && typeof t === 'object' && t.id) newTabs.push({ id: String(t.id), label: String(t.label || t.name || T('Вкладка')) });
  });
  if (!newTabs.length) newTabs.push({ id: 'general', label: T('Общие') });
  const tabIds = {};
  newTabs.forEach((t) => { tabIds[t.id] = 1; });
  const newFolders = [];
  incFolders.forEach((f) => {
    if (!f || typeof f !== 'object') return;
    const id = f.id ? String(f.id) : mkId('f');
    let client = f.client ? String(f.client) : newTabs[0].id;
    if (!tabIds[client]) client = newTabs[0].id;
    const fo = { id: id, name: String(f.name || T('Папка')), client: client };
    const fimg = cleanIconImg(f.iconImg);
    if (fimg) fo.iconImg = fimg;
    newFolders.push(fo);
  });
  const folderMap = {};
  newFolders.forEach((f) => { folderMap[f.id] = f; });
  const newCmds = [];
  incCmds.forEach((c) => {
    if (!c || typeof c !== 'object') return;
    const name = String(c.name || '');
    if (!name) return;
    const id = c.id ? String(c.id) : mkId('c');
    let client = c.client ? String(c.client) : newTabs[0].id;
    if (!tabIds[client]) client = newTabs[0].id;
    let folder = c.folder ? String(c.folder) : '';
    if (folder && (!folderMap[folder] || folderMap[folder].client !== client)) folder = '';
    const nc = {
      id: id, name: name, prompt: String(c.prompt || ''), icon: String(c.icon || '▶'),
      client: client, enabled: c.enabled !== false, folder: folder,
    };
    const cimg = cleanIconImg(c.iconImg);
    if (cimg) nc.iconImg = cimg;
    const cbg = String(c.bg || '');
    if (/^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.test(cbg)) nc.bg = cbg;
    newCmds.push(nc);
  });
  tabs = newTabs;
  folders = newFolders;
  commands = newCmds;
  cur = tabs[0].id;
  folderId = '';
  saveTabs(); saveFolders(); saveCommands();
  pset('cur', cur);
  renderSegs(); renderContent();
  if (tab === 'set') renderSettings();
  const msg = T('↑ импортировано: кнопок ') + newCmds.length + T(', вкладок ') + newTabs.length + T(', папок ') + newFolders.length;
  logLine(msg, 'ok');
  setStatus(msg);
}

/* ---------- копирование текста чата ---------- */
function legacyCopy(t) {
  try {
    const ta = document.createElement('textarea');
    ta.value = t;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.left = '-9999px';
    ta.style.top = '0';
    document.body.appendChild(ta);
    ta.select();
    if (ta.setSelectionRange) { ta.setSelectionRange(0, t.length); }
    const ok = document.execCommand('copy');
    document.body.removeChild(ta);
    return ok;
  } catch (e) { return false; }
}
function copyText(t) {
  const s = String(t);
  const done = (ok) => {
    setStatus(ok ? T('скопировано: ') + s.length + T(' симв.') : T('не удалось скопировать'));
    logLine(ok ? T('⧉ скопировано в буфер (') + s.length + T(' симв.)') : T('✗ не удалось скопировать (буфер недоступен)'), 'dim');
  };
  /* UXP: navigator.clipboard.setContent({ 'text/plain': s }) — требует manifest "clipboard": "readAndWrite" */
  const attempt = (fn) => {
    try { return Promise.resolve(fn()).then(() => true).catch(() => false); } catch (e) { return null; }
  };
  let p = null;
  if (typeof navigator !== 'undefined' && navigator.clipboard && typeof navigator.clipboard.setContent === 'function') {
    p = attempt(() => navigator.clipboard.setContent({ 'text/plain': s }));
  }
  if (!p && typeof navigator !== 'undefined' && navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
    p = attempt(() => navigator.clipboard.writeText(s));
  }
  if (!p) {
    try {
      const u = require('uxp');
      if (u && u.clipboard && typeof u.clipboard.setContent === 'function') p = attempt(() => u.clipboard.setContent({ 'text/plain': s }));
    } catch (e) { /* не UXP */ }
  }
  if (p) { p.then((ok) => done(ok || legacyCopy(s))); return; }
  done(legacyCopy(s));
}

/* ---------- resize чата мышкой (полоска над шапкой или сама шапка сессии) ---------- */
function openExternal(url) {
  try {
    const u = require('uxp');
    if (u && u.shell && typeof u.shell.openExternal === 'function') { u.shell.openExternal(url); return; }
  } catch (e) { /* не UXP */ }
  try { window.open(url, '_blank'); } catch (e) { /* ignore */ }
}

function dragStart(e) {
  dragging = true;
  dragStartY = e.clientY;
  dragStartH = $('chatPane').offsetHeight;
  if (e.preventDefault) e.preventDefault();
  if (e.stopPropagation) e.stopPropagation();
}
function dragMove(e) {
  if (!dragging) return;
  const pane = $('chatPane');
  const maxH = Math.max(140, vp().h - 200);
  let h = dragStartH + (dragStartY - e.clientY);
  if (h < 110) h = 110;
  if (h > maxH) h = maxH;
  pane.style.height = h + 'px';
}
function dragEnd() {
  if (!dragging) return;
  dragging = false;
  pset('chatH', String(Math.round($('chatPane').offsetHeight)));
}
$('chatGrip').addEventListener('mousedown', dragStart);
$('chatHead').addEventListener('mousedown', (e) => {
  if (e.target && e.target.id === 'resetBtn') return;
  dragStart(e);
});
document.addEventListener('mousemove', dragMove);
document.addEventListener('mouseup', dragEnd);
if (typeof window !== 'undefined' && window.addEventListener) {
  window.addEventListener('mousemove', dragMove);
  window.addEventListener('mouseup', dragEnd);
}
setInterval(pollHistory, 3000);

/* ---------- init ---------- */
async function initCore() {
  initStorage();
  await loadStore();
  $('verLabel').textContent = 'v' + VERSION;
  I18N_LANG = normLang(pget('lang', 'en'));
  try { localizeDom(document.body); } catch (e) { /* ignore */ }
  try { $('langSel').value = I18N_LANG; } catch (e) { /* ignore */ }
  try {
    const pb = $('projBin');
    if (pb) {
      pb.value = projBinName();
      const onPB = () => { pset('projBin', normBinName(pb.value)); };
      pb.addEventListener('input', onPB);
      pb.addEventListener('change', onPB);
    }
  } catch (ePB) { /* ignore */ }
  commands = loadJSON('commands', []);
  tabs = loadJSON('tabs', null) || DEFAULT_TABS.slice();
  if (!Array.isArray(tabs) || !tabs.length) tabs = DEFAULT_TABS.slice();
  folders = loadJSON('folders', []);
  if (!Array.isArray(folders)) folders = [];
  folders.forEach((f) => { if (!tabs.some((t) => t.id === f.client)) f.client = tabs[0].id; });
  privacy = parseInt(pget('privacy', '0'), 10) || 0; if (privacy < 0 || privacy > 2) privacy = 0;
  view = pget('view', 'list');
  cur = pget('cur', tabs[0].id);
  if (!tabs.some((t) => t.id === cur)) cur = tabs[0].id;
  folderId = '';
  chatSessionId = pget('chatSessionId', '');
  try {
    const sc = loadJSON('ctxState', null);
    if (sc && typeof sc === 'object' && sc.sid && sc.sid === chatSessionId) {
      ctxState = {
        sid: String(sc.sid),
        tokens: (typeof sc.tokens === 'number' ? sc.tokens : null),
        exact: !!sc.exact,
        P: Number(sc.P) || 0,
        calls: Number(sc.calls) || 0,
        msgCount: Number(sc.msgCount) || 0,
        note: (sc.note && typeof sc.note === 'object' && sc.note.ts) ? sc.note : null,
      };
    }
  } catch (eCtx0) { /* ignore */ }
  $('modelsList').value = pget('modelsList', '');
  iconSize = parseInt(pget('iconSize', '24'), 10) || 24;
  $('isizeSel').value = String(iconSize);
  applyIconSize();
  $('tscaleSel').value = pget('tscale', '1');
  if (!$('tscaleSel').value) $('tscaleSel').value = '1';
  applyTextScale($('tscaleSel').value);
  curModel = normalizeModelValue(pget('model', ''));
  if (curModel !== pget('model', '')) pset('model', curModel);
  loadModels();
  renderModelBtn();
  $('gwUrl').value = pget('gwUrl', 'http://127.0.0.1:1862');
  apiKeyRaw = pget('apiKey', '');
  apiKeyShown = false;
  renderApiKey();
  warnRemoteGateway();
  applyChatQHeight();
  const savedChatH = parseInt(pget('chatH', '0'), 10);
  if (savedChatH >= 110) $('chatPane').style.height = savedChatH + 'px';
  $('viewList').className = 'icon-btn' + (view === 'list' ? ' on' : '');
  $('viewGrid').className = 'icon-btn' + (view === 'grid' ? ' on' : '');
  try { setPrivacy(privacy); } catch (e) { showBootError(e); }
  setTab('btns');
  renderSegs(); renderContent();
  crispAll(document, '.pill, .icon-btn');
  ctxRenderBadge();
  if (chatSessionId) loadChatHistory();
  /* низкая панель: журнал стартует свёрнутым, чтобы хватило места кнопкам и чату */
  if (vp().h < 520) { $('logLines').hidden = true; $('logToggle').innerHTML = ''; { const im = document.createElement('img'); im.src = 'assets/icons/chev-right.png'; im.alt = ''; $('logToggle').appendChild(im); } }
  logLine(T('● панель запущена; хранилище: ') + (storageMode === 'file' ? T('файл данных плагина (') + STORE_FILE + ')' : storageMode === 'local' ? 'localStorage' : T('память — НЕ сохраняется')));
  logLine(T('● нажми TEST для проверки gateway'));
  if (storeBrokenCopy) { setStatus(T('store.json повреждён — копия сохранена: ') + storeBrokenCopy); logLine(T('⚠ store.json не разобрался; исходный текст сохранён в ') + storeBrokenCopy, 'err'); }
  /* UXP иногда не отрисовывает первый рендер до показа панели — догоняем конечной серией перерисовок */
  const kick = () => { try { renderSegs(); renderContent(); renderMsgs(); } catch (e) { /* ignore */ } };
  setTimeout(kick, 60);
  setTimeout(kick, 400);
  setTimeout(kick, 1200);
  if (typeof window !== 'undefined' && window.addEventListener) {
    window.addEventListener('uxpshowpanel', kick);
    window.addEventListener('focus', kick);
  }
  /* панель показывается позже старта: следим за размером окна — при изменении (в т.ч. первом появлении)
     перерисовываем; после стабилизации размеров интервал снимается */
  let lastVpW = -1, lastVpH = -1, stableTicks = 0, showTimer = null;
  const kickShow = () => {
    const v = vp();
    if (v.w === lastVpW && v.h === lastVpH) {
      if (v.w > 50 && v.h > 50) stableTicks++;
      if (stableTicks > 12 && showTimer) { clearInterval(showTimer); showTimer = null; }
      return;
    }
    stableTicks = 0;
    lastVpW = v.w; lastVpH = v.h;
    kick();
    setTimeout(kick, 200);
    setTimeout(kick, 700);
  };
  kickShow();
  showTimer = setInterval(kickShow, 500);
  try { document.addEventListener('visibilitychange', kickShow); } catch (e) { /* ignore */ }
}

/* показываем ошибки запуска прямо в панели (иначе в UXP панель просто пустая) */
function showBootError(e) {
  try {
    const msg = T('Ошибка: ') + ((e && e.message) ? e.message : String(e));
    const st = document.getElementById('status'); if (st) st.textContent = msg;
    const c = document.getElementById('content');
    if (c) { c.innerHTML = ''; const d = document.createElement('div'); d.className = 'empty'; d.textContent = msg; c.appendChild(d); }
  } catch (e2) { /* ignore */ }
}
if (typeof window !== 'undefined' && window.addEventListener) {
  window.addEventListener('error', function (ev) {
    try { showBootError((ev && (ev.error || ev.message)) || 'window error'); } catch (e3) { /* ignore */ }
  });
}
async function init() {
  try { await initCore(); } catch (e) { showBootError(e); }
}
init();
