import { Suspense } from 'react';

import { Metadata } from 'next';
import { notFound } from 'next/navigation';

import PaymentWrapper from '@/components/organisms/PaymentContainer/PaymentWrapper';
import { CartAddressSection } from '@/components/sections/CartAddressSection/CartAddressSection';
import CartPaymentSection from '@/components/sections/CartPaymentSection/CartPaymentSection';
import CartReview from '@/components/sections/CartReview/CartReview';
import { SkipCheckoutDelivery } from '@/components/molecules/SkipCheckoutDelivery/SkipCheckoutDelivery';
import { listParkedOrders, retrieveCart } from '@/lib/data/cart';
import { retrieveCustomer } from '@/lib/data/customer';
import { getMarketCopy } from '@/lib/i18n/market-copy';
import { getStorefrontLanguage } from '@/lib/i18n/language-cookie';
import { ensureCartDefaultShipping } from '@/lib/data/ensure-default-shipping';
import { listCartPaymentMethods } from '@/lib/data/payment';
import { headers } from 'next/headers';
import { DEFAULT_STOREFRONT_LOCALE, getCopy } from '@/lib/i18n/copy';

export const metadata: Metadata = {
  title: 'תשלום',
  description: 'השלמת הזמנה',
  robots: { index: false, follow: false }
};

export default async function CheckoutPage() {
  const t = getCopy(
    (await headers()).get('x-locale') || DEFAULT_STOREFRONT_LOCALE
  );
  return (
    <Suspense
      fallback={<div className="container flex items-center justify-center" data-testid="checkout-page-loading">{t.loading}</div>}
    >
      <CheckoutPageContent />
    </Suspense>
  );
}

async function CheckoutPageContent({}) {
  const cart = await retrieveCart();

  if (!cart) {
    return notFound();
  }

  await ensureCartDefaultShipping(cart.id);
  const cartWithShipping = (await retrieveCart()) ?? cart;
  const paymentMethods = await listCartPaymentMethods(
    cartWithShipping.region?.id ?? ''
  );
  const [customer, parkedOrders, language] = await Promise.all([
    retrieveCustomer(),
    listParkedOrders().catch(() => []),
    getStorefrontLanguage(),
  ]);
  const market = getMarketCopy(language);

  return (
    <PaymentWrapper cart={cartWithShipping}>
      <main className="container" data-testid="checkout-page">
        {parkedOrders.length ? (
          <p className="mb-4 text-sm text-secondary" data-testid="checkout-parked-remain">
            {market.checkoutActiveOnly}
          </p>
        ) : null}
        <div className="grid gap-8 lg:grid-cols-11">
          <div className="flex flex-col gap-4 lg:col-span-6" data-testid="checkout-steps-container">
            <SkipCheckoutDelivery />
            <CartAddressSection
              cart={cartWithShipping}
              customer={customer}
            />
            <CartPaymentSection
              cart={cartWithShipping}
              availablePaymentMethods={paymentMethods}
            />
          </div>

          <div className="lg:col-span-5" data-testid="checkout-review-container">
            <CartReview cart={cartWithShipping} />
          </div>
        </div>
      </main>
    </PaymentWrapper>
  );
}
