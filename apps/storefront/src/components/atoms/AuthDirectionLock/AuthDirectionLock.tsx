"use client"

import { useEffect } from "react"

const languageFromCookie = () => {
  const match = document.cookie.match(/(?:^|; )aztrade_lang=([^;]*)/)
  const value = decodeURIComponent(match?.[1] ?? "he")
  if (value === "en") return { lang: "en", dir: "ltr" }
  if (value === "ar") return { lang: "ar", dir: "rtl" }
  return { lang: "he-IL", dir: "rtl" }
}

/** Sign-in and sign-up stay on the existing Hebrew RTL screens. */
export function AuthDirectionLock() {
  useEffect(() => {
    const html = document.documentElement
    const body = document.body
    html.lang = "he-IL"
    html.dir = "rtl"
    body.dir = "rtl"
    return () => {
      const next = languageFromCookie()
      html.lang = next.lang
      html.dir = next.dir
      body.dir = next.dir
    }
  }, [])

  return null
}
