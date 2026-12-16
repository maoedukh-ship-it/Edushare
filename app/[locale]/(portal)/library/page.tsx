'use client';

import React, { Suspense, use, useCallback, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { ChevronLeft, ChevronRight, RotateCcw, Search } from 'lucide-react';
import { getDictionary, normalizeLocale, pickLocalized, type Locale } from '@/src/i18n';
import { useAuth } from '@/components/providers/AuthProvider';
import { DocumentCard, type DocumentSummaryItem } from '@/components/library/DocumentCard';

interface TaxonomyCategory {
  id: string;
  parentId: string | null;
  slug: string;
  nameKm: string;
  nameEn: string;
  documentCount: number;
}

function LibraryInner({ locale }: { locale: Locale }) {
  const t = getDictionary(locale);
  const searchParams = useSearchParams();
  const { apiFetch } = useAuth();

  const [q, setQ] = useState(searchParams.get('q') || '');
  const [appliedQ, setAppliedQ] = useState(searchParams.get('q') || '');
  const [categoryId, setCategoryId] = useState(searchParams.get('categoryId') || '');
  const [subcategoryId, setSubcategoryId] = useState(searchParams.get('subcategoryId') || '');
  const [docLang, setDocLang] = useState(searchParams.get('language') || '');
  const [format, setFormat] = useState(searchParams.get('format') || '');
  const [year, setYear] = useState(searchParams.get('year') || '');
  const [tagSlug, setTagSlug] = useState(searchParams.get('tag') || '');
  const [sort, setSort] = useState<'newest' | 'popular'>(
    searchParams.get('sort') === 'popular' ? 'popular' : 'newest',
  );
  const [page, setPage] = useState(1);

  const [categories, setCategories] = useState<TaxonomyCategory[]>([]);
  const [items, setItems] = useState<DocumentSummaryItem[]>([]);
  const [pagination, setPagination] = useState({ page: 1, pageSize: 12, total: 0, totalPages: 1 });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    const loadTaxonomy = async () => {
      const res = await apiFetch('/api/taxonomy');
      if (res.ok && active) {
        const json = (await res.json()) as { categories: TaxonomyCategory[] };
        setCategories(json.categories);
      }
    };
    void loadTaxonomy();
    return () => {
      active = false;
    };
  }, [apiFetch]);

  const mainCategories = useMemo(
    () => categories.filter((c) => c.parentId === null),
    [categories],
  );
  const subcategories = useMemo(
    () => categories.filter((c) => c.parentId === categoryId),
    [categories, categoryId],
  );

  const loadDocuments = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams();
      if (appliedQ) qs.set('q', appliedQ);
      if (categoryId) qs.set('categoryId', categoryId);
      if (subcategoryId) qs.set('subcategoryId', subcategoryId);
      if (docLang) qs.set('language', docLang);
      if (format) qs.set('format', format);
      if (year) qs.set('year', year);
      if (tagSlug) qs.set('tag', tagSlug);
      qs.set('sort', sort);
      qs.set('page', String(page));
      qs.set('pageSize', '12');

      const res = await apiFetch(`/api/documents?${qs.toString()}`);
      if (res.ok) {
        const json = (await res.json()) as {
          items: DocumentSummaryItem[];
          pagination: { page: number; pageSize: number; total: number; totalPages: number };
        };
        setItems(json.items);
        setPagination(json.pagination);
      }
    } finally {
      setLoading(false);
    }
  }, [apiFetch, appliedQ, categoryId, subcategoryId, docLang, format, year, tagSlug, sort, page]);

  useEffect(() => {
    void loadDocuments();
  }, [loadDocuments]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setPage(1);
    setAppliedQ(q.trim());
  };

  const resetFilters = () => {
    setQ('');
    setAppliedQ('');
    setCategoryId('');
    setSubcategoryId('');
    setDocLang('');
    setFormat('');
    setYear('');
    setTagSlug('');
    setSort('newest');
    setPage(1);
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-[#102746]">{t.library.title}</h1>
        <p className="mt-1 text-sm text-slate-600">{t.library.subtitle}</p>
      </div>

      {/* Search & Multi-Facet Filter Bar */}
      <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
        <form onSubmit={handleSearchSubmit} className="flex flex-col gap-2.5 sm:flex-row">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              aria-label={t.library.searchPlaceholder}
              placeholder={t.library.searchPlaceholder}
              value={q}
              onChange={(e) => setQ(e.target.value)}
              className="w-full rounded-lg border border-slate-300 py-2.5 pl-10 pr-4 text-sm text-[#102746] focus:border-[#2563EB] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/20"
            />
          </div>
          <button
            type="submit"
            className="rounded-lg bg-[#2563EB] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#1d4ed8] whitespace-nowrap shrink-0"
          >
            {t.dashboard.searchButton}
          </button>
        </form>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-6">
          <select
            aria-label={t.library.allCategories}
            value={categoryId}
            onChange={(e) => {
              setCategoryId(e.target.value);
              setSubcategoryId('');
              setPage(1);
            }}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-[#102746] focus:border-[#2563EB] focus:outline-none"
          >
            <option value="">{t.library.allCategories}</option>
            {mainCategories.map((c) => (
              <option key={c.id} value={c.id}>
                {pickLocalized(locale, c.nameKm, c.nameEn)}
              </option>
            ))}
          </select>

          <select
            aria-label={t.library.allSubcategories}
            value={subcategoryId}
            disabled={!categoryId}
            onChange={(e) => {
              setSubcategoryId(e.target.value);
              setPage(1);
            }}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-[#102746] disabled:bg-slate-50 disabled:text-slate-400 focus:border-[#2563EB] focus:outline-none"
          >
            <option value="">{t.library.allSubcategories}</option>
            {subcategories.map((sc) => (
              <option key={sc.id} value={sc.id}>
                {pickLocalized(locale, sc.nameKm, sc.nameEn)}
              </option>
            ))}
          </select>

          <select
            aria-label={t.library.allLanguages}
            value={docLang}
            onChange={(e) => {
              setDocLang(e.target.value);
              setPage(1);
            }}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-[#102746] focus:border-[#2563EB] focus:outline-none"
          >
            <option value="">{t.library.allLanguages}</option>
            <option value="km">{t.statuses.language.km}</option>
            <option value="en">{t.statuses.language.en}</option>
            <option value="bilingual">{t.statuses.language.bilingual}</option>
          </select>

          <select
            aria-label={t.library.allFormats}
            value={format}
            onChange={(e) => {
              setFormat(e.target.value);
              setPage(1);
            }}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-[#102746] focus:border-[#2563EB] focus:outline-none"
          >
            <option value="">{t.library.allFormats}</option>
            <option value="pdf">PDF</option>
            <option value="docx">DOCX</option>
            <option value="xlsx">XLSX</option>
            <option value="pptx">PPTX</option>
          </select>

          <select
            aria-label={t.library.allYears}
            value={year}
            onChange={(e) => {
              setYear(e.target.value);
              setPage(1);
            }}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-[#102746] focus:border-[#2563EB] focus:outline-none"
          >
            <option value="">{t.library.allYears}</option>
            {['2026', '2025', '2024', '2023', '2021', '2018', '1997'].map((y) => (
              <option key={y} value={y}>
                {y}
              </option>
            ))}
          </select>

          <select
            aria-label="Sort order"
            value={sort}
            onChange={(e) => {
              setSort(e.target.value === 'popular' ? 'popular' : 'newest');
              setPage(1);
            }}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-[#102746] focus:border-[#2563EB] focus:outline-none"
          >
            <option value="newest">{t.library.sortNewest}</option>
            <option value="popular">{t.library.sortPopular}</option>
          </select>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3 text-xs text-slate-500">
          <span className="font-mono tabular-nums">
            {pagination.total} {t.library.showingResults}
            {tagSlug ? ` · #${tagSlug}` : ''}
          </span>
          <button
            type="button"
            onClick={resetFilters}
            className="inline-flex items-center gap-1.5 font-medium text-slate-600 hover:text-[#102746]"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>{t.library.resetFilters}</span>
          </button>
        </div>
      </div>

      {/* Results Grid */}
      {loading ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }).map((_, idx) => (
            <div
              key={idx}
              className="h-48 rounded-xl border border-slate-200 bg-white animate-pulse"
            />
          ))}
        </div>
      ) : items.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white p-10 text-center">
          <h2 className="text-base font-semibold text-[#102746]">{t.library.noResultsTitle}</h2>
          <p className="mt-1 text-sm text-slate-500">{t.library.noResultsDesc}</p>
          <button
            type="button"
            onClick={resetFilters}
            className="mt-4 rounded-lg bg-[#102746] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1a3a66]"
          >
            {t.library.resetFilters}
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {items.map((doc) => (
            <DocumentCard key={doc.id} doc={doc} locale={locale} />
          ))}
        </div>
      )}

      {/* Pagination */}
      {pagination.totalPages > 1 && (
        <div className="flex items-center justify-between border-t border-slate-200 pt-4">
          <button
            type="button"
            disabled={page <= 1}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-[#102746] disabled:opacity-40"
          >
            <ChevronLeft className="h-4 w-4" />
            <span>{t.library.previousPage}</span>
          </button>
          <span className="font-mono text-xs tabular-nums text-slate-600">
            {t.library.pageLabel} {pagination.page} / {pagination.totalPages}
          </span>
          <button
            type="button"
            disabled={page >= pagination.totalPages}
            onClick={() => setPage((p) => Math.min(pagination.totalPages, p + 1))}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-[#102746] disabled:opacity-40"
          >
            <span>{t.library.nextPage}</span>
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      )}
    </div>
  );
}

export default function LibraryPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale: raw } = use(params);
  const locale = normalizeLocale(raw);
  return (
    <Suspense fallback={<div className="h-96 rounded-xl border border-slate-200 bg-white animate-pulse" />}>
      <LibraryInner locale={locale} />
    </Suspense>
  );
}
