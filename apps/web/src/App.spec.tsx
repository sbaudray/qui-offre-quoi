import { render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import App from './App';

function stubFetch() {
  vi.stubGlobal(
    'fetch',
    vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);

      if (url === '/api/auth/me') {
        return { ok: false, status: 401, json: async () => ({}) };
      }

      if (url === '/api/health') {
        return { ok: true, status: 200, json: async () => ({ status: 'ok', db: 'up' }) };
      }

      throw new Error(`Unexpected fetch ${url}`);
    }),
  );
}

describe('App', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    window.history.pushState({}, '', '/');
  });

  it('renders the French application header and a login action', async () => {
    stubFetch();

    render(<App />);

    expect(screen.getByRole('heading', { name: 'Qui Offre Quoi ?' })).toBeInTheDocument();
    expect(await screen.findByRole('link', { name: 'Se connecter' })).toBeInTheDocument();
  });

  it('reports the API as available once the health check succeeds', async () => {
    stubFetch();

    render(<App />);

    expect(await screen.findByText('Service disponible')).toBeInTheDocument();
  });
});
