import Image from "next/image"

import { TradeBuyBox } from "@/components/marketplace/TradeBuyBox"
import { categoryLabel } from "@/lib/catalog/category-labels"
import { toMarketListing } from "@/lib/catalog/market-listing"
import { listOffers } from "@/lib/data/offers"
import { listProducts } from "@/lib/data/products"
import { retrieveCustomer } from "@/lib/data/customer"
import { getBuyboxWinner, getOfferAmount, getOfferCurrency, getOfferStock, rankOffers, type StoreOffer } from "@/lib/helpers/buybox"
import { hasConnectedBusinessAccount } from "@/lib/helpers/business-account"
import { storefrontMediaSrc } from "@/lib/helpers/media-src"
import { getStorefrontLanguage } from "@/lib/i18n/language-cookie"
import { getMarketCopy } from "@/lib/i18n/market-copy"
import NotFound from "@/app/not-found"

export const ProductDetailsPage = async ({
  handle,
  locale,
}: {
  handle: string
  locale: string
}) => {
  const language = await getStorefrontLanguage()
  const t = getMarketCopy(language)
  const [customer, prod] = await Promise.all([
    retrieveCustomer().catch(() => null),
    listProducts({
      countryCode: locale,
      queryParams: { handle: [handle], limit: 1 },
    }).then(({ response }) => response.products[0]),
  ])

  if (!prod) return <NotFound />
  const catalogProduct = prod as typeof prod & {
    seller?: { store_status?: string }
  }
  if (catalogProduct.seller?.store_status === "SUSPENDED") return <NotFound />

  const { offers } = await listOffers({
    productId: prod.id,
    countryCode: locale,
  })
  const ranked = rankOffers(offers as StoreOffer[])
  const winner = getBuyboxWinner(ranked)
  const categoryHandles =
    prod.categories?.map((category) => category.handle).filter((item): item is string => Boolean(item)) ??
    []
  const listing = winner
    ? toMarketListing({ ...winner, categoryHandles })
    : null
  const seller = winner?.seller
  const image = prod.images?.[0]?.url || prod.thumbnail || "/images/placeholder.svg"
  const categoryNames = (prod.categories ?? [])
    .map((category) =>
      category.handle ? categoryLabel(category.handle, category.name, language) : category.name
    )
    .filter(Boolean)

  return (
    <article className="product-page" data-testid="product-details-page">
      <div className="product-stage">
        <div className="modal-product-image">
          <Image
            src={storefrontMediaSrc(image)}
            alt={prod.title}
            fill
            sizes="(min-width: 1024px) 44vw, 100vw"
            priority
          />
        </div>
        <div className="modal-product-info">
          {categoryNames.length ? (
            <div className="modal-breadcrumb">{categoryNames.join(" / ")}</div>
          ) : null}
          <p className="modal-brand">{seller?.name || t.verifiedSuppliers}</p>
          <h2>{prod.title}</h2>
          {prod.description ? <p className="product-description">{prod.description}</p> : null}
          <TradeBuyBox
            language={language}
            locale={locale}
            businessConnected={hasConnectedBusinessAccount(customer)}
            isLoggedIn={Boolean(customer)}
            offerId={winner?.id ?? null}
            sellerId={winner?.seller_id || seller?.id || ""}
            sellerName={seller?.name || listing?.sellerName || ""}
            sellerHandle={seller?.handle || ""}
            sellerLocation={seller?.address?.city?.trim() || t.israel}
            price={winner ? getOfferAmount(winner) : null}
            currency={winner ? getOfferCurrency(winner) : "ils"}
            stock={winner ? getOfferStock(winner) : 0}
            packSize={listing?.packSize ?? null}
          />
        </div>
      </div>
    </article>
  )
}
