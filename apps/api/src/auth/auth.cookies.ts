import { SESSION_TTL_MS } from './auth.tokens.js';

export const SESSION_COOKIE_NAME = 'qoq_session';

export interface SessionCookieOptions {
  httpOnly: boolean;
  sameSite: 'lax';
  path: string;
  secure: boolean;
  maxAge: number;
}

export function sessionCookieOptions(nodeEnv: string): SessionCookieOptions {
  return {
    httpOnly: true,
    sameSite: 'lax',
    path: '/',
    secure: nodeEnv === 'production',
    maxAge: SESSION_TTL_MS,
  };
}
