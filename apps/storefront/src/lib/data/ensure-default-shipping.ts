'use server';

import { revalidateTag } from 'next/cache';

import { sdk } from '@/lib/client';
import { retrieveCart } from '@/lib/data/cart';
import { getAuthHeaders, getCacheTag } from '@/lib/data/cookies';
import { listCartShippingMethods } from '@/lib/data/fulfillment';
import { shippingOptionIdsToApply } from '@/lib/helpers/default-shipping';

export const ensureCartDefaultShipping = async (cartId: string) => {
  try {
    const cart = await retrieveCart();
    if ((cart?.shipping_methods?.length ?? 0) > 0) {
      return { ok: true, applied: 0 };
    }

    const options = await listCartShippingMethods(cartId, false);
    if (!options?.length) {
      return { ok: true, applied: 0 };
    }

    const applied = new Set(
      (cart?.shipping_methods ?? [])
        .map(method => method.shipping_option_id)
        .filter((id): id is string => !!id)
    );

    const ids = shippingOptionIdsToApply(options, applied);
    if (!ids.length) {
      return { ok: true, applied: 0 };
    }

    const headers = {
      ...(await getAuthHeaders())
    };

    for (const option_id of ids) {
      await sdk.store.carts.$id.shippingMethods.mutate({
        $id: cartId,
        option_id,
        fetchOptions: { headers }
      });
    }

    const cartCacheTag = await getCacheTag('carts');
    if (cartCacheTag) {
      revalidateTag(cartCacheTag);
    }

    return { ok: true, applied: ids.length };
  } catch {
    return { ok: false, applied: 0 };
  }
};
