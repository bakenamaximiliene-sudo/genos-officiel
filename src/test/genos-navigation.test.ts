import { describe, expect, it } from 'vitest';
import { GENOS_NAVIGATION } from '@/lib/genos-navigation';

describe('GENOS navigation', () => {
  it('opens the Studio from the central plus action', () => {
    const create = GENOS_NAVIGATION.find(item => item.symbol === 'plus');
    expect(create?.href).toBe('/studio');
    expect(GENOS_NAVIGATION[2]).toBe(create);
  });
});