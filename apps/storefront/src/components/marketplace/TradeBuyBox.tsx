"use client"

import LocalizedClientLink from "@/components/molecules/LocalizedLink/LocalizedLink"
import { sellerInitials } from "@/lib/catalog/market-listing"
import { sessionRequiredLoginPath } from "@/lib/helpers/login-chooser"
import { convertToLocale } from "@/lib/helpers/money"
import { getMarketCopy } from "@/lib/i18n/market-copy"
import { moneyLocale, type StorefrontLanguage } from "@/lib/i18n/language"

import { Icon } from "./Icon"
import { useSupplierCart } from "./useSupplierCart"

export function TradeBuyBox({
  language,
  locale,
  businessConnected,
  isLoggedIn,
  offerId,
  sellerId,
  sellerName,
  sellerHandle,
  sellerLocation,
  price,
  currency,
  stock,
  packSize,
}: {
  language: StorefrontLanguage
  locale: string
  businessConnected: boolean
  isLoggedIn: boolean
  offerId: string | null
  sellerId: string
  sellerName: string
  sellerHandle: string
  sellerLocation: string
  price: number | null
  currency: string
  stock: number
  packSize: number | null
}) {
  const t = getMarketCopy(language)
  const { requestAdd, isAddingItem } = useSupplierCart({
    language,
    locale,
    businessConnected,
    isLoggedIn,
  })
  const shown =
    businessConnected && price != null
      ? convertToLocale({
          amount: price,
          currency_code: currency,
          locale: moneyLocale(language),
        })
      : null
  const unit = packSize && packSize > 1 ? t.caseOf(packSize) : t.inStock(Math.max(stock, 0))
  const availability = stock > 5 ? t.ready : stock > 0 ? t.lowStock : t.outOfStock
  const lockedHref = isLoggedIn ? "/user/settings" : sessionRequiredLoginPath

  return (
    <>
      {sellerId ? (
        <div className="supplier-detail">
          <span className="supplier-avatar">{sellerInitials(sellerName)}</span>
          <div>
            <small>{t.suppliedBy}</small>
            <b>
              {sellerName}{" "}
              <i>
                <Icon name="check" />
              </i>
            </b>
            <span>{sellerLocation}</span>
          </div>
          {sellerHandle ? (
            <LocalizedClientLink href={`/sellers/${sellerHandle}`}>
              {t.visitStore} <Icon name="arrow" />
            </LocalizedClientLink>
          ) : null}
        </div>
      ) : null}
      <div className="trade-facts">
        <div>
          <small>{t.orderUnit}</small>
          <b>{unit}</b>
        </div>
        <div>
          <small>{t.availability}</small>
          <b>{availability}</b>
        </div>
        <div>
          <small>{t.verifiedSuppliers}</small>
          <b>{sellerName || t.israel}</b>
        </div>
      </div>
      {shown && offerId ? (
        <div className="modal-buy">
          <div>
            <small>{t.tradePrice}</small>
            <b>{shown}</b>
          </div>
          <button
            className="primary-button"
            type="button"
            disabled={stock <= 0 || isAddingItem}
            onClick={() =>
              requestAdd({
                offerId,
                sellerId,
                sellerName,
                countryCode: locale,
              })
            }
          >
            {t.addCase} <Icon name="bag" />
          </button>
        </div>
      ) : (
        <LocalizedClientLink href={lockedHref} className="locked-cta">
          <Icon name="lock" />
          <span>
            <b>{t.unlockPricing}</b>
            <small>{t.privatePrices}</small>
          </span>
          <Icon name="arrow" />
        </LocalizedClientLink>
      )}
      <p className="cart-rule">
        <Icon name="boxes" /> {t.oneSupplierRule}
      </p>
    </>
  )
}
