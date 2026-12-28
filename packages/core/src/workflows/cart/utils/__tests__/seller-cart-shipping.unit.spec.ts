import { sellerCartShippingError } from "../seller-cart-shipping"

describe("sellerCartShippingError", () => {
  const seller = { id: "sel_a" }
  const option = { id: "so_mkt", seller }

  it("allows complete when a seller method exists on a different profile than the offer", () => {
    expect(
      sellerCartShippingError({
        items: [
          {
            requires_shipping: true,
            offer: { seller_id: "sel_a", shipping_profile_id: "sp_offer" },
          },
        ],
        shipping_methods: [{ shipping_option_id: "so_mkt" }],
        shippingOptions: [option],
      })
    ).toBeNull()
  })

  it("rejects carts that need shipping but have no methods", () => {
    expect(
      sellerCartShippingError({
        items: [
          {
            requires_shipping: true,
            offer: { seller_id: "sel_a", shipping_profile_id: "sp_offer" },
          },
        ],
        shipping_methods: [],
        shippingOptions: [option],
      })
    ).toMatch(/No shipping method selected/)
  })
})
