'use client';

import React, { use, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, CheckCircle2 } from 'lucide-react';
import { getDictionary, normalizeLocale } from '@/src/i18n';
import { PublicFooter, PublicNavbar } from '@/components/ui/BrandShell';

export default function ForgotPasswordPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale: raw } = use(params);
  const locale = normalizeLocale(raw);
  const t = getDictionary(locale);

  const [email, setEmail] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState(false);
  const [resetToken, setResetToken] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await fetch('/api/auth/forgot-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email }),
      });
      const data = (await res.json()) as { resetToken?: string };
      setDone(true);
      if (data.resetToken) {
        setResetToken(data.resetToken);
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F4F7FB]">
      <PublicNavbar locale={locale} />
      <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center px-4 py-12 sm:px-6">
        <div className="rounded-2xl border border-slate-200 bg-white p-7 sm:p-8">
          <h1 className="text-2xl font-bold tracking-tight text-[#102746]">
            {t.auth.forgotPasswordTitle}
          </h1>
          <p className="mt-1.5 text-sm text-slate-600">{t.auth.forgotPasswordSubtitle}</p>

          {done ? (
            <div className="mt-6 space-y-4">
              <div className="flex items-start gap-2.5 rounded-lg border border-emerald-200 bg-emerald-50 p-3.5 text-sm text-[#16A36A]">
                <CheckCircle2 className="h-4 w-4 mt-0.5 shrink-0" />
                <span>
                  {locale === 'km'
                    ? 'ប្រសិនបើមានគណនីត្រូវនឹងអ៊ីមែលនេះ តំណកំណត់ពាក្យសម្ងាត់ថ្មីត្រូវបានរៀបចំរួចរាល់។'
                    : 'If an account matches that email, your secure password reset link is ready.'}
                </span>
              </div>
              {resetToken && (
                <Link
                  href={`/${locale}/auth/reset-password?token=${encodeURIComponent(resetToken)}`}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#2563EB] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#1d4ed8]"
                >
                  <span>{t.auth.resetPasswordTitle}</span>
                  <ArrowRight className="h-4 w-4" />
                </Link>
              )}
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="mt-6 space-y-4">
              <div>
                <label htmlFor="forgot-email" className="block text-sm font-medium text-[#102746]">
                  {t.auth.email}
                </label>
                <input
                  id="forgot-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-[#102746] focus:border-[#2563EB] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/20"
                />
              </div>
              <button
                type="submit"
                disabled={submitting}
                className="w-full rounded-lg bg-[#2563EB] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#1d4ed8] disabled:opacity-60"
              >
                {submitting ? t.common.loading : t.auth.submitForgot}
              </button>
            </form>
          )}

          <p className="mt-6 text-center text-sm text-slate-600">
            <Link href={`/${locale}/auth/sign-in`} className="font-medium text-[#2563EB] hover:underline">
              {t.auth.backToSignIn}
            </Link>
          </p>
        </div>
      </main>
      <PublicFooter locale={locale} />
    </div>
  );
}
