import {
  DEFAULT_OFFER_STOCKED_QUANTITY,
  defaultOfferLocationLevels,
} from "../default-offer-stock"

describe("defaultOfferLocationLevels", () => {
  it("keeps explicit stock levels", () => {
    expect(
      defaultOfferLocationLevels("loc_1", [
        { location_id: "loc_2", stocked_quantity: 3 },
      ])
    ).toEqual([{ location_id: "loc_2", stocked_quantity: 3 }])
  })

  it("fills 100 at the seller location when stock levels are omitted", () => {
    expect(defaultOfferLocationLevels("loc_1")).toEqual([
      {
        location_id: "loc_1",
        stocked_quantity: DEFAULT_OFFER_STOCKED_QUANTITY,
      },
    ])
    expect(defaultOfferLocationLevels("loc_1", [])).toEqual([
      {
        location_id: "loc_1",
        stocked_quantity: DEFAULT_OFFER_STOCKED_QUANTITY,
      },
    ])
  })

  it("returns no levels when there is no location to attach", () => {
    expect(defaultOfferLocationLevels(null)).toEqual([])
  })
})
