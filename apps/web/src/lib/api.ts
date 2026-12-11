import { healthResponseSchema, type HealthResponse } from '@qui-offre-quoi/shared';

export async function fetchHealth(): Promise<HealthResponse> {
  const response = await fetch('/api/health', { credentials: 'include' });

  if (!response.ok) {
    throw new Error(`API health check failed with status ${response.status}`);
  }

  return healthResponseSchema.parse(await response.json());
}
