import { test, expect } from "bun:test"

import {
  israelProducts,
  israelSellerEmailByCategory,
  israelSellers,
} from "./seed-israel-catalog"

test("seeds six vendors with 5–8 products each", () => {
  expect(israelSellers).toHaveLength(6)

  const counts = new Map<string, number>()
  for (const product of israelProducts) {
    const email = israelSellerEmailByCategory[product.category]
    expect(email).toBeTruthy()
    counts.set(email, (counts.get(email) ?? 0) + 1)
  }

  expect(counts.size).toBe(6)
  for (const seller of israelSellers) {
    const count = counts.get(seller.email) ?? 0
    expect(count).toBeGreaterThanOrEqual(5)
    expect(count).toBeLessThanOrEqual(8)
  }
})
