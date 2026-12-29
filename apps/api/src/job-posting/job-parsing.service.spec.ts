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

it('최신 동의 확인 후 공통 AI 서비스를 한 번 호출하고 실제 잔여량을 전달한다', async () => {
  const generate = vi.fn().mockResolvedValue({
    data: {
      companyName: '별빛',
      positionTitle: 'QA',
      roleCategory: 'QA',
      requiredSkills: [],
      mainTasks: [],
      qualifications: [],
      preferredQualifications: [],
      deadlineAt: null,
    },
    remainingAiQuota: 7,
  });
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
  await expect(service.parse('owner', '채용 공고')).resolves.toMatchObject({
    remainingAiQuota: 7,
  });
  expect(generate).toHaveBeenCalledOnce();
  expect(generate).toHaveBeenCalledWith(
    expect.objectContaining({ userId: 'owner', feature: 'JOB_PARSE' }),
  );
});
