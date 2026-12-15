// One function per card. Each returns a complete SVG string for one theme.
import {
  W, esc, r2, fmt, textWidth, shortHash, rng, typed, squares, gridBg, svgDoc, heading, wrap, pixelText, contrast, delayStyle,
} from './lib.mjs';

const fade = (d, inner) => `<g class="a" style="${delayStyle(d)}">${inner}</g>`;
const clip = (s, n) => (String(s).length > n ? String(s).slice(0, n - 1) + '…' : String(s));

function mix(hex, bg, t) {
  const a = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  const b = [1, 3, 5].map((i) => parseInt(bg.slice(i, i + 2), 16));
  return '#' + a.map((v, i) => Math.round(v * t + b[i] * (1 - t)).toString(16).padStart(2, '0')).join('');
}
const readable = (color, theme) => (color && contrast(color, theme.bg) >= 1.7 ? color : theme.text);

// ---------- hero: portrait, pixel name, tagline ----------
export function hero({ cfg, data, theme, T, portrait }) {
  const H = 312;
  const n = 46;
  const pitch = 6;
  const sq = 5;
  const ox = 18;
  const oy = 18;
  const rand = rng('hero');
  let body = gridBg('pg', ox, oy, n * pitch, n * pitch, pitch, sq, theme.empty);

  const level = (c) => {
    if (c.kind === 'bg') return 1;
    if (theme.mode === 'light' && portrait.invertLight) return Math.min(4, Math.max(1, 5 - c.b));
    return c.b;
  };
  body += squares(portrait.cells.map((c) => ({
    x: ox + c.x * pitch, y: oy + c.y * pitch, fill: theme.levels[level(c)],
    d: 0.1 + ((c.x + c.y) / (2 * n)) * 1.8 + rand() * 0.25,
  })), sq);
  portrait.glint.forEach((frame, f) => {
    const fill = theme.levels[theme.mode === 'light' && portrait.invertLight ? 1 : 4];
    body += squares(frame.map((c) => ({ x: ox + c.x * pitch, y: oy + c.y * pitch, fill, d: 2.6 + f * 0.05 })), sq, { cls: 'g', quantum: 0.01 });
  });

  // name in the block font, each font pixel a 2x2 block of small squares
  const x0 = 322;
  const maxW = W - 24 - x0;
  const { px, width } = pixelText(cfg.name);
  const np = Math.min(6, Math.floor(maxW / (width * 2 + 1)));
  const ns = np - 1;
  const y0 = 52;
  body += gridBg('ng', x0 - np, y0 - np, maxW + np, 16 * np, np, ns, theme.empty, 0.8);
  const lit = new Set();
  const nameCells = [];
  for (const p of px) {
    const lvl = rand() < 0.22 ? 3 : 4;
    const d = 0.2 + (p.col / width) * 1.4 + rand() * 0.15;
    for (const [dx, dy] of [[0, 0], [1, 0], [0, 1], [1, 1]]) {
      const cx = p.x * 2 + dx;
      const cy = p.y * 2 + dy;
      lit.add(`${cx},${cy}`);
      nameCells.push({ x: x0 + cx * np, y: y0 + cy * np, fill: theme.levels[rand() < 0.12 ? 3 : lvl], d });
    }
  }
  // a one square drop shadow gives the letters some depth
  const shadow = [];
  for (const c of nameCells) {
    const cx = Math.round((c.x - x0) / np) + 1;
    const cy = Math.round((c.y - y0) / np) + 1;
    const k = `${cx},${cy}`;
    if (!lit.has(k)) { lit.add(k); shadow.push({ x: x0 + cx * np, y: y0 + cy * np, fill: theme.levels[1], d: c.d + 0.08 }); }
  }
  body += squares([...shadow, ...nameCells], ns);

  // tagline and a line of live numbers
  let ty = y0 + 14 * np + 36;
  const size = 13;
  const lines = wrap(cfg.tagline, Math.floor(maxW / (size * 0.602)));
  lines.forEach((line, i) => {
    body += typed({ x: x0, y: ty, size, text: line, cls: 'tx', theme, delay: 1.7 + i * 0.55, weight: 600 });
    ty += 20;
  });
  const where = cfg.location || `github.com/${data.login || cfg.login}`;
  body += fade(2.3, `<rect x="${x0}" y="${ty - 4}" width="8" height="8" fill="${theme.accent}"/>` +
    `<text x="${x0 + 16}" y="${ty + 4}" font-size="12" class="mu">${esc(where)}</text>`);

  const facts = [
    `${fmt(data.calendar.total)} contributions this year`,
    data.streak.current > 0 ? `${fmt(data.streak.current)} day streak` : `${fmt(data.streak.longest)} day best streak`,
    `${fmt(data.publicRepos)} public repos`,
  ];
  let fx = x0;
  const fy = oy + n * pitch - 6;
  facts.forEach((f, i) => {
    body += fade(2.5 + i * 0.15, `<rect x="${r2(fx)}" y="${fy - 8}" width="8" height="8" fill="${theme.levels[4 - i]}"/>` +
      `<text x="${r2(fx + 14)}" y="${fy}" font-size="11.5" class="mu">${esc(f)}</text>`);
    fx += 14 + textWidth(f, 11.5) + 22;
  });

  return svgDoc({ h: H, theme, T, body, title: `${cfg.name}. ${cfg.tagline}` });
}

// ---------- about: git log --graph ----------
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
    dots.push({ x: gx - 2, y, fill: theme.levels[2], d: 0.2 + ((y - top) / Math.max(1, bottom - top)) * (items.length - 1) * 0.35 });
  }
  body += squares(dots, 4);
  items.forEach((it, i) => {
    const y = y0 + i * step;
    const d = 0.2 + i * 0.35;
    const node = i === 0
      ? `<rect x="${gx - 6}" y="${y - 10}" width="12" height="12" fill="${theme.bg}" stroke="${theme.accent}" stroke-width="2"/>`
      : `<rect x="${gx - 5}" y="${y - 9}" width="10" height="10" fill="${theme.accent}"/>`;
    body += fade(d, node);
    const size = 12.5;
    const hash = shortHash(it.message);
    let x = 58;
    let line = `<tspan class="mu">${hash}</tspan> `;
    let plain = `${hash} `;
    if (i === 0) {
      line += `<tspan class="ac" font-weight="700">(HEAD -&gt; main)</tspan> `;
      plain += '(HEAD -> main) ';
    }
    const room = Math.floor((W - 24 - 90 - x) / (size * 0.602)) - plain.length;
    const msg = clip(it.message, room);
    line += `<tspan class="tx">${esc(msg)}</tspan>`;
    plain += msg;
    const w = textWidth(plain, size) + 4;
    body += `<text x="${x}" y="${y}" font-size="${size}">${line}</text>` +
      `<rect class="c" x="${x - 1}" y="${r2(y - size)}" width="${r2(w)}" height="${r2(size * 1.35)}" fill="${theme.bg}" ` +
      `style="${delayStyle(d + 0.05)};animation-timing-function:steps(${plain.length},end)"/>`;
    body += fade(d + 0.4, `<text x="${W - 24}" y="${y}" font-size="11" text-anchor="end" class="fa">${esc(it.when || '')}</text>`);
  });
  return svgDoc({ h: H, theme, T, body, title: 'About: ' + items.map((i) => i.message).join('. ') });
}

// ---------- stack: icons built from squares ----------
export function stack({ cfg, theme, T, icons }) {
  const list = cfg.stack || [];
  const perRow = 8;
  const rows = Math.ceil(list.length / perRow);
  const colW = (W - 48) / perRow;
  const pitch = 3.5;
  const sq = 3;
  const size = 16 * pitch;
  const H = 64 + rows * 92 + 6;
  const cmd = 'ls ~/stack | wc -l';
  let body = heading(24, 38, 'stack', cmd, theme);
  body += `<text x="${r2(24 + 18 + textWidth('stack', 14) * 1.04 + 10 + textWidth(cmd, 12) + 10)}" y="38" font-size="12" font-weight="700" class="ac">${list.length}</text>`;
  const cells = [];
  list.forEach((item, k) => {
    const col = k % perRow;
    const row = Math.floor(k / perRow);
    const x = 24 + col * colW + (colW - size) / 2;
    const y = 62 + row * 92;
    const icon = icons[k];
    const color = readable(icon.color || theme.accent, theme);
    const base = 0.15 + k * 0.11;
    for (const c of icon.grid) {
      cells.push({ x: x + c.x * pitch, y: y + c.y * pitch, fill: c.o < 1 ? mix(color, theme.bg, 0.45) : color, d: base + (c.y / 16) * 0.3 });
    }
    body += fade(base + 0.3, `<text x="${r2(x + size / 2)}" y="${r2(y + size + 18)}" font-size="11" text-anchor="middle" class="mu">${esc(item.name)}</text>`);
  });
  body = body + squares(cells, sq, { quantum: 0.03 });
  return svgDoc({ h: H, theme, T, body, title: 'Stack: ' + list.map((s) => s.name).join(', ') });
}

// ---------- stats: bars of squares and a language waffle ----------
export function stats({ data, theme, T }) {
  const H = 266;
  let body = heading(24, 38, 'stats', 'last 12 months', theme);
  body += `<rect x="520" y="28" width="10" height="10" fill="${theme.accent}"/>` +
    `<text x="538" y="38" font-size="14" font-weight="700" class="tx">languages</text>` +
    `<text x="${r2(538 + textWidth('languages', 14) * 1.04 + 10)}" y="38" font-size="12" class="mu">by bytes</text>`;

  // measures that include private work, so a mostly private account still shows its activity
  const days = data.calendar.weeks.flat();
  const metrics = [
    ['contribs', data.calendar.total],
    ['active days', days.filter((d) => d.count > 0).length],
    ['best day', Math.max(0, ...days.map((d) => d.count))],
    ['best streak', data.streak.longest],
    ['repos', data.publicRepos],
    ['languages', (data.languages || []).length],
  ];
  const max = Math.max(1, ...metrics.map((m) => m[1]));
  const colW = (488 - 24) / metrics.length;
  const pitch = 11;
  const sq = 9;
  const maxRows = 12;
  const base = 222;
  const cells = [];
  metrics.forEach(([label, v], j) => {
    const x = 24 + j * colW + (colW - 3 * pitch) / 2;
    const rows = v > 0 ? Math.max(1, Math.round((maxRows * Math.log10(v + 1)) / Math.log10(max + 1))) : 0;
    for (let r = 0; r < rows; r++) {
      const lvl = r === rows - 1 ? 4 : r < 2 ? 2 : 3;
      for (let c = 0; c < 3; c++) cells.push({ x: x + c * pitch, y: base - (r + 1) * pitch, fill: theme.levels[lvl], d: 0.2 + j * 0.15 + r * 0.06 });
    }
    if (!rows) for (let c = 0; c < 3; c++) body += `<rect x="${r2(x + c * pitch)}" y="${base - pitch}" width="${sq}" height="${sq}" fill="${theme.empty}"/>`;
    const done = 0.2 + j * 0.15 + Math.max(0, rows - 1) * 0.06 + 0.1;
    body += fade(done, `<text x="${r2(x + 1.5 * pitch - 1)}" y="${base - Math.max(rows, 1) * pitch - 8}" font-size="13" font-weight="700" text-anchor="middle" class="tx">${fmt(v)}</text>`);
    body += `<text x="${r2(x + 1.5 * pitch - 1)}" y="${base + 20}" font-size="11" text-anchor="middle" class="mu">${esc(label)}</text>`;
  });

  // waffle: 100 squares split by language share
  const langs = data.languages || [];
  const total = langs.reduce((s, l) => s + l.bytes, 0);
  const wx = 520;
  const wy = 82;
  const wp = 12;
  if (!total) {
    body += `<text x="${wx}" y="140" font-size="12" class="mu">No public code yet.</text>`;
  } else {
    const top = langs.slice(0, 4);
    const rest = langs.slice(4).reduce((s, l) => s + l.bytes, 0);
    const parts = top.map((l, i) => ({ name: l.name, share: l.bytes / total, fill: theme.levels[4 - i] }));
    if (rest) parts.push({ name: 'other', share: rest / total, fill: theme.border });
    const raw = parts.map((p) => p.share * 100);
    const counts = raw.map(Math.floor);
    let left = 100 - counts.reduce((s, c) => s + c, 0);
    raw.map((v, i) => [v - Math.floor(v), i]).sort((a, b) => b[0] - a[0]).forEach(([, i]) => { if (left-- > 0) counts[i]++; });
    const waffle = [];
    let idx = 0;
    counts.forEach((cnt, i) => {
      for (let k = 0; k < cnt; k++, idx++) {
        waffle.push({ x: wx + (idx % 10) * wp, y: wy + Math.floor(idx / 10) * wp, fill: parts[i].fill, d: 0.3 + idx * 0.016 });
      }
    });
    cells.push(...waffle);
    parts.forEach((p, i) => {
      const ly = wy + 12 + i * 22;
      body += fade(0.5 + i * 0.2, `<rect x="660" y="${ly - 9}" width="10" height="10" fill="${p.fill}"/>` +
        `<text x="678" y="${ly}" font-size="12" class="tx">${esc(clip(p.name, 14))}</text>` +
        `<text x="${W - 24}" y="${ly}" font-size="11" text-anchor="end" class="mu">${(p.share * 100).toFixed(1)}%</text>`);
    });
    body += `<text x="${wx}" y="${base + 20}" font-size="11" class="fa">${langs.length} languages in ${fmt(data.publicRepos)} public repos</text>`;
  }
  body += squares(cells, sq);
  const title = `Stats for the last 12 months: ${metrics.map(([l, v]) => `${fmt(v)} ${l}`).join(', ')}.`;
  return svgDoc({ h: H, theme, T, body, title });
}

// ---------- streak: the contribution calendar ----------
export function streak({ data, theme, T }) {
  const H = 222;
  const weeks = data.calendar.weeks.slice(-53);
  const x0 = 56;
  const y0 = 82;
  const p = 12;
  const s = 10;
  let body = heading(24, 38, 'streak', 'contributions in the last year', theme);
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  let lastLabel = -9;
  let lastMonth = -1;
  weeks.forEach((wk, w) => {
    const m = Number(wk[0].date.slice(5, 7)) - 1;
    if (m !== lastMonth && w - lastLabel >= 3 && w < weeks.length - 1) {
      body += `<text x="${x0 + w * p}" y="${y0 - 9}" font-size="10" class="mu">${months[m]}</text>`;
      lastLabel = w;
    }
    lastMonth = m;
  });
  [['Mon', 1], ['Wed', 3], ['Fri', 5]].forEach(([d, r]) => {
    body += `<text x="24" y="${y0 + r * p + 9}" font-size="10" class="mu">${d}</text>`;
  });
  const lit = [];
  weeks.forEach((wk, w) => {
    for (const day of wk) {
      const r = new Date(day.date + 'T00:00:00Z').getUTCDay();
      const x = x0 + w * p;
      const y = y0 + r * p;
      body += `<rect x="${x}" y="${y}" width="${s}" height="${s}" rx="2" fill="${theme.empty}"/>`;
      if (day.level > 0) lit.push({ x, y, fill: theme.levels[day.level], d: 0.2 + w * 0.034 });
    }
  });
  body += squares(lit, s, { rx: 2, quantum: 0.034 });

  // a scanner that sweeps across the weeks while they build, and again while they clear
  const dist = (weeks.length - 1) * p;
  const pct = ((weeks.length - 1) * 0.034 / T) * 100;
  const k = (v) => `${r2(v)}%`;
  const at = (x, o) => `{opacity:${o};transform:translateX(${x}px)}`;
  const css = `<style>@keyframes scan{0%${at(0, 1)}${k(pct)}${at(dist, 1)}${k(pct + 0.5)}${at(dist, 0)}` +
    `75.9%${at(0, 0)}76%${at(0, 1)}${k(76 + pct)}${at(dist, 1)}${k(76.5 + pct)}${at(dist, 0)}100%${at(dist, 0)}}` +
    `.sc{animation-timing-function:steps(${weeks.length - 1},end)}</style>`;
  body += css + `<rect class="sc" x="${x0 - 2}" y="${y0 - 2}" width="${s + 4}" height="${6 * p + s + 4}" rx="3" fill="none" stroke="${theme.accent}" stroke-width="1.5" style="${delayStyle(0.2)}"/>`;

  // legend and the numbers
  const ly = y0 + 7 * p + 18;
  const lx = x0 + 53 * p - 2 - textWidth('more', 10) - 4 - 5 * 12;
  body += `<text x="${lx - 8}" y="${ly + 9}" font-size="10" text-anchor="end" class="mu">less</text>`;
  for (let i = 0; i < 5; i++) body += `<rect x="${lx + i * 12}" y="${ly}" width="10" height="10" rx="2" fill="${theme.levels[i]}"/>`;
  body += `<text x="${lx + 5 * 12 + 4}" y="${ly + 9}" font-size="10" class="mu">more</text>`;
  const sx = 716;
  body += fade(1.9, `<text x="${sx}" y="${y0 + 14}" font-size="22" font-weight="700" class="ac">${fmt(data.calendar.total)}</text>` +
    `<text x="${sx}" y="${y0 + 30}" font-size="10.5" class="mu">contributions</text>`);
  body += fade(2.1, `<text x="${sx}" y="${y0 + 60}" font-size="15" font-weight="700" class="tx">${fmt(data.streak.current)} days</text>` +
    `<text x="${sx}" y="${y0 + 75}" font-size="10.5" class="mu">current streak</text>`);
  body += fade(2.3, `<text x="${sx}" y="${y0 + 103}" font-size="15" font-weight="700" class="tx">${fmt(data.streak.longest)} days</text>` +
    `<text x="${sx}" y="${y0 + 118}" font-size="10.5" class="mu">longest streak</text>`);
  const title = `${fmt(data.calendar.total)} contributions in the last year. Current streak ${data.streak.current} days, longest ${data.streak.longest} days.`;
  return svgDoc({ h: H, theme, T, body, title });
}

// ---------- projects ----------
export function projectsHeading({ data, theme, T, count }) {
  const body = heading(24, 28, 'projects', 'gh repo list --pinned', theme, `${count} of ${fmt(data.publicRepos)} public repos`);
  return svgDoc({ h: 42, theme, T, body, frame: false, title: 'Projects' });
}

export function projectTile({ repo, theme, T, index }) {
  const w = 412;
  const H = 164; // 8px of it is the gap below the tile
  const rand = rng(repo.name);
  const d0 = 0.2 + index * 0.25;
  let body = `<rect x="20" y="25" width="10" height="10" fill="${theme.accent}"/>`;
  const size = Math.min(15, (w - 38 - 58 - 70) / (repo.name.length * 0.602)); // leaves room for the pill and the squares
  body += typed({ x: 38, y: 35, size: r2(size), text: repo.name, cls: 'ac', theme, delay: d0, weight: 700 });
  const pillX = 38 + textWidth(repo.name, size) + 10;
  body += fade(d0 + 0.6, `<rect x="${r2(pillX)}" y="22" width="48" height="18" rx="9" fill="none" stroke="${theme.border}"/>` +
    `<text x="${r2(pillX + 24)}" y="35" font-size="10.5" text-anchor="middle" class="mu">Public</text>`);
  const cluster = [];
  for (let r = 0; r < 2; r++) for (let c = 0; c < 4; c++) {
    if (rand() < 0.8) cluster.push({ x: w - 24 - 36 + c * 9, y: 20 + r * 9, fill: theme.levels[1 + Math.floor(rand() * 4)], d: d0 + 0.1 + (r * 4 + c) * 0.05 });
  }
  body += squares(cluster, 7);
  const lines = wrap(repo.description || 'No description yet.', 52).slice(0, 3);
  lines.forEach((l, i) => {
    body += fade(d0 + 0.7 + i * 0.12, `<text x="20" y="${68 + i * 18}" font-size="12" class="mu">${esc(l)}</text>`);
  });
  const lang = repo.language || 'code';
  const lc = repo.languageColor || theme.accent;
  body += fade(d0 + 1.1, `<rect x="20" y="${H - 38}" width="10" height="10" fill="${lc}"/>` +
    `<text x="36" y="${H - 29}" font-size="11.5" class="tx">${esc(lang)}</text>` +
    `<text x="${w - 20}" y="${H - 29}" font-size="11.5" text-anchor="end" class="mu">★ ${fmt(repo.stars)}</text>`);
  return svgDoc({ w, h: H, theme, T, body, gap: 8, title: `${repo.name}: ${repo.description || ''}` });
}

// ---------- links ----------
export function linkButton({ link, icon, theme, T, index }) {
  const w = 272;
  const H = 56;
  const pitch = 2.25;
  const d0 = 0.2 + index * 0.3;
  const color = readable(icon.color || theme.accent, theme);
  let body = squares(icon.grid.map((c) => ({
    x: 18 + c.x * pitch, y: 10 + c.y * pitch, fill: c.o < 1 ? mix(color, theme.bg, 0.45) : color, d: d0 + c.y * 0.02,
  })), 2, { quantum: 0.02 });
  body += typed({ x: 68, y: 26, size: 13, text: link.label, cls: 'tx', theme, delay: d0 + 0.2, weight: 700 });
  body += fade(d0 + 0.5, `<text x="68" y="43" font-size="11" class="mu">${esc(clip(link.handle, 29))}</text>`);
  return svgDoc({ w, h: H, theme, T, body, title: `${link.label}: ${link.handle}` });
}

// ---------- footer: git push ----------
export function footer({ data, theme, T, updated }) {
  const H = 132;
  const n = data.calendar.total || 0;
  const rand = rng('footer');
  let body = `<text x="24" y="40" font-size="13" font-weight="700" class="ac">$</text>`;
  body += typed({ x: 40, y: 40, size: 13, text: 'git push origin main', cls: 'tx', theme, delay: 0.2, weight: 600 });
  body += typed({ x: 24, y: 64, size: 12, text: `Writing objects: 100% (${fmt(n)}/${fmt(n)}), done.`, cls: 'mu', theme, delay: 1.0 });
  const cells = [];
  for (let i = 0; i < 60; i++) cells.push({ x: 24 + i * 12, y: 78, fill: theme.levels[rand() < 0.25 ? 3 : 4], d: 1.0 + i * 0.022 });
  body += squares(cells, 10);
  body += fade(2.3, `<text x="${W - 24}" y="87" font-size="12" font-weight="700" text-anchor="end" class="ac">100%</text>`);
  body += `<text x="24" y="114" font-size="10.5" class="fa">updated ${esc(updated)} · rebuilt every day by GitHub Actions</text>`;
  return svgDoc({ h: H, theme, T, body, title: `git push origin main. Updated ${updated}.` });
}
