"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"

import { useCartContext } from "@/components/providers"
import { deleteLineItem } from "@/lib/data/cart"
import { cartHasAnotherSeller, isSingleSellerCartError } from "@/lib/helpers/single-seller-cart"
import { sellerInitials } from "@/lib/catalog/market-listing"
import { localizeHref } from "@/lib/helpers/locale-path"
import { getMarketCopy } from "@/lib/i18n/market-copy"
import type { StorefrontLanguage } from "@/lib/i18n/language"
import { toast } from "@/lib/helpers/toast"
import { useCopy } from "@/lib/i18n/useCopy"

import { Icon } from "./Icon"

export type CartAddRequest = {
  offerId: string
  sellerId: string
  sellerName: string
  countryCode: string
  quantity?: number
}

type CartLine = {
  id: string
  metadata?: Record<string, unknown> | null
  offer?: {
    seller?: { id?: string | null; name?: string | null } | null
    seller_id?: string | null
  } | null
}

const lineSeller = (items: CartLine[] | null | undefined) => {
  for (const item of items ?? []) {
    const seller = item.offer?.seller
    const id = seller?.id || item.offer?.seller_id
    if (typeof id === "string" && id) {
      return { id, name: seller?.name?.trim() || "" }
    }
  }
  return null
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
  const account = useCopy()
  const { addToCart, cart, refreshCart, isAddingItem } = useCartContext()
  const [pending, setPending] = useState<CartAddRequest | null>(null)
  const [replacing, setReplacing] = useState(false)

  const gate = () => {
    if (!isLoggedIn) {
      router.push(localizeHref("/login?sessionRequired=true", locale))
      return false
    }
    if (!businessConnected) {
      router.push(localizeHref("/user/settings", locale))
      return false
    }
    return true
  }

  const commit = async (request: CartAddRequest) => {
    try {
      await addToCart({
        offerId: request.offerId,
        quantity: request.quantity ?? 1,
        countryCode: request.countryCode,
      })
      return true
    } catch (error) {
      if (isSingleSellerCartError(error)) {
        setPending(request)
        return false
      }
      toast.error({
        title: account.addToCartError,
        description: account.addToCartErrorHint,
      })
      return false
    }
  }

  const requestAdd = async (request: CartAddRequest) => {
    if (!gate()) return
    const items = (cart?.items ?? []) as CartLine[]
    if (cartHasAnotherSeller(items, request.sellerId)) {
      setPending(request)
      return
    }
    await commit(request)
  }

  const confirmReplace = async () => {
    if (!pending) return
    setReplacing(true)
    try {
      const ids = ((cart?.items ?? []) as CartLine[]).map((item) => item.id).filter(Boolean)
      for (const id of ids) {
        await deleteLineItem(id)
      }
      const added = await commit(pending)
      if (added) {
        setPending(null)
        await refreshCart()
        router.push(localizeHref("/cart", locale))
      }
    } finally {
      setReplacing(false)
    }
  }

  const current = lineSeller((cart?.items ?? []) as CartLine[])

  const dialog = pending ? (
    <div className="modal-backdrop">
      <div className="conflict-modal" role="dialog" aria-modal="true">
        <span className="conflict-icon">
          <Icon name="boxes" />
        </span>
        <h2>{t.startNewCart}</h2>
        <p>{t.currentCartCopy}</p>
        <div className="supplier-switch">
          <div>
            <span className="supplier-avatar">{sellerInitials(current?.name || t.suppliers)}</span>
            <small>{t.currentCart}</small>
            <b>{current?.name || t.suppliers}</b>
          </div>
          <Icon name="arrow" />
          <div>
            <span className="supplier-avatar">{sellerInitials(pending.sellerName)}</span>
            <small>{t.newCart}</small>
            <b>{pending.sellerName}</b>
          </div>
        </div>
        <button className="primary-button" type="button" onClick={confirmReplace} disabled={replacing}>
          {t.clearStart}
        </button>
        <button className="text-button" type="button" onClick={() => setPending(null)}>
          {t.keepCart}
        </button>
      </div>
    </div>
  ) : null

  return { requestAdd, dialog, isAddingItem: isAddingItem || replacing }
}
