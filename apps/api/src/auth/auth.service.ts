import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { DrizzleQueryError } from 'drizzle-orm';
import { env } from '../env.js';
import type { UserRow } from '../user/user.repository.js';
import {
  AuthRepository,
  type AuthTransaction,
  type RefreshTokenRow,
} from './auth.repository.js';
import type { OAuthProfile } from './oauth-providers.js';

export const ACCESS_TOKEN_SECONDS = 15 * 60;
export const REFRESH_TOKEN_MS = 14 * 24 * 60 * 60 * 1000;
// 갱신 응답을 받기 전에 새로고침하면 옛 토큰이 한 번 더 온다. 그동안은 탈취로 보지 않는다.
const REUSE_GRACE_MS = 10 * 1000;

const adminEmails = env.ADMIN_EMAILS.split(',')
  .map((email) => email.trim().toLowerCase())
  .filter(Boolean);

const hashToken = (token: string) =>
  createHash('sha256').update(token).digest('hex');

export class EmailInUseError extends Error {}

const isUniqueViolation = (error: unknown) =>
  error instanceof DrizzleQueryError &&
  (error.cause as { code?: string } | undefined)?.code === '23505';

@Injectable()
export class AuthService {
  constructor(
    private readonly repo: AuthRepository,
    private readonly jwt: JwtService,
  ) {}

  async login(
    profile: OAuthProfile,
    userAgent?: string,
  ): Promise<{ user: UserRow; refreshToken: string }> {
    try {
      return await this.tryLogin(profile, userAgent);
    } catch (error) {
      // 동시에 처음 로그인한 다른 요청이 먼저 회원을 만들었으면 다시 조회해 이어 간다.
      if (!isUniqueViolation(error)) throw error;
      return this.tryLogin(profile, userAgent);
    }
  }

  private tryLogin(
    profile: OAuthProfile,
    userAgent?: string,
  ): Promise<{ user: UserRow; refreshToken: string }> {
    return this.repo.transaction(async (tx) => {
      const user = await this.findOrCreateUser(tx, {
        ...profile,
        email: profile.email.toLowerCase(),
      });
      const { refreshToken } = await this.issueRefreshToken(
        tx,
        user.id,
        randomUUID(),
        userAgent,
      );
      return { user, refreshToken };
    });
  }

  refresh(
    token: string,
    userAgent?: string,
  ): Promise<{ accessToken: string; refreshToken: string } | null> {
    return this.repo.transaction(async (tx) => {
      const current = await this.repo.lockRefreshToken(tx, hashToken(token));
      if (!current) return null;
      const reused =
        current.revokedAt !== null && !(await this.isWithinGrace(tx, current));
      if (reused) {
        await this.repo.revokeFamily(tx, current.familyId);
        return null;
      }
      if (current.expiresAt <= new Date()) return null;
      const user = await this.repo.findActiveUser(tx, current.userId);
      if (!user) return null;

      const next = await this.issueRefreshToken(
        tx,
        user.id,
        current.familyId,
        userAgent,
      );
      if (!current.revokedAt)
        await this.repo.replaceRefreshToken(tx, current.id, next.id);
      const accessToken = await this.jwt.signAsync({
        sub: user.id,
        role: user.role,
      });
      return { accessToken, refreshToken: next.refreshToken };
    });
  }

  logout(token: string): Promise<void> {
    return this.repo.transaction(async (tx) => {
      const current = await this.repo.lockRefreshToken(tx, hashToken(token));
      if (current) await this.repo.revokeFamily(tx, current.familyId);
    });
  }

  private async isWithinGrace(
    tx: AuthTransaction,
    token: RefreshTokenRow,
  ): Promise<boolean> {
    return (
      token.replacedById !== null &&
      token.revokedAt !== null &&
      Date.now() - token.revokedAt.getTime() < REUSE_GRACE_MS &&
      (await this.repo.existsActiveInFamily(tx, token.familyId))
    );
  }

  private async findOrCreateUser(
    tx: AuthTransaction,
    profile: OAuthProfile,
  ): Promise<UserRow> {
    const existing = await this.repo.findUserByAccount(tx, profile);
    if (existing) {
      if (profile.providerUsername)
        await this.repo.updateProviderUsername(
          tx,
          existing.id,
          profile.providerUsername,
        );
      return existing;
    }
    if (await this.repo.existsActiveEmail(tx, profile.email))
      throw new EmailInUseError();
    const role = adminEmails.includes(profile.email) ? 'ADMIN' : 'USER';
    return this.repo.createUser(tx, profile, role);
  }

  private async issueRefreshToken(
    tx: AuthTransaction,
    userId: string,
    familyId: string,
    userAgent?: string,
  ): Promise<{ id: string; refreshToken: string }> {
    const refreshToken = randomBytes(32).toString('base64url');
    const id = await this.repo.insertRefreshToken(tx, {
      userId,
      familyId,
      tokenHash: hashToken(refreshToken),
      expiresAt: new Date(Date.now() + REFRESH_TOKEN_MS),
      userAgent: userAgent?.slice(0, 255),
    });
    return { id, refreshToken };
  }
}
