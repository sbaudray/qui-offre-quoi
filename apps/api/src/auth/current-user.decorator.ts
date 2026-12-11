import { createParamDecorator, type ExecutionContext } from '@nestjs/common';

import type { UserRecord } from './auth.repository.js';
import { unauthenticated, type AuthenticatedRequest } from './auth.guard.js';

export const CurrentUser = createParamDecorator(
  (_data: unknown, context: ExecutionContext): UserRecord => {
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();

    if (!request.user) {
      throw unauthenticated();
    }

    return request.user;
  },
);
