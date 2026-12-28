import type { Metadata } from "next"

import { BuyerTermsDocument } from "@/components/molecules/BuyerTermsDocument/BuyerTermsDocument"
import { buyerTermsIntro } from "@/data/buyer-terms"
import { getCopy } from "@/lib/i18n/copy"

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>
}): Promise<Metadata> {
  const { locale } = await params
  const t = getCopy(locale)
  return {
    title: t.buyerTermsPageTitle,
    description: buyerTermsIntro,
  }
}

export default async function BuyerTermsPage() {
  return (
    <main className="storefront-shell py-10" data-testid="buyer-terms-page">
      <div className="mx-auto max-w-3xl">
        <BuyerTermsDocument />
      </div>
    </main>
  )
}
