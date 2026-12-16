export const OPEN_ORDERS_METADATA_KEY = "b2b_open_orders"

export type SellerRef = {
  id: string
  name: string
}

export type ParkedOrder = {
  cartId: string
  sellerId: string
  sellerName: string
}

export type OpenOrderBook = {
  active: ParkedOrder | null
  parked: ParkedOrder[]
}

export type ParkedOrderSummary = ParkedOrder & {
  itemCount: number
  total: number
  currencyCode: string
}

export type OrderLineSeller = {
  quantity?: number
  offer?: {
    seller?: { id?: string | null; name?: string | null } | null
    seller_id?: string | null
  } | null
  metadata?: Record<string, unknown> | null
}

export type AddPlan =
  | { action: "add-to-active" }
  | {
      action: "switch"
      park: ParkedOrder | null
      resumeCartId: string | null
    }

const asRecord = (value: unknown): Record<string, unknown> | null => {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null
  return value as Record<string, unknown>
}

const parkedOrder = (value: unknown): ParkedOrder | null => {
  const record = asRecord(value)
  if (!record) return null
  const cartId = record.cartId
  const sellerId = record.sellerId
  const sellerName = record.sellerName
  if (typeof cartId !== "string" || !cartId.trim()) return null
  if (typeof sellerId !== "string" || !sellerId.trim()) return null
  return {
    cartId: cartId.trim(),
    sellerId: sellerId.trim(),
    sellerName: typeof sellerName === "string" ? sellerName.trim() : "",
  }
}

export function readOpenOrderBook(
  metadata: Record<string, unknown> | null | undefined
): OpenOrderBook {
  const raw = metadata?.[OPEN_ORDERS_METADATA_KEY]
  const parsed =
    typeof raw === "string"
      ? (() => {
          try {
            return JSON.parse(raw) as unknown
          } catch {
            return null
          }
        })()
      : raw
  const record = asRecord(parsed)
  const parkedRaw = record?.parked
  const parked = Array.isArray(parkedRaw)
    ? parkedRaw.flatMap((entry) => {
        const order = parkedOrder(entry)
        return order ? [order] : []
      })
    : []
  const active = parkedOrder(record?.active)
  return {
    active,
    parked: active ? parked.filter((entry) => entry.cartId !== active.cartId) : parked,
  }
}

// Customer metadata validators accept a string. The book is that string so a
// nested object is not required to round-trip through the store API.
const orderRef = (order: ParkedOrder) => ({
  cartId: order.cartId,
  sellerId: order.sellerId,
  sellerName: order.sellerName,
})

export function serializeOpenOrderBook(book: OpenOrderBook): string {
  const active = book.active
  return JSON.stringify({
    active: active ? orderRef(active) : null,
    parked: book.parked
      .filter((order) => order.cartId !== active?.cartId)
      .map(orderRef),
  })
}

export function withActiveOrder(
  book: OpenOrderBook,
  active: ParkedOrder | null
): OpenOrderBook {
  return {
    active,
    parked: active ? unpark(book.parked, active.cartId) : book.parked,
  }
}

export function sellerFromLines(
  items: OrderLineSeller[] | null | undefined
): SellerRef | null {
  for (const item of items ?? []) {
    const seller = item.offer?.seller
    const fromOffer = seller?.id || item.offer?.seller_id || ""
    const fromMeta = item.metadata?.seller_id
    const id =
      (typeof fromOffer === "string" && fromOffer.trim()) ||
      (typeof fromMeta === "string" && fromMeta.trim()) ||
      ""
    if (!id) continue
    const name = typeof seller?.name === "string" ? seller.name.trim() : ""
    return { id, name }
  }
  return null
}

export function parkOrder(parked: ParkedOrder[], order: ParkedOrder): ParkedOrder[] {
  return [
    order,
    ...parked.filter(
      (entry) => entry.cartId !== order.cartId && entry.sellerId !== order.sellerId
    ),
  ]
}

export function unpark(parked: ParkedOrder[], cartId: string): ParkedOrder[] {
  return parked.filter((entry) => entry.cartId !== cartId)
}

export function planAdd(input: {
  activeCartId: string | null
  activeHasItems: boolean
  activeSeller: SellerRef | null
  incomingSeller: SellerRef
  parked: ParkedOrder[]
}): AddPlan {
  const incomingId = input.incomingSeller.id.trim()
  if (!incomingId) return { action: "add-to-active" }

  const parkedMatch = input.parked.find(
    (order) => order.sellerId === incomingId && order.cartId !== input.activeCartId
  )
  const activeSellerId = input.activeSeller?.id.trim() ?? ""
  const sameSeller =
    input.activeHasItems && activeSellerId.length > 0 && activeSellerId === incomingId

  if (sameSeller || (input.activeCartId && !input.activeHasItems && !parkedMatch)) {
    return { action: "add-to-active" }
  }

  if (!input.activeCartId && !parkedMatch) {
    return { action: "switch", park: null, resumeCartId: null }
  }

  const canPark =
    Boolean(input.activeCartId) &&
    input.activeHasItems &&
    activeSellerId.length > 0 &&
    activeSellerId !== incomingId

  if (input.activeHasItems && !sameSeller && !canPark) {
    return { action: "add-to-active" }
  }

  return {
    action: "switch",
    park: canPark
      ? {
          cartId: input.activeCartId as string,
          sellerId: activeSellerId,
          sellerName: input.activeSeller?.name.trim() ?? "",
        }
      : null,
    resumeCartId: parkedMatch?.cartId ?? null,
  }
}

export function planActivate(input: {
  activeCartId: string | null
  activeHasItems: boolean
  activeSeller: SellerRef | null
  targetCartId: string
  parked: ParkedOrder[]
}): OpenOrderBook {
  const resumed =
    input.parked.find((order) => order.cartId === input.targetCartId) ?? null
  let parked = unpark(input.parked, input.targetCartId)
  const sellerId = input.activeSeller?.id.trim() ?? ""
  if (
    input.activeCartId &&
    input.activeCartId !== input.targetCartId &&
    input.activeHasItems &&
    sellerId
  ) {
    parked = parkOrder(parked, {
      cartId: input.activeCartId,
      sellerId,
      sellerName: input.activeSeller?.name.trim() ?? "",
    })
  }
  return { active: resumed, parked }
}
