import { test, expect } from "bun:test"

import { BUYER_TERMS_PATH, buyerTermsSections, buyerTermsTitle } from "../../data/buyer-terms"

import { isPlaceOrderEnabled } from "./buyer-terms-consent"

test("Place order stays off until buyer terms are accepted", () => {
  expect(isPlaceOrderEnabled(true, false)).toBe(false)
  expect(isPlaceOrderEnabled(false, true)).toBe(false)
  expect(isPlaceOrderEnabled(true, true)).toBe(true)
})

test("buyer terms page publishes the uploaded תקנון", () => {
  expect(BUYER_TERMS_PATH).toBe("/terms")
  expect(buyerTermsTitle).toContain("תקנון")
  expect(buyerTermsSections).toHaveLength(11)
  expect(buyerTermsSections[3].paragraphs.join(" ")).toContain("תיבת ההסכמה")
})
