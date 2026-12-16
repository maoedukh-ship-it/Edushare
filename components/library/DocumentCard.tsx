'use client';

import React from 'react';
import Link from 'next/link';
import { ArrowRight, CheckCircle2, Clock, ShieldAlert } from 'lucide-react';
import { getDictionary, pickLocalized, type Locale } from '@/src/i18n';

export interface DocumentSummaryItem {
  id: string;
  titleKm: string;
  titleEn: string;
  descriptionKm?: string;
  descriptionEn?: string;
  documentNumber?: string | null;
  issuingAuthority?: string | null;
  documentType?: string;
  language: string;
  issueDate?: string | null;
  verificationStatus: string;
  legalStatus?: string;
  currentFileFormat: string;
  downloadCount?: number;
  categoryNameKm?: string;
  categoryNameEn?: string;
}

export function DocumentCard({
  doc,
  locale,
}: {
  doc: DocumentSummaryItem;
  locale: Locale;
}) {
  const t = getDictionary(locale);
  const title = pickLocalized(locale, doc.titleKm, doc.titleEn);
  const description = pickLocalized(locale, doc.descriptionKm, doc.descriptionEn);
  const categoryName = pickLocalized(locale, doc.categoryNameKm, doc.categoryNameEn);
  const docLangLabel =
    t.statuses.language[doc.language as keyof typeof t.statuses.language] ?? doc.language;
  const verLabel =
    t.statuses.verification[doc.verificationStatus as keyof typeof t.statuses.verification] ??
    doc.verificationStatus;

  const VerIcon =
    doc.verificationStatus === 'verified'
      ? CheckCircle2
      : doc.verificationStatus === 'rejected'
        ? ShieldAlert
        : Clock;
  const verTone =
    doc.verificationStatus === 'verified'
      ? 'text-[#16A36A]'
      : doc.verificationStatus === 'rejected'
        ? 'text-[#DC2626]'
        : 'text-[#E5A000]';

  return (
    <article className="flex flex-col justify-between rounded-xl border border-slate-200/90 bg-white p-5 transition-colors hover:border-[#2563EB]/40">
      <div>
        <div className="flex items-center justify-between gap-3 text-xs text-slate-500">
          <span className="truncate font-medium text-[#2563EB]">{categoryName}</span>
          {doc.documentNumber && (
            <span className="font-mono tabular-nums text-slate-500 shrink-0">
              {doc.documentNumber}
            </span>
          )}
        </div>

        <h3 className="mt-2 text-base font-semibold leading-snug text-[#102746] line-clamp-2">
          <Link href={`/${locale}/documents/${doc.id}`} className="hover:text-[#2563EB] transition-colors">
            {title}
          </Link>
        </h3>

        {description && (
          <p className="mt-2 text-sm text-slate-600 line-clamp-2">{description}</p>
        )}

        {/* Zero-pill clean unboxed metadata row with typographic separators */}
        <div className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500">
          <span className="uppercase font-mono font-medium text-[#102746]">
            {doc.currentFileFormat}
          </span>
          <span aria-hidden="true">·</span>
          <span>{docLangLabel}</span>
          {doc.issueDate && (
            <>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">{doc.issueDate}</span>
            </>
          )}
          {doc.issuingAuthority && (
            <>
              <span aria-hidden="true">·</span>
              <span className="truncate max-w-[220px]">{doc.issuingAuthority}</span>
            </>
          )}
        </div>
      </div>

      <div className="mt-4 flex items-center justify-between gap-3 border-t border-slate-100 pt-3.5">
        <span className={`inline-flex items-center gap-1.5 text-xs font-medium ${verTone}`}>
          <VerIcon className="h-3.5 w-3.5 shrink-0" />
          <span>{verLabel}</span>
        </span>

        <Link
          href={`/${locale}/documents/${doc.id}`}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#102746] hover:text-[#2563EB] transition-colors whitespace-nowrap shrink-0"
        >
          <span>{t.library.viewDetails}</span>
          <ArrowRight className="h-3.5 w-3.5" />
        </Link>
      </div>
    </article>
  );
}
