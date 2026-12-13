import data from '../data/tools.json';

export interface Tool {
  name: string;
  group: string;
  blurb: string;
  url: string;
  repo: string;
  flags: string[];
  updated?: string; // ISO timestamp of the repo's last push, filled at build time
}

// Last push to each tool's repo, read from the GitHub API at build time.
// A tool that can't be looked up (offline build, rate limit) just shows no date.
async function lastPush(repo: string): Promise<string | undefined> {
  const headers: Record<string, string> = { Accept: 'application/vnd.github+json' };
  const token = process.env.GITHUB_TOKEN;
  if (token) headers.Authorization = `Bearer ${token}`;
  try {
    const res = await fetch(`https://api.github.com/repos/${repo}`, { headers });
    if (!res.ok) return undefined;
    const json = await res.json();
    return typeof json.pushed_at === 'string' ? json.pushed_at : undefined;
  } catch {
    return undefined;
  }
}

export async function loadTools(): Promise<{ group: string; tools: Tool[] }[]> {
  const tools: Tool[] = await Promise.all(
    data.tools.map(async t => ({ ...t, updated: await lastPush(t.repo) })),
  );
  const newestFirst = (a: Tool, b: Tool) => (b.updated ?? '').localeCompare(a.updated ?? '');
  return data.groups
    .map(group => ({ group, tools: tools.filter(t => t.group === group).sort(newestFirst) }))
    .filter(g => g.tools.length > 0);
}
