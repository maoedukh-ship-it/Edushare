import React from 'react';
import { getDictionary, normalizeLocale } from '@/src/i18n';
import { PublicFooter, PublicNavbar } from '@/components/ui/BrandShell';

export default async function PrivacyPage({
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
            {t.publicPages.privacyTitle}
          </h1>
          <p className="text-sm text-slate-600 leading-relaxed">
            {locale === 'km'
              ? 'EduShare ប្រមូលតែព័ត៌មានចាំបាច់សម្រាប់ការបញ្ជាក់អត្តសញ្ញាណគណនី (ឈ្មោះ អ៊ីមែល ភាសាដែលពេញចិត្ត) និងកំណត់ត្រាសកម្មភាពប្រើប្រាស់ផ្ទាល់ខ្លួនរបស់អ្នក (ឯកសារចូលចិត្ត និងប្រវត្តិទាញយក)។'
              : 'EduShare collects only the minimum profile information required for account authentication (name, email, preferred interface language) and your private library activity (favorites and download history).'}
          </p>
          <section className="space-y-2 border-t border-slate-100 pt-5">
            <h2 className="text-base font-semibold text-[#102746]">
              {locale === 'km' ? 'ការការពារទិន្នន័យ និងឯកសារឯកជន' : 'Data Protection & Private Storage'}
            </h2>
            <p className="text-sm text-slate-600 leading-relaxed">
              {locale === 'km'
                ? 'ពាក្យសម្ងាត់ទាំងអស់ត្រូវបានបំប្លែងជាកូដសម្ងាត់ (scrypt) នៅលើម៉ាស៊ីនមេ ហើយឯកសារទាំងអស់ត្រូវបានចែកចាយតាមរយៈតំណភ្ជាប់សុវត្ថិភាពរយៈពេល ៦០ វិនាទី។ សមាជិកមិនអាចចូលមើលកំណត់ត្រាឯកជនរបស់សមាជិកផ្សេងឡើយ។'
                : 'All passwords are salted and hashed server-side using scrypt. Private library binaries are served solely through 60-second signed URLs, and member favorites and download histories are isolated per user.'}
            </p>
          </section>
        </article>
      </main>
      <PublicFooter locale={locale} />
    </div>
  );
}
