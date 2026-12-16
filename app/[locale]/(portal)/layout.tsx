'use client';

import React, { use, useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  Bookmark,
  FolderTree,
  History,
  LayoutDashboard,
  Library,
  LogOut,
  Menu,
  Shield,
  Upload,
  UserCircle,
  X,
} from 'lucide-react';
import { getDictionary, normalizeLocale } from '@/src/i18n';
import { canAccessAdminPortal } from '@/src/lib/rbac';
import { useAuth } from '@/components/providers/AuthProvider';
import { LanguageSwitcher } from '@/components/ui/BrandShell';

export default function PortalLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const { locale: raw } = use(params);
  const locale = normalizeLocale(raw);
  const t = getDictionary(locale);
  const pathname = usePathname() || '';
  const router = useRouter();
  const { user, loading, signOut } = useAuth();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  useEffect(() => {
    if (!loading && !user) {
      router.replace(`/${locale}/auth/sign-in`);
    }
  }, [loading, user, locale, router]);

  if (loading || !user) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F4F7FB]">
        <div className="rounded-xl border border-slate-200 bg-white px-6 py-4 text-sm font-medium text-[#102746]">
          {t.common.loading}
        </div>
      </div>
    );
  }

  if (user.accountStatus === 'suspended') {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F4F7FB] px-4">
        <div className="max-w-md rounded-2xl border border-red-200 bg-white p-8 text-center">
          <h1 className="text-xl font-bold text-[#DC2626]">{t.statuses.account.suspended}</h1>
          <p className="mt-2 text-sm text-slate-600">{t.auth.suspendedNotice}</p>
          <button
            type="button"
            onClick={async () => {
              await signOut();
              router.push(`/${locale}/auth/sign-in`);
            }}
            className="mt-5 rounded-lg bg-[#102746] px-4 py-2 text-sm font-semibold text-white"
          >
            {t.nav.signOut}
          </button>
        </div>
      </div>
    );
  }

  const isStaff = canAccessAdminPortal(user.roles);

  const navItems = [
    { href: `/${locale}/dashboard`, label: t.nav.dashboard, icon: LayoutDashboard },
    { href: `/${locale}/library`, label: t.nav.library, icon: Library },
    { href: `/${locale}/categories`, label: t.nav.categories, icon: FolderTree },
    { href: `/${locale}/favorites`, label: t.nav.favorites, icon: Bookmark },
    { href: `/${locale}/history`, label: t.nav.history, icon: History },
    { href: `/${locale}/submit`, label: t.nav.submit, icon: Upload },
    { href: `/${locale}/profile`, label: t.nav.profile, icon: UserCircle },
  ];

  const handleLogout = async () => {
    await signOut();
    router.push(`/${locale}`);
  };

  return (
    <div className="min-h-screen flex bg-[#F4F7FB] text-[#102746]">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:w-[260px] lg:flex-col lg:fixed lg:inset-y-0 border-r border-slate-200 bg-white">
        <div className="flex h-16 items-center px-6 border-b border-slate-100">
          <Link
            href={`/${locale}/dashboard`}
            className="text-xl font-bold tracking-tight text-[#102746]"
            style={{ fontFamily: 'var(--font-jakarta), var(--font-khmer), sans-serif' }}
          >
            EduShare
          </Link>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-5 space-y-1">
          {navItems.map((item) => {
            const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors ${
                  active
                    ? 'bg-[#102746] text-white'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-[#102746]'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span className="truncate">{item.label}</span>
              </Link>
            );
          })}

          {isStaff && (
            <div className="pt-4 mt-4 border-t border-slate-100">
              <Link
                href={`/${locale}/admin`}
                className={`flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-semibold transition-colors ${
                  pathname.startsWith(`/${locale}/admin`)
                    ? 'bg-[#2563EB] text-white'
                    : 'text-[#2563EB] hover:bg-blue-50'
                }`}
              >
                <Shield className="h-4 w-4 shrink-0" />
                <span className="truncate">{t.nav.admin}</span>
              </Link>
            </div>
          )}
        </nav>

        <div className="border-t border-slate-100 p-4">
          <div className="truncate text-sm font-semibold text-[#102746]">{user.fullName}</div>
          <div className="truncate text-xs text-slate-500">
            {t.statuses.role[user.primaryRole]}
          </div>
          <button
            type="button"
            onClick={handleLogout}
            className="mt-3 flex w-full items-center justify-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors"
          >
            <LogOut className="h-3.5 w-3.5" />
            <span>{t.nav.signOut}</span>
          </button>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-900/40"
            onClick={() => setSidebarOpen(false)}
            aria-hidden="true"
          />
          <div className="relative z-10 flex w-72 max-w-[85vw] flex-col bg-white shadow-xl">
            <div className="flex h-16 items-center justify-between px-5 border-b border-slate-100">
              <span className="text-lg font-bold text-[#102746]">EduShare</span>
              <button
                type="button"
                aria-label="Close sidebar"
                onClick={() => setSidebarOpen(false)}
                className="rounded-lg p-2 text-slate-600"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
              {navItems.map((item) => {
                const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
                const Icon = item.icon;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setSidebarOpen(false)}
                    className={`flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium ${
                      active ? 'bg-[#102746] text-white' : 'text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                    <span>{item.label}</span>
                  </Link>
                );
              })}
              {isStaff && (
                <Link
                  href={`/${locale}/admin`}
                  onClick={() => setSidebarOpen(false)}
                  className="mt-3 flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-semibold text-[#2563EB] hover:bg-blue-50"
                >
                  <Shield className="h-4 w-4 shrink-0" />
                  <span>{t.nav.admin}</span>
                </Link>
              )}
            </nav>
            <div className="border-t border-slate-100 p-4">
              <button
                type="button"
                onClick={handleLogout}
                className="flex w-full items-center justify-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span>{t.nav.signOut}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col lg:pl-[260px] min-w-0">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-4 border-b border-slate-200 bg-white/95 backdrop-blur-sm px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              aria-label="Open navigation menu"
              onClick={() => setSidebarOpen(true)}
              className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-slate-200 text-[#102746] lg:hidden"
            >
              <Menu className="h-5 w-5" />
            </button>
            <span className="text-sm font-semibold text-[#102746] truncate">
              {user.fullName}
            </span>
          </div>
          <div className="flex items-center gap-3 shrink-0">
            <LanguageSwitcher locale={locale} />
          </div>
        </header>

        <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-7 sm:px-6 lg:px-8">
          {children}
        </main>
      </div>
    </div>
  );
}
