import { Injectable } from '@nestjs/common';
import { AppError, ErrorCode } from '../common/app-error.js';
import { updateProfileSchema } from './profile-input.js';
import type { UpdateProfileInput } from './user.model.js';
import { UserRepository } from './user.repository.js';

function validationError(fieldErrors: Record<string, string>): AppError {
  return new AppError(ErrorCode.VALIDATION_ERROR, '입력값을 확인해 주세요.', {
    fieldErrors,
  });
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
}
