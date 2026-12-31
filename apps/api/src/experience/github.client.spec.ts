import { afterEach, describe, expect, it, vi } from 'vitest';
import { GithubClient } from './github.client.js';

function jsonResponse(body: unknown, status = 200, headers?: HeadersInit) {
  const merged = new Headers({ 'content-type': 'application/json' });
  if (headers) {
    new Headers(headers).forEach((value, key) => {
      merged.set(key, value);
    });
  }
  return new Response(JSON.stringify(body), {
    status,
    headers: merged,
  });
}

describe('GithubClient', () => {
  const client = new GithubClient();

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('공개 레포의 PR·이슈와 README를 수집한다', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: string | URL) => {
        const url = String(input);
        if (url.endsWith('/repos/zest-demo/workspace-web')) {
          return jsonResponse({
            private: false,
            full_name: 'zest-demo/workspace-web',
            description: 'demo',
            language: 'TypeScript',
            topics: ['web'],
          });
        }
        if (url.endsWith('/readme')) {
          return new Response('# Demo', { status: 200 });
        }
        if (url.includes('type%3Apr') || url.includes('type:pr')) {
          return jsonResponse({
            items: [
              {
                number: 24,
                title: '오류 처리',
                body: '통합',
                pull_request: {},
                user: { login: 'octocat' },
              },
            ],
          });
        }
        return jsonResponse({
          items: [
            {
              number: 18,
              title: '입력 복구',
              body: null,
              user: { login: 'octocat' },
            },
          ],
        });
      }),
    );

    await expect(
      client.collectPublicContribution({
        owner: 'zest-demo',
        repo: 'workspace-web',
        username: 'octocat',
        prLimit: 15,
        issueLimit: 15,
      }),
    ).resolves.toEqual({
      owner: 'zest-demo',
      repo: 'workspace-web',
      sourceUrl: 'https://github.com/zest-demo/workspace-web',
      description: 'demo',
      language: 'TypeScript',
      topics: ['web'],
      readme: '# Demo',
      pullRequests: [
        { number: 24, title: '오류 처리', body: '통합', author: 'octocat' },
      ],
      issues: [
        { number: 18, title: '입력 복구', body: null, author: 'octocat' },
      ],
    });
  });

  it('이름이 바뀐 저장소는 GitHub 정규 URL로 수집한다', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: string | URL) => {
        const url = String(input);
        if (url.endsWith('/repos/facebook/react')) {
          return jsonResponse({
            private: false,
            full_name: 'react/react',
            description: 'react',
            language: 'JavaScript',
            topics: [],
          });
        }
        if (url.includes('/repos/react/react/readme')) {
          return new Response('# React', { status: 200 });
        }
        if (
          url.includes('repo%3Areact%2Freact') ||
          url.includes('repo:react/react')
        ) {
          return jsonResponse({
            items: [
              {
                number: 1,
                title: 'PR',
                body: 'x'.repeat(2100),
                pull_request: {},
                user: { login: 'octocat' },
              },
            ],
          });
        }
        return jsonResponse({ items: [] });
      }),
    );

    await expect(
      client.collectPublicContribution({
        owner: 'facebook',
        repo: 'react',
        username: 'octocat',
        prLimit: 50,
        issueLimit: 50,
      }),
    ).resolves.toMatchObject({
      owner: 'react',
      repo: 'react',
      sourceUrl: 'https://github.com/react/react',
      pullRequests: [
        {
          number: 1,
          title: 'PR',
          body: `${'x'.repeat(2000)}\n…`,
          author: 'octocat',
        },
      ],
    });
  });

  it('존재하지 않는 GitHub ID 검색은 활동 확인 실패로 처리한다', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: string | URL) => {
        const url = String(input);
        if (url.includes('/search/issues')) {
          return jsonResponse({ message: 'Validation Failed' }, 422);
        }
        if (url.endsWith('/readme')) {
          return new Response('# Demo', { status: 200 });
        }
        return jsonResponse({
          private: false,
          full_name: 'zest-demo/workspace-web',
        });
      }),
    );
    await expect(
      client.collectPublicContribution({
        owner: 'zest-demo',
        repo: 'workspace-web',
        username: 'no-such-user',
        prLimit: 50,
        issueLimit: 50,
      }),
    ).rejects.toMatchObject({
      extensions: { code: 'GITHUB_ACCESS_DENIED' },
      message:
        '해당 GitHub ID 또는 저장소 활동을 확인할 수 없습니다. GitHub ID를 확인해 주세요.',
    });
  });

  it('비공개이거나 없는 저장소는 접근 거절로 처리한다', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => jsonResponse({ message: 'Not Found' }, 404)),
    );
    await expect(
      client.collectPublicContribution({
        owner: 'zest-demo',
        repo: 'missing',
        username: 'octocat',
        prLimit: 15,
        issueLimit: 15,
      }),
    ).rejects.toMatchObject({
      extensions: { code: 'GITHUB_ACCESS_DENIED' },
    });
  });

  it('응답 본문 읽기 실패는 GitHub 연결 실패로 처리한다', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => {
        const stream = new ReadableStream({
          start(controller) {
            controller.error(new TypeError('body failed'));
          },
        });
        return new Response(stream, {
          status: 200,
          headers: { 'content-type': 'application/json' },
        });
      }),
    );
    await expect(
      client.collectPublicContribution({
        owner: 'zest-demo',
        repo: 'workspace-web',
        username: 'octocat',
        prLimit: 15,
        issueLimit: 15,
      }),
    ).rejects.toMatchObject({
      extensions: { code: 'GITHUB_ACCESS_DENIED' },
      message: 'GitHub에 연결하지 못했습니다. 잠시 후 다시 시도해 주세요.',
    });
  });

  it('JSON이 아닌 응답은 GitHub 응답 읽기 실패로 처리한다', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response('<html>error</html>', { status: 200 })),
    );
    await expect(
      client.collectPublicContribution({
        owner: 'zest-demo',
        repo: 'workspace-web',
        username: 'octocat',
        prLimit: 15,
        issueLimit: 15,
      }),
    ).rejects.toMatchObject({
      extensions: { code: 'GITHUB_ACCESS_DENIED' },
      message: 'GitHub 응답을 읽지 못했습니다. 잠시 후 다시 시도해 주세요.',
    });
  });

  it('Rate Limit 응답은 접근 거절로 처리한다', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () =>
        jsonResponse({ message: 'rate limit' }, 403, {
          'x-ratelimit-remaining': '0',
        }),
      ),
    );
    await expect(
      client.collectPublicContribution({
        owner: 'zest-demo',
        repo: 'workspace-web',
        username: 'octocat',
        prLimit: 15,
        issueLimit: 15,
      }),
    ).rejects.toMatchObject({
      extensions: { code: 'GITHUB_ACCESS_DENIED' },
    });
  });
});
