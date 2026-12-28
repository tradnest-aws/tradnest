"use client"

import { useRouter } from "next/navigation"

import { useCartContext } from "@/components/providers"
import { isSingleSellerCartError } from "@/lib/helpers/single-seller-cart"
import { localizeHref } from "@/lib/helpers/locale-path"
import { sessionRequiredLoginPath } from "@/lib/helpers/login-chooser"
import { getMarketCopy } from "@/lib/i18n/market-copy"
import type { StorefrontLanguage } from "@/lib/i18n/language"
import { toast } from "@/lib/helpers/toast"

export type CartAddRequest = {
  offerId: string
  sellerId: string
  sellerName: string
  countryCode: string
  quantity?: number
}

export function useSupplierCart({
  language,
  locale,
  businessConnected,
  isLoggedIn,
}: {
  language: StorefrontLanguage
  locale: string
  businessConnected: boolean
  isLoggedIn: boolean
}) {
  const router = useRouter()
  const t = getMarketCopy(language)
  const { addToCart, isAddingItem } = useCartContext()

  const gate = () => {
    if (!isLoggedIn) {
      router.push(localizeHref(sessionRequiredLoginPath, locale))
      return false
    }
    if (!businessConnected) {
      router.push(localizeHref("/user/settings", locale))
      return false
    }
    return true
  }

  const requestAdd = async (request: CartAddRequest) => {
    if (!gate()) return
    try {
      const result = await addToCart({
        offerId: request.offerId,
        quantity: request.quantity ?? 1,
        countryCode: request.countryCode,
        sellerId: request.sellerId,
        sellerName: request.sellerName,
      })
      if (result.parkedSellerName !== null) {
        toast.info({ title: t.parkedToast(result.parkedSellerName) })
      }
      router.refresh()
    } catch (error) {
      const message = error instanceof Error ? error.message : ""
      if (message.includes("LOGIN_REQUIRED")) {
        router.push(localizeHref(sessionRequiredLoginPath, locale))
        return
      }
      toast.error({
        title: t.addFailed,
        description: isSingleSellerCartError(error) ? t.oneSupplierRule : undefined,
      })
    }
  }

  return { requestAdd, isAddingItem }
}
