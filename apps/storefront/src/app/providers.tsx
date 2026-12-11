"use client"

import { CartProvider, SessionProvider } from "@/components/providers"
import type { StorefrontLanguage } from "@/lib/i18n/language"
import { Cart } from "@/types/cart"
import type React from "react"

import { PropsWithChildren } from "react"

interface ProvidersProps extends PropsWithChildren {
  cart: Cart | null
  isLoggedIn: boolean
  businessConnected?: boolean
  language?: StorefrontLanguage
}

export function Providers({
  children,
  cart,
  isLoggedIn,
  businessConnected = false,
  language = "he",
}: ProvidersProps) {
  return (
    <SessionProvider
      isLoggedIn={isLoggedIn}
      businessConnected={businessConnected}
      language={language}
    >
      <CartProvider cart={cart}>{children}</CartProvider>
    </SessionProvider>
  )
}
