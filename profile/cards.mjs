// One function per card. Each returns a complete SVG string for one theme.
// Full width cards are 840 wide and half width cards 412, matching 100% and 49% in the README.
import {
  W, esc, r2, fmt, textWidth, shortHash, rng, typed, squares, gridBg, svgDoc, heading, sampleTag, wrap, pixelText,
  contrast, delayStyle,
} from './lib.mjs';

export const HALF = 412;
const fade = (d, inner) => `<g class="a" style="${delayStyle(d)}">${inner}</g>`;
const clip = (s, n) => (String(s).length > n ? String(s).slice(0, n - 1) + '…' : String(s));
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const day = (iso) => `${MONTHS[Number(iso.slice(5, 7)) - 1]} ${Number(iso.slice(8, 10))}`;
const dayYear = (iso) => `${day(iso)}, ${iso.slice(0, 4)}`;
const range = (a, b) => (a === b ? dayYear(a) : a.slice(0, 4) === b.slice(0, 4) ? `${day(a)} to ${dayYear(b)}` : `${dayYear(a)} to ${dayYear(b)}`);

function mix(hex, bg, t) {
  const a = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  const b = [1, 3, 5].map((i) => parseInt(bg.slice(i, i + 2), 16));
  return '#' + a.map((v, i) => Math.round(v * t + b[i] * (1 - t)).toString(16).padStart(2, '0')).join('');
}
const readable = (color, on, fallback) => (color && contrast(color, on) >= 1.7 ? color : fallback);

// Streaks from the calendar, with their dates. Today does not break a streak until it is over.
export function streaks(data) {
  const days = data.calendar.weeks.flat();
  const today = days.length ? days[days.length - 1].date : '';
  let best = { len: 0, start: null, end: null, days: [] };
  let run = [];
  for (const d of days) {
    if (d.count > 0) run.push(d);
    else run = [];
    if (run.length > 0 && run.length >= best.len) best = { len: run.length, start: run[0].date, end: d.date, days: [...run] };
  }
  const cur = [];
  for (let i = days.length - 1; i >= 0; i--) {
    if (days[i].count > 0) cur.unshift(days[i]);
    else if (days[i].date === today && cur.length === 0) continue;
    else break;
  }
  return {
    longest: best,
    current: { len: cur.length, start: cur[0]?.date || null, end: cur[cur.length - 1]?.date || null },
    first: days[0]?.date, last: today,
    activeDays: days.filter((d) => d.count > 0).length,
    bestDay: Math.max(0, ...days.map((d) => d.count)),
  };
}

// ---------- 1. header: portrait, pixel name over a contribution graph, role ----------
export function hero({ cfg, data, theme, T, portrait }) {
  const H = 312;
  const n = 46;
  const pitch = 6;
  const sq = 5;
  const ox = 18;
  const oy = 18;
  const rand = rng('hero');
  let body = '';

  // the portrait sits on a board of empty squares
  body += gridBg('pb', ox, oy, n * pitch, n * pitch, pitch, sq, theme.empty, 1, 1);
  const level = (c) => {
    if (c.kind === 'bg') return 1;
    if (theme.mode === 'light' && portrait.invertLight) return Math.min(4, Math.max(1, 5 - c.b));
    return c.b;
  };
  body += squares(portrait.cells.map((c) => ({
    x: ox + c.x * pitch, y: oy + c.y * pitch, fill: theme.levels[level(c)],
    d: 0.1 + ((c.x + c.y) / (2 * n)) * 1.8 + rand() * 0.25,
  })), sq, { rx: 1 });
  portrait.glint.forEach((frame, f) => {
    const fill = theme.levels[theme.mode === 'light' && portrait.invertLight ? 1 : 4];
    body += squares(frame.map((c) => ({ x: ox + c.x * pitch, y: oy + c.y * pitch, fill, d: 2.6 + f * 0.05 })), sq, { cls: 'g', quantum: 0.01, rx: 1 });
  });

  // the name: a random contribution graph whose squares light up to spell it
  const x0 = 322;
  const maxW = W - 24 - x0;
  const { px, width } = pixelText(cfg.name);
  const np = Math.min(6, Math.floor(maxW / (width * 2 + 2)));
  const ns = np - 1;
  const cols = Math.floor(maxW / np);
  const rows = 16;
  const gx = x0;
  const gy = 46;
  const ix = Math.floor((cols - width * 2) / 2);
  const lit = new Map();
  for (const p of px) {
    for (const [dx, dy] of [[0, 0], [1, 0], [0, 1], [1, 1]]) lit.set(`${ix + p.x * 2 + dx},${1 + p.y * 2 + dy}`, p.col);
  }
  const graph = [];
  const name = [];
  body += gridBg('nb', gx, gy, cols * np, rows * np, np, ns, theme.empty, 1, 1);
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      const r = rand();
      if (r >= 0.55) graph.push({ x: gx + x * np, y: gy + y * np, fill: theme.levels[r < 0.85 ? 1 : 2], d: 0 });
      const col = lit.get(`${x},${y}`);
      if (col !== undefined) {
        name.push({ x: gx + x * np, y: gy + y * np, fill: theme.levels[rand() < 0.25 ? 3 : 4], d: 0.25 + (col / width) * 1.4 + rand() * 0.12 });
      }
    }
  }
  body += squares(graph, ns, { cls: 'st', rx: 1 });
  body += squares(name, ns, { rx: 1 });
  // a soft light sweeps across the letters once they are lit
  const sweepW = 90;
  const dist = cols * np + sweepW;
  const shine = theme.mode === 'dark' ? '#ffffff' : '#fff6ef';
  body += `<defs><linearGradient id="sg"><stop offset="0" stop-color="${shine}" stop-opacity="0"/>` +
    `<stop offset=".5" stop-color="${shine}" stop-opacity=".55"/><stop offset="1" stop-color="${shine}" stop-opacity="0"/></linearGradient>` +
    `<clipPath id="nc"><path d="${name.map((c) => `M${r2(c.x)} ${r2(c.y)}h${ns}v${ns}h-${ns}z`).join('')}"/></clipPath></defs>` +
    `<style>@keyframes sweep{0%{opacity:1;transform:translateX(0)}9%{opacity:1;transform:translateX(${dist}px)}9.1%{opacity:0;transform:translateX(${dist}px)}100%{opacity:0;transform:translateX(${dist}px)}}</style>` +
    `<g clip-path="url(#nc)"><rect class="sw" x="${gx - sweepW}" y="${gy}" width="${sweepW}" height="${rows * np}" fill="url(#sg)" style="${delayStyle(1.9)}"/></g>`;

  // role and location, then a line of live numbers
  let ty = gy + rows * np + 30;
  const size = 13;
  wrap(cfg.tagline, Math.floor(maxW / (size * 0.602))).forEach((line, i) => {
    body += typed({ x: x0, y: ty, size, text: line, cls: 'tx', theme, delay: 1.7 + i * 0.55, weight: 700 });
    ty += 20;
  });
  const where = cfg.location || `github.com/${data.login || cfg.login}`;
  body += fade(2.3, `<rect x="${x0}" y="${ty - 4}" width="8" height="8" fill="${theme.accent}"/>` +
    `<text x="${x0 + 16}" y="${ty + 4}" font-size="12" class="mu">${esc(where)}</text>`);
  const st = streaks(data);
  const facts = [
    `${fmt(data.calendar.total)} contributions this year`,
    st.current.len > 0 ? `${fmt(st.current.len)} day streak` : `${fmt(st.longest.len)} day best streak`,
    `${fmt(data.publicRepos)} public repos`,
  ];
  let fx = x0;
  const fy = oy + n * pitch - 6;
  facts.forEach((f, i) => {
    body += fade(2.5 + i * 0.15, `<rect x="${r2(fx)}" y="${fy - 8}" width="8" height="8" fill="${theme.levels[4 - i]}"/>` +
      `<text x="${r2(fx + 14)}" y="${fy}" font-size="11" class="mu">${esc(f)}</text>`);
    fx += 14 + textWidth(f, 11) + 20;
  });
  if (data.sample) body += sampleTag(theme, W - 24, 30);
  return svgDoc({ h: H, theme, T, body, title: `${cfg.name}. ${cfg.tagline}` });
}

// ---------- 2. about: git log --graph ----------
export function about({ cfg, theme, T }) {
  const items = cfg.about || [];
  const y0 = 80;
  const step = 32;
  const H = y0 + (items.length - 1) * step + 34;
  let body = heading(24, 38, 'about', 'git log --graph --oneline', theme);
  const gx = 36;
  const top = y0 - 4;
  const bottom = y0 + (items.length - 1) * step - 4;
  const dots = [];
  for (let y = top; y <= bottom; y += 6) {
    dots.push({ x: gx - 2, y, fill: theme.levels[3], d: 0.2 + ((y - top) / Math.max(1, bottom - top)) * (items.length - 1) * 0.35 });
  }
  body += squares(dots, 4);
  items.forEach((it, i) => {
    const y = y0 + i * step;
    const d = 0.2 + i * 0.35;
    body += fade(d, i === 0
      ? `<rect x="${gx - 6}" y="${y - 10}" width="12" height="12" rx="2" fill="${theme.bg}" stroke="${theme.accent}" stroke-width="2"/>`
      : `<rect x="${gx - 5}" y="${y - 9}" width="10" height="10" rx="2" fill="${theme.accent}"/>`);
    const size = 12.5;
    const hash = shortHash(it.message);
    const x = 58;
    let line = `<tspan class="mu">${hash}</tspan> `;
    let plain = `${hash} `;
    if (i === 0) {
      line += `<tspan class="ac" font-weight="700">(HEAD -&gt; main)</tspan> `;
      plain += '(HEAD -> main) ';
    }
    const msg = clip(it.message, Math.floor((W - 24 - 90 - x) / (size * 0.602)) - plain.length);
    line += `<tspan class="tx">${esc(msg)}</tspan>`;
    plain += msg;
    body += `<text x="${x}" y="${y}" font-size="${size}">${line}</text>` +
      `<rect class="c" x="${x - 1}" y="${r2(y - size)}" width="${r2(textWidth(plain, size) + 4)}" height="${r2(size * 1.35)}" fill="${theme.bg}" ` +
      `style="${delayStyle(d + 0.05)};animation-timing-function:steps(${plain.length},end)"/>`;
    body += fade(d + 0.4, `<text x="${W - 24}" y="${y}" font-size="11" text-anchor="end" class="fa">${esc(it.when || '')}</text>`);
  });
  return svgDoc({ h: H, theme, T, body, title: 'About: ' + items.map((i) => i.message).join('. ') });
}

// ---------- 3. stack: logo tiles flipping in ----------
export function stack({ cfg, theme, T, icons }) {
  const list = cfg.stack || [];
  const perRow = 8;
  const rows = Math.ceil(list.length / perRow);
  const colW = (W - 48) / perRow;
  const tile = 78;
  const pitch = 3.5;
  const size = 16 * pitch;
  const rowH = tile + 34;
  const H = 62 + rows * rowH + 2;
  const cmd = 'ls ~/stack | wc -l';
  let body = heading(24, 38, 'stack', cmd, theme);
  body += `<text x="${r2(24 + 18 + textWidth('stack', 14) * 1.04 + 10 + textWidth(cmd, 12) + 10)}" y="38" font-size="12" font-weight="700" class="ac">${list.length}</text>`;
  list.forEach((item, k) => {
    const col = k % perRow;
    const row = Math.floor(k / perRow);
    const tx = 24 + col * colW + (colW - tile) / 2;
    const ty = 58 + row * rowH;
    const icon = icons[k];
    const color = readable(icon.color || theme.accent, theme.empty, theme.text);
    const ix = tx + (tile - size) / 2;
    const iy = ty + (tile - size) / 2;
    const full = icon.grid.filter((c) => c.o >= 1);
    const soft = icon.grid.filter((c) => c.o < 1);
    const path = (cs) => cs.map((c) => `M${r2(ix + c.x * pitch)} ${r2(iy + c.y * pitch)}h3v3h-3z`).join('');
    body += `<g class="fl" style="${delayStyle(0.15 + k * 0.12)}">` +
      `<rect x="${r2(tx)}" y="${ty}" width="${tile}" height="${tile}" rx="10" fill="${theme.empty}"/>` +
      (soft.length ? `<path fill="${mix(color, theme.empty, 0.45)}" d="${path(soft)}"/>` : '') +
      `<path fill="${color}" d="${path(full)}"/>` +
      `<text x="${r2(tx + tile / 2)}" y="${ty + tile + 18}" font-size="11" text-anchor="middle" class="mu">${esc(item.name)}</text></g>`;
  });
  return svgDoc({ h: H, theme, T, body, title: 'Stack: ' + list.map((s) => s.name).join(', ') });
}

// ---------- 4. stats (half width): towers of blocks that drop in ----------
export function stats({ data, theme, T }) {
  const w = HALF;
  const H = 268;
  const st = streaks(data);
  let body = heading(24, 38, 'stats', 'last 12 months', theme, null, w);
  if (data.sample) body += sampleTag(theme, w - 24, 34);
  // these all include private work, so a mostly private account still shows what it does
  const metrics = [
    ['contribs', data.calendar.total], ['active days', st.activeDays], ['best day', st.bestDay],
    ['best streak', st.longest.len], ['repos', data.publicRepos],
  ];
  const max = Math.max(1, ...metrics.map((m) => m[1]));
  const colW = (w - 48) / metrics.length;
  const pitch = 11;
  const sq = 9;
  const base = 222;
  const cells = [];
  metrics.forEach(([label, v], j) => {
    const x = 24 + j * colW + (colW - 3 * pitch) / 2 + 1;
    const rows = v > 0 ? Math.max(1, Math.round((12 * Math.log10(v + 1)) / Math.log10(max + 1))) : 0;
    for (let r = 0; r < rows; r++) {
      const lvl = r === rows - 1 ? 4 : r < 2 ? 2 : 3;
      for (let c = 0; c < 3; c++) cells.push({ x: x + c * pitch, y: base - (r + 1) * pitch, fill: theme.levels[lvl], d: 0.2 + j * 0.16 + r * 0.07 });
    }
    if (!rows) for (let c = 0; c < 3; c++) body += `<rect x="${r2(x + c * pitch)}" y="${base - pitch}" width="${sq}" height="${sq}" rx="1.5" fill="${theme.empty}"/>`;
    const done = 0.2 + j * 0.16 + Math.max(0, rows - 1) * 0.07 + 0.15;
    const cx = r2(x + 1.5 * pitch - 1);
    body += fade(done, `<text x="${cx}" y="${base - Math.max(rows, 1) * pitch - 8}" font-size="13" font-weight="700" text-anchor="middle" class="tx">${fmt(v)}</text>`);
    body += `<text x="${cx}" y="${base + 20}" font-size="10" text-anchor="middle" class="mu">${esc(label)}</text>`;
  });
  body += squares(cells, sq, { cls: 'dr', rx: 1.5 });
  const title = `Last 12 months: ${metrics.map(([l, v]) => `${fmt(v)} ${l}`).join(', ')}.`;
  return svgDoc({ w, h: H, theme, T, body, title });
}

// ---------- 5. languages (half width): 100 squares, 1% each ----------
export function languages({ data, theme, T }) {
  const w = HALF;
  const H = 268;
  let body = heading(24, 38, 'languages', 'by bytes', theme, null, w);
  if (data.sample) body += sampleTag(theme, w - 24, 34);
  const langs = data.languages || [];
  const total = langs.reduce((s, l) => s + l.bytes, 0);
  const wx = 24;
  const wy = 70;
  const wp = 13;
  if (!total) {
    body += `<text x="${wx}" y="130" font-size="12" class="mu">No public code yet.</text>`;
    return svgDoc({ w, h: H, theme, T, body, title: 'Languages: none yet' });
  }
  const top = langs.slice(0, 4);
  const rest = langs.slice(4).reduce((s, l) => s + l.bytes, 0);
  const parts = top.map((l, i) => ({ name: l.name, share: l.bytes / total, fill: theme.levels[4 - i] }));
  if (rest) parts.push({ name: 'other', share: rest / total, fill: theme.faint });
  const raw = parts.map((p) => p.share * 100);
  const counts = raw.map(Math.floor);
  let left = 100 - counts.reduce((s, c) => s + c, 0);
  raw.map((v, i) => [v - Math.floor(v), i]).sort((a, b) => b[0] - a[0]).forEach(([, i]) => { if (left-- > 0) counts[i]++; });
  const cells = [];
  let idx = 0;
  counts.forEach((cnt, i) => {
    for (let k = 0; k < cnt; k++, idx++) cells.push({ x: wx + (idx % 10) * wp, y: wy + Math.floor(idx / 10) * wp, fill: parts[i].fill, d: 0.3 + idx * 0.017 });
  });
  body += squares(cells, 11, { rx: 1.5 });
  const lx = wx + 10 * wp + 22;
  parts.forEach((p, i) => {
    const ly = wy + 12 + i * 24;
    body += fade(0.5 + i * 0.25, `<rect x="${lx}" y="${ly - 9}" width="10" height="10" rx="1.5" fill="${p.fill}"/>` +
      `<text x="${lx + 18}" y="${ly}" font-size="12" class="tx">${esc(clip(p.name, 12))}</text>` +
      `<text x="${w - 24}" y="${ly}" font-size="11" text-anchor="end" class="mu">${(p.share * 100).toFixed(1)}%</text>`);
  });
  body += `<text x="${wx}" y="242" font-size="10.5" class="fa">${langs.length} languages in ${fmt(data.publicRepos)} public repos</text>`;
  const title = 'Languages: ' + parts.map((p) => `${p.name} ${(p.share * 100).toFixed(1)}%`).join(', ');
  return svgDoc({ w, h: H, theme, T, body, title });
}

// ---------- 6. streak: the year, then the longest streak lights up day by day ----------
export function streak({ data, theme, T }) {
  const weeks = data.calendar.weeks.slice(-53);
  const st = streaks(data);
  const x0 = 56;
  const y0 = 82;
  const p = 14;
  const s = 11;
  const gridR = x0 + 53 * p - (p - s);
  const H = y0 + 7 * p + 104;
  let body = heading(24, 38, 'streak', 'contributions in the last year', theme);
  if (data.sample) body += sampleTag(theme, W - 24, 34);
  let lastLabel = -9;
  let lastMonth = -1;
  weeks.forEach((wk, w) => {
    const m = Number(wk[0].date.slice(5, 7)) - 1;
    if (m !== lastMonth && w - lastLabel >= 3 && w < weeks.length - 1) {
      body += `<text x="${x0 + w * p}" y="${y0 - 9}" font-size="10" class="mu">${MONTHS[m]}</text>`;
      lastLabel = w;
    }
    lastMonth = m;
  });
  [['Mon', 1], ['Wed', 3], ['Fri', 5]].forEach(([d, r]) => {
    body += `<text x="24" y="${y0 + r * p + 9}" font-size="10" class="mu">${d}</text>`;
  });
  const pos = new Map();
  const empty = [];
  const lit = [];
  weeks.forEach((wk, w) => {
    for (const dd of wk) {
      const x = x0 + w * p;
      const y = y0 + new Date(dd.date + 'T00:00:00Z').getUTCDay() * p;
      pos.set(dd.date, [x, y]);
      empty.push({ x, y, fill: theme.empty, d: 0 });
      if (dd.level > 0) lit.push({ x, y, fill: theme.levels[dd.level], d: 0.2 + w * 0.032 });
    }
  });
  body += squares(empty, s, { cls: 'st', rx: 2 });
  body += squares(lit, s, { rx: 2, quantum: 0.032 });
  // the longest streak, one day at a time
  const run = st.longest.days.filter((dd) => pos.has(dd.date));
  const step = run.length ? Math.min(0.12, 3 / run.length) : 0;
  run.forEach((dd, i) => {
    const [x, y] = pos.get(dd.date);
    body += fade(2.2 + i * step, `<rect x="${x - 1.5}" y="${y - 1.5}" width="${s + 3}" height="${s + 3}" rx="3" fill="${theme.levels[4]}" stroke="${theme.text}" stroke-width="1.2"/>`);
  });
  // legend
  const ly = y0 + 7 * p + 12;
  const lx = gridR - textWidth('more', 10) - 6 - 5 * 13;
  body += `<text x="${lx - 8}" y="${ly + 9}" font-size="10" text-anchor="end" class="mu">less</text>`;
  for (let i = 0; i < 5; i++) body += `<rect x="${lx + i * 13}" y="${ly}" width="10" height="10" rx="2" fill="${theme.levels[i]}"/>`;
  body += `<text x="${lx + 5 * 13 + 4}" y="${ly + 9}" font-size="10" class="mu">more</text>`;
  // the numbers, with dates
  const sy = y0 + 7 * p + 50;
  const col = (x, d, big, size, cls, label, note) => fade(d,
    `<text x="${x}" y="${sy}" font-size="${size}" font-weight="700" class="${cls}">${esc(big)}</text>` +
    `<text x="${x}" y="${sy + 17}" font-size="10.5" class="mu">${esc(label)}</text>` +
    `<text x="${x}" y="${sy + 32}" font-size="10" class="fa">${esc(note)}</text>`);
  body += col(x0, 2.0, fmt(data.calendar.total), 22, 'ac', 'total contributions', st.first ? range(st.first, st.last) : '');
  body += col(330, 2.2, `${fmt(st.current.len)} days`, 18, 'tx', 'current streak', st.current.len ? range(st.current.start, st.current.end) : 'no active streak');
  body += col(600, 2.4, `${fmt(st.longest.len)} days`, 18, 'tx', 'longest streak', st.longest.len ? range(st.longest.start, st.longest.end) : 'none yet');
  const title = `${fmt(data.calendar.total)} contributions in the last year. Current streak ${st.current.len} days, longest ${st.longest.len} days.`;
  return svgDoc({ h: H, theme, T, body, title });
}

// ---------- 7. projects: a small heading card, then one card per repo ----------
export function projectsHeading({ data, theme, T, count }) {
  const right = data.sample ? null : `${count} of ${fmt(data.publicRepos)} public repos`;
  let body = heading(24, 33, 'projects', 'gh repo list --pinned', theme, right);
  if (data.sample) body += sampleTag(theme, W - 24, 29);
  return svgDoc({ h: 52, theme, T, body, title: 'Projects' });
}

export function projectTile({ repo, theme, T, index }) {
  const w = HALF;
  const H = 164; // 8px of it is the gap below the tile
  const rand = rng(repo.name);
  const d0 = 0.2 + index * 0.25;
  let body = `<rect x="20" y="25" width="10" height="10" fill="${theme.accent}"/>`;
  const size = Math.min(15, (w - 38 - 58 - 70) / (repo.name.length * 0.602));
  body += typed({ x: 38, y: 35, size: r2(size), text: repo.name, cls: 'ac', theme, delay: d0, weight: 700 });
  const pillX = 38 + textWidth(repo.name, size) + 10;
  body += fade(d0 + 0.6, `<rect x="${r2(pillX)}" y="22" width="48" height="18" rx="9" fill="none" stroke="${theme.border}"/>` +
    `<text x="${r2(pillX + 24)}" y="35" font-size="10.5" text-anchor="middle" class="mu">Public</text>`);
  const cluster = [];
  for (let r = 0; r < 2; r++) for (let c = 0; c < 4; c++) {
    if (rand() < 0.8) cluster.push({ x: w - 24 - 36 + c * 9, y: 20 + r * 9, fill: theme.levels[1 + Math.floor(rand() * 4)], d: d0 + 0.1 + (r * 4 + c) * 0.05 });
  }
  body += squares(cluster, 7, { rx: 1 });
  wrap(repo.description || 'No description yet.', 52).slice(0, 3).forEach((l, i) => {
    body += fade(d0 + 0.7 + i * 0.12, `<text x="20" y="${66 + i * 18}" font-size="12" class="mu">${esc(l)}</text>`);
  });
  // language dot, tags and stars
  const by = H - 29;
  const lang = repo.language || 'code';
  let foot = `<circle cx="25" cy="${by - 4}" r="5" fill="${repo.languageColor || theme.accent}"/>` +
    `<text x="36" y="${by}" font-size="11.5" class="tx">${esc(lang)}</text>`;
  let tx = 36 + textWidth(lang, 11.5) + 12;
  for (const tag of (repo.tags || []).slice(0, 3)) {
    const tw = textWidth(tag, 10) + 14;
    if (tx + tw > w - 64) break;
    foot += `<rect x="${r2(tx)}" y="${by - 12}" width="${r2(tw)}" height="16" rx="8" fill="${theme.empty}"/>` +
      `<text x="${r2(tx + tw / 2)}" y="${by - 0.5}" font-size="10" text-anchor="middle" class="mu">${esc(tag)}</text>`;
    tx += tw + 6;
  }
  foot += `<text x="${w - 20}" y="${by}" font-size="11.5" text-anchor="end" class="mu">★ ${fmt(repo.stars)}</text>`;
  body += fade(d0 + 1.1, foot);
  return svgDoc({ w, h: H, theme, T, body, gap: 8, title: `${repo.name}: ${repo.description || ''}` });
}

// ---------- 8. links ----------
export function linkButton({ link, icon, theme, T, index, w }) {
  const H = 56;
  const pitch = 2.25;
  const d0 = 0.2 + index * 0.3;
  const color = readable(icon.color || theme.accent, theme.bg, theme.text);
  let body = squares(icon.grid.map((c) => ({
    x: 18 + c.x * pitch, y: 10 + c.y * pitch, fill: c.o < 1 ? mix(color, theme.bg, 0.45) : color, d: d0 + c.y * 0.02,
  })), 2, { quantum: 0.02 });
  body += typed({ x: 68, y: 26, size: 13, text: link.label, cls: 'tx', theme, delay: d0 + 0.2, weight: 700 });
  body += fade(d0 + 0.5, `<text x="68" y="43" font-size="11" class="mu">${esc(clip(link.handle, Math.floor((w - 80) / 6.6)))}</text>`);
  return svgDoc({ w, h: H, theme, T, body, title: `${link.label}: ${link.handle}` });
}

// ---------- 9. footer: git push ----------
export function footer({ theme, T, updated }) {
  const H = 138;
  const rand = rng('footer');
  let body = `<text x="24" y="38" font-size="13" font-weight="700" class="ac">$</text>`;
  body += typed({ x: 40, y: 38, size: 13, text: 'git push origin main', cls: 'tx', theme, delay: 0.2, weight: 700 });
  const cells = [];
  for (let i = 0; i < 60; i++) cells.push({ x: 24 + i * 12, y: 54, fill: theme.levels[rand() < 0.25 ? 3 : 4], d: 1.0 + i * 0.022 });
  body += squares(cells, 10, { rx: 2 });
  body += fade(2.35, `<text x="${W - 24}" y="63" font-size="12" font-weight="700" text-anchor="end" class="ac">100%</text>`);
  body += typed({ x: 24, y: 92, size: 12.5, text: 'Everything up-to-date', cls: 'mu', theme, delay: 2.45 });
  body += `<text x="24" y="122" font-size="10.5" class="fa">updated ${esc(updated)} · rebuilt every day by GitHub Actions</text>`;
  return svgDoc({ h: H, theme, T, body, title: `git push origin main. Everything up to date. Updated ${updated}.` });
}
