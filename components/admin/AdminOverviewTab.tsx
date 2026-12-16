'use client';

import React, { useEffect, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Download } from 'lucide-react';
import { formatBytes, getDictionary, pickLocalized, type Locale } from '@/src/i18n';
import { useAuth } from '@/components/providers/AuthProvider';

interface AnalyticsPayload {
  metrics: {
    totalUsers: number;
    activeUsers: number;
    publishedDocuments: number;
    verifiedDocuments: number;
    pendingSubmissions: number;
    totalDownloads: number;
    loggedDownloadEvents: number;
    storageBytes: number;
  };
  byCategory: Array<{ categoryId: string; nameKm: string; nameEn: string; total: number }>;
  byLanguage: Array<{ language: string; total: number }>;
  topDownloaded: Array<{
    id: string;
    titleKm: string;
    titleEn: string;
    documentNumber: string | null;
    downloadCount: number;
    verificationStatus: string;
  }>;
}

const CHART_COLORS = ['#102746', '#2563EB', '#16A36A', '#E5A000'];

export function AdminOverviewTab({ locale }: { locale: Locale }) {
  const t = getDictionary(locale);
  const { apiFetch } = useAuth();
  const [data, setData] = useState<AnalyticsPayload | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    const load = async () => {
      const res = await apiFetch('/api/admin/analytics');
      if (res.ok && active) {
        setData((await res.json()) as AnalyticsPayload);
      }
      if (active) setLoading(false);
    };
    void load();
    return () => {
      active = false;
    };
  }, [apiFetch]);

  const exportCsvReport = () => {
    if (!data) return;
    const rows = [
      ['Metric', 'Value'],
      ['Total Registered Users', String(data.metrics.totalUsers)],
      ['Active Users', String(data.metrics.activeUsers)],
      ['Published Documents', String(data.metrics.publishedDocuments)],
      ['Verified Documents', String(data.metrics.verifiedDocuments)],
      ['Pending Submissions', String(data.metrics.pendingSubmissions)],
      ['Total Downloads', String(data.metrics.totalDownloads)],
      ['Vault Storage Bytes', String(data.metrics.storageBytes)],
      [''],
      ['Top Downloaded Title', 'Document Number', 'Downloads'],
      ...data.topDownloaded.map((d) => [
        `"${d.titleEn.replace(/"/g, '""')}"`,
        d.documentNumber || '',
        String(d.downloadCount),
      ]),
    ];
    const csv = rows.map((r) => r.join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `edushare-report-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  if (loading || !data) {
    return <div className="h-72 rounded-xl border border-slate-200 bg-white animate-pulse" />;
  }

  const categoryChartData = data.byCategory.map((c) => ({
    name: pickLocalized(locale, c.nameKm, c.nameEn).slice(0, 22),
    total: c.total,
  }));

  const languageChartData = data.byLanguage.map((l) => ({
    name:
      t.statuses.language[l.language as keyof typeof t.statuses.language] ?? l.language.toUpperCase(),
    total: l.total,
  }));

  return (
    <div className="space-y-6">
      <div className="flex justify-end">
        <button
          type="button"
          onClick={exportCsvReport}
          className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-[#102746] hover:bg-slate-50"
        >
          <Download className="h-4 w-4" />
          <span>{t.admin.actions.exportCsv}</span>
        </button>
      </div>

      {/* Real DB KPI Strip */}
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-7">
        {[
          { label: t.admin.metrics.totalUsers, val: data.metrics.totalUsers.toLocaleString() },
          { label: t.admin.metrics.activeUsers, val: data.metrics.activeUsers.toLocaleString() },
          {
            label: t.admin.metrics.publishedDocs,
            val: data.metrics.publishedDocuments.toLocaleString(),
          },
          {
            label: t.admin.metrics.verifiedDocs,
            val: data.metrics.verifiedDocuments.toLocaleString(),
          },
          {
            label: t.admin.metrics.pendingReview,
            val: data.metrics.pendingSubmissions.toLocaleString(),
          },
          {
            label: t.admin.metrics.totalDownloads,
            val: data.metrics.totalDownloads.toLocaleString(),
          },
          { label: t.admin.metrics.storageUsed, val: formatBytes(data.metrics.storageBytes) },
        ].map((kpi) => (
          <div key={kpi.label} className="rounded-xl border border-slate-200 bg-white p-4">
            <p className="text-[11px] font-medium text-slate-500 line-clamp-2">{kpi.label}</p>
            <p className="mt-2 font-mono text-xl font-bold tabular-nums text-[#102746]">
              {kpi.val}
            </p>
          </div>
        ))}
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <h3 className="text-sm font-bold text-[#102746]">{t.admin.charts.byCategory}</h3>
          <div className="mt-4 h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={categoryChartData} margin={{ top: 8, right: 16, left: 0, bottom: 16 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#475569' }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#475569' }} />
                <Tooltip />
                <Bar dataKey="total" radius={[6, 6, 0, 0]}>
                  {categoryChartData.map((_, idx) => (
                    <Cell key={idx} fill={CHART_COLORS[idx % CHART_COLORS.length]} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <h3 className="text-sm font-bold text-[#102746]">{t.admin.charts.byLanguage}</h3>
          <div className="mt-4 h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={languageChartData} margin={{ top: 8, right: 16, left: 0, bottom: 16 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#475569' }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#475569' }} />
                <Tooltip />
                <Bar dataKey="total" fill="#2563EB" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Top Downloaded Table */}
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        <div className="border-b border-slate-100 px-5 py-4">
          <h3 className="text-sm font-bold text-[#102746]">{t.admin.charts.topDownloaded}</h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-[#F4F7FB] text-xs font-semibold text-slate-600">
              <tr>
                <th className="px-5 py-3">Document</th>
                <th className="px-5 py-3">Ref No.</th>
                <th className="px-5 py-3">Verification</th>
                <th className="px-5 py-3 text-right">Downloads</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {data.topDownloaded.map((item) => (
                <tr key={item.id}>
                  <td className="px-5 py-3 font-medium text-[#102746]">
                    {pickLocalized(locale, item.titleKm, item.titleEn)}
                  </td>
                  <td className="px-5 py-3 font-mono text-xs text-slate-500">
                    {item.documentNumber || '—'}
                  </td>
                  <td className="px-5 py-3 text-xs font-medium text-[#16A36A]">
                    {
                      t.statuses.verification[
                        item.verificationStatus as keyof typeof t.statuses.verification
                      ]
                    }
                  </td>
                  <td className="px-5 py-3 text-right font-mono text-xs font-semibold tabular-nums text-[#102746]">
                    {item.downloadCount.toLocaleString()}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
