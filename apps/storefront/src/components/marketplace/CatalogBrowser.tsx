"use client"

import { useMemo, useState } from "react"

import {
  listingsForCategory,
  priceCeiling,
  type MarketListing,
} from "@/lib/catalog/market-listing"
import type { CategoryTone } from "@/lib/catalog/category-labels"
import { convertToLocale } from "@/lib/helpers/money"
import { getMarketCopy } from "@/lib/i18n/market-copy"
import { moneyLocale, type StorefrontLanguage } from "@/lib/i18n/language"

import { Icon } from "./Icon"
import { TradeProductCard } from "./TradeProductCard"

const PAGE_SIZE = 8

export type BrowserCategory = {
  handle: string
  name: string
  tone: CategoryTone
  mark: string
  children: { handle: string; name: string }[]
}

export function CatalogBrowser({
  listings,
  categories,
  language,
  businessConnected,
  isLoggedIn,
  initialCategory = null,
  initialQuery = "",
  showSupplier = true,
  storeSearch = false,
  heading,
  intro,
  eyebrow,
}: {
  listings: MarketListing[]
  categories: BrowserCategory[]
  language: StorefrontLanguage
  businessConnected: boolean
  isLoggedIn: boolean
  initialCategory?: string | null
  initialQuery?: string
  showSupplier?: boolean
  storeSearch?: boolean
  heading?: string
  intro?: string
  eyebrow?: string
}) {
  const t = getMarketCopy(language)
  const [query, setQuery] = useState(initialQuery)
  const [active, setActive] = useState(initialCategory ?? "")
  const ceiling = priceCeiling(listings)
  const [maxPrice, setMaxPrice] = useState(ceiling)
  const [page, setPage] = useState(1)

  const scoped = useMemo(
    () => listingsForCategory(listings, active || null),
    [listings, active]
  )

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase()
    return scoped.filter((listing) => {
      const matchesQuery =
        !needle ||
        `${listing.name} ${listing.sellerName}`.toLowerCase().includes(needle)
      const matchesPrice =
        ceiling === 0 || listing.price == null || listing.price <= maxPrice
      return matchesQuery && matchesPrice
    })
  }, [scoped, query, maxPrice, ceiling])

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE))
  const currentPage = Math.min(page, totalPages)
  const visible = filtered.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE)
  const activeParent = categories.find(
    (category) =>
      category.handle === active ||
      category.children.some((child) => child.handle === active)
  )
  const money = (amount: number) =>
    convertToLocale({
      amount,
      currency_code: listings.find((item) => item.currency)?.currency || "ils",
      locale: moneyLocale(language),
      maximumFractionDigits: 0,
    })

  const choose = (handle: string) => {
    setActive(handle)
    setPage(1)
  }

  return (
    <section className="products-area" id="marketplace-products">
      <div className="section-shell">
        <div className="section-heading">
          <div>
            {eyebrow ? <span className="eyebrow">{eyebrow}</span> : null}
            <h2>{query.trim() ? t.quote(query.trim()) : heading || t.productsForStore}</h2>
            {intro ? <p>{intro}</p> : null}
          </div>
          <span className="result-count">
            {filtered.length} {t.productCount}
          </span>
        </div>
        <div className="product-browser">
          <aside className="catalog-sidebar">
            <div className="filter-title">
              <Icon name="boxes" />
              <b>{t.filters}</b>
            </div>
            <div className="filter-group">
              <span>{t.categories}</span>
              <button type="button" className={active ? "" : "active"} onClick={() => choose("")}>
                <span>{t.allProducts}</span>
                <small>{listings.length}</small>
              </button>
              {categories.map((category) => (
                <button
                  type="button"
                  key={category.handle}
                  className={activeParent?.handle === category.handle ? "active" : ""}
                  onClick={() => choose(category.handle)}
                >
                  <span>{category.name}</span>
                  <small>
                    {listingsForCategory(listings, category.handle).length}
                  </small>
                </button>
              ))}
            </div>
            {activeParent ? (
              <div className="filter-group subcategory-filter">
                <span>{t.subcategories}</span>
                {activeParent.children.map((child) => (
                  <button
                    type="button"
                    key={child.handle}
                    className={active === child.handle ? "active" : ""}
                    onClick={() => choose(child.handle)}
                  >
                    <span>{child.name}</span>
                    <small>{listingsForCategory(listings, child.handle).length}</small>
                  </button>
                ))}
              </div>
            ) : null}
            {ceiling > 0 ? (
              <div className="filter-group price-filter">
                <span>{t.price}</span>
                <div>
                  <b>
                    {t.upTo} {money(maxPrice)}
                  </b>
                  <small>
                    {money(0)} — {money(ceiling)}
                  </small>
                </div>
                <input
                  type="range"
                  min={0}
                  max={ceiling}
                  step={ceiling > 1000 ? 100 : 10}
                  value={maxPrice}
                  aria-label={t.price}
                  onChange={(event) => {
                    setMaxPrice(Number(event.target.value))
                    setPage(1)
                  }}
                />
              </div>
            ) : null}
            <button
              type="button"
              className="clear-filter-button"
              onClick={() => {
                setQuery("")
                setActive(initialCategory ?? "")
                setMaxPrice(ceiling)
                setPage(1)
              }}
            >
              {t.clearFilters}
            </button>
          </aside>
          <div className="catalog-results">
            {storeSearch ? (
              <label className="catalog-search">
                <Icon name="search" />
                <input
                  value={query}
                  placeholder={t.searchStore}
                  onChange={(event) => {
                    setQuery(event.target.value)
                    setPage(1)
                  }}
                />
                {query ? (
                  <button type="button" onClick={() => setQuery("")} aria-label={t.clearSearch}>
                    <Icon name="close" />
                  </button>
                ) : null}
              </label>
            ) : null}
            {visible.length ? (
              <>
                <div className="market-product-grid">
                  {visible.map((listing) => (
                    <TradeProductCard
                      key={listing.offerId}
                      listing={listing}
                      language={language}
                      businessConnected={businessConnected}
                      isLoggedIn={isLoggedIn}
                      showSupplier={showSupplier}
                    />
                  ))}
                </div>
                {totalPages > 1 ? (
                  <nav className="pagination" aria-label={t.page}>
                    <button
                      type="button"
                      disabled={currentPage === 1}
                      onClick={() => setPage((value) => Math.max(1, value - 1))}
                    >
                      <Icon name="arrow" />
                      <span>{t.previous}</span>
                    </button>
                    <div>
                      {Array.from({ length: totalPages }, (_, index) => index + 1).map((value) => (
                        <button
                          type="button"
                          key={value}
                          className={currentPage === value ? "active" : ""}
                          onClick={() => setPage(value)}
                          aria-label={`${t.page} ${value}`}
                        >
                          {value}
                        </button>
                      ))}
                    </div>
                    <button
                      type="button"
                      disabled={currentPage === totalPages}
                      onClick={() => setPage((value) => Math.min(totalPages, value + 1))}
                    >
                      <span>{t.next}</span>
                      <Icon name="arrow" />
                    </button>
                  </nav>
                ) : null}
              </>
            ) : (
              <div className="empty-state">
                <Icon name="search" />
                <h3>{t.noResults}</h3>
                <p>{t.noResultsCopy}</p>
                <button type="button" onClick={() => choose("")}>
                  {t.clearFilters}
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  )
}
