import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import App from '@/App';

function jsonResponse(body: unknown, status = 200) {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: async () => body,
  };
}

function stubFetch(handler: (url: string, init?: RequestInit) => unknown) {
  const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    return handler(String(input), init);
  });
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

function currentPath(): string {
  return `${window.location.pathname}${window.location.search}`;
}

const sophie = {
  id: 'user-sophie',
  email: 'sophie@example.com',
  displayName: 'Sophie',
  needsProfileSetup: false,
};

describe('authentication flows', () => {
  beforeEach(() => {
    localStorage.clear();
    window.history.pushState({}, '', '/');
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('requests a magic link with a normalized email and confirms sending', async () => {
    const fetchMock = stubFetch((url) => {
      if (url === '/api/auth/me') {
        return jsonResponse({}, 401);
      }
      if (url === '/api/auth/magic-link') {
        return jsonResponse({ sent: true });
      }
      throw new Error(`Unexpected fetch ${url}`);
    });

    window.history.pushState({}, '', '/connexion');
    render(<App />);

    fireEvent.change(await screen.findByLabelText('Adresse e-mail'), {
      target: { value: '  Sophie@Example.COM  ' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Envoyer mon lien de connexion' }));

    expect(await screen.findByText('Vérifiez votre boîte mail...')).toBeInTheDocument();

    const magicLinkCall = fetchMock.mock.calls.find(([url]) => url === '/api/auth/magic-link');
    expect(magicLinkCall).toBeDefined();
    expect(magicLinkCall?.[1]?.method).toBe('POST');
    expect(JSON.parse(String(magicLinkCall?.[1]?.body))).toEqual({
      email: 'sophie@example.com',
    });
  });

  it('consumes the token via POST, prompts for a display name, then redirects to family creation', async () => {
    const fetchMock = stubFetch((url, init) => {
      if (url === '/api/auth/me' && init?.method === 'PATCH') {
        return jsonResponse({ user: sophie });
      }
      if (url === '/api/auth/me') {
        return jsonResponse({}, 401);
      }
      if (url === '/api/auth/magic-link/verify' && init?.method === 'POST') {
        return jsonResponse({
          user: { ...sophie, displayName: 'sophie', needsProfileSetup: true },
          needsProfileSetup: true,
          families: [],
        });
      }
      throw new Error(`Unexpected fetch ${url} ${init?.method ?? 'GET'}`);
    });

    window.history.pushState({}, '', '/auth/verify?token=raw-token');
    render(<App />);

    fireEvent.change(await screen.findByLabelText('Prénom / Pseudo'), {
      target: { value: 'Sophie' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Enregistrer' }));

    await waitFor(() => {
      expect(currentPath()).toBe('/familles/nouvelle');
    });
    expect(await screen.findByRole('heading', { name: 'Créer un groupe familial' })).toBeInTheDocument();

    const verifyCall = fetchMock.mock.calls.find(
      ([url]) => url === '/api/auth/magic-link/verify',
    );
    expect(verifyCall?.[1]?.method).toBe('POST');
    expect(JSON.parse(String(verifyCall?.[1]?.body))).toEqual({ token: 'raw-token' });

    const profileCall = fetchMock.mock.calls.find(
      ([url, init]) => url === '/api/auth/me' && init?.method === 'PATCH',
    );
    expect(JSON.parse(String(profileCall?.[1]?.body))).toEqual({ displayName: 'Sophie' });
  });

  it('redirects unauthenticated visitors from protected routes to the login page', async () => {
    stubFetch((url) => {
      if (url === '/api/auth/me') {
        return jsonResponse({}, 401);
      }
      throw new Error(`Unexpected fetch ${url}`);
    });

    window.history.pushState({}, '', '/f/family-1/ma-liste');
    render(<App />);

    expect(await screen.findByRole('heading', { name: 'Connexion' })).toBeInTheDocument();
    expect(currentPath()).toBe('/connexion');
  });

  it('keeps prompting for profile setup on refresh via GET /api/auth/me', async () => {
    const fetchMock = stubFetch((url) => {
      if (url === '/api/auth/me') {
        return jsonResponse({
          user: { ...sophie, displayName: 'sophie', needsProfileSetup: true },
          families: [],
        });
      }
      throw new Error(`Unexpected fetch ${url}`);
    });

    window.history.pushState({}, '', '/auth/verify');
    render(<App />);

    expect(await screen.findByLabelText('Prénom / Pseudo')).toBeInTheDocument();
    expect(
      fetchMock.mock.calls.some(([url]) => url === '/api/auth/magic-link/verify'),
    ).toBe(false);
  });

  it('redirects to the last active family after verification', async () => {
    localStorage.setItem('qoq_last_family_id', 'family-b');
    stubFetch((url, init) => {
      if (url === '/api/auth/me') {
        return jsonResponse({}, 401);
      }
      if (url === '/api/auth/magic-link/verify' && init?.method === 'POST') {
        return jsonResponse({
          user: sophie,
          needsProfileSetup: false,
          families: [
            {
              id: 'family-a',
              name: 'Famille A',
              role: 'admin',
              joinedAt: '2026-01-01T00:00:00.000Z',
            },
            {
              id: 'family-b',
              name: 'Famille B',
              role: 'member',
              joinedAt: '2026-01-02T00:00:00.000Z',
            },
          ],
        });
      }
      throw new Error(`Unexpected fetch ${url}`);
    });

    window.history.pushState({}, '', '/auth/verify?token=raw-token');
    render(<App />);

    await waitFor(() => {
      expect(currentPath()).toBe('/f/family-b/ma-liste');
    });
  });

  it('logs out from the header and returns to the signed-out state', async () => {
    const fetchMock = stubFetch((url) => {
      if (url === '/api/auth/me') {
        return jsonResponse({ user: sophie, families: [] });
      }
      if (url === '/api/auth/logout') {
        return jsonResponse(undefined, 204);
      }
      if (url === '/api/health') {
        return jsonResponse({ status: 'ok', db: 'up' });
      }
      throw new Error(`Unexpected fetch ${url}`);
    });

    render(<App />);

    fireEvent.click(await screen.findByRole('button', { name: 'Se déconnecter' }));

    expect(await screen.findByRole('link', { name: 'Se connecter' })).toBeInTheDocument();
    expect(
      fetchMock.mock.calls.some(
        ([url, init]) => url === '/api/auth/logout' && init?.method === 'POST',
      ),
    ).toBe(true);
  });
});
