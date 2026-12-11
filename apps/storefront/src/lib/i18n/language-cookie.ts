import "server-only"

import { cookies } from "next/headers"

import { LANGUAGE_COOKIE, parseStorefrontLanguage } from "./language"

export const getStorefrontLanguage = async () => {
  const jar = await cookies()
  return parseStorefrontLanguage(jar.get(LANGUAGE_COOKIE)?.value)
}
