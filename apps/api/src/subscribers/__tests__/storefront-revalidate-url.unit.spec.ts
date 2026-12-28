import { resolveStorefrontRevalidateUrl } from "../storefront-revalidate-url"

describe("resolveStorefrontRevalidateUrl", () => {
  it("appends /api/revalidate to a storefront origin", () => {
    expect(resolveStorefrontRevalidateUrl("http://127.0.0.1:3000")).toBe(
      "http://127.0.0.1:3000/api/revalidate"
    )
    expect(resolveStorefrontRevalidateUrl("http://13.51.107.76/")).toBe(
      "http://13.51.107.76/api/revalidate"
    )
  })

  it("leaves an already-complete webhook path unchanged", () => {
    expect(
      resolveStorefrontRevalidateUrl("http://127.0.0.1:3000/api/revalidate")
    ).toBe("http://127.0.0.1:3000/api/revalidate")
  })
})
