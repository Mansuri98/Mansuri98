// Stand in numbers for a build with no fetched data. Every card that shows them says "Sample data".
import { rng } from './lib.mjs';

export function sampleData(cfg) {
  const rand = rng('sample');
  const weeks = [];
  const end = new Date();
  const start = new Date(end);
  start.setUTCDate(start.getUTCDate() - 364 - start.getUTCDay());
  let week = [];
  let total = 0;
  for (let d = new Date(start); d <= end; d.setUTCDate(d.getUTCDate() + 1)) {
    const count = rand() < 0.4 ? 0 : Math.floor(rand() * 9) + 1;
    total += count;
    week.push({ date: d.toISOString().slice(0, 10), count, level: count === 0 ? 0 : Math.min(4, Math.ceil(count / 2.5)) });
    if (week.length === 7) { weeks.push(week); week = []; }
  }
  if (week.length) weeks.push(week);
  const projects = (cfg.projects || []).map((p) => ({
    name: p.name, description: p.description || '', url: `https://github.com/${cfg.login}/${p.name}`,
    stars: 0, forks: 0, language: p.language || '', languageColor: '', topics: [],
  }));
  return {
    sample: true, fetchedAt: null, login: cfg.login, avatarUrl: null, followers: 0,
    calendar: { total, weeks }, commits: 420, pullRequests: 18, issues: 9, reviews: 4, privateContributions: 0,
    stars: 24, publicRepos: 8,
    languages: [
      { name: 'TypeScript', color: '#3178c6', bytes: 48 }, { name: 'C#', color: '#178600', bytes: 27 },
      { name: 'Swift', color: '#F05138', bytes: 14 }, { name: 'Python', color: '#3572A5', bytes: 8 }, { name: 'CSS', color: '#563d7c', bytes: 3 },
    ],
    pinned: [], repos: projects,
  };
}
