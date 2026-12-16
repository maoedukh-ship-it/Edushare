'use client';

import React, { use, useEffect, useState } from 'react';
import Link from 'next/link';
import { BookmarkX } from 'lucide-react';
import { toast } from 'sonner';
import { getDictionary, normalizeLocale } from '@/src/i18n';
import { useAuth } from '@/components/providers/AuthProvider';
import { DocumentCard, type DocumentSummaryItem } from '@/components/library/DocumentCard';

export default function FavoritesPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale: raw } = use(params);
  const locale = normalizeLocale(raw);
  const t = getDictionary(locale);
  const { apiFetch } = useAuth();

  const [items, setItems] = useState<DocumentSummaryItem[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    const load = async () => {
      const res = await apiFetch('/api/member/favorites');
      if (res.ok && active) {
        const json = (await res.json()) as { items: DocumentSummaryItem[] };
        setItems(json.items);
      }
      if (active) setLoading(false);
    };
    void load();
    return () => {
      active = false;
    };
  }, [apiFetch]);

  const removeFav = async (documentId: string) => {
    const res = await apiFetch('/api/member/favorites', {
      method: 'POST',
      body: JSON.stringify({ documentId }),
    });
    if (res.ok) {
      setItems((prev) => prev.filter((item) => item.id !== documentId));
      toast.success(t.document.saveFavorite);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-[#102746]">{t.member.favoritesTitle}</h1>
        <p className="mt-1 text-sm text-slate-600">{t.member.favoritesSubtitle}</p>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="h-44 rounded-xl border border-slate-200 bg-white animate-pulse" />
          ))}
        </div>
      ) : items.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white p-10 text-center">
          <p className="text-sm text-slate-600">{t.dashboard.emptyFavorites}</p>
          <Link
            href={`/${locale}/library`}
            className="mt-4 inline-flex rounded-lg bg-[#2563EB] px-4 py-2 text-xs font-semibold text-white"
          >
            {t.nav.library}
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {items.map((doc) => (
            <div key={doc.id} className="space-y-2">
              <DocumentCard doc={doc} locale={locale} />
              <button
                type="button"
                onClick={() => removeFav(doc.id)}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-[#DC2626]"
              >
                <BookmarkX className="h-3.5 w-3.5" />
                <span>{t.document.removeFavorite}</span>
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
