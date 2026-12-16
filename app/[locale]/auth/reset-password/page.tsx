'use client';

import React, { Suspense, use, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { AlertCircle, CheckCircle2 } from 'lucide-react';
import { toast } from 'sonner';
import { getDictionary, normalizeLocale, type Locale } from '@/src/i18n';
import { PublicFooter, PublicNavbar } from '@/components/ui/BrandShell';

function ResetPasswordInner({ locale }: { locale: Locale }) {
  const t = getDictionary(locale);
  const router = useRouter();
  const searchParams = useSearchParams();

  const [token, setToken] = useState(searchParams.get('token') || '');
  const [password, setPassword] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSubmitting(true);
    try {
      const res = await fetch('/api/auth/reset-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token, password }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setErrorMsg(data.error || t.common.errorGeneric);
        return;
      }
      setDone(true);
      toast.success(locale === 'km' ? 'កំណត់ពាក្យសម្ងាត់ថ្មីជោគជ័យ' : 'Password updated successfully');
      setTimeout(() => router.push(`/${locale}/auth/sign-in`), 900);
    } catch {
      setErrorMsg(t.common.errorGeneric);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-7 sm:p-8">
      <h1 className="text-2xl font-bold tracking-tight text-[#102746]">
        {t.auth.resetPasswordTitle}
      </h1>
      <p className="mt-1.5 text-sm text-slate-600">{t.auth.resetPasswordSubtitle}</p>

      {errorMsg && (
        <div
          role="alert"
          className="mt-4 flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-3.5 py-3 text-sm text-[#DC2626]"
        >
          <AlertCircle className="h-4 w-4 mt-0.5 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {done ? (
        <div className="mt-6 flex items-center gap-2 text-sm font-medium text-[#16A36A]">
          <CheckCircle2 className="h-5 w-5" />
          <span>{locale === 'km' ? 'ពាក្យសម្ងាត់ត្រូវបានផ្លាស់ប្តូរ។' : 'Password has been reset.'}</span>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div>
            <label htmlFor="reset-token" className="block text-sm font-medium text-[#102746]">
              {locale === 'km' ? 'កូដកំណត់ឡើងវិញ' : 'Reset Token'}
            </label>
            <input
              id="reset-token"
              type="text"
              required
              value={token}
              onChange={(e) => setToken(e.target.value)}
              className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 font-mono text-xs text-[#102746] focus:border-[#2563EB] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/20"
            />
          </div>
          <div>
            <label htmlFor="reset-password" className="block text-sm font-medium text-[#102746]">
              {t.auth.newPassword}
            </label>
            <input
              id="reset-password"
              type="password"
              required
              minLength={8}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-[#102746] focus:border-[#2563EB] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/20"
            />
          </div>
          <button
            type="submit"
            disabled={submitting}
            className="w-full rounded-lg bg-[#2563EB] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#1d4ed8] disabled:opacity-60"
          >
            {submitting ? t.common.loading : t.auth.submitReset}
          </button>
        </form>
      )}

      <p className="mt-6 text-center text-sm text-slate-600">
        <Link href={`/${locale}/auth/sign-in`} className="font-medium text-[#2563EB] hover:underline">
          {t.auth.backToSignIn}
        </Link>
      </p>
    </div>
  );
}

export default function ResetPasswordPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale: raw } = use(params);
  const locale = normalizeLocale(raw);
  return (
    <div className="min-h-screen flex flex-col bg-[#F4F7FB]">
      <PublicNavbar locale={locale} />
      <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center px-4 py-12 sm:px-6">
        <Suspense fallback={<div className="h-64 rounded-2xl border border-slate-200 bg-white animate-pulse" />}>
          <ResetPasswordInner locale={locale} />
        </Suspense>
      </main>
      <PublicFooter locale={locale} />
    </div>
  );
}
