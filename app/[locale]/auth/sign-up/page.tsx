'use client';

import React, { use, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { AlertCircle, KeyRound, UserPlus } from 'lucide-react';
import { toast } from 'sonner';
import { getDictionary, normalizeLocale } from '@/src/i18n';
import { useAuth } from '@/components/providers/AuthProvider';
import { PublicFooter, PublicNavbar } from '@/components/ui/BrandShell';

export default function SignUpPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale: raw } = use(params);
  const locale = normalizeLocale(raw);
  const t = getDictionary(locale);
  const router = useRouter();
  const { signInWithGoogle } = useAuth();

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSubmitting(true);
    try {
      const res = await fetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fullName,
          email,
          password,
          preferredLocale: locale,
        }),
      });
      const data = (await res.json()) as {
        error?: string;
        verificationToken?: string;
      };
      if (!res.ok) {
        setErrorMsg(data.error || t.common.errorGeneric);
        return;
      }
      toast.success(
        locale === 'km'
          ? 'បង្កើតគណនីជោគជ័យ! សូមផ្ទៀងផ្ទាត់អ៊ីមែលរបស់អ្នក។'
          : 'Account created! Please verify your email address.',
      );
      const tokenParam = data.verificationToken
        ? `?token=${encodeURIComponent(data.verificationToken)}&email=${encodeURIComponent(email)}`
        : `?email=${encodeURIComponent(email)}`;
      router.push(`/${locale}/auth/verify-email${tokenParam}`);
    } catch {
      setErrorMsg(t.common.errorGeneric);
    } finally {
      setSubmitting(false);
    }
  };

  const handleGoogle = async () => {
    setErrorMsg(null);
    const result = await signInWithGoogle();
    if (!result.ok) {
      setErrorMsg(result.error || t.common.errorGeneric);
      return;
    }
    router.push(`/${locale}/dashboard`);
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F4F7FB]">
      <PublicNavbar locale={locale} />
      <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center px-4 py-12 sm:px-6">
        <div className="rounded-2xl border border-slate-200 bg-white p-7 sm:p-8">
          <h1 className="text-2xl font-bold tracking-tight text-[#102746]">
            {t.auth.signUpTitle}
          </h1>
          <p className="mt-1.5 text-sm text-slate-600">{t.auth.signUpSubtitle}</p>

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
            onClick={handleGoogle}
            className="mt-6 flex w-full items-center justify-center gap-2.5 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-[#102746] hover:bg-slate-50 transition-colors"
          >
            <KeyRound className="h-4 w-4 text-[#2563EB]" />
            <span>{t.auth.continueWithGoogle}</span>
          </button>

          <div className="my-5 flex items-center gap-3">
            <div className="h-px flex-1 bg-slate-200" />
            <span className="text-xs text-slate-500">{t.auth.orEmail}</span>
            <div className="h-px flex-1 bg-slate-200" />
          </div>

          <form onSubmit={handleRegister} className="space-y-4">
            <div>
              <label htmlFor="signup-name" className="block text-sm font-medium text-[#102746]">
                {t.auth.fullName}
              </label>
              <input
                id="signup-name"
                type="text"
                required
                minLength={2}
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-[#102746] focus:border-[#2563EB] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/20"
              />
            </div>

            <div>
              <label htmlFor="signup-email" className="block text-sm font-medium text-[#102746]">
                {t.auth.email}
              </label>
              <input
                id="signup-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-[#102746] focus:border-[#2563EB] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/20"
              />
            </div>

            <div>
              <label htmlFor="signup-password" className="block text-sm font-medium text-[#102746]">
                {t.auth.password}
              </label>
              <input
                id="signup-password"
                type="password"
                required
                minLength={8}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-[#102746] focus:border-[#2563EB] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/20"
              />
              <p className="mt-1 text-xs text-slate-500">
                {locale === 'km'
                  ? 'យ៉ាងតិច ៨ តួអក្សរ រួមមានអក្សរ និងលេខ'
                  : 'Minimum 8 characters including letters and numbers'}
              </p>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#2563EB] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#1d4ed8] transition-colors disabled:opacity-60"
            >
              <UserPlus className="h-4 w-4" />
              <span>{submitting ? t.common.loading : t.auth.submitSignUp}</span>
            </button>
          </form>

          <p className="mt-6 text-center text-sm text-slate-600">
            {t.auth.haveAccount}{' '}
            <Link
              href={`/${locale}/auth/sign-in`}
              className="font-semibold text-[#2563EB] hover:underline"
            >
              {t.nav.signIn}
            </Link>
          </p>
        </div>
      </main>
      <PublicFooter locale={locale} />
    </div>
  );
}
