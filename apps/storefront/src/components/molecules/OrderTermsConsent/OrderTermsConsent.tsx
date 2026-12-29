"use client"

import { useState } from "react"
import { useParams } from "next/navigation"

import { Button, Checkbox } from "@/components/atoms"
import { BuyerTermsDocument } from "@/components/molecules/BuyerTermsDocument/BuyerTermsDocument"
import LocalizedClientLink from "@/components/molecules/LocalizedLink/LocalizedLink"
import { Modal } from "@/components/molecules/Modal/Modal"
import { BUYER_TERMS_PATH } from "@/data/buyer-terms"
import { termsCheckboxIntent } from "@/lib/helpers/buyer-terms-consent"
import { DEFAULT_STOREFRONT_LOCALE, getCopy } from "@/lib/i18n/copy"

type OrderTermsConsentProps = {
  accepted: boolean
  onAcceptedChange: (accepted: boolean) => void
  agreeBefore?: string
  termsLink?: string
  agreeAfter?: string
}

export function OrderTermsConsent({
  accepted,
  onAcceptedChange,
  agreeBefore,
  termsLink,
  agreeAfter,
}: OrderTermsConsentProps) {
  const params = useParams()
  const locale =
    (typeof params?.locale === "string" ? params.locale : params?.locale?.[0]) ||
    DEFAULT_STOREFRONT_LOCALE
  const t = getCopy(locale)
  const before = agreeBefore ?? t.buyerTermsAgreeBefore
  const linkLabel = termsLink ?? t.buyerTermsLink
  const after = agreeAfter ?? t.buyerTermsAgreeAfter
  const [open, setOpen] = useState(false)
  const [hasOpenedTerms, setHasOpenedTerms] = useState(false)

  const openTerms = () => {
    setHasOpenedTerms(true)
    setOpen(true)
  }

  const agree = () => {
    setHasOpenedTerms(true)
    onAcceptedChange(true)
    setOpen(false)
  }

  return (
    <div
      className="mb-3 flex items-start gap-2 text-sm leading-6"
      data-testid="buyer-terms-consent"
    >
      <Checkbox
        checked={accepted}
        onChange={(event) => {
          const intent = termsCheckboxIntent(accepted, hasOpenedTerms)
          if (event.target.checked) {
            if (intent === "open") {
              openTerms()
              return
            }
            onAcceptedChange(true)
            return
          }
          onAcceptedChange(false)
        }}
        data-testid="buyer-terms-checkbox"
        aria-required
      />
      <p>
        {before}
        <LocalizedClientLink
          href={BUYER_TERMS_PATH}
          className="text-blue-600 underline underline-offset-2"
          data-testid="buyer-terms-link"
          onClick={(event) => {
            event.preventDefault()
            openTerms()
          }}
        >
          {linkLabel}
        </LocalizedClientLink>
        {after}
      </p>
      {open ? (
        <Modal
          heading={t.buyerTermsPageTitle}
          onClose={() => setOpen(false)}
          data-testid="buyer-terms-modal"
          footer={
            <div className="px-4 py-3">
              <Button
                className="w-full"
                onClick={agree}
                data-testid="buyer-terms-agree"
              >
                {t.buyerTermsAgreeCta}
              </Button>
            </div>
          }
        >
          <div className="px-4 pb-4">
            <BuyerTermsDocument showTitle={false} />
          </div>
        </Modal>
      ) : null}
    </div>
  )
}
