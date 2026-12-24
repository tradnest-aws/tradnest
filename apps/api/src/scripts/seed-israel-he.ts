import { ExecArgs } from "@medusajs/framework/types"
import {
  ContainerRegistrationKeys,
  Modules,
  toHandle,
} from "@medusajs/framework/utils"
import {
  ProductStatus,
  type CreateOfferDTO,
  type CreateProductDTO,
} from "@mercurjs/types"
import {
  approveSellerWorkflow,
  createOffersWorkflow,
  createProductsWorkflow,
  createSellerAccountWorkflow,
  createSellerShippingOptionsWorkflow,
  createSellerStockLocationsWorkflow,
  updateProductCategoryWithImagesWorkflow,
} from "@mercurjs/core/workflows"
import {
  createLocationFulfillmentSetWorkflow,
  createProductCategoriesWorkflow,
  createRegionsWorkflow,
  createSalesChannelsWorkflow,
  createServiceZonesWorkflow,
  createShippingProfilesWorkflow,
  createTaxRegionsWorkflow,
  linkSalesChannelsToStockLocationWorkflow,
  updateProductsWorkflow,
  updateStoresStep,
  updateStoresWorkflow,
} from "@medusajs/medusa/core-flows"
import {
  createWorkflow,
  transform,
  WorkflowResponse,
} from "@medusajs/framework/workflows-sdk"
import {
  ISRAEL_COUNTRY,
  ISRAEL_CURRENCY,
  findMissingIsraelCategories,
  isDuplicateCategoryError,
  israelCategories,
  israelProducts,
  israelSellerEmailByCategory,
  israelSellers,
} from "./seed-israel-catalog"

const SELLER_PASSWORD = "supersecret"

const updateStoreCurrencies = createWorkflow(
  "update-store-currencies-israel",
  (input: {
    supported_currencies: { currency_code: string; is_default?: boolean }[]
    store_id: string
  }) => {
    const normalizedInput = transform({ input }, (data) => ({
      selector: { id: data.input.store_id },
      update: {
        supported_currencies: data.input.supported_currencies.map((currency) => ({
          currency_code: currency.currency_code,
          is_default: currency.is_default ?? false,
        })),
      },
    }))
    const stores = updateStoresStep(normalizedInput)
    return new WorkflowResponse(stores)
  }
)

export default async function seedIsraelHebrew({
  container,
}: ExecArgs): Promise<void> {
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
  const link = container.resolve(ContainerRegistrationKeys.LINK)
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const salesChannelModuleService = container.resolve(Modules.SALES_CHANNEL)
  const storeModuleService = container.resolve(Modules.STORE)
  const regionModuleService = container.resolve(Modules.REGION)
  const taxModuleService = container.resolve(Modules.TAX)
  const productModule = container.resolve(Modules.PRODUCT)
  const authModuleService = container.resolve(Modules.AUTH)

  logger.info("Seeding Israel (ILS) store, Hebrew sellers and products...")

  const [store] = await storeModuleService.listStores()
  let defaultSalesChannel = await salesChannelModuleService.listSalesChannels({
    name: "Default Sales Channel",
  })
  if (!defaultSalesChannel.length) {
    const { result } = await createSalesChannelsWorkflow(container).run({
      input: { salesChannelsData: [{ name: "Default Sales Channel" }] },
    })
    defaultSalesChannel = result
  }

  await updateStoreCurrencies(container).run({
    input: {
      store_id: store.id,
      supported_currencies: [{ currency_code: ISRAEL_CURRENCY, is_default: true }],
    },
  })

  await updateStoresWorkflow(container).run({
    input: {
      selector: { id: store.id },
      update: {
        name: "AZTrade",
        default_sales_channel_id: defaultSalesChannel[0].id,
      },
    },
  })

  const existingRegions = await regionModuleService.listRegions(
    {},
    { relations: ["countries"] }
  )
  let region = existingRegions.find((item) =>
    item.countries?.some((country) => country.iso_2 === ISRAEL_COUNTRY)
  )
  if (!region) {
    const assigned = new Set(
      existingRegions.flatMap((item) =>
        (item.countries ?? []).map((country) => country.iso_2)
      )
    )
    if (assigned.has(ISRAEL_COUNTRY)) {
      throw new Error("Israel is assigned to a region that failed to resolve")
    }
    const { result } = await createRegionsWorkflow(container).run({
      input: {
        regions: [
          {
            name: "ישראל",
            currency_code: ISRAEL_CURRENCY,
            countries: [ISRAEL_COUNTRY],
            payment_providers: ["pp_system_default"],
          },
        ],
      },
    })
    region = result[0]
  }
  if (!region) {
    throw new Error("Israel region is missing")
  }

  const existingTax = await taxModuleService.listTaxRegions({
    country_code: ISRAEL_COUNTRY,
  })
  if (!existingTax.length) {
    await createTaxRegionsWorkflow(container).run({
      input: [
        { country_code: ISRAEL_COUNTRY, provider_id: "tp_system" },
      ],
    })
  }

  type SeededCategory = {
    id: string
    name: string
    handle?: string | null
    metadata?: Record<string, unknown> | null
  }
  const catByName = new Map<string, SeededCategory>()
  const catByHandle = new Map<string, SeededCategory>()
  const rememberCategory = (category: SeededCategory) => {
    catByName.set(category.name, category)
    if (category.handle) {
      catByHandle.set(category.handle, category)
    }
  }

  const { data: existingCatRows } = await query.graph({
    entity: "product_category",
    fields: ["id", "name", "handle", "metadata"],
    pagination: { take: 1000, skip: 0 },
  })
  for (const category of existingCatRows as SeededCategory[]) {
    rememberCategory(category)
  }
  const listedCats = await productModule.listProductCategories(
    {},
    { take: 1000 }
  )
  for (const category of listedCats) {
    rememberCategory(category)
  }

  const missing = findMissingIsraelCategories(israelCategories, [
    ...catByName.values(),
    ...catByHandle.values(),
  ])
  for (const [rank, category] of missing.entries()) {
    try {
      const { result } = await createProductCategoriesWorkflow(container).run({
        input: {
          product_categories: [
            {
              name: category.name,
              handle: category.handle,
              is_active: true,
              rank,
            },
          ],
        },
      })
      if (result[0]) {
        rememberCategory(result[0])
      }
    } catch (error) {
      if (!isDuplicateCategoryError(error)) {
        throw error
      }
      logger.info(
        `Category handle "${category.handle}" already exists, reusing.`
      )
      const reused = await productModule.listProductCategories(
        { handle: category.handle },
        { take: 1, withDeleted: true }
      )
      if (reused[0]) {
        rememberCategory(reused[0])
        continue
      }
      const { data: graphReuse } = await query.graph({
        entity: "product_category",
        fields: ["id", "name", "handle", "metadata"],
        filters: { handle: category.handle },
      })
      if (graphReuse[0]) {
        rememberCategory(graphReuse[0] as SeededCategory)
      }
    }
  }
  const resolveCategory = (name: string) => {
    const meta = israelCategories.find((category) => category.name === name)
    return (
      catByName.get(name) ??
      (meta ? catByHandle.get(meta.handle) : undefined) ??
      catByHandle.get(name)
    )
  }

  const storefrontOrigin = (
    process.env.STOREFRONT_URL ||
    process.env.NEXT_PUBLIC_BASE_URL ||
    ""
  ).replace(/\/$/, "")

  for (const categoryMeta of israelCategories) {
    const category = resolveCategory(categoryMeta.name)
    if (!category) {
      continue
    }
    const localIcon = `/images/categories/${categoryMeta.handle}.png`
    const iconUrl = storefrontOrigin
      ? `${storefrontOrigin}${localIcon}`
      : categoryMeta.iconUrl
    await updateProductCategoryWithImagesWorkflow(container).run({
      input: {
        id: category.id,
        update: {
          metadata: {
            ...((category.metadata as Record<string, unknown> | null) || {}),
            image_url: localIcon,
          },
        },
        icon: iconUrl,
        media: [{ url: iconUrl, is_thumbnail: true }],
      },
    })
    logger.info(`Set icon for category "${categoryMeta.name}"`)
  }

  let sharedShippingProfileId: string
  const { data: existingProfiles } = await query.graph({
    entity: "shipping_profile",
    fields: ["id"],
    filters: { name: "Marketplace Shipping" },
  })
  if (existingProfiles[0]) {
    sharedShippingProfileId = existingProfiles[0].id as string
  } else {
    const {
      result: [createdProfile],
    } = await createShippingProfilesWorkflow(container).run({
      input: { data: [{ name: "Marketplace Shipping", type: "default" }] },
    })
    sharedShippingProfileId = createdProfile.id
  }

  type SeededSeller = {
    id: string
    memberId: string
    stockLocationId: string
    shippingProfileId: string
  }
  const sellers: SeededSeller[] = []

  const sellerLogo = (name: string) =>
    `https://api.dicebear.com/9.x/initials/svg?seed=${encodeURIComponent(name)}`
  const sellerBanner = (key: string) =>
    `https://picsum.photos/seed/${key}/1200/320`

  for (const [index, sellerConfig] of israelSellers.entries()) {
    const { data: existingSellerRows } = await query.graph({
      entity: "seller",
      fields: ["id", "email"],
      filters: { email: sellerConfig.email },
    })
    if (existingSellerRows[0]) {
      const { data: members } = await query.graph({
        entity: "member",
        fields: ["id"],
        filters: { email: sellerConfig.email },
      })
      const { data: locations } = await query.graph({
        entity: "stock_location",
        fields: ["id", "name"],
        filters: { name: `מחסן ${sellerConfig.name}` },
      })
      if (!members[0] || !locations[0]) {
        throw new Error(
          `Seller ${sellerConfig.email} exists but member or stock location is missing`
        )
      }
      logger.info(`Seller "${sellerConfig.name}" already exists, reusing.`)
      sellers.push({
        id: existingSellerRows[0].id as string,
        memberId: members[0].id as string,
        stockLocationId: locations[0].id as string,
        shippingProfileId: sharedShippingProfileId,
      })
      continue
    }

    logger.info(`Seeding seller "${sellerConfig.name}"...`)

    let authIdentityId: string
    const registerResponse = await authModuleService.register("emailpass", {
      body: { email: sellerConfig.email, password: SELLER_PASSWORD },
    })
    if (registerResponse.success && registerResponse.authIdentity) {
      authIdentityId = registerResponse.authIdentity.id
    } else {
      const [providerIdentity] = await authModuleService.listProviderIdentities({
        entity_id: sellerConfig.email,
        provider: "emailpass",
      })
      authIdentityId = providerIdentity.auth_identity_id!
    }

    const { result: seller } = await createSellerAccountWorkflow(container).run({
      input: {
        auth_identity_id: authIdentityId,
        member_email: sellerConfig.email,
        first_name: sellerConfig.first_name,
        last_name: sellerConfig.last_name,
        seller: {
          name: sellerConfig.name,
          email: sellerConfig.email,
          currency_code: ISRAEL_CURRENCY,
          description: sellerConfig.description,
          logo: sellerLogo(sellerConfig.name),
          banner: sellerBanner(toHandle(sellerConfig.email)),
        },
      },
    })

    await approveSellerWorkflow(container).run({
      input: { seller_id: seller.id },
    })

    const { data: members } = await query.graph({
      entity: "member",
      fields: ["id"],
      filters: { email: sellerConfig.email },
    })
    const memberId = members[0].id as string

    const { result: stockLocations } =
      await createSellerStockLocationsWorkflow(container).run({
        input: {
          seller_id: seller.id,
          locations: [
            {
              name: `מחסן ${sellerConfig.name}`,
              address: {
                city: sellerConfig.city,
                country_code: ISRAEL_COUNTRY.toUpperCase(),
                address_1: sellerConfig.address_1,
              },
            },
          ],
        },
      })
    const stockLocation = stockLocations[0]

    await link.create({
      [Modules.STOCK_LOCATION]: { stock_location_id: stockLocation.id },
      [Modules.FULFILLMENT]: { fulfillment_provider_id: "manual_manual" },
    })

    await linkSalesChannelsToStockLocationWorkflow(container).run({
      input: {
        id: stockLocation.id,
        add: [defaultSalesChannel[0].id],
      },
    })

    if (index === 0) {
      await updateStoresWorkflow(container).run({
        input: {
          selector: { id: store.id },
          update: { default_location_id: stockLocation.id },
        },
      })
    }

    await createLocationFulfillmentSetWorkflow(container).run({
      input: {
        location_id: stockLocation.id,
        fulfillment_set_data: {
          name: `משלוחים ${sellerConfig.name}`,
          type: "shipping",
        },
      },
    })

    const {
      data: [locationWithSet],
    } = await query.graph({
      entity: "stock_location",
      fields: ["id", "fulfillment_sets.id"],
      filters: { id: stockLocation.id },
    })
    const fulfillmentSetId = locationWithSet?.fulfillment_sets?.[0]?.id
    if (!fulfillmentSetId) {
      throw new Error(`No fulfillment set for ${sellerConfig.name}`)
    }

    const { result: serviceZones } = await createServiceZonesWorkflow(
      container
    ).run({
      input: {
        data: [
          {
            fulfillment_set_id: fulfillmentSetId,
            name: "ישראל",
            geo_zones: [
              { country_code: ISRAEL_COUNTRY, type: "country" as const },
            ],
          },
        ],
      },
    })

    await createSellerShippingOptionsWorkflow(container).run({
      input: {
        seller_id: seller.id,
        shipping_options: [
          {
            name: "משלוח רגיל",
            price_type: "flat",
            provider_id: "manual_manual",
            service_zone_id: serviceZones[0].id,
            shipping_profile_id: sharedShippingProfileId,
            type: {
              label: "רגיל",
              description: "2–4 ימי עסקים בכל הארץ",
              code: "standard",
            },
            prices: [
              { currency_code: ISRAEL_CURRENCY, amount: 35 },
              { region_id: region.id, amount: 35 },
            ],
            rules: [
              { attribute: "enabled_in_store", value: "true", operator: "eq" },
              { attribute: "is_return", value: "false", operator: "eq" },
            ],
          },
          {
            name: "משלוח מהיר",
            price_type: "flat",
            provider_id: "manual_manual",
            service_zone_id: serviceZones[0].id,
            shipping_profile_id: sharedShippingProfileId,
            type: {
              label: "מהיר",
              description: "עד 24 שעות במרכז",
              code: "express",
            },
            prices: [
              { currency_code: ISRAEL_CURRENCY, amount: 79 },
              { region_id: region.id, amount: 79 },
            ],
            rules: [
              { attribute: "enabled_in_store", value: "true", operator: "eq" },
              { attribute: "is_return", value: "false", operator: "eq" },
            ],
          },
        ],
      },
    })

    sellers.push({
      id: seller.id,
      memberId,
      stockLocationId: stockLocation.id,
      shippingProfileId: sharedShippingProfileId,
    })
  }

  const { data: existingCatalog } = await query.graph({
    entity: "product",
    fields: ["id", "handle"],
    filters: {
      handle: israelProducts.map((item) => item.handle),
    },
  })
  const existingHandles = new Set(
    (existingCatalog as { handle: string }[]).map((item) => item.handle)
  )
  const productsToCreate = israelProducts.filter(
    (item) => !existingHandles.has(item.handle)
  )

  if (productsToCreate.length) {
    const products: CreateProductDTO[] = productsToCreate.map((item) => {
      const sku = item.handle.toUpperCase().replace(/-/g, "")
      const image = {
        url: item.imageUrl,
      }
      const category = resolveCategory(item.category)
      if (!category) {
        throw new Error(`Missing category ${item.category}`)
      }
      return {
        title: item.title,
        category_ids: [category.id],
        description: item.description,
        handle: item.handle,
        status: ProductStatus.PUBLISHED,
        thumbnail: image.url,
        images: [image],
        variants: [
          {
            title: "יחידה",
            sku: `${sku}-U`,
          },
        ],
      }
    })

    await createProductsWorkflow(container).run({
      input: {
        created_by: sellers[0].memberId,
        products,
      },
    })
    logger.info(`Created ${products.length} catalog products`)
  }

  const sellerByEmail = new Map(
    israelSellers.map((config, index) => [config.email, sellers[index]])
  )
  const metaByHandle = new Map(
    israelProducts.map((item) => [item.handle, item])
  )
  const { data: catalogForOffers } = await query.graph({
    entity: "product",
    fields: ["id", "handle", "variants.id", "variants.sku"],
    filters: {
      handle: israelProducts.map((item) => item.handle),
    },
  })
  const { data: existingOffers } = await query.graph({
    entity: "offer",
    fields: ["variant_id", "seller_id"],
    pagination: { take: 2000, skip: 0 },
  })
  const offeredKeys = new Set(
    (existingOffers as { variant_id: string; seller_id: string }[]).map(
      (offer) => `${offer.seller_id}:${offer.variant_id}`
    )
  )

  const offers: CreateOfferDTO[] = []
  for (const product of catalogForOffers as {
    handle: string
    variants: { id: string; sku: string | null }[]
  }[]) {
    const meta = metaByHandle.get(product.handle)
    if (!meta) {
      continue
    }
    const sellerEmail = israelSellerEmailByCategory[meta.category]
    const seller = sellerEmail ? sellerByEmail.get(sellerEmail) : undefined
    if (!seller) {
      throw new Error(`No seeded seller for category ${meta.category}`)
    }
    for (const variant of product.variants) {
      if (offeredKeys.has(`${seller.id}:${variant.id}`)) {
        continue
      }
      const sku = `HE-${seller.id.slice(-4)}-${variant.sku}`
      offers.push({
        seller_id: seller.id,
        created_by: seller.memberId,
        sku,
        variant_id: variant.id,
        shipping_profile_id: seller.shippingProfileId,
        inventory_items: [
          {
            sku,
            stock_levels: [
              {
                location_id: seller.stockLocationId,
                stocked_quantity: 5000,
              },
            ],
          },
        ],
        prices: [{ amount: meta.priceIls, currency_code: ISRAEL_CURRENCY }],
      })
    }
  }

  if (offers.length) {
    const offersBySeller = new Map<string, CreateOfferDTO[]>()
    for (const offer of offers) {
      const batch = offersBySeller.get(offer.seller_id) ?? []
      batch.push(offer)
      offersBySeller.set(offer.seller_id, batch)
    }
    for (const sellerOffers of offersBySeller.values()) {
      await createOffersWorkflow(container).run({
        input: { offers: sellerOffers },
      })
    }
  }
  logger.info(
    `Seeded ${sellers.length} Hebrew sellers, ${israelProducts.length} products, ${offers.length} new offers. Region Israel / ILS only.`
  )

  const photoByHandle = new Map(
    israelProducts.map((item) => [item.handle, item.imageUrl])
  )
  const { data: catalogProducts } = await query.graph({
    entity: "product",
    fields: ["id", "handle", "thumbnail", "images.id", "images.url"],
    filters: {
      handle: israelProducts.map((item) => item.handle),
    },
  })

  for (const product of catalogProducts as {
    id: string
    handle: string
    thumbnail: string | null
    images?: { id: string; url: string }[]
  }[]) {
    const imageUrl = photoByHandle.get(product.handle)
    if (!imageUrl) {
      continue
    }
    const hasPhoto =
      Boolean(product.thumbnail) &&
      !product.thumbnail?.includes("picsum.photos") &&
      (product.images?.length ?? 0) > 0 &&
      !product.images?.some((image) => image.url.includes("picsum.photos"))
    if (hasPhoto && product.thumbnail === imageUrl) {
      continue
    }
    await updateProductsWorkflow(container).run({
      input: {
        selector: { id: product.id },
        update: {
          thumbnail: imageUrl,
          images: [{ url: imageUrl }],
        },
      },
    })
    logger.info(`Set photo for product "${product.handle}"`)
  }
}
