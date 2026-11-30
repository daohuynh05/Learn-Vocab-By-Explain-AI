'use client';

import Link from 'next/link';
import { ArrowRight, CheckCircle2, Circle, Mic, PenLine, RefreshCw } from 'lucide-react';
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
          `${json.settings?.aiProvider || 'gemini'} · ${json.settings?.aiModel || 'gemini-2.5-flash'}`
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
      <div className="max-w-[820px] mx-auto space-y-5 animate-pulse">
        <div className="h-36 rounded-[20px] bg-[var(--p-surface)]" />
        <div className="h-72 rounded-[20px] bg-[var(--p-surface)]" />
      </div>
    );
  }

  if (!today || !today.words?.length) {
    return (
      <div className="max-w-[560px] mx-auto ts-card p-8 text-center space-y-4">
        <h1 className="text-[24px] font-semibold">Chưa có từ để tạo thử thách hôm nay</h1>
        <p className="text-[16px] text-[var(--c-text)]">
          Thêm vài từ vào kho hoặc nạp một bộ từ mẫu trong Kho từ vựng.
        </p>
        <Link href="/vocab" className="ts-btn ts-btn-primary">
          <span>Đi tới kho từ</span>
          <ArrowRight className="w-4 h-4 m-arrow" aria-hidden="true" />
        </Link>
      </div>
    );
  }

  const words = today.words;
  const hitCount = words.filter((w) => checkWordUsedInText(text, w.term)).length;

  return (
    <div className="max-w-[820px] mx-auto space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 ts-enter">
        <div>
          <p className="font-mono-code text-[13px] text-[var(--p-muted)]">
            {today.challengeDate} · {providerHint}
          </p>
          <h1 className="text-[28px] sm:text-[34px] font-semibold tracking-[-0.03em] mt-1">
            Thử thách {words.length} từ hôm nay.{' '}
            <span className="text-[var(--p-muted)] font-normal">
              Viết hoặc nói để nhớ sâu.
            </span>
          </h1>
        </div>

        <button
          type="button"
          disabled={regenerating}
          onClick={() => void handleRegenerate()}
          className="ts-btn ts-btn-secondary ts-btn-sm self-start"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${regenerating ? 'animate-spin' : ''}`} aria-hidden="true" />
          <span>Đổi bộ từ</span>
        </button>
      </div>

      {/* Live Coverage Checklist */}
      <section className="ts-card p-6 sm:p-8 space-y-5">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="text-[18px] font-medium text-[var(--p-ink)]">
            Bộ từ bắt buộc ({hitCount}/{words.length})
          </h2>
          <span className="text-[14px] font-medium text-[var(--p-accent)]">
            {hitCount === words.length ? 'Đã dùng đủ toàn bộ từ' : 'Tự động đánh dấu khi xuất hiện trong bài'}
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {words.map((w, idx) => {
            const matched = checkWordUsedInText(text, w.term);
            const spanFull = words.length % 2 === 1 && idx === words.length - 1;
            return (
              <div
                key={w.id}
                className={`p-4 rounded-[var(--r-md)] border transition-colors flex items-start justify-between gap-3 ${
                  spanFull ? 'sm:col-span-2' : ''
                } ${
                  matched
                    ? 'border-[var(--s-ok-border)] bg-[var(--s-ok-bg)]'
                    : 'border-[var(--p-hairline)] bg-[var(--p-surface-soft)]'
                }`}
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    {matched ? (
                      <CheckCircle2 className="w-4 h-4 text-[var(--s-ok)] shrink-0" aria-hidden="true" />
                    ) : (
                      <Circle className="w-4 h-4 text-[var(--p-muted)] shrink-0" aria-hidden="true" />
                    )}
                    <span className="font-semibold text-[16px] text-[var(--p-ink)]">{w.term}</span>
                    {w.ipa ? (
                      <span className="font-mono-code text-[12px] text-[var(--p-muted)]">
                        {w.ipa}
                      </span>
                    ) : null}
                  </div>
                  <p className="text-[14px] text-[var(--c-text)] mt-1 pl-6 line-clamp-1">
                    {w.meaningVi || w.meaningEn}
                  </p>
                </div>
                <PronounceButton text={w.term} />
              </div>
            );
          })}
        </div>

        {today.suggestedPrompts.length > 0 ? (
          <div className="ts-panel p-4 border-l-2 border-[var(--p-ink)]">
            <span className="text-[13px] font-medium text-[var(--p-muted)] block mb-1">
              Gợi ý chủ đề
            </span>
            <p className="text-[15px] text-[var(--p-ink)]">{today.suggestedPrompts[0]}</p>
          </div>
        ) : null}
      </section>

      {/* Writing / Speaking Form */}
      <form onSubmit={handleSubmit} className="ts-card p-6 sm:p-8 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div role="tablist" className="inline-flex p-1 rounded-[var(--r-md)] bg-[var(--p-surface)]">
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'writing'}
              onClick={() => setMode('writing')}
              className={`min-h-[38px] px-4 rounded-[var(--r-sm)] text-[14px] font-medium inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                mode === 'writing'
                  ? 'bg-[var(--p-ink)] text-[var(--p-inv-ink)]'
                  : 'text-[var(--p-muted)] hover:text-[var(--p-ink)]'
              }`}
            >
              <PenLine className="w-4 h-4" aria-hidden="true" />
              <span>Viết đoạn văn</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'speaking'}
              onClick={() => setMode('speaking')}
              className={`min-h-[38px] px-4 rounded-[var(--r-sm)] text-[14px] font-medium inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                mode === 'speaking'
                  ? 'bg-[var(--p-ink)] text-[var(--p-inv-ink)]'
                  : 'text-[var(--p-muted)] hover:text-[var(--p-ink)]'
              }`}
            >
              <Mic className="w-4 h-4" aria-hidden="true" />
              <span>Thu âm bài nói</span>
            </button>
          </div>

          <span className="font-mono-code text-[13px] text-[var(--p-muted)]">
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

        <div className="space-y-1.5">
          <label htmlFor="daily-submission-input" className="block text-[14px] font-medium text-[var(--p-ink)]">
            {mode === 'speaking' ? 'Bản ghi lời nói (có thể chỉnh sửa trước khi nộp)' : 'Bài viết tiếng Anh của bạn'}
          </label>
          <textarea
            id="daily-submission-input"
            rows={6}
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder={
              mode === 'speaking'
                ? 'Bấm "Bắt đầu thu âm" phía trên để nói bằng tiếng Anh...'
                : `Viết đoạn văn ngắn 60–150 từ bằng tiếng Anh sử dụng tự nhiên đủ ${words.length} từ trên...`
            }
            className="ts-input w-full p-4 min-h-[168px] leading-relaxed"
          />
        </div>

        {errorMsg ? (
          <p className="text-[14px] font-medium text-[var(--s-err)] bg-[var(--s-err-bg)] border border-[var(--s-err-border)] px-4 py-3 rounded-[var(--r-md)]">
            {errorMsg}
          </p>
        ) : null}

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-1">
          <p className="text-[14px] text-[var(--p-muted)]">
            Lịch gửi 5 từ hằng ngày cài tại{' '}
            <Link href="/settings" className="ts-link">
              Cài đặt Telegram và Webhook
            </Link>
          </p>
          <button type="submit" disabled={submitting} className="ts-btn ts-btn-primary">
            <span>{submitting ? 'AI đang chấm bài...' : 'Nộp bài cho AI chấm'}</span>
            <ArrowRight className="w-4 h-4 m-arrow" aria-hidden="true" />
          </button>
        </div>
      </form>

      {/* AI Evaluation Card */}
      {evaluation ? (
        <section className="ts-card p-6 sm:p-8 space-y-6">
          <div className="flex items-start justify-between gap-4 pb-5 border-b border-[var(--p-hairline)]">
            <div className="space-y-1">
              <span className="font-mono-code text-[13px] text-[var(--p-muted)] block">
                Kết quả chấm · {evaluation.providerUsed}
              </span>
              <h2 className="text-[20px] font-medium text-[var(--p-ink)] leading-snug">
                {evaluation.summaryVi}
              </h2>
            </div>
            <div className="shrink-0 px-4 py-2.5 rounded-[var(--r-md)] bg-[var(--p-ink)] text-[var(--p-inv-ink)] text-center">
              <span className="font-mono-code text-[24px] font-semibold leading-none block">
                {evaluation.overallScore}
              </span>
              <span className="text-[11px] text-[var(--p-inv-muted)]">/100</span>
            </div>
          </div>

          <div className="space-y-3">
            <h3 className="text-[14px] font-medium text-[var(--p-muted)]">
              Đánh giá từng từ mục tiêu
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {evaluation.usedWords.map((u) => (
                <div
                  key={u.term}
                  className={`p-4 rounded-[var(--r-md)] border ${
                    u.used && u.correctContext
                      ? 'border-[var(--s-ok-border)] bg-[var(--s-ok-bg)]'
                      : u.used
                        ? 'border-[var(--s-warn-border)] bg-[var(--s-warn-bg)]'
                        : 'border-[var(--s-err-border)] bg-[var(--s-err-bg)]'
                  }`}
                >
                  <div className="flex items-center justify-between text-[15px] font-semibold text-[var(--p-ink)]">
                    <span>{u.term}</span>
                    <span className="text-[13px] font-medium">
                      {u.used && u.correctContext
                        ? 'Chuẩn'
                        : u.used
                          ? 'Sai ngữ cảnh'
                          : 'Chưa dùng'}
                    </span>
                  </div>
                  <p className="text-[14px] text-[var(--c-text)] mt-1">{u.note}</p>
                </div>
              ))}
            </div>
          </div>

          {evaluation.pronunciationNote ? (
            <div className="ts-panel p-4 border-l-2 border-[var(--p-accent)]">
              <span className="text-[13px] font-medium text-[var(--p-muted)] block mb-1">
                Nhận xét Speaking và phát âm
              </span>
              <p className="text-[15px] text-[var(--p-ink)]">{evaluation.pronunciationNote}</p>
            </div>
          ) : null}

          {evaluation.grammarFeedback.length > 0 ? (
            <div className="space-y-2">
              <h3 className="text-[14px] font-medium text-[var(--p-muted)]">
                Góp ý ngữ pháp và collocation
              </h3>
              <ul className="list-disc list-inside text-[15px] text-[var(--c-text)] space-y-1.5">
                {evaluation.grammarFeedback.map((g, i) => (
                  <li key={i}>{g}</li>
                ))}
              </ul>
            </div>
          ) : null}

          <div className="ts-panel p-5 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[13px] font-medium text-[var(--p-muted)]">
                Phiên bản nâng cấp chuẩn bản xứ
              </span>
              <PronounceButton text={evaluation.improvedVersion} label="Nghe bài mẫu" />
            </div>
            <p className="text-[16px] text-[var(--p-ink)] leading-relaxed">
              {evaluation.improvedVersion}
            </p>
          </div>
        </section>
      ) : null}

      {/* History Hairline Directory */}
      {history.length > 1 ? (
        <section className="ts-card p-6 sm:p-8 space-y-3">
          <h2 className="text-[18px] font-medium text-[var(--p-ink)]">Lịch sử thử thách</h2>
          <div>
            {history.slice(0, 6).map((item) => (
              <div
                key={item.id}
                className="ts-row py-3.5 flex items-center justify-between gap-4 text-[14px]"
              >
                <div className="min-w-0">
                  <span className="font-mono-code font-medium text-[var(--p-ink)]">
                    {item.challengeDate}
                  </span>
                  <span className="text-[var(--p-muted)] ml-3">
                    {item.words?.map((w) => w.term).join(', ')}
                  </span>
                </div>
                <span className="font-mono-code font-medium text-[var(--p-ink)] shrink-0">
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
