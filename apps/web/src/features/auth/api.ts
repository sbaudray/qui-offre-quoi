import type { AuthFamilySummaryDto, AuthMeDto, AuthUserDto } from '@qui-offre-quoi/shared';

export interface VerifyMagicLinkResponse {
  user: AuthUserDto;
  needsProfileSetup: boolean;
  families: AuthFamilySummaryDto[];
}

const jsonHeaders = { 'Content-Type': 'application/json' };

export async function requestMagicLink(email: string): Promise<void> {
  const response = await fetch('/api/auth/magic-link', {
    method: 'POST',
    credentials: 'include',
    headers: jsonHeaders,
    body: JSON.stringify({ email }),
  });

  if (!response.ok) {
    throw new Error('MAGIC_LINK_REQUEST_FAILED');
  }
}

export async function verifyMagicLink(token: string): Promise<VerifyMagicLinkResponse> {
  const response = await fetch('/api/auth/magic-link/verify', {
    method: 'POST',
    credentials: 'include',
    headers: jsonHeaders,
    body: JSON.stringify({ token }),
  });

  if (!response.ok) {
    throw new Error('MAGIC_LINK_INVALID');
  }

  return (await response.json()) as VerifyMagicLinkResponse;
}

export async function fetchMe(): Promise<AuthMeDto | null> {
  const response = await fetch('/api/auth/me', { credentials: 'include' });

  if (response.status === 401) {
    return null;
  }

  if (!response.ok) {
    throw new Error('AUTH_ME_FAILED');
  }

  const data = (await response.json()) as AuthMeDto;

  if (!data?.user || typeof data.user.id !== 'string' || !Array.isArray(data.families)) {
    throw new Error('AUTH_ME_INVALID');
  }

  return data;
}

export async function updateProfile(displayName: string): Promise<AuthUserDto> {
  const response = await fetch('/api/auth/me', {
    method: 'PATCH',
    credentials: 'include',
    headers: jsonHeaders,
    body: JSON.stringify({ displayName }),
  });

  if (!response.ok) {
    throw new Error('PROFILE_UPDATE_FAILED');
  }

  const data = (await response.json()) as { user: AuthUserDto };

  return data.user;
}

export async function logout(): Promise<void> {
  const response = await fetch('/api/auth/logout', {
    method: 'POST',
    credentials: 'include',
  });

  if (!response.ok) {
    throw new Error('LOGOUT_FAILED');
  }
}
