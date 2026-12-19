import {
  AuthenticatedMedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http"
import { MedusaError } from "@medusajs/framework/utils"
import { z } from "zod"

import {
  readVariantPrice,
  setVariantPrice,
} from "../../../../../../utils/set-variant-price"

const SetVariantPrice = z.object({
  amount: z.number().nonnegative(),
})

export const GET = async (
  req: AuthenticatedMedusaRequest,
  res: MedusaResponse,
) => {
  const price = await readVariantPrice(
    req.scope,
    req.params.variant_id,
    req.seller_context!.seller_id,
  )
  res.json(price)
}

export const POST = async (
  req: AuthenticatedMedusaRequest,
  res: MedusaResponse,
) => {
  const parsed = SetVariantPrice.safeParse(req.body)
  if (!parsed.success) {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      "Enter a price of zero or more",
    )
  }

  const price = await setVariantPrice(req.scope, {
    sellerId: req.seller_context!.seller_id,
    actorId: req.auth_context.actor_id,
    productId: req.params.id,
    variantId: req.params.variant_id,
    amount: parsed.data.amount,
  })
  res.status(200).json(price)
}
