'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  BookOpen,
  Briefcase,
  FileText,
  FolderOpen,
  GraduationCap,
  Landmark,
  Menu,
  Scale,
  X,
} from 'lucide-react';
import { getDictionary, type Locale } from '@/src/i18n';
import { useAuth } from '@/components/providers/AuthProvider';

export function CategoryIcon({
  name,
  className = 'h-5 w-5',
}: {
  name?: string | null;
  className?: string;
}) {
  switch (name) {
    case 'GraduationCap':
      return <GraduationCap className={className} />;
    case 'Scale':
      return <Scale className={className} />;
    case 'Landmark':
      return <Landmark className={className} />;
    case 'Briefcase':
      return <Briefcase className={className} />;
    case 'BookOpen':
      return <BookOpen className={className} />;
    case 'FileText':
      return <FileText className={className} />;
    default:
      return <FolderOpen className={className} />;
  }
}

export function LanguageSwitcher({
  locale,
  compact = false,
}: {
  locale: Locale;
  compact?: boolean;
}) {
  const pathname = usePathname() || `/${locale}`;
  const router = useRouter();

  const switchLocale = (target: Locale) => {
    if (target === locale) return;
    const segments = pathname.split('/');
    if (segments[1] === 'km' || segments[1] === 'en') {
      segments[1] = target;
      router.push(segments.join('/') || `/${target}`);
    } else {
      router.push(`/${target}`);
    }
  };

  return (
    <div
      role="group"
      aria-label="Language switcher"
      className="inline-flex items-center rounded-lg border border-slate-200 bg-slate-100/80 p-0.5 shrink-0"
    >
      <button
        type="button"
        onClick={() => switchLocale('km')}
        className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
          locale === 'km'
            ? 'bg-white text-[#102746] shadow-xs'
            : 'text-slate-600 hover:text-[#102746]'
        }`}
      >
        {compact ? 'ខ្មែរ' : 'ខ្មែរ'}
      </button>
      <button
        type="button"
        onClick={() => switchLocale('en')}
        className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
          locale === 'en'
            ? 'bg-white text-[#102746] shadow-xs'
            : 'text-slate-600 hover:text-[#102746]'
        }`}
      >
        EN
      </button>
    </div>
  );
}

export function PublicNavbar({ locale }: { locale: Locale }) {
  const t = getDictionary(locale);
  const { user } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <header className="sticky top-0 z-40 border-b border-slate-200/80 bg-white/95 backdrop-blur-sm">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-8 px-4 py-3.5 sm:px-6 lg:px-8">
        {/* Zone 1: Single-line clean brand wordmark */}
        <Link
          href={`/${locale}`}
          className="text-xl font-bold tracking-tight text-[#102746] whitespace-nowrap shrink-0"
          style={{ fontFamily: 'var(--font-jakarta), var(--font-khmer), sans-serif' }}
        >
          EduShare
        </Link>

        {/* Zone 2: Concise single-line nav links */}
        <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600">
          <Link
            href={`/${locale}`}
            className="hover:text-[#102746] transition-colors whitespace-nowrap shrink-0"
          >
            {t.nav.home}
          </Link>
          <Link
            href={`/${locale}/about`}
            className="hover:text-[#102746] transition-colors whitespace-nowrap shrink-0"
          >
            {t.nav.about}
          </Link>
          <Link
            href={`/${locale}/contact`}
            className="hover:text-[#102746] transition-colors whitespace-nowrap shrink-0"
          >
            {t.nav.contact}
          </Link>
          <Link
            href={`/${locale}/privacy`}
            className="hover:text-[#102746] transition-colors whitespace-nowrap shrink-0"
          >
            {t.nav.privacy}
          </Link>
        </nav>

        {/* Zone 3: Language switcher + 1 primary CTA */}
        <div className="hidden md:flex items-center gap-3 shrink-0">
          <LanguageSwitcher locale={locale} />
          <Link
            href={user ? `/${locale}/dashboard` : `/${locale}/auth/sign-in`}
            className="rounded-lg bg-[#102746] px-4 py-2 text-sm font-medium text-white hover:bg-[#1a3a66] transition-colors whitespace-nowrap shrink-0"
          >
            {user ? t.nav.dashboard : t.nav.signIn}
          </Link>
        </div>

        {/* Mobile menu trigger */}
        <div className="flex items-center gap-2 md:hidden">
          <LanguageSwitcher locale={locale} compact />
          <button
            type="button"
            aria-label="Toggle navigation menu"
            onClick={() => setMobileOpen((prev) => !prev)}
            className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-slate-200 text-[#102746]"
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {mobileOpen && (
        <div className="border-t border-slate-200 bg-white px-4 py-4 md:hidden">
          <nav className="flex flex-col gap-3 text-sm font-medium text-slate-700">
            <Link href={`/${locale}`} onClick={() => setMobileOpen(false)} className="py-1.5">
              {t.nav.home}
            </Link>
            <Link href={`/${locale}/about`} onClick={() => setMobileOpen(false)} className="py-1.5">
              {t.nav.about}
            </Link>
            <Link
              href={`/${locale}/contact`}
              onClick={() => setMobileOpen(false)}
              className="py-1.5"
            >
              {t.nav.contact}
            </Link>
            <Link
              href={`/${locale}/privacy`}
              onClick={() => setMobileOpen(false)}
              className="py-1.5"
            >
              {t.nav.privacy}
            </Link>
            <Link
              href={`/${locale}/terms`}
              onClick={() => setMobileOpen(false)}
              className="py-1.5"
            >
              {t.nav.terms}
            </Link>
            <div className="pt-2 border-t border-slate-100 flex flex-col gap-2">
              <Link
                href={user ? `/${locale}/dashboard` : `/${locale}/auth/sign-in`}
                onClick={() => setMobileOpen(false)}
                className="rounded-lg bg-[#102746] px-4 py-2.5 text-center text-sm font-medium text-white"
              >
                {user ? t.nav.dashboard : t.nav.signIn}
              </Link>
            </div>
          </nav>
        </div>
      )}
    </header>
  );
}

export function PublicFooter({ locale }: { locale: Locale }) {
  const t = getDictionary(locale);
  return (
    <footer className="border-t border-slate-200 bg-white">
      <div className="mx-auto flex max-w-7xl flex-col gap-6 px-4 py-10 sm:px-6 lg:flex-row lg:items-center lg:justify-between lg:px-8">
        <div>
          <p className="text-base font-bold text-[#102746]">EduShare</p>
          <p className="mt-1 text-sm text-slate-600">{t.meta.tagline}</p>
          <p className="mt-2 text-xs text-slate-500">{t.landing.footerNote}</p>
        </div>
        <nav className="flex flex-wrap items-center gap-6 text-sm text-slate-600">
          <Link href={`/${locale}/about`} className="hover:text-[#102746] transition-colors">
            {t.nav.about}
          </Link>
          <Link href={`/${locale}/contact`} className="hover:text-[#102746] transition-colors">
            {t.nav.contact}
          </Link>
          <Link href={`/${locale}/privacy`} className="hover:text-[#102746] transition-colors">
            {t.nav.privacy}
          </Link>
          <Link href={`/${locale}/terms`} className="hover:text-[#102746] transition-colors">
            {t.nav.terms}
          </Link>
        </nav>
      </div>
    </footer>
  );
}

export function VerificationLabel({
  status,
  locale,
}: {
  status: string;
  locale: Locale;
}) {
  const t = getDictionary(locale);
  const label =
    t.statuses.verification[status as keyof typeof t.statuses.verification] ?? status;
  const colorClass =
    status === 'verified'
      ? 'text-[#16A36A]'
      : status === 'rejected'
        ? 'text-[#DC2626]'
        : status === 'pending'
          ? 'text-[#E5A000]'
          : 'text-slate-500';
  return <span className={`text-xs font-semibold ${colorClass}`}>{label}</span>;
}
