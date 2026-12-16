'use client';

import React, { use, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { AlertCircle, KeyRound, LogIn } from 'lucide-react';
import { toast } from 'sonner';
import { getDictionary, normalizeLocale } from '@/src/i18n';
import { useAuth } from '@/components/providers/AuthProvider';
import { PublicFooter, PublicNavbar } from '@/components/ui/BrandShell';

export default function SignInPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale: raw } = use(params);
  const locale = normalizeLocale(raw);
  const t = getDictionary(locale);
  const router = useRouter();
  const { signInWithEmail, signInWithGoogle } = useAuth();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);

  const handleEmailSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSubmitting(true);
    const result = await signInWithEmail(email, password);
    setSubmitting(false);
    if (!result.ok) {
      setErrorMsg(result.error || t.common.errorGeneric);
      return;
    }
    toast.success(locale === 'km' ? 'ចូលប្រើប្រាស់ដោយជោគជ័យ' : 'Signed in successfully');
    router.push(`/${locale}/dashboard`);
  };

  const handleGoogleSignIn = async () => {
    setErrorMsg(null);
    setGoogleLoading(true);
    const result = await signInWithGoogle();
    setGoogleLoading(false);
    if (!result.ok) {
      setErrorMsg(result.error || t.common.errorGeneric);
      return;
    }
    toast.success(locale === 'km' ? 'ចូលប្រើប្រាស់ជាមួយ Google ជោគជ័យ' : 'Signed in with Google');
    router.push(`/${locale}/dashboard`);
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F4F7FB]">
      <PublicNavbar locale={locale} />
      <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center px-4 py-12 sm:px-6">
        <div className="rounded-2xl border border-slate-200 bg-white p-7 sm:p-8">
          <h1 className="text-2xl font-bold tracking-tight text-[#102746]">
            {t.auth.signInTitle}
          </h1>
          <p className="mt-1.5 text-sm text-slate-600">{t.auth.signInSubtitle}</p>

          {errorMsg && (
            <div
              role="alert"
              className="mt-5 flex items-start gap-2.5 rounded-lg border border-red-200 bg-red-50 px-3.5 py-3 text-sm text-[#DC2626]"
            >
              <AlertCircle className="h-4 w-4 mt-0.5 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          <button
            type="button"
            disabled={googleLoading}
            onClick={handleGoogleSignIn}
            className="mt-6 flex w-full items-center justify-center gap-2.5 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-[#102746] hover:bg-slate-50 transition-colors disabled:opacity-60"
          >
            <KeyRound className="h-4 w-4 text-[#2563EB]" />
            <span>{googleLoading ? t.common.loading : t.auth.continueWithGoogle}</span>
          </button>

          <div className="my-5 flex items-center gap-3">
            <div className="h-px flex-1 bg-slate-200" />
            <span className="text-xs text-slate-500">{t.auth.orEmail}</span>
            <div className="h-px flex-1 bg-slate-200" />
          </div>

          <form onSubmit={handleEmailSignIn} className="space-y-4">
            <div>
              <label htmlFor="signin-email" className="block text-sm font-medium text-[#102746]">
                {t.auth.email}
              </label>
              <input
                id="signin-email"
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-[#102746] focus:border-[#2563EB] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/20"
              />
            </div>

            <div>
              <div className="flex items-center justify-between">
                <label
                  htmlFor="signin-password"
                  className="block text-sm font-medium text-[#102746]"
                >
                  {t.auth.password}
                </label>
                <Link
                  href={`/${locale}/auth/forgot-password`}
                  className="text-xs font-medium text-[#2563EB] hover:underline"
                >
                  {t.auth.forgotPassword}
                </Link>
              </div>
              <input
                id="signin-password"
                type="password"
                autoComplete="current-password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-[#102746] focus:border-[#2563EB] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/20"
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#2563EB] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#1d4ed8] transition-colors disabled:opacity-60"
            >
              <LogIn className="h-4 w-4" />
              <span>{submitting ? t.common.loading : t.auth.submitSignIn}</span>
            </button>
          </form>

          <p className="mt-6 text-center text-sm text-slate-600">
            {t.auth.noAccount}{' '}
            <Link
              href={`/${locale}/auth/sign-up`}
              className="font-semibold text-[#2563EB] hover:underline"
            >
              {t.nav.signUp}
            </Link>
          </p>
        </div>
      </main>
      <PublicFooter locale={locale} />
    </div>
  );
}
