import { test, expect } from 'bun:test'

import { shippingOptionIdsToApply, shippingPlanForCart } from './default-shipping'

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
  ).toEqual(['so_a1', 'so_b1'])
})

test('skips a seller that already has a method on the cart', () => {
  expect(
    shippingOptionIdsToApply(
      [
        { id: 'so_a1', seller_id: 'sel_a' },
        { id: 'so_b1', seller_id: 'sel_b' }
      ],
      ['so_a1']
    )
  ).toEqual(['so_b1'])
})

test('falls back to the first option when seller ids are missing', () => {
  expect(shippingOptionIdsToApply([{ id: 'so_plain' }], [])).toEqual(['so_plain'])
})

test('does not add another option when a method is already on the cart', () => {
  expect(
    shippingOptionIdsToApply([{ id: 'so_plain' }, { id: 'so_other' }], ['so_applied'])
  ).toEqual([])
})

test('picks the option whose profile matches the offer', () => {
  expect(
    shippingPlanForCart(
      [
        { id: 'so_mkt', seller_id: 'sel_a', shipping_profile_id: 'sp_mkt' },
        { id: 'so_offer', seller_id: 'sel_a', shipping_profile_id: 'sp_offer' }
      ],
      [],
      ['sp_offer']
    )
  ).toEqual({ apply: ['so_offer'], remove: [] })
})

test('replaces a method on the wrong shipping profile', () => {
  expect(
    shippingPlanForCart(
      [
        { id: 'so_mkt', seller_id: 'sel_a', shipping_profile_id: 'sp_mkt' },
        { id: 'so_offer', seller_id: 'sel_a', shipping_profile_id: 'sp_offer' }
      ],
      [{ id: 'casm_wrong', shipping_option_id: 'so_mkt' }],
      ['sp_offer']
    )
  ).toEqual({ apply: ['so_offer'], remove: ['casm_wrong'] })
})

test('does nothing when the applied method already matches the offer profile', () => {
  expect(
    shippingPlanForCart(
      [
        { id: 'so_mkt', seller_id: 'sel_a', shipping_profile_id: 'sp_mkt' },
        { id: 'so_offer', seller_id: 'sel_a', shipping_profile_id: 'sp_offer' }
      ],
      [{ id: 'casm_ok', shipping_option_id: 'so_offer' }],
      ['sp_offer']
    )
  ).toEqual({ apply: [], remove: [] })
})
