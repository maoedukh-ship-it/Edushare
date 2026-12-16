'use client';

import React, { use, useState } from 'react';
import Link from 'next/link';
import { ShieldAlert } from 'lucide-react';
import { getDictionary, normalizeLocale } from '@/src/i18n';
import {
  canAccessAdminPortal,
  canManageAuditAndSettings,
  canManageDocuments,
} from '@/src/lib/rbac';
import { useAuth } from '@/components/providers/AuthProvider';
import { AdminOverviewTab } from '@/components/admin/AdminOverviewTab';
import { AdminDocumentsTab } from '@/components/admin/AdminDocumentsTab';
import { AdminModerationTab } from '@/components/admin/AdminModerationTab';
import { AdminTaxonomyTab } from '@/components/admin/AdminTaxonomyTab';
import { AdminUsersTab } from '@/components/admin/AdminUsersTab';
import { AdminAuditTab, AdminSettingsTab } from '@/components/admin/AdminAuditSettingsTab';

type AdminTabId =
  | 'overview'
  | 'documents'
  | 'upload'
  | 'review'
  | 'categories'
  | 'users'
  | 'audit'
  | 'settings';

export default function AdminPortalPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale: raw } = use(params);
  const locale = normalizeLocale(raw);
  const t = getDictionary(locale);
  const { user } = useAuth();

  const roles = user?.roles ?? [];
  const allowed = canAccessAdminPortal(roles);
  const isAdmin = canManageDocuments(roles);
  const isSuperAdmin = canManageAuditAndSettings(roles);

  const [activeTab, setActiveTab] = useState<AdminTabId>(isAdmin ? 'overview' : 'review');

  if (!allowed) {
    return (
      <div className="rounded-2xl border border-red-200 bg-white p-10 text-center">
        <ShieldAlert className="mx-auto h-8 w-8 text-[#DC2626]" />
        <h1 className="mt-3 text-xl font-bold text-[#102746]">403 — Access Denied</h1>
        <p className="mt-1.5 text-sm text-slate-600">
          {locale === 'km'
            ? 'គណនីរបស់អ្នកមិនមានសិទ្ធិចូលប្រើប្រាស់ផ្ទាំងអ្នកគ្រប់គ្រងទេ។'
            : 'Your account does not have permission to access the Administration Portal.'}
        </p>
        <Link
          href={`/${locale}/dashboard`}
          className="mt-5 inline-flex rounded-lg bg-[#102746] px-4 py-2 text-xs font-semibold text-white"
        >
          {t.nav.dashboard}
        </Link>
      </div>
    );
  }

  const tabs: Array<{ id: AdminTabId; label: string; visible: boolean }> = [
    { id: 'overview', label: t.admin.tabs.overview, visible: true },
    { id: 'documents', label: t.admin.tabs.documents, visible: isAdmin },
    { id: 'upload', label: t.admin.tabs.upload, visible: isAdmin },
    { id: 'review', label: t.admin.tabs.review, visible: true },
    { id: 'categories', label: t.admin.tabs.categories, visible: isAdmin },
    { id: 'users', label: t.admin.tabs.users, visible: isAdmin },
    { id: 'audit', label: t.admin.tabs.audit, visible: isSuperAdmin },
    { id: 'settings', label: t.admin.tabs.settings, visible: isSuperAdmin },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-[#102746]">{t.admin.title}</h1>
        <p className="mt-1 text-sm text-slate-600">{t.admin.subtitle}</p>
      </div>

      {/* Segmented Admin Module Bar */}
      <div
        role="tablist"
        aria-label="Admin portal modules"
        className="flex flex-wrap items-center gap-1.5 rounded-xl border border-slate-200 bg-white p-1.5"
      >
        {tabs
          .filter((tb) => tb.visible)
          .map((tb) => (
            <button
              key={tb.id}
              type="button"
              role="tab"
              aria-selected={activeTab === tb.id}
              onClick={() => setActiveTab(tb.id)}
              className={`rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                activeTab === tb.id
                  ? 'bg-[#102746] text-white'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-[#102746]'
              }`}
            >
              {tb.label}
            </button>
          ))}
      </div>

      {/* Active Module Panel */}
      <div>
        {activeTab === 'overview' && <AdminOverviewTab locale={locale} />}
        {activeTab === 'documents' && isAdmin && (
          <AdminDocumentsTab locale={locale} mode="list" />
        )}
        {activeTab === 'upload' && isAdmin && (
          <AdminDocumentsTab locale={locale} mode="upload" />
        )}
        {activeTab === 'review' && <AdminModerationTab locale={locale} />}
        {activeTab === 'categories' && isAdmin && <AdminTaxonomyTab locale={locale} />}
        {activeTab === 'users' && isAdmin && <AdminUsersTab locale={locale} />}
        {activeTab === 'audit' && isSuperAdmin && <AdminAuditTab />}
        {activeTab === 'settings' && isSuperAdmin && <AdminSettingsTab locale={locale} />}
      </div>
    </div>
  );
}
