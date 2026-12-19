import { describe, expect, test } from "vitest"

import { hasSingleStore } from "../../common/single-store"

describe("admin product store assignment", () => {
  test("rejects a product with no store", () => {
    expect(hasSingleStore([])).toBe(false)
    expect(hasSingleStore(undefined)).toBe(false)
  })

  test("rejects a product assigned to more than one store", () => {
    expect(hasSingleStore(["sel_1", "sel_2"])).toBe(false)
  })

  test("accepts a product assigned to one store", () => {
    expect(hasSingleStore(["sel_1"])).toBe(true)
  })
})
