import {
  findAztradeCategory,
  offerMatchesCategory,
} from "@/lib/catalog/aztrade-categories"
import type { SellerDTO } from "@mercurjs/types"
import type { SellerCatalogOffer } from "@/lib/data/seller-catalog"
import { getOfferAmount, getOfferCurrency, getOfferStock } from "@/lib/helpers/buybox"
import { storefrontMediaSrc } from "@/lib/helpers/media-src"

export type MarketListing = {
  offerId: string
  sellerId: string
  sellerName: string
  sellerHandle: string
  productId: string
  productHandle: string
  name: string
  image: string
  categoryHandles: string[]
  price: number | null
  currency: string
  stock: number
  packSize: number | null
  variantId: string
}

export const sellerInitials = (name: string) => {
  const parts = name.trim().split(/\s+/).filter(Boolean)
  if (!parts.length) return "AZ"
  const first = Array.from(parts[0])
  if (parts.length === 1) return first.slice(0, 2).join("")
  const second = Array.from(parts[1])
  return `${first[0] ?? ""}${second[0] ?? ""}`
}

export const toMarketListing = (offer: SellerCatalogOffer): MarketListing | null => {
  const product = offer.product
  const seller = offer.seller
  const productHandle = product?.handle?.trim()
  const sellerHandle = seller?.handle?.trim()
  if (!productHandle || !seller?.id || !sellerHandle || !offer.id) return null

  const pack = offer.inventory_items?.find(
    (item) => typeof item.required_quantity === "number" && item.required_quantity > 1
  )

  return {
    offerId: offer.id,
    sellerId: seller.id,
    sellerName: seller.name?.trim() || sellerHandle,
    sellerHandle,
    productId: offer.product_id || product?.id || "",
    productHandle,
    name: product?.title?.trim() || productHandle,
    image: storefrontMediaSrc(product?.thumbnail, ""),
    categoryHandles: offer.categoryHandles,
    price: getOfferAmount(offer),
    currency: getOfferCurrency(offer),
    stock: getOfferStock(offer),
    packSize: pack?.required_quantity ?? null,
    variantId: offer.variant_id,
  }
}

export const listingsForCategory = (
  listings: MarketListing[],
  category: string | null | undefined
) =>
  listings.filter((listing) =>
    offerMatchesCategory(listing.categoryHandles, category)
  )

export const primaryCategory = (handles: string[]) => {
  for (const handle of handles) {
    const found = findAztradeCategory(handle)
    if (found) return found
  }
  return null
}

export type DirectorySupplier = {
  id: string
  handle: string
  name: string
  location: string
  productCount: number
  categoryHandles: string[]
  rating: number | null
  reviewCount: number
}

export const directorySuppliers = (
  sellers: SellerDTO[],
  listings: MarketListing[],
  fallbackLocation: string
): DirectorySupplier[] =>
  sellers
    .filter((seller) => seller.id && seller.handle && seller.name)
    .map((seller) => {
      const own = listings.filter((listing) => listing.sellerId === seller.id)
      return {
        id: seller.id,
        handle: seller.handle,
        name: seller.name,
        location: seller.address?.city?.trim() || fallbackLocation,
        productCount: own.length,
        categoryHandles: [...new Set(own.flatMap((listing) => listing.categoryHandles))],
        rating: null,
        reviewCount: 0,
      }
    })

export const priceCeiling = (listings: MarketListing[]) => {
  const max = listings.reduce((highest, listing) => {
    if (listing.price == null) return highest
    return Math.max(highest, listing.price)
  }, 0)
  if (max <= 0) return 0
  const step = max > 1000 ? 100 : 10
  return Math.ceil(max / step) * step
}
