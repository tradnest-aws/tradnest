import { describe, expect, test } from "vitest"

import { variantListPrice } from "../variant-list-price"

describe("variant list price", () => {
  test("returns the ils offer price", () => {
    expect(
      variantListPrice({
        offers: [
          {
            prices: [
              { amount: 12, currency_code: "usd" },
              { amount: 40, currency_code: "ils" },
            ],
          },
        ],
      }),
    ).toEqual({ amount: 40, currency_code: "ils" })
  })

  test("returns null when the variant has no offer price", () => {
    expect(variantListPrice({ offers: [] })).toBeNull()
    expect(variantListPrice({})).toBeNull()
  })
})
