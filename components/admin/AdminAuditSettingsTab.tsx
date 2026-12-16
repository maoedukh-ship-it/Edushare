'use client';

import React, { useEffect, useState } from 'react';
import { Save } from 'lucide-react';
import { toast } from 'sonner';
import { getDictionary, type Locale } from '@/src/i18n';
import { useAuth } from '@/components/providers/AuthProvider';

interface AuditEntry {
  id: string;
  actorEmail: string | null;
  action: string;
  entityType: string;
  entityId: string | null;
  metadataJson: Record<string, unknown>;
  createdAt: string;
}

interface SiteSettingsState {
  maxFileSizeMb: number;
  maxFilesPerUpload: number;
  signedUrlTtlSeconds: number;
  allowedFormats: Array<'pdf' | 'docx' | 'xlsx' | 'pptx'>;
  requireEmailVerification: boolean;
  maintenanceMode: boolean;
}

export function AdminAuditTab() {
  const { apiFetch } = useAuth();
  const [logs, setLogs] = useState<AuditEntry[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const load = async () => {
      const res = await apiFetch('/api/admin/audit-logs');
      if (res.ok) {
        const json = (await res.json()) as { logs: AuditEntry[] };
        setLogs(json.logs);
      }
      setLoading(false);
    };
    void load();
  }, [apiFetch]);

  if (loading) {
    return <div className="h-56 rounded-xl border border-slate-200 bg-white animate-pulse" />;
  }

  return (
    <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-slate-200 bg-[#F4F7FB] font-semibold text-slate-600">
            <tr>
              <th className="px-4 py-3">Timestamp</th>
              <th className="px-4 py-3">Actor</th>
              <th className="px-4 py-3">Action</th>
              <th className="px-4 py-3">Entity</th>
              <th className="px-4 py-3">Metadata</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {logs.map((log) => (
              <tr key={log.id}>
                <td className="px-4 py-2.5 font-mono tabular-nums text-slate-500 whitespace-nowrap">
                  {new Date(log.createdAt).toLocaleString()}
                </td>
                <td className="px-4 py-2.5 font-mono text-[#102746]">{log.actorEmail || 'system'}</td>
                <td className="px-4 py-2.5 font-mono font-semibold text-[#2563EB]">{log.action}</td>
                <td className="px-4 py-2.5 text-slate-600">
                  {log.entityType}
                  {log.entityId ? `:${log.entityId.slice(0, 8)}` : ''}
                </td>
                <td className="px-4 py-2.5 font-mono text-[11px] text-slate-500 max-w-xs truncate">
                  {JSON.stringify(log.metadataJson)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function AdminSettingsTab({ locale }: { locale: Locale }) {
  const t = getDictionary(locale);
  const { apiFetch } = useAuth();
  const [settings, setSettings] = useState<SiteSettingsState>({
    maxFileSizeMb: 25,
    maxFilesPerUpload: 5,
    signedUrlTtlSeconds: 60,
    allowedFormats: ['pdf', 'docx', 'xlsx', 'pptx'],
    requireEmailVerification: true,
    maintenanceMode: false,
  });
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const load = async () => {
      const res = await apiFetch('/api/admin/settings');
      if (res.ok) {
        const json = (await res.json()) as { settings: SiteSettingsState };
        setSettings(json.settings);
      }
    };
    void load();
  }, [apiFetch]);

  const toggleFormat = (fmt: 'pdf' | 'docx' | 'xlsx' | 'pptx') => {
    setSettings((prev) => {
      const exists = prev.allowedFormats.includes(fmt);
      const next = exists
        ? prev.allowedFormats.filter((f) => f !== fmt)
        : [...prev.allowedFormats, fmt];
      if (next.length === 0) return prev;
      return { ...prev, allowedFormats: next };
    });
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await apiFetch('/api/admin/settings', {
        method: 'PATCH',
        body: JSON.stringify(settings),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) {
        toast.error(json.error || t.common.errorGeneric);
        return;
      }
      toast.success('System settings saved');
    } finally {
      setSaving(false);
    }
  };

  return (
    <form
      onSubmit={handleSave}
      className="max-w-2xl rounded-xl border border-slate-200 bg-white p-6 space-y-5"
    >
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div>
          <label htmlFor="set-mb" className="block text-xs font-semibold text-[#102746]">
            Max File Size (MB)
          </label>
          <input
            id="set-mb"
            type="number"
            min={1}
            max={100}
            value={settings.maxFileSizeMb}
            onChange={(e) =>
              setSettings((p) => ({ ...p, maxFileSizeMb: Number(e.target.value) || 25 }))
            }
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm"
          />
        </div>
        <div>
          <label htmlFor="set-batch" className="block text-xs font-semibold text-[#102746]">
            Max Files / Upload
          </label>
          <input
            id="set-batch"
            type="number"
            min={1}
            max={20}
            value={settings.maxFilesPerUpload}
            onChange={(e) =>
              setSettings((p) => ({ ...p, maxFilesPerUpload: Number(e.target.value) || 5 }))
            }
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm"
          />
        </div>
        <div>
          <label htmlFor="set-ttl" className="block text-xs font-semibold text-[#102746]">
            Signed URL TTL (sec)
          </label>
          <input
            id="set-ttl"
            type="number"
            min={15}
            max={300}
            value={settings.signedUrlTtlSeconds}
            onChange={(e) =>
              setSettings((p) => ({ ...p, signedUrlTtlSeconds: Number(e.target.value) || 60 }))
            }
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm"
          />
        </div>
      </div>

      <div>
        <span className="block text-xs font-semibold text-[#102746]">Allowed Document Formats</span>
        <div className="mt-2 flex flex-wrap gap-3">
          {(['pdf', 'docx', 'xlsx', 'pptx'] as const).map((fmt) => (
            <label key={fmt} className="inline-flex items-center gap-2 text-xs font-mono uppercase">
              <input
                type="checkbox"
                checked={settings.allowedFormats.includes(fmt)}
                onChange={() => toggleFormat(fmt)}
              />
              <span>{fmt}</span>
            </label>
          ))}
        </div>
      </div>

      <div className="space-y-2 border-t border-slate-100 pt-4 text-xs">
        <label className="flex items-center gap-2">
          <input
            type="checkbox"
            checked={settings.requireEmailVerification}
            onChange={(e) =>
              setSettings((p) => ({ ...p, requireEmailVerification: e.target.checked }))
            }
          />
          <span>Require email verification before accessing protected documents</span>
        </label>
        <label className="flex items-center gap-2">
          <input
            type="checkbox"
            checked={settings.maintenanceMode}
            onChange={(e) => setSettings((p) => ({ ...p, maintenanceMode: e.target.checked }))}
          />
          <span>Maintenance Mode</span>
        </label>
      </div>

      <button
        type="submit"
        disabled={saving}
        className="inline-flex items-center gap-2 rounded-lg bg-[#2563EB] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#1d4ed8] disabled:opacity-60"
      >
        <Save className="h-4 w-4" />
        <span>{saving ? t.common.loading : t.admin.actions.save}</span>
      </button>
    </form>
  );
}
