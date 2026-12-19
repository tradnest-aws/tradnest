"use client"

import { FormEvent, useEffect, useRef, useState } from "react"
import { useRouter } from "next/navigation"

import { TradnestLogo } from "@/components/atoms/TradnestLogo/TradnestLogo"
import LocalizedClientLink from "@/components/molecules/LocalizedLink/LocalizedLink"
import { useCartContext } from "@/components/providers"
import type { BrowserCategory } from "@/components/marketplace/CatalogBrowser"
import { JOIN_AS_SELLER_PATH, localizeHref } from "@/lib/helpers/locale-path"
import { getMarketCopy } from "@/lib/i18n/market-copy"
import { setStorefrontLanguage } from "@/lib/i18n/set-language"
import type { StorefrontLanguage } from "@/lib/i18n/language"

import { Icon } from "./Icon"

export function MarketHeader({
  language,
  locale,
  isLoggedIn,
  businessConnected,
  categories,
}: {
  language: StorefrontLanguage
  locale: string
  isLoggedIn: boolean
  businessConnected: boolean
  categories: BrowserCategory[]
}) {
  const t = getMarketCopy(language)
  const router = useRouter()
  const { cart } = useCartContext()
  const [megaOpen, setMegaOpen] = useState(false)
  const [mobileOpen, setMobileOpen] = useState(false)
  const mobileNavRef = useRef<HTMLElement>(null)
  const mobileMenuRef = useRef<HTMLButtonElement>(null)
  const megaMenuRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!mobileOpen && !megaOpen) return
    const closeOnOutside = (event: PointerEvent) => {
      const target = event.target
      if (!(target instanceof Node)) return
      if (mobileNavRef.current?.contains(target)) return
      if (mobileMenuRef.current?.contains(target)) return
      if (megaMenuRef.current?.contains(target)) return
      setMobileOpen(false)
      setMegaOpen(false)
    }
    document.addEventListener("pointerdown", closeOnOutside)
    return () => document.removeEventListener("pointerdown", closeOnOutside)
  }, [mobileOpen, megaOpen])
  const [query, setQuery] = useState("")
  const count = cart?.items?.reduce((total, item) => total + (item.quantity || 0), 0) ?? 0
  const accountHref = businessConnected ? "/user" : isLoggedIn ? "/user/settings" : "/login"

  const search = (event: FormEvent) => {
    event.preventDefault()
    const next = query.trim()
    router.push(
      localizeHref(next ? `/categories?q=${encodeURIComponent(next)}` : "/categories", locale)
    )
  }

  const changeLanguage = async (value: string) => {
    if (value !== "he" && value !== "en" && value !== "ar") return
    await setStorefrontLanguage(value)
    router.refresh()
  }

  return (
    <>
      <header>
        <div className="trade-banner">
          <span>{t.wholesaleVerified}</span>
          <div>
            <label className="language-select">
              <span>{t.language}</span>
              <select
                value={language}
                aria-label={t.language}
                onChange={(event) => changeLanguage(event.target.value)}
              >
                <option value="he">עברית</option>
                <option value="en">English</option>
                <option value="ar">العربية</option>
              </select>
            </label>
            <i />
            <LocalizedClientLink href="/register">{t.join}</LocalizedClientLink>
            <i />
            <LocalizedClientLink href={accountHref}>
              {businessConnected ? t.account : t.connect}
            </LocalizedClientLink>
          </div>
        </div>
        <div className="market-header">
          <button
            ref={mobileMenuRef}
            className="mobile-menu"
            type="button"
            aria-label={t.menu}
            onClick={() => setMobileOpen((open) => !open)}
          >
            <span />
            <span />
          </button>
          <LocalizedClientLink href="/" className="az-logo" aria-label="AZTrade">
            <TradnestLogo height={58} priority />
          </LocalizedClientLink>
          <form className="global-search" onSubmit={search}>
            <LocalizedClientLink href="/categories" className="search-scope">
              {t.products} <Icon name="chevron" />
            </LocalizedClientLink>
            <Icon name="search" />
            <input
              name="q"
              value={query}
              placeholder={t.search}
              onChange={(event) => setQuery(event.target.value)}
            />
            {query ? (
              <button className="clear-search" type="button" aria-label={t.clearSearch} onClick={() => setQuery("")}>
                <Icon name="close" />
              </button>
            ) : null}
          </form>
          <div className="market-actions">
            <LocalizedClientLink href={isLoggedIn ? "/user" : "/login"}>
              <Icon name="user" />
              <span>{isLoggedIn ? t.account : t.login}</span>
            </LocalizedClientLink>
            <LocalizedClientLink href={isLoggedIn ? "/user" : "/login"}>
              <Icon name="heart" />
              <span>{t.saved}</span>
            </LocalizedClientLink>
            <LocalizedClientLink href="/cart" className="cart-action">
              <span className="cart-bag">
                <Icon name="bag" />
                <b>{count}</b>
              </span>
              <span>{t.cart}</span>
            </LocalizedClientLink>
          </div>
        </div>
        <nav ref={mobileNavRef} className={mobileOpen ? "market-nav mobile-open" : "market-nav"}>
          <button className="all-categories" type="button" onClick={() => setMegaOpen((open) => !open)}>
            <Icon name="boxes" /> {t.allCategories} <Icon name="chevron" />
          </button>
          <LocalizedClientLink href="/categories">{t.newArrivals}</LocalizedClientLink>
          <LocalizedClientLink href="/#top-categories">{t.buyCategory}</LocalizedClientLink>
          <LocalizedClientLink href="/sellers">{t.topSuppliers}</LocalizedClientLink>
          <LocalizedClientLink href="/categories">{t.lowMinimums}</LocalizedClientLink>
          <LocalizedClientLink href={JOIN_AS_SELLER_PATH}>{t.sell}</LocalizedClientLink>
          <span>{t.buyerProtection}</span>
        </nav>
        {megaOpen ? (
          <div className="mega-menu" ref={megaMenuRef}>
            <div className="mega-heading">
              <span>{t.browseCategories}</span>
              <button type="button" aria-label={t.close} onClick={() => setMegaOpen(false)}>
                <Icon name="close" />
              </button>
            </div>
            <div className="mega-grid">
              {categories.map((category) => (
                <div className="mega-group" key={category.handle}>
                  <LocalizedClientLink
                    href={`/categories/${category.handle}`}
                    className="mega-title"
                    onClick={() => setMegaOpen(false)}
                  >
                    <span className={`category-icon ${category.tone}`}>{category.mark}</span>
                    <b>{category.name}</b>
                    <Icon name="arrow" />
                  </LocalizedClientLink>
                  {category.children.slice(0, 5).map((child) => (
                    <LocalizedClientLink
                      key={child.handle}
                      href={`/categories/${child.handle}`}
                      onClick={() => setMegaOpen(false)}
                    >
                      {child.name}
                    </LocalizedClientLink>
                  ))}
                </div>
              ))}
            </div>
          </div>
        ) : null}
      </header>
    </>
  )
}

export function MarketFooter({ language }: { language: StorefrontLanguage }) {
  const t = getMarketCopy(language)
  return (
    <footer>
      <div className="footer-brand">
        <LocalizedClientLink href="/" aria-label="AZTrade">
          <TradnestLogo height={64} />
        </LocalizedClientLink>
        <small>{t.footerTagline}</small>
      </div>
      <div>
        <b>{t.buy}</b>
        <LocalizedClientLink href="/categories">{t.products}</LocalizedClientLink>
        <LocalizedClientLink href="/categories">{t.allCategories}</LocalizedClientLink>
        <LocalizedClientLink href="/sellers">{t.suppliers}</LocalizedClientLink>
      </div>
      <div>
        <b>{t.sell}</b>
        <LocalizedClientLink href={JOIN_AS_SELLER_PATH}>{t.join}</LocalizedClientLink>
        <LocalizedClientLink href="/sellers">{t.wholesalePartners}</LocalizedClientLink>
        <LocalizedClientLink href="/register">{t.tradePricing}</LocalizedClientLink>
      </div>
      <div>
        <b>{t.support}</b>
        <LocalizedClientLink href="/user/messages">{t.support}</LocalizedClientLink>
        <LocalizedClientLink href="/user/orders">{t.buyerProtection}</LocalizedClientLink>
        <LocalizedClientLink href="/login">{t.connect}</LocalizedClientLink>
      </div>
      <p>{t.copyright}</p>
    </footer>
  )
}
