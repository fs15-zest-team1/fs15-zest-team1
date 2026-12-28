import { randomBytes } from 'node:crypto';
import {
  Controller,
  Get,
  Header,
  HttpCode,
  Logger,
  NotFoundException,
  Param,
  Post,
  Query,
  Req,
  Res,
  UnauthorizedException,
} from '@nestjs/common';
import type { CookieOptions, Request, Response } from 'express';
import { Public } from '../common/auth/auth.decorators.js';
import { env } from '../env.js';
import {
  ACCESS_TOKEN_SECONDS,
  AuthService,
  EmailInUseError,
  REFRESH_TOKEN_MS,
} from './auth.service.js';
import { oauthProviders } from './oauth-providers.js';

const REFRESH_COOKIE = 'zest_rt';
const STATE_COOKIE = 'zest_oauth_state';

const cookieOptions: CookieOptions = {
  httpOnly: true,
  secure: env.NODE_ENV === 'production',
  sameSite: 'lax',
  path: '/auth',
};

function setRefreshCookie(res: Response, token: string): void {
  res.cookie(REFRESH_COOKIE, token, {
    ...cookieOptions,
    maxAge: REFRESH_TOKEN_MS,
  });
}

function readCookie(req: Request, name: string): string | undefined {
  const pair = req.headers.cookie
    ?.split('; ')
    .find((cookie) => cookie.startsWith(`${name}=`));
  return pair?.slice(name.length + 1);
}

function safeReturnTo(value: unknown): string {
  if (typeof value !== 'string' || !value.startsWith('/')) return '';
  if (!URL.canParse(value, env.WEB_URL)) return '';
  const url = new URL(value, env.WEB_URL);
  if (url.origin !== new URL(env.WEB_URL).origin) return '';
  const path = url.pathname + url.search + url.hash;
  return path.startsWith('//') ? '' : path;
}

function getProvider(name: string) {
  if (name !== 'google' && name !== 'github') throw new NotFoundException();
  return oauthProviders[name];
}

@Public()
@Controller('auth')
export class AuthController {
  private readonly logger = new Logger(AuthController.name);

  constructor(private readonly auth: AuthService) {}

  @Get(':provider')
  start(
    @Param('provider') name: string,
    @Query('returnTo') returnTo: unknown,
    @Res() res: Response,
  ) {
    const provider = getProvider(name);
    const state = randomBytes(32).toString('base64url');
    const path = Buffer.from(safeReturnTo(returnTo)).toString('base64url');
    res.cookie(STATE_COOKIE, `${state}.${path}`, {
      ...cookieOptions,
      maxAge: 10 * 60 * 1000,
    });
    res.redirect(provider.authorizeUrl(state));
  }

  @Get(':provider/callback')
  async callback(
    @Param('provider') name: string,
    @Query('code') code: unknown,
    @Query('state') state: unknown,
    @Req() req: Request,
    @Res() res: Response,
  ) {
    const provider = getProvider(name);
    const [savedState, path = ''] =
      readCookie(req, STATE_COOKIE)?.split('.') ?? [];
    const returnTo = safeReturnTo(Buffer.from(path, 'base64url').toString());
    res.clearCookie(STATE_COOKIE, cookieOptions);

    try {
      if (!savedState || state !== savedState || typeof code !== 'string')
        throw new Error('로그인이 취소됐거나 state가 일치하지 않습니다.');
      const profile = await provider.fetchProfile(code);
      const { user, refreshToken } = await this.auth.login(
        profile,
        req.headers['user-agent'],
      );
      setRefreshCookie(res, refreshToken);
      const home = user.role === 'ADMIN' ? '/admin' : '/applications';
      res.redirect(new URL(returnTo || home, env.WEB_URL).href);
    } catch (error) {
      const reason = error instanceof Error ? error.name : 'UnknownError';
      this.logger.warn(`${name} 로그인 실패: ${reason}`);
      const url = new URL('/login', env.WEB_URL);
      url.searchParams.set(
        'error',
        error instanceof EmailInUseError ? 'EMAIL_IN_USE' : 'OAUTH_FAILED',
      );
      if (returnTo) url.searchParams.set('returnTo', returnTo);
      res.redirect(url.href);
    }
  }

  @Post('refresh')
  @HttpCode(200)
  @Header('Cache-Control', 'no-store')
  async refresh(
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    const token = readCookie(req, REFRESH_COOKIE);
    const result = token
      ? await this.auth.refresh(token, req.headers['user-agent'])
      : null;
    if (!result) {
      res.clearCookie(REFRESH_COOKIE, cookieOptions);
      throw new UnauthorizedException({
        code: 'UNAUTHENTICATED',
        message: '로그인이 필요합니다',
      });
    }
    setRefreshCookie(res, result.refreshToken);
    return { accessToken: result.accessToken, expiresIn: ACCESS_TOKEN_SECONDS };
  }

  @Post('logout')
  @HttpCode(204)
  async logout(
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<void> {
    const token = readCookie(req, REFRESH_COOKIE);
    if (token) await this.auth.logout(token);
    res.clearCookie(REFRESH_COOKIE, cookieOptions);
  }
}
