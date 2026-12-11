"use client"

import { useEffect, useRef } from "react"

import LocalizedClientLink from "@/components/molecules/LocalizedLink/LocalizedLink"
import type { MarketListing } from "@/lib/catalog/market-listing"
import { getMarketCopy } from "@/lib/i18n/market-copy"
import { isRtlLanguage, type StorefrontLanguage } from "@/lib/i18n/language"

import { Icon } from "./Icon"
import { TradeProductCard } from "./TradeProductCard"

export function FeaturedCarousel({
  listings,
  language,
  businessConnected,
  isLoggedIn,
}: {
  listings: MarketListing[]
  language: StorefrontLanguage
  businessConnected: boolean
  isLoggedIn: boolean
}) {
  const t = getMarketCopy(language)
  const rtl = isRtlLanguage(language)
  const scroller = useRef<HTMLDivElement>(null)

  const scrollByPage = (direction: -1 | 1) => {
    const carousel = scroller.current
    if (!carousel) return
    const maxScroll = carousel.scrollWidth - carousel.clientWidth
    const distance = rtl ? Math.abs(carousel.scrollLeft) : carousel.scrollLeft
    const atStart = distance < 4
    const atEnd = distance >= maxScroll - 4
    if (direction === 1 && atEnd) {
      carousel.scrollTo({ left: 0, behavior: "smooth" })
      return
    }
    if (direction === -1 && atStart) {
      carousel.scrollTo({ left: rtl ? -maxScroll : maxScroll, behavior: "smooth" })
      return
    }
    carousel.scrollBy({
      left: direction * carousel.clientWidth * (rtl ? -0.85 : 0.85),
      behavior: "smooth",
    })
  }

  const scrollRef = useRef(scrollByPage)
  scrollRef.current = scrollByPage

  useEffect(() => {
    const timer = window.setInterval(() => scrollRef.current(1), 3200)
    return () => window.clearInterval(timer)
  }, [])

  if (!listings.length) return null

  return (
    <section className="featured-products-section">
      <div className="section-shell">
        <div className="section-heading">
          <div>
            <span className="eyebrow">{t.featuredEyebrow}</span>
            <h2>{t.featuredTitle}</h2>
            <p>{t.featuredDescription}</p>
          </div>
          <div className="featured-heading-actions">
            <LocalizedClientLink href="/categories" className="featured-explore">
              {t.exploreProducts} <Icon name="arrow" />
            </LocalizedClientLink>
            <div className="carousel-controls">
              <button type="button" onClick={() => scrollByPage(-1)} aria-label={t.featuredPrevious}>
                <Icon name="arrow" />
              </button>
              <button type="button" onClick={() => scrollByPage(1)} aria-label={t.featuredNext}>
                <Icon name="arrow" />
              </button>
            </div>
          </div>
        </div>
        <div className="featured-carousel" ref={scroller}>
          {listings.map((listing) => (
            <TradeProductCard
              key={listing.offerId}
              listing={listing}
              language={language}
              businessConnected={businessConnected}
              isLoggedIn={isLoggedIn}
              badge={t.featuredBadge}
              className="featured-product-card"
            />
          ))}
        </div>
      </div>
    </section>
  )
}
