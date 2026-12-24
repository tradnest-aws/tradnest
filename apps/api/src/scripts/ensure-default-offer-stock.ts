import { ExecArgs } from "@medusajs/framework/types"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import {
  createInventoryLevelsWorkflow,
  linkSalesChannelsToStockLocationWorkflow,
  updateInventoryLevelsWorkflow,
} from "@medusajs/medusa/core-flows"

const DEFAULT_STOCK = 100

type LocationLevel = {
  location_id?: string
  stocked_quantity?: number | null
}

type OfferRow = {
  id?: string
  seller_id?: string
  inventory_item_link?: Array<{
    inventory_item_id?: string
    inventory_item?: {
      id?: string
      location_levels?: LocationLevel[] | null
    } | null
  }> | null
}

type StoreRow = {
  default_sales_channel_id?: string | null
  default_sales_channel?: {
    stock_locations?: Array<{ id?: string }> | null
  } | null
}

export default async function ensureDefaultOfferStock({ container }: ExecArgs) {
  const query = container.resolve(ContainerRegistrationKeys.QUERY)

  const { data: stores } = await query.graph({
    entity: "store",
    fields: [
      "default_sales_channel_id",
      "default_sales_channel.stock_locations.id",
    ],
  })
  const store = (stores as StoreRow[])[0]
  const salesChannelId = store?.default_sales_channel_id ?? ""
  const channelLocationId =
    store?.default_sales_channel?.stock_locations?.[0]?.id ?? ""

  const { data: offers } = await query.graph({
    entity: "offer",
    fields: [
      "id",
      "seller_id",
      "inventory_item_link.inventory_item_id",
      "inventory_item_link.inventory_item.id",
      "inventory_item_link.inventory_item.location_levels.location_id",
      "inventory_item_link.inventory_item.location_levels.stocked_quantity",
    ],
    pagination: { take: 500 },
  })

  let updated = 0
  for (const offer of offers as OfferRow[]) {
    const links = offer.inventory_item_link ?? []
    for (const link of links) {
      const inventoryItemId =
        link.inventory_item?.id || link.inventory_item_id || ""
      if (!inventoryItemId) {
        continue
      }

      const levels = link.inventory_item?.location_levels ?? []
      const existing =
        levels.find((level) => level.location_id === channelLocationId) ??
        levels[0]
      const locationId = existing?.location_id || channelLocationId
      if (!locationId) {
        continue
      }

      if (salesChannelId) {
        try {
          await linkSalesChannelsToStockLocationWorkflow(container).run({
            input: { id: locationId, add: [salesChannelId] },
          })
        } catch {
          // already linked
        }
      }

      const stocked = existing?.stocked_quantity ?? 0
      if (existing?.location_id && stocked >= DEFAULT_STOCK) {
        continue
      }

      if (existing?.location_id) {
        await updateInventoryLevelsWorkflow(container).run({
          input: {
            updates: [
              {
                inventory_item_id: inventoryItemId,
                location_id: locationId,
                stocked_quantity: DEFAULT_STOCK,
              },
            ],
          },
        })
      } else {
        await createInventoryLevelsWorkflow(container).run({
          input: {
            inventory_levels: [
              {
                inventory_item_id: inventoryItemId,
                location_id: locationId,
                stocked_quantity: DEFAULT_STOCK,
              },
            ],
          },
        })
      }
      updated += 1
    }
  }

  console.log(
    `ensure-default-offer-stock: set ${updated} inventory levels to ${DEFAULT_STOCK}`
  )
}
