import { createStep, StepResponse } from "@medusajs/framework/workflows-sdk"
import {
  ContainerRegistrationKeys,
  MedusaError,
} from "@medusajs/framework/utils"

export type AssertSingleSellerOfferInput = {
  offers: Array<{ variant_id: string; seller_id: string }>
}

/**
 * A variant belongs to one seller. A second offer, from anyone, is refused.
 */
export const assertSingleSellerOfferStep = createStep(
  "assert-single-seller-offer",
  async (input: AssertSingleSellerOfferInput, { container }) => {
    const query = container.resolve(ContainerRegistrationKeys.QUERY)
    const variantIds = Array.from(
      new Set(input.offers.map((offer) => offer.variant_id).filter(Boolean)),
    )
    if (!variantIds.length) {
      return new StepResponse(null)
    }

    const { data } = await query.graph({
      entity: "offer",
      fields: ["id", "variant_id", "seller_id"],
      filters: { variant_id: variantIds },
    })
    const existing = data as Array<{
      variant_id?: string | null
      seller_id?: string | null
    }>

    const claimed = new Set<string>()
    for (const offer of input.offers) {
      if (claimed.has(offer.variant_id)) {
        throw new MedusaError(
          MedusaError.Types.NOT_ALLOWED,
          "This variant already has a seller offer",
        )
      }
      claimed.add(offer.variant_id)
      const taken = existing.find(
        (row) => row.variant_id === offer.variant_id,
      )
      if (taken) {
        throw new MedusaError(
          MedusaError.Types.NOT_ALLOWED,
          "This variant already has a seller offer",
        )
      }
    }

    return new StepResponse(null)
  },
)
