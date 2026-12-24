'use server';

import { retrieveCart, setShippingMethod } from '@/lib/data/cart';
import { listCartShippingMethods } from '@/lib/data/fulfillment';
import { shippingOptionIdsToApply } from '@/lib/helpers/default-shipping';

export const ensureCartDefaultShipping = async (cartId: string) => {
  try {
    const options = await listCartShippingMethods(cartId, false);
    if (!options?.length) {
      return;
    }

    const cart = await retrieveCart();
    const applied = new Set(
      (cart?.shipping_methods ?? [])
        .map(method => method.shipping_option_id)
        .filter((id): id is string => !!id)
    );

    const ids = shippingOptionIdsToApply(options, applied);
    for (const shippingMethodId of ids) {
      await setShippingMethod({ cartId, shippingMethodId });
    }
  } catch {
    return;
  }
};
