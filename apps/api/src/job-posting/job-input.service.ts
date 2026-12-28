import { AppError, ErrorCode } from '../common/app-error.js';
import { extractionFailed, fetchJobPage } from './job-url.js';
import type { JobUrlRepository } from './job-url.repository.js';

export interface InputLimits {
  timeoutMs: number;
  maxBytes: number;
  maxCharacters: number;
  maxRedirects: number;
}

function countCharacters(text: string, limit = Infinity) {
  let count = 0;
  for (const _character of text) {
    if (++count > limit) break;
  }
  return count;
}

export function validateJobText(text: string, maxCharacters: number) {
  if (!Number.isSafeInteger(maxCharacters) || maxCharacters < 1)
    throw new AppError(
      ErrorCode.INTERNAL,
      '공고 입력 제한 설정을 확인해 주세요.',
    );
  const characterCount = countCharacters(text, maxCharacters);
  if (!text.trim() || characterCount > maxCharacters) {
    const message =
      characterCount > maxCharacters
        ? '공고 본문을 ' +
          maxCharacters.toLocaleString('ko-KR') +
          '자 이내로 줄여 주세요.'
        : '공고 본문을 입력해 주세요.';
    throw new AppError(ErrorCode.VALIDATION_ERROR, message, {
      fieldErrors: { rawContent: message },
    });
  }
  return { extractedText: text, characterCount };
}

export class JobInputService {
  constructor(
    private readonly limits: InputLimits,
    private readonly htmlToText: (html: string) => string,
    private readonly urls: Pick<JobUrlRepository, 'findLatestApplicationId'>,
    private readonly fetchPage = fetchJobPage,
  ) {
    if (
      [limits.timeoutMs, limits.maxBytes, limits.maxCharacters].some(
        (n) => !Number.isSafeInteger(n) || n < 1,
      ) ||
      !Number.isSafeInteger(limits.maxRedirects) ||
      limits.maxRedirects < 0 ||
      limits.maxRedirects > 3 ||
      limits.timeoutMs > 2147483647
    )
      throw new AppError(
        ErrorCode.INTERNAL,
        '공고 추출 제한 설정을 확인해 주세요.',
      );
  }

  private async duplicateHint(userId: string, source?: string | null) {
    const existingApplicationId = source?.trim()
      ? await this.urls.findLatestApplicationId(userId, source)
      : null;
    return {
      isDuplicateUrl: existingApplicationId !== null,
      existingApplicationId,
    };
  }

  // Both extracted and pasted input must pass this check before an AI call.
  async prepareParse(
    userId: string,
    rawContent: string,
    sourceUrl?: string | null,
  ) {
    validateJobText(rawContent, this.limits.maxCharacters);
    return { rawContent, ...(await this.duplicateHint(userId, sourceUrl)) };
  }

  async extract(userId: string, source: string) {
    const extractedText = await this.readText(source);
    return {
      url: source,
      extractedText,
      characterCount: countCharacters(extractedText),
      ...(await this.duplicateHint(userId, source)),
    };
  }

  private async readText(source: string) {
    const { timeoutMs, maxBytes, maxRedirects } = this.limits;
    const controller = new AbortController();
    const deadline = performance.now() + timeoutMs;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const timeout = new Promise<never>((_, reject) => {
      timer = setTimeout(() => {
        controller.abort();
        reject(extractionFailed());
      }, timeoutMs);
    });
    try {
      let url = new URL(source);
      for (let hop = 0; hop <= maxRedirects; hop++) {
        const page = await Promise.race([
          this.fetchPage(url, controller.signal, maxBytes),
          timeout,
        ]);
        if ('redirect' in page) {
          if (hop === maxRedirects || performance.now() >= deadline) break;
          url = new URL(page.redirect, url);
          continue;
        }
        const text = page.html ? this.htmlToText(page.content) : page.content;
        if (!text.trim() || performance.now() >= deadline) break;
        return text;
      }
    } catch (error) {
      if (error instanceof AppError) throw error;
    } finally {
      clearTimeout(timer);
    }
    throw extractionFailed();
  }
}
