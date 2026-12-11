import { render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import App from './App';

describe('App', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('renders the French application header and a styled action button', () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({ status: 'ok', db: 'up' }),
      }),
    );

    render(<App />);

    expect(screen.getByRole('heading', { name: 'Qui Offre Quoi ?' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Se connecter' })).toBeInTheDocument();
  });

  it('reports the API as available once the health check succeeds', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({ status: 'ok', db: 'up' }),
      }),
    );

    render(<App />);

    expect(await screen.findByText('Service disponible')).toBeInTheDocument();
  });
});
