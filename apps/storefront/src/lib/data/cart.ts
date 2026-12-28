'use server';

import { HttpTypes } from '@medusajs/types';
import { revalidatePath, revalidateTag } from 'next/cache';
import { redirect } from 'next/navigation';

import { serializeActionError } from '@/lib/helpers/action-error';
import medusaError from '@/lib/helpers/medusa-error';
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
  type OpenOrderBook,
  type OrderLineSeller,
  type ParkedOrder,
  type ParkedOrderSummary
} from '@/lib/helpers/open-orders';
import { parseVariantIdsFromError } from '@/lib/helpers/parse-variant-error';
import {
  isSingleSellerCartError,
  SINGLE_SELLER_CART
} from '@/lib/helpers/single-seller-cart';

import { sdk } from '../client';
import { updateCustomer } from './customer';
import {
  getAuthHeaders,
  getCacheOptions,
  getCacheTag,
  getCartId,
  removeCartId,
  setCartId
} from './cookies';
import { getRegion } from './regions';

export async function retrieveCart(cartId?: string) {
  const id = cartId || (await getCartId());

  if (!id) {
    return null;
  }

  const headers = {
    ...(await getAuthHeaders())
  };

  return await sdk.store.carts.$id
    .query({
      $id: id,
      fields:
        '*items,*region, *items.product, *items.variant, *items.variant.options, items.variant.options.option.title,' +
        '*items.thumbnail, *items.metadata, +items.total, *promotions, +shipping_methods.name, *items.offer, *items.offer.seller' +
        '',
      fetchOptions: { headers, cache: 'no-cache' }
    })
    .then(({ cart }) => cart)
    .catch(() => null);
}

export async function getOrSetCart(countryCode: string) {
  const region = await getRegion(countryCode);

  if (!region) {
    throw new Error(`Region not found for country code: ${countryCode}`);
  }

  let cart = await retrieveCart();

  const headers = {
    ...(await getAuthHeaders())
  };

  if (!cart) {
    const cartResp = await sdk.store.carts.mutate({
      region_id: region.id,
      fetchOptions: { headers }
    });
    cart = cartResp.cart;

    await setCartId(cart.id);

    const cartCacheTag = await getCacheTag('carts');
    revalidateTag(cartCacheTag);
  }

  if (cart && cart?.region_id !== region.id) {
    await sdk.store.carts.$id.mutate({
      $id: cart.id,
      region_id: region.id,
      fetchOptions: { headers }
    });
    const cartCacheTag = await getCacheTag('carts');
    revalidateTag(cartCacheTag);
  }

  return cart;
}

export async function updateCart(data: HttpTypes.StoreUpdateCart) {
  const cartId = await getCartId();

  if (!cartId) {
    throw new Error('No existing cart found, please create one before updating');
  }

  const headers = {
    ...(await getAuthHeaders())
  };

  return await sdk.store.carts.$id
    .mutate({ $id: cartId, ...data, fetchOptions: { headers } })
    .then(async ({ cart }) => {
      const cartCacheTag = await getCacheTag('carts');
      await revalidateTag(cartCacheTag);
      return cart;
    })
    .catch(medusaError);
}

const cartItemCount = (
  cart: { items?: Array<{ quantity?: number | null }> | null } | null
) => (cart?.items ?? []).reduce((sum, item) => sum + (item.quantity || 0), 0);

const buyerMetadata = (customer: HttpTypes.StoreCustomer) =>
  (customer.metadata as Record<string, unknown> | null) ?? null;

async function fetchBuyer() {
  const headers = {
    ...(await getAuthHeaders())
  };

  if (!('authorization' in headers)) {
    return null;
  }

  return await (sdk.store.customers.me.query({
    fields: 'id,+metadata',
    fetchOptions: { headers, cache: 'no-cache' }
  } as never) as unknown as Promise<{ customer: HttpTypes.StoreCustomer | null }>)
    .then(({ customer }) => customer ?? null)
    .catch(() => null);
}

async function saveOpenOrderBook(book: OpenOrderBook) {
  const buyer = await fetchBuyer();

  if (!buyer) {
    throw new Error('LOGIN_REQUIRED');
  }

  const next = withActiveOrder(book, book.active);
  const metadata = {
    ...(buyerMetadata(buyer) ?? {}),
    [OPEN_ORDERS_METADATA_KEY]: serializeOpenOrderBook(next)
  };

  await updateCustomer({ metadata });
}

async function revalidateCarts() {
  const cartCacheTag = await getCacheTag('carts');
  revalidateTag(cartCacheTag);
}

async function claimCart(cartId: string) {
  const headers = {
    ...(await getAuthHeaders())
  };

  // Already-linked carts can reject a second transfer. The id is what we keep.
  await sdk.store.carts.$id.customer
    .mutate({ $id: cartId, fetchOptions: { headers } })
    .catch(() => undefined);
}

async function createBuyerCart(countryCode: string) {
  const region = await getRegion(countryCode);

  if (!region) {
    throw new Error(`Region not found for country code: ${countryCode}`);
  }

  const headers = {
    ...(await getAuthHeaders())
  };

  const cartResp = await sdk.store.carts.mutate({
    region_id: region.id,
    fetchOptions: { headers }
  });
  const cart = cartResp.cart;

  await claimCart(cart.id);
  await setCartId(cart.id);
  await revalidateCarts();

  return cart;
}

async function ensureCartRegion(cart: HttpTypes.StoreCart, countryCode: string) {
  const region = await getRegion(countryCode);

  if (!region) {
    throw new Error(`Region not found for country code: ${countryCode}`);
  }

  if (cart.region_id === region.id) {
    return;
  }

  const headers = {
    ...(await getAuthHeaders())
  };

  await sdk.store.carts.$id.mutate({
    $id: cart.id,
    region_id: region.id,
    fetchOptions: { headers }
  });
}

const rethrowCartError = (error: unknown): never => {
  const message = error instanceof Error ? error.message : String(error ?? '');
  const responseMessage =
    (error as { response?: { data?: { message?: string } } })?.response?.data
      ?.message ?? '';
  if (
    message.includes(SINGLE_SELLER_CART) ||
    responseMessage.includes(SINGLE_SELLER_CART)
  ) {
    throw new Error(SINGLE_SELLER_CART);
  }
  return medusaError(error);
};

async function addOfferLine(
  cart: HttpTypes.StoreCart,
  offerId: string,
  quantity: number
) {
  const headers = {
    ...(await getAuthHeaders())
  };

  // Line items are offer-scoped: the same variant sold by two sellers are two
  // distinct offers and two distinct lines. Dedup by the offer stamped on
  // `metadata.offer_id` (requested by `retrieveCart`).
  const currentItem = cart.items?.find(item => item.metadata?.offer_id === offerId);

  if (currentItem) {
    await sdk.store.carts.$id.lineItems.$lineId
      .mutate({
        $id: cart.id,
        $lineId: currentItem.id,
        quantity: currentItem.quantity + quantity,
        fetchOptions: { headers }
      })
      .catch(rethrowCartError)
      .finally(async () => {
        await revalidateCarts();
      });
    return;
  }

  await (sdk.store.carts.$id.lineItems.mutate({
    $id: cart.id,
    offer_id: offerId,
    quantity,
    fetchOptions: { headers }
  } as never) as unknown as Promise<{ cart: HttpTypes.StoreCart }>)
    .catch(rethrowCartError)
    .finally(async () => {
      await revalidateCarts();
    });
}

async function resolveCartForOffer({
  countryCode,
  sellerId,
  sellerName
}: {
  countryCode: string;
  sellerId?: string;
  sellerName?: string;
}): Promise<{ cart: HttpTypes.StoreCart; parkedSellerName: string | null }> {
  const buyer = await fetchBuyer();

  if (!buyer) {
    throw new Error('LOGIN_REQUIRED');
  }

  const book = readOpenOrderBook(buyerMetadata(buyer));
  let cart = await retrieveCart();
  const incomingId = sellerId?.trim() ?? '';
  const incomingName = sellerName?.trim() ?? '';

  if (!incomingId) {
    if (!cart) {
      cart = await createBuyerCart(countryCode);
    }
    await claimCart(cart.id);
    return { cart, parkedSellerName: null };
  }

  const activeSeller = sellerFromLines(cart?.items as OrderLineSeller[] | undefined);
  const plan = planAdd({
    activeCartId: cart?.id ?? null,
    activeHasItems: cartItemCount(cart) > 0,
    activeSeller,
    incomingSeller: { id: incomingId, name: incomingName },
    parked: book.parked
  });

  if (plan.action === 'add-to-active') {
    if (!cart) {
      cart = await createBuyerCart(countryCode);
    }
    await claimCart(cart.id);
    return { cart, parkedSellerName: null };
  }

  let parked = book.parked;

  if (plan.park) {
    parked = parkOrder(parked, plan.park);
    await saveOpenOrderBook({ active: null, parked });
  }

  if (plan.resumeCartId) {
    const resumed = await retrieveCart(plan.resumeCartId);
    if (resumed && !resumed.completed_at && cartItemCount(resumed) > 0) {
      await setCartId(resumed.id);
      cart = resumed;
    } else {
      parked = unpark(parked, plan.resumeCartId);
      cart = await createBuyerCart(countryCode);
    }
  } else {
    cart = await createBuyerCart(countryCode);
  }

  parked = unpark(parked, cart.id);
  if (plan.resumeCartId) {
    parked = unpark(parked, plan.resumeCartId);
  }
  await saveOpenOrderBook({ active: null, parked });
  await claimCart(cart.id);

  return {
    cart,
    parkedSellerName: plan.park ? plan.park.sellerName : null
  };
}

async function recoverMixedCart(
  cart: HttpTypes.StoreCart,
  {
    countryCode,
    offerId,
    quantity
  }: {
    countryCode: string;
    offerId: string;
    quantity: number;
  }
) {
  const seller = sellerFromLines(cart.items as OrderLineSeller[] | undefined);

  if (cartItemCount(cart) > 0 && !seller) {
    throw new Error(SINGLE_SELLER_CART);
  }

  if (seller && cartItemCount(cart) > 0) {
    const buyer = await fetchBuyer();
    const book = readOpenOrderBook(buyer ? buyerMetadata(buyer) : null);
    await saveOpenOrderBook({
      active: null,
      parked: parkOrder(book.parked, {
        cartId: cart.id,
        sellerId: seller.id,
        sellerName: seller.name
      })
    });
  }

  const fresh = await createBuyerCart(countryCode);
  await addOfferLine(fresh, offerId, quantity);
  const buyer = await fetchBuyer();
  const book = readOpenOrderBook(buyer ? buyerMetadata(buyer) : null);
  await saveOpenOrderBook({ active: null, parked: unpark(book.parked, fresh.id) });

  return { parkedSellerName: seller?.name ?? '' };
}

async function persistActiveOrder(
  cartId: string,
  seller: { id: string; name: string } | null
) {
  if (!seller?.id) return;

  const buyer = await fetchBuyer();
  if (!buyer) return;

  const book = readOpenOrderBook(buyerMetadata(buyer));
  const next = withActiveOrder(book, {
    cartId,
    sellerId: seller.id,
    sellerName: seller.name
  });
  if (serializeOpenOrderBook(next) === serializeOpenOrderBook(book)) return;
  await saveOpenOrderBook(next);
}

export async function rememberOpenActiveOrder() {
  const cartId = await getCartId();
  if (!cartId) return;

  const cart = await retrieveCart(cartId);
  const seller = sellerFromLines(cart?.items as OrderLineSeller[] | undefined);
  if (!cart || cart.completed_at || cartItemCount(cart) === 0 || !seller) return;
  await persistActiveOrder(cart.id, seller);
}

export async function restoreActiveOrder() {
  const buyer = await fetchBuyer();
  if (!buyer) return;

  const book = readOpenOrderBook(buyerMetadata(buyer));
  const cookieId = await getCartId();
  if (cookieId) {
    const current = await retrieveCart(cookieId);
    if (current && !current.completed_at && cartItemCount(current) > 0) return;
  }

  if (!book.active) return;

  const saved = await retrieveCart(book.active.cartId);
  if (!saved || saved.completed_at || cartItemCount(saved) === 0) {
    await saveOpenOrderBook({ active: null, parked: book.parked });
    return;
  }

  await setCartId(saved.id);
}

export async function addToCart({
  offerId,
  quantity,
  countryCode,
  sellerId,
  sellerName
}: {
  offerId: string;
  quantity: number;
  countryCode: string;
  sellerId?: string;
  sellerName?: string;
}): Promise<{ parkedSellerName: string | null }> {
  if (!offerId) {
    throw new Error('Missing offer ID when adding to cart');
  }

  const resolved = await resolveCartForOffer({
    countryCode,
    sellerId,
    sellerName
  });

  await ensureCartRegion(resolved.cart, countryCode);

  try {
    await addOfferLine(resolved.cart, offerId, quantity);
  } catch (error) {
    if (!isSingleSellerCartError(error)) {
      throw error;
    }
    const recovered = await recoverMixedCart(resolved.cart, {
      countryCode,
      offerId,
      quantity
    });
    const cartId = await getCartId();
    if (cartId && sellerId) {
      await persistActiveOrder(cartId, { id: sellerId, name: sellerName ?? '' });
    }
    return recovered;
  }

  const seller =
    sellerFromLines(resolved.cart.items as OrderLineSeller[] | undefined) ??
    (sellerId ? { id: sellerId, name: sellerName ?? '' } : null);
  await persistActiveOrder(resolved.cart.id, seller);

  return { parkedSellerName: resolved.parkedSellerName };
}

const summaryFromCart = (
  entry: ParkedOrder,
  cart: HttpTypes.StoreCart
): ParkedOrderSummary => {
  const seller = sellerFromLines(cart.items as OrderLineSeller[] | undefined);
  const total =
    typeof cart.item_subtotal === 'number'
      ? cart.item_subtotal
      : typeof cart.total === 'number'
        ? cart.total
        : 0;

  return {
    cartId: entry.cartId,
    sellerId: seller?.id || entry.sellerId,
    sellerName: seller?.name || entry.sellerName,
    itemCount: cartItemCount(cart),
    total,
    currencyCode: cart.currency_code || 'ils'
  };
};

export async function listParkedOrders(): Promise<ParkedOrderSummary[]> {
  const buyer = await fetchBuyer();

  if (!buyer) {
    return [];
  }

  const book = readOpenOrderBook(buyerMetadata(buyer));
  const activeId = await getCartId();
  const summaries: ParkedOrderSummary[] = [];

  for (const entry of book.parked) {
    if (entry.cartId === activeId) {
      continue;
    }

    const cart = await retrieveCart(entry.cartId);

    if (!cart || cart.completed_at || cartItemCount(cart) === 0) {
      continue;
    }

    summaries.push(summaryFromCart(entry, cart));
  }

  return summaries;
}

export async function activateOpenOrder(cartId: string) {
  const buyer = await fetchBuyer();

  if (!buyer) {
    throw new Error('LOGIN_REQUIRED');
  }

  const book = readOpenOrderBook(buyerMetadata(buyer));

  if (!book.parked.some(order => order.cartId === cartId)) {
    throw new Error('OPEN_ORDER_NOT_FOUND');
  }

  const target = await retrieveCart(cartId);

  if (!target || target.completed_at || cartItemCount(target) === 0) {
    await saveOpenOrderBook({
      active: book.active?.cartId === cartId ? null : book.active,
      parked: unpark(book.parked, cartId)
    });
    throw new Error('OPEN_ORDER_NOT_FOUND');
  }

  const active = await retrieveCart();
  const activeSeller = sellerFromLines(active?.items as OrderLineSeller[] | undefined);

  if (active && cartItemCount(active) > 0 && !activeSeller && active.id !== cartId) {
    throw new Error('OPEN_ORDER_SELLER_UNKNOWN');
  }

  const next = planActivate({
    activeCartId: active?.id ?? null,
    activeHasItems: cartItemCount(active) > 0,
    activeSeller,
    targetCartId: cartId,
    parked: book.parked
  });

  await saveOpenOrderBook(next);
  await setCartId(cartId);
  await claimCart(cartId);
  await revalidateCarts();
}

async function clearCartLines(cartId: string) {
  const cart = await retrieveCart(cartId);

  for (const item of cart?.items ?? []) {
    if (!item?.id) continue;
    await deleteLineItem(item.id, cartId);
  }
}

export async function discardOpenOrder(cartId: string) {
  const buyer = await fetchBuyer();

  if (!buyer) {
    throw new Error('LOGIN_REQUIRED');
  }

  const activeId = await getCartId();
  const book = readOpenOrderBook(buyerMetadata(buyer));
  const isActive = cartId === activeId;
  const isParked = book.parked.some(order => order.cartId === cartId);

  if (!isActive && !isParked) {
    throw new Error('OPEN_ORDER_NOT_FOUND');
  }

  await clearCartLines(cartId);
  await saveOpenOrderBook({
    active: isActive || book.active?.cartId === cartId ? null : book.active,
    parked: unpark(book.parked, cartId)
  });
  await revalidateCarts();
}

export async function updateLineItem({ lineId, quantity }: { lineId: string; quantity: number }) {
  if (!lineId) {
    throw new Error('Missing lineItem ID when updating line item');
  }

  const cartId = await getCartId();

  if (!cartId) {
    throw new Error('Missing cart ID when updating line item');
  }

  const headers = {
    ...(await getAuthHeaders())
  };

  const res = await sdk.store.carts.$id.lineItems.$lineId.mutate({
    $id: cartId,
    $lineId: lineId,
    quantity,
    fetchOptions: { headers }
  });

  const cartCacheTag = await getCacheTag('carts');
  await revalidateTag(cartCacheTag);

  return res;
}

export async function deleteLineItem(lineId: string, cartId?: string) {
  if (!lineId) {
    throw new Error('Missing lineItem ID when deleting line item');
  }

  const id = cartId || (await getCartId());

  if (!id) {
    throw new Error('Missing cart ID when deleting line item');
  }

  const headers = {
    ...(await getAuthHeaders())
  };

  await sdk.store.carts.$id.lineItems.$lineId
    .delete({ $id: id, $lineId: lineId, fetchOptions: { headers } })
    .then(async () => {
      const cartCacheTag = await getCacheTag('carts');
      await revalidateTag(cartCacheTag);
    })
    .catch(medusaError);
}

export async function setShippingMethod({
  cartId,
  shippingMethodId
}: {
  cartId: string;
  shippingMethodId: string;
}) {
  const headers = {
    ...(await getAuthHeaders())
  };

  const res = await sdk.store.carts.$id.shippingMethods
    .mutate({ $id: cartId, option_id: shippingMethodId, fetchOptions: { headers } })
    .then(data => ({ ok: true, error: null, data }))
    .catch(error => ({
      ok: false,
      error: serializeActionError(error),
      data: null
    }));

  const cartCacheTag = await getCacheTag('carts');
  revalidateTag(cartCacheTag);

  return res;
}

export async function initiatePaymentSession(
  cart: HttpTypes.StoreCart,
  data: {
    provider_id: string;
    context?: Record<string, unknown>;
  }
) {
  const headers = {
    ...(await getAuthHeaders())
  };

  try {
    let paymentCollection = cart.payment_collection;

    if (!paymentCollection) {
      const { payment_collection } = await sdk.store.paymentCollections.mutate({
        cart_id: cart.id,
        fetchOptions: { headers }
      });
      paymentCollection = payment_collection;
    }

    const resp = await sdk.store.paymentCollections.$id.paymentSessions.mutate({
      $id: paymentCollection.id,
      provider_id: data.provider_id,
      ...(data.context ? { context: data.context } : {}),
      fetchOptions: { headers }
    });

    const cartCacheTag = await getCacheTag('carts');
    revalidateTag(cartCacheTag);

    return resp;
  } catch (error) {
    return medusaError(error);
  }
}

export async function applyPromotions(codes: string[]) {
  const cartId = await getCartId();

  if (!cartId) {
    return { success: false, error: "No existing cart found" }
  }

  const headers = {
    ...(await getAuthHeaders())
  };

  try {
    const { cart } = await sdk.store.carts.$id.mutate({
      $id: cartId,
      promo_codes: codes,
      fetchOptions: { headers }
    })
    const cartCacheTag = await getCacheTag("carts")
    revalidateTag(cartCacheTag)
    // @ts-ignore
    const applied = cart.promotions?.some((promotion: any) =>
      codes.includes(promotion.code)
    )
    return { success: true, applied }
  } catch (error: any) {
    const errorMessage =
      error?.response?.data?.message ||
      error?.message ||
      "Failed to apply promotion code"
    return { success: false, error: errorMessage }
  }
}

export async function removeShippingMethod(shippingMethodId: string) {
  const cartId = await getCartId();

  if (!cartId) {
    throw new Error('No existing cart found');
  }

  const headers = {
    ...(await getAuthHeaders())
  };

  return ((sdk.store.carts.$id.shippingMethods as unknown as { delete: (i: never) => unknown })
    .delete({
      $id: cartId,
      shipping_method_ids: [shippingMethodId],
      fetchOptions: { headers }
    } as never) as unknown as Promise<{ cart: HttpTypes.StoreCart }>)
    .then(async () => {
      const cartCacheTag = await getCacheTag('carts');
      revalidateTag(cartCacheTag);
    })
    .catch(medusaError);
}

export async function deletePromotionCode(promoId: string) {
  const cartId = await getCartId();

  if (!cartId) {
    throw new Error('No existing cart found');
  }

  const headers = {
    ...(await getAuthHeaders())
  };

  return ((sdk.store.carts.$id.promotions as unknown as { delete: (i: never) => unknown })
    .delete({
      $id: cartId,
      promo_codes: [promoId],
      fetchOptions: { headers }
    } as never) as unknown as Promise<{ cart: HttpTypes.StoreCart }>)
    .then(async () => {
      const cartCacheTag = await getCacheTag('carts');
      revalidateTag(cartCacheTag);
    })
    .catch(medusaError);
}

export async function setAddresses(currentState: unknown, formData: FormData) {
  try {
    if (!formData) {
      throw new Error('No form data found when setting addresses');
    }
    const cartId = await getCartId();
    if (!cartId) {
      throw new Error('No existing cart found when setting addresses');
    }

    const data = {
      shipping_address: {
        first_name: formData.get('shipping_address.first_name'),
        last_name: formData.get('shipping_address.last_name'),
        address_1: formData.get('shipping_address.address_1'),
        address_2: '',
        company: formData.get('shipping_address.company'),
        postal_code: formData.get('shipping_address.postal_code'),
        city: formData.get('shipping_address.city'),
        country_code: formData.get('shipping_address.country_code'),
        province: formData.get('shipping_address.province'),
        phone: formData.get('shipping_address.phone')
      },
      email: formData.get('email')
    } as any;

    data.billing_address = data.shipping_address;

    await updateCart(data);
    await revalidatePath('/cart');
    return 'success';
  } catch (e: any) {
    return e.message;
  }
}

export async function placeOrder(cartId?: string) {
  const id = cartId || (await getCartId());

  if (!id) {
    throw new Error('No existing cart found when placing an order');
  }

  const headers = {
    ...(await getAuthHeaders())
  };

  const res = await sdk.store.carts.$id.complete
    .mutate({ $id: id, fetchOptions: { headers } })
    .then(data => ({ ok: true, error: null, data: data as any }))
    .catch(error => ({
      ok: false,
      error: serializeActionError(error),
      data: null
    }));

  const cartCacheTag = await getCacheTag('carts');
  revalidateTag(cartCacheTag);

  if (res.data?.order_group) {
    revalidatePath('/user/reviews');
    revalidatePath('/user/orders');
    const buyer = await fetchBuyer();
    if (buyer) {
      const book = readOpenOrderBook(buyerMetadata(buyer));
      if (book.active?.cartId === id || book.parked.some(order => order.cartId === id)) {
        await saveOpenOrderBook({
          active: book.active?.cartId === id ? null : book.active,
          parked: unpark(book.parked, id)
        }).catch(() => undefined);
      }
    }
    removeCartId();
    // The completed cart splits into one order group (many per-seller orders).
    // Send the shopper to the order-group detail page, which renders every
    // child order + aggregated totals. `order_group.id` is always present;
    // `orders[0].id` is not (the complete route omits `orders` from its fields).
    redirect(`/user/orders/${res.data.order_group.id}`);
  }

  return res;
}

export async function updateRegion(countryCode: string, currentPath: string) {
  const cartId = await getCartId();
  const region = await getRegion(countryCode);

  if (!region) {
    throw new Error(`Region not found for country code: ${countryCode}`);
  }

  if (cartId) {
    await updateCart({ region_id: region.id });
    const cartCacheTag = await getCacheTag('carts');
    revalidateTag(cartCacheTag);
  }

  const regionCacheTag = await getCacheTag('regions');
  revalidateTag(regionCacheTag);

  const productsCacheTag = await getCacheTag('products');
  revalidateTag(productsCacheTag);

  redirect(currentPath.startsWith('/') ? currentPath : `/${currentPath}`);
}

export async function updateRegionWithValidation(
  countryCode: string,
  currentPath: string
): Promise<{ removedItems: string[]; newPath: string }> {
  const cartId = await getCartId();
  const region = await getRegion(countryCode);

  if (!region) {
    throw new Error(`Region not found for country code: ${countryCode}`);
  }

  let removedItems: string[] = [];

  if (cartId) {
    const headers = {
      ...(await getAuthHeaders())
    };

    try {
      await updateCart({ region_id: region.id });
    } catch (error: any) {
      if (!error?.message?.includes('do not have a price')) {
        throw error;
      }

      const problematicVariantIds = parseVariantIdsFromError(error.message);

      if (!problematicVariantIds.length) {
        throw new Error('Failed to parse variant IDs from error');
      }

      try {
        const { cart } = await sdk.store.carts.$id.query({
          $id: cartId,
          fields: '*items',
          fetchOptions: { headers, cache: 'no-cache' }
        });

        for (const variantId of problematicVariantIds) {
          const item = cart?.items?.find(item => item.variant_id === variantId);
          if (item) {
            try {
              await sdk.store.carts.$id.lineItems.$lineId.delete({
                $id: cart.id,
                $lineId: item.id,
                fetchOptions: { headers }
              });
              removedItems.push(item.product_title || 'Unknown product');
            } catch (deleteError) {
              // ignore individual delete failures and continue removing the rest
            }
          }
        }

        if (removedItems.length > 0) {
          await updateCart({ region_id: region.id });
        }
      } catch (fetchError) {
        throw new Error('Failed to handle incompatible cart items');
      }
    }

    const cartCacheTag = await getCacheTag('carts');
    revalidateTag(cartCacheTag);
  }

  const regionCacheTag = await getCacheTag('regions');
  revalidateTag(regionCacheTag);

  const productsCacheTag = await getCacheTag('products');
  revalidateTag(productsCacheTag);

  return {
    removedItems,
    newPath: currentPath.startsWith('/') ? currentPath : `/${currentPath}`
  };
}

export async function listCartOptions() {
  const cartId = await getCartId();
  const headers = {
    ...(await getAuthHeaders())
  };
  const next = {
    ...(await getCacheOptions('shippingOptions'))
  };

  return await (sdk.store.shippingOptions.query({
    cart_id: cartId,
    fetchOptions: { headers, next, cache: 'force-cache' }
  } as never) as unknown as Promise<{
    shipping_options: HttpTypes.StoreCartShippingOption[];
  }>);
}
