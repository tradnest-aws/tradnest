import { test, expect } from "bun:test"

import { BUYER_TERMS_PATH, buyerTermsSections, buyerTermsTitle } from "../../data/buyer-terms"

import {
  isPlaceOrderEnabled,
  isRegisterEnabled,
  termsCheckboxIntent,
} from "./buyer-terms-consent"

test("Place order stays off until buyer terms are accepted", () => {
  expect(isPlaceOrderEnabled(true, false)).toBe(false)
  expect(isPlaceOrderEnabled(false, true)).toBe(false)
  expect(isPlaceOrderEnabled(true, true)).toBe(true)
})

test("Register stays off until buyer terms are accepted", () => {
  expect(isRegisterEnabled(true, false)).toBe(false)
  expect(isRegisterEnabled(false, true)).toBe(false)
  expect(isRegisterEnabled(true, true)).toBe(true)
})

test("checkbox opens terms until they have been viewed", () => {
  expect(termsCheckboxIntent(false, false)).toBe("open")
  expect(termsCheckboxIntent(false, true)).toBe("accept")
  expect(termsCheckboxIntent(true, true)).toBe("clear")
})

test("buyer terms page publishes the uploaded תקנון", () => {
  expect(BUYER_TERMS_PATH).toBe("/terms")
  expect(buyerTermsTitle).toContain("תקנון")
  expect(buyerTermsSections).toHaveLength(11)
  expect(buyerTermsSections[3].paragraphs.join(" ")).toContain("תיבת ההסכמה")
})
