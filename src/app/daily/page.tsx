'use client';

import Link from 'next/link';
import {
  CheckCircle2,
  Circle,
  Flame,
  Mic,
  PenLine,
  RefreshCw,
  Send,
  Sparkles,
} from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { PronounceButton } from '@/components/PronounceButton';
import { VoiceRecorderInput } from '@/components/VoiceRecorderInput';
import type { DailyChallenge, DailyEvaluation } from '@/lib/types';

function checkWordUsedInText(text: string, term: string): boolean {
  const clean = text.toLowerCase();
  const base = term.toLowerCase().trim();
  if (!base) return false;
  if (clean.includes(base)) return true;
  const stem = base.length > 4 ? base.replace(/(e|y)$/, '') : base;
  return new RegExp(`\\b${stem.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\w*`, 'i').test(clean);
}

export default function DailyChallengePage() {
  const [today, setToday] = useState<DailyChallenge | null>(null);
  const [history, setHistory] = useState<DailyChallenge[]>([]);
  const [loading, setLoading] = useState(true);
  const [mode, setMode] = useState<'writing' | 'speaking'>('writing');
  const [text, setText] = useState('');
  const [audio, setAudio] = useState<{ base64: string; mimeType: string } | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [regenerating, setRegenerating] = useState(false);
  const [evaluation, setEvaluation] = useState<DailyEvaluation | null>(null);
  const [errorMsg, setErrorMsg] = useState('');
  const [providerHint, setProviderHint] = useState('');

  const loadDaily = useCallback(async () => {
    try {
      const res = await fetch('/api/daily');
      const json = await res.json();
      if (json.ok) {
        setToday(json.today);
        setHistory(json.history || []);
        setProviderHint(
          `${json.settings?.aiProvider || 'gemini'} (${json.settings?.aiModel || 'gemini-2.5-flash'})`
        );
        if (json.today?.submissionText) {
          setText(json.today.submissionText);
        }
        if (json.today?.aiEvaluation) {
          setEvaluation(json.today.aiEvaluation);
        }
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadDaily();
  }, [loadDaily]);

  const handleRegenerate = async () => {
    setRegenerating(true);
    setErrorMsg('');
    try {
      const res = await fetch('/api/daily', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'regenerate' }),
      });
      const json = await res.json();
      if (json.ok) {
        setToday(json.challenge);
        setEvaluation(null);
        setText('');
        setAudio(null);
      }
    } finally {
      setRegenerating(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!text.trim() && !audio) {
      setErrorMsg('Hãy viết đoạn văn hoặc ghi âm bài nói trước khi nộp.');
      return;
    }
    setSubmitting(true);
    setErrorMsg('');
    try {
      const res = await fetch('/api/daily', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'submit',
          challengeId: today?.id,
          mode,
          submissionText: text,
          audioBase64: mode === 'speaking' ? audio?.base64 : undefined,
          audioMimeType: mode === 'speaking' ? audio?.mimeType : undefined,
        }),
      });
      const json = await res.json();
      if (!json.ok) {
        setErrorMsg(json.error || 'Chấm bài thất bại.');
        return;
      }
      setToday(json.challenge);
      setEvaluation(json.evaluation);
      await loadDaily();
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="max-w-3xl mx-auto space-y-4 animate-pulse">
        <div className="h-32 rounded-2xl bg-[var(--bg-subtle)]" />
        <div className="h-72 rounded-2xl bg-[var(--bg-subtle)]" />
      </div>
    );
  }

  if (!today || !today.words?.length) {
    return (
      <div className="max-w-xl mx-auto surface-card p-8 text-center space-y-4">
        <h1 className="text-xl font-bold">Chưa đủ từ vựng để tạo thử thách hôm nay</h1>
        <p className="text-sm text-[var(--ink-secondary)]">
          Hãy thêm vài từ vào kho hoặc nạp 1 bộ từ mẫu trong Kho từ vựng.
        </p>
        <Link href="/vocab" className="btn-primary px-5 py-2.5 text-sm inline-block">
          Đi tới Kho từ vựng
        </Link>
      </div>
    );
  }

  const words = today.words;
  const hitCount = words.filter((w) => checkWordUsedInText(text, w.term)).length;

  return (
    <div className="max-w-3xl mx-auto space-y-6 animate-soft-in">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--brand-amber)] mb-1">
            <Flame className="w-4 h-4" />
            <span>DAILY CHALLENGE · {today.challengeDate}</span>
          </div>
          <h1 className="text-2xl font-bold text-[var(--ink-primary)]">
            Thử thách {words.length} từ hôm nay
          </h1>
          <p className="text-xs text-[var(--ink-muted)] mt-0.5">
            AI đang dùng: <strong className="text-[var(--ink-primary)]">{providerHint}</strong> · Tự
            động cộng điểm FSRS khi hoàn thành
          </p>
        </div>

        <button
          type="button"
          disabled={regenerating}
          onClick={handleRegenerate}
          className="btn-secondary px-3.5 py-2 text-xs inline-flex items-center gap-1.5 self-start"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${regenerating ? 'animate-spin' : ''}`} />
          <span>Làm mới bộ từ</span>
        </button>
      </div>

      {/* Live Word Coverage Tracker */}
      <section className="surface-card p-5 space-y-3.5">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-sm font-bold text-[var(--ink-primary)]">
            Danh sách từ bắt buộc ({hitCount}/{words.length} đã xuất hiện trong bài)
          </h2>
          <span className="text-xs font-semibold text-[var(--brand-emerald-dark)]">
            {hitCount === words.length ? 'Đủ bộ từ rồi!' : 'Tự động tích xanh khi bạn gõ/nói'}
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {words.map((w) => {
            const matched = checkWordUsedInText(text, w.term);
            return (
              <div
                key={w.id}
                className={`p-3 rounded-xl border transition-all flex items-start justify-between gap-2 ${
                  matched
                    ? 'border-[var(--brand-emerald)] bg-[var(--brand-emerald-soft)]'
                    : 'border-[var(--border-hairline)] bg-[var(--bg-surface)]'
                }`}
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    {matched ? (
                      <CheckCircle2 className="w-4 h-4 text-[var(--brand-emerald)] shrink-0" />
                    ) : (
                      <Circle className="w-4 h-4 text-[var(--ink-muted)] shrink-0" />
                    )}
                    <span className="font-bold text-sm text-[var(--ink-primary)]">{w.term}</span>
                    {w.ipa ? (
                      <span className="font-mono-code text-[11px] text-[var(--ink-muted)]">
                        {w.ipa}
                      </span>
                    ) : null}
                  </div>
                  <p className="text-xs text-[var(--ink-secondary)] mt-1 line-clamp-1 pl-5.5">
                    {w.meaningVi || w.meaningEn}
                  </p>
                </div>
                <PronounceButton text={w.term} />
              </div>
            );
          })}
        </div>

        {today.suggestedPrompts.length > 0 ? (
          <div className="surface-subtle p-3.5 space-y-1.5">
            <span className="text-[11px] font-semibold uppercase tracking-wide text-[var(--ink-muted)]">
              Gợi ý ý tưởng để viết/nói nhanh hơn
            </span>
            <p className="text-xs text-[var(--ink-secondary)] leading-relaxed">
              {today.suggestedPrompts[0]}
            </p>
          </div>
        ) : null}
      </section>

      {/* Submission Form (Writing / Speaking Tabs) */}
      <form onSubmit={handleSubmit} className="surface-card p-6 space-y-4">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div className="inline-flex p-1 rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-hairline)]">
            <button
              type="button"
              onClick={() => setMode('writing')}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition-colors ${
                mode === 'writing'
                  ? 'bg-[var(--bg-surface)] text-[var(--ink-primary)] shadow-xs'
                  : 'text-[var(--ink-secondary)]'
              }`}
            >
              <PenLine className="w-3.5 h-3.5" />
              <span>Viết bài (Writing)</span>
            </button>
            <button
              type="button"
              onClick={() => setMode('speaking')}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition-colors ${
                mode === 'speaking'
                  ? 'bg-[var(--bg-surface)] text-[var(--ink-primary)] shadow-xs'
                  : 'text-[var(--ink-secondary)]'
              }`}
            >
              <Mic className="w-3.5 h-3.5" />
              <span>Nói thu âm (Speaking)</span>
            </button>
          </div>

          <span className="text-xs text-[var(--ink-muted)]">
            {text.trim() ? `${text.trim().split(/\s+/).length} từ` : '0 từ'}
          </span>
        </div>

        {mode === 'speaking' ? (
          <VoiceRecorderInput
            lang="en-US"
            currentText={text}
            onTranscriptChange={setText}
            onAudioCaptured={setAudio}
          />
        ) : null}

        <textarea
          rows={6}
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder={
            mode === 'speaking'
              ? 'Bấm "Bắt đầu thu âm" ở trên để nói bằng tiếng Anh (bạn có thể chỉnh sửa lại transcript tại đây trước khi nộp)...'
              : `Viết một đoạn văn ngắn bằng tiếng Anh (60–150 từ) sử dụng tự nhiên đủ ${words.length} từ trên...`
          }
          className="input-clean w-full p-4 text-sm leading-relaxed"
        />

        {errorMsg ? (
          <p className="text-xs font-medium text-[var(--brand-rose)] bg-[var(--brand-rose-soft)] px-3.5 py-2.5 rounded-xl">
            {errorMsg}
          </p>
        ) : null}

        <div className="flex items-center justify-between gap-3">
          <p className="text-xs text-[var(--ink-muted)]">
            Nhắc học hằng ngày được cài trong{' '}
            <Link href="/settings" className="text-[var(--brand-emerald-dark)] underline">
              Cài đặt Telegram / Webhook
            </Link>
          </p>
          <button
            type="submit"
            disabled={submitting}
            className="btn-primary px-6 py-2.5 text-sm inline-flex items-center gap-2"
          >
            <Send className="w-4 h-4" />
            <span>{submitting ? 'AI đang chấm bài...' : 'Nộp bài & AI chấm điểm'}</span>
          </button>
        </div>
      </form>

      {/* AI Evaluation Result */}
      {evaluation ? (
        <section className="surface-card p-6 space-y-5 animate-soft-in">
          <div className="flex items-center justify-between gap-3 pb-4 border-b border-[var(--border-hairline)]">
            <div>
              <span className="text-xs font-semibold uppercase tracking-wide text-[var(--brand-emerald-dark)] flex items-center gap-1">
                <Sparkles className="w-3.5 h-3.5" />
                <span>Kết quả chấm từ {evaluation.providerUsed}</span>
              </span>
              <h2 className="text-lg font-bold text-[var(--ink-primary)] mt-0.5">
                {evaluation.summaryVi}
              </h2>
            </div>
            <div className="shrink-0 w-16 h-16 rounded-2xl bg-[var(--brand-emerald-soft)] text-[var(--brand-emerald-dark)] flex flex-col items-center justify-center">
              <span className="text-xl font-bold leading-none">{evaluation.overallScore}</span>
              <span className="text-[10px] font-semibold">/100</span>
            </div>
          </div>

          <div className="space-y-2">
            <h3 className="text-xs font-bold uppercase tracking-wide text-[var(--ink-muted)]">
              Kiểm tra từng từ mục tiêu
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {evaluation.usedWords.map((u) => (
                <div
                  key={u.term}
                  className={`p-3 rounded-xl border text-xs ${
                    u.used && u.correctContext
                      ? 'border-emerald-200 bg-[var(--brand-emerald-soft)] text-emerald-950'
                      : u.used
                        ? 'border-amber-200 bg-[var(--brand-amber-soft)] text-amber-950'
                        : 'border-rose-200 bg-[var(--brand-rose-soft)] text-rose-950'
                  }`}
                >
                  <div className="font-bold flex items-center justify-between">
                    <span>{u.term}</span>
                    <span>
                      {u.used && u.correctContext
                        ? 'Chuẩn'
                        : u.used
                          ? 'Sai ngữ cảnh'
                          : 'Chưa dùng'}
                    </span>
                  </div>
                  <p className="mt-1 opacity-90">{u.note}</p>
                </div>
              ))}
            </div>
          </div>

          {evaluation.pronunciationNote ? (
            <div className="p-3.5 rounded-xl bg-[var(--brand-sky-soft)] border border-sky-200 text-xs text-sky-950">
              <strong>Nhận xét Speaking & Phát âm:</strong> {evaluation.pronunciationNote}
            </div>
          ) : null}

          {evaluation.grammarFeedback.length > 0 ? (
            <div className="space-y-1.5">
              <h3 className="text-xs font-bold uppercase tracking-wide text-[var(--ink-muted)]">
                Góp ý ngữ pháp & collocation
              </h3>
              <ul className="list-disc list-inside text-sm text-[var(--ink-secondary)] space-y-1">
                {evaluation.grammarFeedback.map((g, i) => (
                  <li key={i}>{g}</li>
                ))}
              </ul>
            </div>
          ) : null}

          <div className="surface-subtle p-4 space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wide text-[var(--ink-muted)]">
                Phiên bản nâng cấp chuẩn bản xứ
              </span>
              <PronounceButton text={evaluation.improvedVersion} label="Nghe bài mẫu" />
            </div>
            <p className="text-sm text-[var(--ink-primary)] leading-relaxed">
              {evaluation.improvedVersion}
            </p>
          </div>
        </section>
      ) : null}

      {/* Past Challenges History */}
      {history.length > 1 ? (
        <section className="space-y-2.5">
          <h2 className="text-sm font-bold text-[var(--ink-primary)]">Lịch sử thử thách gần đây</h2>
          <div className="space-y-2">
            {history.slice(0, 5).map((item) => (
              <div
                key={item.id}
                className="surface-card p-3.5 flex items-center justify-between gap-3 text-xs"
              >
                <div>
                  <span className="font-bold text-[var(--ink-primary)]">{item.challengeDate}</span>
                  <span className="text-[var(--ink-muted)] ml-2">
                    {item.words?.map((w) => w.term).join(' · ')}
                  </span>
                </div>
                <span
                  className={`px-2.5 py-1 rounded-full font-semibold ${
                    item.status === 'completed'
                      ? 'bg-[var(--brand-emerald-soft)] text-[var(--brand-emerald-dark)]'
                      : 'bg-[var(--bg-subtle)] text-[var(--ink-muted)]'
                  }`}
                >
                  {item.status === 'completed' ? `${item.score ?? 0}/100` : 'Chưa nộp'}
                </span>
              </div>
            ))}
          </div>
        </section>
      ) : null}
    </div>
  );
}
