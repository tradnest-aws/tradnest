"use client"

import Image from "next/image"
import { useState } from "react"
import { useRouter } from "next/navigation"

import LocalizedClientLink from "@/components/molecules/LocalizedLink/LocalizedLink"
import { useCartContext } from "@/components/providers"
import { activateOpenOrder, discardOpenOrder, placeOrder } from "@/lib/data/cart"
import { sellerInitials } from "@/lib/catalog/market-listing"
import { convertToLocale } from "@/lib/helpers/money"
import type { ParkedOrderSummary } from "@/lib/helpers/open-orders"
import { getMarketCopy } from "@/lib/i18n/market-copy"
import { moneyLocale, type StorefrontLanguage } from "@/lib/i18n/language"
import { toast } from "@/lib/helpers/toast"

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
  parkedOrders,
}: {
  language: StorefrontLanguage
  businessConnected: boolean
  isLoggedIn: boolean
  parkedOrders: ParkedOrderSummary[]
}) {
  const t = getMarketCopy(language)
  const router = useRouter()
  const { cart, updateCartItem, removeCartItem } = useCartContext()
  const [busyId, setBusyId] = useState<string | null>(null)
  const [placing, setPlacing] = useState(false)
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

  const run = async (id: string, action: () => Promise<void>) => {
    setBusyId(id)
    try {
      await action()
      router.refresh()
    } catch {
      toast.error({ title: t.addFailed })
    } finally {
      setBusyId(null)
    }
  }

  const place = async () => {
    if (!isLoggedIn) {
      router.push("/login?sessionRequired=true")
      return
    }
    if (!businessConnected) {
      router.push("/user/settings")
      return
    }
    setPlacing(true)
    try {
      const res = await placeOrder()
      if (!res?.ok) {
        const err = res?.error
        const message = err instanceof Error ? err.message : t.addFailed
        toast.error({ title: message })
        setPlacing(false)
      }
    } catch (error) {
      const digest = (error as { digest?: string })?.digest
      if (typeof digest === "string" && digest.startsWith("NEXT_REDIRECT")) {
        throw error
      }
      toast.error({ title: t.addFailed })
      setPlacing(false)
    }
  }

  const count = items.reduce((total, item) => total + item.quantity, 0)
  const showSidebar = parkedOrders.length > 0

  return (
    <div className={showSidebar ? "cart-layout" : "cart-layout cart-layout-single"}>
      {showSidebar ? (
        <aside className="open-orders" aria-label={t.otherOpenOrders} data-testid="parked-orders">
          <h2>{t.otherOpenOrders}</h2>
          {parkedOrders.map((order) => {
            const orderMoney = businessConnected
              ? convertToLocale({
                  amount: order.total,
                  currency_code: order.currencyCode || currency,
                  locale: moneyLocale(language),
                })
              : t.connectPrice
            return (
              <div className="parked-order" key={order.cartId} data-testid="parked-order">
                <button
                  type="button"
                  className="parked-order-open"
                  data-testid="parked-order-activate"
                  disabled={busyId !== null}
                  onClick={() => run(order.cartId, () => activateOpenOrder(order.cartId))}
                >
                  <span className="supplier-avatar">{sellerInitials(order.sellerName || t.suppliers)}</span>
                  <span>
                    <b>{order.sellerName || t.suppliers}</b>
                    <small>
                      {t.openOrderItems(order.itemCount)}
                      {orderMoney ? ` · ${orderMoney}` : ""}
                    </small>
                  </span>
                </button>
                <button
                  type="button"
                  className="discard-order"
                  data-testid="parked-order-discard"
                  disabled={busyId !== null}
                  onClick={() => run(`discard-${order.cartId}`, () => discardOpenOrder(order.cartId))}
                >
                  {t.discardOrder}
                </button>
              </div>
            )
          })}
        </aside>
      ) : null}
      <div className="cart-page" data-testid="active-order">
        {!items.length ? (
          <div className="empty-cart">
            <Icon name="bag" />
            <h3>{t.emptyCart}</h3>
            <p>{t.emptyCartCopy}</p>
            <LocalizedClientLink href="/categories" className="primary-button">
              {t.explore} <Icon name="arrow" />
            </LocalizedClientLink>
          </div>
        ) : (
          <>
            <div className="cart-header">
              <div>
                <span>{t.yourCart}</span>
                <h2>
                  {count} {t.cases}
                </h2>
              </div>
              {isLoggedIn && cart?.id ? (
                <button
                  type="button"
                  className="discard-order"
                  data-testid="discard-active-order"
                  disabled={busyId !== null}
                  onClick={() => run(cart.id, () => discardOpenOrder(cart.id))}
                >
                  {t.discardOrder}
                </button>
              ) : null}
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
              <button
                type="button"
                className="primary-button"
                data-testid="checkout-active-order"
                disabled={placing}
                onClick={place}
              >
                {t.placeOrder} <Icon name="arrow" />
              </button>
              {showSidebar ? <small>{t.checkoutActiveOnly}</small> : null}
              <small>{t.oneInvoice}</small>
            </div>
          </>
        )}
      </div>
    </div>
  )
}
