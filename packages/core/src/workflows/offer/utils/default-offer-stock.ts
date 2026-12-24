export const DEFAULT_OFFER_STOCKED_QUANTITY = 100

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
