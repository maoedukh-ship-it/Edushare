'use client';

import React, { use, useEffect, useState } from 'react';
import { CheckCircle2, Upload } from 'lucide-react';
import { toast } from 'sonner';
import { getDictionary, normalizeLocale, pickLocalized } from '@/src/i18n';
import { useAuth } from '@/components/providers/AuthProvider';

interface CatItem {
  id: string;
  parentId: string | null;
  nameKm: string;
  nameEn: string;
}

export default function SubmitDocumentPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale: raw } = use(params);
  const locale = normalizeLocale(raw);
  const t = getDictionary(locale);
  const { apiFetch } = useAuth();

  const [categories, setCategories] = useState<CatItem[]>([]);
  const [titleKm, setTitleKm] = useState('');
  const [titleEn, setTitleEn] = useState('');
  const [descriptionKm, setDescriptionKm] = useState('');
  const [descriptionEn, setDescriptionEn] = useState('');
  const [documentNumber, setDocumentNumber] = useState('');
  const [issuingAuthority, setIssuingAuthority] = useState('');
  const [documentType, setDocumentType] = useState('Lecture Notes');
  const [categoryId, setCategoryId] = useState('');
  const [subcategoryId, setSubcategoryId] = useState('');
  const [docLang, setDocLang] = useState<'km' | 'en' | 'bilingual'>('km');
  const [sourceOrigin, setSourceOrigin] = useState<'official' | 'secondary'>('secondary');
  const [originalSourceUrl, setOriginalSourceUrl] = useState('');
  const [submissionNotes, setSubmissionNotes] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  useEffect(() => {
    const load = async () => {
      const res = await apiFetch('/api/taxonomy');
      if (res.ok) {
        const json = (await res.json()) as { categories: CatItem[] };
        setCategories(json.categories);
        const firstMain = json.categories.find((c) => c.parentId === null);
        if (firstMain) setCategoryId(firstMain.id);
      }
    };
    void load();
  }, [apiFetch]);

  const mainCategories = categories.filter((c) => c.parentId === null);
  const subcategories = categories.filter((c) => c.parentId === categoryId);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!file) {
      toast.error(locale === 'km' ? 'សូមជ្រើសរើសឯកសារ' : 'Please select a file to upload.');
      return;
    }
    setSubmitting(true);
    try {
      const formData = new FormData();
      formData.append(
        'metadata',
        JSON.stringify({
          titleKm,
          titleEn,
          descriptionKm,
          descriptionEn,
          documentNumber,
          issuingAuthority,
          documentType,
          categoryId,
          subcategoryId: subcategoryId || null,
          language: docLang,
          sourceOrigin,
          originalSourceUrl: originalSourceUrl || null,
          submissionNotes,
        }),
      );
      formData.append('files', file);

      const res = await apiFetch('/api/documents', {
        method: 'POST',
        body: formData,
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) {
        toast.error(json.error || t.common.errorGeneric);
        return;
      }
      setSubmitted(true);
      toast.success(t.member.submitSuccess);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-3xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-[#102746]">{t.member.submitTitle}</h1>
        <p className="mt-1 text-sm text-slate-600">{t.member.submitSubtitle}</p>
      </div>

      {submitted ? (
        <div className="rounded-2xl border border-emerald-200 bg-white p-8 space-y-3">
          <CheckCircle2 className="h-8 w-8 text-[#16A36A]" />
          <h2 className="text-lg font-bold text-[#102746]">{t.member.submitSuccess}</h2>
          <button
            type="button"
            onClick={() => {
              setSubmitted(false);
              setTitleKm('');
              setTitleEn('');
              setDescriptionKm('');
              setDescriptionEn('');
              setFile(null);
            }}
            className="rounded-lg bg-[#102746] px-4 py-2 text-xs font-semibold text-white"
          >
            {locale === 'km' ? 'ដាក់ស្នើឯកសារផ្សេងទៀត' : 'Submit Another Document'}
          </button>
        </div>
      ) : (
        <form
          onSubmit={handleSubmit}
          className="rounded-2xl border border-slate-200 bg-white p-6 sm:p-8 space-y-5"
        >
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="sub-title-km" className="block text-xs font-semibold text-[#102746]">
                Title (Khmer) *
              </label>
              <input
                id="sub-title-km"
                required
                minLength={2}
                value={titleKm}
                onChange={(e) => setTitleKm(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label htmlFor="sub-title-en" className="block text-xs font-semibold text-[#102746]">
                Title (English) *
              </label>
              <input
                id="sub-title-en"
                required
                minLength={2}
                value={titleEn}
                onChange={(e) => setTitleEn(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="sub-desc-km" className="block text-xs font-semibold text-[#102746]">
                Description (Khmer) *
              </label>
              <textarea
                id="sub-desc-km"
                rows={3}
                required
                minLength={5}
                value={descriptionKm}
                onChange={(e) => setDescriptionKm(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label htmlFor="sub-desc-en" className="block text-xs font-semibold text-[#102746]">
                Description (English) *
              </label>
              <textarea
                id="sub-desc-en"
                rows={3}
                required
                minLength={5}
                value={descriptionEn}
                onChange={(e) => setDescriptionEn(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label htmlFor="sub-cat" className="block text-xs font-semibold text-[#102746]">
                {t.document.category} *
              </label>
              <select
                id="sub-cat"
                required
                value={categoryId}
                onChange={(e) => {
                  setCategoryId(e.target.value);
                  setSubcategoryId('');
                }}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              >
                {mainCategories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {pickLocalized(locale, c.nameKm, c.nameEn)}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="sub-subcat" className="block text-xs font-semibold text-[#102746]">
                {t.library.allSubcategories}
              </label>
              <select
                id="sub-subcat"
                value={subcategoryId}
                onChange={(e) => setSubcategoryId(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              >
                <option value="">—</option>
                {subcategories.map((sc) => (
                  <option key={sc.id} value={sc.id}>
                    {pickLocalized(locale, sc.nameKm, sc.nameEn)}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="sub-lang" className="block text-xs font-semibold text-[#102746]">
                {t.document.documentLanguage}
              </label>
              <select
                id="sub-lang"
                value={docLang}
                onChange={(e) => setDocLang(e.target.value as 'km' | 'en' | 'bilingual')}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              >
                <option value="km">{t.statuses.language.km}</option>
                <option value="en">{t.statuses.language.en}</option>
                <option value="bilingual">{t.statuses.language.bilingual}</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label htmlFor="sub-docnum" className="block text-xs font-semibold text-[#102746]">
                {t.document.documentNumber}
              </label>
              <input
                id="sub-docnum"
                value={documentNumber}
                onChange={(e) => setDocumentNumber(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono"
              />
            </div>
            <div>
              <label htmlFor="sub-auth" className="block text-xs font-semibold text-[#102746]">
                {t.document.issuingAuthority}
              </label>
              <input
                id="sub-auth"
                value={issuingAuthority}
                onChange={(e) => setIssuingAuthority(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label htmlFor="sub-type" className="block text-xs font-semibold text-[#102746]">
                {t.document.documentType}
              </label>
              <input
                id="sub-type"
                required
                value={documentType}
                onChange={(e) => setDocumentType(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="sub-origin" className="block text-xs font-semibold text-[#102746]">
                {t.document.sourceOrigin}
              </label>
              <select
                id="sub-origin"
                value={sourceOrigin}
                onChange={(e) => setSourceOrigin(e.target.value as 'official' | 'secondary')}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              >
                <option value="secondary">{t.document.secondarySource}</option>
                <option value="official">{t.document.officialSource}</option>
              </select>
            </div>
            <div>
              <label htmlFor="sub-sourceurl" className="block text-xs font-semibold text-[#102746]">
                {t.document.originalSource}
              </label>
              <input
                id="sub-sourceurl"
                type="url"
                placeholder="https://..."
                value={originalSourceUrl}
                onChange={(e) => setOriginalSourceUrl(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div>
            <label htmlFor="sub-file" className="block text-xs font-semibold text-[#102746]">
              Document File (PDF, DOCX, XLSX, PPTX — max 25 MB) *
            </label>
            <input
              id="sub-file"
              type="file"
              required
              accept=".pdf,.docx,.xlsx,.pptx"
              onChange={(e) => setFile(e.target.files?.[0] ?? null)}
              className="mt-1.5 block w-full rounded-lg border border-slate-300 p-2 text-sm file:mr-3 file:rounded-md file:border-0 file:bg-[#102746] file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-white"
            />
          </div>

          <div>
            <label htmlFor="sub-notes" className="block text-xs font-semibold text-[#102746]">
              Notes for Moderator
            </label>
            <textarea
              id="sub-notes"
              rows={2}
              value={submissionNotes}
              onChange={(e) => setSubmissionNotes(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="inline-flex items-center gap-2 rounded-lg bg-[#2563EB] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#1d4ed8] disabled:opacity-60"
          >
            <Upload className="h-4 w-4" />
            <span>{submitting ? t.common.loading : t.member.submitButton}</span>
          </button>
        </form>
      )}
    </div>
  );
}
