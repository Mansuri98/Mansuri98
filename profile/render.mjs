// Draws every card twice (dark and light) into profile/cards/, plus a still of the portrait to use
// as the GitHub profile picture, and writes README.md. Uses profile/data/github.json when it exists,
// otherwise sample data with a "Sample data" label.
import { readFileSync, writeFileSync, mkdirSync, readdirSync, rmSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { Resvg } from '@resvg/resvg-js';
import { makeTheme, esc, fmt } from './lib.mjs';
import { portraitCells, stackIcon } from './art.mjs';
import { embedFont } from './font.mjs';
import { sampleData } from './sample.mjs';
import * as cards from './cards.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '..');
const out = join(here, 'cards');
mkdirSync(out, { recursive: true });
const cfg = JSON.parse(readFileSync(join(here, 'config.json'), 'utf8'));
const dataFile = join(here, 'data', 'github.json');
const data = existsSync(dataFile) ? JSON.parse(readFileSync(dataFile, 'utf8')) : sampleData(cfg);
if (data.sample) console.log('render: no fetched data, using sample data');

const T = cfg.cycleSeconds || 12;
const updated = (data.fetchedAt || new Date().toISOString()).slice(0, 10);
const portrait = await portraitCells(cfg, data, 46, here);
const stackIcons = (cfg.stack || []).map(stackIcon);
const links = cfg.links || [];
const linkIcons = links.map(stackIcon);
const linkWidth = links.length >= 4 ? 23 : 32; // percent of the README width
const linkW = Math.round(840 * linkWidth / 100);

// pinned repos on GitHub win; otherwise the list in the config, topped up with starred repos
function pickProjects() {
  const notes = Object.fromEntries((cfg.projects || []).map((p) => [p.name.toLowerCase(), p]));
  const dress = (r) => {
    const n = notes[r.name.toLowerCase()] || {};
    return { ...r, description: n.description || r.description || '', tags: n.tags || r.topics || [] };
  };
  if (cfg.projectsFrom !== 'config' && data.pinned?.length) return data.pinned.slice(0, 4).map(dress);
  const picked = [];
  for (const p of cfg.projects || []) {
    const live = data.repos.find((r) => r.name.toLowerCase() === p.name.toLowerCase());
    picked.push(dress(live || {
      name: p.name, description: '', url: `https://github.com/${cfg.login}/${p.name}`, stars: 0,
      language: p.language || '', languageColor: '', topics: [],
    }));
  }
  for (const r of [...data.repos].sort((a, b) => b.stars - a.stars)) {
    if (picked.length >= 4) break;
    if (r.name.toLowerCase() === cfg.login.toLowerCase()) continue; // the profile repo itself
    if (!picked.some((p) => p.name === r.name)) picked.push(dress(r));
  }
  return picked.slice(0, 4);
}
const projects = pickProjects();

const files = [];
const put = async (name, svg) => { writeFileSync(join(out, name), await embedFont(svg)); files.push(name); };
for (const mode of ['dark', 'light']) {
  const theme = makeTheme(mode, cfg.palette);
  const ctx = { cfg, data, theme, T, updated };
  await put(`header-${mode}.svg`, cards.hero({ ...ctx, portrait }));
  await put(`about-${mode}.svg`, cards.about(ctx));
  await put(`stack-${mode}.svg`, cards.stack({ ...ctx, icons: stackIcons }));
  await put(`stats-${mode}.svg`, cards.stats(ctx));
  await put(`languages-${mode}.svg`, cards.languages(ctx));
  await put(`streak-${mode}.svg`, cards.streak(ctx));
  await put(`projects-${mode}.svg`, cards.projectsHeading({ ...ctx, count: projects.length }));
  for (const [i, repo] of projects.entries()) await put(`project-${i + 1}-${mode}.svg`, cards.projectTile({ ...ctx, repo, index: i }));
  for (const [i, link] of links.entries()) await put(`link-${i + 1}-${mode}.svg`, cards.linkButton({ ...ctx, link, icon: linkIcons[i], index: i, w: linkW }));
  await put(`footer-${mode}.svg`, cards.footer(ctx));
}
// drop cards from earlier builds that this build did not make (fewer projects or links)
for (const f of readdirSync(out)) if (f.endsWith('.svg') && !files.includes(f)) rmSync(join(out, f));

// a still of the portrait, centred, to use as the GitHub profile picture
{
  const theme = makeTheme('dark', cfg.palette);
  const obj = portrait.cells.filter((c) => c.kind === 'obj');
  const n = 56;
  const dx = Math.round((n - 1 - Math.max(...obj.map((c) => c.x)) - Math.min(...obj.map((c) => c.x))) / 2);
  const dy = Math.round((n - 1 - Math.max(...obj.map((c) => c.y)) - Math.min(...obj.map((c) => c.y))) / 2);
  const p = 10;
  let body = `<rect width="${n * p}" height="${n * p}" fill="${theme.bg}"/>`;
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) body += `<rect x="${x * p}" y="${y * p}" width="9" height="9" rx="1.5" fill="${theme.empty}"/>`;
  for (const c of portrait.cells) {
    body += `<rect x="${(c.x + dx) * p}" y="${(c.y + dy) * p}" width="9" height="9" rx="1.5" fill="${theme.levels[c.kind === 'bg' ? 1 : c.b]}"/>`;
  }
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${n * p}" height="${n * p}">${body}</svg>`;
  writeFileSync(join(out, 'profile-picture.png'), new Resvg(svg).render().asPng());
}

// ---------- README ----------
const pic = (name, alt, width = '100%') => '<picture>' +
  `<source media="(prefers-color-scheme: dark)" srcset="profile/cards/${name}-dark.svg">` +
  `<source media="(prefers-color-scheme: light)" srcset="profile/cards/${name}-light.svg">` +
  `<img alt="${esc(alt)}" src="profile/cards/${name}-dark.svg" width="${width}"></picture>`;
// no whitespace inside a link, or browsers underline it between the cards
const link = (url, inner) => `<a href="${esc(url)}">${inner}</a>`;
const st = cards.streaks(data);
const sample = data.sample ? ' (sample data)' : '';
const readme = [
  '<!-- Generated by profile/render.mjs. Edit profile/config.json instead. -->',
  '',
  pic('header', `${cfg.name}. ${cfg.tagline}`),
  '',
  pic('about', 'About: ' + (cfg.about || []).map((a) => a.message).join('. ')),
  '',
  pic('stack', 'Stack: ' + (cfg.stack || []).map((x) => x.name).join(', ')),
  '',
  '<p>',
  pic('stats', `Last 12 months${sample}: ${fmt(data.calendar.total)} contributions, ${st.activeDays} active days, best day ${st.bestDay}, best streak ${st.longest.len} days, ${fmt(data.publicRepos)} public repos`, '49%'),
  pic('languages', `Languages${sample}: ` + (data.languages || []).slice(0, 5).map((l) => l.name).join(', '), '49%'),
  '</p>',
  '',
  pic('streak', `${fmt(data.calendar.total)} contributions in the last year${sample}. Current streak ${st.current.len} days, longest ${st.longest.len} days.`),
  '',
  pic('projects', 'Projects'),
  '',
  '<p>',
  projects.map((r, i) => link(r.url, pic(`project-${i + 1}`, `${r.name}: ${r.description || ''}`, '49%'))).join('\n'),
  '</p>',
  '',
  '<p>',
  links.map((l, i) => link(l.url, pic(`link-${i + 1}`, `${l.label}: ${l.handle}`, `${linkWidth}%`))).join('\n'),
  '</p>',
  '',
  pic('footer', `git push origin main. Everything up to date. Updated ${updated}.`),
  '',
].join('\n');
writeFileSync(join(root, 'README.md'), readme);
console.log(`render: ${files.length} cards, profile-picture.png and README.md (${data.sample ? 'sample data' : 'live data from ' + updated})`);
