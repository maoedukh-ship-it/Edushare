import React from 'react';
import { normalizeLocale } from '@/src/i18n';
import { LandingView } from '@/components/public/LandingView';

export default async function LocaleHomePage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale: raw } = await params;
  const locale = normalizeLocale(raw);
  return <LandingView locale={locale} />;
}
