import { MedusaContainer } from "@medusajs/framework/types"
import {
  ContainerRegistrationKeys,
  MedusaError,
} from "@medusajs/framework/utils"

import { createOffersWorkflow } from "../../workflows/offer/workflows/create-offers"
import { updateOffersWorkflow } from "../../workflows/offer/workflows/update-offers"

const MARKETPLACE_SHIPPING_PROFILE = "Marketplace Shipping"

type OfferRow = {
  id: string
  seller_id?: string | null
  prices?: Array<{ id: string; currency_code?: string | null; amount?: number | null }> | null
}

export async function readVariantPrice(
  scope: MedusaContainer,
  variantId: string,
  sellerId: string,
): Promise<{ amount: number | null; currency_code: string }> {
  const query = scope.resolve(ContainerRegistrationKeys.QUERY)
  const currencyCode = await sellerCurrency(scope, sellerId)
  const { data } = await query.graph({
    entity: "offer",
    fields: ["id", "seller_id", "prices.amount", "prices.currency_code"],
    filters: { variant_id: variantId, seller_id: sellerId },
  })
  const offer = (data as OfferRow[])[0]
  const price = offer?.prices?.find((row) => row.currency_code === currencyCode) ?? offer?.prices?.[0]
  return {
    amount: typeof price?.amount === "number" ? price.amount : null,
    currency_code: currencyCode,
  }
}

export async function setVariantPrice(
  scope: MedusaContainer,
  input: {
    sellerId: string
    actorId: string
    productId: string
    variantId: string
    amount: number
  },
): Promise<{ offer_id: string; amount: number; currency_code: string }> {
  const query = scope.resolve(ContainerRegistrationKeys.QUERY)
  const {
    data: [variant],
  } = await query.graph({
    entity: "product_variant",
    fields: ["id", "sku", "title", "product.id"],
    filters: { id: input.variantId },
  })
  const productId = (variant as { product?: { id?: string } } | undefined)?.product?.id
  if (!variant || productId !== input.productId) {
    throw new MedusaError(
      MedusaError.Types.NOT_FOUND,
      `Variant with id ${input.variantId} was not found`,
    )
  }

  const { data: offers } = await query.graph({
    entity: "offer",
    fields: ["id", "seller_id", "prices.id", "prices.currency_code", "prices.amount"],
    filters: { variant_id: input.variantId },
  })
  const rows = offers as OfferRow[]
  const foreign = rows.find((offer) => offer.seller_id && offer.seller_id !== input.sellerId)
  if (foreign) {
    throw new MedusaError(
      MedusaError.Types.NOT_ALLOWED,
      "This variant already has a seller offer",
    )
  }

  const currencyCode = await sellerCurrency(scope, input.sellerId)
  const own = rows.find((offer) => offer.seller_id === input.sellerId)
  if (own) {
    await updateOffersWorkflow(scope).run({
      input: {
        offers: [
          {
            id: own.id,
            prices: [{ amount: input.amount, currency_code: currencyCode }],
          },
        ],
      },
    })
    return { offer_id: own.id, amount: input.amount, currency_code: currencyCode }
  }

  const sku =
    (variant as { sku?: string | null }).sku?.trim() || input.variantId
  const { result } = await createOffersWorkflow(scope).run({
    input: {
      offers: [
        {
          seller_id: input.sellerId,
          created_by: input.actorId,
          variant_id: input.variantId,
          sku,
          shipping_profile_id: await marketplaceShippingProfileId(scope),
          manage_inventory: false,
          prices: [{ amount: input.amount, currency_code: currencyCode }],
          inventory_items: [
            {
              title: (variant as { title?: string | null }).title || sku,
              sku,
            },
          ],
        },
      ],
    },
  })

  return {
    offer_id: result[0].id,
    amount: input.amount,
    currency_code: currencyCode,
  }
}

export async function singleProductOwnerId(
  scope: MedusaContainer,
  productId: string,
): Promise<string> {
  const query = scope.resolve(ContainerRegistrationKeys.QUERY)
  const { data } = await query.graph({
    entity: "product_seller",
    fields: ["seller_id"],
    filters: { product_id: productId },
  })
  const sellerIds = Array.from(
    new Set(
      (data as { seller_id?: string | null }[])
        .map((row) => row.seller_id)
        .filter((id): id is string => Boolean(id)),
    ),
  )
  if (sellerIds.length !== 1) {
    throw new MedusaError(
      MedusaError.Types.NOT_ALLOWED,
      "This product does not have a single seller",
    )
  }
  return sellerIds[0]
}

async function sellerCurrency(scope: MedusaContainer, sellerId: string): Promise<string> {
  const query = scope.resolve(ContainerRegistrationKeys.QUERY)
  const {
    data: [seller],
  } = await query.graph({
    entity: "seller",
    fields: ["currency_code"],
    filters: { id: sellerId },
  })
  return (seller as { currency_code?: string | null } | undefined)?.currency_code || "ils"
}

async function marketplaceShippingProfileId(scope: MedusaContainer): Promise<string> {
  const query = scope.resolve(ContainerRegistrationKeys.QUERY)
  const { data: named } = await query.graph({
    entity: "shipping_profile",
    fields: ["id"],
    filters: { name: MARKETPLACE_SHIPPING_PROFILE },
  })
  const namedId = (named as { id?: string }[])[0]?.id
  if (namedId) {
    return namedId
  }
  const { data: defaults } = await query.graph({
    entity: "shipping_profile",
    fields: ["id", "type"],
    filters: { type: "default" },
  })
  const fallback = (defaults as { id?: string }[])[0]?.id
  if (!fallback) {
    throw new MedusaError(
      MedusaError.Types.NOT_FOUND,
      "Marketplace shipping profile was not found",
    )
  }
  return fallback
}
