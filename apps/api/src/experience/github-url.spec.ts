import { describe, expect, it } from 'vitest';
import { parseGithubRepoUrl, parseGithubUsername } from './github-url.js';

describe('parseGithubRepoUrl', () => {
  it('공개 저장소 URL을 canonical sourceUrl로 정규화한다', () => {
    expect(
      parseGithubRepoUrl('https://github.com/zest-demo/workspace-web.git/'),
    ).toEqual({
      owner: 'zest-demo',
      repo: 'workspace-web',
      sourceUrl: 'https://github.com/zest-demo/workspace-web',
    });
    expect(
      parseGithubRepoUrl('https://www.github.com/Zest-Demo/workspace-web'),
    ).toMatchObject({
      owner: 'Zest-Demo',
      repo: 'workspace-web',
    });
  });

  it('다른 호스트와 저장소가 아닌 경로는 거절한다', () => {
    expect(
      parseGithubRepoUrl('https://gitlab.com/zest-demo/workspace-web'),
    ).toBe(null);
    expect(
      parseGithubRepoUrl('http://github.com/zest-demo/workspace-web'),
    ).toBe(null);
    expect(
      parseGithubRepoUrl('https://github.com/zest-demo/workspace-web/pull/1'),
    ).toBe(null);
    expect(parseGithubRepoUrl('not-a-url')).toBe(null);
  });
});

describe('parseGithubUsername', () => {
  it('GitHub ID 형식만 허용한다', () => {
    expect(parseGithubUsername(' octocat ')).toBe('octocat');
    expect(parseGithubUsername('bad_id')).toBe(null);
    expect(parseGithubUsername('')).toBe(null);
    expect(parseGithubUsername('a'.repeat(39))).toBe('a'.repeat(39));
    expect(parseGithubUsername(`${'a-'.repeat(20)}a`)).toBe(null);
  });
});
