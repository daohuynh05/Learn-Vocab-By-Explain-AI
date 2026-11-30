'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  ArrowRight,
  BookOpen,
  Flame,
  LayoutDashboard,
  Library,
  Settings,
} from 'lucide-react';
import type { ReactNode } from 'react';

const NAV_ITEMS = [
  { href: '/', label: 'Tổng quan', mobileLabel: 'Tổng quan', icon: LayoutDashboard },
  { href: '/study', label: 'Phòng học', mobileLabel: 'Phòng học', icon: BookOpen },
  { href: '/daily', label: 'Thử thách 5 từ', mobileLabel: 'Daily 5', icon: Flame },
  { href: '/vocab', label: 'Kho từ', mobileLabel: 'Kho từ', icon: Library },
  { href: '/settings', label: 'Cài đặt', mobileLabel: 'Cài đặt', icon: Settings },
];

export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();

  return (
    <div className="min-h-dvh flex flex-col">
      {/* Fixed opaque hairline header per taste-skill system.md */}
      <header className="sticky top-0 z-30 h-[72px] bg-[var(--p-bg)] border-b border-[var(--p-hairline)] flex items-center">
        <div className="ts-wrap flex items-center justify-between gap-6">
          <a href="#top" className="skip-link">
            Bỏ qua tới nội dung chính
          </a>

          <Link href="/" className="flex items-center gap-3 shrink-0 group">
            {/* Designed geometric brand mark (ring + cobalt node) */}
            <svg
              width="28"
              height="28"
              viewBox="0 0 28 28"
              fill="none"
              aria-hidden="true"
              className="shrink-0"
            >
              <rect width="28" height="28" rx="8" fill="#0b0c0e" />
              <circle cx="12" cy="14" r="5.5" stroke="#eef0f3" strokeWidth="2" />
              <circle cx="20.5" cy="14" r="2.5" fill="#1f2de6" />
            </svg>
            <span className="text-[18px] font-semibold tracking-[-0.03em] text-[var(--p-ink)]">
              ExplainVocab
            </span>
          </Link>

          {/* Desktop Navigation — plain words with drawn underline + 2px active bar */}
          <nav className="hidden md:flex items-center gap-6" aria-label="Điều hướng chính">
            {NAV_ITEMS.map((item) => {
              const active =
                item.href === '/'
                  ? pathname === '/'
                  : pathname.startsWith(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={active ? 'page' : undefined}
                  className="ts-nav-link"
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>

          {/* Single Primary CTA */}
          <Link href="/study" className="ts-btn ts-btn-primary">
            <span className="hidden sm:inline">Ôn tập ngay</span>
            <span className="sm:hidden">Học</span>
            <ArrowRight className="w-4 h-4 m-arrow" aria-hidden="true" />
          </Link>
        </div>
      </header>

      {/* Main Content */}
      <main id="top" className="flex-1 ts-wrap pt-8 sm:pt-10 pb-28 md:pb-16">
        {children}
      </main>

      {/* Mobile Bottom Action Bar (opaque ground + 1px top hairline + 44px tap targets) */}
      <nav
        className="md:hidden fixed bottom-0 inset-x-0 z-30 bg-[var(--p-card)] border-t border-[var(--p-hairline)] px-2 py-1.5"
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
                aria-current={active ? 'page' : undefined}
                className={`min-h-[46px] flex flex-col items-center justify-center rounded-lg text-[11px] font-medium transition-colors ${
                  active
                    ? 'text-[var(--p-accent)]'
                    : 'text-[var(--p-muted)]'
                }`}
              >
                <Icon className="w-4 h-4 mb-1" aria-hidden="true" />
                <span className="truncate max-w-full px-1">{item.mobileLabel}</span>
              </Link>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
