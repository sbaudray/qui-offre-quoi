import type { AuthFamilySummaryDto } from '@qui-offre-quoi/shared';

export const LAST_FAMILY_STORAGE_KEY = 'qoq_last_family_id';

/**
 * Where to send a freshly authenticated user: their last active family when it
 * still exists, otherwise their first family, or family creation when they have none.
 */
export function getPostAuthPath(families: AuthFamilySummaryDto[]): string {
  const lastFamilyId = readLastFamilyId();
  const family = families.find((candidate) => candidate.id === lastFamilyId) ?? families[0];

  return family ? `/f/${family.id}/ma-liste` : '/familles/nouvelle';
}

function readLastFamilyId(): string | null {
  try {
    return window.localStorage.getItem(LAST_FAMILY_STORAGE_KEY);
  } catch {
    return null;
  }
}
