import { Injectable, Logger } from '@nestjs/common';
import { AppError, ErrorCode } from '../common/app-error.js';
import { env } from '../env.js';

const GITHUB_API = 'https://api.github.com';
const README_CHAR_LIMIT = 8000;
const ACTIVITY_BODY_CHAR_LIMIT = 2000;
const REQUEST_TIMEOUT_MS = 15000;

export type GithubActivityItem = {
  number: number;
  title: string;
  body: string | null;
  author: string | null;
};

export type GithubContribution = {
  owner: string;
  repo: string;
  sourceUrl: string;
  description: string | null;
  language: string | null;
  topics: string[];
  readme: string | null;
  pullRequests: GithubActivityItem[];
  issues: GithubActivityItem[];
};

type GithubRepoResponse = {
  private?: boolean;
  full_name?: string | null;
  description?: string | null;
  language?: string | null;
  topics?: string[];
};

type GithubSearchResponse = {
  items?: {
    number?: number;
    title?: string;
    body?: string | null;
    pull_request?: unknown;
    user?: { login?: string | null } | null;
  }[];
};

@Injectable()
export class GithubClient {
  private readonly logger = new Logger(GithubClient.name);

  async collectPublicContribution(input: {
    owner: string;
    repo: string;
    username: string;
    prLimit: number;
    issueLimit: number;
  }): Promise<GithubContribution> {
    const repo = await this.getJson<GithubRepoResponse>(
      `/repos/${encodeURIComponent(input.owner)}/${encodeURIComponent(input.repo)}`,
    );
    if (!repo || repo.private) {
      throw this.denied(
        '공개 저장소를 찾을 수 없습니다. URL과 공개 여부를 확인해 주세요.',
      );
    }

    const canonical = this.canonicalRepo(
      repo.full_name,
      input.owner,
      input.repo,
    );
    const [readme, pullRequests, issues] = await Promise.all([
      this.getReadme(canonical.owner, canonical.repo),
      this.searchActivity({
        owner: canonical.owner,
        repo: canonical.repo,
        username: input.username,
        type: 'pr',
        limit: input.prLimit,
      }),
      this.searchActivity({
        owner: canonical.owner,
        repo: canonical.repo,
        username: input.username,
        type: 'issue',
        limit: input.issueLimit,
      }),
    ]);

    return {
      owner: canonical.owner,
      repo: canonical.repo,
      sourceUrl: canonical.sourceUrl,
      description: repo.description ?? null,
      language: repo.language ?? null,
      topics: Array.isArray(repo.topics) ? repo.topics : [],
      readme,
      pullRequests,
      issues,
    };
  }

  private canonicalRepo(
    fullName: string | null | undefined,
    fallbackOwner: string,
    fallbackRepo: string,
  ) {
    const parts = fullName?.split('/') ?? [];
    const owner = parts[0];
    const repo = parts[1];
    if (parts.length === 2 && owner && repo) {
      return {
        owner,
        repo,
        sourceUrl: `https://github.com/${owner}/${repo}`,
      };
    }
    return {
      owner: fallbackOwner,
      repo: fallbackRepo,
      sourceUrl: `https://github.com/${fallbackOwner}/${fallbackRepo}`,
    };
  }

  private async getReadme(owner: string, repo: string) {
    const response = await this.request(
      `/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/readme`,
      'application/vnd.github.raw',
    );
    if (response.status === 404) return null;
    this.assertOk(response);
    const text = (await this.readText(response)).trim();
    if (!text) return null;
    return this.clipText(text, README_CHAR_LIMIT);
  }

  private async searchActivity(input: {
    owner: string;
    repo: string;
    username: string;
    type: 'pr' | 'issue';
    limit: number;
  }) {
    const perPage = Math.min(Math.max(input.limit, 1), 100);
    const query = `repo:${input.owner}/${input.repo} author:${input.username} type:${input.type}`;
    const response = await this.request(
      `/search/issues?q=${encodeURIComponent(query)}&per_page=${perPage}&sort=updated`,
    );
    if (response.status === 422) {
      throw this.denied(
        '해당 GitHub ID 또는 저장소 활동을 확인할 수 없습니다. GitHub ID를 확인해 주세요.',
      );
    }
    if (response.status === 404) return [];
    this.assertOk(response);
    const payload = await this.readJson<GithubSearchResponse>(response);
    const items = payload?.items ?? [];
    return items
      .filter((item) =>
        input.type === 'pr' ? Boolean(item.pull_request) : !item.pull_request,
      )
      .slice(0, input.limit)
      .flatMap((item) => {
        if (!item.number || !item.title) return [];
        return [
          {
            number: item.number,
            title: item.title,
            body: this.clipBody(item.body),
            author: item.user?.login?.trim() || null,
          },
        ];
      });
  }

  private clipBody(body: string | null | undefined) {
    const text = body?.trim() ?? '';
    if (!text) return null;
    return this.clipText(text, ACTIVITY_BODY_CHAR_LIMIT);
  }

  private clipText(text: string, limit: number) {
    return text.length > limit ? `${text.slice(0, limit)}\n…` : text;
  }

  private async getJson<T>(path: string): Promise<T | null> {
    const response = await this.request(path);
    if (response.status === 404) return null;
    this.assertOk(response);
    return this.readJson<T>(response);
  }

  private async request(
    path: string,
    accept = 'application/vnd.github+json',
  ): Promise<Response> {
    const headers: Record<string, string> = {
      Accept: accept,
      'User-Agent': 'zest-app',
      'X-GitHub-Api-Version': '2022-11-28',
    };
    if (env.GITHUB_API_TOKEN) {
      headers.Authorization = `Bearer ${env.GITHUB_API_TOKEN}`;
    }

    try {
      return await fetch(`${GITHUB_API}${path}`, {
        headers,
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      });
    } catch {
      throw this.denied(
        'GitHub에 연결하지 못했습니다. 잠시 후 다시 시도해 주세요.',
      );
    }
  }

  private async readText(response: Response) {
    try {
      return await response.text();
    } catch {
      throw this.denied(
        'GitHub에 연결하지 못했습니다. 잠시 후 다시 시도해 주세요.',
      );
    }
  }

  private async readJson<T>(response: Response): Promise<T> {
    const text = await this.readText(response);
    try {
      return JSON.parse(text) as T;
    } catch {
      throw this.denied(
        'GitHub 응답을 읽지 못했습니다. 잠시 후 다시 시도해 주세요.',
      );
    }
  }

  private assertOk(response: Response) {
    if (response.ok) return;
    if (this.isRateLimited(response)) {
      throw this.denied(
        'GitHub API 호출 한도에 도달했습니다. 잠시 후 다시 시도해 주세요.',
      );
    }
    if (response.status === 401) {
      this.logger.error(
        'GitHub API 인증에 실패했습니다. GITHUB_API_TOKEN을 확인해 주세요.',
      );
      throw this.denied(
        'GitHub 저장소 정보를 가져오지 못했습니다. 잠시 후 다시 시도해 주세요.',
      );
    }
    if (response.status === 404) {
      throw this.denied(
        '공개 저장소를 찾을 수 없습니다. URL과 공개 여부를 확인해 주세요.',
      );
    }
    throw this.denied(
      'GitHub 저장소 정보를 가져오지 못했습니다. 잠시 후 다시 시도해 주세요.',
    );
  }

  private isRateLimited(response: Response) {
    if (response.status === 429) return true;
    if (response.status !== 403) return false;
    return (
      response.headers.get('x-ratelimit-remaining') === '0' ||
      response.headers.get('retry-after') != null
    );
  }

  private denied(message: string) {
    return new AppError(ErrorCode.GITHUB_ACCESS_DENIED, message);
  }
}
