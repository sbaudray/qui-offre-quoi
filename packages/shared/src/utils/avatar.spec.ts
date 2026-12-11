import { describe, expect, it } from 'vitest';

import { avatarPalette, getAvatarColor } from './avatar';

describe('avatarPalette', () => {
  it('contains only lowercase hex colors', () => {
    expect(avatarPalette.length).toBeGreaterThan(0);

    for (const color of avatarPalette) {
      expect(color).toMatch(/^#[0-9a-f]{6}$/);
    }
  });
});

describe('getAvatarColor', () => {
  it('returns a color from the palette', () => {
    expect(avatarPalette).toContain(getAvatarColor('Sophie'));
  });

  it('is deterministic for the same display name', () => {
    expect(getAvatarColor('Sophie')).toBe(getAvatarColor('Sophie'));
  });

  it('ignores surrounding whitespace and casing', () => {
    expect(getAvatarColor('  SOPHIE  ')).toBe(getAvatarColor('sophie'));
  });

  it('returns a stable color across the palette for known display names', () => {
    const names = ['Sophie', 'Lucas', 'Emma', 'Noah', 'Chloé', 'Gabriel'];

    for (const name of names) {
      const color = getAvatarColor(name);
      expect(avatarPalette).toContain(color);
      expect(getAvatarColor(name)).toBe(color);
    }
  });
});
