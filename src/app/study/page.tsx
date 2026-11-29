'use client';

import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import {
  ArrowRight,
  Brain,
  CheckCircle2,
  Eye,
  Keyboard,
  MessageSquareText,
  PenTool,
  RotateCcw,
  Sparkles,
  Zap,
} from 'lucide-react';
import { Suspense, useCallback, useEffect, useMemo, useState } from 'react';
import { PronounceButton } from '@/components/PronounceButton';
import { VoiceRecorderInput } from '@/components/VoiceRecorderInput';
import type { ExplainEvalOutput, SentenceEvalOutput } from '@/lib/ai/types';
import type { StudyStage, VocabWord } from '@/lib/types';

interface QueueItem {
  word: VocabWord;
  recommendedStage: StudyStage;
  intervalPreviews: Record<1 | 2 | 3 | 4, string>;
  isDue: boolean;
}

type ActiveStep = 'flashcard' | 'typing' | 'explain' | 'sentence';

function escapeRegex(s: string) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function makeCloze(sentence: string, term: string): string {
  if (!sentence) return '';
  const regex = new RegExp(`\\b${escapeRegex(term)}\\w*`, 'gi');
  return sentence.replace(regex, '______');
}

function StudyRoomContent() {
  const searchParams = useSearchParams();
  const initialMode = searchParams.get('mode') === 'deep_dive' ? 'deep_dive' : 'golden';

  const [mode, setMode] = useState<'golden' | 'deep_dive'>(initialMode);
  const [queue, setQueue] = useState<QueueItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [completedCount, setCompletedCount] = useState(0);

  // Step state per word
  const [step, setStep] = useState<ActiveStep>('flashcard');
  const [flipped, setFlipped] = useState(false);

  // Typing recall state
  const [typedWord, setTypedWord] = useState('');
  const [typingResult, setTypingResult] = useState<'idle' | 'correct' | 'wrong'>('idle');

  // Explain-to-AI state
  const [explanation, setExplanation] = useState('');
  const [explainAudio, setExplainAudio] = useState<{ base64: string; mimeType: string } | null>(null);
  const [explainLoading, setExplainLoading] = useState(false);
  const [explainEval, setExplainEval] = useState<ExplainEvalOutput | null>(null);
  const [followUpAnswer, setFollowUpAnswer] = useState('');
  const [usedFollowUp, setUsedFollowUp] = useState(false);

  // Sentence building state
  const [sentenceText, setSentenceText] = useState('');
  const [sentenceLoading, setSentenceLoading] = useState(false);
  const [sentenceEval, setSentenceEval] = useState<SentenceEvalOutput | null>(null);

  // Review submission state
  const [suggestedRating, setSuggestedRating] = useState<1 | 2 | 3 | 4 | null>(null);
  const [submittingReview, setSubmittingReview] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const resetCardState = useCallback((item?: QueueItem, activeMode?: 'golden' | 'deep_dive') => {
    setFlipped(false);
    setTypedWord('');
    setTypingResult('idle');
    setExplanation('');
    setExplainAudio(null);
    setExplainEval(null);
    setFollowUpAnswer('');
    setUsedFollowUp(false);
    setSentenceText('');
    setSentenceEval(null);
    setSuggestedRating(null);
    setErrorMsg('');

    if (!item) return;
    if ((activeMode || mode) === 'deep_dive') {
      setStep('flashcard');
      return;
    }
    if (item.recommendedStage === 'explain_ai') setStep('explain');
    else if (item.recommendedStage === 'sentence') setStep('sentence');
    else setStep('flashcard');
  }, [mode]);

  const loadQueue = useCallback(
    async (targetMode: 'golden' | 'deep_dive') => {
      try {
        const res = await fetch(`/api/study/queue?mode=${targetMode}`);
        const json = await res.json();
        if (json.ok) {
          setCurrentIndex(0);
          setCompletedCount(0);
          setQueue(json.queue || []);
          resetCardState(json.queue?.[0], targetMode);
        }
      } finally {
        setLoading(false);
      }
    },
    [resetCardState]
  );

  useEffect(() => {
    void loadQueue(mode);
  }, [mode, loadQueue]);

  const currentItem = queue[currentIndex];
  const bonusWord = useMemo(() => {
    if (queue.length < 2) return '';
    return queue[(currentIndex + 1) % queue.length]?.word.term || '';
  }, [queue, currentIndex]);

  const handleCheckTyping = (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentItem) return;
    const ok =
      typedWord.trim().toLowerCase() === currentItem.word.term.trim().toLowerCase();
    setTypingResult(ok ? 'correct' : 'wrong');
    setSuggestedRating(ok ? 3 : 1);
  };

  const handleEvaluateExplain = async (isFollowUp = false) => {
    if (!currentItem) return;
    const textToSend = isFollowUp ? followUpAnswer : explanation;
    if (!textToSend.trim() && !explainAudio) {
      setErrorMsg('Hãy nhập hoặc nói lời giải thích trước khi gửi AI.');
      return;
    }
    setErrorMsg('');
    setExplainLoading(true);
    try {
      const res = await fetch('/api/study/evaluate-explain', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          wordId: currentItem.word.id,
          userExplanation: textToSend,
          followUpTurn: isFollowUp,
          previousFeedback: isFollowUp ? explainEval?.feedbackVi : undefined,
          audioBase64: !isFollowUp ? explainAudio?.base64 : undefined,
          audioMimeType: !isFollowUp ? explainAudio?.mimeType : undefined,
        }),
      });
      const json = await res.json();
      if (!json.ok) {
        setErrorMsg(json.error || 'Lỗi chấm giải thích.');
        return;
      }
      setExplainEval(json.evaluation);
      setSuggestedRating(json.suggestedRating);
      if (isFollowUp) setUsedFollowUp(true);
    } finally {
      setExplainLoading(false);
    }
  };

  const handleEvaluateSentence = async () => {
    if (!currentItem || !sentenceText.trim()) return;
    setErrorMsg('');
    setSentenceLoading(true);
    try {
      const res = await fetch('/api/study/evaluate-sentence', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          wordId: currentItem.word.id,
          userSentence: sentenceText,
          bonusWord: bonusWord || undefined,
        }),
      });
      const json = await res.json();
      if (!json.ok) {
        setErrorMsg(json.error || 'Lỗi chấm câu.');
        return;
      }
      setSentenceEval(json.evaluation);
      setSuggestedRating(json.suggestedRating);
    } finally {
      setSentenceLoading(false);
    }
  };

  const handleCommitReview = async (rating: 1 | 2 | 3 | 4) => {
    if (!currentItem) return;
    setSubmittingReview(true);
    try {
      const stageMap: Record<ActiveStep, StudyStage> = {
        flashcard: 'flashcard_recall',
        typing: 'flashcard_recall',
        explain: 'explain_ai',
        sentence: 'sentence',
      };
      const userResponse =
        step === 'explain'
          ? explanation
          : step === 'sentence'
            ? sentenceText
            : typedWord;
      const aiFeedback =
        step === 'explain'
          ? (explainEval as unknown as Record<string, unknown> | null)
          : step === 'sentence'
            ? (sentenceEval as unknown as Record<string, unknown> | null)
            : null;

      await fetch('/api/study/review', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          wordId: currentItem.word.id,
          stage: stageMap[step],
          rating,
          userResponse,
          aiFeedback,
        }),
      });

      const nextIdx = currentIndex + 1;
      setCompletedCount((c) => c + 1);
      if (nextIdx < queue.length) {
        setCurrentIndex(nextIdx);
        resetCardState(queue[nextIdx], mode);
      } else {
        setCurrentIndex(nextIdx);
      }
    } finally {
      setSubmittingReview(false);
    }
  };

  if (loading) {
    return (
      <div className="max-w-3xl mx-auto space-y-4 animate-pulse">
        <div className="h-14 rounded-2xl bg-[var(--bg-subtle)]" />
        <div className="h-96 rounded-2xl bg-[var(--bg-subtle)]" />
      </div>
    );
  }

  if (queue.length === 0) {
    return (
      <div className="max-w-xl mx-auto surface-card p-8 text-center space-y-4">
        <h1 className="text-xl font-bold">Kho từ vựng của bạn đang trống</h1>
        <p className="text-sm text-[var(--ink-secondary)]">
          Hãy nạp 1 bộ từ mẫu khởi động nhanh hoặc thêm từ vựng mới để bắt đầu học theo FSRS.
        </p>
        <Link href="/vocab" className="btn-primary px-5 py-2.5 text-sm inline-flex items-center gap-2">
          <span>Mở Kho từ vựng</span>
          <ArrowRight className="w-4 h-4" />
        </Link>
      </div>
    );
  }

  if (!currentItem) {
    return (
      <div className="max-w-xl mx-auto surface-card p-8 text-center space-y-5 animate-soft-in">
        <div className="w-14 h-14 rounded-2xl bg-[var(--brand-emerald-soft)] text-[var(--brand-emerald)] mx-auto flex items-center justify-center">
          <CheckCircle2 className="w-8 h-8" />
        </div>
        <div className="space-y-1.5">
          <h1 className="text-2xl font-bold text-[var(--ink-primary)]">
            Hoàn thành phiên học!
          </h1>
          <p className="text-sm text-[var(--ink-secondary)]">
            Bạn vừa ôn xong <strong>{completedCount} từ</strong>. Lịch Thời điểm vàng FSRS và chuỗi
            Streak đã được cập nhật tự động.
          </p>
        </div>
        <div className="flex flex-wrap justify-center gap-3 pt-2">
          <Link href="/daily" className="btn-amber px-5 py-2.5 text-sm inline-flex items-center gap-2">
            <span>Làm thử thách 5 từ hôm nay</span>
            <ArrowRight className="w-4 h-4" />
          </Link>
          <button
            type="button"
            onClick={() => loadQueue(mode)}
            className="btn-secondary px-4 py-2.5 text-sm inline-flex items-center gap-1.5"
          >
            <RotateCcw className="w-4 h-4" />
            <span>Học thêm phiên nữa</span>
          </button>
        </div>
      </div>
    );
  }

  const { word } = currentItem;
  const progressPct = Math.round(((currentIndex + 1) / queue.length) * 100);

  return (
    <div className="max-w-3xl mx-auto space-y-5 animate-soft-in">
      {/* Header & Mode Switch */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-[var(--ink-primary)]">Phòng học khoa học</h1>
          <p className="text-xs text-[var(--ink-muted)]">
            Từ {currentIndex + 1}/{queue.length} · Cấp độ trí nhớ {word.masteryLevel}/5
            {word.listName ? ` · Bộ "${word.listName}"` : ''}
          </p>
        </div>

        <div className="inline-flex p-1 rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-hairline)] self-start">
          <button
            type="button"
            onClick={() => setMode('golden')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors inline-flex items-center gap-1.5 ${
              mode === 'golden'
                ? 'bg-[var(--bg-surface)] text-[var(--brand-emerald-dark)] shadow-xs'
                : 'text-[var(--ink-secondary)]'
            }`}
          >
            <Brain className="w-3.5 h-3.5" />
            <span>Phân tầng FSRS</span>
          </button>
          <button
            type="button"
            onClick={() => setMode('deep_dive')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors inline-flex items-center gap-1.5 ${
              mode === 'deep_dive'
                ? 'bg-[var(--bg-surface)] text-[var(--brand-amber)] shadow-xs'
                : 'text-[var(--ink-secondary)]'
            }`}
          >
            <Zap className="w-3.5 h-3.5" />
            <span>Học sâu 3 bước</span>
          </button>
        </div>
      </div>

      {/* Progress bar */}
      <div className="h-2 w-full rounded-full bg-[var(--bg-subtle)] overflow-hidden">
        <div
          className="h-full bg-[var(--brand-emerald)] transition-all duration-300"
          style={{ width: `${progressPct}%` }}
        />
      </div>

      {/* Stage Switcher Pills */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        {[
          { id: 'flashcard' as const, label: '1. Flashcard', icon: Eye },
          { id: 'typing' as const, label: '2. Gõ lại từ', icon: Keyboard },
          { id: 'explain' as const, label: '3. Explain AI', icon: MessageSquareText },
          { id: 'sentence' as const, label: '4. Đặt câu', icon: PenTool },
        ].map((tab) => {
          const Icon = tab.icon;
          const active = step === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setStep(tab.id)}
              className={`px-3 py-2 rounded-xl text-xs font-semibold border transition-colors inline-flex items-center justify-center gap-1.5 ${
                active
                  ? 'border-[var(--brand-emerald)] bg-[var(--brand-emerald-soft)] text-[var(--brand-emerald-dark)]'
                  : 'border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--ink-secondary)] hover:bg-[var(--bg-subtle)]'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* Active Study Stage Card */}
      <div className="surface-card p-6 sm:p-7 space-y-5">
        {/* STEP 1: FLASHCARD */}
        {step === 'flashcard' ? (
          <div className="space-y-5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-3xl font-bold tracking-tight text-[var(--ink-primary)]">
                    {word.term}
                  </span>
                  {word.pos.map((p) => (
                    <span
                      key={p}
                      className="px-2 py-0.5 rounded-md bg-[var(--bg-subtle)] text-xs font-semibold text-[var(--ink-secondary)]"
                    >
                      {p}
                    </span>
                  ))}
                </div>
                {word.ipa ? (
                  <p className="font-mono-code text-sm text-[var(--ink-muted)] mt-1">
                    {word.ipa}
                  </p>
                ) : null}
              </div>
              <div className="flex items-center gap-1.5">
                <PronounceButton text={word.term} accent="en-US" label="US" size="md" />
                <PronounceButton text={word.term} accent="en-GB" label="UK" size="md" />
              </div>
            </div>

            {word.contextSentence ? (
              <div className="surface-subtle p-3.5 text-sm text-[var(--ink-secondary)]">
                <span className="text-[11px] font-semibold uppercase tracking-wide text-[var(--ink-muted)] block mb-1">
                  Ngữ cảnh gốc bạn đã gặp
                </span>
                <p className="italic text-[var(--ink-primary)]">&ldquo;{word.contextSentence}&rdquo;</p>
              </div>
            ) : null}

            {!flipped ? (
              <button
                type="button"
                onClick={() => setFlipped(true)}
                className="w-full py-10 rounded-xl border-2 border-dashed border-[var(--border-strong)] hover:border-[var(--brand-emerald)] hover:bg-[var(--brand-emerald-soft)]/40 transition-colors text-sm font-semibold text-[var(--ink-secondary)]"
              >
                Nhẩm nghĩa trong đầu trước, rồi bấm vào đây để lật thẻ
              </button>
            ) : (
              <div className="space-y-4 pt-2 border-t border-[var(--border-hairline)] animate-soft-in">
                <div>
                  <p className="text-lg font-bold text-[var(--brand-emerald-dark)]">
                    {word.meaningVi || 'Chưa có nghĩa tiếng Việt'}
                  </p>
                  {word.meaningEn ? (
                    <p className="text-sm text-[var(--ink-secondary)] mt-0.5">{word.meaningEn}</p>
                  ) : null}
                </div>

                {word.nuance ? (
                  <div className="p-3.5 rounded-xl bg-[var(--brand-amber-soft)] border border-amber-200/70 text-xs text-amber-950 leading-relaxed">
                    <strong>Sắc thái (Nuance):</strong> {word.nuance}
                  </div>
                ) : null}

                {word.collocations.length > 0 ? (
                  <div>
                    <p className="text-xs font-semibold text-[var(--ink-muted)] mb-1.5">
                      Cụm từ đi kèm (Collocations)
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {word.collocations.map((c) => (
                        <span
                          key={c}
                          className="px-2.5 py-1 rounded-lg bg-[var(--bg-subtle)] text-xs font-medium text-[var(--ink-primary)]"
                        >
                          {c}
                        </span>
                      ))}
                    </div>
                  </div>
                ) : null}

                {word.examples.length > 0 ? (
                  <div className="space-y-1.5">
                    <p className="text-xs font-semibold text-[var(--ink-muted)]">Ví dụ thực tế</p>
                    {word.examples.slice(0, 2).map((ex, i) => (
                      <div key={i} className="flex items-start justify-between gap-2 text-sm text-[var(--ink-secondary)]">
                        <span>• {ex}</span>
                        <PronounceButton text={ex} />
                      </div>
                    ))}
                  </div>
                ) : null}

                {word.confusableWords.length > 0 ? (
                  <div className="space-y-1">
                    <p className="text-xs font-semibold text-[var(--ink-muted)]">Phân biệt từ dễ nhầm</p>
                    {word.confusableWords.map((cw) => (
                      <p key={cw.word} className="text-xs text-[var(--ink-secondary)]">
                        <strong className="text-[var(--ink-primary)]">{cw.word}:</strong> {cw.difference}
                      </p>
                    ))}
                  </div>
                ) : null}

                <div className="pt-2 flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => setStep('typing')}
                    className="btn-primary px-4 py-2 text-xs inline-flex items-center gap-1.5"
                  >
                    <span>Tiếp: Gõ lại từ (Active Recall)</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setStep('explain')}
                    className="btn-secondary px-4 py-2 text-xs"
                  >
                    Chuyển sang Explain-to-AI
                  </button>
                </div>
              </div>
            )}
          </div>
        ) : null}

        {/* STEP 2: ACTIVE RECALL TYPING */}
        {step === 'typing' ? (
          <form onSubmit={handleCheckTyping} className="space-y-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wide text-[var(--brand-emerald-dark)]">
                Active Recall · Nhớ mặt chữ & chính tả
              </span>
              <PronounceButton text={word.term} label="Nghe gợi ý" size="md" />
            </div>

            <div className="surface-subtle p-4 space-y-2">
              <p className="text-base font-bold text-[var(--ink-primary)]">
                {word.meaningVi || word.meaningEn}
              </p>
              {word.meaningEn ? (
                <p className="text-xs text-[var(--ink-secondary)]">{word.meaningEn}</p>
              ) : null}
              {word.contextSentence || word.examples[0] ? (
                <p className="text-sm text-[var(--ink-secondary)] pt-1 italic">
                  Điền khuyết: &ldquo;{makeCloze(word.contextSentence || word.examples[0], word.term)}&rdquo;
                </p>
              ) : null}
            </div>

            <div className="flex gap-2">
              <input
                type="text"
                autoFocus
                value={typedWord}
                onChange={(e) => {
                  setTypedWord(e.target.value);
                  setTypingResult('idle');
                }}
                placeholder="Gõ đúng từ tiếng Anh tương ứng..."
                className="input-clean flex-1 px-4 py-3 text-base font-medium"
              />
              <button type="submit" className="btn-primary px-5 py-3 text-sm">
                Kiểm tra
              </button>
            </div>

            {typingResult === 'correct' ? (
              <div className="p-3.5 rounded-xl bg-[var(--brand-emerald-soft)] text-[var(--brand-emerald-dark)] text-sm font-medium flex items-center justify-between gap-2">
                <span>
                  Chính xác! <strong>{word.term}</strong> {word.ipa}
                </span>
                {mode === 'deep_dive' ? (
                  <button
                    type="button"
                    onClick={() => setStep('explain')}
                    className="btn-primary px-3 py-1.5 text-xs"
                  >
                    Tiếp: Explain-to-AI →
                  </button>
                ) : null}
              </div>
            ) : typingResult === 'wrong' ? (
              <div className="p-3.5 rounded-xl bg-[var(--brand-rose-soft)] text-[var(--brand-rose)] text-sm">
                Chưa khớp chính tả. Đáp án đúng là: <strong>{word.term}</strong> {word.ipa}. Hãy thử gõ lại 1 lần để tạo trí nhớ cơ!
              </div>
            ) : null}
          </form>
        ) : null}

        {/* STEP 3: EXPLAIN-TO-AI (FEYNMAN) */}
        {step === 'explain' ? (
          <div className="space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <span className="text-xs font-semibold uppercase tracking-wide text-[var(--brand-emerald-dark)]">
                  Feynman Technique · Giải thích lại để AI hiểu
                </span>
                <div className="flex items-center gap-2.5 mt-1">
                  <h2 className="text-3xl font-bold text-[var(--ink-primary)]">{word.term}</h2>
                  {word.ipa ? (
                    <span className="font-mono-code text-sm text-[var(--ink-muted)]">{word.ipa}</span>
                  ) : null}
                </div>
                <p className="text-xs text-[var(--ink-secondary)] mt-1">
                  Đừng dịch máy móc — hãy giải thích từ này bằng lời của bạn (Tiếng Việt hoặc Tiếng Anh) như đang giảng cho một người bạn.
                </p>
              </div>
              <PronounceButton text={word.term} size="md" />
            </div>

            <VoiceRecorderInput
              lang="vi-VN"
              currentText={explanation}
              onTranscriptChange={setExplanation}
              onAudioCaptured={setExplainAudio}
            />

            <textarea
              rows={3}
              value={explanation}
              onChange={(e) => setExplanation(e.target.value)}
              placeholder={`Theo bạn "${word.term}" có nghĩa là gì, dùng trong tình huống nào?`}
              className="input-clean w-full p-3.5 text-sm"
            />

            <div className="flex flex-wrap items-center justify-between gap-2">
              <button
                type="button"
                disabled={explainLoading}
                onClick={() => handleEvaluateExplain(false)}
                className="btn-primary px-5 py-2.5 text-sm inline-flex items-center gap-2"
              >
                <Sparkles className="w-4 h-4" />
                <span>{explainLoading ? 'AI đang phản biện...' : 'Gửi AI kiểm tra hiểu sâu'}</span>
              </button>

              <button
                type="button"
                onClick={() => setStep('typing')}
                className="text-xs text-[var(--ink-muted)] hover:text-[var(--ink-primary)] underline"
              >
                Đang bận? Đổi sang gõ lại từ nhanh
              </button>
            </div>

            {explainEval ? (
              <div className="space-y-3 pt-3 border-t border-[var(--border-hairline)] animate-soft-in">
                <div
                  className={`p-4 rounded-xl border ${
                    explainEval.verdict === 'accurate'
                      ? 'bg-[var(--brand-emerald-soft)] border-emerald-200 text-emerald-950'
                      : explainEval.verdict === 'partial'
                        ? 'bg-[var(--brand-amber-soft)] border-amber-200 text-amber-950'
                        : 'bg-[var(--brand-rose-soft)] border-rose-200 text-rose-950'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 mb-1.5">
                    <span className="text-sm font-bold">
                      {explainEval.verdict === 'accurate'
                        ? 'Hiểu chuẩn xác!'
                        : explainEval.verdict === 'partial'
                          ? 'Đúng ý chính, cần rõ sắc thái hơn'
                          : 'Chưa đúng nghĩa — cùng chỉnh lại nhé'}
                    </span>
                    <span className="text-xs font-bold px-2 py-0.5 rounded-md bg-white/70">
                      {explainEval.score}/100 · {explainEval.providerUsed}
                    </span>
                  </div>
                  <p className="text-sm leading-relaxed">{explainEval.feedbackVi}</p>
                  <p className="text-xs mt-2 opacity-90">
                    <strong>Mẹo sắc thái:</strong> {explainEval.nuanceTip}
                  </p>
                </div>

                {/* Single follow-up question when partial/incorrect */}
                {explainEval.followUpQuestion && !usedFollowUp ? (
                  <div className="surface-subtle p-4 space-y-2.5">
                    <p className="text-xs font-semibold text-[var(--ink-primary)]">
                      Câu hỏi đào sâu (1 lượt duy nhất): {explainEval.followUpQuestion}
                    </p>
                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={followUpAnswer}
                        onChange={(e) => setFollowUpAnswer(e.target.value)}
                        placeholder="Trả lời nhanh 1 câu để chốt sắc thái..."
                        className="input-clean flex-1 px-3 py-2 text-sm"
                      />
                      <button
                        type="button"
                        disabled={explainLoading || !followUpAnswer.trim()}
                        onClick={() => handleEvaluateExplain(true)}
                        className="btn-primary px-4 py-2 text-xs"
                      >
                        Trả lời
                      </button>
                    </div>
                  </div>
                ) : null}

                {mode === 'deep_dive' ? (
                  <button
                    type="button"
                    onClick={() => setStep('sentence')}
                    className="btn-amber px-4 py-2 text-xs inline-flex items-center gap-1.5"
                  >
                    <span>Tiếp bước 3: Đặt câu với &ldquo;{word.term}&rdquo;</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                ) : null}
              </div>
            ) : null}
          </div>
        ) : null}

        {/* STEP 4: CONTEXTUAL SENTENCE BUILDING */}
        {step === 'sentence' ? (
          <div className="space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <span className="text-xs font-semibold uppercase tracking-wide text-[var(--brand-amber)]">
                  Active Production · Đặt câu tự nhiên như người bản xứ
                </span>
                <div className="flex items-center gap-2 mt-1">
                  <h2 className="text-2xl font-bold text-[var(--ink-primary)]">{word.term}</h2>
                  <span className="text-sm text-[var(--ink-secondary)]">— {word.meaningVi}</span>
                </div>
              </div>
              <PronounceButton text={word.term} size="md" />
            </div>

            {word.collocations.length > 0 ? (
              <div className="flex flex-wrap items-center gap-1.5 text-xs">
                <span className="text-[var(--ink-muted)] font-medium">Gợi ý collocations:</span>
                {word.collocations.map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setSentenceText((prev) => (prev ? `${prev} ${c}` : c))}
                    className="px-2.5 py-1 rounded-lg bg-[var(--bg-subtle)] hover:bg-[var(--brand-emerald-soft)] text-[var(--ink-primary)] transition-colors"
                  >
                    + {c}
                  </button>
                ))}
              </div>
            ) : null}

            {bonusWord ? (
              <p className="text-xs text-[var(--ink-muted)]">
                Thử thách nâng cao (tùy chọn): thử ghép thêm từ{' '}
                <strong className="text-[var(--ink-primary)]">{bonusWord}</strong> vào cùng câu để
                tạo liên kết trí nhớ!
              </p>
            ) : null}

            <textarea
              rows={3}
              value={sentenceText}
              onChange={(e) => setSentenceText(e.target.value)}
              placeholder={`Viết 1 câu tiếng Anh tự nhiên có chứa "${word.term}"...`}
              className="input-clean w-full p-3.5 text-sm"
            />

            <button
              type="button"
              disabled={sentenceLoading || !sentenceText.trim()}
              onClick={handleEvaluateSentence}
              className="btn-primary px-5 py-2.5 text-sm inline-flex items-center gap-2"
            >
              <Sparkles className="w-4 h-4" />
              <span>{sentenceLoading ? 'AI đang chấm Naturalness...' : 'Chấm câu với AI'}</span>
            </button>

            {sentenceEval ? (
              <div className="space-y-3 pt-3 border-t border-[var(--border-hairline)] animate-soft-in">
                <div
                  className={`p-4 rounded-xl border ${
                    sentenceEval.isCorrect
                      ? 'bg-[var(--brand-emerald-soft)] border-emerald-200 text-emerald-950'
                      : 'bg-[var(--brand-rose-soft)] border-rose-200 text-rose-950'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 mb-1.5">
                    <span className="text-sm font-bold">
                      {sentenceEval.isCorrect
                        ? 'Dùng đúng ngữ cảnh!'
                        : 'Cần điều chỉnh ngữ pháp / cách dùng'}
                    </span>
                    <span className="text-xs font-bold px-2 py-0.5 rounded-md bg-white/75">
                      Độ tự nhiên: {sentenceEval.naturalnessScore}/100
                    </span>
                  </div>
                  <p className="text-sm">{sentenceEval.explanationVi}</p>

                  {sentenceEval.grammarIssues.length > 0 ? (
                    <ul className="mt-2 list-disc list-inside text-xs space-y-0.5">
                      {sentenceEval.grammarIssues.map((g, i) => (
                        <li key={i}>{g}</li>
                      ))}
                    </ul>
                  ) : null}
                </div>

                <div className="surface-subtle p-3.5 flex items-start justify-between gap-2">
                  <div>
                    <span className="text-[11px] font-semibold uppercase tracking-wide text-[var(--ink-muted)] block">
                      Cách diễn đạt chuẩn bản xứ (Native Rewrite)
                    </span>
                    <p className="text-sm font-medium text-[var(--ink-primary)] mt-0.5">
                      {sentenceEval.nativeRewrite}
                    </p>
                  </div>
                  <PronounceButton text={sentenceEval.nativeRewrite} />
                </div>
              </div>
            ) : null}
          </div>
        ) : null}

        {errorMsg ? (
          <p className="text-xs font-medium text-[var(--brand-rose)] bg-[var(--brand-rose-soft)] px-3.5 py-2.5 rounded-xl">
            {errorMsg}
          </p>
        ) : null}
      </div>

      {/* FSRS Rating Bar */}
      <div className="surface-card p-4 sm:p-5 space-y-3">
        <div className="flex items-center justify-between text-xs text-[var(--ink-muted)]">
          <span>Đánh giá mức độ ghi nhớ để FSRS lên lịch Thời điểm vàng kế tiếp:</span>
          {suggestedRating ? (
            <span className="font-semibold text-[var(--brand-emerald-dark)]">
              AI gợi ý mức {suggestedRating}
            </span>
          ) : null}
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          {[
            { rating: 1 as const, label: 'Quên rồi', tone: 'hover:border-rose-400 hover:bg-rose-50 text-rose-700' },
            { rating: 2 as const, label: 'Hơi mơ hồ', tone: 'hover:border-amber-400 hover:bg-amber-50 text-amber-800' },
            { rating: 3 as const, label: 'Nhớ tốt', tone: 'hover:border-emerald-500 hover:bg-emerald-50 text-emerald-800' },
            { rating: 4 as const, label: 'Quá dễ', tone: 'hover:border-sky-500 hover:bg-sky-50 text-sky-800' },
          ].map((btn) => {
            const highlighted = suggestedRating === btn.rating;
            return (
              <button
                key={btn.rating}
                type="button"
                disabled={submittingReview}
                onClick={() => handleCommitReview(btn.rating)}
                className={`p-3 rounded-xl border text-left transition-all ${btn.tone} ${
                  highlighted
                    ? 'border-2 border-[var(--brand-emerald)] bg-[var(--brand-emerald-soft)]/70 shadow-xs'
                    : 'border-[var(--border-hairline)] bg-[var(--bg-surface)]'
                }`}
              >
                <span className="block text-sm font-bold">{btn.label}</span>
                <span className="block text-[11px] opacity-75 mt-0.5">
                  Ôn lại: {currentItem.intervalPreviews[btn.rating]}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}

export default function StudyPage() {
  return (
    <Suspense
      fallback={
        <div className="max-w-3xl mx-auto h-96 rounded-2xl bg-[var(--bg-subtle)] animate-pulse" />
      }
    >
      <StudyRoomContent />
    </Suspense>
  );
}
