'use server';

import { revalidateTag } from 'next/cache';

import { sdk } from '@/lib/client';
import { retrieveCart } from '@/lib/data/cart';
import { getAuthHeaders, getCacheTag } from '@/lib/data/cookies';
import { listCartShippingMethods } from '@/lib/data/fulfillment';
import { shippingPlanForCart } from '@/lib/helpers/default-shipping';

type CartOfferItem = {
  requires_shipping?: boolean | null
  offer?: { shipping_profile_id?: string | null } | null
}

export const ensureCartDefaultShipping = async (cartId: string) => {
  try {
    const cart = await retrieveCart();
    const options = await listCartShippingMethods(cartId, false);
    if (!options?.length) {
      return { ok: true, applied: 0 };
    }

    const requiredProfiles = [
      ...new Set(
        ((cart?.items ?? []) as CartOfferItem[])
          .filter(item => item.requires_shipping !== false)
          .map(item => item.offer?.shipping_profile_id)
          .filter((id): id is string => !!id)
      )
    ];

    const plan = shippingPlanForCart(
      options,
      cart?.shipping_methods ?? [],
      requiredProfiles
    );

    if (!plan.apply.length && !plan.remove.length) {
      return { ok: true, applied: 0 };
    }

    const headers = {
      ...(await getAuthHeaders())
    };

    for (const shippingMethodId of plan.remove) {
      await (
        sdk.store.carts.$id.shippingMethods as unknown as {
          delete: (input: never) => Promise<unknown>
        }
      ).delete({
        $id: cartId,
        shipping_method_ids: [shippingMethodId],
        fetchOptions: { headers }
      } as never);
    }

    for (const option_id of plan.apply) {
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

    return { ok: true, applied: plan.apply.length };
  } catch {
    return { ok: false, applied: 0 };
  }
};
