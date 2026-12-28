"use client"

import { Checkbox } from "@/components/atoms"
import LocalizedClientLink from "@/components/molecules/LocalizedLink/LocalizedLink"
import { BUYER_TERMS_PATH } from "@/data/buyer-terms"
import { DEFAULT_STOREFRONT_LOCALE, getCopy } from "@/lib/i18n/copy"
import { useParams } from "next/navigation"

type OrderTermsConsentProps = {
  accepted: boolean
  onAcceptedChange: (accepted: boolean) => void
}

export function OrderTermsConsent({
  accepted,
  onAcceptedChange,
}: OrderTermsConsentProps) {
  const params = useParams()
  const locale =
    (typeof params?.locale === "string" ? params.locale : params?.locale?.[0]) ||
    DEFAULT_STOREFRONT_LOCALE
  const t = getCopy(locale)

  return (
    <div
      className="mb-3 flex items-start gap-2 text-sm leading-6"
      data-testid="buyer-terms-consent"
    >
      <Checkbox
        checked={accepted}
        onChange={(event) => onAcceptedChange(event.target.checked)}
        data-testid="buyer-terms-checkbox"
        aria-required
      />
      <p>
        {t.buyerTermsAgreeBefore}
        <LocalizedClientLink
          href={BUYER_TERMS_PATH}
          target="_blank"
          rel="noopener noreferrer"
          className="underline underline-offset-2"
          data-testid="buyer-terms-link"
        >
          {t.buyerTermsLink}
        </LocalizedClientLink>
        {t.buyerTermsAgreeAfter}
      </p>
    </div>
  )
}
