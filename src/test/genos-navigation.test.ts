import { describe, expect, it } from 'vitest';
import { GENOS_NAVIGATION } from '@/lib/genos-navigation';

describe('GENOS navigation', () => {
  it('opens the Studio from the central plus action', () => {
    const create = GENOS_NAVIGATION.find(item => item.symbol === 'plus');
    expect(create?.href).toBe('/studio');
    expect(GENOS_NAVIGATION[2]).toBe(create);
  });

  it('replaces discovery with the Shorts destination', () => {
    const shorts = GENOS_NAVIGATION.find(item => item.symbol === 'shorts');
    expect(shorts?.label).toBe('Shorts');
    expect(shorts?.href).toBe('/shorts');
    expect(GENOS_NAVIGATION).toHaveLength(5);
  });
});