import React from 'react';
import { getDictionary, normalizeLocale } from '@/src/i18n';
import { PublicFooter, PublicNavbar } from '@/components/ui/BrandShell';

export default async function TermsPage({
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
        <article className="rounded-2xl border border-slate-200 bg-white p-8 sm:p-10 space-y-6">
          <h1 className="text-3xl font-bold tracking-tight text-[#102746]">
            {t.publicPages.termsTitle}
          </h1>
          <p className="text-sm text-slate-600 leading-relaxed">
            {locale === 'km'
              ? 'ដោយការចុះឈ្មោះ និងប្រើប្រាស់ EduShare អ្នកយល់ព្រមគោរពកម្មសិទ្ធិបញ្ញា អាជ្ញាប័ណ្ណឯកសារ និងមិនដាក់ស្នើ ឬចែកចាយឯកសារដែលមានការរឹតបន្តឹងដោយគ្មានការអនុញ្ញាត។'
              : 'By registering and accessing EduShare, you agree to respect copyright, licensing notices, and redistribution restrictions, and not to upload restricted materials without proper authorization.'}
          </p>
          <section className="space-y-2 border-t border-slate-100 pt-5">
            <h2 className="text-base font-semibold text-[#102746]">
              {locale === 'km' ? 'ការបដិសេធការទទួលខុសត្រូវផ្នែកច្បាប់' : 'Legal Reference Disclaimer'}
            </h2>
            <p className="text-sm text-slate-600 leading-relaxed">
              {locale === 'km'
                ? 'ឯកសារច្បាប់ និងបទប្បញ្ញត្តិដែលផ្តល់ជូននៅលើ EduShare គឺសម្រាប់គោលបំណងអប់រំ និងស្រាវជ្រាវ។ សូមផ្ទៀងផ្ទាត់វិសោធនកម្មចុងក្រោយជាមួយប្រភពផ្លូវការនៃក្រសួងស្ថាប័នពាក់ព័ន្ធមុនពេលអនុវត្តផ្នែកច្បាប់។'
                : 'Cambodian laws, sub-decrees, and Prakas hosted on EduShare are provided for educational and compliance research. Always verify statutory effectiveness against the Royal Gazette or issuing ministry prior to legal reliance.'}
            </p>
          </section>
        </article>
      </main>
      <PublicFooter locale={locale} />
    </div>
  );
}
