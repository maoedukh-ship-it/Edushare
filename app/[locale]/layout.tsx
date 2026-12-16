import React from 'react';
import { notFound } from 'next/navigation';
import { SUPPORTED_LOCALES, type Locale } from '@/src/i18n';

export function generateStaticParams() {
  return SUPPORTED_LOCALES.map((locale) => ({ locale }));
}

export default async function LocaleLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (locale !== 'km' && locale !== 'en') {
    notFound();
  }
  const typedLocale: Locale = locale;
  return (
    <div lang={typedLocale} className={typedLocale === 'km' ? 'lang-km' : 'lang-en'}>
      {children}
    </div>
  );
}
