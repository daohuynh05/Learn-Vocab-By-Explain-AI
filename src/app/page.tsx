'use client';

import Link from 'next/link';
import {
  ArrowRight,
  BookOpen,
  Clock,
  Flame,
  Layers,
  Plus,
  Sparkles,
  Zap,
} from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import type { DashboardSummary } from '@/lib/types';

const LEVEL_META: Record<
  1 | 2 | 3 | 4 | 5,
  { label: string; desc: string; color: string; bg: string }
> = {
  1: { label: 'Cấp 1', desc: 'Mới nạp', color: '#E11D48', bg: '#FFE4E6' },
  2: { label: 'Cấp 2', desc: 'Nhớ sơ sơ', color: '#D97706', bg: '#FEF3C7' },
  3: { label: 'Cấp 3', desc: 'Hiểu sâu', color: '#0284C7', bg: '#E0F2FE' },
  4: { label: 'Cấp 4', desc: 'Vận dụng', color: '#0D9488', bg: '#CCFBF1' },
  5: { label: 'Cấp 5', desc: 'Thành thạo', color: '#059669', bg: '#D1FAE5' },
};

function formatGoldenCountdown(nextIso: string | null, dueCount: number): string {
  if (dueCount > 0) return 'Ngay bây giờ';
  if (!nextIso) return 'Chưa có từ';
  const diffMs = new Date(nextIso).getTime() - Date.now();
  if (diffMs <= 0) return 'Ngay bây giờ';
  const mins = Math.round(diffMs / 60000);
  if (mins < 60) return `Sau ${mins} phút`;
  const hours = Math.round(mins / 60);
  if (hours < 24) return `Sau ${hours} giờ`;
  return `Sau ${Math.round(hours / 24)} ngày`;
}

export default function DashboardPage() {
  const [summary, setSummary] = useState<DashboardSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [quickTerm, setQuickTerm] = useState('');
  const [quickContext, setQuickContext] = useState('');
  const [selectedListId, setSelectedListId] = useState('');
  const [savingQuick, setSavingQuick] = useState(false);
  const [quickMsg, setQuickMsg] = useState('');

  const loadDashboard = useCallback(async () => {
    try {
      const res = await fetch('/api/dashboard');
      const json = await res.json();
      if (json.ok) {
        setSummary(json.data);
        if (!selectedListId && json.data.lists?.length) {
          const def = json.data.lists.find((l: { isDefault: boolean }) => l.isDefault);
          setSelectedListId(def?.id || json.data.lists[0].id);
        }
      }
    } finally {
      setLoading(false);
    }
  }, [selectedListId]);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  const handleQuickAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!quickTerm.trim()) return;
    setSavingQuick(true);
    setQuickMsg('');
    try {
      const res = await fetch('/api/words', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          term: quickTerm.trim(),
          context: quickContext.trim(),
          listId: selectedListId || undefined,
          source: 'manual',
        }),
      });
      const json = await res.json();
      if (json.ok) {
        setQuickMsg(
          `${json.duplicated ? 'Đã cập nhật' : 'Đã lưu'} "${json.word.term}"${json.word.meaningVi ? ` — ${json.word.meaningVi}` : ''}`
        );
        setQuickTerm('');
        setQuickContext('');
        await loadDashboard();
      } else {
        setQuickMsg(json.error || 'Không thể lưu từ.');
      }
    } finally {
      setSavingQuick(false);
    }
  };

  if (loading) {
    return (
      <div className="space-y-5 animate-pulse">
        <div className="h-36 rounded-2xl bg-[var(--bg-subtle)]" />
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="h-56 md:col-span-2 rounded-2xl bg-[var(--bg-subtle)]" />
          <div className="h-56 rounded-2xl bg-[var(--bg-subtle)]" />
        </div>
      </div>
    );
  }

  const maxLevelCount = summary
    ? Math.max(1, ...Object.values(summary.levelCounts))
    : 1;

  return (
    <div className="space-y-6 animate-soft-in">
      {/* Top Greeting & Golden Time Hero */}
      <section className="surface-card p-6 sm:p-7 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
        <div className="space-y-2.5 max-w-xl">
          <div className="flex flex-wrap items-center gap-2 text-xs font-medium">
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[var(--brand-amber-soft)] text-[var(--brand-amber)] border border-amber-200/70">
              <Flame className="w-3.5 h-3.5" />
              <span>Chuỗi {summary?.profile.streakDays ?? 0} ngày</span>
            </span>
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[var(--bg-subtle)] text-[var(--ink-secondary)]">
              <Clock className="w-3.5 h-3.5" />
              <span>
                Thời điểm vàng:{' '}
                <strong className="text-[var(--ink-primary)]">
                  {formatGoldenCountdown(
                    summary?.nextGoldenTime ?? null,
                    summary?.dueCount ?? 0
                  )}
                </strong>
              </span>
            </span>
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[var(--brand-emerald-soft)] text-[var(--brand-emerald-dark)]">
              {summary?.storageMode === 'supabase' ? 'Supabase Cloud' : 'Local Demo Mode'}
            </span>
          </div>

          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[var(--ink-primary)]">
            {summary && summary.dueCount > 0
              ? `Có ${summary.dueCount} từ đang ở Thời điểm vàng`
              : 'Hôm nay não bạn đang rất vững!'}
          </h1>
          <p className="text-sm text-[var(--ink-secondary)] leading-relaxed">
            Ôn đúng lúc sắp quên theo thuật toán FSRS, giải thích lại bằng lời để AI phản biện
            sắc thái, và luyện đầu ra với thử thách 5 từ mỗi ngày.
          </p>
        </div>

        <div className="flex flex-col sm:flex-row lg:flex-col gap-2.5 shrink-0">
          <Link
            href="/study?mode=golden"
            className="btn-primary px-5 py-3 text-sm inline-flex items-center justify-center gap-2"
          >
            <BookOpen className="w-4 h-4" />
            <span>
              {summary && summary.dueCount > 0
                ? `Ôn ngay ${summary.dueCount} từ Thời điểm vàng`
                : 'Vào phiên ôn tập ngay'}
            </span>
          </Link>
          <Link
            href="/study?mode=deep_dive"
            className="btn-secondary px-5 py-2.5 text-sm inline-flex items-center justify-center gap-2"
          >
            <Zap className="w-4 h-4 text-[var(--brand-amber)]" />
            <span>Học sâu 3 bước liền mạch</span>
          </Link>
        </div>
      </section>

      {/* Quick Capture Bar */}
      <section className="surface-card p-5">
        <form onSubmit={handleQuickAdd} className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-semibold text-[var(--ink-primary)] flex items-center gap-1.5">
              <Plus className="w-4 h-4 text-[var(--brand-emerald)]" />
              <span>Nạp từ nhanh (tự động AI điền IPA, nghĩa & collocations)</span>
            </h2>
            <Link
              href="/settings#capture-guide"
              className="text-xs font-medium text-[var(--brand-emerald-dark)] hover:underline"
            >
              Cài iOS Shortcut & Extension →
            </Link>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
            <input
              id="quick-term-input"
              type="text"
              value={quickTerm}
              onChange={(e) => setQuickTerm(e.target.value)}
              placeholder="Nhập từ hoặc cụm từ tiếng Anh (VD: streamline, take for granted)..."
              className="input-clean sm:col-span-4 px-3.5 py-2.5 text-sm"
            />
            <input
              id="quick-context-input"
              type="text"
              value={quickContext}
              onChange={(e) => setQuickContext(e.target.value)}
              placeholder="Câu ngữ cảnh bạn gặp (tùy chọn — giúp nhớ sâu hơn)..."
              className="input-clean sm:col-span-4 px-3.5 py-2.5 text-sm"
            />
            <select
              value={selectedListId}
              onChange={(e) => setSelectedListId(e.target.value)}
              className="input-clean sm:col-span-2 px-3 py-2.5 text-sm"
              aria-label="Chọn bộ từ"
            >
              {summary?.lists.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.name}
                </option>
              ))}
            </select>
            <button
              type="submit"
              disabled={savingQuick || !quickTerm.trim()}
              className="btn-primary sm:col-span-2 px-4 py-2.5 text-sm inline-flex items-center justify-center gap-1.5"
            >
              <Sparkles className="w-4 h-4" />
              <span>{savingQuick ? 'Đang lưu...' : 'Lưu từ'}</span>
            </button>
          </div>

          {quickMsg ? (
            <p className="text-xs font-medium text-[var(--brand-emerald-dark)] bg-[var(--brand-emerald-soft)] px-3 py-2 rounded-lg">
              {quickMsg}
            </p>
          ) : null}
        </form>
      </section>

      {/* Main Grid: Mochi 5-Level Mastery Chart + Daily 5-Word Challenge */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* 5-Level Mastery Bar Chart (Mochi Vocab inspired) */}
        <section className="surface-card p-6 lg:col-span-7 flex flex-col justify-between gap-5">
          <div className="flex items-start justify-between gap-4">
            <div>
              <h2 className="text-base font-bold text-[var(--ink-primary)]">
                Bản đồ trí nhớ 5 cấp độ
              </h2>
              <p className="text-xs text-[var(--ink-muted)] mt-0.5">
                Tổng cộng <strong className="text-[var(--ink-primary)]">{summary?.totalWords ?? 0}</strong> từ · Hôm nay đã ôn{' '}
                <strong className="text-[var(--ink-primary)]">{summary?.todayReviewedCount ?? 0}</strong> lượt
              </p>
            </div>
            <Link
              href="/vocab"
              className="text-xs font-medium text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] inline-flex items-center gap-1"
            >
              <span>Xem kho từ</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          <div className="grid grid-cols-5 gap-3 items-end pt-4 h-52">
            {([1, 2, 3, 4, 5] as const).map((level) => {
              const count = summary?.levelCounts[level] ?? 0;
              const pct = Math.max(14, Math.round((count / maxLevelCount) * 100));
              const meta = LEVEL_META[level];
              return (
                <Link
                  key={level}
                  href={`/vocab?level=${level}`}
                  className="group flex flex-col items-center h-full justify-end gap-2"
                >
                  <span className="text-sm font-bold text-[var(--ink-primary)]">
                    {count}
                  </span>
                  <div className="w-full max-w-[56px] flex-1 flex items-end">
                    <div
                      className="w-full rounded-t-xl transition-all duration-300 group-hover:brightness-95"
                      style={{
                        height: `${count === 0 ? 10 : pct}%`,
                        backgroundColor: count === 0 ? '#ECEAE2' : meta.color,
                      }}
                    />
                  </div>
                  <div className="text-center leading-tight">
                    <span className="block text-xs font-semibold text-[var(--ink-primary)]">
                      {meta.label}
                    </span>
                    <span className="block text-[10px] text-[var(--ink-muted)] hidden sm:block">
                      {meta.desc}
                    </span>
                  </div>
                </Link>
              );
            })}
          </div>
        </section>

        {/* Daily 5-Word Challenge Preview */}
        <section className="surface-card p-6 lg:col-span-5 flex flex-col justify-between gap-4">
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-[var(--brand-amber)]">
                <Flame className="w-4 h-4" />
                Thử thách hôm nay
              </span>
              {summary?.todayChallenge?.status === 'completed' ? (
                <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-[var(--brand-emerald-soft)] text-[var(--brand-emerald-dark)]">
                  Đã xong · {summary.todayChallenge.score}/100
                </span>
              ) : (
                <span className="px-2.5 py-0.5 rounded-full text-xs font-medium bg-[var(--brand-amber-soft)] text-[var(--brand-amber)]">
                  Chưa nộp bài
                </span>
              )}
            </div>

            <h2 className="text-base font-bold text-[var(--ink-primary)]">
              Viết đoạn văn hoặc Nói với {summary?.todayChallenge?.words?.length ?? 5} từ
            </h2>

            {summary?.todayChallenge?.words?.length ? (
              <div className="flex flex-wrap gap-2 pt-1">
                {summary.todayChallenge.words.map((w) => (
                  <span
                    key={w.id}
                    className="px-2.5 py-1 rounded-lg bg-[var(--bg-subtle)] border border-[var(--border-hairline)] text-xs font-semibold text-[var(--ink-primary)]"
                  >
                    {w.term}
                  </span>
                ))}
              </div>
            ) : (
              <p className="text-xs text-[var(--ink-muted)]">
                Thêm từ vào kho để hệ thống tự chọn 5 từ ưu tiên mỗi ngày.
              </p>
            )}

            <p className="text-xs text-[var(--ink-secondary)] leading-relaxed">
              Hoàn thành thử thách sẽ tự động tăng điểm ghi nhớ FSRS cho tất cả các từ dùng đúng
              ngữ cảnh và giữ chuỗi Streak.
            </p>
          </div>

          <Link
            href="/daily"
            className="btn-amber w-full py-2.5 px-4 text-sm inline-flex items-center justify-center gap-2"
          >
            <span>
              {summary?.todayChallenge?.status === 'completed'
                ? 'Xem kết quả & Luyện lại'
                : 'Làm thử thách 5 từ ngay'}
            </span>
            <ArrowRight className="w-4 h-4" />
          </Link>
        </section>
      </div>

      {/* Lists / Decks Summary */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-bold text-[var(--ink-primary)] flex items-center gap-1.5">
            <Layers className="w-4 h-4 text-[var(--brand-emerald)]" />
            <span>Bộ từ vựng của bạn (Tương thích Auto_Vocab_Study4)</span>
          </h2>
          <Link
            href="/vocab"
            className="text-xs font-medium text-[var(--brand-emerald-dark)] hover:underline"
          >
            Quản lý & Nạp bộ từ mẫu →
          </Link>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3.5">
          {summary?.lists.map((list) => (
            <Link
              key={list.id}
              href={`/vocab?listId=${list.id}`}
              className="surface-card p-4 hover:border-[var(--border-strong)] transition-colors flex items-start justify-between gap-3"
            >
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span
                    className="w-2.5 h-2.5 rounded-full shrink-0"
                    style={{ backgroundColor: list.color || '#059669' }}
                  />
                  <h3 className="font-semibold text-sm text-[var(--ink-primary)] truncate">
                    {list.name}
                  </h3>
                </div>
                <p className="text-xs text-[var(--ink-muted)] mt-1 line-clamp-2">
                  {list.description || 'Bộ từ vựng cá nhân'}
                </p>
              </div>
              <span className="shrink-0 text-xs font-bold px-2.5 py-1 rounded-lg bg-[var(--bg-subtle)] text-[var(--ink-primary)]">
                {list.wordCount ?? 0} từ
              </span>
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}
