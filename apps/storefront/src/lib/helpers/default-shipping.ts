export type DefaultShippingOption = {
  id: string
  seller_id?: string
  shipping_profile_id?: string | null
}

export type AppliedShippingMethod = {
  id: string
  shipping_option_id?: string | null
}

export type DefaultShippingPlan = {
  apply: string[]
  remove: string[]
}

export function shippingOptionIdsToApply(
  options: DefaultShippingOption[],
  appliedOptionIds: Iterable<string>,
  requiredProfiles: Iterable<string> = []
): string[] {
  return shippingPlanForCart(
    options,
    [...appliedOptionIds].map(id => ({ id, shipping_option_id: id })),
    requiredProfiles
  ).apply
}

export function shippingPlanForCart(
  options: DefaultShippingOption[],
  methods: AppliedShippingMethod[],
  requiredProfiles: Iterable<string> = []
): DefaultShippingPlan {
  const profiles = [...new Set([...requiredProfiles].filter(Boolean))]
  const optionById = new Map(options.map(option => [option.id, option]))
  const appliedOptionIds = new Set(
    methods
      .map(method => method.shipping_option_id)
      .filter((id): id is string => !!id)
  )

  if (profiles.length) {
    const covered = new Set<string>()
    for (const optionId of appliedOptionIds) {
      const profileId = optionById.get(optionId)?.shipping_profile_id
      if (profileId && profiles.includes(profileId)) {
        covered.add(profileId)
      }
    }

    const apply: string[] = []
    for (const profileId of profiles) {
      if (covered.has(profileId)) {
        continue
      }
      const match = options.find(option => option.shipping_profile_id === profileId)
      if (match) {
        apply.push(match.id)
      }
    }

    const remove = apply.length
      ? methods
          .filter(method => {
            const profileId = method.shipping_option_id
              ? optionById.get(method.shipping_option_id)?.shipping_profile_id
              : undefined
            return !profileId || !profiles.includes(profileId)
          })
          .map(method => method.id)
      : []

    return { apply, remove }
  }

  const applied = appliedOptionIds
  const firstBySeller = new Map<string, string>()
  const sellerHasApplied = new Set<string>()

  for (const option of options) {
    const sellerId = option.seller_id
    if (!sellerId) {
      continue
    }
    if (applied.has(option.id)) {
      sellerHasApplied.add(sellerId)
    }
    if (!firstBySeller.has(sellerId)) {
      firstBySeller.set(sellerId, option.id)
    }
  }

  const apply = [...firstBySeller.entries()]
    .filter(([sellerId]) => !sellerHasApplied.has(sellerId))
    .map(([, optionId]) => optionId)

  if (apply.length) {
    return { apply, remove: [] }
  }

  if (applied.size > 0) {
    return { apply: [], remove: [] }
  }

  const first = options[0]
  return { apply: first ? [first.id] : [], remove: [] }
}
