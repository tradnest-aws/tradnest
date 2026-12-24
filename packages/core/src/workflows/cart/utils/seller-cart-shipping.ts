type SellerCartItem = {
  requires_shipping?: boolean | null
  offer?: {
    seller_id?: string | null
    shipping_profile_id?: string | null
  } | null
}

type SellerCartShippingOption = {
  id?: string
  seller?: { id?: string | null } | null
}

type SellerCartShippingMethod = {
  shipping_option_id?: string | null
}

export type SellerCartShippingInput = {
  items?: SellerCartItem[] | null
  shipping_methods?: SellerCartShippingMethod[] | null
  shippingOptions: SellerCartShippingOption[]
}

export function sellerCartShippingError(
  input: SellerCartShippingInput
): string | null {
  const shippingOptions = input.shippingOptions ?? []
  const sellersWithShippingOptions = new Set(
    shippingOptions
      .map((option) => option.seller?.id)
      .filter((id): id is string => !!id)
  )

  const items = input.items ?? []
  const itemsWithMissingSellerOption = items.filter((item) => {
    const sellerId = item.offer?.seller_id
    return (
      item.requires_shipping &&
      (!sellerId || !sellersWithShippingOptions.has(sellerId))
    )
  })

  if (itemsWithMissingSellerOption.length > 0) {
    return "No shipping method selected but the cart contains seller items that require shipping."
  }

  const itemsRequiringShipping = items.filter((item) => item.requires_shipping)
  const shippingMethods = input.shipping_methods ?? []

  if (itemsRequiringShipping.length > 0 && shippingMethods.length === 0) {
    return "No shipping method selected but the cart contains items that require shipping."
  }

  return null
}
