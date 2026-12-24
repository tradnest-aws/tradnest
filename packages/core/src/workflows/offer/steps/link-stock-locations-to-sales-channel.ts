import { createStep, StepResponse } from "@medusajs/framework/workflows-sdk"
import { linkSalesChannelsToStockLocationWorkflow } from "@medusajs/core-flows"

type LinkStockLocationsToSalesChannelInput = {
  location_ids: string[]
  sales_channel_id: string
}

export const linkStockLocationsToSalesChannelStep = createStep(
  "link-stock-locations-to-sales-channel",
  async (input: LinkStockLocationsToSalesChannelInput, { container }) => {
    const locationIds = [...new Set(input.location_ids.filter(Boolean))]
    if (!locationIds.length || !input.sales_channel_id) {
      return new StepResponse(locationIds)
    }

    for (const id of locationIds) {
      await linkSalesChannelsToStockLocationWorkflow(container).run({
        input: {
          id,
          add: [input.sales_channel_id],
        },
      })
    }

    return new StepResponse(locationIds)
  }
)
