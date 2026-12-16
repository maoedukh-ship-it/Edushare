'use client';

import React, { Suspense, use, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { AlertCircle, CheckCircle2, MailCheck } from 'lucide-react';
import { toast } from 'sonner';
import { getDictionary, normalizeLocale, type Locale } from '@/src/i18n';
import { useAuth, type AuthUser } from '@/components/providers/AuthProvider';
import { PublicFooter, PublicNavbar } from '@/components/ui/BrandShell';

function VerifyEmailInner({ locale }: { locale: Locale }) {
  const t = getDictionary(locale);
  const router = useRouter();
  const searchParams = useSearchParams();
  const { setAuthenticatedSession } = useAuth();

  const initialToken = searchParams.get('token') || '';
  const emailParam = searchParams.get('email') || '';
  const [token, setToken] = useState(initialToken);
  const [verifying, setVerifying] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [verified, setVerified] = useState(false);

  const handleVerify = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setVerifying(true);
    try {
      const res = await fetch('/api/auth/verify-email', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'EduShare' },
        credentials: 'include',
        body: JSON.stringify({ token }),
      });
      const data = (await res.json()) as {
        user?: AuthUser;
        token?: string;
        error?: string;
      };
      if (!res.ok || !data.user) {
        setErrorMsg(data.error || t.common.errorGeneric);
        return;
      }
      setAuthenticatedSession(data.user, data.token);
      setVerified(true);
      toast.success(
        locale === 'km' ? 'ផ្ទៀងផ្ទាត់អ៊ីមែលជោគជ័យ!' : 'Email verified! Redirecting to dashboard...',
      );
      router.push(`/${locale}/dashboard`);
    } catch {
      setErrorMsg(t.common.errorGeneric);
    } finally {
      setVerifying(false);
    }
  };

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-7 sm:p-8">
      <div className="inline-flex h-11 w-11 items-center justify-center rounded-xl bg-blue-50 text-[#2563EB]">
        <MailCheck className="h-5 w-5" />
      </div>
      <h1 className="mt-4 text-2xl font-bold tracking-tight text-[#102746]">
        {t.auth.verifyEmailTitle}
      </h1>
      <p className="mt-1.5 text-sm text-slate-600">{t.auth.verifyEmailSubtitle}</p>
      {emailParam && (
        <p className="mt-2 font-mono text-xs text-slate-500">{emailParam}</p>
      )}

      {errorMsg && (
        <div
          role="alert"
          className="mt-4 flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-3.5 py-3 text-sm text-[#DC2626]"
        >
          <AlertCircle className="h-4 w-4 mt-0.5 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {verified ? (
        <div className="mt-6 flex items-center gap-2 text-sm font-medium text-[#16A36A]">
          <CheckCircle2 className="h-5 w-5" />
          <span>{locale === 'km' ? 'បានផ្ទៀងផ្ទាត់ដោយជោគជ័យ!' : 'Email verified successfully!'}</span>
        </div>
      ) : (
        <form onSubmit={handleVerify} className="mt-5 space-y-4">
          <div>
            <label htmlFor="verify-token" className="block text-sm font-medium text-[#102746]">
              {locale === 'km' ? 'កូដផ្ទៀងផ្ទាត់អ៊ីមែល' : 'Verification Token'}
            </label>
            <input
              id="verify-token"
              type="text"
              required
              value={token}
              onChange={(e) => setToken(e.target.value)}
              className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 font-mono text-xs text-[#102746] focus:border-[#2563EB] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/20"
            />
          </div>
          <button
            type="submit"
            disabled={verifying}
            className="w-full rounded-lg bg-[#2563EB] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#1d4ed8] disabled:opacity-60"
          >
            {verifying ? t.common.loading : t.auth.verifyNow}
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

export default function VerifyEmailPage({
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
          <VerifyEmailInner locale={locale} />
        </Suspense>
      </main>
      <PublicFooter locale={locale} />
    </div>
  );
}
