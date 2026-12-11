import { expect, test } from "bun:test"

import { hasConnectedBusinessAccount } from "./business-account"

test("wholesale prices stay locked until a business name is on the account", () => {
  expect(hasConnectedBusinessAccount(null)).toBe(false)
  expect(hasConnectedBusinessAccount({ company_name: "  " })).toBe(false)
  expect(hasConnectedBusinessAccount({ company_name: "חנות לדוגמה" })).toBe(true)
})
