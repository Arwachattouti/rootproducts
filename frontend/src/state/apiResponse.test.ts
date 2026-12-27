import { describe, expect, it } from 'vitest';
import { unwrapItem } from './apiResponse';

describe('unwrapItem', () => {
  it('returns an API item wrapped in data', () => {
    const product = { _id: 'p-1', name: 'Huile' };
    const response = { success: true, data: product };
    expect(unwrapItem<typeof product>(response)).toEqual(product);
  });

  it('keeps an unwrapped item unchanged', () => {
    const product = { _id: 'p-1', name: 'Huile' };
    expect(unwrapItem(product)).toEqual(product);
  });

  it('returns null for an explicit empty data envelope', () => {
    expect(unwrapItem({ data: null })).toBeNull();
  });
});
