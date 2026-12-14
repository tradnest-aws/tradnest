import { SupplierDirectory } from "@/components/marketplace/SupplierDirectory"
import { loadMarketplace } from "@/lib/catalog/load-market"
import { getStorefrontLanguage } from "@/lib/i18n/language-cookie"
import type { Metadata } from "next"

export const metadata: Metadata = {
  title: "ספריית הספקים",
  description: "ספקים מאומתים ב-AZTrade",
}

export default async function SellersPage({
  params,
}: {
  params: Promise<{ locale: string }>
}) {
  const { locale } = await params
  const language = await getStorefrontLanguage()
  const market = await loadMarketplace(locale, language)

  return (
    <main>
      <SupplierDirectory
        suppliers={market.suppliers}
        categories={market.categories}
        language={language}
      />
    </main>
  )
}
