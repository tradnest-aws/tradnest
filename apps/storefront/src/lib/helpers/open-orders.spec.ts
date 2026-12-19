import { expect, test } from "bun:test"

import {
  parkOrder,
  planActivate,
  planAdd,
  readOpenOrderBook,
  sellerFromLines,
  serializeOpenOrderBook,
  unpark,
  withActiveOrder,
  OPEN_ORDERS_METADATA_KEY,
} from "./open-orders"

const vendorA = { id: "seller_a", name: "Vendor A" }
const vendorB = { id: "seller_b", name: "Vendor B" }

test("reads a string book and ignores junk", () => {
  const book = readOpenOrderBook({
    tax_id: "123",
    [OPEN_ORDERS_METADATA_KEY]: serializeOpenOrderBook({
      active: null,
      parked: [{ cartId: "cart_a", sellerId: "seller_a", sellerName: "Vendor A" }],
    }),
  })
  expect(book.active).toBeNull()
  expect(book.parked).toEqual([
    { cartId: "cart_a", sellerId: "seller_a", sellerName: "Vendor A" },
  ])
  expect(readOpenOrderBook({ [OPEN_ORDERS_METADATA_KEY]: "not-json" }).parked).toEqual([])
  expect(readOpenOrderBook(null).parked).toEqual([])
})

test("stores the active order beside parked orders and keeps it out of the parked list", () => {
  const stored = withActiveOrder(
    {
      active: null,
      parked: [
        { cartId: "cart_a", sellerId: "seller_a", sellerName: "Vendor A" },
        { cartId: "cart_b", sellerId: "seller_b", sellerName: "Vendor B" },
      ],
    },
    { cartId: "cart_a", sellerId: "seller_a", sellerName: "Vendor A" }
  )
  const book = readOpenOrderBook({
    [OPEN_ORDERS_METADATA_KEY]: serializeOpenOrderBook(stored),
  })
  expect(book.active).toEqual({
    cartId: "cart_a",
    sellerId: "seller_a",
    sellerName: "Vendor A",
  })
  expect(book.parked.map((order) => order.cartId)).toEqual(["cart_b"])
})

test("a book saved before active orders existed still loads its parked orders", () => {
  const book = readOpenOrderBook({
    [OPEN_ORDERS_METADATA_KEY]: JSON.stringify({
      parked: [{ cartId: "cart_b", sellerId: "seller_b", sellerName: "Vendor B" }],
    }),
  })
  expect(book.active).toBeNull()
  expect(book.parked).toHaveLength(1)
})

test("seller comes from the offer or line metadata", () => {
  expect(
    sellerFromLines([{ offer: { seller: { id: "seller_a", name: "Vendor A" } } }])
  ).toEqual(vendorA)
  expect(sellerFromLines([{ metadata: { seller_id: "seller_b" } }])).toEqual({
    id: "seller_b",
    name: "",
  })
  expect(sellerFromLines([{ metadata: { offer_id: "off_1" } }])).toBeNull()
})

test("same supplier stays on the active order", () => {
  expect(
    planAdd({
      activeCartId: "cart_a",
      activeHasItems: true,
      activeSeller: vendorA,
      incomingSeller: vendorA,
      parked: [],
    })
  ).toEqual({ action: "add-to-active" })
})

test("another supplier parks the active order and opens a new one", () => {
  expect(
    planAdd({
      activeCartId: "cart_a",
      activeHasItems: true,
      activeSeller: vendorA,
      incomingSeller: vendorB,
      parked: [],
    })
  ).toEqual({
    action: "switch",
    park: { cartId: "cart_a", sellerId: "seller_a", sellerName: "Vendor A" },
    resumeCartId: null,
  })
})

test("another supplier resumes the parked order for that vendor", () => {
  const parked = [
    { cartId: "cart_b", sellerId: "seller_b", sellerName: "Vendor B" },
  ]
  expect(
    planAdd({
      activeCartId: "cart_a",
      activeHasItems: true,
      activeSeller: vendorA,
      incomingSeller: vendorB,
      parked,
    })
  ).toEqual({
    action: "switch",
    park: { cartId: "cart_a", sellerId: "seller_a", sellerName: "Vendor A" },
    resumeCartId: "cart_b",
  })
  const next = parkOrder(parked, {
    cartId: "cart_a",
    sellerId: "seller_a",
    sellerName: "Vendor A",
  })
  expect(unpark(next, "cart_b").map((order) => order.cartId)).toEqual(["cart_a"])
})

test("does not park an empty order and reuses it when that vendor has nothing parked", () => {
  expect(
    planAdd({
      activeCartId: "cart_empty",
      activeHasItems: false,
      activeSeller: null,
      incomingSeller: vendorA,
      parked: [],
    })
  ).toEqual({ action: "add-to-active" })
})

test("an empty active order yields to a parked order for the vendor", () => {
  expect(
    planAdd({
      activeCartId: "cart_empty",
      activeHasItems: false,
      activeSeller: null,
      incomingSeller: vendorB,
      parked: [{ cartId: "cart_b", sellerId: "seller_b", sellerName: "Vendor B" }],
    }).action
  ).toBe("switch")
  const plan = planAdd({
    activeCartId: "cart_empty",
    activeHasItems: false,
    activeSeller: null,
    incomingSeller: vendorB,
    parked: [{ cartId: "cart_b", sellerId: "seller_b", sellerName: "Vendor B" }],
  })
  expect(plan).toEqual({
    action: "switch",
    park: null,
    resumeCartId: "cart_b",
  })
})

test("no active order resumes a parked vendor or creates one", () => {
  expect(
    planAdd({
      activeCartId: null,
      activeHasItems: false,
      activeSeller: null,
      incomingSeller: vendorA,
      parked: [{ cartId: "cart_a", sellerId: "seller_a", sellerName: "Vendor A" }],
    })
  ).toEqual({ action: "switch", park: null, resumeCartId: "cart_a" })
  expect(
    planAdd({
      activeCartId: null,
      activeHasItems: false,
      activeSeller: null,
      incomingSeller: vendorB,
      parked: [],
    })
  ).toEqual({ action: "switch", park: null, resumeCartId: null })
})

test("activating a parked order parks the active one and keeps the others", () => {
  const parked = [
    { cartId: "cart_a", sellerId: "seller_a", sellerName: "Vendor A" },
    { cartId: "cart_c", sellerId: "seller_c", sellerName: "Vendor C" },
  ]
  expect(
    planActivate({
      activeCartId: "cart_b",
      activeHasItems: true,
      activeSeller: vendorB,
      targetCartId: "cart_a",
      parked,
    }).parked
  ).toEqual([
    { cartId: "cart_b", sellerId: "seller_b", sellerName: "Vendor B" },
    { cartId: "cart_c", sellerId: "seller_c", sellerName: "Vendor C" },
  ])
})

test("activating does not park an empty active order", () => {
  expect(
    planActivate({
      activeCartId: "cart_empty",
      activeHasItems: false,
      activeSeller: null,
      targetCartId: "cart_a",
      parked: [{ cartId: "cart_a", sellerId: "seller_a", sellerName: "Vendor A" }],
    }).parked
  ).toEqual([])
})

test("discard removes only the chosen order", () => {
  const parked = [
    { cartId: "cart_a", sellerId: "seller_a", sellerName: "Vendor A" },
    { cartId: "cart_b", sellerId: "seller_b", sellerName: "Vendor B" },
  ]
  expect(unpark(parked, "cart_a")).toEqual([parked[1]])
})

test("switch, resume, and discard leave checkout on the active order", () => {
  const opened = planAdd({
    activeCartId: null,
    activeHasItems: false,
    activeSeller: null,
    incomingSeller: vendorA,
    parked: [],
  })
  expect(opened).toEqual({ action: "switch", park: null, resumeCartId: null })

  const switched = planAdd({
    activeCartId: "cart_a",
    activeHasItems: true,
    activeSeller: vendorA,
    incomingSeller: vendorB,
    parked: [],
  })
  if (switched.action !== "switch" || !switched.park) {
    throw new Error("expected vendor A to be parked")
  }
  const parked = parkOrder([], switched.park)
  expect(parked.map((order) => order.cartId)).toEqual(["cart_a"])

  const resumed = planActivate({
    activeCartId: "cart_b",
    activeHasItems: true,
    activeSeller: vendorB,
    targetCartId: "cart_a",
    parked,
  })
  expect(resumed.parked).toEqual([
    { cartId: "cart_b", sellerId: "seller_b", sellerName: "Vendor B" },
  ])

  expect(unpark(resumed.parked, "cart_b")).toEqual([])
  expect(resumed.parked.some((order) => order.cartId === "cart_a")).toBe(false)
})

test("one parked order per vendor replaces the previous cart for that vendor", () => {
  const parked = parkOrder(
    [{ cartId: "cart_old", sellerId: "seller_a", sellerName: "Vendor A" }],
    { cartId: "cart_new", sellerId: "seller_a", sellerName: "Vendor A" }
  )
  expect(parked).toEqual([
    { cartId: "cart_new", sellerId: "seller_a", sellerName: "Vendor A" },
  ])
})
