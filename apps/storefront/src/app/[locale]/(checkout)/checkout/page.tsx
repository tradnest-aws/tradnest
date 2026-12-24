import { Suspense } from 'react';

import { Metadata } from 'next';
import { redirect } from 'next/navigation';

import PaymentWrapper from '@/components/organisms/PaymentContainer/PaymentWrapper';
import { CartAddressSection } from '@/components/sections/CartAddressSection/CartAddressSection';
import CartPaymentSection from '@/components/sections/CartPaymentSection/CartPaymentSection';
import CartReview from '@/components/sections/CartReview/CartReview';
import { SkipCheckoutDelivery } from '@/components/molecules/SkipCheckoutDelivery/SkipCheckoutDelivery';
import { listParkedOrders, retrieveCart } from '@/lib/data/cart';
import { retrieveCustomer } from '@/lib/data/customer';
import { getMarketCopy } from '@/lib/i18n/market-copy';
import { getStorefrontLanguage } from '@/lib/i18n/language-cookie';
import { listCartPaymentMethods } from '@/lib/data/payment';
import { headers } from 'next/headers';
import { DEFAULT_STOREFRONT_LOCALE, getCopy } from '@/lib/i18n/copy';
import { HttpTypes } from '@medusajs/types';

export const metadata: Metadata = {
  title: 'תשלום',
  description: 'השלמת הזמנה',
  robots: { index: false, follow: false }
};

export default async function CheckoutPage() {
  const cart = await retrieveCart();
  if (!cart) {
    redirect('/cart');
  }

  const t = getCopy(
    (await headers()).get('x-locale') || DEFAULT_STOREFRONT_LOCALE
  );
  return (
    <Suspense
      fallback={<div className="container flex items-center justify-center" data-testid="checkout-page-loading">{t.loading}</div>}
    >
      <CheckoutPageContent cart={cart} />
    </Suspense>
  );
}

async function CheckoutPageContent({
  cart
}: {
  cart: HttpTypes.StoreCart;
}) {
  const paymentMethods = await listCartPaymentMethods(cart.region?.id ?? '');
  const [customer, parkedOrders, language] = await Promise.all([
    retrieveCustomer().catch(() => null),
    listParkedOrders().catch(() => []),
    getStorefrontLanguage(),
  ]);
  const market = getMarketCopy(language);

  return (
    <PaymentWrapper cart={cart}>
      <main className="container" data-testid="checkout-page">
        {parkedOrders.length ? (
          <p className="mb-4 text-sm text-secondary" data-testid="checkout-parked-remain">
            {market.checkoutActiveOnly}
          </p>
        ) : null}
        <div className="grid gap-8 lg:grid-cols-11">
          <div className="flex flex-col gap-4 lg:col-span-6" data-testid="checkout-steps-container">
            <SkipCheckoutDelivery
              cartId={cart.id}
              hasShipping={Boolean(cart.shipping_methods?.length)}
            />
            <CartAddressSection
              cart={cart}
              customer={customer}
            />
            <CartPaymentSection
              cart={cart}
              availablePaymentMethods={paymentMethods}
            />
          </div>

          <div className="lg:col-span-5" data-testid="checkout-review-container">
            <CartReview cart={cart} />
          </div>
        </div>
      </main>
    </PaymentWrapper>
  );
}
