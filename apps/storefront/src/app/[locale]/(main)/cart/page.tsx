import { MarketCartView } from '@/components/marketplace/MarketCartView';
import { Metadata } from 'next';
import { retrieveCustomer } from '@/lib/data/customer';
import { hasConnectedBusinessAccount } from '@/lib/helpers/business-account';
import { getStorefrontLanguage } from '@/lib/i18n/language-cookie';

export const metadata: Metadata = {
  title: 'עגלה',
  description: 'עגלת ההזמנה',
  robots: { index: false, follow: false },
};

export default async function CartPage() {
  const [language, customer] = await Promise.all([
    getStorefrontLanguage(),
    retrieveCustomer().catch(() => null),
  ]);
  return (
    <main>
      <MarketCartView
        language={language}
        businessConnected={hasConnectedBusinessAccount(customer)}
        isLoggedIn={Boolean(customer)}
      />
    </main>
  );
}
