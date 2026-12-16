'use client';

import React, { use, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ArrowRight,
  Bookmark,
  CheckCircle2,
  Download,
  FileText,
  Search,
} from 'lucide-react';
import { getDictionary, normalizeLocale, pickLocalized } from '@/src/i18n';
import { useAuth } from '@/components/providers/AuthProvider';
import { DocumentCard, type DocumentSummaryItem } from '@/components/library/DocumentCard';
import { CategoryIcon } from '@/components/ui/BrandShell';

interface DashboardResponse {
  stats: {
    totalPublished: number;
    totalVerified: number;
    myFavoritesCount: number;
    myDownloadsCount: number;
  };
  categories: Array<{
    id: string;
    slug: string;
    nameKm: string;
    nameEn: string;
    descriptionKm: string | null;
    descriptionEn: string | null;
    icon: string;
    documentCount: number;
  }>;
  featured: DocumentSummaryItem[];
  recent: DocumentSummaryItem[];
  popular: DocumentSummaryItem[];
  favorites: Array<{
    id: string;
    titleKm: string;
    titleEn: string;
    documentNumber: string | null;
    currentFileFormat: string;
    savedAt: string;
  }>;
  recentActivity: Array<{
    id: string;
    actionType: string;
    downloadedAt: string;
    documentId: string;
    titleKm: string;
    titleEn: string;
    currentFileFormat: string;
  }>;
}

export default function MemberDashboardPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale: raw } = use(params);
  const locale = normalizeLocale(raw);
  const t = getDictionary(locale);
  const router = useRouter();
  const { user, apiFetch } = useAuth();

  const [data, setData] = useState<DashboardResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');

  useEffect(() => {
    let active = true;
    const load = async () => {
      try {
        setLoading(true);
        const res = await apiFetch('/api/member/dashboard');
        if (!res.ok) {
          throw new Error('Failed to fetch dashboard');
        }
        const json = (await res.json()) as DashboardResponse;
        if (active) setData(json);
      } catch {
        if (active) setError(t.common.errorGeneric);
      } finally {
        if (active) setLoading(false);
      }
    };
    void load();
    return () => {
      active = false;
    };
  }, [apiFetch, t.common.errorGeneric]);

  const handleGlobalSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const q = searchQuery.trim();
    router.push(q ? `/${locale}/library?q=${encodeURIComponent(q)}` : `/${locale}/library`);
  };

  return (
    <div className="space-y-8">
      {/* Welcome Banner + Global Search */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6 sm:p-8">
        <h1 className="text-2xl font-bold tracking-tight text-[#102746] sm:text-3xl">
          {t.dashboard.welcome}, {user?.fullName}
        </h1>
        <p className="mt-1.5 text-sm text-slate-600">{t.dashboard.subtitle}</p>

        <form onSubmit={handleGlobalSearch} className="mt-5 flex flex-col gap-2.5 sm:flex-row">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              aria-label={t.dashboard.searchPlaceholder}
              placeholder={t.dashboard.searchPlaceholder}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-[#F4F7FB]/50 py-2.5 pl-10 pr-4 text-sm text-[#102746] focus:border-[#2563EB] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#2563EB]/20"
            />
          </div>
          <button
            type="submit"
            className="rounded-lg bg-[#2563EB] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#1d4ed8] transition-colors whitespace-nowrap shrink-0"
          >
            {t.dashboard.searchButton}
          </button>
        </form>
      </section>

      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-[#DC2626]">
          {error}
        </div>
      )}

      {/* Real Database Statistics */}
      <section className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {[
          {
            label: t.dashboard.statsTotalPublished,
            value: data?.stats.totalPublished ?? 0,
            icon: FileText,
            tone: 'text-[#102746]',
          },
          {
            label: t.dashboard.statsVerified,
            value: data?.stats.totalVerified ?? 0,
            icon: CheckCircle2,
            tone: 'text-[#16A36A]',
          },
          {
            label: t.dashboard.statsFavorites,
            value: data?.stats.myFavoritesCount ?? 0,
            icon: Bookmark,
            tone: 'text-[#2563EB]',
          },
          {
            label: t.dashboard.statsDownloads,
            value: data?.stats.myDownloadsCount ?? 0,
            icon: Download,
            tone: 'text-[#102746]',
          },
        ].map((stat) => {
          const Icon = stat.icon;
          return (
            <div
              key={stat.label}
              className="rounded-xl border border-slate-200 bg-white p-5 flex items-start justify-between gap-3"
            >
              <div>
                <p className="text-xs font-medium text-slate-500">{stat.label}</p>
                <p className="mt-2 font-mono text-2xl font-bold tabular-nums text-[#102746]">
                  {loading ? '—' : stat.value.toLocaleString()}
                </p>
              </div>
              <Icon className={`h-5 w-5 shrink-0 ${stat.tone}`} />
            </div>
          );
        })}
      </section>

      {/* Four Main Category Cards */}
      <section>
        <div className="flex items-center justify-between gap-4">
          <h2 className="text-lg font-bold text-[#102746]">{t.dashboard.categoriesTitle}</h2>
          <Link
            href={`/${locale}/categories`}
            className="text-sm font-medium text-[#2563EB] hover:underline whitespace-nowrap"
          >
            {t.dashboard.viewAll}
          </Link>
        </div>
        <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {(data?.categories ?? []).map((cat) => (
            <Link
              key={cat.id}
              href={`/${locale}/library?categoryId=${cat.id}`}
              className="group rounded-xl border border-slate-200 bg-white p-5 transition-colors hover:border-[#2563EB]/50"
            >
              <div className="flex items-center justify-between">
                <span className="inline-flex h-10 w-10 items-center justify-center rounded-lg bg-[#F4F7FB] text-[#102746] group-hover:bg-blue-50 group-hover:text-[#2563EB] transition-colors">
                  <CategoryIcon name={cat.icon} className="h-5 w-5" />
                </span>
                <span className="font-mono text-xs font-semibold tabular-nums text-slate-500">
                  {cat.documentCount}
                </span>
              </div>
              <h3 className="mt-3.5 text-sm font-semibold text-[#102746] group-hover:text-[#2563EB] transition-colors">
                {pickLocalized(locale, cat.nameKm, cat.nameEn)}
              </h3>
              <p className="mt-1 text-xs text-slate-500 line-clamp-2">
                {pickLocalized(locale, cat.descriptionKm, cat.descriptionEn)}
              </p>
            </Link>
          ))}
        </div>
      </section>

      {/* Featured & Recently Added */}
      <section className="space-y-8">
        <div>
          <div className="flex items-center justify-between gap-4">
            <h2 className="text-lg font-bold text-[#102746]">{t.dashboard.featuredTitle}</h2>
            <Link
              href={`/${locale}/library?sort=popular`}
              className="text-sm font-medium text-[#2563EB] hover:underline whitespace-nowrap"
            >
              {t.dashboard.viewAll}
            </Link>
          </div>
          <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
            {loading
              ? Array.from({ length: 4 }).map((_, idx) => (
                  <div
                    key={idx}
                    className="h-44 rounded-xl border border-slate-200 bg-white animate-pulse"
                  />
                ))
              : (data?.featured ?? []).map((doc) => (
                  <DocumentCard key={doc.id} doc={doc} locale={locale} />
                ))}
          </div>
        </div>

        <div>
          <div className="flex items-center justify-between gap-4">
            <h2 className="text-lg font-bold text-[#102746]">{t.dashboard.recentTitle}</h2>
            <Link
              href={`/${locale}/library?sort=newest`}
              className="text-sm font-medium text-[#2563EB] hover:underline whitespace-nowrap"
            >
              {t.dashboard.viewAll}
            </Link>
          </div>
          <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
            {(data?.recent ?? []).map((doc) => (
              <DocumentCard key={doc.id} doc={doc} locale={locale} />
            ))}
          </div>
        </div>
      </section>

      {/* Bottom 3-Column Utility Shelf: Popular, Favorites, Recent Activity */}
      <section className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        {/* Most Downloaded */}
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <h2 className="text-base font-bold text-[#102746]">{t.dashboard.popularTitle}</h2>
          <div className="mt-4 divide-y divide-slate-100">
            {(data?.popular ?? []).map((doc) => (
              <Link
                key={doc.id}
                href={`/${locale}/documents/${doc.id}`}
                className="flex items-start justify-between gap-3 py-3 first:pt-0 last:pb-0 group"
              >
                <div className="min-w-0">
                  <p className="text-sm font-medium text-[#102746] group-hover:text-[#2563EB] truncate">
                    {pickLocalized(locale, doc.titleKm, doc.titleEn)}
                  </p>
                  <p className="text-xs text-slate-500">
                    {pickLocalized(locale, doc.categoryNameKm, doc.categoryNameEn)}
                  </p>
                </div>
                <span className="font-mono text-xs tabular-nums text-slate-500 shrink-0">
                  {doc.downloadCount ?? 0}
                </span>
              </Link>
            ))}
          </div>
        </div>

        {/* My Favorites */}
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-[#102746]">{t.dashboard.myFavoritesTitle}</h2>
            <Link
              href={`/${locale}/favorites`}
              className="text-xs font-medium text-[#2563EB] hover:underline"
            >
              {t.dashboard.viewAll}
            </Link>
          </div>
          {data && data.favorites.length > 0 ? (
            <div className="mt-4 divide-y divide-slate-100">
              {data.favorites.map((fav) => (
                <Link
                  key={fav.id}
                  href={`/${locale}/documents/${fav.id}`}
                  className="flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0 group"
                >
                  <span className="truncate text-sm font-medium text-[#102746] group-hover:text-[#2563EB]">
                    {pickLocalized(locale, fav.titleKm, fav.titleEn)}
                  </span>
                  <ArrowRight className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                </Link>
              ))}
            </div>
          ) : (
            <p className="mt-4 text-sm text-slate-500">{t.dashboard.emptyFavorites}</p>
          )}
        </div>

        {/* Recent Download Activity */}
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-[#102746]">
              {t.dashboard.recentActivityTitle}
            </h2>
            <Link
              href={`/${locale}/history`}
              className="text-xs font-medium text-[#2563EB] hover:underline"
            >
              {t.dashboard.viewAll}
            </Link>
          </div>
          {data && data.recentActivity.length > 0 ? (
            <div className="mt-4 divide-y divide-slate-100">
              {data.recentActivity.map((act) => (
                <Link
                  key={act.id}
                  href={`/${locale}/documents/${act.documentId}`}
                  className="block py-3 first:pt-0 last:pb-0 group"
                >
                  <p className="truncate text-sm font-medium text-[#102746] group-hover:text-[#2563EB]">
                    {pickLocalized(locale, act.titleKm, act.titleEn)}
                  </p>
                  <p className="mt-0.5 text-xs text-slate-500 tabular-nums">
                    {act.actionType.toUpperCase()} · {new Date(act.downloadedAt).toLocaleDateString()}
                  </p>
                </Link>
              ))}
            </div>
          ) : (
            <p className="mt-4 text-sm text-slate-500">{t.dashboard.emptyActivity}</p>
          )}
        </div>
      </section>
    </div>
  );
}
