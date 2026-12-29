import { describe, expect, it, vi } from 'vitest';
import { JobInputService, validateJobText } from './job-input.service.js';
import { jobPageText } from './job-page-text.js';
import { resolveJobHost, type JobPage } from './job-url.js';

const lookup = vi.hoisted(() => vi.fn());
vi.mock('node:dns/promises', () => ({ lookup }));
const limits = {
  timeoutMs: 5000,
  maxCharacters: 15000,
  maxBytes: 2 * 1024 * 1024,
  maxRedirects: 3,
};
const urls = { findLatestApplicationId: async () => null };
const source = 'https://jobs.example/post';
const blocked = { extensions: { code: 'SSRF_BLOCKED' } };
const failed = { extensions: { code: 'URL_EXTRACTION_FAILED' } };

describe('공고 URL 검사', () => {
  it.each([
    'file:///test',
    'http://127.1',
    'http://10.1.2.3',
    'http://172.20.1.1',
    'http://192.168.0.1',
    'http://169.254.169.254',
    'http://[::1]',
    'http://[::ffff:127.0.0.1]',
    'http://[fc00::1]',
    'http://[fe80::1]',
    'https://name@jobs.example',
  ])('비공개 주소 또는 허용하지 않는 URL 차단 %s', async (url) => {
    await expect(resolveJobHost(new URL(url))).rejects.toMatchObject(blocked);
  });
  it('DNS 결과 중 하나라도 내부 주소이면 차단한다', async () => {
    lookup.mockResolvedValueOnce([
      { address: '1.1.1.1' },
      { address: '10.0.0.1' },
    ]);
    await expect(resolveJobHost(new URL(source))).rejects.toMatchObject(
      blocked,
    );
    expect(lookup).toHaveBeenCalledWith('jobs.example', { all: true });
  });
  it('일반 주소는 검증한 IP를 선택한다', async () => {
    lookup.mockResolvedValueOnce([{ address: '1.1.1.1' }]);
    expect(await resolveJobHost(new URL(source))).toBe('1.1.1.1');
  });
});
describe('본문 추출 및 입력', () => {
  it('HTML 변환과 공백 정리 후 15,000자까지 허용하며 초과 본문도 자르지 않는다', async () => {
    const prefix = '가'.repeat(limits.maxCharacters - 3);
    const html = '<p>' + prefix + '&nbsp;&nbsp; &ldquo;&rdquo;</p>';
    const fetch = vi
      .fn<() => Promise<JobPage>>()
      .mockResolvedValueOnce({ content: html, html: true })
      .mockResolvedValueOnce({
        content: html.replace('</p>', '끝</p>'),
        html: true,
      });
    const service = new JobInputService(limits, jobPageText, urls, fetch);
    const full = await service.extract('owner', source);
    expect(full.extractedText).toBe(prefix + ' “”');
    expect(full.characterCount).toBe(15000);
    await expect(
      service.prepareParse('owner', full.extractedText, source),
    ).resolves.toMatchObject({ rawContent: full.extractedText });

    const over = await service.extract('owner', source);
    expect(over.extractedText).toBe(full.extractedText + '끝');
    expect(over.characterCount).toBe(15001);
    await expect(
      service.prepareParse('owner', over.extractedText, source),
    ).rejects.toMatchObject({
      extensions: {
        code: 'VALIDATION_ERROR',
        fieldErrors: { rawContent: expect.stringContaining('15,000') },
      },
    });
  });

  it('직접 입력과 일반 텍스트 응답은 HTML로 변환하지 않는다', async () => {
    const content = '&ldquo;React&rdquo; &AMP; Node.js';
    const service = new JobInputService(
      limits,
      jobPageText,
      urls,
      async () => ({ content, html: false }),
    );
    expect(await service.extract('owner', source)).toMatchObject({
      extractedText: content,
      characterCount: 33,
    });
    expect(await service.prepareParse('owner', content)).toMatchObject({
      rawContent: content,
    });
  });

  it('긴 본문은 그대로 반환하고 파싱 직전에만 길이 오류를 낸다', async () => {
    const text = '🍋'.repeat(7500);
    const content = text + '끝';
    const hints = {
      findLatestApplicationId: vi.fn().mockResolvedValue('existing'),
    };
    const page = vi.fn().mockResolvedValue({ content, html: false });
    const service = new JobInputService(limits, String, hints, page);
    expect(await service.extract('owner', source)).toEqual({
      url: source,
      extractedText: content,
      characterCount: 15001,
      isDuplicateUrl: true,
      existingApplicationId: 'existing',
    });
    for (const url of [source, undefined]) {
      await expect(
        service.prepareParse('owner', content, url),
      ).rejects.toMatchObject({
        extensions: {
          code: 'VALIDATION_ERROR',
          fieldErrors: { rawContent: expect.stringContaining('15,000') },
        },
      });
    }
    expect(await service.prepareParse('owner', text)).toEqual({
      rawContent: text,
      isDuplicateUrl: false,
      existingApplicationId: null,
    });
    expect(hints.findLatestApplicationId).toHaveBeenCalledTimes(1);
    expect(await service.prepareParse('owner', text, source)).toMatchObject({
      isDuplicateUrl: true,
      existingApplicationId: 'existing',
    });
    expect(hints.findLatestApplicationId).toHaveBeenLastCalledWith(
      'owner',
      source,
    );
  });
  it('DNS 조회가 끝나지 않아도 전체 시간 제한을 지킨다', async () => {
    vi.useFakeTimers();
    try {
      lookup.mockReturnValueOnce(new Promise(() => {}));
      const service = new JobInputService(limits, String, urls);
      const result = expect(
        service.extract('owner', source),
      ).rejects.toMatchObject(failed);
      await vi.advanceTimersByTimeAsync(5000);
      await result;
    } finally {
      vi.useRealTimers();
    }
  });
  it('리다이렉트마다 5초를 다시 주지 않는다', async () => {
    vi.useFakeTimers();
    try {
      const fetch = vi.fn(
        () =>
          new Promise<JobPage>((resolve) => {
            setTimeout(() => resolve({ redirect: '/next' }), 3000);
          }),
      );
      const service = new JobInputService(limits, String, urls, fetch);
      const result = expect(
        service.extract('owner', source),
      ).rejects.toMatchObject(failed);
      await vi.advanceTimersByTimeAsync(5000);
      await result;
      expect(fetch).toHaveBeenCalledTimes(2);
    } finally {
      vi.useRealTimers();
    }
  });
  it('세 번의 상대 경로 이동 후 본문을 반환한다', async () => {
    const fetch = vi
      .fn<() => Promise<JobPage>>()
      .mockResolvedValueOnce({ redirect: '/a' })
      .mockResolvedValueOnce({ redirect: '/b' })
      .mockResolvedValueOnce({ redirect: 'c' })
      .mockResolvedValue({ content: '공고🍋', html: false });
    const service = new JobInputService(limits, String, urls, fetch);
    expect(await service.extract('owner', source)).toEqual({
      url: source,
      extractedText: '공고🍋',
      characterCount: 4,
      existingApplicationId: null,
      isDuplicateUrl: false,
    });
    expect(fetch).toHaveBeenCalledTimes(4);
  });
  it('네 번째 리다이렉트는 따라가지 않는다', async () => {
    const fetch = vi.fn().mockResolvedValue({ redirect: '/loop' });
    await expect(
      new JobInputService(limits, String, urls, fetch).extract('owner', source),
    ).rejects.toMatchObject(failed);
    expect(fetch).toHaveBeenCalledTimes(4);
  });
  it('리다이렉트 대상도 다시 검사한다', async () => {
    const fetch = vi
      .fn()
      .mockResolvedValueOnce({ redirect: 'http://127.0.0.1' })
      .mockImplementation(async (url: URL) => {
        await resolveJobHost(url);
      });
    await expect(
      new JobInputService(limits, String, urls, fetch).extract('owner', source),
    ).rejects.toMatchObject(blocked);
  });
  it('빈 HTML 본문은 직접 입력으로 안내한다', async () => {
    const fetch = vi
      .fn()
      .mockResolvedValue({ content: '<body></body>', html: true });
    await expect(
      new JobInputService(limits, () => '', urls, fetch).extract(
        'owner',
        source,
      ),
    ).rejects.toMatchObject(failed);
  });
  it('시간을 초과한 요청은 중단한다', async () => {
    vi.useFakeTimers();
    try {
      const fetch = vi.fn().mockReturnValue(new Promise(() => {}));
      const result = expect(
        new JobInputService(limits, String, urls, fetch).extract(
          'owner',
          source,
        ),
      ).rejects.toMatchObject(failed);
      await vi.advanceTimersByTimeAsync(limits.timeoutMs);
      await result;
      expect(fetch.mock.calls[0][1].aborted).toBe(true);
    } finally {
      vi.useRealTimers();
    }
  });
  it('직접 입력한 줄바꿈을 유지하고 공백 및 길이 초과를 거부한다', () => {
    expect(validateJobText('가\n🍋', 4).extractedText).toBe('가\n🍋');
    expect(() => validateJobText('   ', 3)).toThrow();
    expect(() => validateJobText('가나다라', 3)).toThrow();
  });
});
