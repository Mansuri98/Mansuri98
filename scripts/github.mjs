// Real numbers from the GitHub GraphQL API, cached in data/github.json for offline builds.
import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs';
import { dirname } from 'node:path';

const QUERY = `query($login: String!) {
  user(login: $login) {
    login name avatarUrl(size: 400)
    followers { totalCount }
    repositories(ownerAffiliations: OWNER, isFork: false, privacy: PUBLIC, first: 100, orderBy: {field: PUSHED_AT, direction: DESC}) {
      totalCount
      nodes {
        name description url stargazerCount forkCount isArchived
        primaryLanguage { name color }
        languages(first: 10, orderBy: {field: SIZE, direction: DESC}) { edges { size node { name color } } }
      }
    }
    pinnedItems(first: 6, types: REPOSITORY) {
      nodes { ... on Repository { name description url stargazerCount forkCount isPrivate primaryLanguage { name color } } }
    }
    contributionsCollection {
      totalCommitContributions totalPullRequestContributions totalIssueContributions
      totalPullRequestReviewContributions restrictedContributionsCount
      contributionCalendar {
        totalContributions
        weeks { contributionDays { date contributionCount contributionLevel } }
      }
    }
  }
}`;

const LEVEL = { NONE: 0, FIRST_QUARTILE: 1, SECOND_QUARTILE: 2, THIRD_QUARTILE: 3, FOURTH_QUARTILE: 4 };

function streaks(days, today) {
  // days: oldest first. Today does not break the streak until it is over.
  let longest = 0;
  let run = 0;
  for (const d of days) {
    run = d.count > 0 ? run + 1 : 0;
    longest = Math.max(longest, run);
  }
  let current = 0;
  for (let i = days.length - 1; i >= 0; i--) {
    if (days[i].count > 0) current++;
    else if (days[i].date === today && current === 0) continue;
    else break;
  }
  return { current, longest };
}

function normalize(u) {
  const cc = u.contributionsCollection;
  const weeks = cc.contributionCalendar.weeks.map((w) => w.contributionDays.map((d) => ({
    date: d.date, count: d.contributionCount, level: LEVEL[d.contributionLevel] ?? 0,
  })));
  const days = weeks.flat();
  const today = new Date().toISOString().slice(0, 10);
  const repos = u.repositories.nodes;
  const langs = new Map();
  for (const r of repos) {
    for (const e of r.languages.edges) {
      const cur = langs.get(e.node.name) || { name: e.node.name, color: e.node.color, bytes: 0 };
      cur.bytes += e.size;
      langs.set(e.node.name, cur);
    }
  }
  const slim = (r) => ({
    name: r.name, description: r.description || '', url: r.url, stars: r.stargazerCount, forks: r.forkCount,
    language: r.primaryLanguage?.name || '', languageColor: r.primaryLanguage?.color || '',
  });
  return {
    fetchedAt: new Date().toISOString(),
    login: u.login,
    avatarUrl: u.avatarUrl,
    followers: u.followers.totalCount,
    calendar: { total: cc.contributionCalendar.totalContributions, weeks },
    streak: streaks(days, today),
    commits: cc.totalCommitContributions,
    pullRequests: cc.totalPullRequestContributions,
    issues: cc.totalIssueContributions,
    reviews: cc.totalPullRequestReviewContributions,
    privateContributions: cc.restrictedContributionsCount,
    stars: repos.reduce((s, r) => s + r.stargazerCount, 0),
    publicRepos: u.repositories.totalCount,
    languages: [...langs.values()].sort((a, b) => b.bytes - a.bytes),
    pinned: u.pinnedItems.nodes.filter((r) => r && !r.isPrivate).map(slim),
    repos: repos.filter((r) => !r.isArchived).map(slim),
  };
}

// An empty year, so cards still render (with zeros) before the first online build.
function emptyData(login) {
  const weeks = [];
  const end = new Date();
  const start = new Date(end);
  start.setUTCDate(start.getUTCDate() - 364 - start.getUTCDay());
  let week = [];
  for (let d = new Date(start); d <= end; d.setUTCDate(d.getUTCDate() + 1)) {
    week.push({ date: d.toISOString().slice(0, 10), count: 0, level: 0 });
    if (week.length === 7) { weeks.push(week); week = []; }
  }
  if (week.length) weeks.push(week);
  return {
    fetchedAt: null, login, avatarUrl: null, followers: 0, calendar: { total: 0, weeks },
    streak: { current: 0, longest: 0 }, commits: 0, pullRequests: 0, issues: 0, reviews: 0,
    privateContributions: 0, stars: 0, publicRepos: 0, languages: [], pinned: [], repos: [],
  };
}

export async function loadGitHub(login, cachePath) {
  const token = process.env.GITHUB_TOKEN || process.env.GH_TOKEN;
  if (process.env.PROFILE_DATA) {
    console.log(`data: reading ${process.env.PROFILE_DATA}`);
    return JSON.parse(readFileSync(process.env.PROFILE_DATA, 'utf8'));
  }
  if (token) {
    const res = await fetch('https://api.github.com/graphql', {
      method: 'POST',
      headers: { Authorization: `bearer ${token}`, 'Content-Type': 'application/json', 'User-Agent': 'profile-squares' },
      body: JSON.stringify({ query: QUERY, variables: { login } }),
    });
    const json = await res.json();
    if (!res.ok || json.errors || !json.data?.user) {
      throw new Error(`GitHub API: ${res.status} ${JSON.stringify(json.errors || json.message || json)}`);
    }
    const data = normalize(json.data.user);
    mkdirSync(dirname(cachePath), { recursive: true });
    writeFileSync(cachePath, JSON.stringify(data, null, 2) + '\n');
    console.log(`data: fetched live numbers for ${login}`);
    return data;
  }
  if (existsSync(cachePath)) {
    console.log('data: no token, using the cached numbers in data/github.json');
    return JSON.parse(readFileSync(cachePath, 'utf8'));
  }
  console.warn('data: no token and no cache, building with zeros');
  return emptyData(login);
}
