import { expect, it, vi } from 'vitest';
import type { AiService } from '../common/ai/ai.service.js';
import type { UserRepository } from '../user/user.repository.js';
import type { JobInputService } from './job-input.service.js';
import { JobParsingService } from './job-parsing.service.js';

vi.mock('../env.js', () => ({
  env: {
    NODE_ENV: 'production',
    ANTHROPIC_API_KEY: 'test-only',
    JOB_AI_CONSENT_VERSION: 'test-version',
  },
}));

it('공통 쿼터 연동 전에는 최신 동의가 있어도 실제 모델로 공고를 보내지 않는다', async () => {
  const generate = vi.fn();
  const service = new JobParsingService(
    {
      prepareParse: vi.fn().mockResolvedValue({}),
    } as unknown as JobInputService,
    {
      findActiveById: vi.fn().mockResolvedValue({
        aiConsentAt: new Date(),
        aiConsentVersion: 'test-version',
      }),
    } as unknown as UserRepository,
    { generate } as unknown as AiService,
  );
  await expect(service.parse('owner', '채용 공고')).rejects.toMatchObject({
    extensions: { code: 'AI_UPSTREAM_ERROR' },
  });
  expect(generate).not.toHaveBeenCalled();
});
