export type DefaultShippingOption = {
  id: string
  seller_id?: string
}

export function shippingOptionIdsToApply(
  options: DefaultShippingOption[],
  appliedOptionIds: Iterable<string>
): string[] {
  const applied = new Set(appliedOptionIds)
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

  const ids = [...firstBySeller.entries()]
    .filter(([sellerId]) => !sellerHasApplied.has(sellerId))
    .map(([, optionId]) => optionId)

  if (ids.length) {
    return ids
  }

  if (applied.size > 0) {
    return []
  }

  const first = options[0]
  if (first) {
    return [first.id]
  }

  return []
}
