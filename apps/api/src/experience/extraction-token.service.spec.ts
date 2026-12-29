import { createHmac } from 'node:crypto';
import { JwtService } from '@nestjs/jwt';
import { describe, expect, it } from 'vitest';
import { env } from '../env.js';
import { ExtractionTokenService } from './extraction-token.service.js';

const extractionSecret = () =>
  createHmac('sha256', env.JWT_ACCESS_SECRET)
    .update('zest:extraction-token')
    .digest();

const userId = '00000000-0000-4000-8000-000000000001';

describe('ExtractionTokenService', () => {
  const jwt = new JwtService();
  const service = new ExtractionTokenService(jwt);

  it('인터뷰 토큰을 발급하고 같은 사용자만 검증한다', () => {
    const token = service.signInterviewChat(userId);
    expect(service.verify(token, userId)).toMatchObject({
      sub: userId,
      sourceType: 'INTERVIEW_CHAT',
    });
    expect(() =>
      service.verify(token, '00000000-0000-4000-8000-000000000099'),
    ).toThrow();
  });

  it('Access Token 시크릿으로는 인터뷰 토큰을 검증하지 못한다', () => {
    const token = service.signInterviewChat(userId);
    expect(() =>
      jwt.verify(token, { secret: env.JWT_ACCESS_SECRET }),
    ).toThrow();
  });

  it('만료된 토큰을 거절한다', () => {
    const token = jwt.sign(
      {
        sub: userId,
        sourceType: 'INTERVIEW_CHAT',
        sourceUrl: null,
        sourceMetadata: null,
      },
      {
        expiresIn: -1,
        secret: extractionSecret(),
      },
    );
    expect(() => service.verify(token, userId)).toThrow();
  });

  it('GitHub 토큰을 발급하고 sourceUrl과 metadata를 담는다', () => {
    const token = service.signGithub(
      userId,
      'https://github.com/zest-demo/workspace-web',
      {
        githubAuthor: 'octocat',
        isVerifiedOwner: true,
        analyzedPrCount: 2,
        analyzedIssueCount: 1,
      },
    );
    expect(service.verify(token, userId)).toMatchObject({
      sub: userId,
      sourceType: 'GITHUB',
      sourceUrl: 'https://github.com/zest-demo/workspace-web',
      sourceMetadata: {
        githubAuthor: 'octocat',
        isVerifiedOwner: true,
        analyzedPrCount: 2,
        analyzedIssueCount: 1,
      },
    });
  });

  it('허용하지 않은 sourceType 토큰을 거절한다', () => {
    const token = jwt.sign(
      {
        sub: userId,
        sourceType: 'GITHUB',
        sourceUrl: 'https://github.com/zest-demo/workspace-web',
        sourceMetadata: null,
      },
      { expiresIn: '1h', secret: extractionSecret() },
    );
    const payload = service.verify(token, userId);
    expect(() => service.assertSourceType(payload, 'INTERVIEW_CHAT')).toThrow();
  });
});
