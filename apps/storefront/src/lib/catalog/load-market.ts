import { buildTradeCategories } from "@/lib/catalog/category-labels"
import {
  directorySuppliers,
  toMarketListing,
  type DirectorySupplier,
  type MarketListing,
} from "@/lib/catalog/market-listing"
import { listCatalogOffers } from "@/lib/data/seller-catalog"
import { listStorefrontSellers } from "@/lib/data/seller"
import { retrieveCustomer } from "@/lib/data/customer"
import { hasConnectedBusinessAccount } from "@/lib/helpers/business-account"
import { getMarketCopy } from "@/lib/i18n/market-copy"
import type { StorefrontLanguage } from "@/lib/i18n/language"
import type { HttpTypes } from "@medusajs/types"

export const loadMarketplace = async (locale: string, language: StorefrontLanguage) => {
  const [offers, sellers, customer] = await Promise.all([
    listCatalogOffers({ countryCode: locale }).catch(() => []),
    listStorefrontSellers().catch(() => []),
    retrieveCustomer().catch(() => null),
  ])
  const listings = offers
    .map(toMarketListing)
    .filter((listing): listing is MarketListing => listing !== null)
  const t = getMarketCopy(language)
  return {
    listings,
    categories: buildTradeCategories(language),
    suppliers: directorySuppliers(sellers, listings, t.israel),
    customer: customer as HttpTypes.StoreCustomer | null,
    businessConnected: hasConnectedBusinessAccount(customer),
  }
}

export type { DirectorySupplier, MarketListing }
