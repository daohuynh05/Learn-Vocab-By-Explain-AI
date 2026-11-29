'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  BookOpen,
  Flame,
  LayoutDashboard,
  Library,
  Settings,
  Sparkles,
} from 'lucide-react';
import type { ReactNode } from 'react';

const NAV_ITEMS = [
  { href: '/', label: 'Tổng quan', icon: LayoutDashboard },
  { href: '/study', label: 'Học ngay', icon: BookOpen },
  { href: '/daily', label: 'Thử thách 5 từ', icon: Flame },
  { href: '/vocab', label: 'Kho từ vựng', icon: Library },
  { href: '/settings', label: 'Cài đặt', icon: Settings },
];

export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();

  return (
    <div className="min-h-dvh flex flex-col">
      {/* Top Navigation Bar */}
      <header className="sticky top-0 z-30 border-b border-[var(--border-hairline)] bg-[var(--bg-canvas)]/90 backdrop-blur-md">
        <div className="mx-auto max-w-5xl px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <Link href="/" className="flex items-center gap-2.5 group">
            <span className="w-9 h-9 rounded-xl bg-[var(--brand-emerald)] text-white flex items-center justify-center shadow-sm transition-transform group-hover:scale-105">
              <Sparkles className="w-5 h-5" />
            </span>
            <div className="leading-tight">
              <span className="font-bold text-[15px] tracking-tight text-[var(--ink-primary)] block">
                ExplainVocab AI
              </span>
              <span className="text-[11px] font-medium text-[var(--ink-muted)] block">
                FSRS · Feynman · Daily 5
              </span>
            </div>
          </Link>

          {/* Desktop Navigation */}
          <nav className="hidden md:flex items-center gap-1" aria-label="Điều hướng chính">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active =
                item.href === '/'
                  ? pathname === '/'
                  : pathname.startsWith(item.href);

              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-sm font-medium transition-colors ${
                    active
                      ? 'bg-[var(--brand-emerald-soft)] text-[var(--brand-emerald-dark)]'
                      : 'text-[var(--ink-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--ink-primary)]'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </nav>

          <Link
            href="/study"
            className="btn-primary px-3.5 py-2 text-xs sm:text-sm inline-flex items-center gap-1.5"
          >
            <BookOpen className="w-4 h-4" />
            <span className="hidden sm:inline">Ôn Thời điểm vàng</span>
            <span className="sm:hidden">Học</span>
          </Link>
        </div>
      </header>

      {/* Main Content Area */}
      <main className="flex-1 mx-auto w-full max-w-5xl px-4 sm:px-6 pt-6 pb-24 md:pb-12">
        {children}
      </main>

      {/* Mobile Bottom Tab Bar */}
      <nav
        className="md:hidden fixed bottom-0 inset-x-0 z-30 border-t border-[var(--border-hairline)] bg-[var(--bg-surface)]/95 backdrop-blur-md px-2 py-1.5"
        aria-label="Điều hướng di động"
      >
        <div className="grid grid-cols-5 gap-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active =
              item.href === '/'
                ? pathname === '/'
                : pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex flex-col items-center justify-center py-1.5 rounded-xl text-[11px] font-medium transition-colors ${
                  active
                    ? 'text-[var(--brand-emerald-dark)] bg-[var(--brand-emerald-soft)]'
                    : 'text-[var(--ink-muted)]'
                }`}
              >
                <Icon className="w-4 h-4 mb-0.5" />
                <span className="truncate max-w-full px-1">{item.label}</span>
              </Link>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
