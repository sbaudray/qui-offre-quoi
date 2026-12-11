import {
  type CanActivate,
  type ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';

import type { UserRecord } from './auth.repository.js';
import { AuthService } from './auth.service.js';
import { SESSION_COOKIE_NAME } from './auth.cookies.js';

export interface AuthenticatedRequest {
  cookies?: Record<string, string | undefined>;
  user?: UserRecord;
  sessionId?: string;
}

export function unauthenticated(): UnauthorizedException {
  return new UnauthorizedException({
    code: 'UNAUTHENTICATED',
    message: 'Authentication required',
  });
}

@Injectable()
export class AuthGuard implements CanActivate {
  constructor(private readonly authService: AuthService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const rawToken = request.cookies?.[SESSION_COOKIE_NAME];

    if (typeof rawToken !== 'string' || rawToken.length === 0) {
      throw unauthenticated();
    }

    const session = await this.authService.authenticateSession(rawToken);

    if (!session) {
      throw unauthenticated();
    }

    request.user = session.user;
    request.sessionId = session.sessionId;

    return true;
  }
}
