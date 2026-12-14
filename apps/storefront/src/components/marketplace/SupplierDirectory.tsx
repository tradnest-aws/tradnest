"use client"

import { useMemo, useState } from "react"

import LocalizedClientLink from "@/components/molecules/LocalizedLink/LocalizedLink"
import type { BrowserCategory } from "@/components/marketplace/CatalogBrowser"
import type { DirectorySupplier } from "@/lib/catalog/market-listing"
import { getMarketCopy } from "@/lib/i18n/market-copy"
import type { StorefrontLanguage } from "@/lib/i18n/language"

import { Icon } from "./Icon"
import { SupplierCard } from "./MarketHome"

export function SupplierDirectory({
  suppliers,
  categories,
  language,
}: {
  suppliers: DirectorySupplier[]
  categories: BrowserCategory[]
  language: StorefrontLanguage
}) {
  const t = getMarketCopy(language)
  const [category, setCategory] = useState("")
  const [area, setArea] = useState("")
  const areas = useMemo(
    () => [...new Set(suppliers.map((supplier) => supplier.location).filter(Boolean))],
    [suppliers]
  )
  const visible = suppliers.filter((supplier) => {
    const matchesArea = !area || supplier.location === area
    const matchesCategory =
      !category || supplier.categoryHandles.some((handle) => handle === category || categories.find((item) => item.handle === category)?.children.some((child) => child.handle === handle))
    return matchesArea && matchesCategory
  })
  const categoryCount = (handle: string) =>
    suppliers.filter((supplier) =>
      supplier.categoryHandles.some((item) => {
        if (item === handle) return true
        return categories.find((categoryItem) => categoryItem.handle === handle)?.children.some((child) => child.handle === item)
      })
    ).length

  return (
    <section className="supplier-directory-page">
      <div className="directory-hero">
        <div className="section-shell">
          <LocalizedClientLink href="/" className="directory-back">
            <Icon name="arrow" /> {t.backToMarket}
          </LocalizedClientLink>
          <span className="eyebrow">{t.directoryEyebrow}</span>
          <h1>{t.directoryTitle}</h1>
          <p>{t.directoryDescription}</p>
        </div>
      </div>
      <div className="section-shell directory-content">
        <div className="section-heading">
          <div>
            <span className="eyebrow">{t.directoryEyebrow}</span>
            <h2>{t.directoryTitle}</h2>
          </div>
          <span className="result-count">
            {visible.length} {t.supplierResults}
          </span>
        </div>
        <div className="product-browser">
          <aside className="catalog-sidebar">
            <div className="filter-title">
              <Icon name="store" />
              <b>{t.filters}</b>
            </div>
            <div className="filter-group">
              <span>{t.categories}</span>
              <button type="button" className={category ? "" : "active"} onClick={() => setCategory("")}>
                <span>{t.allProducts}</span>
                <small>{suppliers.length}</small>
              </button>
              {categories.map((item) => (
                <button
                  type="button"
                  key={item.handle}
                  className={category === item.handle ? "active" : ""}
                  onClick={() => setCategory(item.handle)}
                >
                  <span>{item.name}</span>
                  <small>{categoryCount(item.handle)}</small>
                </button>
              ))}
            </div>
            <div className="filter-group">
              <span>{t.areas}</span>
              <button type="button" className={area ? "" : "active"} onClick={() => setArea("")}>
                <span>{t.allAreas}</span>
                <small>{suppliers.length}</small>
              </button>
              {areas.map((item) => (
                <button
                  type="button"
                  key={item}
                  className={area === item ? "active" : ""}
                  onClick={() => setArea(item)}
                >
                  <span>{item}</span>
                  <small>{suppliers.filter((supplier) => supplier.location === item).length}</small>
                </button>
              ))}
            </div>
            <button
              type="button"
              className="clear-filter-button"
              onClick={() => {
                setCategory("")
                setArea("")
              }}
            >
              {t.clearFilters}
            </button>
          </aside>
          <div className="catalog-results">
            {visible.length ? (
              <div className="supplier-grid directory-supplier-grid">
                {visible.map((supplier, index) => (
                  <SupplierCard key={supplier.id} supplier={supplier} index={index} language={language} />
                ))}
              </div>
            ) : (
              <div className="empty-state">
                <Icon name="search" />
                <h3>{t.noSuppliers}</h3>
                <p>{t.noSuppliersCopy}</p>
                <button
                  type="button"
                  onClick={() => {
                    setCategory("")
                    setArea("")
                  }}
                >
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
