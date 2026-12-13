import type { ReactNode } from "react"

import { MarketHeader } from "@/components/marketplace/MarketChrome"
import "@/components/marketplace/marketplace.css"
import { buildTradeCategories } from "@/lib/catalog/category-labels"
import { retrieveCustomer } from "@/lib/data/customer"
import { hasConnectedBusinessAccount } from "@/lib/helpers/business-account"
import { isRtlLanguage } from "@/lib/i18n/language"
import { getStorefrontLanguage } from "@/lib/i18n/language-cookie"

export async function AuthChrome({
  locale,
  children,
}: {
  locale: string
  children: ReactNode
}) {
  const [user, language] = await Promise.all([
    retrieveCustomer().catch(() => null),
    getStorefrontLanguage(),
  ])

  return (
    <>
      <div className={isRtlLanguage(language) ? "az-market rtl" : "az-market"}>
        <MarketHeader
          language={language}
          locale={locale}
          isLoggedIn={Boolean(user)}
          businessConnected={hasConnectedBusinessAccount(user)}
          categories={buildTradeCategories(language)}
        />
      </div>
      <div dir="rtl" lang="he-IL">
        {children}
      </div>
    </>
  )
}
