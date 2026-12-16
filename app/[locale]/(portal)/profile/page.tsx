'use client';

import React, { use, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Save } from 'lucide-react';
import { toast } from 'sonner';
import { getDictionary, normalizeLocale } from '@/src/i18n';
import { useAuth } from '@/components/providers/AuthProvider';

export default function ProfilePage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale: raw } = use(params);
  const locale = normalizeLocale(raw);
  const t = getDictionary(locale);
  const router = useRouter();
  const { user, apiFetch, refreshUser } = useAuth();

  const [fullName, setFullName] = useState(user?.fullName || '');
  const [organization, setOrganization] = useState(user?.organization || '');
  const [jobTitle, setJobTitle] = useState(user?.jobTitle || '');
  const [bio, setBio] = useState(user?.bio || '');
  const [preferredLocale, setPreferredLocale] = useState<'km' | 'en'>(
    user?.preferredLocale || locale,
  );
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (user) {
      setFullName(user.fullName);
      setOrganization(user.organization || '');
      setJobTitle(user.jobTitle || '');
      setBio(user.bio || '');
      setPreferredLocale(user.preferredLocale);
    }
  }, [user]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await apiFetch('/api/auth/me', {
        method: 'PATCH',
        body: JSON.stringify({
          fullName,
          organization: organization || null,
          jobTitle: jobTitle || null,
          bio: bio || null,
          preferredLocale,
        }),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) {
        toast.error(json.error || t.common.errorGeneric);
        return;
      }
      await refreshUser();
      toast.success(t.member.profileSaved);
      if (preferredLocale !== locale) {
        router.push(`/${preferredLocale}/profile`);
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-2xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-[#102746]">{t.member.profileTitle}</h1>
        <p className="mt-1 text-sm text-slate-600">{t.member.profileSubtitle}</p>
      </div>

      <form
        onSubmit={handleSave}
        className="rounded-2xl border border-slate-200 bg-white p-6 sm:p-8 space-y-5"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-4 text-xs text-slate-500">
          <span className="font-mono">{user?.email}</span>
          <span className="font-semibold text-[#102746]">
            {user ? t.statuses.role[user.primaryRole] : ''}
          </span>
        </div>

        <div>
          <label htmlFor="prof-name" className="block text-sm font-medium text-[#102746]">
            {t.auth.fullName}
          </label>
          <input
            id="prof-name"
            required
            minLength={2}
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm"
          />
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="prof-org" className="block text-sm font-medium text-[#102746]">
              {t.member.organization}
            </label>
            <input
              id="prof-org"
              value={organization}
              onChange={(e) => setOrganization(e.target.value)}
              className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm"
            />
          </div>
          <div>
            <label htmlFor="prof-title" className="block text-sm font-medium text-[#102746]">
              {t.member.jobTitle}
            </label>
            <input
              id="prof-title"
              value={jobTitle}
              onChange={(e) => setJobTitle(e.target.value)}
              className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm"
            />
          </div>
        </div>

        <div>
          <label htmlFor="prof-locale" className="block text-sm font-medium text-[#102746]">
            {t.member.interfaceLanguage}
          </label>
          <select
            id="prof-locale"
            value={preferredLocale}
            onChange={(e) => setPreferredLocale(e.target.value as 'km' | 'en')}
            className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm"
          >
            <option value="km">ភាសាខ្មែរ (Khmer — Default)</option>
            <option value="en">English</option>
          </select>
        </div>

        <div>
          <label htmlFor="prof-bio" className="block text-sm font-medium text-[#102746]">
            {t.member.bio}
          </label>
          <textarea
            id="prof-bio"
            rows={3}
            value={bio}
            onChange={(e) => setBio(e.target.value)}
            className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm"
          />
        </div>

        <button
          type="submit"
          disabled={saving}
          className="inline-flex items-center gap-2 rounded-lg bg-[#2563EB] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#1d4ed8] disabled:opacity-60"
        >
          <Save className="h-4 w-4" />
          <span>{saving ? t.common.loading : t.member.saveProfile}</span>
        </button>
      </form>
    </div>
  );
}
