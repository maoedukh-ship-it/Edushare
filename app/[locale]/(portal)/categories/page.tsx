'use client';

import React, { use, useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, Tag } from 'lucide-react';
import { getDictionary, normalizeLocale, pickLocalized } from '@/src/i18n';
import { useAuth } from '@/components/providers/AuthProvider';
import { CategoryIcon } from '@/components/ui/BrandShell';

interface CategoryNode {
  id: string;
  parentId: string | null;
  slug: string;
  nameKm: string;
  nameEn: string;
  descriptionKm: string | null;
  descriptionEn: string | null;
  icon: string;
  documentCount: number;
}

interface TagItem {
  id: string;
  slug: string;
  nameKm: string;
  nameEn: string;
}

export default function CategoriesPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale: raw } = use(params);
  const locale = normalizeLocale(raw);
  const t = getDictionary(locale);
  const { apiFetch } = useAuth();

  const [categories, setCategories] = useState<CategoryNode[]>([]);
  const [tags, setTags] = useState<TagItem[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    const load = async () => {
      const res = await apiFetch('/api/taxonomy');
      if (res.ok && active) {
        const json = (await res.json()) as { categories: CategoryNode[]; tags: TagItem[] };
        setCategories(json.categories);
        setTags(json.tags);
      }
      if (active) setLoading(false);
    };
    void load();
    return () => {
      active = false;
    };
  }, [apiFetch]);

  const parents = categories.filter((c) => c.parentId === null);

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-[#102746]">{t.nav.categories}</h1>
        <p className="mt-1 text-sm text-slate-600">{t.landing.pillarsSubtitle}</p>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="h-56 rounded-xl border border-slate-200 bg-white animate-pulse" />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
          {parents.map((parent) => {
            const subs = categories.filter((c) => c.parentId === parent.id);
            return (
              <section
                key={parent.id}
                className="rounded-xl border border-slate-200 bg-white p-6 flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <span className="inline-flex h-10 w-10 items-center justify-center rounded-lg bg-[#F4F7FB] text-[#102746]">
                        <CategoryIcon name={parent.icon} className="h-5 w-5" />
                      </span>
                      <div>
                        <h2 className="text-base font-bold text-[#102746]">
                          {pickLocalized(locale, parent.nameKm, parent.nameEn)}
                        </h2>
                        <p className="font-mono text-xs tabular-nums text-slate-500">
                          {parent.documentCount} {t.library.showingResults}
                        </p>
                      </div>
                    </div>
                    <Link
                      href={`/${locale}/library?categoryId=${parent.id}`}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-[#2563EB] hover:underline whitespace-nowrap"
                    >
                      <span>{t.dashboard.viewAll}</span>
                      <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                  </div>

                  {parent.descriptionEn && (
                    <p className="mt-3 text-sm text-slate-600">
                      {pickLocalized(locale, parent.descriptionKm, parent.descriptionEn)}
                    </p>
                  )}

                  <div className="mt-4 divide-y divide-slate-100 border-t border-slate-100">
                    {subs.map((sub) => (
                      <Link
                        key={sub.id}
                        href={`/${locale}/library?categoryId=${parent.id}&subcategoryId=${sub.id}`}
                        className="flex items-center justify-between py-2.5 text-sm text-slate-700 hover:text-[#2563EB] transition-colors"
                      >
                        <span>{pickLocalized(locale, sub.nameKm, sub.nameEn)}</span>
                        <span className="font-mono text-xs tabular-nums text-slate-400">
                          {sub.documentCount}
                        </span>
                      </Link>
                    ))}
                  </div>
                </div>
              </section>
            );
          })}
        </div>
      )}

      {/* Tags Explorer */}
      {tags.length > 0 && (
        <section className="rounded-xl border border-slate-200 bg-white p-6">
          <div className="flex items-center gap-2">
            <Tag className="h-4 w-4 text-[#2563EB]" />
            <h2 className="text-base font-bold text-[#102746]">{t.document.tagsLabel}</h2>
          </div>
          <div className="mt-4 flex flex-wrap gap-2">
            {tags.map((tag) => (
              <Link
                key={tag.id}
                href={`/${locale}/library?tag=${encodeURIComponent(tag.slug)}`}
                className="rounded-lg border border-slate-200 bg-[#F4F7FB] px-3 py-1.5 text-xs font-medium text-[#102746] hover:border-[#2563EB] hover:text-[#2563EB] transition-colors"
              >
                {pickLocalized(locale, tag.nameKm, tag.nameEn)}
              </Link>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
