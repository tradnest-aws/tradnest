'use client';

import { useEffect } from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';

export function SkipCheckoutDelivery() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    if (searchParams.get('step') === 'delivery') {
      router.replace(`${pathname}?step=payment`);
    }
  }, [pathname, router, searchParams]);

  return null;
}
