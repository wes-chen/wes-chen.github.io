// Keeps /tools honest. Fails if:
//  - a repo publishes to wes-chen.github.io/<repo>/ but isn't in src/data/tools.json
//    (add it to "tools", or to "unlisted" to leave it off on purpose), or
//  - a listed tool's page doesn't load.
// Run: node scripts/check-tools.mjs   (GITHUB_TOKEN optional, avoids rate limits)
import { readFile } from 'node:fs/promises';

const SITE = 'https://wes-chen.github.io';
const OWNER = 'wes-chen';
const data = JSON.parse(await readFile(new URL('../src/data/tools.json', import.meta.url), 'utf8'));

const headers = { Accept: 'application/vnd.github+json' };
if (process.env.GITHUB_TOKEN) headers.Authorization = `Bearer ${process.env.GITHUB_TOKEN}`;

const problems = [];

// 1. Drift: every public repo whose homepage is a project page on this site must be accounted for.
const repos = [];
for (let page = 1; ; page++) {
  const res = await fetch(`https://api.github.com/users/${OWNER}/repos?per_page=100&page=${page}`, { headers });
  if (!res.ok) throw new Error(`GitHub API ${res.status}: ${await res.text()}`);
  const batch = await res.json();
  repos.push(...batch);
  if (batch.length < 100) break;
}
const known = new Set([...data.tools.map(t => t.repo), ...data.unlisted]);
for (const r of repos) {
  if (r.archived || r.name === `${OWNER}.github.io`) continue;
  const home = (r.homepage || '').replace(/\/+$/, '');
  if (home.startsWith(`${SITE}/`) && !known.has(r.full_name)) {
    problems.push(`${r.full_name} publishes to ${home} but is not in tools.json (add it to "tools" or "unlisted")`);
  }
}

// 2. Health: every listed tool page answers 200.
for (const t of data.tools) {
  const url = new URL(t.url, SITE).href;
  try {
    const res = await fetch(url, { redirect: 'follow' });
    if (res.status !== 200) problems.push(`${t.name}: ${url} returned ${res.status}`);
  } catch (err) {
    problems.push(`${t.name}: ${url} failed (${err.message})`);
  }
}

if (problems.length) {
  console.error(problems.map(p => `✗ ${p}`).join('\n'));
  process.exit(1);
}
console.log(`✓ ${data.tools.length} tools listed and loading; no unlisted project pages.`);
