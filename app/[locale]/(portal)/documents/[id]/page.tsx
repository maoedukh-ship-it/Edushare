'use client';

import React, { use, useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  ArrowLeft,
  Bookmark,
  BookmarkCheck,
  CheckCircle2,
  Download,
  ExternalLink,
  Eye,
  FileText,
  Lock,
} from 'lucide-react';
import { toast } from 'sonner';
import { formatBytes, getDictionary, normalizeLocale, pickLocalized } from '@/src/i18n';
import { useAuth } from '@/components/providers/AuthProvider';

interface DocumentDetailPayload {
  id: string;
  titleKm: string;
  titleEn: string;
  descriptionKm: string;
  descriptionEn: string;
  documentNumber: string | null;
  issuingAuthority: string | null;
  documentType: string;
  language: string;
  issueDate: string | null;
  effectiveDate: string | null;
  originalSourceUrl: string | null;
  sourceOrigin: 'official' | 'secondary';
  licenseNote: string | null;
  verificationStatus: 'pending' | 'verified' | 'unverified' | 'rejected';
  legalStatus: 'active' | 'amended' | 'repealed' | 'unknown';
  publicationStatus: 'draft' | 'pending' | 'published' | 'archived';
  currentVersionNumber: number;
  currentFileFormat: string;
  currentFileSizeBytes: number;
  downloadCount: number;
  updatedAt: string;
  category: { id: string; nameKm: string; nameEn: string } | null;
  subcategory: { id: string; nameKm: string; nameEn: string } | null;
  tags: Array<{ id: string; slug: string; nameKm: string; nameEn: string }>;
  versions: Array<{
    id: string;
    versionNumber: number;
    originalFilename: string;
    fileFormat: string;
    fileSizeBytes: number;
    changeNotes: string | null;
    createdAt: string;
  }>;
  isFavorited: boolean;
}

export default function DocumentDetailPage({
  params,
}: {
  params: Promise<{ locale: string; id: string }>;
}) {
  const { locale: raw, id } = use(params);
  const locale = normalizeLocale(raw);
  const t = getDictionary(locale);
  const { apiFetch } = useAuth();

  const [doc, setDoc] = useState<DocumentDetailPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [favBusy, setFavBusy] = useState(false);

  const loadDoc = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiFetch(`/api/documents/${id}`);
      const json = (await res.json()) as { document?: DocumentDetailPayload; error?: string };
      if (!res.ok || !json.document) {
        setError(json.error || t.common.errorGeneric);
        return;
      }
      setDoc(json.document);
    } catch {
      setError(t.common.errorGeneric);
    } finally {
      setLoading(false);
    }
  }, [apiFetch, id, t.common.errorGeneric]);

  useEffect(() => {
    void loadDoc();
  }, [loadDoc]);

  const requestSignedAction = async (action: 'preview' | 'download', versionId?: string) => {
    if (!doc) return;
    if (action === 'preview') setPreviewLoading(true);
    if (action === 'download') setDownloading(true);
    try {
      const res = await apiFetch(`/api/documents/${doc.id}/signed-url`, {
        method: 'POST',
        body: JSON.stringify({ action, versionId }),
      });
      const json = (await res.json()) as {
        url?: string;
        filename?: string;
        ttlSeconds?: number;
        error?: string;
      };
      if (!res.ok || !json.url) {
        toast.error(json.error || t.common.errorGeneric);
        return;
      }
      if (action === 'preview') {
        setPreviewUrl(json.url);
      } else {
        const a = document.createElement('a');
        a.href = json.url;
        a.download = json.filename || 'document';
        document.body.appendChild(a);
        a.click();
        a.remove();
        setDoc((prev) => (prev ? { ...prev, downloadCount: prev.downloadCount + 1 } : prev));
        toast.success(
          locale === 'km'
            ? 'កំពុងចាប់ផ្តើមទាញយក (តំណសុវត្ថិភាព ៦០ វិនាទី)'
            : 'Download started via 60-second signed link',
        );
      }
    } finally {
      setPreviewLoading(false);
      setDownloading(false);
    }
  };

  const toggleFavorite = async () => {
    if (!doc) return;
    setFavBusy(true);
    try {
      const res = await apiFetch('/api/member/favorites', {
        method: 'POST',
        body: JSON.stringify({ documentId: doc.id }),
      });
      const json = (await res.json()) as { isFavorited?: boolean; error?: string };
      if (!res.ok) {
        toast.error(json.error || t.common.errorGeneric);
        return;
      }
      setDoc((prev) => (prev ? { ...prev, isFavorited: Boolean(json.isFavorited) } : prev));
      toast.success(json.isFavorited ? t.document.removeFavorite : t.document.saveFavorite);
    } finally {
      setFavBusy(false);
    }
  };

  if (loading) {
    return <div className="h-96 rounded-2xl border border-slate-200 bg-white animate-pulse" />;
  }

  if (error || !doc) {
    return (
      <div className="rounded-xl border border-red-200 bg-white p-8">
        <p className="text-sm font-medium text-[#DC2626]">{error || t.common.errorGeneric}</p>
        <Link
          href={`/${locale}/library`}
          className="mt-4 inline-flex items-center gap-1.5 text-sm font-semibold text-[#2563EB] hover:underline"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>{t.document.backToLibrary}</span>
        </Link>
      </div>
    );
  }

  const primaryTitle = pickLocalized(locale, doc.titleKm, doc.titleEn);
  const secondaryTitle = locale === 'km' ? doc.titleEn : doc.titleKm;
  const primaryDesc = pickLocalized(locale, doc.descriptionKm, doc.descriptionEn);
  const verTone =
    doc.verificationStatus === 'verified'
      ? 'text-[#16A36A]'
      : doc.verificationStatus === 'rejected'
        ? 'text-[#DC2626]'
        : 'text-[#E5A000]';

  return (
    <div className="space-y-6">
      <Link
        href={`/${locale}/library`}
        className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-[#102746]"
      >
        <ArrowLeft className="h-4 w-4" />
        <span>{t.document.backToLibrary}</span>
      </Link>

      {/* Header & Action Bar */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6 sm:p-8">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500">
          <span className="font-semibold text-[#2563EB]">
            {pickLocalized(locale, doc.category?.nameKm, doc.category?.nameEn)}
          </span>
          {doc.subcategory && (
            <>
              <span aria-hidden="true">/</span>
              <span>{pickLocalized(locale, doc.subcategory.nameKm, doc.subcategory.nameEn)}</span>
            </>
          )}
          {doc.documentNumber && (
            <>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums text-[#102746]">{doc.documentNumber}</span>
            </>
          )}
        </div>

        <h1 className="mt-2.5 text-2xl font-bold tracking-tight text-[#102746] sm:text-3xl">
          {primaryTitle}
        </h1>
        {secondaryTitle && secondaryTitle !== primaryTitle && (
          <p className="mt-1 text-sm font-medium text-slate-500">{secondaryTitle}</p>
        )}

        <p className="mt-4 max-w-4xl text-sm sm:text-base text-slate-700 leading-relaxed">
          {primaryDesc}
        </p>

        {/* Governance quick bar */}
        <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-2 border-y border-slate-100 py-3.5 text-xs">
          <span className={`inline-flex items-center gap-1.5 font-semibold ${verTone}`}>
            <CheckCircle2 className="h-4 w-4" />
            <span>{t.statuses.verification[doc.verificationStatus]}</span>
          </span>
          <span className="text-slate-600">
            {t.document.legalStatus}:{' '}
            <strong className="text-[#102746]">{t.statuses.legal[doc.legalStatus]}</strong>
          </span>
          <span className="text-slate-600">
            {t.document.sourceOrigin}:{' '}
            <strong className="text-[#102746]">
              {doc.sourceOrigin === 'official'
                ? t.document.officialSource
                : t.document.secondarySource}
            </strong>
          </span>
          <span className="font-mono tabular-nums text-slate-600">
            {doc.currentFileFormat.toUpperCase()} · {formatBytes(doc.currentFileSizeBytes)} ·{' '}
            {doc.downloadCount} {t.document.downloads}
          </span>
        </div>

        {/* Action Buttons */}
        <div className="mt-5 flex flex-wrap items-center gap-3">
          <button
            type="button"
            disabled={downloading}
            onClick={() => requestSignedAction('download')}
            className="inline-flex items-center gap-2 rounded-lg bg-[#2563EB] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#1d4ed8] transition-colors disabled:opacity-60"
          >
            <Download className="h-4 w-4" />
            <span>{downloading ? t.common.loading : t.document.downloadButton}</span>
          </button>

          {doc.currentFileFormat === 'pdf' && (
            <button
              type="button"
              disabled={previewLoading}
              onClick={() => requestSignedAction('preview')}
              className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-[#102746] hover:bg-slate-50 transition-colors disabled:opacity-60"
            >
              <Eye className="h-4 w-4" />
              <span>{previewLoading ? t.common.loading : t.document.previewButton}</span>
            </button>
          )}

          <button
            type="button"
            disabled={favBusy}
            onClick={toggleFavorite}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-[#102746] hover:bg-slate-50 transition-colors"
          >
            {doc.isFavorited ? (
              <BookmarkCheck className="h-4 w-4 text-[#2563EB]" />
            ) : (
              <Bookmark className="h-4 w-4" />
            )}
            <span>{doc.isFavorited ? t.document.removeFavorite : t.document.saveFavorite}</span>
          </button>
        </div>

        <p className="mt-3 inline-flex items-center gap-1.5 text-xs text-slate-500">
          <Lock className="h-3.5 w-3.5" />
          <span>{t.document.signedUrlNote}</span>
        </p>
      </section>

      {/* Main Two-Column Content: PDF Preview + Governance Metadata */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* PDF Preview Pane */}
        <section className="lg:col-span-7 rounded-2xl border border-slate-200 bg-white p-6">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-base font-bold text-[#102746]">{t.document.previewTitle}</h2>
            {doc.currentFileFormat === 'pdf' && !previewUrl && (
              <button
                type="button"
                onClick={() => requestSignedAction('preview')}
                className="text-xs font-semibold text-[#2563EB] hover:underline"
              >
                {t.document.previewButton}
              </button>
            )}
          </div>

          <div className="mt-4">
            {doc.currentFileFormat !== 'pdf' ? (
              <div className="rounded-xl border border-slate-200 bg-[#F4F7FB] p-8 text-center">
                <FileText className="mx-auto h-8 w-8 text-slate-400" />
                <p className="mt-3 text-sm text-slate-600">{t.document.nonPdfPreviewNote}</p>
              </div>
            ) : previewUrl ? (
              <iframe
                title={primaryTitle}
                src={previewUrl}
                className="h-[640px] w-full rounded-xl border border-slate-200 bg-slate-50"
              />
            ) : (
              <div className="flex h-80 flex-col items-center justify-center rounded-xl border border-dashed border-slate-300 bg-[#F4F7FB] p-6 text-center">
                <Eye className="h-8 w-8 text-[#2563EB]" />
                <p className="mt-3 max-w-sm text-sm text-slate-600">
                  {t.document.signedUrlNote}
                </p>
                <button
                  type="button"
                  disabled={previewLoading}
                  onClick={() => requestSignedAction('preview')}
                  className="mt-4 rounded-lg bg-[#102746] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1a3a66]"
                >
                  {previewLoading ? t.common.loading : t.document.previewButton}
                </button>
              </div>
            )}
          </div>
        </section>

        {/* Metadata & Version History */}
        <aside className="lg:col-span-5 space-y-6">
          <div className="rounded-2xl border border-slate-200 bg-white p-6">
            <h2 className="text-base font-bold text-[#102746]">{t.document.metadataTitle}</h2>

            <dl className="mt-4 divide-y divide-slate-100 text-sm">
              {[
                [t.document.documentNumber, doc.documentNumber || t.common.notSpecified],
                [t.document.issuingAuthority, doc.issuingAuthority || t.common.notSpecified],
                [t.document.documentType, doc.documentType],
                [
                  t.document.documentLanguage,
                  t.statuses.language[doc.language as keyof typeof t.statuses.language] ??
                    doc.language,
                ],
                [t.document.issueDate, doc.issueDate || t.common.notSpecified],
                [t.document.effectiveDate, doc.effectiveDate || t.common.notSpecified],
                [t.document.publicationStatus, t.statuses.publication[doc.publicationStatus]],
                [t.document.lastUpdated, new Date(doc.updatedAt).toLocaleDateString()],
              ].map(([label, val]) => (
                <div key={label} className="flex items-start justify-between gap-4 py-2.5">
                  <dt className="text-xs font-medium text-slate-500">{label}</dt>
                  <dd className="text-right text-xs font-semibold text-[#102746] tabular-nums">
                    {val}
                  </dd>
                </div>
              ))}
            </dl>

            {doc.originalSourceUrl && (
              <div className="mt-4 border-t border-slate-100 pt-3">
                <a
                  href={doc.originalSourceUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#2563EB] hover:underline"
                >
                  <span>{t.document.originalSource}</span>
                  <ExternalLink className="h-3.5 w-3.5" />
                </a>
              </div>
            )}

            {doc.licenseNote && (
              <p className="mt-3 text-xs text-slate-500 leading-relaxed">
                <strong>{t.document.licenseNote}:</strong> {doc.licenseNote}
              </p>
            )}

            <div className="mt-4 flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50/70 p-3 text-xs text-amber-900">
              <AlertTriangle className="h-4 w-4 shrink-0 text-[#E5A000] mt-0.5" />
              <span>{t.document.legalCautionNote}</span>
            </div>

            {doc.tags.length > 0 && (
              <div className="mt-4 border-t border-slate-100 pt-4">
                <p className="text-xs font-medium text-slate-500">{t.document.tagsLabel}</p>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {doc.tags.map((tg) => (
                    <Link
                      key={tg.id}
                      href={`/${locale}/library?tag=${encodeURIComponent(tg.slug)}`}
                      className="rounded-md border border-slate-200 bg-[#F4F7FB] px-2.5 py-1 text-xs text-[#102746] hover:border-[#2563EB]"
                    >
                      {pickLocalized(locale, tg.nameKm, tg.nameEn)}
                    </Link>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Version History */}
          <div className="rounded-2xl border border-slate-200 bg-white p-6">
            <h2 className="text-base font-bold text-[#102746]">{t.document.versionHistory}</h2>
            <div className="mt-3 divide-y divide-slate-100">
              {doc.versions.map((ver) => (
                <div key={ver.id} className="flex items-center justify-between gap-3 py-3">
                  <div className="min-w-0">
                    <p className="font-mono text-xs font-semibold text-[#102746]">
                      v{ver.versionNumber} · {ver.fileFormat.toUpperCase()} ·{' '}
                      {formatBytes(ver.fileSizeBytes)}
                    </p>
                    <p className="truncate text-xs text-slate-500">
                      {ver.changeNotes || ver.originalFilename}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => requestSignedAction('download', ver.id)}
                    className="rounded-md border border-slate-200 px-2.5 py-1 text-xs font-medium text-[#102746] hover:bg-slate-50 shrink-0"
                  >
                    {t.document.downloadButton}
                  </button>
                </div>
              ))}
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
