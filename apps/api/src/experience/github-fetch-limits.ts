import { env } from '../env.js';

export function requireGithubFetchLimits() {
  return {
    prLimit: env.GITHUB_PR_FETCH_LIMIT,
    issueLimit: env.GITHUB_ISSUE_FETCH_LIMIT,
  };
}
