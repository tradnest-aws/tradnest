export const DEFAULT_OFFER_STOCKED_QUANTITY = 100

/** Location from the seller↔stock_location link table, not StockLocation.seller_id. */
export const sellerStockLocationIdFromLink = (
  rows:
    | Array<{
        stock_location_id?: string | null
        stock_location?: { id?: string | null } | null
      }>
    | null
    | undefined
): string => {
  const row = rows?.[0]
  return row?.stock_location?.id || row?.stock_location_id || ""
}

export const defaultOfferLocationLevels = (
  locationId: string | null | undefined,
  stockLevels?: Array<{ location_id: string; stocked_quantity: number }> | null
): Array<{ location_id: string; stocked_quantity: number }> => {
  if (stockLevels?.length) {
    return stockLevels
  }
  if (!locationId) {
    return []
  }
  return [
    {
      location_id: locationId,
      stocked_quantity: DEFAULT_OFFER_STOCKED_QUANTITY,
    },
  ]
}
