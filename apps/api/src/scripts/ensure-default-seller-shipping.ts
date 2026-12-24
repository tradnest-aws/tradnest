import { ExecArgs } from "@medusajs/framework/types"
import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils"
import { MercurModules } from "@mercurjs/types"
import {
  createSellerShippingOptionsWorkflow,
  createSellerStockLocationsWorkflow,
} from "@mercurjs/core/workflows"
import {
  createLocationFulfillmentSetWorkflow,
  createServiceZonesWorkflow,
  createShippingProfilesWorkflow,
  linkSalesChannelsToStockLocationWorkflow,
} from "@medusajs/medusa/core-flows"

const COUNTRY = "il"
const CURRENCY = "ils"
const PROFILE_NAME = "Marketplace Shipping"
const OPTION_NAME = "משלוח"

type SellerRow = {
  id?: string
  name?: string | null
}

type LocationLink = {
  stock_location_id?: string
  stock_location?: {
    id?: string
    fulfillment_sets?: Array<{
      id?: string
      service_zones?: Array<{
        id?: string
        geo_zones?: Array<{ country_code?: string | null }>
      }>
    }> | null
  } | null
}

type OptionLink = {
  shipping_option_id?: string
  shipping_option?: { shipping_profile_id?: string | null } | null
}

type OfferRow = {
  id?: string
  shipping_profile_id?: string | null
}

type OfferWriter = {
  updateOffers: (
    updates: Array<{
      selector: { id: string }
      data: { shipping_profile_id: string }
    }>
  ) => Promise<unknown>
}

function asId(value: string | undefined | null): string {
  return value ?? ""
}

export default async function ensureDefaultSellerShipping({
  container,
}: ExecArgs) {
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const link = container.resolve(ContainerRegistrationKeys.LINK)

  const { data: stores } = await query.graph({
    entity: "store",
    fields: ["id", "default_sales_channel_id", "default_location_id"],
  })
  const store = stores[0] as
    | { id?: string; default_sales_channel_id?: string | null }
    | undefined
  const salesChannelId = store?.default_sales_channel_id ?? ""

  const { data: regions } = await query.graph({
    entity: "region",
    fields: ["id", "currency_code", "countries.iso_2"],
  })
  const israelRegion = (
    regions as Array<{
      id?: string
      currency_code?: string
      countries?: Array<{ iso_2?: string }>
    }>
  ).find((region) =>
    (region.countries ?? []).some(
      (country) => country.iso_2?.toLowerCase() === COUNTRY
    )
  )
  const regionId = israelRegion?.id ?? ""

  let shippingProfileId = ""
  const { data: existingProfiles } = await query.graph({
    entity: "shipping_profile",
    fields: ["id"],
    filters: { name: PROFILE_NAME },
  })
  if (existingProfiles[0]?.id) {
    shippingProfileId = existingProfiles[0].id as string
  } else {
    const {
      result: [createdProfile],
    } = await createShippingProfilesWorkflow(container).run({
      input: { data: [{ name: PROFILE_NAME, type: "default" }] },
    })
    shippingProfileId = createdProfile.id
  }

  const { data: defaultProfiles } = await query.graph({
    entity: "shipping_profile",
    fields: ["id"],
    filters: { type: "default" },
  })
  const defaultProfileIds = (defaultProfiles as Array<{ id?: string }>)
    .map((profile) => profile.id)
    .filter((id): id is string => !!id)

  const { data: sellers } = await query.graph({
    entity: "seller",
    fields: ["id", "name"],
    pagination: { take: 200 },
  })

  let createdOptions = 0
  for (const seller of sellers as SellerRow[]) {
    const sellerId = asId(seller.id)
    if (!sellerId) {
      continue
    }
    try {

    const { data: locationLinks } = await query.graph({
      entity: "stock_location_seller",
      fields: [
        "stock_location_id",
        "stock_location.id",
        "stock_location.fulfillment_sets.id",
        "stock_location.fulfillment_sets.service_zones.id",
        "stock_location.fulfillment_sets.service_zones.geo_zones.country_code",
      ],
      filters: { seller_id: sellerId },
    })

    let locations = locationLinks as LocationLink[]
    if (!locations.length) {
      const { result: created } = await createSellerStockLocationsWorkflow(
        container
      ).run({
        input: {
          seller_id: sellerId,
          locations: [
            {
              name: `מחסן ${seller.name || sellerId}`,
              address: {
                city: "תל אביב",
                country_code: COUNTRY.toUpperCase(),
                address_1: "ישראל",
              },
            },
          ],
        },
      })
      locations = created.map((location) => ({
        stock_location_id: location.id,
        stock_location: { id: location.id, fulfillment_sets: [] },
      }))
    }

    let serviceZoneId = ""
    for (const locationLink of locations) {
      const locationId =
        asId(locationLink.stock_location?.id) ||
        asId(locationLink.stock_location_id)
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

      try {
        await link.create({
          [Modules.STOCK_LOCATION]: { stock_location_id: locationId },
          [Modules.FULFILLMENT]: { fulfillment_provider_id: "manual_manual" },
        })
      } catch {
        // already linked
      }

      let fulfillmentSetId = asId(
        locationLink.stock_location?.fulfillment_sets?.[0]?.id
      )
      if (!fulfillmentSetId) {
        await createLocationFulfillmentSetWorkflow(container).run({
          input: {
            location_id: locationId,
            fulfillment_set_data: {
              name: `משלוחים ${seller.name || sellerId}`,
              type: "shipping",
            },
          },
        })
        const {
          data: [refetched],
        } = await query.graph({
          entity: "stock_location",
          fields: [
            "id",
            "fulfillment_sets.id",
            "fulfillment_sets.service_zones.id",
            "fulfillment_sets.service_zones.geo_zones.country_code",
          ],
          filters: { id: locationId },
        })
        const refreshed = refetched as LocationLink["stock_location"]
        fulfillmentSetId = asId(refreshed?.fulfillment_sets?.[0]?.id)
        locationLink.stock_location = refreshed
      }

      const sets = locationLink.stock_location?.fulfillment_sets ?? []
      for (const set of sets) {
        for (const zone of set.service_zones ?? []) {
          const coversIsrael = (zone.geo_zones ?? []).some(
            (geo) => geo.country_code?.toLowerCase() === COUNTRY
          )
          if (coversIsrael && zone.id) {
            serviceZoneId = zone.id
          }
        }
      }

      if (!serviceZoneId && fulfillmentSetId) {
        const { result: zones } = await createServiceZonesWorkflow(
          container
        ).run({
          input: {
            data: [
              {
                fulfillment_set_id: fulfillmentSetId,
                name: "ישראל",
                geo_zones: [
                  { country_code: COUNTRY, type: "country" as const },
                ],
              },
            ],
          },
        })
        serviceZoneId = zones[0]?.id ?? ""
      }
    }

    const { data: optionLinks } = await query.graph({
      entity: "shipping_option_seller",
      fields: ["shipping_option_id", "shipping_option.shipping_profile_id"],
      filters: { seller_id: sellerId },
    })
    const existingProfiles = new Set(
      (optionLinks as OptionLink[])
        .map((link) => link.shipping_option?.shipping_profile_id)
        .filter((id): id is string => !!id)
    )

    const profileIds = new Set<string>()
    if (shippingProfileId) {
      profileIds.add(shippingProfileId)
    }
    for (const profileId of defaultProfileIds) {
      profileIds.add(profileId)
    }
    const { data: sellerOffers } = await query.graph({
      entity: "offer",
      fields: ["id", "shipping_profile_id"],
      filters: { seller_id: sellerId },
      pagination: { take: 500 },
    })
    for (const offer of sellerOffers as OfferRow[]) {
      if (offer.shipping_profile_id) {
        profileIds.add(offer.shipping_profile_id)
      }
    }

    const prices: Array<
      | { currency_code: string; amount: number }
      | { region_id: string; amount: number }
    > = [{ currency_code: CURRENCY, amount: 0 }]
    if (regionId) {
      prices.push({ region_id: regionId, amount: 0 })
    }

    const missingProfiles = [...profileIds].filter(
      (profileId) => !existingProfiles.has(profileId)
    )
    if (serviceZoneId && missingProfiles.length) {
      await createSellerShippingOptionsWorkflow(container).run({
        input: {
          seller_id: sellerId,
          shipping_options: missingProfiles.map((profileId) => ({
            name: OPTION_NAME,
            price_type: "flat" as const,
            provider_id: "manual_manual",
            service_zone_id: serviceZoneId,
            shipping_profile_id: profileId,
            type: {
              label: OPTION_NAME,
              description: "משלוח ברירת מחדל",
              code: "standard",
            },
            prices,
            rules: [
              { attribute: "enabled_in_store", value: "true", operator: "eq" },
              { attribute: "is_return", value: "false", operator: "eq" },
            ],
          })),
        },
      })
      createdOptions += missingProfiles.length
      for (const profileId of missingProfiles) {
        existingProfiles.add(profileId)
      }
    }

    const optionProfile =
      [...existingProfiles][0] || shippingProfileId || defaultProfileIds[0] || ""
    const offersToAlign = (sellerOffers as OfferRow[]).filter(
      (offer) =>
        !!offer.id &&
        !!optionProfile &&
        offer.shipping_profile_id !== optionProfile
    )
    if (offersToAlign.length) {
      const offerService = container.resolve<OfferWriter>(MercurModules.OFFER)
      await offerService.updateOffers(
        offersToAlign.map((offer) => ({
          selector: { id: offer.id as string },
          data: { shipping_profile_id: optionProfile },
        }))
      )
    }
    } catch (error) {
      console.warn(
        `ensure-default-seller-shipping: skipped seller ${sellerId}:`,
        error instanceof Error ? error.message : error
      )
    }
  }

  console.log(
    `ensure-default-seller-shipping: created ${createdOptions} default shipping options`
  )
}
