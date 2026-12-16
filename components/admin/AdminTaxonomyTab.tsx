'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { getDictionary, pickLocalized, type Locale } from '@/src/i18n';
import { useAuth } from '@/components/providers/AuthProvider';

interface CatNode {
  id: string;
  parentId: string | null;
  slug: string;
  nameKm: string;
  nameEn: string;
  documentCount: number;
}

interface TagNode {
  id: string;
  slug: string;
  nameKm: string;
  nameEn: string;
}

export function AdminTaxonomyTab({ locale }: { locale: Locale }) {
  const t = getDictionary(locale);
  const { apiFetch } = useAuth();
  const [categories, setCategories] = useState<CatNode[]>([]);
  const [tags, setTags] = useState<TagNode[]>([]);

  const [catParentId, setCatParentId] = useState('');
  const [catSlug, setCatSlug] = useState('');
  const [catKm, setCatKm] = useState('');
  const [catEn, setCatEn] = useState('');

  const [tagSlug, setTagSlug] = useState('');
  const [tagKm, setTagKm] = useState('');
  const [tagEn, setTagEn] = useState('');

  const load = useCallback(async () => {
    const res = await apiFetch('/api/taxonomy');
    if (res.ok) {
      const json = (await res.json()) as { categories: CatNode[]; tags: TagNode[] };
      setCategories(json.categories);
      setTags(json.tags);
    }
  }, [apiFetch]);

  useEffect(() => {
    void load();
  }, [load]);

  const createCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await apiFetch('/api/admin/categories', {
      method: 'POST',
      body: JSON.stringify({
        parentId: catParentId || null,
        slug: catSlug,
        nameKm: catKm,
        nameEn: catEn,
      }),
    });
    const json = (await res.json()) as { error?: string };
    if (!res.ok) {
      toast.error(json.error || t.common.errorGeneric);
      return;
    }
    toast.success('Category added');
    setCatSlug('');
    setCatKm('');
    setCatEn('');
    await load();
  };

  const deleteCategory = async (id: string) => {
    const res = await apiFetch(`/api/admin/categories?id=${id}`, { method: 'DELETE' });
    const json = (await res.json()) as { error?: string };
    if (!res.ok) {
      toast.error(json.error || t.common.errorGeneric);
      return;
    }
    toast.success('Category deleted');
    await load();
  };

  const createTag = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await apiFetch('/api/admin/tags', {
      method: 'POST',
      body: JSON.stringify({ slug: tagSlug, nameKm: tagKm, nameEn: tagEn }),
    });
    const json = (await res.json()) as { error?: string };
    if (!res.ok) {
      toast.error(json.error || t.common.errorGeneric);
      return;
    }
    toast.success('Tag added');
    setTagSlug('');
    setTagKm('');
    setTagEn('');
    await load();
  };

  const deleteTag = async (id: string) => {
    const res = await apiFetch(`/api/admin/tags?id=${id}`, { method: 'DELETE' });
    if (res.ok) {
      toast.success('Tag removed');
      await load();
    }
  };

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
      {/* Categories & Subcategories */}
      <section className="rounded-xl border border-slate-200 bg-white p-5 space-y-5">
        <h2 className="text-base font-bold text-[#102746]">{t.nav.categories}</h2>

        <form onSubmit={createCategory} className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <select
            value={catParentId}
            onChange={(e) => setCatParentId(e.target.value)}
            className="rounded-lg border border-slate-300 px-3 py-2 text-xs sm:col-span-2"
          >
            <option value="">Top-Level Category</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                Parent: {pickLocalized(locale, c.nameKm, c.nameEn)}
              </option>
            ))}
          </select>
          <input
            required
            placeholder="slug-name"
            value={catSlug}
            onChange={(e) => setCatSlug(e.target.value)}
            className="rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs"
          />
          <input
            required
            placeholder="Name (English)"
            value={catEn}
            onChange={(e) => setCatEn(e.target.value)}
            className="rounded-lg border border-slate-300 px-3 py-2 text-xs"
          />
          <input
            required
            placeholder="ឈ្មោះប្រភេទ (Khmer)"
            value={catKm}
            onChange={(e) => setCatKm(e.target.value)}
            className="rounded-lg border border-slate-300 px-3 py-2 text-xs sm:col-span-2"
          />
          <button
            type="submit"
            className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#2563EB] px-4 py-2 text-xs font-semibold text-white sm:col-span-2"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>{t.admin.actions.create}</span>
          </button>
        </form>

        <div className="max-h-80 overflow-y-auto divide-y divide-slate-100 border-t border-slate-100">
          {categories.map((c) => (
            <div key={c.id} className="flex items-center justify-between gap-2 py-2.5 text-xs">
              <div className="min-w-0">
                <p className="font-medium text-[#102746] truncate">
                  {c.parentId ? '↳ ' : ''}
                  {pickLocalized(locale, c.nameKm, c.nameEn)}
                </p>
                <p className="font-mono text-[11px] text-slate-400">
                  {c.slug} · {c.documentCount} docs
                </p>
              </div>
              <button
                type="button"
                aria-label={`Delete ${c.nameEn}`}
                onClick={() => deleteCategory(c.id)}
                className="rounded-md p-1.5 text-slate-400 hover:bg-red-50 hover:text-[#DC2626]"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          ))}
        </div>
      </section>

      {/* Bilingual Tags */}
      <section className="rounded-xl border border-slate-200 bg-white p-5 space-y-5">
        <h2 className="text-base font-bold text-[#102746]">{t.document.tagsLabel}</h2>

        <form onSubmit={createTag} className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <input
            required
            placeholder="tag-slug"
            value={tagSlug}
            onChange={(e) => setTagSlug(e.target.value)}
            className="rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs"
          />
          <input
            required
            placeholder="Tag (English)"
            value={tagEn}
            onChange={(e) => setTagEn(e.target.value)}
            className="rounded-lg border border-slate-300 px-3 py-2 text-xs"
          />
          <input
            required
            placeholder="ស្លាក (Khmer)"
            value={tagKm}
            onChange={(e) => setTagKm(e.target.value)}
            className="rounded-lg border border-slate-300 px-3 py-2 text-xs sm:col-span-2"
          />
          <button
            type="submit"
            className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#2563EB] px-4 py-2 text-xs font-semibold text-white sm:col-span-2"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>{t.admin.actions.create}</span>
          </button>
        </form>

        <div className="max-h-80 overflow-y-auto divide-y divide-slate-100 border-t border-slate-100">
          {tags.map((tg) => (
            <div key={tg.id} className="flex items-center justify-between gap-2 py-2.5 text-xs">
              <div>
                <p className="font-medium text-[#102746]">
                  {pickLocalized(locale, tg.nameKm, tg.nameEn)}
                </p>
                <p className="font-mono text-[11px] text-slate-400">#{tg.slug}</p>
              </div>
              <button
                type="button"
                aria-label={`Delete ${tg.nameEn}`}
                onClick={() => deleteTag(tg.id)}
                className="rounded-md p-1.5 text-slate-400 hover:bg-red-50 hover:text-[#DC2626]"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
