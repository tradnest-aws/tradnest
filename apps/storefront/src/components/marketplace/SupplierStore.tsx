import LocalizedClientLink from "@/components/molecules/LocalizedLink/LocalizedLink"
import { CatalogBrowser } from "@/components/marketplace/CatalogBrowser"
import { buildTradeCategories } from "@/lib/catalog/category-labels"
import { listingsForCategory, sellerInitials, toMarketListing } from "@/lib/catalog/market-listing"
import { listSellerCatalogOffers } from "@/lib/data/seller-catalog"
import { listSellerReviews } from "@/lib/data/seller"
import { getMarketCopy } from "@/lib/i18n/market-copy"
import type { StorefrontLanguage } from "@/lib/i18n/language"
import type { SellerDTO } from "@mercurjs/types"

import { Icon } from "./Icon"

export async function SupplierStore({
  seller,
  locale,
  language,
  businessConnected,
  isLoggedIn,
  category,
}: {
  seller: SellerDTO
  locale: string
  language: StorefrontLanguage
  businessConnected: boolean
  isLoggedIn: boolean
  category?: string
}) {
  const t = getMarketCopy(language)
  const [catalog, reviews] = await Promise.all([
    listSellerCatalogOffers({ sellerId: seller.id, countryCode: locale }),
    listSellerReviews(seller.id),
  ])
  const listings = catalog
    .map(toMarketListing)
    .filter((listing): listing is NonNullable<typeof listing> => listing !== null)
  const categories = buildTradeCategories(language).filter(
    (item) => listingsForCategory(listings, item.handle).length > 0
  )
  const ratings = reviews.map((review) => Number(review.rating) || 0).filter((rating) => rating > 0)
  const rating = ratings.length
    ? ratings.reduce((total, value) => total + value, 0) / ratings.length
    : null
  const location = seller.address?.city?.trim() || t.israel

  return (
    <section className="supplier-store-page">
      <div className="supplier-store-hero">
        <div className="supplier-store-shell">
          <LocalizedClientLink href="/sellers" className="store-back">
            <Icon name="arrow" /> {t.backToMarket}
          </LocalizedClientLink>
          <div className="store-profile">
            <span className="store-profile-logo">{sellerInitials(seller.name)}</span>
            <div>
              <span className="verified-pill">
                <Icon name="check" /> {t.storeVerified}
              </span>
              <h1>{seller.name}</h1>
              <p>{location}</p>
            </div>
          </div>
          <div className="store-stats">
            <div>
              <small>{t.productCount}</small>
              <b>{t.productCountLabel(listings.length)}</b>
            </div>
            <div>
              <small>{t.areas}</small>
              <b>{location}</b>
            </div>
            <div>
              <small>{t.rating}</small>
              <b>{rating != null ? `★ ${rating.toFixed(1)}` : "—"}</b>
            </div>
            <div>
              <small>{t.reviews}</small>
              <b>{reviews.length}</b>
            </div>
          </div>
        </div>
      </div>
      <CatalogBrowser
        listings={listings}
        categories={categories}
        language={language}
        businessConnected={businessConnected}
        isLoggedIn={isLoggedIn}
        initialCategory={category}
        showSupplier={false}
        storeSearch
        eyebrow={seller.name}
        heading={t.storeCatalog}
        intro={t.storeCatalogCopy}
      />
    </section>
  )
}
