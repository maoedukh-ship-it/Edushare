'use client';

import React from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { motion } from 'motion/react';
import { ArrowRight, Lock, ShieldCheck } from 'lucide-react';
import heroLibraryImg from '@/src/assets/images/hero_edushare_library_1797391073422.jpg';
import campusStudyImg from '@/src/assets/images/edushare_campus_study_1797391075760.jpg';
import { getDictionary, pickLocalized, type Locale } from '@/src/i18n';
import { CategoryIcon, PublicFooter, PublicNavbar } from '@/components/ui/BrandShell';
import { useAuth } from '@/components/providers/AuthProvider';

export interface PublicCategoryPillar {
  slug: string;
  nameKm: string;
  nameEn: string;
  descriptionKm: string | null;
  descriptionEn: string | null;
  icon: string;
}

const FALLBACK_PILLARS: PublicCategoryPillar[] = [
  {
    slug: 'education-learning',
    nameKm: 'អប់រំ និងការសិក្សា',
    nameEn: 'Education & Learning',
    descriptionKm: 'មេរៀនសាកលវិទ្យាល័យ សៀវភៅសិក្សា កិច្ចការស្រាវជ្រាវ និងធនធានត្រៀមប្រឡង។',
    descriptionEn: 'University lecture notes, textbooks, research papers, assignments, and exam resources.',
    icon: 'GraduationCap',
  },
  {
    slug: 'cambodian-laws',
    nameKm: 'ច្បាប់ និងបទប្បញ្ញត្តិកម្ពុជា',
    nameEn: 'Cambodian Laws & Regulations',
    descriptionKm: 'ច្បាប់ការងារ ច្បាប់រដ្ឋប្បវេណី ពន្ធដារ ប.ស.ស. ព្រះរាជក្រឹត្យ អនុក្រឹត្យ និងប្រកាស។',
    descriptionEn: 'Labour Law, Civil & Commercial Law, Taxation, NSSF, Royal Decrees, Sub-decrees, and Prakas.',
    icon: 'Scale',
  },
  {
    slug: 'government-publications',
    nameKm: 'ឯកសារផ្សព្វផ្សាយរាជរដ្ឋាភិបាល',
    nameEn: 'Government Publications',
    descriptionKm: 'របាយការណ៍ក្រសួង គោលនយោបាយជាតិ គោលការណ៍ណែនាំផ្លូវការ និងរបាយការណ៍អភិវឌ្ឍន៍។',
    descriptionEn: 'Ministry publications, national policies, official guidelines, and development reports.',
    icon: 'Landmark',
  },
  {
    slug: 'professional-resources',
    nameKm: 'ធនធានវិជ្ជាជីវៈ',
    nameEn: 'Professional Resources',
    descriptionKm: 'គ្រប់គ្រងធនធានមនុស្ស ភាពជាអ្នកដឹកនាំ ហិរញ្ញវត្ថុ ទីផ្សារ និងបរិវត្តកម្មឌីជីថល។',
    descriptionEn: 'HR management, leadership, finance, marketing, retail & F&B operations, and digital transformation.',
    icon: 'Briefcase',
  },
];

export function LandingView({
  locale,
  pillars,
}: {
  locale: Locale;
  pillars?: PublicCategoryPillar[];
}) {
  const t = getDictionary(locale);
  const { user } = useAuth();
  const displayPillars = pillars && pillars.length > 0 ? pillars : FALLBACK_PILLARS;

  return (
    <div className="min-h-screen flex flex-col bg-[#F4F7FB] text-[#102746]">
      <PublicNavbar locale={locale} />

      <main className="flex-1">
        {/* Hero Section */}
        <section className="border-b border-slate-200/80 bg-white">
          <div className="mx-auto grid max-w-7xl grid-cols-1 items-stretch gap-10 px-4 py-14 sm:px-6 lg:grid-cols-12 lg:py-20 lg:px-8">
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.35 }}
              className="flex flex-col justify-center lg:col-span-6"
            >
              <p className="text-sm font-semibold text-[#2563EB]">{t.landing.kicker}</p>
              <h1
                className="mt-3 text-3xl font-bold tracking-tight text-[#102746] sm:text-4xl lg:text-[2.75rem] lg:leading-[1.18]"
                style={{
                  textWrap: 'balance',
                  fontFamily:
                    locale === 'km'
                      ? 'var(--font-khmer), sans-serif'
                      : 'var(--font-jakarta), var(--font-khmer), sans-serif',
                }}
              >
                {t.landing.heroTitle}
              </h1>
              <p className="mt-5 max-w-xl text-base text-slate-600 leading-relaxed">
                {t.landing.heroSubtitle}
              </p>

              <div className="mt-8 flex flex-wrap items-center gap-3">
                <Link
                  href={user ? `/${locale}/dashboard` : `/${locale}/auth/sign-up`}
                  className="inline-flex items-center gap-2 rounded-lg bg-[#2563EB] px-6 py-3 text-sm font-semibold text-white hover:bg-[#1d4ed8] transition-colors whitespace-nowrap"
                >
                  <span>{user ? t.nav.dashboard : t.landing.primaryCta}</span>
                  <ArrowRight className="h-4 w-4" />
                </Link>
                {!user && (
                  <Link
                    href={`/${locale}/auth/sign-in`}
                    className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-5 py-3 text-sm font-semibold text-[#102746] hover:bg-slate-50 transition-colors whitespace-nowrap"
                  >
                    {t.landing.secondaryCta}
                  </Link>
                )}
              </div>

              <div className="mt-8 flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-slate-100 pt-5 text-xs text-slate-500">
                <span className="inline-flex items-center gap-1.5 font-medium text-[#102746]">
                  <ShieldCheck className="h-4 w-4 text-[#16A36A]" />
                  {t.landing.trustHeading}
                </span>
                <span aria-hidden="true">·</span>
                <span>ខ្មែរ / English</span>
                <span aria-hidden="true">·</span>
                <span>PDF · DOCX · XLSX · PPTX</span>
              </div>
            </motion.div>

            <motion.div
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4, delay: 0.08 }}
              className="lg:col-span-6 flex"
            >
              <div className="relative w-full min-h-[280px] lg:min-h-[420px] overflow-hidden rounded-2xl border border-slate-200 bg-slate-100">
                <Image
                  src={heroLibraryImg}
                  alt="EduShare Cambodia institutional digital reading hall"
                  fill
                  priority
                  referrerPolicy="no-referrer"
                  className="object-cover"
                  sizes="(max-width: 1024px) 100vw, 50vw"
                />
              </div>
            </motion.div>
          </div>
        </section>

        {/* Four Core Pillars */}
        <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
          <div className="max-w-2xl">
            <h2 className="text-2xl font-bold tracking-tight text-[#102746] sm:text-3xl">
              {t.landing.pillarsTitle}
            </h2>
            <p className="mt-2.5 text-sm sm:text-base text-slate-600">{t.landing.pillarsSubtitle}</p>
          </div>

          <div className="mt-10 grid grid-cols-1 gap-5 md:grid-cols-2">
            {displayPillars.map((pillar, idx) => (
              <div
                key={pillar.slug}
                className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-6"
              >
                <div>
                  <div className="flex items-center justify-between">
                    <span className="inline-flex h-10 w-10 items-center justify-center rounded-lg bg-[#F4F7FB] text-[#102746]">
                      <CategoryIcon name={pillar.icon} className="h-5 w-5" />
                    </span>
                    <span className="font-mono text-xs tabular-nums text-slate-400">
                      {String(idx + 1).padStart(2, '0')}
                    </span>
                  </div>
                  <h3 className="mt-4 text-lg font-semibold text-[#102746]">
                    {pickLocalized(locale, pillar.nameKm, pillar.nameEn)}
                  </h3>
                  <p className="mt-2 text-sm text-slate-600 leading-relaxed">
                    {pickLocalized(locale, pillar.descriptionKm, pillar.descriptionEn)}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Governance & Provenance Split Section */}
        <section className="border-y border-slate-200/80 bg-white">
          <div className="mx-auto grid max-w-7xl grid-cols-1 items-stretch gap-12 px-4 py-16 sm:px-6 lg:grid-cols-12 lg:px-8">
            <div className="lg:col-span-5 flex">
              <div className="relative w-full min-h-[280px] overflow-hidden rounded-2xl border border-slate-200 bg-slate-100">
                <Image
                  src={campusStudyImg}
                  alt="Cambodian university researchers reviewing verified digital documents"
                  fill
                  referrerPolicy="no-referrer"
                  className="object-cover"
                  sizes="(max-width: 1024px) 100vw, 42vw"
                />
              </div>
            </div>

            <div className="flex flex-col justify-center lg:col-span-7">
              <h2 className="text-2xl font-bold tracking-tight text-[#102746] sm:text-3xl">
                {t.landing.governanceTitle}
              </h2>
              <p className="mt-3 text-sm sm:text-base text-slate-600">
                {t.landing.governanceSubtitle}
              </p>

              <div className="mt-8 space-y-6">
                {t.landing.governancePoints.map((point, index) => (
                  <div
                    key={point.title}
                    className="flex gap-4 border-t border-slate-100 pt-5 first:border-t-0 first:pt-0"
                  >
                    <span className="font-mono text-sm font-semibold tabular-nums text-[#2563EB] pt-0.5">
                      0{index + 1}.
                    </span>
                    <div>
                      <h3 className="text-base font-semibold text-[#102746]">{point.title}</h3>
                      <p className="mt-1 text-sm text-slate-600 leading-relaxed">{point.body}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* Authenticated Access Gate Callout */}
        <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
          <div className="rounded-2xl bg-[#102746] px-6 py-10 text-white sm:px-10 sm:py-12 flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
            <div className="max-w-2xl">
              <div className="inline-flex items-center gap-2 text-xs font-medium text-blue-200">
                <Lock className="h-4 w-4" />
                <span>{t.meta.tagline}</span>
              </div>
              <h2 className="mt-2.5 text-2xl font-bold tracking-tight text-white">
                {t.landing.accessGateTitle}
              </h2>
              <p className="mt-2 text-sm text-slate-300 leading-relaxed">
                {t.landing.accessGateBody}
              </p>
            </div>
            <div className="shrink-0">
              <Link
                href={user ? `/${locale}/library` : `/${locale}/auth/sign-up`}
                className="inline-flex items-center gap-2 rounded-lg bg-white px-6 py-3 text-sm font-semibold text-[#102746] hover:bg-slate-100 transition-colors whitespace-nowrap"
              >
                <span>{user ? t.nav.library : t.landing.accessGateCta}</span>
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </div>
        </section>
      </main>

      <PublicFooter locale={locale} />
    </div>
  );
}
