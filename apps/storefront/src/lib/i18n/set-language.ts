"use server"

import { cookies } from "next/headers"

import {
  LANGUAGE_COOKIE,
  parseStorefrontLanguage,
  type StorefrontLanguage,
} from "./language"

export async function setStorefrontLanguage(language: StorefrontLanguage) {
  const jar = await cookies()
  jar.set(LANGUAGE_COOKIE, parseStorefrontLanguage(language), {
    path: "/",
    maxAge: 60 * 60 * 24 * 365,
    sameSite: "lax",
  })
}
