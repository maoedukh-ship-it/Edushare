import React from 'react';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { getDictionary, normalizeLocale } from '@/src/i18n';
import { PublicFooter, PublicNavbar } from '@/components/ui/BrandShell';

export default async function AboutPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale: raw } = await params;
  const locale = normalizeLocale(raw);
  const t = getDictionary(locale);

  return (
    <div className="min-h-screen flex flex-col bg-[#F4F7FB]">
      <PublicNavbar locale={locale} />
      <main className="mx-auto w-full max-w-4xl flex-1 px-4 py-14 sm:px-6 lg:px-8">
        <div className="rounded-2xl border border-slate-200 bg-white p-8 sm:p-10">
          <p className="text-sm font-semibold text-[#2563EB]">{t.meta.tagline}</p>
          <h1 className="mt-2 text-3xl font-bold tracking-tight text-[#102746]">
            {t.publicPages.aboutTitle}
          </h1>
          <p className="mt-4 text-base text-slate-600 leading-relaxed">
            {t.publicPages.aboutLead}
          </p>

          <div className="mt-8 grid grid-cols-1 gap-6 border-t border-slate-100 pt-8 md:grid-cols-2">
            <div>
              <h2 className="text-base font-semibold text-[#102746]">
                {locale === 'km' ? 'បេសកកម្មរបស់យើង' : 'Our Mission'}
              </h2>
              <p className="mt-2 text-sm text-slate-600 leading-relaxed">
                {locale === 'km'
                  ? 'ផ្តល់វេទិកាមជ្ឈមណ្ឌលតែមួយដែលមានសុវត្ថិភាព រៀបចំចំណាត់ថ្នាក់ច្បាស់លាស់ និងផ្ទៀងផ្ទាត់ប្រភពឯកសារអប់រំ ច្បាប់កម្ពុជា និងឯកសាររដ្ឋាភិបាលសម្រាប់សិស្ស និស្សិត និងអ្នកជំនាញកម្ពុជា។'
                  : 'Deliver a single, well-organized, bilingual digital repository where students, HR practitioners, legal analysts, and lifelong learners in Cambodia can locate trustworthy official publications and academic resources.'}
              </p>
            </div>
            <div>
              <h2 className="text-base font-semibold text-[#102746]">
                {locale === 'km' ? 'គោលការណ៍អភិបាលកិច្ច និងកម្មសិទ្ធិបញ្ញា' : 'Governance & Copyright Integrity'}
              </h2>
              <p className="mt-2 text-sm text-slate-600 leading-relaxed">
                {locale === 'km'
                  ? 'EduShare គោរពសិទ្ធិអ្នកនិពន្ធ និងអាជ្ញាប័ណ្ណចែកចាយ។ ឯកសារផ្លូវការត្រូវបានផ្ទៀងផ្ទាត់ជាមួយប្រភពដើម ហើយឯកសារយោងបន្ទាប់បន្សំត្រូវបានដាក់ស្លាកបែងចែកយ៉ាងច្បាស់។'
                  : 'EduShare strictly respects document licensing and redistribution rights. Official government texts are attributed to their issuing ministry, separated clearly from secondary academic or workplace references.'}
              </p>
            </div>
          </div>

          <div className="mt-10 flex flex-wrap gap-3">
            <Link
              href={`/${locale}/auth/sign-up`}
              className="inline-flex items-center gap-2 rounded-lg bg-[#2563EB] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#1d4ed8]"
            >
              <span>{t.landing.primaryCta}</span>
              <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              href={`/${locale}/contact`}
              className="inline-flex items-center rounded-lg border border-slate-300 bg-white px-5 py-2.5 text-sm font-semibold text-[#102746] hover:bg-slate-50"
            >
              {t.nav.contact}
            </Link>
          </div>
        </div>
      </main>
      <PublicFooter locale={locale} />
    </div>
  );
}
