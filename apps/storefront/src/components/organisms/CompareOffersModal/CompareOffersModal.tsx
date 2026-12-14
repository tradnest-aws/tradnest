"use client"

import { Badge, Button } from "@/components/atoms"
import { SellerAvatar } from "@/components/cells/SellerAvatar/SellerAvatar"
import { Modal } from "@/components/molecules/Modal/Modal"
import { useSupplierCart } from "@/components/marketplace/useSupplierCart"
import { useSession } from "@/components/providers"
import { convertToLocale } from "@/lib/helpers/money"
import { useCopy } from "@/lib/i18n/useCopy"
import {
  getOfferAmount,
  getOfferCurrency,
  getOfferStock,
  isPurchasable,
  rankOffers,
  StoreOffer,
} from "@/lib/helpers/buybox"

export const CompareOffersModal = ({
  offers,
  locale,
  variantLabel,
  onClose,
}: {
  offers: StoreOffer[]
  locale: string
  variantLabel?: string
  onClose: () => void
}) => {
  const t = useCopy()
  const { isLoggedIn, businessConnected, language } = useSession()
  const { requestAdd, dialog, isAddingItem } = useSupplierCart({
    language,
    locale,
    businessConnected,
    isLoggedIn,
  })

  const ranked = rankOffers(offers)

  const handleAdd = async (offer: StoreOffer) => {
    if (isLoggedIn && businessConnected && !isPurchasable(offer)) return
    await requestAdd({
      offerId: offer.id,
      sellerId: offer.seller_id,
      sellerName: offer.seller?.name || t.sellerFallback,
      countryCode: locale,
    })
  }

  return (
    <>
    <Modal
      heading={t.compareOffersHeading(ranked.length)}
      onClose={onClose}
      data-testid="compare-offers-modal"
    >
      <div className="flex flex-col gap-3 p-4">
        {variantLabel && (
          <p className="label-md text-secondary" data-testid="compare-offers-variant">
            {variantLabel}
          </p>
        )}
        {ranked.map((offer, index) => {
          const amount = getOfferAmount(offer)
          const stock = getOfferStock(offer)
          const buyable = isPurchasable(offer)

          return (
            <div
              key={offer.id}
              className="flex items-center justify-between gap-4 border border-primary/10 rounded-2xl p-4"
              data-testid="compare-offer-row"
              data-offer-id={offer.id}
            >
              <div className="flex items-center gap-3 min-w-0">
                <SellerAvatar
                  photo={offer.seller?.logo || ""}
                  size={40}
                  alt={offer.seller?.name || t.sellerFallback}
                />
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <p className="label-lg text-primary truncate">
                      {offer.seller?.name || t.sellerFallback}
                    </p>
                    {index === 0 && buyable && (
                      <Badge className="bg-positive">{t.bestPrice}</Badge>
                    )}
                    {offer.seller?.is_premium && (
                      <Badge className="bg-warning">{t.premium}</Badge>
                    )}
                  </div>
                  <p className="label-sm text-secondary">
                    {buyable ? t.inStockCount(stock) : t.outOfStock}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-4 shrink-0">
                <span className="heading-sm text-primary" data-testid="compare-offer-price">
                  {!businessConnected
                    ? t.loginToSeePrice
                    : amount !== null
                    ? convertToLocale({
                        amount,
                        currency_code: getOfferCurrency(offer, "ils"),
                      })
                    : "—"}
                </span>
                <Button
                  size="small"
                  onClick={() => handleAdd(offer)}
                  disabled={isLoggedIn && businessConnected && (!buyable || isAddingItem)}
                  loading={isAddingItem}
                  data-testid="compare-offer-add-to-cart"
                >
                  {isLoggedIn ? t.addToCart : t.loginToOrder}
                </Button>
              </div>
            </div>
          )
        })}
      </div>
    </Modal>
    {dialog}
    </>
  )
}
