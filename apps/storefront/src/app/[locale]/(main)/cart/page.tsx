import { MarketCartView } from '@/components/marketplace/MarketCartView';
import { Metadata } from 'next';
import { listParkedOrders } from '@/lib/data/cart';
import { retrieveCustomer } from '@/lib/data/customer';
import { hasConnectedBusinessAccount } from '@/lib/helpers/business-account';
import { getStorefrontLanguage } from '@/lib/i18n/language-cookie';

export const metadata: Metadata = {
  title: 'הזמנה פתוחה',
  description: 'ההזמנה הפתוחה',
  robots: { index: false, follow: false },
};

export default async function CartPage() {
  const [language, customer, parkedOrders] = await Promise.all([
    getStorefrontLanguage(),
    retrieveCustomer().catch(() => null),
    listParkedOrders().catch(() => []),
  ]);
  return (
    <main>
      <MarketCartView
        language={language}
        businessConnected={hasConnectedBusinessAccount(customer)}
        isLoggedIn={Boolean(customer)}
        parkedOrders={parkedOrders}
      />
    </main>
  );
}
