import { Injectable } from '@nestjs/common';
import { AppError, ErrorCode } from '@/common/app-error.js';
import { updateProfileSchema } from './profile-input.js';
import type { UpdateProfileInput } from './user.model.js';
import { AI_CONSENT_VERSION } from '@zest/shared';
import { UserRepository, type UserRow } from './user.repository.js';

function validationError(fieldErrors: Record<string, string>): AppError {
  return new AppError(ErrorCode.VALIDATION_ERROR, '입력값을 확인해 주세요.', {
    fieldErrors,
  });
}

export function hasValidAiConsent(
  user: Pick<UserRow, 'aiConsentAt' | 'aiConsentVersion'>,
): boolean {
  return (
    user.aiConsentAt !== null && user.aiConsentVersion === AI_CONSENT_VERSION
  );
}

export function assertAiConsent(user: UserRow | undefined) {
  if (!user || !hasValidAiConsent(user))
    throw new AppError(
      ErrorCode.AI_CONSENT_REQUIRED,
      'AI 기능을 사용하려면 이용 동의가 필요합니다.',
      { requiredVersion: AI_CONSENT_VERSION },
    );
}

@Injectable()
export class UserService {
  constructor(private repo: UserRepository) {}

  async getMe(userId: string) {
    const user = await this.repo.findActiveById(userId);
    if (!user)
      throw new AppError(ErrorCode.NOT_FOUND, '사용자를 찾을 수 없습니다.');
    return user;
  }

  getOAuthAccount(userId: string) {
    return this.repo.findOAuthAccount(userId);
  }

  async updateProfile(userId: string, input: UpdateProfileInput) {
    const result = updateProfileSchema.safeParse(input);
    if (!result.success)
      throw validationError(
        Object.fromEntries(
          result.error.issues.map(({ path, message }) => [
            String(path[0]),
            message,
          ]),
        ),
      );
    if (result.data.githubUsername !== undefined) {
      const account = await this.repo.findOAuthAccount(userId);
      if (account?.provider === 'GITHUB')
        throw validationError({
          githubUsername: 'GitHub 로그인 계정은 수정할 수 없어요.',
        });
    }
    const user = await this.repo.updateProfile(userId, result.data);
    if (!user)
      throw new AppError(ErrorCode.NOT_FOUND, '사용자를 찾을 수 없습니다.');
    return user;
  }

  grantAiConsent(userId: string, version: string) {
    if (version !== AI_CONSENT_VERSION)
      throw validationError({
        version: '동의 내용이 바뀌었어요. 새로고침 후 다시 확인해 주세요.',
      });
    return this.saveAiConsent(userId, {
      aiConsentAt: new Date(),
      aiConsentVersion: version,
    });
  }

  revokeAiConsent(userId: string) {
    return this.saveAiConsent(userId, {
      aiConsentAt: null,
      aiConsentVersion: null,
    });
  }

  private async saveAiConsent(
    userId: string,
    consent: Pick<UserRow, 'aiConsentAt' | 'aiConsentVersion'>,
  ) {
    const user = await this.repo.updateAiConsent(userId, consent);
    if (!user)
      throw new AppError(ErrorCode.NOT_FOUND, '사용자를 찾을 수 없습니다.');
    return user;
  }
}
