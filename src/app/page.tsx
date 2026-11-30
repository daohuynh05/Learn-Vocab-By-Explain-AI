'use client';

import Link from 'next/link';
import { ArrowRight, Pause, Play, Plus } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import type { DashboardSummary } from '@/lib/types';

const LEVEL_LABELS: Record<1 | 2 | 3 | 4 | 5, { short: string; name: string }> = {
  1: { short: 'Cấp 1', name: 'Mới nạp' },
  2: { short: 'Cấp 2', name: 'Nhớ sơ' },
  3: { short: 'Cấp 3', name: 'Hiểu sâu' },
  4: { short: 'Cấp 4', name: 'Vận dụng' },
  5: { short: 'Cấp 5', name: 'Thành thạo' },
};

const PIPELINE_STEPS = [
  { step: '01', title: 'Lưu 1 chạm', detail: 'iOS Shortcut & Extension' },
  { step: '02', title: 'Thời điểm vàng', detail: 'Thuật toán FSRS' },
  { step: '03', title: 'Explain AI', detail: 'Phản biện Feynman' },
  { step: '04', title: 'Thử thách 5 từ', detail: 'Viết & nói mỗi ngày' },
];

function formatGoldenCountdown(nextIso: string | null, dueCount: number): string {
  if (dueCount > 0) return 'Ngay bây giờ';
  if (!nextIso) return 'Chưa có lịch';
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
  const [diagramPaused, setDiagramPaused] = useState(false);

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
    void loadDashboard();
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
      <div className="space-y-8 animate-pulse">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7 h-64 rounded-[20px] bg-[var(--p-surface)]" />
          <div className="lg:col-span-5 h-64 rounded-[20px] bg-[var(--p-surface)]" />
        </div>
        <div className="h-36 rounded-[20px] bg-[var(--p-surface)]" />
      </div>
    );
  }

  const maxLevelCount = summary
    ? Math.max(1, ...Object.values(summary.levelCounts))
    : 1;

  // Highlight the highest-priority active bar in cobalt (1 accent per visual per taste-skill cards.md)
  const focusLevel = ([1, 2, 3, 4, 5] as const).reduce((best, lv) => {
    const curr = summary?.levelCounts[lv] ?? 0;
    const prev = summary?.levelCounts[best] ?? 0;
    return curr > prev ? lv : best;
  }, 1 as 1 | 2 | 3 | 4 | 5);

  return (
    <div className="space-y-8">
      {/* SECTION 1: Editorial Hero + Live 5-Level FSRS Memory Map */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* Left Hero Column */}
        <div className="lg:col-span-7 flex flex-col justify-between py-2 sm:py-4 space-y-6">
          <div className="space-y-4">
            <p className="ts-enter text-[14px] font-medium text-[var(--p-muted)] flex flex-wrap items-center gap-x-3 gap-y-1">
              <span>
                Chuỗi <strong className="text-[var(--p-ink)] font-semibold">{summary?.profile.streakDays ?? 0} ngày</strong>
              </span>
              <span aria-hidden="true">·</span>
              <span>
                Thời điểm vàng:{' '}
                <strong className="text-[var(--p-ink)] font-semibold">
                  {formatGoldenCountdown(
                    summary?.nextGoldenTime ?? null,
                    summary?.dueCount ?? 0
                  )}
                </strong>
              </span>
              <span aria-hidden="true">·</span>
              <span>{summary?.storageMode === 'supabase' ? 'Supabase Cloud' : 'Local Mode'}</span>
            </p>

            <h1 className="ts-enter text-[34px] sm:text-[44px] leading-[1.08] font-semibold tracking-[-0.04em] text-[var(--p-ink)]">
              {summary && summary.dueCount > 0 ? (
                <>
                  {summary.dueCount} từ đang ở Thời điểm vàng.{' '}
                  <span className="text-[var(--p-muted)] font-normal">
                    Giải thích lại để ghi nhớ sâu.
                  </span>
                </>
              ) : (
                <>
                  Trí nhớ hôm nay đã vững.{' '}
                  <span className="text-[var(--p-muted)] font-normal">
                    Luyện đầu ra với thử thách 5 từ.
                  </span>
                </>
              )}
            </h1>

            <p className="ts-enter-d1 text-[16px] leading-[1.6] text-[var(--c-text)] max-w-[56ch]">
              Thuật toán FSRS chọn đúng thời điểm não sắp quên để ôn tập, kết hợp giải thích
              bằng lời cho AI phản biện sắc thái và đặt câu thực tế.
            </p>
          </div>

          <div className="ts-enter-d2 flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
            <Link href="/study?mode=golden" className="ts-btn ts-btn-primary">
              <span>
                {summary && summary.dueCount > 0
                  ? `Ôn ngay ${summary.dueCount} từ Thời điểm vàng`
                  : 'Mở phiên ôn tập'}
              </span>
              <ArrowRight className="w-4 h-4 m-arrow" aria-hidden="true" />
            </Link>
            <Link href="/study?mode=deep_dive" className="ts-btn ts-btn-secondary">
              <span>Học sâu 3 bước liền mạch</span>
            </Link>
          </div>
        </div>

        {/* Right Column: Mochi-inspired 5-Level Memory Distribution (Architectural Monochrome + 1 Cobalt Accent) */}
        <div className="lg:col-span-5 ts-card p-6 sm:p-8 flex flex-col justify-between gap-6 ts-enter-d1">
          <div className="flex items-start justify-between gap-4">
            <div>
              <h2 className="text-[18px] font-medium text-[var(--p-ink)]">
                Bản đồ trí nhớ 5 cấp độ
              </h2>
              <p className="text-[14px] text-[var(--p-muted)] mt-1">
                {summary?.totalWords ?? 0} từ trong kho · Đã ôn {summary?.todayReviewedCount ?? 0} lượt hôm nay
              </p>
            </div>
            <Link href="/vocab" className="ts-link text-[14px] shrink-0">
              Xem kho từ
            </Link>
          </div>

          <div className="grid grid-cols-5 gap-3 items-end h-44 pt-2">
            {([1, 2, 3, 4, 5] as const).map((level) => {
              const count = summary?.levelCounts[level] ?? 0;
              const pct = count === 0 ? 8 : Math.max(18, Math.round((count / maxLevelCount) * 100));
              const isFocus = level === focusLevel && count > 0;
              return (
                <Link
                  key={level}
                  href={`/vocab?level=${level}`}
                  className="group flex flex-col items-center h-full justify-end gap-2"
                >
                  <span className="font-mono-code text-[14px] font-medium text-[var(--p-ink)]">
                    {count}
                  </span>
                  <div className="w-full max-w-[44px] flex-1 flex items-end">
                    <div
                      className="w-full rounded-t-[8px] transition-opacity duration-150 group-hover:opacity-80"
                      style={{
                        height: `${pct}%`,
                        backgroundColor:
                          count === 0
                            ? 'var(--p-surface)'
                            : isFocus
                              ? 'var(--p-accent)'
                              : 'var(--p-ink)',
                      }}
                    />
                  </div>
                  <div className="text-center leading-tight">
                    <span className="block text-[13px] font-medium text-[var(--p-ink)]">
                      {LEVEL_LABELS[level].short}
                    </span>
                    <span className="block text-[11px] text-[var(--p-muted)] hidden sm:block">
                      {LEVEL_LABELS[level].name}
                    </span>
                  </div>
                </Link>
              );
            })}
          </div>
        </div>
      </section>

      {/* SECTION 2: Quick Capture Strip */}
      <section className="ts-card p-6 sm:p-8">
        <form onSubmit={handleQuickAdd} className="space-y-4">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="text-[18px] font-medium text-[var(--p-ink)]">
              Nạp từ nhanh vào kho
            </h2>
            <Link href="/settings#capture-guide" className="ts-link text-[14px]">
              Kết nối iOS Shortcut và Extension
            </Link>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
            <div className="md:col-span-4 space-y-1.5">
              <label htmlFor="quick-term-input" className="block text-[13px] font-medium text-[var(--p-muted)]">
                Từ hoặc cụm từ tiếng Anh
              </label>
              <input
                id="quick-term-input"
                type="text"
                value={quickTerm}
                onChange={(e) => setQuickTerm(e.target.value)}
                placeholder="VD: streamline, take for granted"
                className="ts-input w-full px-3.5"
              />
            </div>

            <div className="md:col-span-4 space-y-1.5">
              <label htmlFor="quick-context-input" className="block text-[13px] font-medium text-[var(--p-muted)]">
                Câu ngữ cảnh gốc (tùy chọn)
              </label>
              <input
                id="quick-context-input"
                type="text"
                value={quickContext}
                onChange={(e) => setQuickContext(e.target.value)}
                placeholder="Câu chứa từ bạn vừa đọc hoặc nghe"
                className="ts-input w-full px-3.5"
              />
            </div>

            <div className="md:col-span-2 space-y-1.5">
              <label htmlFor="quick-list-select" className="block text-[13px] font-medium text-[var(--p-muted)]">
                Bộ từ
              </label>
              <select
                id="quick-list-select"
                value={selectedListId}
                onChange={(e) => setSelectedListId(e.target.value)}
                className="ts-input w-full px-3"
              >
                {summary?.lists.map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="md:col-span-2">
              <button
                type="submit"
                disabled={savingQuick || !quickTerm.trim()}
                className="ts-btn ts-btn-primary w-full min-h-[48px]"
              >
                <Plus className="w-4 h-4" aria-hidden="true" />
                <span>{savingQuick ? 'Đang lưu' : 'Lưu từ'}</span>
              </button>
            </div>
          </div>

          {quickMsg ? (
            <p
              role="status"
              className="text-[14px] font-medium text-[var(--s-ok)] bg-[var(--s-ok-bg)] border border-[var(--s-ok-border)] px-4 py-2.5 rounded-[var(--r-md)]"
            >
              {quickMsg}
            </p>
          ) : null}
        </form>
      </section>

      {/* SECTION 3: Inverse Dark Daily 5-Word Spotlight + Live Pipeline & Lists Directory */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* Left: Inverse Dark Daily Challenge Card */}
        <div className="lg:col-span-5 ts-card-dark p-6 sm:p-8 flex flex-col justify-between gap-6">
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-2 text-[13px]">
              <span className="text-[var(--p-inv-muted)] font-medium">
                Thử thách hôm nay · {summary?.todayChallenge?.challengeDate || 'Daily 5'}
              </span>
              <span className="font-mono-code text-[13px] text-[var(--p-inv-ink)]">
                {summary?.todayChallenge?.status === 'completed'
                  ? `${summary.todayChallenge.score}/100`
                  : 'Chưa nộp'}
              </span>
            </div>

            <h2 className="text-[24px] leading-[1.2] font-medium tracking-[-0.03em] text-[var(--p-inv-ink)]">
              Viết hoặc nói một đoạn tiếng Anh với {summary?.todayChallenge?.words?.length ?? 5} từ
            </h2>

            {summary?.todayChallenge?.words?.length ? (
              <div className="flex flex-wrap gap-2 pt-1">
                {summary.todayChallenge.words.map((w) => (
                  <span
                    key={w.id}
                    className="px-3 py-1.5 rounded-[var(--r-sm)] bg-[var(--p-inv-surface)] border border-[var(--p-inv-hairline)] text-[14px] font-medium text-[var(--p-inv-ink)]"
                  >
                    {w.term}
                  </span>
                ))}
              </div>
            ) : (
              <p className="text-[15px] text-[var(--p-inv-muted)]">
                Thêm từ vào kho để hệ thống tự chọn 5 từ ưu tiên mỗi ngày.
              </p>
            )}

            <p className="text-[15px] leading-[1.6] text-[var(--p-inv-muted)]">
              AI chấm độ phủ từ, ngữ pháp, phát âm và tự động cộng điểm FSRS cho từng từ dùng
              đúng ngữ cảnh.
            </p>
          </div>

          <Link href="/daily" className="ts-btn ts-btn-inv w-full">
            <span>
              {summary?.todayChallenge?.status === 'completed'
                ? 'Xem kết quả và luyện lại'
                : 'Làm thử thách 5 từ ngay'}
            </span>
            <ArrowRight className="w-4 h-4 m-arrow" aria-hidden="true" />
          </Link>
        </div>

        {/* Right: Pausable Scientific Pipeline Diagram + Clean Hairline Lists Directory */}
        <div className="lg:col-span-7 flex flex-col gap-6">
          {/* Pausable Pipeline Visual (taste-skill cards.md + motion.md) */}
          <div className="ts-card p-6 sm:p-7 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="text-[18px] font-medium text-[var(--p-ink)]">
                  Vòng lặp ghi nhớ chuẩn khoa học
                </h2>
                <p className="text-[14px] text-[var(--p-muted)]">
                  Từ thụ động chuyển thành từ chủ động qua 4 giai đoạn
                </p>
              </div>
              <button
                type="button"
                onClick={() => setDiagramPaused((p) => !p)}
                aria-label={diagramPaused ? 'Tiếp tục chuyển động sơ đồ' : 'Tạm dừng chuyển động sơ đồ'}
                className="w-8 h-8 rounded-full bg-[var(--p-surface-soft)] border border-[var(--p-hairline)] flex items-center justify-center text-[var(--p-ink)] hover:bg-[var(--p-surface)] cursor-pointer shrink-0"
              >
                {diagramPaused ? (
                  <Play className="w-3.5 h-3.5" aria-hidden="true" />
                ) : (
                  <Pause className="w-3.5 h-3.5" aria-hidden="true" />
                )}
              </button>
            </div>

            <div className="space-y-3">
              <div
                className={`h-[3px] w-full rounded-full bg-[var(--p-surface)] ts-pulse-bar ${
                  diagramPaused ? 'ts-pulse-paused' : ''
                }`}
              />
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {PIPELINE_STEPS.map((item) => (
                  <div key={item.step} className="ts-panel p-3">
                    <span className="font-mono-code text-[12px] text-[var(--p-accent)] font-medium block">
                      {item.step}
                    </span>
                    <span className="text-[14px] font-medium text-[var(--p-ink)] block mt-0.5">
                      {item.title}
                    </span>
                    <span className="text-[12px] text-[var(--p-muted)] block mt-0.5">
                      {item.detail}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Hairline Lists Directory */}
          <div className="ts-card p-6 sm:p-7 flex-1 flex flex-col justify-between gap-4">
            <div className="flex items-baseline justify-between gap-2">
              <h2 className="text-[18px] font-medium text-[var(--p-ink)]">
                Bộ từ vựng của bạn
              </h2>
              <Link href="/vocab" className="ts-link text-[14px]">
                Quản lý và nạp bộ mẫu
              </Link>
            </div>

            <div>
              {summary?.lists.map((list) => (
                <Link
                  key={list.id}
                  href={`/vocab?listId=${list.id}`}
                  className="ts-row py-3.5 flex items-center justify-between gap-4 hover:bg-[var(--p-surface-soft)] -mx-3 px-3 rounded-[var(--r-sm)]"
                >
                  <div className="min-w-0">
                    <span className="text-[15px] font-medium text-[var(--p-ink)] block truncate">
                      {list.name}
                    </span>
                    <span className="text-[13px] text-[var(--p-muted)] block truncate">
                      {list.description || 'Bộ từ vựng cá nhân'}
                    </span>
                  </div>
                  <div className="flex items-center gap-3 shrink-0">
                    <span className="font-mono-code text-[14px] text-[var(--p-ink)]">
                      {list.wordCount ?? 0} từ
                    </span>
                    <ArrowRight className="w-4 h-4 text-[var(--p-muted)]" aria-hidden="true" />
                  </div>
                </Link>
              ))}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
