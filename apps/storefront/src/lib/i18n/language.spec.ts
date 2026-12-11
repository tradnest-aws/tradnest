import { expect, test } from "bun:test"

import {
  htmlLanguage,
  isRtlLanguage,
  parseStorefrontLanguage,
} from "./language"

test("Hebrew is the default storefront language", () => {
  expect(parseStorefrontLanguage(undefined)).toBe("he")
  expect(parseStorefrontLanguage("nope")).toBe("he")
  expect(parseStorefrontLanguage("he")).toBe("he")
})

test("English and Arabic are accepted and Hebrew and Arabic stay RTL", () => {
  expect(parseStorefrontLanguage("en")).toBe("en")
  expect(parseStorefrontLanguage("ar")).toBe("ar")
  expect(isRtlLanguage("he")).toBe(true)
  expect(isRtlLanguage("ar")).toBe(true)
  expect(isRtlLanguage("en")).toBe(false)
  expect(htmlLanguage("he")).toBe("he-IL")
  expect(htmlLanguage("en")).toBe("en")
  expect(htmlLanguage("ar")).toBe("ar")
})
