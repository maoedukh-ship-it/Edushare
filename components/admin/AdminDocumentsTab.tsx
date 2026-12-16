'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { Archive, CheckCircle2, Globe, Upload } from 'lucide-react';
import { toast } from 'sonner';
import { formatBytes, getDictionary, pickLocalized, type Locale } from '@/src/i18n';
import { useAuth } from '@/components/providers/AuthProvider';

interface AdminDocRow {
  id: string;
  titleKm: string;
  titleEn: string;
  documentNumber: string | null;
  language: string;
  verificationStatus: 'pending' | 'verified' | 'unverified' | 'rejected';
  legalStatus: 'active' | 'amended' | 'repealed' | 'unknown';
  publicationStatus: 'draft' | 'pending' | 'published' | 'archived';
  currentFileFormat: string;
  currentFileSizeBytes: number;
  currentVersionNumber: number;
  downloadCount: number;
  categoryNameKm: string;
  categoryNameEn: string;
}

interface CatItem {
  id: string;
  parentId: string | null;
  nameKm: string;
  nameEn: string;
}

export function AdminDocumentsTab({
  locale,
  mode,
}: {
  locale: Locale;
  mode: 'list' | 'upload';
}) {
  const t = getDictionary(locale);
  const { apiFetch } = useAuth();

  const [docs, setDocs] = useState<AdminDocRow[]>([]);
  const [categories, setCategories] = useState<CatItem[]>([]);
  const [loading, setLoading] = useState(true);

  // Upload form state
  const [titleKm, setTitleKm] = useState('');
  const [titleEn, setTitleEn] = useState('');
  const [descriptionKm, setDescriptionKm] = useState('');
  const [descriptionEn, setDescriptionEn] = useState('');
  const [documentNumber, setDocumentNumber] = useState('');
  const [issuingAuthority, setIssuingAuthority] = useState('');
  const [documentType, setDocumentType] = useState('Prakas');
  const [categoryId, setCategoryId] = useState('');
  const [subcategoryId, setSubcategoryId] = useState('');
  const [docLang, setDocLang] = useState<'km' | 'en' | 'bilingual'>('km');
  const [sourceOrigin, setSourceOrigin] = useState<'official' | 'secondary'>('official');
  const [issueDate, setIssueDate] = useState('');
  const [effectiveDate, setEffectiveDate] = useState('');
  const [originalSourceUrl, setOriginalSourceUrl] = useState('');
  const [verificationStatus, setVerificationStatus] = useState<'pending' | 'verified' | 'unverified'>('verified');
  const [legalStatus, setLegalStatus] = useState<'unknown' | 'active' | 'amended' | 'repealed'>('unknown');
  const [publicationStatus, setPublicationStatus] = useState<'published' | 'draft' | 'pending'>('published');
  const [files, setFiles] = useState<File[]>([]);
  const [uploading, setUploading] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [docRes, taxRes] = await Promise.all([
        apiFetch('/api/documents?scope=all&pageSize=50'),
        apiFetch('/api/taxonomy'),
      ]);
      if (docRes.ok) {
        const j = (await docRes.json()) as { items: AdminDocRow[] };
        setDocs(j.items);
      }
      if (taxRes.ok) {
        const tj = (await taxRes.json()) as { categories: CatItem[] };
        setCategories(tj.categories);
        const firstMain = tj.categories.find((c) => c.parentId === null);
        if (firstMain) setCategoryId((prev) => prev || firstMain.id);
      }
    } finally {
      setLoading(false);
    }
  }, [apiFetch]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const quickPatch = async (id: string, patch: Record<string, unknown>) => {
    const res = await apiFetch(`/api/documents/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(patch),
    });
    const json = (await res.json()) as { error?: string };
    if (!res.ok) {
      toast.error(json.error || t.common.errorGeneric);
      return;
    }
    toast.success(locale === 'km' ? 'បានធ្វើបច្ចុប្បន្នភាពឯកសារ' : 'Document updated');
    await loadData();
  };

  const handleUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (files.length === 0) {
      toast.error('Please select at least 1 file (max 5).');
      return;
    }
    if (files.length > 5) {
      toast.error('Maximum 5 files per upload operation.');
      return;
    }
    setUploading(true);
    try {
      const formData = new FormData();
      formData.append(
        'metadata',
        JSON.stringify({
          titleKm,
          titleEn,
          descriptionKm,
          descriptionEn,
          documentNumber: documentNumber || null,
          issuingAuthority: issuingAuthority || null,
          documentType,
          categoryId,
          subcategoryId: subcategoryId || null,
          language: docLang,
          sourceOrigin,
          issueDate: issueDate || null,
          effectiveDate: effectiveDate || null,
          originalSourceUrl: originalSourceUrl || null,
          verificationStatus,
          legalStatus,
          publicationStatus,
        }),
      );
      for (const f of files) {
        formData.append('files', f);
      }

      const res = await apiFetch('/api/documents', {
        method: 'POST',
        body: formData,
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) {
        toast.error(json.error || t.common.errorGeneric);
        return;
      }
      toast.success(locale === 'km' ? 'ផ្ទុកឯកសារឡើងដោយជោគជ័យ' : 'Document(s) uploaded to private vault');
      setTitleKm('');
      setTitleEn('');
      setDescriptionKm('');
      setDescriptionEn('');
      setDocumentNumber('');
      setFiles([]);
      await loadData();
    } finally {
      setUploading(false);
    }
  };

  if (mode === 'upload') {
    const mainCats = categories.filter((c) => c.parentId === null);
    const subCats = categories.filter((c) => c.parentId === categoryId);
    return (
      <form
        onSubmit={handleUpload}
        className="max-w-4xl rounded-xl border border-slate-200 bg-white p-6 space-y-5"
      >
        <div>
          <h2 className="text-base font-bold text-[#102746]">{t.admin.upload.title}</h2>
          <p className="mt-1 text-xs text-slate-500">{t.admin.upload.subtitle}</p>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="adm-tkm" className="block text-xs font-semibold text-[#102746]">
              Title (Khmer) *
            </label>
            <input
              id="adm-tkm"
              required
              minLength={2}
              value={titleKm}
              onChange={(e) => setTitleKm(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label htmlFor="adm-ten" className="block text-xs font-semibold text-[#102746]">
              Title (English) *
            </label>
            <input
              id="adm-ten"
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
            <label htmlFor="adm-dkm" className="block text-xs font-semibold text-[#102746]">
              Description (Khmer) *
            </label>
            <textarea
              id="adm-dkm"
              rows={3}
              required
              minLength={5}
              value={descriptionKm}
              onChange={(e) => setDescriptionKm(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label htmlFor="adm-den" className="block text-xs font-semibold text-[#102746]">
              Description (English) *
            </label>
            <textarea
              id="adm-den"
              rows={3}
              required
              minLength={5}
              value={descriptionEn}
              onChange={(e) => setDescriptionEn(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-4">
          <div>
            <label htmlFor="adm-cat" className="block text-xs font-semibold text-[#102746]">
              Category *
            </label>
            <select
              id="adm-cat"
              required
              value={categoryId}
              onChange={(e) => {
                setCategoryId(e.target.value);
                setSubcategoryId('');
              }}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
            >
              {mainCats.map((c) => (
                <option key={c.id} value={c.id}>
                  {pickLocalized(locale, c.nameKm, c.nameEn)}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="adm-sub" className="block text-xs font-semibold text-[#102746]">
              Subcategory
            </label>
            <select
              id="adm-sub"
              value={subcategoryId}
              onChange={(e) => setSubcategoryId(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
            >
              <option value="">—</option>
              {subCats.map((sc) => (
                <option key={sc.id} value={sc.id}>
                  {pickLocalized(locale, sc.nameKm, sc.nameEn)}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="adm-lang" className="block text-xs font-semibold text-[#102746]">
              Document Language
            </label>
            <select
              id="adm-lang"
              value={docLang}
              onChange={(e) => setDocLang(e.target.value as 'km' | 'en' | 'bilingual')}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
            >
              <option value="km">Khmer</option>
              <option value="en">English</option>
              <option value="bilingual">Bilingual</option>
            </select>
          </div>
          <div>
            <label htmlFor="adm-type" className="block text-xs font-semibold text-[#102746]">
              Document Type *
            </label>
            <input
              id="adm-type"
              required
              value={documentType}
              onChange={(e) => setDocumentType(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-4">
          <div>
            <label htmlFor="adm-num" className="block text-xs font-semibold text-[#102746]">
              Document Number
            </label>
            <input
              id="adm-num"
              value={documentNumber}
              onChange={(e) => setDocumentNumber(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs"
            />
          </div>
          <div>
            <label htmlFor="adm-auth" className="block text-xs font-semibold text-[#102746]">
              Issuing Authority
            </label>
            <input
              id="adm-auth"
              value={issuingAuthority}
              onChange={(e) => setIssuingAuthority(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
            />
          </div>
          <div>
            <label htmlFor="adm-idate" className="block text-xs font-semibold text-[#102746]">
              Issue Date
            </label>
            <input
              id="adm-idate"
              type="date"
              value={issueDate}
              onChange={(e) => setIssueDate(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
            />
          </div>
          <div>
            <label htmlFor="adm-edate" className="block text-xs font-semibold text-[#102746]">
              Effective Date
            </label>
            <input
              id="adm-edate"
              type="date"
              value={effectiveDate}
              onChange={(e) => setEffectiveDate(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-4">
          <div>
            <label htmlFor="adm-orig" className="block text-xs font-semibold text-[#102746]">
              Source Origin
            </label>
            <select
              id="adm-orig"
              value={sourceOrigin}
              onChange={(e) => setSourceOrigin(e.target.value as 'official' | 'secondary')}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
            >
              <option value="official">Official Publication</option>
              <option value="secondary">Secondary Reference</option>
            </select>
          </div>
          <div>
            <label htmlFor="adm-ver" className="block text-xs font-semibold text-[#102746]">
              Verification Status
            </label>
            <select
              id="adm-ver"
              value={verificationStatus}
              onChange={(e) =>
                setVerificationStatus(e.target.value as 'pending' | 'verified' | 'unverified')
              }
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
            >
              <option value="verified">Verified</option>
              <option value="pending">Pending</option>
              <option value="unverified">Unverified</option>
            </select>
          </div>
          <div>
            <label htmlFor="adm-leg" className="block text-xs font-semibold text-[#102746]">
              Legal Status (Default: Unknown)
            </label>
            <select
              id="adm-leg"
              value={legalStatus}
              onChange={(e) =>
                setLegalStatus(e.target.value as 'unknown' | 'active' | 'amended' | 'repealed')
              }
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
            >
              <option value="unknown">Unknown / Unconfirmed</option>
              <option value="active">Active</option>
              <option value="amended">Amended</option>
              <option value="repealed">Repealed</option>
            </select>
          </div>
          <div>
            <label htmlFor="adm-pub" className="block text-xs font-semibold text-[#102746]">
              Publication Status
            </label>
            <select
              id="adm-pub"
              value={publicationStatus}
              onChange={(e) =>
                setPublicationStatus(e.target.value as 'published' | 'draft' | 'pending')
              }
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
            >
              <option value="published">Published</option>
              <option value="draft">Draft</option>
              <option value="pending">Pending</option>
            </select>
          </div>
        </div>

        <div>
          <label htmlFor="adm-url" className="block text-xs font-semibold text-[#102746]">
            Original Source URL (Optional)
          </label>
          <input
            id="adm-url"
            type="url"
            placeholder="https://..."
            value={originalSourceUrl}
            onChange={(e) => setOriginalSourceUrl(e.target.value)}
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
          />
        </div>

        <div>
          <label htmlFor="adm-files" className="block text-xs font-semibold text-[#102746]">
            {t.admin.upload.dropzoneHint} (Max 5 files, 25 MB each) *
          </label>
          <input
            id="adm-files"
            type="file"
            multiple
            required
            accept=".pdf,.docx,.xlsx,.pptx"
            onChange={(e) => setFiles(Array.from(e.target.files || []))}
            className="mt-1.5 block w-full rounded-lg border border-slate-300 p-2 text-xs file:mr-3 file:rounded-md file:border-0 file:bg-[#102746] file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-white"
          />
          <p className="mt-1 text-[11px] text-slate-500">{t.admin.upload.maxFilesHint}</p>
        </div>

        <button
          type="submit"
          disabled={uploading}
          className="inline-flex items-center gap-2 rounded-lg bg-[#2563EB] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#1d4ed8] disabled:opacity-60"
        >
          <Upload className="h-4 w-4" />
          <span>{uploading ? t.common.loading : t.admin.upload.uploadButton}</span>
        </button>
      </form>
    );
  }

  return (
    <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
      {loading ? (
        <div className="h-64 animate-pulse bg-slate-50" />
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 bg-[#F4F7FB] text-xs font-semibold text-slate-600">
              <tr>
                <th className="px-4 py-3">Document</th>
                <th className="px-4 py-3">Format / Size</th>
                <th className="px-4 py-3">Publication</th>
                <th className="px-4 py-3">Verification</th>
                <th className="px-4 py-3">Legal Status</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {docs.map((doc) => (
                <tr key={doc.id} className="hover:bg-slate-50/70">
                  <td className="px-4 py-3 max-w-xs">
                    <p className="font-medium text-[#102746] truncate">
                      {pickLocalized(locale, doc.titleKm, doc.titleEn)}
                    </p>
                    <p className="text-xs text-slate-500 font-mono">
                      {doc.documentNumber || '—'} · v{doc.currentVersionNumber}
                    </p>
                  </td>
                  <td className="px-4 py-3 font-mono text-xs tabular-nums text-slate-600">
                    {doc.currentFileFormat.toUpperCase()} · {formatBytes(doc.currentFileSizeBytes)}
                  </td>
                  <td className="px-4 py-3 text-xs font-semibold text-[#102746]">
                    {t.statuses.publication[doc.publicationStatus]}
                  </td>
                  <td className="px-4 py-3 text-xs font-semibold text-[#16A36A]">
                    {t.statuses.verification[doc.verificationStatus]}
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-600">
                    {t.statuses.legal[doc.legalStatus]}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <div className="inline-flex items-center gap-1.5">
                      {doc.publicationStatus !== 'published' && (
                        <button
                          type="button"
                          onClick={() => quickPatch(doc.id, { publicationStatus: 'published' })}
                          className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2.5 py-1 text-xs font-medium text-[#2563EB] hover:bg-blue-50"
                        >
                          <Globe className="h-3.5 w-3.5" />
                          <span>{t.admin.actions.publish}</span>
                        </button>
                      )}
                      {doc.verificationStatus !== 'verified' && (
                        <button
                          type="button"
                          onClick={() => quickPatch(doc.id, { verificationStatus: 'verified' })}
                          className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2.5 py-1 text-xs font-medium text-[#16A36A] hover:bg-emerald-50"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          <span>{t.admin.actions.verify}</span>
                        </button>
                      )}
                      {doc.publicationStatus !== 'archived' && (
                        <button
                          type="button"
                          onClick={() => quickPatch(doc.id, { publicationStatus: 'archived' })}
                          className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-600 hover:bg-slate-100"
                        >
                          <Archive className="h-3.5 w-3.5" />
                          <span>{t.admin.actions.archive}</span>
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
