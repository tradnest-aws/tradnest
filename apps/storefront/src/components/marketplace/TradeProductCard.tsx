"use client"

import Image from "next/image"

import LocalizedClientLink from "@/components/molecules/LocalizedLink/LocalizedLink"
import { sellerInitials, type MarketListing } from "@/lib/catalog/market-listing"
import { sessionRequiredLoginPath } from "@/lib/helpers/login-chooser"
import { convertToLocale } from "@/lib/helpers/money"
import { getMarketCopy } from "@/lib/i18n/market-copy"
import { moneyLocale, type StorefrontLanguage } from "@/lib/i18n/language"

import { Icon } from "./Icon"

export function TradeProductCard({
  listing,
  language,
  businessConnected,
  isLoggedIn,
  showSupplier = true,
  badge,
  className = "",
}: {
  listing: MarketListing
  language: StorefrontLanguage
  businessConnected: boolean
  isLoggedIn: boolean
  showSupplier?: boolean
  badge?: string
  className?: string
}) {
  const t = getMarketCopy(language)
  const price =
    businessConnected && listing.price != null
      ? convertToLocale({
          amount: listing.price,
          currency_code: listing.currency,
          locale: moneyLocale(language),
        })
      : null
  const unit =
    listing.packSize && listing.packSize > 1
      ? t.caseOf(listing.packSize)
      : listing.stock > 0
        ? t.inStock(listing.stock)
        : t.outOfStock
  const priceHref = isLoggedIn ? "/user/settings" : sessionRequiredLoginPath

  return (
    <article className={`market-product-card ${className}`.trim()} data-testid="offer-card" data-offer-id={listing.offerId}>
      <LocalizedClientLink href={`/products/${listing.productHandle}`} className="product-click-area">
        <span className="product-image">
          <Image
            src={listing.image || "/images/placeholder.svg"}
            alt={listing.name}
            width={640}
            height={640}
            sizes="(min-width: 1024px) 22vw, 100vw"
          />
          {badge ? <small>{badge}</small> : null}
        </span>
        <span className="product-copy">
          <small>{listing.sellerName}</small>
          <b>{listing.name}</b>
          <span>{unit}</span>
        </span>
      </LocalizedClientLink>
      {showSupplier ? (
        <LocalizedClientLink href={`/sellers/${listing.sellerHandle}`} className="supplier-line">
          <span className="supplier-avatar">{sellerInitials(listing.sellerName)}</span>
          <span>
            <b>
              {listing.sellerName}{" "}
              <i>
                <Icon name="check" />
              </i>
            </b>
            <small>{t.verifiedSuppliers}</small>
          </span>
        </LocalizedClientLink>
      ) : null}
      {price ? (
        <LocalizedClientLink href={`/products/${listing.productHandle}`} className="price-row">
          <span>
            <small>{t.tradePrice}</small>
            <b>{price}</b>
          </span>
          <span className="round-arrow">
            <Icon name="arrow" />
          </span>
        </LocalizedClientLink>
      ) : (
        <LocalizedClientLink href={priceHref} className="price-row">
          <Icon name="lock" />
          <span>
            <b>{t.connectPrice}</b>
            <small>{t.verifiedOwners}</small>
          </span>
          <Icon name="arrow" />
        </LocalizedClientLink>
      )}
    </article>
  )
}
