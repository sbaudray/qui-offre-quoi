import {
  BadRequestException,
  Body,
  Controller,
  Get,
  HttpCode,
  Patch,
  Post,
  Req,
  Res,
  UseGuards,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

import {
  displayNameSchema,
  magicLinkRequestSchema,
  verifyMagicLinkSchema,
} from '@qui-offre-quoi/shared';

import type { UserRecord } from './auth.repository.js';
import { AuthService, type AuthMeResult, type UpdateProfileResult } from './auth.service.js';
import {
  SESSION_COOKIE_NAME,
  sessionCookieOptions,
  type SessionCookieOptions,
} from './auth.cookies.js';
import { AuthGuard, type AuthenticatedRequest } from './auth.guard.js';
import { CurrentUser } from './current-user.decorator.js';

interface CookieResponse {
  cookie(name: string, value: string, options: SessionCookieOptions): void;
  clearCookie(name: string, options: { path: string }): void;
}

@Controller('auth')
export class AuthController {
  constructor(
    private readonly authService: AuthService,
    private readonly config: ConfigService,
  ) {}

  @Post('magic-link')
  @HttpCode(200)
  async requestMagicLink(@Body() body: unknown): Promise<{ sent: true }> {
    const parsed = magicLinkRequestSchema.safeParse(body);

    if (!parsed.success) {
      throw invalidRequest();
    }

    return this.authService.requestMagicLink(parsed.data.email);
  }

  @Post('magic-link/verify')
  @HttpCode(200)
  async verifyMagicLink(
    @Body() body: unknown,
    @Res({ passthrough: true }) response: CookieResponse,
  ): Promise<{ user: unknown; needsProfileSetup: boolean; families: unknown[] }> {
    const parsed = verifyMagicLinkSchema.safeParse(body);

    if (!parsed.success) {
      throw invalidRequest();
    }

    const result = await this.authService.verifyMagicLink(parsed.data.token);
    response.cookie(
      SESSION_COOKIE_NAME,
      result.sessionToken,
      sessionCookieOptions(this.nodeEnv()),
    );

    return {
      user: result.user,
      needsProfileSetup: result.needsProfileSetup,
      families: result.families,
    };
  }

  @Get('me')
  @UseGuards(AuthGuard)
  async getMe(@CurrentUser() user: UserRecord): Promise<AuthMeResult> {
    return this.authService.getMe(user.id);
  }

  @Patch('me')
  @UseGuards(AuthGuard)
  async updateMe(
    @CurrentUser() user: UserRecord,
    @Body() body: unknown,
  ): Promise<UpdateProfileResult> {
    const candidate =
      typeof body === 'object' && body !== null && 'displayName' in body
        ? body.displayName
        : undefined;
    const parsed = displayNameSchema.safeParse(candidate);

    if (!parsed.success) {
      throw invalidRequest();
    }

    return this.authService.updateProfile(user.id, parsed.data);
  }

  @Post('logout')
  @HttpCode(204)
  @UseGuards(AuthGuard)
  async logout(
    @Req() request: AuthenticatedRequest,
    @Res({ passthrough: true }) response: CookieResponse,
  ): Promise<void> {
    if (request.sessionId) {
      await this.authService.logout(request.sessionId);
    }

    response.clearCookie(SESSION_COOKIE_NAME, { path: '/' });
  }

  private nodeEnv(): string {
    return this.config.get<string>('NODE_ENV') ?? 'development';
  }
}

function invalidRequest(): BadRequestException {
  return new BadRequestException({
    code: 'INVALID_REQUEST',
    message: 'Invalid request',
  });
}
