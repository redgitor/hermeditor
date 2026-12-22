/* Автотесты hermeditor: PNG-кодек (plugin/png.js). Запуск: node tests/png.test.cjs */
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const png = require('../plugin/png.js');

let pass = 0, fail = 0;
function t(name, fn) {
  try { fn(); pass++; console.log('  ok   ' + name); }
  catch (e) { fail++; console.log('  FAIL ' + name + ' — ' + (e && e.message)); }
}
function rgbaEq(a, b) {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return false;
  return true;
}
function makeGradient(w, h, cornerAlpha) {
  const d = new Uint8Array(w * h * 4);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const o = (y * w + x) * 4;
    d[o] = Math.round(60 + 150 * x / w); d[o + 1] = Math.round(180 - 120 * y / h); d[o + 2] = 140; d[o + 3] = 255;
  }
  if (cornerAlpha === 0) {
    /* прозрачные уголки 12×12 (как у иконки, уже скруглённой дизайнером) */
    const k = 12;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      if ((x < k || x >= w - k) && (y < k || y >= h - k)) d[(y * w + x) * 4 + 3] = 0;
    }
  }
  return d;
}

console.log('PNG-кодек (plugin/png.js)');

t('pngEncode → pngDecode: пиксели совпадают 1:1 (шум 37×23)', () => {
  const w = 37, h = 23, d = new Uint8Array(w * h * 4);
  let s = 12345;
  for (let i = 0; i < d.length; i++) { s = (s * 1103515245 + 12345) & 0x7fffffff; d[i] = s & 255; }
  const enc = png.pngEncode(d, w, h);
  const dec = png.pngDecode(enc);
  assert(dec, 'pngDecode вернул null');
  assert.strictEqual(dec.width, w); assert.strictEqual(dec.height, h);
  assert(rgbaEq(dec.data, d), 'пиксели отличаются');
});

t('сжатие: градиент 200×200 → PNG заметно меньше несжатого', () => {
  const w = 200, h = 200, d = makeGradient(w, h, 255);
  const enc = png.pngEncode(d, w, h);
  const rawLen = (w * 4 + 1) * h;
  assert(enc.length < rawLen * 0.5, 'PNG ' + enc.length + ' байт, ожидали < ' + Math.round(rawLen * 0.5));
});

t('deflateZlib → inflateRaw: round-trip', () => {
  const data = new Uint8Array(5000);
  for (let i = 0; i < data.length; i++) data[i] = (i * i) & 255;
  const z = png.deflateZlib(data);
  const back = Uint8Array.from(png.inflateRaw(z.subarray(2, z.length - 4)));
  assert(rgbaEq(back, data), 'данные не совпали');
});

t('pngDecode: мусор возвращает null', () => {
  assert.strictEqual(png.pngDecode(new Uint8Array([1, 2, 3, 4, 5])), null);
  assert.strictEqual(png.pngDecode(new Uint8Array(0)), null);
});

t('cornersOpaque: непрозрачные углы → true, прозрачные → false', () => {
  const solid = { width: 100, height: 100, data: makeGradient(100, 100, 255) };
  const rounded = { width: 100, height: 100, data: makeGradient(100, 100, 0) };
  assert.strictEqual(png.cornersOpaque(solid), true);
  assert.strictEqual(png.cornersOpaque(rounded), false);
});

t('shrinkImage: 200×200 (непрозрачные углы) → 64×64, углы скруглены', () => {
  const d = makeGradient(200, 200, 255);
  const url = 'data:image/png;base64,' + png.bytesToB64(png.pngEncode(d, 200, 200));
  let out = null;
  png.shrinkImage(url, 64, (o) => { out = o; });
  assert(out && out !== url, 'shrinkImage вернул исходник');
  assert(out.indexOf('data:image/png;base64,') === 0);
  const dec = png.pngDecode(png.b64ToBytes(out.slice('data:image/png;base64,'.length)));
  assert.strictEqual(dec.width, 64); assert.strictEqual(dec.height, 64);
  assert.strictEqual(dec.data[3], 0, 'левый верхний угол должен быть прозрачным (скругление)');
  const center = (32 * 64 + 32) * 4;
  assert.strictEqual(dec.data[center + 3], 255, 'центр должен остаться непрозрачным');
  assert(out.length < 12000, 'иконка 64×64 слишком большая: ' + out.length);
});

t('shrinkImage: скруглённый исходник не скругляется повторно (углы как были)', () => {
  const d = makeGradient(100, 100, 0);
  const url = 'data:image/png;base64,' + png.bytesToB64(png.pngEncode(d, 100, 100));
  let out = null;
  png.shrinkImage(url, 64, (o) => { out = o; });
  assert(out && out !== url);
  const dec = png.pngDecode(png.b64ToBytes(out.slice('data:image/png;base64,'.length)));
  assert.strictEqual(dec.width, 64);
  assert(dec.data[(0 * 64 + 0) * 4 + 3] < 10, 'угол должен остаться прозрачным');
});

t('shrinkImage: картинка меньше 64 не трогается', () => {
  const d = makeGradient(40, 30, 255);
  const url = 'data:image/png;base64,' + png.bytesToB64(png.pngEncode(d, 40, 30));
  let out = null;
  png.shrinkImage(url, 64, (o) => { out = o; });
  assert.strictEqual(out, url);
});

t('shrinkImage: не-PNG data URL возвращается без изменений', () => {
  let out = null;
  png.shrinkImage('data:image/jpeg;base64,AAAA', 64, (o) => { out = o; });
  assert.strictEqual(out, 'data:image/jpeg;base64,AAAA');
});

console.log('Палитровые PNG (фикстуры из PIL)');

t('PNG-4 (палитра 16 цветов + tRNS): декодируется, центр и прозрачный угол верные', () => {
  const url = fs.readFileSync(path.join(__dirname, 'fixtures', 'pal4.b64'), 'utf8').trim();
  const dec = png.pngDecode(png.b64ToBytes(url));
  assert(dec, 'pngDecode вернул null');
  assert.strictEqual(dec.width, 200); assert.strictEqual(dec.height, 200);
  assert.deepStrictEqual(Array.from(dec.data.slice(0, 4)), [0, 0, 0, 0]);
  const c = (100 * 200 + 100) * 4;
  assert.deepStrictEqual(Array.from(dec.data.slice(c, c + 4)), [40, 180, 90, 255]);
});

t('PNG-8 (палитра 64 цвета): декодируется и уменьшается до 64×64', () => {
  const url = fs.readFileSync(path.join(__dirname, 'fixtures', 'pal8.b64'), 'utf8').trim();
  const dec = png.pngDecode(png.b64ToBytes(url));
  assert(dec && dec.width === 300 && dec.height === 300);
  const c = (150 * 300 + 150) * 4;
  assert.deepStrictEqual(Array.from(dec.data.slice(c, c + 4)), [250, 200, 60, 255]);
  let out = null;
  png.shrinkImage('data:image/png;base64,' + url, 64, (o) => { out = o; });
  assert(out && out.indexOf('data:image/png;base64,') === 0 && out.length !== url.length + 22);
  const res = png.pngDecode(png.b64ToBytes(out.slice('data:image/png;base64,'.length)));
  assert.strictEqual(res.width, 64);
});

console.log('\nИтого: ' + pass + ' ок, ' + fail + ' провалов');
process.exit(fail ? 1 : 0);
