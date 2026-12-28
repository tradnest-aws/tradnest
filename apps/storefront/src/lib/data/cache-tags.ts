/**
 * Stable, catalog-wide cache tags. Unlike the per-visitor `getCacheOptions` in
 * `cookies.ts`, these are NOT suffixed with `_medusa_cache_id`, so the backend
 * can name and invalidate them from a webhook (see
 * `src/app/api/revalidate/route.ts`). Only use these for non-personalized
 * catalog data — never for cart/order/customer.
 *
 * This module is intentionally free of `server-only` / `next/headers` so it can
 * be imported by catalog data files that also end up in client bundles.
 */
export const CACHE_TAGS = {
  products: 'products',
  product: (handle: string) => `product-${handle}`,
  offers: 'offers',
  offer: (id: string) => `offer-${id}`,
  productOffers: (productId: string) => `product-offers-${productId}`,
  collections: 'collections',
  collection: (handle: string) => `collection-${handle}`,
  categories: 'categories',
  category: (handle: string) => `category-${handle}`,
} as const;

/**
 * Catalog fetch cache. Tags still let the backend webhook bust entries
 * immediately; the TTL is a fallback so new products/offers show even when
 * STOREFRONT_REVALIDATE_URL is not set (staging).
 */
export const getGlobalCacheOptions = (
  base: string,
  scoped?: string
): { revalidate: number; tags: string[] } => {
  const tags = scoped ? [base, scoped] : [base];
  return { revalidate: 30, tags };
};
