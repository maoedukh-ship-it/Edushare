'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { toast } from 'sonner';
import { getDictionary, type Locale } from '@/src/i18n';
import type { RoleCode } from '@/src/lib/rbac';
import { useAuth } from '@/components/providers/AuthProvider';

interface AdminUserRow {
  id: string;
  email: string;
  fullName: string;
  accountStatus: 'active' | 'suspended';
  emailVerified: boolean;
  primaryRole: RoleCode;
  createdAt: string;
}

export function AdminUsersTab({ locale }: { locale: Locale }) {
  const t = getDictionary(locale);
  const { user: currentUser, apiFetch } = useAuth();
  const [users, setUsers] = useState<AdminUserRow[]>([]);
  const [loading, setLoading] = useState(true);

  const isSuperAdmin = Boolean(currentUser?.roles.includes('super_admin'));

  const load = useCallback(async () => {
    setLoading(true);
    const res = await apiFetch('/api/admin/users');
    if (res.ok) {
      const json = (await res.json()) as { users: AdminUserRow[] };
      setUsers(json.users);
    }
    setLoading(false);
  }, [apiFetch]);

  useEffect(() => {
    void load();
  }, [load]);

  const updateUser = async (id: string, patch: { accountStatus?: string; roleCode?: string }) => {
    const res = await apiFetch(`/api/admin/users/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(patch),
    });
    const json = (await res.json()) as { error?: string };
    if (!res.ok) {
      toast.error(json.error || t.common.errorGeneric);
      return;
    }
    toast.success('User account updated');
    await load();
  };

  if (loading) {
    return <div className="h-56 rounded-xl border border-slate-200 bg-white animate-pulse" />;
  }

  return (
    <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
      <div className="overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-slate-200 bg-[#F4F7FB] text-xs font-semibold text-slate-600">
            <tr>
              <th className="px-4 py-3">User</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3">Role</th>
              <th className="px-4 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {users.map((u) => (
              <tr key={u.id}>
                <td className="px-4 py-3">
                  <p className="font-medium text-[#102746]">{u.fullName}</p>
                  <p className="font-mono text-xs text-slate-500">{u.email}</p>
                </td>
                <td className="px-4 py-3 text-xs font-semibold">
                  <span
                    className={
                      u.accountStatus === 'suspended' ? 'text-[#DC2626]' : 'text-[#16A36A]'
                    }
                  >
                    {t.statuses.account[u.accountStatus]}
                  </span>
                </td>
                <td className="px-4 py-3">
                  <select
                    aria-label={`Role for ${u.email}`}
                    value={u.primaryRole}
                    disabled={u.id === currentUser?.id}
                    onChange={(e) => updateUser(u.id, { roleCode: e.target.value })}
                    className="rounded-md border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-[#102746] disabled:bg-slate-50"
                  >
                    <option value="member">{t.statuses.role.member}</option>
                    <option value="moderator">{t.statuses.role.moderator}</option>
                    {isSuperAdmin && <option value="admin">{t.statuses.role.admin}</option>}
                    {isSuperAdmin && (
                      <option value="super_admin">{t.statuses.role.super_admin}</option>
                    )}
                  </select>
                </td>
                <td className="px-4 py-3 text-right">
                  {u.id !== currentUser?.id && (
                    <button
                      type="button"
                      onClick={() =>
                        updateUser(u.id, {
                          accountStatus: u.accountStatus === 'active' ? 'suspended' : 'active',
                        })
                      }
                      className={`rounded-md border px-3 py-1 text-xs font-semibold ${
                        u.accountStatus === 'active'
                          ? 'border-red-200 text-[#DC2626] hover:bg-red-50'
                          : 'border-emerald-200 text-[#16A36A] hover:bg-emerald-50'
                      }`}
                    >
                      {u.accountStatus === 'active'
                        ? t.admin.actions.suspend
                        : t.admin.actions.activate}
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
