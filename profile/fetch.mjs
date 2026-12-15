// Reads public GitHub numbers with GITHUB_TOKEN and saves them to profile/data/github.json.
// Without a token it says so and exits cleanly; render.mjs then uses sample data.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const cfg = JSON.parse(readFileSync(join(here, 'config.json'), 'utf8'));
const token = process.env.GITHUB_TOKEN || process.env.GH_TOKEN;
if (!token) {
  console.log('fetch: no GITHUB_TOKEN set, so nothing was fetched. The cards will show sample data.');
  process.exit(0);
}

const REPO = `name description url stargazerCount forkCount isPrivate isArchived
  primaryLanguage { name color }
  repositoryTopics(first: 4) { nodes { topic { name } } }`;
const QUERY = `query($login: String!) {
  user(login: $login) {
    login avatarUrl(size: 400)
    followers { totalCount }
    repositories(ownerAffiliations: OWNER, isFork: false, privacy: PUBLIC, first: 100, orderBy: {field: PUSHED_AT, direction: DESC}) {
      totalCount
      nodes { ${REPO} languages(first: 10, orderBy: {field: SIZE, direction: DESC}) { edges { size node { name color } } } }
    }
    pinnedItems(first: 6, types: REPOSITORY) { nodes { ... on Repository { ${REPO} } } }
    contributionsCollection {
      totalCommitContributions totalPullRequestContributions totalIssueContributions
      totalPullRequestReviewContributions restrictedContributionsCount
      contributionCalendar { totalContributions weeks { contributionDays { date contributionCount contributionLevel } } }
    }
  }
}`;
const LEVEL = { NONE: 0, FIRST_QUARTILE: 1, SECOND_QUARTILE: 2, THIRD_QUARTILE: 3, FOURTH_QUARTILE: 4 };

const res = await fetch('https://api.github.com/graphql', {
  method: 'POST',
  headers: { Authorization: `bearer ${token}`, 'Content-Type': 'application/json', 'User-Agent': 'profile-cards' },
  body: JSON.stringify({ query: QUERY, variables: { login: cfg.login } }),
});
const json = await res.json();
if (!res.ok || json.errors || !json.data?.user) {
  console.error(`fetch: GitHub API answered ${res.status}: ${JSON.stringify(json.errors || json.message || json)}`);
  process.exit(1);
}

const u = json.data.user;
const cc = u.contributionsCollection;
const slim = (r) => ({
  name: r.name, description: r.description || '', url: r.url, stars: r.stargazerCount, forks: r.forkCount,
  language: r.primaryLanguage?.name || '', languageColor: r.primaryLanguage?.color || '',
  topics: (r.repositoryTopics?.nodes || []).map((n) => n.topic.name),
});
const langs = new Map();
for (const r of u.repositories.nodes) {
  for (const e of r.languages.edges) {
    const cur = langs.get(e.node.name) || { name: e.node.name, color: e.node.color, bytes: 0 };
    cur.bytes += e.size;
    langs.set(e.node.name, cur);
  }
}
const data = {
  fetchedAt: new Date().toISOString(),
  login: u.login,
  avatarUrl: u.avatarUrl,
  followers: u.followers.totalCount,
  calendar: {
    total: cc.contributionCalendar.totalContributions,
    weeks: cc.contributionCalendar.weeks.map((w) => w.contributionDays.map((d) => ({
      date: d.date, count: d.contributionCount, level: LEVEL[d.contributionLevel] ?? 0,
    }))),
  },
  commits: cc.totalCommitContributions,
  pullRequests: cc.totalPullRequestContributions,
  issues: cc.totalIssueContributions,
  reviews: cc.totalPullRequestReviewContributions,
  privateContributions: cc.restrictedContributionsCount,
  stars: u.repositories.nodes.reduce((s, r) => s + r.stargazerCount, 0),
  publicRepos: u.repositories.totalCount,
  languages: [...langs.values()].sort((a, b) => b.bytes - a.bytes),
  pinned: u.pinnedItems.nodes.filter((r) => r && !r.isPrivate).map(slim),
  repos: u.repositories.nodes.filter((r) => !r.isArchived).map(slim),
};
mkdirSync(join(here, 'data'), { recursive: true });
writeFileSync(join(here, 'data', 'github.json'), JSON.stringify(data, null, 2) + '\n');
console.log(`fetch: saved live numbers for ${u.login} (${data.calendar.total} contributions in the last year)`);
