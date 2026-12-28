import { expect, test } from "bun:test"

import { DEFAULT_OFFER_STOCK, getOfferStock, type StoreOffer } from "./buybox"

test("hidden inventory shows 100 when the API reports zero stock", () => {
  expect(
    getOfferStock({ manage_inventory: false, inventory_quantity: 0 } as StoreOffer)
  ).toBe(DEFAULT_OFFER_STOCK)
  expect(getOfferStock({ inventory_quantity: 0 } as StoreOffer)).toBe(
    DEFAULT_OFFER_STOCK
  )
})

test("managed inventory keeps a true zero", () => {
  expect(
    getOfferStock({ manage_inventory: true, inventory_quantity: 0 } as StoreOffer)
  ).toBe(0)
  expect(
    getOfferStock({ manage_inventory: true, inventory_quantity: 7 } as StoreOffer)
  ).toBe(7)
})
