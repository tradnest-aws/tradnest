import Image from "next/image"

import LocalizedClientLink from "@/components/molecules/LocalizedLink/LocalizedLink"
import { sellerInitials, type DirectorySupplier, type MarketListing } from "@/lib/catalog/market-listing"
import type { buildTradeCategories } from "@/lib/catalog/category-labels"
import { getMarketCopy } from "@/lib/i18n/market-copy"
import type { StorefrontLanguage } from "@/lib/i18n/language"

import { CatalogBrowser } from "./CatalogBrowser"
import { FeaturedCarousel } from "./FeaturedCarousel"
import { Icon } from "./Icon"

type TradeCategory = ReturnType<typeof buildTradeCategories>[number]

export function MarketHome({
  listings,
  suppliers,
  categories,
  language,
  businessConnected,
  isLoggedIn,
}: {
  listings: MarketListing[]
  suppliers: DirectorySupplier[]
  categories: TradeCategory[]
  language: StorefrontLanguage
  businessConnected: boolean
  isLoggedIn: boolean
}) {
  const t = getMarketCopy(language)
  const featured = listings.slice(0, 12)
  const previewSuppliers = suppliers.slice(0, 4)

  return (
    <div className="home-content">
      <section className="market-hero">
        <div className="hero-categories">
          <p>{t.popularCategories}</p>
          {categories.map((category) => (
            <LocalizedClientLink key={category.handle} href={`/categories/${category.handle}`}>
              <span className={`category-icon ${category.tone}`}>{category.mark}</span>
              <span>
                <b>{category.name}</b>
                <small>{category.children.slice(0, 2).map((child) => child.name).join(" · ")}</small>
              </span>
              <Icon name="arrow" />
            </LocalizedClientLink>
          ))}
        </div>
        <div className="hero-promo">
          <Image
            src="/images/hero/wholesale-handshake.jpg"
            alt=""
            fill
            priority
            sizes="(min-width: 1024px) 70vw, 100vw"
          />
          <div className="hero-shade" />
          <div className="hero-content">
            <span className="verified-pill">
              <Icon name="check" /> {t.verifiedMarketplace}
            </span>
            <h1>
              {t.heroTitle}
              <br />
              <em>{t.heroAccent}</em>
            </h1>
            <p>{t.heroCopy}</p>
            <LocalizedClientLink href="/categories" className="primary-button">
              {t.exploreProducts} <Icon name="arrow" />
            </LocalizedClientLink>
          </div>
          <div className="hero-stat">
            <div>
              <b>{suppliers.length}</b>
              <span>{t.suppliersStat}</span>
            </div>
            <div>
              <b>{listings.length}</b>
              <span>{t.productsStat}</span>
            </div>
            <div>
              <b>{t.israel}</b>
              <span>{t.deliveryStat}</span>
            </div>
          </div>
        </div>
      </section>

      <section className="trust-strip">
        <div>
          <span><Icon name="check" /></span>
          <p><b>{t.verifiedSuppliers}</b><small>{t.verifiedSuppliersSub}</small></p>
        </div>
        <div>
          <span><Icon name="lock" /></span>
          <p><b>{t.tradePricing}</b><small>{t.tradePricingSub}</small></p>
        </div>
        <div>
          <span><Icon name="truck" /></span>
          <p><b>{t.clearFulfillment}</b><small>{t.clearFulfillmentSub}</small></p>
        </div>
        <div>
          <span><Icon name="store" /></span>
          <p><b>{t.builtRetail}</b><small>{t.builtRetailSub}</small></p>
        </div>
      </section>

      <section className="section-shell" id="top-categories">
        <div className="section-heading">
          <div>
            <span className="eyebrow">{t.discoverInventory}</span>
            <h2>{t.shopCategory}</h2>
            <p>{t.categoryIntro}</p>
          </div>
          <LocalizedClientLink href="/categories">
            {t.viewAllCategories} <Icon name="arrow" />
          </LocalizedClientLink>
        </div>
        <div className="category-showcase">
          {categories.slice(0, 4).map((category) => (
            <article className="category-tile" key={category.handle}>
              <LocalizedClientLink href={`/categories/${category.handle}`} className="category-image">
                <Image src={category.image} alt="" width={700} height={420} />
                <span>
                  {t.shopAll} <Icon name="arrow" />
                </span>
              </LocalizedClientLink>
              <div>
                <h3>{category.name}</h3>
                {category.children.slice(0, 4).map((child) => (
                  <LocalizedClientLink key={child.handle} href={`/categories/${child.handle}`}>
                    {child.name}
                    <Icon name="arrow" />
                  </LocalizedClientLink>
                ))}
              </div>
            </article>
          ))}
        </div>
      </section>

      <FeaturedCarousel
        listings={featured}
        language={language}
        businessConnected={businessConnected}
        isLoggedIn={isLoggedIn}
      />

      <CatalogBrowser
        listings={listings}
        categories={categories}
        language={language}
        businessConnected={businessConnected}
        isLoggedIn={isLoggedIn}
        eyebrow={t.multiSearch}
        heading={t.productsForStore}
        intro={t.compareProducts}
      />

      <section className="section-shell supplier-section" id="suppliers">
        <div className="section-heading">
          <div>
            <span className="eyebrow">{t.wholesalePartners}</span>
            <h2>{t.trustedSuppliers}</h2>
            <p>{t.supplierIntro}</p>
          </div>
          <LocalizedClientLink href="/sellers">
            {t.supplierDirectory} <Icon name="arrow" />
          </LocalizedClientLink>
        </div>
        <div className="supplier-grid">
          {previewSuppliers.map((supplier, index) => (
            <SupplierCard key={supplier.id} supplier={supplier} index={index} language={language} />
          ))}
        </div>
      </section>

      <section className="join-section">
        <div>
          <span className="az-symbol">AZ</span>
          <span className="eyebrow">{t.retailerLabel}</span>
          <h2>
            {t.betterProducts}
            <br />
            <em>{t.betterBuying}</em>
          </h2>
        </div>
        <div>
          <p>{t.joinCopy}</p>
          <LocalizedClientLink href="/register" className="primary-button">
            {t.joinFree} <Icon name="arrow" />
          </LocalizedClientLink>
        </div>
      </section>
    </div>
  )
}

export function SupplierCard({
  supplier,
  index,
  language,
}: {
  supplier: DirectorySupplier
  index: number
  language: StorefrontLanguage
}) {
  const t = getMarketCopy(language)
  return (
    <article>
      <div className={`supplier-cover cover-${(index % 4) + 1}`}>
        <span>{sellerInitials(supplier.name)}</span>
      </div>
      <div className="supplier-card-copy">
        <h3>
          {supplier.name}
          <i>
            <Icon name="check" />
          </i>
        </h3>
        <p>{supplier.location}</p>
        <div>
          {supplier.rating != null ? <b>★ {supplier.rating.toFixed(1)}</b> : null}
          <span>{t.productCountLabel(supplier.productCount)}</span>
        </div>
        <LocalizedClientLink href={`/sellers/${supplier.handle}`}>
          {t.viewProducts} <Icon name="arrow" />
        </LocalizedClientLink>
      </div>
    </article>
  )
}
