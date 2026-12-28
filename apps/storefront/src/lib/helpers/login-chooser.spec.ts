import { expect, test } from "bun:test"

import { BUYER_LOGIN_PATH } from "./locale-path"
import {
  buyerLoginHref,
  resolveLoginChooserDestination,
  sessionRequiredLoginPath,
  shouldSkipLoginChooser,
} from "./login-chooser"

test("chooser stays on /login when there is no session gate", () => {
  expect(shouldSkipLoginChooser({})).toBe(false)
  expect(resolveLoginChooserDestination({})).toBeNull()
  expect(buyerLoginHref({})).toBe(BUYER_LOGIN_PATH)
})

test("sessionRequired skips the chooser and keeps the query on buyer login", () => {
  expect(sessionRequiredLoginPath).toBe("/login/buyer?sessionRequired=true")
  expect(
    resolveLoginChooserDestination({ sessionRequired: "true" })
  ).toBe("/login/buyer?sessionRequired=true")
})

test("sessionExpired skips the chooser and keeps the query on buyer login", () => {
  expect(
    resolveLoginChooserDestination({ sessionExpired: "true" })
  ).toBe("/login/buyer?sessionExpired=true")
})
