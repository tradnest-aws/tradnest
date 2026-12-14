import { CatalogBrowser } from "@/components/marketplace/CatalogBrowser"
import { headers } from "next/headers"
import type { Metadata } from "next"
import { listRegions } from "@/lib/data/regions"
import {
  buildHreflangAlternates,
  getStorefrontLocales,
} from "@/lib/helpers/hreflang"
import { getCopy } from "@/lib/i18n/copy"
import { getStorefrontLanguage } from "@/lib/i18n/language-cookie"
import { loadMarketplace } from "@/lib/catalog/load-market"

export const revalidate = 60

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>
}): Promise<Metadata> {
  const { locale } = await params
  const headersList = await headers()
  const host = headersList.get("host")
  const protocol = headersList.get("x-forwarded-proto") || "https"
  const baseUrl = process.env.NEXT_PUBLIC_BASE_URL || `${protocol}://${host}`

  let locales: string[] = []
  try {
    locales = getStorefrontLocales(await listRegions())
  } catch {
    locales = [locale]
  }

  const { canonical, languages } = buildHreflangAlternates({
    baseUrl,
    path: "/categories",
    locale,
    locales,
  })

  const title = getCopy(locale).allProducts
  const description = getCopy(locale).catalogDescription

  return {
    title,
    description,
    alternates: {
      canonical,
      languages,
    },
    robots: { index: true, follow: true },
    openGraph: {
      title: `${title} | ${process.env.NEXT_PUBLIC_SITE_NAME || "Storefront"}`,
      description,
      url: canonical,
      siteName: process.env.NEXT_PUBLIC_SITE_NAME || "Storefront",
      type: "website",
    },
  }
}

export default async function AllCategories({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>
  searchParams: Promise<{ page?: string; q?: string }>
}) {
  const { locale } = await params
  const { q } = await searchParams
  const language = await getStorefrontLanguage()
  const market = await loadMarketplace(locale, language)

  return (
    <main data-testid="aztrade-category-page">
      <CatalogBrowser
        listings={market.listings}
        categories={market.categories}
        language={language}
        businessConnected={market.businessConnected}
        isLoggedIn={Boolean(market.customer)}
        initialQuery={q || ""}
      />
    </main>
  )
}
