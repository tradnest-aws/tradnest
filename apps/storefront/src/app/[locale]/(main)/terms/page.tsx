import type { Metadata } from "next"

import {
  buyerTermsIntro,
  buyerTermsSections,
  buyerTermsTitle,
} from "@/data/buyer-terms"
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
    <main
      className="storefront-shell py-10"
      data-testid="buyer-terms-page"
      dir="rtl"
    >
      <article className="mx-auto max-w-3xl space-y-6">
        <h1 className="heading-xl">{buyerTermsTitle}</h1>
        <p className="label-md text-secondary">{buyerTermsIntro}</p>
        {buyerTermsSections.map((section) => (
          <section key={section.heading} className="space-y-3">
            <h2 className="heading-md">{section.heading}</h2>
            {section.paragraphs.map((paragraph) => (
              <p key={paragraph.slice(0, 24)} className="label-md leading-7">
                {paragraph}
              </p>
            ))}
          </section>
        ))}
      </article>
    </main>
  )
}
