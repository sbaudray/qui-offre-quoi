export const avatarPalette = [
  '#e11d48',
  '#db2777',
  '#c026d3',
  '#9333ea',
  '#7c3aed',
  '#4f46e5',
  '#2563eb',
  '#0284c7',
  '#0891b2',
  '#0d9488',
  '#059669',
  '#65a30d',
] as const;

/**
 * Deterministically maps a display name to a color from the shared palette.
 * Casing and surrounding whitespace are ignored so the same person keeps the
 * same avatar color across sessions and devices.
 */
export function getAvatarColor(displayName: string): string {
  const normalized = displayName.trim().toLowerCase();
  let hash = 2166136261;

  for (let index = 0; index < normalized.length; index += 1) {
    hash ^= normalized.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }

  const paletteIndex = (hash >>> 0) % avatarPalette.length;
  return avatarPalette[paletteIndex] ?? avatarPalette[0];
}
