'use client';

import React, { use, useEffect, useState } from 'react';
import Link from 'next/link';
import { getDictionary, normalizeLocale, pickLocalized } from '@/src/i18n';
import { useAuth } from '@/components/providers/AuthProvider';

interface HistoryEvent {
  id: string;
  actionType: string;
  downloadedAt: string;
  documentId: string;
  titleKm: string;
  titleEn: string;
  documentNumber: string | null;
  currentFileFormat: string;
  categoryNameKm: string;
  categoryNameEn: string;
}

export default function DownloadHistoryPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale: raw } = use(params);
  const locale = normalizeLocale(raw);
  const t = getDictionary(locale);
  const { apiFetch } = useAuth();

  const [items, setItems] = useState<HistoryEvent[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    const load = async () => {
      const res = await apiFetch('/api/member/history');
      if (res.ok && active) {
        const json = (await res.json()) as { items: HistoryEvent[] };
        setItems(json.items);
      }
      if (active) setLoading(false);
    };
    void load();
    return () => {
      active = false;
    };
  }, [apiFetch]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-[#102746]">{t.member.historyTitle}</h1>
        <p className="mt-1 text-sm text-slate-600">{t.member.historySubtitle}</p>
      </div>

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        {loading ? (
          <div className="h-56 animate-pulse bg-slate-50" />
        ) : items.length === 0 ? (
          <div className="p-10 text-center">
            <p className="text-sm text-slate-600">{t.dashboard.emptyActivity}</p>
            <Link
              href={`/${locale}/library`}
              className="mt-4 inline-flex rounded-lg bg-[#2563EB] px-4 py-2 text-xs font-semibold text-white"
            >
              {t.nav.library}
            </Link>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-[#F4F7FB] text-xs font-semibold text-slate-600">
                <tr>
                  <th className="px-4 py-3">{t.library.title}</th>
                  <th className="px-4 py-3">{t.document.category}</th>
                  <th className="px-4 py-3">{t.document.fileFormat}</th>
                  <th className="px-4 py-3">Action</th>
                  <th className="px-4 py-3 text-right">Date</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {items.map((row) => (
                  <tr key={row.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3 font-medium text-[#102746]">
                      <Link
                        href={`/${locale}/documents/${row.documentId}`}
                        className="hover:text-[#2563EB]"
                      >
                        {pickLocalized(locale, row.titleKm, row.titleEn)}
                      </Link>
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600">
                      {pickLocalized(locale, row.categoryNameKm, row.categoryNameEn)}
                    </td>
                    <td className="px-4 py-3 font-mono text-xs uppercase text-slate-600">
                      {row.currentFileFormat}
                    </td>
                    <td className="px-4 py-3 text-xs font-medium text-[#2563EB] uppercase">
                      {row.actionType}
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-xs tabular-nums text-slate-500">
                      {new Date(row.downloadedAt).toLocaleString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
