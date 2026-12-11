import { SupplierStore } from "@/components/marketplace/SupplierStore"
import { retrieveCustomer } from "@/lib/data/customer"
import { listRegions } from "@/lib/data/regions"
import { getSellerByHandle } from "@/lib/data/seller"
import {
  buildHreflangAlternates,
  getStorefrontLocales,
} from "@/lib/helpers/hreflang"
import { decodeSellerHandle } from "@/lib/helpers/seller-handle"
import { getCopy } from "@/lib/i18n/copy"
import { getStorefrontLanguage } from "@/lib/i18n/language-cookie"
import { hasConnectedBusinessAccount } from "@/lib/helpers/business-account"
import { SellerDTO } from "@mercurjs/types"
import type { Metadata } from "next"
import { headers } from "next/headers"

export async function generateMetadata({
  params,
}: {
  params: Promise<{ handle: string; locale: string }>
}): Promise<Metadata> {
  const { handle: rawHandle, locale } = await params
  const handle = decodeSellerHandle(rawHandle)

  const seller = (await getSellerByHandle(handle)) as SellerDTO
  if (!seller) {
    return {}
  }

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
    path: `/sellers/${handle}`,
    locale,
    locales,
  })

  const title = seller.name
  const description = `${seller.name} - ${
    process.env.NEXT_PUBLIC_SITE_NAME || "AZTrade"
  }`

  return {
    title,
    description,
    robots: { index: true, follow: true },
    alternates: {
      canonical,
      languages,
    },
    openGraph: {
      title: `${title} | ${process.env.NEXT_PUBLIC_SITE_NAME || "AZTrade"}`,
      description,
      url: canonical,
      siteName: process.env.NEXT_PUBLIC_SITE_NAME || "AZTrade",
      type: "website",
    },
  }
}

export default async function SellerPage({
  params,
  searchParams,
}: {
  params: Promise<{ handle: string; locale: string }>
  searchParams: Promise<{ page?: string; tab?: string; category?: string }>
}) {
  const { handle: rawHandle, locale } = await params
  const handle = decodeSellerHandle(rawHandle)
  const { category } = await searchParams

  const seller = (await getSellerByHandle(handle)) as SellerDTO

  const user = await retrieveCustomer()

  if (!seller) {
    const t = getCopy(locale)
    return (
      <main className="container py-12">
        <h1 className="heading-md">{t.noResults}</h1>
        <p className="mt-2 text-secondary">{t.noResultsHint}</p>
      </main>
    )
  }

  const language = await getStorefrontLanguage()

  return (
    <main>
      <SupplierStore
        seller={seller}
        locale={locale}
        language={language}
        businessConnected={hasConnectedBusinessAccount(user)}
        isLoggedIn={Boolean(user)}
        category={category}
      />
    </main>
  )
}
