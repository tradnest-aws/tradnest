"use client"

import { createContext, PropsWithChildren, useContext } from "react"

import type { StorefrontLanguage } from "@/lib/i18n/language"

type SessionContextValue = {
  isLoggedIn: boolean
  businessConnected: boolean
  language: StorefrontLanguage
}

const SessionContext = createContext<SessionContextValue>({
  isLoggedIn: false,
  businessConnected: false,
  language: "he",
})

export function SessionProvider({
  isLoggedIn,
  businessConnected = false,
  language = "he",
  children,
}: PropsWithChildren<{
  isLoggedIn: boolean
  businessConnected?: boolean
  language?: StorefrontLanguage
}>) {
  return (
    <SessionContext.Provider value={{ isLoggedIn, businessConnected, language }}>
      {children}
    </SessionContext.Provider>
  )
}

export const useSession = () => useContext(SessionContext)
