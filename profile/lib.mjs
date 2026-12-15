// Shared helpers: themes, SVG building blocks, a 5x7 pixel font and a seeded random.
import { createHash } from 'node:crypto';

export const W = 840;
// JetBrains Mono is embedded into every card (see font.mjs); the rest are fallbacks.
export const FONT = "'JetBrains Mono',ui-monospace,SFMono-Regular,Menlo,Consolas,monospace";
export const CHAR = 0.602; // monospace advance as a fraction of font size

// Contribution style palettes. levels[0] is an empty cell, levels[4] the strongest.
const GITHUB_CARDS = {
  dark: { bg: '#0d1117', border: '#30363d', text: '#e6edf3', muted: '#8b949e', faint: '#6e7681' },
  light: { bg: '#ffffff', border: '#d0d7de', text: '#1f2328', muted: '#59636e', faint: '#818b98' },
};
const PALETTES = {
  red: {
    dark: ['#24100F', '#5A0D12', '#9A1218', '#E1141A', '#FF5A5E'],
    light: ['#F1E2DD', '#F7C6BF', '#F08A80', '#E1141A', '#9A0B10'],
    accent: { dark: '#FF5A5E', light: '#E1141A' },
    cards: {
      dark: { bg: '#140A0B', border: '#2E1A1C', text: '#FBF3EC', muted: '#A98F8B', faint: '#7C6461' },
      light: { bg: '#FBF3EC', border: '#EAD3CC', text: '#1E0B0C', muted: '#7A5E5A', faint: '#A68C87' },
    },
  },
  green: {
    dark: ['#161b22', '#0e4429', '#006d32', '#26a641', '#39d353'],
    light: ['#eff1f3', '#9be9a8', '#40c463', '#30a14e', '#216e39'],
    accent: { dark: '#39d353', light: '#1a7f37' },
  },
  blue: {
    dark: ['#0F1A2E', '#0B2E6B', '#1356C8', '#2F80FF', '#7DB6FF'],
    light: ['#E0E9F6', '#BCD3F6', '#7DA9F0', '#1F63E6', '#0B3A9A'],
    accent: { dark: '#6AABFF', light: '#1A5BD8' },
    cards: {
      dark: { bg: '#0A101C', border: '#1B2740', text: '#EEF3FB', muted: '#8F9DB5', faint: '#66758F' },
      light: { bg: '#F4F8FD', border: '#D3DFEF', text: '#0A1428', muted: '#55647F', faint: '#748299' },
    },
  },
};

export function makeTheme(mode, palette = 'red') {
  const p = PALETTES[palette] || PALETTES.red;
  const base = (p.cards || GITHUB_CARDS)[mode];
  return { mode, ...base, empty: p[mode][0], levels: p[mode], accent: p.accent[mode] };
}

export const esc = (s) => String(s ?? '')
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

export const r2 = (n) => Math.round(n * 100) / 100;
export const fmt = (n) => Number(n || 0).toLocaleString('en-US');
export const textWidth = (s, size) => String(s).length * size * CHAR;
export const shortHash = (s) => createHash('sha1').update(String(s)).digest('hex').slice(0, 7);

export function rng(seed) {
  let h = 2166136261;
  for (const ch of String(seed)) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  let a = h >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ---------- animation ----------
// Every card runs the same loop: build (staggered by delay), hold, clear, pause, repeat.
export function animCss(T) {
  return `
.a{animation:pop ${T}s linear infinite both}
.dr{animation:drop ${T}s infinite both}
.fl{transform-box:fill-box;transform-origin:50% 50%;animation:flip ${T}s infinite both}
.c{transform-box:fill-box;transform-origin:100% 50%;animation:type ${T}s infinite both}
.g{opacity:0;animation:glint ${T}s linear infinite both}
.sw{opacity:0;animation:sweep ${T}s linear infinite both}
@keyframes pop{0%{opacity:0}1.4%{opacity:1}76%{opacity:1}77.6%{opacity:0}100%{opacity:0}}
@keyframes drop{0%{opacity:0;transform:translateY(-26px)}2.2%{opacity:1;transform:translateY(0)}76%{opacity:1;transform:translateY(0)}77.6%{opacity:0;transform:translateY(0)}100%{opacity:0;transform:translateY(0)}}
@keyframes flip{0%{opacity:0;transform:scaleX(0)}2.6%{opacity:1;transform:scaleX(1)}76%{opacity:1;transform:scaleX(1)}78.6%{opacity:0;transform:scaleX(0)}100%{opacity:0;transform:scaleX(0)}}
@keyframes type{0%{transform:scaleX(1)}7%{transform:scaleX(0)}76%{transform:scaleX(0)}79%{transform:scaleX(1)}100%{transform:scaleX(1)}}
@keyframes glint{0%{opacity:0}.1%{opacity:1}.9%{opacity:1}1%{opacity:0}100%{opacity:0}}
@media (prefers-reduced-motion:reduce){.a,.dr,.fl{animation:none}.c,.g,.sw{display:none}}`;
}

export const delayStyle = (d) => `animation-delay:${r2(d)}s`;

// A text line that types itself: the text sits under a cover rect that shrinks to the right.
export function typed({ x, y, size, text, cls, theme, delay, extra = '', weight }) {
  const w = textWidth(text, size) + 4;
  const fw = weight ? ` font-weight="${weight}"` : '';
  return `<text x="${r2(x)}" y="${r2(y)}" font-size="${size}" class="${cls}"${fw}${extra}>${esc(text)}</text>` +
    `<rect class="c" x="${r2(x - 1)}" y="${r2(y - size)}" width="${r2(w)}" height="${r2(size * 1.35)}" fill="${theme.bg}" ` +
    `style="${delayStyle(delay)};animation-timing-function:steps(${Math.max(4, String(text).length)},end)"/>`;
}

// Squares grouped by (delay, fill) into one path each, so a card stays small.
// With rx, every square is a <use> of one rounded square, which inherits the group's fill.
let uid = 0;
export function squares(cells, size, { quantum = 0.04, cls = 'a', rx = 0 } = {}) {
  const groups = new Map();
  for (const c of cells) {
    const d = Math.round(c.d / quantum) * quantum;
    const key = r2(d);
    if (!groups.has(key)) groups.set(key, new Map());
    const byFill = groups.get(key);
    if (!byFill.has(c.fill)) byFill.set(c.fill, []);
    byFill.get(c.fill).push(c);
  }
  const s = r2(size);
  const id = `q${uid++}`;
  let out = rx ? `<defs><rect id="${id}" width="${s}" height="${s}" rx="${rx}"/></defs>` : '';
  for (const [d, byFill] of [...groups].sort((a, b) => a[0] - b[0])) {
    out += `<g class="${cls}" style="${delayStyle(d)}">`;
    for (const [fill, cs] of byFill) {
      if (rx) {
        out += `<g fill="${fill}">${cs.map((c) => `<use href="#${id}" x="${r2(c.x)}" y="${r2(c.y)}"/>`).join('')}</g>`;
      } else {
        out += `<path fill="${fill}" d="${cs.map((c) => `M${r2(c.x)} ${r2(c.y)}h${s}v${s}h-${s}z`).join('')}"/>`;
      }
    }
    out += '</g>';
  }
  return out;
}

// Faint empty cells behind an area, drawn once as a pattern.
export function gridBg(id, x, y, w, h, pitch, size, fill, opacity = 1, rx = 0) {
  return `<defs><pattern id="${id}" x="${r2(x)}" y="${r2(y)}" width="${pitch}" height="${pitch}" patternUnits="userSpaceOnUse">` +
    `<rect width="${size}" height="${size}" rx="${rx}" fill="${fill}"/></pattern></defs>` +
    `<rect x="${r2(x)}" y="${r2(y)}" width="${r2(w)}" height="${r2(h)}" fill="url(#${id})" opacity="${opacity}"/>`;
}

export function svgDoc({ w = W, h, theme, title, T, body, frame = true, gap = 0 }) {
  const css = `text{font-family:${FONT}}.tx{fill:${theme.text}}.mu{fill:${theme.muted}}.fa{fill:${theme.faint}}.ac{fill:${theme.accent}}` + animCss(T);
  const card = frame
    ? `<rect x=".5" y=".5" width="${w - 1}" height="${h - 1 - gap}" rx="10" fill="${theme.bg}" stroke="${theme.border}"/>`
    : '';
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" role="img" aria-label="${esc(title)}">` +
    `<title>${esc(title)}</title><style>${css}</style>${card}${body}</svg>\n`;
}

// "■ label  command" section heading, the way every card starts.
export function heading(x, y, label, cmd, theme, right, w = W) {
  const lw = textWidth(label, 14) * 1.04;
  let out = `<rect x="${x}" y="${y - 10}" width="10" height="10" fill="${theme.accent}"/>` +
    `<text x="${x + 18}" y="${y}" font-size="14" font-weight="700" class="tx">${esc(label)}</text>`;
  if (cmd) out += `<text x="${r2(x + 18 + lw + 10)}" y="${y}" font-size="12" class="mu">${esc(cmd)}</text>`;
  if (right) out += `<text x="${w - 24}" y="${y}" font-size="12" text-anchor="end" class="mu">${esc(right)}</text>`;
  return out;
}

// Small pill on cards that show stand in numbers.
export function sampleTag(theme, right, y) {
  const w = textWidth('Sample data', 10) + 16;
  return `<rect x="${r2(right - w)}" y="${y - 11}" width="${r2(w)}" height="16" rx="8" fill="none" stroke="${theme.accent}"/>` +
    `<text x="${r2(right - w / 2)}" y="${y + 0.5}" font-size="10" text-anchor="middle" class="ac">Sample data</text>`;
}

export function wrap(text, maxChars) {
  const words = String(text || '').split(/\s+/).filter(Boolean);
  const lines = [];
  let line = '';
  for (const w of words) {
    if (!line) line = w;
    else if ((line + ' ' + w).length <= maxChars) line += ' ' + w;
    else { lines.push(line); line = w; }
  }
  if (line) lines.push(line);
  return lines;
}

// ---------- 5x7 block font ----------
const G = {
  A: ['11111', '10001', '10001', '11111', '10001', '10001', '10001'],
  B: ['11110', '10001', '10001', '11110', '10001', '10001', '11110'],
  C: ['11111', '10000', '10000', '10000', '10000', '10000', '11111'],
  D: ['11110', '10001', '10001', '10001', '10001', '10001', '11110'],
  E: ['11111', '10000', '10000', '11110', '10000', '10000', '11111'],
  F: ['11111', '10000', '10000', '11110', '10000', '10000', '10000'],
  G: ['11111', '10000', '10000', '10111', '10001', '10001', '11111'],
  H: ['10001', '10001', '10001', '11111', '10001', '10001', '10001'],
  I: ['111', '010', '010', '010', '010', '010', '111'],
  J: ['00111', '00001', '00001', '00001', '00001', '10001', '11111'],
  K: ['10001', '10010', '10100', '11000', '10100', '10010', '10001'],
  L: ['10000', '10000', '10000', '10000', '10000', '10000', '11111'],
  M: ['10001', '11011', '10101', '10101', '10001', '10001', '10001'],
  N: ['10001', '11001', '11001', '10101', '10011', '10011', '10001'],
  O: ['11111', '10001', '10001', '10001', '10001', '10001', '11111'],
  P: ['11111', '10001', '10001', '11111', '10000', '10000', '10000'],
  Q: ['11111', '10001', '10001', '10001', '10101', '10011', '11111'],
  R: ['11111', '10001', '10001', '11111', '10100', '10010', '10001'],
  S: ['11111', '10000', '10000', '11111', '00001', '00001', '11111'],
  T: ['11111', '00100', '00100', '00100', '00100', '00100', '00100'],
  U: ['10001', '10001', '10001', '10001', '10001', '10001', '11111'],
  V: ['10001', '10001', '10001', '10001', '10001', '01010', '00100'],
  W: ['10001', '10001', '10001', '10101', '10101', '11011', '10001'],
  X: ['10001', '10001', '01010', '00100', '01010', '10001', '10001'],
  Y: ['10001', '10001', '01010', '00100', '00100', '00100', '00100'],
  Z: ['11111', '00001', '00010', '00100', '01000', '10000', '11111'],
  0: ['11111', '10001', '10011', '10101', '11001', '10001', '11111'],
  1: ['00100', '01100', '00100', '00100', '00100', '00100', '01110'],
  2: ['11111', '00001', '00001', '11111', '10000', '10000', '11111'],
  3: ['11111', '00001', '00001', '01111', '00001', '00001', '11111'],
  4: ['10001', '10001', '10001', '11111', '00001', '00001', '00001'],
  5: ['11111', '10000', '10000', '11111', '00001', '00001', '11111'],
  6: ['11111', '10000', '10000', '11111', '10001', '10001', '11111'],
  7: ['11111', '00001', '00010', '00100', '01000', '01000', '01000'],
  8: ['11111', '10001', '10001', '11111', '10001', '10001', '11111'],
  9: ['11111', '10001', '10001', '11111', '00001', '00001', '11111'],
  ' ': ['000', '000', '000', '000', '000', '000', '000'],
  '.': ['0', '0', '0', '0', '0', '0', '1'],
  '-': ['000', '000', '000', '111', '000', '000', '000'],
  '_': ['00000', '00000', '00000', '00000', '00000', '00000', '11111'],
  '#': ['01010', '01010', '11111', '01010', '11111', '01010', '01010'],
  '+': ['00000', '00100', '00100', '11111', '00100', '00100', '00000'],
  '!': ['1', '1', '1', '1', '1', '0', '1'],
};

// Returns the lit pixels of a string in the block font: [{x, y}] plus the total width in pixels.
export function pixelText(str) {
  const px = [];
  let cx = 0;
  for (const ch of String(str).toUpperCase()) {
    const g = G[ch] || G[' '];
    g.forEach((row, y) => [...row].forEach((bit, x) => { if (bit === '1') px.push({ x: cx + x, y, col: cx + x }); }));
    cx += g[0].length + 1;
  }
  return { px, width: Math.max(0, cx - 1), height: 7 };
}

// WCAG relative luminance and contrast, used to keep brand colours readable on both themes.
export function luminance(hex) {
  const h = hex.replace('#', '');
  const c = [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16) / 255)
    .map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
}
export function contrast(a, b) {
  const [x, y] = [luminance(a), luminance(b)].sort((m, n) => n - m);
  return (x + 0.05) / (y + 0.05);
}
