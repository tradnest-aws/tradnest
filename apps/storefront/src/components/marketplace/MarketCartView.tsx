"use client"

import Image from "next/image"

import LocalizedClientLink from "@/components/molecules/LocalizedLink/LocalizedLink"
import { useCartContext } from "@/components/providers"
import { sellerInitials } from "@/lib/catalog/market-listing"
import { convertToLocale } from "@/lib/helpers/money"
import { getMarketCopy } from "@/lib/i18n/market-copy"
import { moneyLocale, type StorefrontLanguage } from "@/lib/i18n/language"

import { Icon } from "./Icon"

type CartLine = {
  id: string
  quantity: number
  unit_price?: number
  thumbnail?: string | null
  product_title?: string | null
  product_handle?: string | null
  title?: string | null
  metadata?: Record<string, unknown> | null
  offer?: {
    seller?: { id?: string | null; name?: string | null; handle?: string | null } | null
  } | null
}

export function MarketCartView({
  language,
  businessConnected,
  isLoggedIn,
}: {
  language: StorefrontLanguage
  businessConnected: boolean
  isLoggedIn: boolean
}) {
  const t = getMarketCopy(language)
  const { cart, updateCartItem, removeCartItem } = useCartContext()
  const items = (cart?.items ?? []) as CartLine[]
  const seller = items.find((item) => item.offer?.seller?.name)?.offer?.seller
  const currency = cart?.currency_code || "ils"
  const money = (amount: number) =>
    businessConnected
      ? convertToLocale({
          amount,
          currency_code: currency,
          locale: moneyLocale(language),
        })
      : null

  if (!items.length) {
    return (
      <div className="cart-page">
        <div className="empty-cart">
          <Icon name="bag" />
          <h3>{t.emptyCart}</h3>
          <p>{t.emptyCartCopy}</p>
          <LocalizedClientLink href="/categories" className="primary-button">
            {t.explore} <Icon name="arrow" />
          </LocalizedClientLink>
        </div>
      </div>
    )
  }

  const count = items.reduce((total, item) => total + item.quantity, 0)

  return (
    <div className="cart-page">
      <div className="cart-header">
        <div>
          <span>{t.yourCart}</span>
          <h2>
            {count} {t.cases}
          </h2>
        </div>
      </div>
      {seller?.name ? (
        <div className="cart-supplier">
          <span className="supplier-avatar">{sellerInitials(seller.name)}</span>
          <div>
            <small>{t.orderFrom}</small>
            <b>{seller.name}</b>
          </div>
          <i>
            <Icon name="check" />
          </i>
        </div>
      ) : null}
      <div className="cart-items">
        {items.map((item) => {
          const title = item.product_title || item.title || t.products
          const lineTotal = (item.unit_price || 0) * item.quantity
          return (
            <div className="cart-item" key={item.id}>
              <Image
                src={item.thumbnail ? decodeURIComponent(item.thumbnail) : "/images/placeholder.svg"}
                alt=""
                width={75}
                height={90}
              />
              <div>
                <b>{title}</b>
                <div className="quantity">
                  <button
                    type="button"
                    aria-label="-"
                    onClick={() =>
                      item.quantity <= 1
                        ? removeCartItem(item.id)
                        : updateCartItem(item.id, item.quantity - 1)
                    }
                  >
                    <Icon name="minus" />
                  </button>
                  <b>{item.quantity}</b>
                  <button
                    type="button"
                    aria-label="+"
                    onClick={() => updateCartItem(item.id, item.quantity + 1)}
                  >
                    <Icon name="plus" />
                  </button>
                </div>
              </div>
              <strong>{money(lineTotal) || t.connectPrice}</strong>
            </div>
          )
        })}
      </div>
      <div className="cart-summary">
        <p>
          <span>{t.subtotal}</span>
          <b>{money(cart?.item_subtotal || 0) || t.connectPrice}</b>
        </p>
        <p>
          <span>{t.delivery}</span>
          <span>{t.checkout}</span>
        </p>
        <LocalizedClientLink
          href={
            businessConnected
              ? "/checkout?step=address"
              : isLoggedIn
                ? "/user/settings"
                : "/login?sessionRequired=true"
          }
          className="primary-button"
        >
          {t.checkout} <Icon name="arrow" />
        </LocalizedClientLink>
        <small>{t.oneInvoice}</small>
      </div>
    </div>
  )
}
