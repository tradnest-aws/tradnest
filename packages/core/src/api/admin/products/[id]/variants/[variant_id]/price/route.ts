import {
  AuthenticatedMedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http"
import { MedusaError } from "@medusajs/framework/utils"
import { z } from "zod"

import {
  readVariantPrice,
  setVariantPrice,
  singleProductOwnerId,
} from "../../../../../../utils/set-variant-price"

const SetVariantPrice = z.object({
  amount: z.number().nonnegative(),
})

export const GET = async (
  req: AuthenticatedMedusaRequest,
  res: MedusaResponse,
) => {
  const sellerId = await singleProductOwnerId(req.scope, req.params.id)
  const price = await readVariantPrice(req.scope, req.params.variant_id, sellerId)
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

  const sellerId = await singleProductOwnerId(req.scope, req.params.id)
  const price = await setVariantPrice(req.scope, {
    sellerId,
    actorId: req.auth_context.actor_id,
    productId: req.params.id,
    variantId: req.params.variant_id,
    amount: parsed.data.amount,
  })
  res.status(200).json(price)
}
