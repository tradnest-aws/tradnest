import type { Metadata } from 'next';
import { Heebo, IBM_Plex_Sans_Arabic } from 'next/font/google';

import './globals.css';

import { Toaster } from '@medusajs/ui';
import { Toaster as AppToaster } from 'sonner';
import Head from 'next/head';

import { HtmlLangSetter } from '@/components/atoms/HtmlLangSetter/HtmlLangSetter';
import { rememberOpenActiveOrder, retrieveCart } from '@/lib/data/cart';
import { retrieveCustomer } from '@/lib/data/customer';
import { hasConnectedBusinessAccount } from '@/lib/helpers/business-account';
import { htmlLanguage, isRtlLanguage } from '@/lib/i18n/language';
import { getStorefrontLanguage } from '@/lib/i18n/language-cookie';

import { Providers } from './providers';

const heebo = Heebo({
  variable: '--font-heebo',
  subsets: ['latin', 'hebrew'],
  weight: ['400', '500', '600', '700', '800']
});

const arabic = IBM_Plex_Sans_Arabic({
  variable: '--font-arabic',
  subsets: ['arabic'],
  weight: ['400', '500', '600', '700']
});

export const metadata: Metadata = {
  title: {
    template: `%s | ${
      process.env.NEXT_PUBLIC_SITE_NAME || 'AZTrade'
    }`,
    default: process.env.NEXT_PUBLIC_SITE_NAME || 'AZTrade'
  },
  description:
    process.env.NEXT_PUBLIC_SITE_DESCRIPTION ||
    'AZTrade הוא שוק B2B לספקים בישראל. משווים הצעות, מבקשים הצעות מחיר ומזמינים במשלוח לכל הארץ.',
  metadataBase: new URL(process.env.NEXT_PUBLIC_BASE_URL || 'http://localhost:3000'),
  icons: {
    icon: [
      { url: '/favicon.ico' },
      { url: '/tradnest-icon.png', type: 'image/png' }
    ],
    apple: '/tradnest-icon.png'
  }
};

export default async function RootLayout({
  children
}: Readonly<{
  children: React.ReactNode;
}>) {
  const cart = await retrieveCart();
  await rememberOpenActiveOrder().catch(() => undefined);
  const [customer, language] = await Promise.all([
    retrieveCustomer(),
    getStorefrontLanguage()
  ]);
  const htmlLang = htmlLanguage(language);
  const dir = isRtlLanguage(language) ? 'rtl' : 'ltr';

  return (
    <html
      lang={htmlLang}
      dir={dir}
      className={`${heebo.variable} ${arabic.variable}`}
    >
      <Head>
        <link
          rel="preconnect"
          href="https://fonts.gstatic.com"
          crossOrigin="anonymous"
        />
        <link
          rel="dns-prefetch"
          href="https://fonts.gstatic.com"
        />
        <link
          rel="preconnect"
          href="https://fonts.googleapis.com"
          crossOrigin="anonymous"
        />
        <link
          rel="dns-prefetch"
          href="https://fonts.googleapis.com"
        />
        <link
          rel="preconnect"
          href="https://i.imgur.com"
          crossOrigin="anonymous"
        />
        <link
          rel="dns-prefetch"
          href="https://i.imgur.com"
        />
        {/* Image origins for faster LCP */}
        <link
          rel="preconnect"
          href="https://medusa-public-images.s3.eu-west-1.amazonaws.com"
          crossOrigin="anonymous"
        />
        <link
          rel="dns-prefetch"
          href="https://medusa-public-images.s3.eu-west-1.amazonaws.com"
        />
        <link
          rel="preconnect"
          href="https://mercur-connect.s3.eu-central-1.amazonaws.com"
          crossOrigin="anonymous"
        />
        <link
          rel="dns-prefetch"
          href="https://mercur-connect.s3.eu-central-1.amazonaws.com"
        />
        <link
          rel="preconnect"
          href="https://s3.eu-central-1.amazonaws.com"
          crossOrigin="anonymous"
        />
        <link
          rel="dns-prefetch"
          href="https://s3.eu-central-1.amazonaws.com"
        />
        <link
          rel="preconnect"
          href="https://api.mercurjs.com"
          crossOrigin="anonymous"
        />
        <link
          rel="dns-prefetch"
          href="https://api.mercurjs.com"
        />
      </Head>
      <body
        dir={dir}
        className={`${heebo.className} relative bg-secondary text-secondary antialiased`}
      >
        <HtmlLangSetter lang={htmlLang} dir={dir} />
        <Providers
          cart={cart}
          isLoggedIn={Boolean(customer)}
          businessConnected={hasConnectedBusinessAccount(customer)}
          language={language}
        >
          {children}
        </Providers>
        <Toaster position={dir === 'rtl' ? 'top-left' : 'top-right'} />
        <AppToaster position={dir === 'rtl' ? 'top-left' : 'top-right'} />
      </body>
    </html>
  );
}
