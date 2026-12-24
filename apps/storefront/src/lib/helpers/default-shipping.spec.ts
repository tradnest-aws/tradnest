import { test, expect } from 'bun:test';

import { shippingOptionIdsToApply } from './default-shipping';

test('picks one option per seller that has none applied', () => {
  expect(
    shippingOptionIdsToApply(
      [
        { id: 'so_a1', seller_id: 'sel_a' },
        { id: 'so_a2', seller_id: 'sel_a' },
        { id: 'so_b1', seller_id: 'sel_b' }
      ],
      []
    )
  ).toEqual(['so_a1', 'so_b1']);
});

test('skips a seller that already has a method on the cart', () => {
  expect(
    shippingOptionIdsToApply(
      [
        { id: 'so_a1', seller_id: 'sel_a' },
        { id: 'so_b1', seller_id: 'sel_b' }
      ],
      ['so_a1']
    )
  ).toEqual(['so_b1']);
});

test('falls back to the first option when seller ids are missing', () => {
  expect(shippingOptionIdsToApply([{ id: 'so_plain' }], [])).toEqual(['so_plain']);
});

test('does not add another option when a method is already on the cart', () => {
  expect(
    shippingOptionIdsToApply([{ id: 'so_plain' }, { id: 'so_other' }], ['so_applied'])
  ).toEqual([]);
});
