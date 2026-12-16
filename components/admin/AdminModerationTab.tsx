'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { Check, X } from 'lucide-react';
import { toast } from 'sonner';
import { getDictionary, pickLocalized, type Locale } from '@/src/i18n';
import { useAuth } from '@/components/providers/AuthProvider';

interface SubmissionItem {
  id: string;
  status: 'pending' | 'approved' | 'rejected';
  submissionNotes: string | null;
  reviewNotes: string | null;
  submittedAt: string;
  submitterName: string;
  submitterEmail: string;
  documentId: string;
  titleKm: string;
  titleEn: string;
  descriptionEn: string;
  documentType: string;
  currentFileFormat: string;
  categoryNameKm: string;
  categoryNameEn: string;
}

export function AdminModerationTab({ locale }: { locale: Locale }) {
  const t = getDictionary(locale);
  const { apiFetch } = useAuth();
  const [items, setItems] = useState<SubmissionItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [notesById, setNotesById] = useState<Record<string, string>>({});

  const load = useCallback(async () => {
    setLoading(true);
    const res = await apiFetch('/api/admin/submissions');
    if (res.ok) {
      const json = (await res.json()) as { items: SubmissionItem[] };
      setItems(json.items);
    }
    setLoading(false);
  }, [apiFetch]);

  useEffect(() => {
    void load();
  }, [load]);

  const handleDecision = async (id: string, decision: 'approved' | 'rejected') => {
    const res = await apiFetch(`/api/admin/submissions/${id}/review`, {
      method: 'POST',
      body: JSON.stringify({
        decision,
        verificationStatus: decision === 'approved' ? 'verified' : 'rejected',
        legalStatus: 'unknown',
        publishImmediately: decision === 'approved',
        reviewNotes: notesById[id] || '',
      }),
    });
    const json = (await res.json()) as { error?: string };
    if (!res.ok) {
      toast.error(json.error || t.common.errorGeneric);
      return;
    }
    toast.success(decision === 'approved' ? 'Submission approved & published' : 'Submission rejected');
    await load();
  };

  if (loading) {
    return <div className="h-48 rounded-xl border border-slate-200 bg-white animate-pulse" />;
  }

  return (
    <div className="space-y-4">
      <h2 className="text-base font-bold text-[#102746]">{t.admin.review.title}</h2>
      {items.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
          {t.admin.review.empty}
        </div>
      ) : (
        <div className="space-y-4">
          {items.map((item) => (
            <div key={item.id} className="rounded-xl border border-slate-200 bg-white p-5 space-y-3">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="text-xs font-medium text-[#2563EB]">
                    {pickLocalized(locale, item.categoryNameKm, item.categoryNameEn)} ·{' '}
                    {item.currentFileFormat.toUpperCase()}
                  </p>
                  <h3 className="mt-1 text-base font-semibold text-[#102746]">
                    {pickLocalized(locale, item.titleKm, item.titleEn)}
                  </h3>
                  <p className="mt-1 text-xs text-slate-500">
                    Submitted by {item.submitterName} ({item.submitterEmail}) ·{' '}
                    {new Date(item.submittedAt).toLocaleDateString()}
                  </p>
                </div>
                <span
                  className={`text-xs font-semibold uppercase ${
                    item.status === 'approved'
                      ? 'text-[#16A36A]'
                      : item.status === 'rejected'
                        ? 'text-[#DC2626]'
                        : 'text-[#E5A000]'
                  }`}
                >
                  {item.status}
                </span>
              </div>

              {item.submissionNotes && (
                <p className="text-xs text-slate-600 bg-[#F4F7FB] rounded-lg p-3">
                  {item.submissionNotes}
                </p>
              )}

              {item.status === 'pending' && (
                <div className="flex flex-col gap-3 border-t border-slate-100 pt-3 sm:flex-row sm:items-center">
                  <input
                    type="text"
                    placeholder={t.admin.review.reviewNotesPlaceholder}
                    value={notesById[item.id] || ''}
                    onChange={(e) =>
                      setNotesById((prev) => ({ ...prev, [item.id]: e.target.value }))
                    }
                    className="flex-1 rounded-lg border border-slate-300 px-3 py-2 text-xs"
                  />
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleDecision(item.id, 'approved')}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-[#16A36A] px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
                    >
                      <Check className="h-3.5 w-3.5" />
                      <span>{t.admin.review.approve}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDecision(item.id, 'rejected')}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-[#DC2626] px-3.5 py-2 text-xs font-semibold text-white hover:bg-red-700"
                    >
                      <X className="h-3.5 w-3.5" />
                      <span>{t.admin.review.reject}</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
