"use client"

import LocalizedClientLink from "@/components/molecules/LocalizedLink/LocalizedLink"
import { useSession } from "@/components/providers"
import { SELLER_LOGIN_PATH } from "@/lib/helpers/locale-path"
import { getMarketCopy } from "@/lib/i18n/market-copy"

export const LoginChooser = () => {
  const { language } = useSession()
  const t = getMarketCopy(language)

  return (
    <main className="container" data-testid="login-chooser">
      <div className="mx-auto mt-[calc(2rem+8px)] w-full max-w-xl space-y-4">
        <div className="rounded-sm border p-4">
          <h1 className="heading-md mb-2 uppercase text-primary">
            {t.loginChooserTitle}
          </h1>
          <p className="label-md text-secondary">{t.loginChooserCopy}</p>
        </div>
        <LocalizedClientLink
          href="/login/buyer"
          className="block rounded-sm border p-4 hover:border-action"
          data-testid="login-chooser-buyer"
        >
          <h2 className="heading-md uppercase text-primary">{t.buyerLogin}</h2>
        </LocalizedClientLink>
        <LocalizedClientLink
          href={SELLER_LOGIN_PATH}
          className="block rounded-sm border p-4 hover:border-action"
          data-testid="login-chooser-vendor"
        >
          <h2 className="heading-md uppercase text-primary">{t.vendorLogin}</h2>
        </LocalizedClientLink>
      </div>
    </main>
  )
}
