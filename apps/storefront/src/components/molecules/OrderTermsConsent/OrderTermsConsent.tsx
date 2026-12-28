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
        {t.buyerTermsAgreeBefore}
        <LocalizedClientLink
          href={BUYER_TERMS_PATH}
          className="text-blue-600 underline underline-offset-2"
          data-testid="buyer-terms-link"
          onClick={(event) => {
            event.preventDefault()
            openTerms()
          }}
        >
          {t.buyerTermsLink}
        </LocalizedClientLink>
        {t.buyerTermsAgreeAfter}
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
