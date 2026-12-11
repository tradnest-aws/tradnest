import type { ReactNode } from "react"
import { redirect } from 'next/navigation';

import { MarketFooter, MarketHeader } from '@/components/marketplace/MarketChrome';
import "@/components/marketplace/marketplace.css";
import { TalkJsProvider } from '@/components/providers';
import { buildTradeCategories } from '@/lib/catalog/category-labels';
import { retrieveCustomer } from '@/lib/data/customer';
import { hasConnectedBusinessAccount } from '@/lib/helpers/business-account';
import { checkRegion } from '@/lib/helpers/check-region';
import { isRtlLanguage } from '@/lib/i18n/language';
import { getStorefrontLanguage } from '@/lib/i18n/language-cookie';

export default async function RootLayout({
  children,
  params
}: Readonly<{
  children: ReactNode;
  params: Promise<{ locale: string }>;
}>) {
  const APP_ID = process.env.NEXT_PUBLIC_TALKJS_APP_ID;
  const { locale } = await params;

  const [user, language] = await Promise.all([
    retrieveCustomer(),
    getStorefrontLanguage(),
  ]);
  const regionCheck = await checkRegion(locale);

  if (!regionCheck) {
    return redirect('/');
  }

  const shell = (content: ReactNode) => (
    <div className={isRtlLanguage(language) ? "az-market rtl" : "az-market"}>
      <MarketHeader
        language={language}
        locale={locale}
        isLoggedIn={Boolean(user)}
        businessConnected={hasConnectedBusinessAccount(user)}
        categories={buildTradeCategories(language)}
      />
      {content}
      <MarketFooter language={language} />
    </div>
  );

  if (!APP_ID || !user || !user.id || !user.email)
    return shell(children);

  const userName = [user.first_name, user.last_name].filter(Boolean).join(' ') || 'משתמש';

  return (
    <TalkJsProvider
      appId={APP_ID}
      userId={user.id}
      userName={userName}
      userEmail={user.email}
    >
      {shell(children)}
    </TalkJsProvider>
  );
}
