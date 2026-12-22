/* hermeditor — PNG-кодек и уменьшение своих иконок (без DOM; работает и в Node для тестов).
 * Цепочка: data URL → inflateRaw → pngDecode → downscaleRgba (усреднение по области) → pngEncode
 * (фильтры строк + deflate с фиксированными кодами Хаффмана) → base64.
 * UXP не умеет canvas.drawImage/toDataURL, поэтому всё на чистом JS.
 */
/* ---------- уменьшение PNG своих иконок ЧИСТЫМ JS (в UXP нет canvas.drawImage/toDataURL) ---------- */
var _crcT = null;
function crc32(u8, start, end) {
  if (!_crcT) {
    _crcT = new Int32Array(256);
    for (var n = 0; n < 256; n++) { var c = n; for (var k = 0; k < 8; k++) c = (c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1); _crcT[n] = c; }
  }
  var crc = -1;
  for (var i = start; i < end; i++) crc = (crc >>> 8) ^ _crcT[(crc ^ u8[i]) & 255];
  return (crc ^ -1) >>> 0;
}
function adler32(u8) {
  var a = 1, b = 0;
  for (var i = 0; i < u8.length; i++) { a = (a + u8[i]) % 65521; b = (b + a) % 65521; }
  return ((b << 16) | a) >>> 0;
}
function b64ToBytes(b64) {
  var bin = atob(b64), n = bin.length, out = new Uint8Array(n);
  for (var i = 0; i < n; i++) out[i] = bin.charCodeAt(i);
  return out;
}
function bytesToB64(u8) {
  var s = '', CH = 0x8000;
  for (var i = 0; i < u8.length; i += CH) s += String.fromCharCode.apply(null, u8.subarray(i, i + CH));
  return btoa(s);
}
function inflateRaw(src) {
  var pos = 0, bitbuf = 0, bitcnt = 0, out = [];
  function byte() { if (pos >= src.length) throw new Error('eof'); return src[pos++]; }
  function bits(n) { while (bitcnt < n) { bitbuf |= byte() << bitcnt; bitcnt += 8; } var v = bitbuf & ((1 << n) - 1); bitbuf >>>= n; bitcnt -= n; return v; }
  function build(lengths) {
    var counts = new Int32Array(16), i, s;
    for (i = 0; i < lengths.length; i++) counts[lengths[i]]++;
    counts[0] = 0;
    var offs = new Int32Array(16), total = 0;
    for (i = 1; i < 16; i++) { offs[i] = total; total += counts[i]; }
    var symbols = new Int32Array(total);
    for (s = 0; s < lengths.length; s++) if (lengths[s]) symbols[offs[lengths[s]]++] = s;
    return { counts: counts, symbols: symbols };
  }
  function decode(h) {
    var code = 0, first = 0, index = 0, len;
    for (len = 1; len < 16; len++) {
      code |= bits(1);
      var count = h.counts[len];
      if (code - count < first) return h.symbols[index + (code - first)];
      index += count; first += count; first <<= 1; code <<= 1;
    }
    throw new Error('huff');
  }
  var order = [16, 17, 18, 0, 8, 7, 9, 6, 10, 5, 11, 4, 12, 3, 13, 2, 14, 1, 15];
  var lbase = [3, 4, 5, 6, 7, 8, 9, 10, 11, 13, 15, 17, 19, 23, 27, 31, 35, 43, 51, 59, 67, 83, 99, 115, 131, 163, 195, 227, 258];
  var lext = [0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 2, 2, 2, 2, 3, 3, 3, 3, 4, 4, 4, 4, 5, 5, 5, 5, 0];
  var dbase = [1, 2, 3, 4, 5, 7, 9, 13, 17, 25, 33, 49, 65, 97, 129, 193, 257, 385, 513, 769, 1025, 1537, 2049, 3073, 4097, 6145, 8193, 12289, 16385, 24577];
  var dext = [0, 0, 0, 0, 1, 1, 2, 2, 3, 3, 4, 4, 5, 5, 6, 6, 7, 7, 8, 8, 9, 9, 10, 10, 11, 11, 12, 12, 13, 13];
  var fixedLit = (function () { var l = new Array(288), q; for (q = 0; q < 144; q++) l[q] = 8; for (; q < 256; q++) l[q] = 9; for (; q < 280; q++) l[q] = 7; for (; q < 288; q++) l[q] = 8; return l; })();
  var fixedDist = (function () { var l = new Array(30), q; for (q = 0; q < 30; q++) l[q] = 5; return l; })();
  function block(hlit, hdist) {
    for (;;) {
      var sym = decode(hlit);
      if (sym < 256) out.push(sym);
      else if (sym === 256) return;
      else {
        sym -= 257;
        var len = lbase[sym] + bits(lext[sym]);
        var dsym = decode(hdist);
        var dist = dbase[dsym] + bits(dext[dsym]);
        for (var q2 = 0; q2 < len; q2++) out.push(out[out.length - dist]);
      }
    }
  }
  var last;
  do {
    last = bits(1);
    var type = bits(2);
    if (type === 0) {
      bitbuf = 0; bitcnt = 0;
      var ln = byte() | (byte() << 8); byte(); byte();
      for (var q3 = 0; q3 < ln; q3++) out.push(byte());
    } else if (type === 1) {
      block(build(fixedLit), build(fixedDist));
    } else if (type === 2) {
      var nlen = bits(5) + 257, ndist = bits(5) + 1, ncode = bits(4) + 4, cl = [], i3;
      for (i3 = 0; i3 < 19; i3++) cl[i3] = 0;
      for (i3 = 0; i3 < ncode; i3++) cl[order[i3]] = bits(3);
      var hcl = build(cl);
      var lens = [], i4 = 0, sym2;
      while (i4 < nlen + ndist) {
        sym2 = decode(hcl);
        if (sym2 < 16) lens[i4++] = sym2;
        else if (sym2 === 16) { var prev = lens[i4 - 1], rp = 3 + bits(2); while (rp--) lens[i4++] = prev; }
        else if (sym2 === 17) { var rp2 = 3 + bits(3); while (rp2--) lens[i4++] = 0; }
        else { var rp3 = 11 + bits(7); while (rp3--) lens[i4++] = 0; }
      }
      block(build(lens.slice(0, nlen)), build(lens.slice(nlen)));
    } else throw new Error('block type');
  } while (!last);
  return out;
}
function paeth(a, b, c) {
  var p2 = a + b - c, pa = Math.abs(p2 - a), pb = Math.abs(p2 - b), pc = Math.abs(p2 - c);
  return (pa <= pb && pa <= pc) ? a : (pb <= pc ? b : c);
}
function pngDecode(bytes) {
  try {
    if (bytes[0] !== 0x89 || bytes[1] !== 0x50 || bytes[2] !== 0x4e || bytes[3] !== 0x47) return null;
    var pos = 8, width = 0, height = 0, bitDepth = 0, colorType = 0, interlace = 0, idat = [], total = 0;
    var palette = null, trns = null;
    while (pos + 8 <= bytes.length) {
      var len = ((bytes[pos] << 24) | (bytes[pos + 1] << 16) | (bytes[pos + 2] << 8) | bytes[pos + 3]) >>> 0;
      var type = String.fromCharCode(bytes[pos + 4], bytes[pos + 5], bytes[pos + 6], bytes[pos + 7]);
      var data = bytes.subarray(pos + 8, pos + 8 + len);
      if (type === 'IHDR') {
        width = ((data[0] << 24) | (data[1] << 16) | (data[2] << 8) | data[3]) >>> 0;
        height = ((data[4] << 24) | (data[5] << 16) | (data[6] << 8) | data[7]) >>> 0;
        bitDepth = data[8]; colorType = data[9]; interlace = data[12];
      } else if (type === 'PLTE') { palette = data; }
      else if (type === 'tRNS') { trns = data; }
      else if (type === 'IDAT') { idat.push(data); total += data.length; }
      else if (type === 'IEND') break;
      pos += 12 + len;
    }
    var ch = ({ 0: 1, 2: 3, 3: 1, 4: 2, 6: 4 })[colorType];
    if (!ch || interlace !== 0) return null;
    var subByte = (bitDepth === 1 || bitDepth === 2 || bitDepth === 4);
    if (subByte ? !(colorType === 0 || colorType === 3) : bitDepth !== 8) return null;
    if (colorType === 3 && !palette) return null;
    var z = new Uint8Array(total), off = 0;
    for (var q = 0; q < idat.length; q++) { z.set(idat[q], off); off += idat[q].length; }
    var raw = new Uint8Array(inflateRaw(z.subarray(2, z.length - 4)));
    var bitsPerPixel = ch * bitDepth;
    var stride = Math.ceil(width * bitsPerPixel / 8);
    var bpp = Math.max(1, Math.ceil(bitsPerPixel / 8));
    var out = new Uint8Array(width * height * 4);
    var prev = new Uint8Array(stride), p = 0;
    var maxSample = (1 << bitDepth) - 1;
    for (var y = 0; y < height; y++) {
      var f = raw[p++];
      var cur = new Uint8Array(stride), x;
      for (x = 0; x < stride; x++) {
        var a = x >= bpp ? cur[x - bpp] : 0, b = prev[x], c = x >= bpp ? prev[x - bpp] : 0, v = raw[p++] & 255;
        cur[x] = (f === 0) ? v : (f === 1) ? ((v + a) & 255) : (f === 2) ? ((v + b) & 255) : (f === 3) ? ((v + ((a + b) >> 1)) & 255) : ((v + paeth(a, b, c)) & 255);
      }
      for (x = 0; x < width; x++) {
        var o = (y * width + x) * 4;
        if (subByte) {
          var bitPos = x * bitDepth, byteI = bitPos >> 3, shift = 8 - bitDepth - (bitPos & 7);
          var smp = (cur[byteI] >> shift) & maxSample;
          if (colorType === 3) {
            var pi = smp * 3;
            out[o] = palette[pi]; out[o + 1] = palette[pi + 1]; out[o + 2] = palette[pi + 2];
            out[o + 3] = (trns && smp < trns.length) ? trns[smp] : 255;
          } else {
            var gv = Math.round(smp * 255 / maxSample);
            out[o] = gv; out[o + 1] = gv; out[o + 2] = gv; out[o + 3] = 255;
          }
          continue;
        }
        var s = x * ch;
        if (colorType === 6) { out[o] = cur[s]; out[o + 1] = cur[s + 1]; out[o + 2] = cur[s + 2]; out[o + 3] = cur[s + 3]; }
        else if (colorType === 2) { out[o] = cur[s]; out[o + 1] = cur[s + 1]; out[o + 2] = cur[s + 2]; out[o + 3] = 255; }
        else if (colorType === 3) {
          var pi2 = cur[s] * 3;
          out[o] = palette[pi2]; out[o + 1] = palette[pi2 + 1]; out[o + 2] = palette[pi2 + 2];
          out[o + 3] = (trns && cur[s] < trns.length) ? trns[cur[s]] : 255;
        }
        else if (colorType === 4) { out[o] = cur[s]; out[o + 1] = cur[s]; out[o + 2] = cur[s]; out[o + 3] = cur[s + 1]; }
        else { out[o] = cur[s]; out[o + 1] = cur[s]; out[o + 2] = cur[s]; out[o + 3] = 255; }
      }
      prev = cur;
    }
    return { width: width, height: height, data: out };
  } catch (e) { return null; }
}
function downscaleRgba(img, maxSide, roundCorners) {
  var M = Math.max(img.width, img.height);
  var k = M / maxSide;
  var nw = Math.max(1, Math.round(img.width / k)), nh = Math.max(1, Math.round(img.height / k));
  var out = new Uint8Array(nw * nh * 4);
  var sw = img.width, sh = img.height, src = img.data;
  for (var y = 0; y < nh; y++) {
    var y0 = Math.floor(y * sh / nh), y1 = Math.min(sh, Math.max(y0 + 1, Math.ceil((y + 1) * sh / nh)));
    for (var x = 0; x < nw; x++) {
      var x0 = Math.floor(x * sw / nw), x1 = Math.min(sw, Math.max(x0 + 1, Math.ceil((x + 1) * sw / nw)));
      var r = 0, g = 0, b = 0, a = 0, n = 0;
      for (var yy = y0; yy < y1; yy++) for (var xx = x0; xx < x1; xx++) {
        var o = (yy * sw + xx) * 4, al = src[o + 3];
        r += src[o] * al; g += src[o + 1] * al; b += src[o + 2] * al; a += al; n++;
      }
      var o2 = (y * nw + x) * 4;
      if (a > 0) { out[o2] = Math.round(r / a); out[o2 + 1] = Math.round(g / a); out[o2 + 2] = Math.round(b / a); out[o2 + 3] = Math.round(a / n); }
      else { out[o2] = 0; out[o2 + 1] = 0; out[o2 + 2] = 0; out[o2 + 3] = 0; }
    }
  }
  /* скруглённые углы 16% — только если у исходника углы непрозрачные (иначе скругление уже есть) */
  if (roundCorners) {
    var rr = Math.round(Math.min(nw, nh) * 0.16);
    if (rr > 0) {
      for (var cy2 = 0; cy2 < nh; cy2++) {
        for (var cx2 = 0; cx2 < nw; cx2++) {
          var ddx = 0, ddy = 0, inside = false;
          if (cx2 < rr) { ddx = rr - (cx2 + 0.5); inside = true; }
          else if (cx2 >= nw - rr) { ddx = (cx2 + 0.5) - (nw - rr); inside = true; }
          if (cy2 < rr) { ddy = rr - (cy2 + 0.5); inside = true; }
          else if (cy2 >= nh - rr) { ddy = (cy2 + 0.5) - (nh - rr); inside = true; }
          if (inside && (ddx * ddx + ddy * ddy) > rr * rr) {
            var oo = (cy2 * nw + cx2) * 4;
            out[oo + 3] = 0;
          }
        }
      }
    }
  }
  return { width: nw, height: nh, data: out };
}
/* deflate: LZ77 + фиксированные коды Хаффмана (PNG раньше писался несжатым — 16 КБ на иконку 64×64) */
function deflateZlib(raw) {
  var out = [], bitbuf = 0, bitcnt = 0;
  function putBit(b) { bitbuf |= (b << bitcnt); bitcnt++; if (bitcnt === 8) { out.push(bitbuf & 255); bitbuf = 0; bitcnt = 0; } }
  function putCode(code, len) { for (var i = len - 1; i >= 0; i--) putBit((code >> i) & 1); }
  function putExtra(val, len) { for (var i = 0; i < len; i++) putBit((val >> i) & 1); }
  function lit(sym) {
    if (sym <= 143) putCode(0x30 + sym, 8);
    else if (sym <= 255) putCode(0x190 + (sym - 144), 9);
    else if (sym <= 279) putCode(sym - 256, 7);
    else putCode(0xC0 + (sym - 280), 8);
  }
  var LB = [3, 4, 5, 6, 7, 8, 9, 10, 11, 13, 15, 17, 19, 23, 27, 31, 35, 43, 51, 59, 67, 83, 99, 115, 131, 163, 195, 227, 258];
  var LE = [0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 2, 2, 2, 2, 3, 3, 3, 3, 4, 4, 4, 4, 5, 5, 5, 5, 0];
  var DB = [1, 2, 3, 4, 5, 7, 9, 13, 17, 25, 33, 49, 65, 97, 129, 193, 257, 385, 513, 769, 1025, 1537, 2049, 3073, 4097, 6145, 8193, 12289, 16385, 24577];
  var DE = [0, 0, 0, 0, 1, 1, 2, 2, 3, 3, 4, 4, 5, 5, 6, 6, 7, 7, 8, 8, 9, 9, 10, 10, 11, 11, 12, 12, 13, 13];
  function lenCode(l) { for (var i = LB.length - 1; i >= 0; i--) if (l >= LB[i]) return i; return 0; }
  function distCode(d) { for (var i = DB.length - 1; i >= 0; i--) if (d >= DB[i]) return i; return 0; }
  putBit(1); putBit(1); putBit(0); /* BFINAL=1, BTYPE=01 (фиксированный Хаффман) */
  var n = raw.length, i;
  var head = new Int32Array(32768), prev = new Int32Array(n + 1);
  for (i = 0; i < 32768; i++) head[i] = -1;
  for (i = 0; i < n + 1; i++) prev[i] = -1;
  var pos = 0;
  while (pos < n) {
    var bestLen = 0, bestDist = 0;
    if (pos + 3 <= n) {
      var h = ((raw[pos] << 10) ^ (raw[pos + 1] << 5) ^ raw[pos + 2]) & 32767;
      var cand = head[h], chain = 0;
      while (cand >= 0 && chain < 10) {
        var dist = pos - cand;
        if (dist <= 0 || dist > 32768) break;
        var maxl = Math.min(258, n - pos), l = 0;
        while (l < maxl && raw[cand + l] === raw[pos + l]) l++;
        if (l > bestLen) { bestLen = l; bestDist = dist; if (l >= 160) break; }
        cand = prev[cand]; chain++;
      }
      prev[pos] = head[h]; head[h] = pos;
    }
    if (bestLen >= 3) {
      var lc = lenCode(bestLen);
      lit(257 + lc); putExtra(bestLen - LB[lc], LE[lc]);
      var dc = distCode(bestDist);
      putCode(dc, 5); putExtra(bestDist - DB[dc], DE[dc]);
      for (var k2 = 1; k2 < bestLen && pos + k2 + 3 <= n; k2++) {
        var p2 = pos + k2;
        var h2 = ((raw[p2] << 10) ^ (raw[p2 + 1] << 5) ^ raw[p2 + 2]) & 32767;
        prev[p2] = head[h2]; head[h2] = p2;
      }
      pos += bestLen;
    } else { lit(raw[pos]); pos++; }
  }
  lit(256);
  if (bitcnt > 0) out.push(bitbuf & 255);
  var res = [0x78, 0x01];
  for (i = 0; i < out.length; i++) res.push(out[i]);
  var ad = adler32(raw);
  res.push((ad >>> 24) & 255, (ad >>> 16) & 255, (ad >>> 8) & 255, ad & 255);
  return new Uint8Array(res);
}
function pngEncode(rgba, w, h) {
  var stride = w * 4, rawLen = (stride + 1) * h, raw = new Uint8Array(rawLen), p = 0;
  var cand = new Uint8Array(stride), best = new Uint8Array(stride), zero = new Uint8Array(stride);
  for (var y = 0; y < h; y++) {
    var off = y * w * 4;
    var bestF = 0, bestCost = 0;
    /* 0: none */
    for (var x0 = 0; x0 < stride; x0++) { best[x0] = rgba[off + x0]; bestCost += Math.abs((rgba[off + x0] << 24) >> 24); bestF = 0; }
    /* 1: sub */
    var cost1 = 0;
    for (var x1 = 0; x1 < stride; x1++) { var sv = (rgba[off + x1] - ((x1 >= 4) ? rgba[off + x1 - 4] : 0)) & 255; cand[x1] = sv; cost1 += Math.abs((sv << 24) >> 24); }
    if (cost1 < bestCost) { bestCost = cost1; bestF = 1; var tmp1 = best; best = cand; cand = tmp1; }
    /* 2: up */
    if (y > 0) {
      var cost2 = 0;
      for (var x2 = 0; x2 < stride; x2++) { var uv = (rgba[off + x2] - rgba[off - stride + x2]) & 255; cand[x2] = uv; cost2 += Math.abs((uv << 24) >> 24); }
      if (cost2 < bestCost) { bestCost = cost2; bestF = 2; var tmp2 = best; best = cand; cand = tmp2; }
    }
    raw[p++] = bestF;
    raw.set(best, p);
    p += stride;
  }
  var z = deflateZlib(raw);
  var out = [0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A];
  function chunk(type, data) {
    var len = data.length;
    out.push((len >>> 24) & 255, (len >>> 16) & 255, (len >>> 8) & 255, len & 255);
    for (var i = 0; i < 4; i++) out.push(type.charCodeAt(i));
    for (var q2 = 0; q2 < len; q2++) out.push(data[q2]);
    var crcBuf = new Uint8Array(4 + len);
    for (var i2 = 0; i2 < 4; i2++) crcBuf[i2] = type.charCodeAt(i2);
    crcBuf.set(data, 4);
    var crc = crc32(crcBuf, 0, crcBuf.length);
    out.push((crc >>> 24) & 255, (crc >>> 16) & 255, (crc >>> 8) & 255, crc & 255);
  }
  var ihdr = new Uint8Array(13);
  ihdr[0] = (w >>> 24) & 255; ihdr[1] = (w >>> 16) & 255; ihdr[2] = (w >>> 8) & 255; ihdr[3] = w & 255;
  ihdr[4] = (h >>> 24) & 255; ihdr[5] = (h >>> 16) & 255; ihdr[6] = (h >>> 8) & 255; ihdr[7] = h & 255;
  ihdr[8] = 8; ihdr[9] = 6; ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0;
  chunk('IHDR', ihdr);
  chunk('IDAT', z);
  chunk('IEND', new Uint8Array(0));
  return new Uint8Array(out);
}
function cornersOpaque(img) {
  try {
    var w = img.width, h = img.height, d = img.data;
    var pts = [0, w - 1, (h - 1) * w, (h - 1) * w + w - 1];
    for (var i = 0; i < pts.length; i++) if (d[pts[i] * 4 + 3] > 200) return true;
    return false;
  } catch (e) { return true; }
}
function shrinkImage(dataUrl, max, cb) {
  try {
    var m = /^data:image\/png;base64,(.*)$/.exec(dataUrl || '');
    if (!m) { cb(dataUrl); return; }
    var img = pngDecode(b64ToBytes(m[1]));
    if (!img) { cb(dataUrl); return; }
    if (Math.max(img.width, img.height) <= max) { cb(dataUrl); return; }
    var small = downscaleRgba(img, max, cornersOpaque(img));
    var bytes = pngEncode(small.data, small.width, small.height);
    cb('data:image/png;base64,' + bytesToB64(bytes));
  } catch (e) { cb(dataUrl); }
}

/* для тестов в Node (в UXP module нет) */
if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    crc32: crc32, adler32: adler32, b64ToBytes: b64ToBytes, bytesToB64: bytesToB64,
    inflateRaw: inflateRaw, paeth: paeth, pngDecode: pngDecode, downscaleRgba: downscaleRgba,
    deflateZlib: deflateZlib, pngEncode: pngEncode, cornersOpaque: cornersOpaque, shrinkImage: shrinkImage,
  };
}
