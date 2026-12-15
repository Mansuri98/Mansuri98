// Pictures made of squares: the portrait (a drawn headset or a photo) and the stack icons.
import { readFileSync, existsSync } from 'node:fs';
import { Resvg } from '@resvg/resvg-js';
import * as simpleIcons from 'simple-icons';
import { rng, pixelText } from './lib.mjs';

// A cell is { x, y, b, kind }: b is brightness 1..4 on a dark background, kind is
// 'obj' (part of the picture) or 'bg' (loose background squares).

// ---------- drawn headset ----------
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
function sdRoundRect(u, v, hw, hh, r) {
  const qx = Math.abs(u) - hw + r;
  const qy = Math.abs(v) - hh + r;
  return Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - r;
}

const HS_SCALE = 1.04; // how much of the frame the headset fills (bigger number, smaller headset)
const HS_SHIFT = 0.06; // vertical offset of the visor
const VISOR = [0.8, 0.34, 0.27]; // half width, half height, corner radius
const NOSE = [0.17, 0.36, 0.17]; // nose cut: half width, centre below visor middle, half height

const inNose = (u, vv) => ((u / NOSE[0]) ** 2 + ((vv - NOSE[1]) / NOSE[2]) ** 2) < 1;

function headsetSample(u, v) {
  // u: left to right, v: top to bottom, both in -1..1
  const vv = v - HS_SHIFT;
  // visor shell: a wide rounded slab with a nose bridge cut out of the bottom
  const d = sdRoundRect(u, vv, ...VISOR);
  const nose = inNose(u, vv);
  if (d < 0 && !nose) {
    if (d > -0.055) {
      // aluminium rim, lit from above
      return 2.3 + (vv < 0 ? 0.9 : 0) + (Math.abs(u) > 0.62 ? -0.4 : 0);
    }
    // curved front glass: lighter at the top, darker toward the sides
    let b = 1.15 + 1.0 * clamp((0.3 - vv) / 0.6, 0, 1) - 0.8 * (Math.abs(u) / 0.8) ** 3;
    const s = u * 0.55 + vv;
    if (s > -0.47 && s < -0.33) b += 1.7; // long reflection
    if (s > -0.25 && s < -0.2) b += 1.1; // thin second reflection
    // outward cameras and a depth sensor
    for (const [cx, cyy, r] of [[-0.52, 0.17, 0.06], [0.52, 0.17, 0.06], [0, -0.2, 0.035]]) {
      if (Math.hypot(u - cx, vv - cyy) < r) return 0.75;
    }
    return b;
  }
  // padded light seal peeking out under the visor
  if (vv > 0.2 && vv < 0.42 && Math.abs(u) < 0.62 && !nose && sdRoundRect(u, vv - 0.04, 0.64, 0.34, 0.27) < 0) return 1.2;
  // side straps that run back behind the head
  const au = Math.abs(u);
  if (au >= 0.76 && au < 0.99) {
    const half = 0.11 - 0.05 * (au - 0.76) / 0.23;
    if (Math.abs(vv + 0.02) < half) return 2.1 - (au - 0.76) * 4;
  }
  // top strap arching over the head
  const rr = Math.hypot(u / 0.7, (vv + 0.02) / 0.86);
  if (vv < -0.3 && Math.abs(rr - 1) < 0.075) return 1.6 + (u < 0 ? 0.3 : 0);
  return null;
}

export function drawHeadset(n, seed = 'headset') {
  const rand = rng(seed);
  const cells = [];
  const ss = 4;
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      let hit = 0;
      let sum = 0;
      for (let j = 0; j < ss; j++) {
        for (let i = 0; i < ss; i++) {
          const u = ((x + (i + 0.5) / ss) / n) * 2 - 1;
          const v = ((y + (j + 0.5) / ss) / n) * 2 - 1;
          const b = headsetSample(u * HS_SCALE, v * HS_SCALE);
          if (b !== null) { hit++; sum += b; }
        }
      }
      const r = rand();
      if (hit / (ss * ss) >= 0.45) {
        cells.push({ x, y, b: clamp(Math.round(sum / hit), 1, 4), kind: 'obj' });
      } else {
        // sparse background squares, denser near the middle, like a busy contribution graph
        const dist = Math.hypot(x / n - 0.5, y / n - 0.5);
        if (r < 0.16 * (1 - dist * 1.4)) cells.push({ x, y, b: 1, kind: 'bg' });
      }
    }
  }
  return cells;
}

// Cells of the glass that a moving highlight passes over, one list per frame.
export function headsetGlint(n, frames = 9) {
  const out = [];
  for (let f = 0; f < frames; f++) {
    const p = -1.05 + (f / (frames - 1)) * 1.6;
    const cells = [];
    for (let y = 0; y < n; y++) {
      for (let x = 0; x < n; x++) {
        const u = (((x + 0.5) / n) * 2 - 1) * HS_SCALE;
        const v = (((y + 0.5) / n) * 2 - 1) * HS_SCALE;
        const vv = v - HS_SHIFT;
        const inGlass = sdRoundRect(u, vv, ...VISOR) < -0.06 && !inNose(u, vv);
        const s = u * 0.55 + vv;
        if (inGlass && s > p && s < p + 0.1) cells.push({ x, y, b: 4, kind: 'obj' });
      }
    }
    out.push(cells);
  }
  return out;
}

// ---------- photo to squares ----------
function rasterize(svg, width) {
  const r = new Resvg(svg, { fitTo: { mode: 'width', value: width } }).render();
  return { w: r.width, h: r.height, px: r.pixels };
}

export function photoCells(buffer, n) {
  const b64 = buffer.toString('base64');
  const mime = buffer[0] === 0x89 ? 'image/png' : 'image/jpeg';
  const k = 4;
  const size = n * k;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">` +
    `<image href="data:${mime};base64,${b64}" width="${size}" height="${size}" preserveAspectRatio="xMidYMid slice"/></svg>`;
  const { px } = rasterize(svg, size);
  const lum = [];
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      let s = 0;
      for (let j = 0; j < k; j++) for (let i = 0; i < k; i++) {
        const o = ((y * k + j) * size + (x * k + i)) * 4;
        s += (0.2126 * px[o] + 0.7152 * px[o + 1] + 0.0722 * px[o + 2]) / 255;
      }
      lum.push(s / (k * k));
    }
  }
  const at = (x, y) => lum[y * n + x];
  const border = [];
  const centre = [];
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    if (x === 0 || y === 0 || x === n - 1 || y === n - 1) border.push(at(x, y));
    if (Math.abs(x - n / 2) < n / 5 && Math.abs(y - n / 2) < n / 5) centre.push(at(x, y));
  }
  const mean = (a) => a.reduce((p, c) => p + c, 0) / a.length;
  const bMean = mean(border);
  const darkSubject = mean(centre) < bMean;
  // flood fill the background from the edges where it is close to the edge colour
  const bg = new Uint8Array(n * n);
  const stack = [];
  for (let i = 0; i < n; i++) stack.push([i, 0], [i, n - 1], [0, i], [n - 1, i]);
  while (stack.length) {
    const [x, y] = stack.pop();
    if (x < 0 || y < 0 || x >= n || y >= n || bg[y * n + x]) continue;
    if (Math.abs(at(x, y) - bMean) > 0.12) continue;
    bg[y * n + x] = 1;
    stack.push([x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]);
  }
  const vals = lum.map((l) => (darkSubject ? 1 - l : l));
  const sorted = [...vals].sort((a, b) => a - b);
  const lo = sorted[Math.floor(sorted.length * 0.05)];
  const hi = sorted[Math.floor(sorted.length * 0.95)] || 1;
  const cells = [];
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    if (bg[y * n + x]) continue;
    const t = clamp((vals[y * n + x] - lo) / Math.max(0.01, hi - lo), 0, 1);
    const b = Math.round(t * 4);
    if (b > 0) cells.push({ x, y, b, kind: 'obj' });
  }
  return cells;
}

export async function portraitCells(cfg, data, n, root) {
  const src = cfg.portrait?.source || 'headset';
  try {
    if (src === 'avatar' && data.avatarUrl) {
      const res = await fetch(data.avatarUrl);
      if (res.ok) return { cells: photoCells(Buffer.from(await res.arrayBuffer()), n), glint: [], invertLight: false };
    } else if (src.startsWith('file:')) {
      const p = `${root}/${src.slice(5)}`;
      if (existsSync(p)) return { cells: photoCells(readFileSync(p), n), glint: [], invertLight: false };
    }
  } catch (e) {
    console.warn(`portrait: falling back to the drawn headset (${e.message})`);
  }
  // the drawn headset uses real light values, so light mode flips them to keep dark glass dark
  return { cells: drawHeadset(n), glint: headsetGlint(n), invertLight: true };
}

// ---------- stack icons ----------
const ICON_GLYPHS = {
  // 16x16 hand made marks for brands that simple-icons does not carry
  linkedin: [
    '1111111111111111', '1111111111111111', '1100111111111111', '1100111111111111', '1111111111111111',
    '1100110011100111', '1100110000000011', '1100110000110001', '1100110001111001', '1100110001111001',
    '1100110001111001', '1100110001111001', '1100110001111001', '1111111111111111', '1111111111111111', '0000000000000000',
  ],
  mail: [
    '0000000000000000', '0000000000000000', '1111111111111111', '1100000000000011', '1010000000000101',
    '1001000000001001', '1000100000010001', '1000010000100001', '1000001111000001', '1000000000000001',
    '1000000000000001', '1000000000000001', '1000000000000001', '1111111111111111', '0000000000000000', '0000000000000000',
  ],
};

function iconFromSimpleIcons(slug) {
  const key = 'si' + slug.charAt(0).toUpperCase() + slug.slice(1);
  const icon = simpleIcons[key];
  if (!icon) return null;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path d="${icon.path}"/></svg>`;
  const { w, px } = rasterize(svg, 64);
  const grid = [];
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
    let a = 0;
    for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) a += px[((y * 4 + j) * w + (x * 4 + i)) * 4 + 3];
    a /= 16 * 255;
    if (a > 0.4) grid.push({ x, y, o: 1 });
    else if (a > 0.16) grid.push({ x, y, o: 0.45 });
  }
  return { grid, color: '#' + icon.hex };
}

function iconFromText(text) {
  const { px, width } = pixelText(text);
  const ox = Math.floor((16 - width) / 2);
  return px.map((p) => ({ x: ox + p.x, y: 4 + p.y, o: 1 }));
}

// Returns { grid: [{x, y, o}], color } on a 16x16 board.
export function stackIcon(item) {
  if (item.icon && ICON_GLYPHS[item.icon]) {
    const grid = [];
    ICON_GLYPHS[item.icon].forEach((row, y) => [...row].forEach((bit, x) => { if (bit === '1') grid.push({ x, y, o: 1 }); }));
    return { grid, color: item.color || null };
  }
  const fromSi = item.icon ? iconFromSimpleIcons(item.icon) : null;
  if (fromSi) return { grid: fromSi.grid, color: item.color || fromSi.color };
  return { grid: iconFromText(item.glyph || item.name.slice(0, 2)), color: item.color || null };
}
