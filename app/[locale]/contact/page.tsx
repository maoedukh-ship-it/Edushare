'use client';

import React, { use, useState } from 'react';
import { CheckCircle2, Mail, MapPin, Send } from 'lucide-react';
import { toast } from 'sonner';
import { getDictionary, normalizeLocale } from '@/src/i18n';
import { PublicFooter, PublicNavbar } from '@/components/ui/BrandShell';

export default function ContactPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale: raw } = use(params);
  const locale = normalizeLocale(raw);
  const t = getDictionary(locale);

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [sent, setSent] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await fetch('/api/public/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, email, subject, message, locale }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        toast.error(data.error || t.common.errorGeneric);
        return;
      }
      setSent(true);
      setName('');
      setEmail('');
      setSubject('');
      setMessage('');
      toast.success(t.publicPages.contactSent);
    } catch {
      toast.error(t.common.errorGeneric);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F4F7FB]">
      <PublicNavbar locale={locale} />
      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-14 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
          <div className="lg:col-span-5 space-y-5">
            <h1 className="text-3xl font-bold tracking-tight text-[#102746]">
              {t.publicPages.contactTitle}
            </h1>
            <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
              {t.publicPages.contactLead}
            </p>
            <div className="space-y-3 border-t border-slate-200 pt-5 text-sm text-slate-700">
              <div className="flex items-center gap-3">
                <MapPin className="h-4 w-4 text-[#2563EB] shrink-0" />
                <span>Phnom Penh, Kingdom of Cambodia</span>
              </div>
              <div className="flex items-center gap-3">
                <Mail className="h-4 w-4 text-[#2563EB] shrink-0" />
                <span>support@edushare.edu.kh</span>
              </div>
            </div>
          </div>

          <div className="lg:col-span-7 rounded-2xl border border-slate-200 bg-white p-6 sm:p-8">
            {sent ? (
              <div className="flex flex-col items-start gap-3 py-6">
                <CheckCircle2 className="h-8 w-8 text-[#16A36A]" />
                <h2 className="text-lg font-semibold text-[#102746]">{t.publicPages.contactSent}</h2>
                <button
                  type="button"
                  onClick={() => setSent(false)}
                  className="mt-2 rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-[#102746] hover:bg-slate-50"
                >
                  {locale === 'km' ? 'ផ្ញើសារផ្សេងទៀត' : 'Send Another Message'}
                </button>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-4">
                <div>
                  <label htmlFor="contact-name" className="block text-sm font-medium text-[#102746]">
                    {t.auth.fullName}
                  </label>
                  <input
                    id="contact-name"
                    type="text"
                    required
                    minLength={2}
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-[#102746] focus:border-[#2563EB] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/20"
                  />
                </div>
                <div>
                  <label htmlFor="contact-email" className="block text-sm font-medium text-[#102746]">
                    {t.auth.email}
                  </label>
                  <input
                    id="contact-email"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-[#102746] focus:border-[#2563EB] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/20"
                  />
                </div>
                <div>
                  <label htmlFor="contact-subject" className="block text-sm font-medium text-[#102746]">
                    {locale === 'km' ? 'ប្រធានបទ' : 'Subject'}
                  </label>
                  <input
                    id="contact-subject"
                    type="text"
                    required
                    minLength={3}
                    value={subject}
                    onChange={(e) => setSubject(e.target.value)}
                    className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-[#102746] focus:border-[#2563EB] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/20"
                  />
                </div>
                <div>
                  <label htmlFor="contact-message" className="block text-sm font-medium text-[#102746]">
                    {locale === 'km' ? 'ខ្លឹមសារសារ' : 'Message'}
                  </label>
                  <textarea
                    id="contact-message"
                    rows={5}
                    required
                    minLength={10}
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-[#102746] focus:border-[#2563EB] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/20"
                  />
                </div>
                <button
                  type="submit"
                  disabled={submitting}
                  className="inline-flex items-center gap-2 rounded-lg bg-[#2563EB] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#1d4ed8] disabled:opacity-60"
                >
                  <Send className="h-4 w-4" />
                  <span>{submitting ? t.common.loading : t.publicPages.contactSend}</span>
                </button>
              </form>
            )}
          </div>
        </div>
      </main>
      <PublicFooter locale={locale} />
    </div>
  );
}
