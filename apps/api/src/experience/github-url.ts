const GITHUB_REPO_PATH =
  /^\/([A-Za-z0-9](?:[A-Za-z0-9]|-(?=[A-Za-z0-9])){0,38})\/([A-Za-z0-9._-]+?)(?:\.git)?\/?$/;

export const GITHUB_USERNAME_PATTERN = /^[a-z\d](?:-?[a-z\d]){0,38}$/i;

export type GithubRepoRef = {
  owner: string;
  repo: string;
  sourceUrl: string;
};

export function parseGithubRepoUrl(raw: string): GithubRepoRef | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;

  let url: URL;
  try {
    url = new URL(trimmed);
  } catch {
    return null;
  }

  if (url.protocol !== 'https:') return null;
  const host = url.hostname.toLowerCase();
  if (host !== 'github.com' && host !== 'www.github.com') return null;
  if (url.search || url.hash) return null;

  const match = url.pathname.match(GITHUB_REPO_PATH);
  const owner = match?.[1];
  const repo = match?.[2];
  if (!owner || !repo || repo === '.' || repo === '..') return null;

  return {
    owner,
    repo,
    sourceUrl: `https://github.com/${owner}/${repo}`,
  };
}

export function parseGithubUsername(raw: string | null | undefined) {
  const username = raw?.trim() ?? '';
  if (
    !username ||
    username.length > 39 ||
    !GITHUB_USERNAME_PATTERN.test(username)
  ) {
    return null;
  }
  return username;
}
