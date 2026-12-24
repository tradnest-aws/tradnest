'use client';

import { useEffect, useRef } from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';

import { ensureCartDefaultShipping } from '@/lib/data/ensure-default-shipping';

export function SkipCheckoutDelivery({
  cartId,
  hasShipping
}: {
  cartId: string;
  hasShipping: boolean;
}) {
  const searchParams = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const applied = useRef(false);

  useEffect(() => {
    if (searchParams.get('step') === 'delivery') {
      router.replace(`${pathname}?step=payment`);
    }
  }, [pathname, router, searchParams]);

  useEffect(() => {
    if (!cartId || hasShipping || applied.current) {
      return;
    }
    applied.current = true;
    void ensureCartDefaultShipping(cartId).then(result => {
      if (result?.applied) {
        router.refresh();
      }
    });
  }, [cartId, hasShipping, router]);

  return null;
}
