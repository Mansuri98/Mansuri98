// Builds every card in assets/ (dark and light), assets/avatar.png and README.md
// from profile.config.json and live GitHub numbers. Run: npm run build
import { readFileSync, writeFileSync, mkdirSync, readdirSync, rmSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { Resvg } from '@resvg/resvg-js';
import { makeTheme, esc, fmt } from './lib.mjs';
import { loadGitHub } from './github.mjs';
import { portraitCells, stackIcon } from './art.mjs';
import * as cards from './cards.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const cfg = JSON.parse(readFileSync(join(root, 'profile.config.json'), 'utf8'));
const assets = join(root, 'assets');
mkdirSync(assets, { recursive: true });

const data = await loadGitHub(cfg.login, join(root, 'data', 'github.json'));
const T = cfg.cycleSeconds || 12;
const updated = (data.fetchedAt || new Date().toISOString()).slice(0, 10);
const portrait = await portraitCells(cfg, data, 46, root);
const stackIcons = (cfg.stack || []).map(stackIcon);
const linkIcons = (cfg.links || []).map(stackIcon);

// pinned repos on GitHub win; otherwise the list in the config, topped up with starred repos
function pickProjects() {
  const notes = Object.fromEntries((cfg.projects || []).map((p) => [p.name, p]));
  // a description in the config only fills in for a repo that has none on GitHub
  const withNotes = (r) => ({ ...r, description: r.description || notes[r.name]?.description || '' });
  if (cfg.projectsFrom !== 'config' && data.pinned?.length) return data.pinned.slice(0, 4).map(withNotes);
  const picked = [];
  for (const p of cfg.projects || []) {
    const live = data.repos.find((r) => r.name.toLowerCase() === p.name.toLowerCase());
    picked.push(live ? withNotes(live) : {
      name: p.name, description: p.description || '', url: `https://github.com/${cfg.login}/${p.name}`,
      stars: 0, language: p.language || '', languageColor: '',
    });
  }
  for (const r of [...data.repos].sort((a, b) => b.stars - a.stars)) {
    if (picked.length >= 4) break;
    if (!picked.some((p) => p.name === r.name)) picked.push(withNotes(r));
  }
  return picked.slice(0, 4);
}
const projects = pickProjects();

const files = [];
const put = (name, svg) => { writeFileSync(join(assets, name), svg); files.push(name); };
for (const mode of ['dark', 'light']) {
  const theme = makeTheme(mode, cfg.palette);
  const ctx = { cfg, data, theme, T, updated };
  put(`hero-${mode}.svg`, cards.hero({ ...ctx, portrait }));
  put(`about-${mode}.svg`, cards.about(ctx));
  put(`stack-${mode}.svg`, cards.stack({ ...ctx, icons: stackIcons }));
  put(`stats-${mode}.svg`, cards.stats(ctx));
  put(`streak-${mode}.svg`, cards.streak(ctx));
  put(`projects-${mode}.svg`, cards.projectsHeading({ ...ctx, count: projects.length }));
  projects.forEach((repo, i) => put(`project-${i + 1}-${mode}.svg`, cards.projectTile({ ...ctx, repo, index: i })));
  (cfg.links || []).forEach((link, i) => put(`link-${i + 1}-${mode}.svg`, cards.linkButton({ ...ctx, link, icon: linkIcons[i], index: i })));
  put(`footer-${mode}.svg`, cards.footer(ctx));
}

// drop cards from earlier builds that this build did not make (fewer projects or links)
for (const f of readdirSync(assets)) {
  if (f.endsWith('.svg') && !files.includes(f)) rmSync(join(assets, f));
}

// a still of the portrait, centred, to use as the GitHub profile picture
{
  const theme = makeTheme('dark', cfg.palette);
  const obj = portrait.cells.filter((c) => c.kind === 'obj');
  const minX = Math.min(...obj.map((c) => c.x));
  const maxX = Math.max(...obj.map((c) => c.x));
  const minY = Math.min(...obj.map((c) => c.y));
  const maxY = Math.max(...obj.map((c) => c.y));
  const n = 56;
  const dx = Math.round((n - 1 - maxX - minX) / 2);
  const dy = Math.round((n - 1 - maxY - minY) / 2);
  const p = 10;
  let body = `<rect width="${n * p}" height="${n * p}" fill="${theme.bg}"/>`;
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) body += `<rect x="${x * p}" y="${y * p}" width="9" height="9" fill="${theme.empty}"/>`;
  for (const c of portrait.cells) {
    const lvl = c.kind === 'bg' ? 1 : c.b;
    body += `<rect x="${(c.x + dx) * p}" y="${(c.y + dy) * p}" width="9" height="9" fill="${theme.levels[lvl]}"/>`;
  }
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${n * p}" height="${n * p}">${body}</svg>`;
  writeFileSync(join(assets, 'avatar.png'), new Resvg(svg).render().asPng());
}

// ---------- README ----------
const pic = (name, alt, width = '100%') => [
  '<picture>',
  `<source media="(prefers-color-scheme: dark)" srcset="assets/${name}-dark.svg">`,
  `<source media="(prefers-color-scheme: light)" srcset="assets/${name}-light.svg">`,
  `<img alt="${esc(alt)}" src="assets/${name}-dark.svg" width="${width}">`,
  '</picture>',
].join('');
// no whitespace inside the link, or browsers underline it between the tiles
const link = (url, inner) => `<a href="${esc(url)}">${inner}</a>`;

const s = data.streak;
const readme = [
  '<!-- Generated by scripts/build.mjs. Edit profile.config.json instead, then run npm run build. -->',
  '',
  pic('hero', `${cfg.name}. ${cfg.tagline}`),
  '',
  pic('about', 'About: ' + (cfg.about || []).map((a) => a.message).join('. ')),
  '',
  pic('stack', 'Stack: ' + (cfg.stack || []).map((x) => x.name).join(', ')),
  '',
  pic('stats', `${fmt(data.calendar.total)} contributions, ${fmt(data.commits)} commits, ${fmt(data.pullRequests)} pull requests, ${fmt(data.issues)} issues, ${fmt(data.stars)} stars, ${fmt(data.publicRepos)} public repos in the last 12 months`),
  '',
  pic('streak', `${fmt(data.calendar.total)} contributions in the last year. Current streak ${s.current} days, longest ${s.longest} days.`),
  '',
  pic('projects', 'Projects'),
  '',
  '<p>',
  projects.map((r, i) => link(r.url, pic(`project-${i + 1}`, `${r.name}: ${r.description || ''}`, '49%'))).join('\n'),
  '</p>',
  '',
  '<p>',
  (cfg.links || []).map((l, i) => link(l.url, pic(`link-${i + 1}`, `${l.label}: ${l.handle}`, '32%'))).join('\n'),
  '</p>',
  '',
  pic('footer', `git push origin main. Updated ${updated}.`),
  '',
].join('\n');
writeFileSync(join(root, 'README.md'), readme);

console.log(`built ${files.length} cards, avatar.png and README.md (${data.fetchedAt ? 'live data from ' + updated : 'no live data'})`);
