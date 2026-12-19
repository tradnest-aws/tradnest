type VariantOfferPrice = {
  amount?: number | null
  currency_code?: string | null
}

type VariantWithOffers = {
  offers?: Array<{
    prices?: VariantOfferPrice[] | null
  }> | null
}

export function variantListPrice(variant: VariantWithOffers): {
  amount: number
  currency_code: string
} | null {
  const prices = variant.offers?.[0]?.prices ?? []
  const price =
    prices.find((row) => row.currency_code === "ils") ?? prices[0]

  if (typeof price?.amount !== "number") {
    return null
  }

  return {
    amount: price.amount,
    currency_code: price.currency_code || "ils",
  }
}
