'use client';

import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { ArrowRight, CheckCircle2, RotateCcw } from 'lucide-react';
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

  const [step, setStep] = useState<ActiveStep>('flashcard');
  const [flipped, setFlipped] = useState(false);

  const [typedWord, setTypedWord] = useState('');
  const [typingResult, setTypingResult] = useState<'idle' | 'correct' | 'wrong'>('idle');

  const [explanation, setExplanation] = useState('');
  const [explainAudio, setExplainAudio] = useState<{ base64: string; mimeType: string } | null>(null);
  const [explainLoading, setExplainLoading] = useState(false);
  const [explainEval, setExplainEval] = useState<ExplainEvalOutput | null>(null);
  const [followUpAnswer, setFollowUpAnswer] = useState('');
  const [usedFollowUp, setUsedFollowUp] = useState(false);

  const [sentenceText, setSentenceText] = useState('');
  const [sentenceLoading, setSentenceLoading] = useState(false);
  const [sentenceEval, setSentenceEval] = useState<SentenceEvalOutput | null>(null);

  const [suggestedRating, setSuggestedRating] = useState<1 | 2 | 3 | 4 | null>(null);
  const [submittingReview, setSubmittingReview] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const resetCardState = useCallback(
    (item?: QueueItem, activeMode?: 'golden' | 'deep_dive') => {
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
    },
    [mode]
  );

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
      <div className="max-w-[780px] mx-auto space-y-5 animate-pulse">
        <div className="h-14 rounded-[12px] bg-[var(--p-surface)]" />
        <div className="h-[420px] rounded-[20px] bg-[var(--p-surface)]" />
      </div>
    );
  }

  if (queue.length === 0) {
    return (
      <div className="max-w-[560px] mx-auto ts-card p-8 text-center space-y-4">
        <h1 className="text-[24px] font-semibold">Kho từ vựng của bạn đang trống</h1>
        <p className="text-[16px] text-[var(--c-text)]">
          Nạp một bộ từ mẫu khởi động nhanh hoặc thêm từ vựng mới để bắt đầu học theo FSRS.
        </p>
        <Link href="/vocab" className="ts-btn ts-btn-primary">
          <span>Mở kho từ vựng</span>
          <ArrowRight className="w-4 h-4 m-arrow" aria-hidden="true" />
        </Link>
      </div>
    );
  }

  if (!currentItem) {
    return (
      <div className="max-w-[560px] mx-auto ts-card p-8 sm:p-10 text-center space-y-6 ts-enter">
        <div className="w-12 h-12 rounded-full bg-[var(--s-ok-bg)] text-[var(--s-ok)] mx-auto flex items-center justify-center">
          <CheckCircle2 className="w-6 h-6" aria-hidden="true" />
        </div>
        <div className="space-y-2">
          <h1 className="text-[28px] font-semibold text-[var(--p-ink)]">
            Hoàn thành phiên học
          </h1>
          <p className="text-[16px] text-[var(--c-text)]">
            Bạn vừa ôn xong <strong>{completedCount} từ</strong>. Lịch Thời điểm vàng FSRS và chuỗi
            ngày học đã được cập nhật.
          </p>
        </div>
        <div className="flex flex-col sm:flex-row justify-center gap-3">
          <Link href="/daily" className="ts-btn ts-btn-primary">
            <span>Làm thử thách 5 từ hôm nay</span>
            <ArrowRight className="w-4 h-4 m-arrow" aria-hidden="true" />
          </Link>
          <button
            type="button"
            onClick={() => void loadQueue(mode)}
            className="ts-btn ts-btn-secondary"
          >
            <RotateCcw className="w-4 h-4" aria-hidden="true" />
            <span>Ôn thêm phiên nữa</span>
          </button>
        </div>
      </div>
    );
  }

  const { word } = currentItem;
  const progressPct = Math.round(((currentIndex + 1) / queue.length) * 100);

  return (
    <div className="max-w-[780px] mx-auto space-y-6">
      {/* Header & Ink-Pill Mode Switcher */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 ts-enter">
        <div>
          <p className="text-[13px] font-medium text-[var(--p-muted)] font-mono-code">
            Từ {currentIndex + 1}/{queue.length} · Cấp độ {word.masteryLevel}/5
            {word.listName ? ` · ${word.listName}` : ''}
          </p>
          <h1 className="text-[28px] sm:text-[32px] font-semibold tracking-[-0.03em] mt-0.5">
            Phòng học FSRS
          </h1>
        </div>

        <div
          role="tablist"
          aria-label="Chế độ phiên học"
          className="inline-flex p-1 rounded-[var(--r-md)] bg-[var(--p-surface)] self-start"
        >
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'golden'}
            onClick={() => setMode('golden')}
            className={`min-h-[38px] px-4 rounded-[var(--r-sm)] text-[14px] font-medium transition-colors cursor-pointer ${
              mode === 'golden'
                ? 'bg-[var(--p-ink)] text-[var(--p-inv-ink)]'
                : 'text-[var(--p-muted)] hover:text-[var(--p-ink)]'
            }`}
          >
            Phân tầng FSRS
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'deep_dive'}
            onClick={() => setMode('deep_dive')}
            className={`min-h-[38px] px-4 rounded-[var(--r-sm)] text-[14px] font-medium transition-colors cursor-pointer ${
              mode === 'deep_dive'
                ? 'bg-[var(--p-ink)] text-[var(--p-inv-ink)]'
                : 'text-[var(--p-muted)] hover:text-[var(--p-ink)]'
            }`}
          >
            Học sâu 3 bước
          </button>
        </div>
      </div>

      {/* Hairline Progress Bar */}
      <div className="h-[3px] w-full rounded-full bg-[var(--p-surface)] overflow-hidden">
        <div
          className="h-full bg-[var(--p-accent)] transition-all duration-300"
          style={{ width: `${progressPct}%` }}
        />
      </div>

      {/* Stage Stepper */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        {[
          { id: 'flashcard' as const, num: '01', label: 'Flashcard' },
          { id: 'typing' as const, num: '02', label: 'Gõ lại từ' },
          { id: 'explain' as const, num: '03', label: 'Explain AI' },
          { id: 'sentence' as const, num: '04', label: 'Đặt câu' },
        ].map((tab) => {
          const active = step === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setStep(tab.id)}
              className={`min-h-[44px] px-3.5 rounded-[var(--r-btn)] border text-left transition-colors cursor-pointer flex items-center gap-2 ${
                active
                  ? 'border-[var(--p-ink)] bg-[var(--p-ink)] text-[var(--p-inv-ink)]'
                  : 'border-[var(--p-hairline)] bg-[var(--p-card)] text-[var(--p-ink)] hover:border-[var(--p-hairline-strong)]'
              }`}
            >
              <span
                className={`font-mono-code text-[12px] ${
                  active ? 'text-[var(--p-inv-muted)]' : 'text-[var(--p-muted)]'
                }`}
              >
                {tab.num}
              </span>
              <span className="text-[14px] font-medium">{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* Main Study Canvas */}
      <section className="ts-card p-6 sm:p-8 space-y-6">
        {/* STEP 1: FLASHCARD */}
        {step === 'flashcard' ? (
          <div className="space-y-6">
            <div className="flex items-start justify-between gap-4">
              <div>
                <div className="flex flex-wrap items-baseline gap-2.5">
                  <h2 className="text-[32px] sm:text-[38px] leading-[1.1] font-semibold tracking-[-0.03em] text-[var(--p-ink)]">
                    {word.term}
                  </h2>
                  {word.pos.map((p) => (
                    <span
                      key={p}
                      className="font-mono-code text-[13px] text-[var(--p-muted)]"
                    >
                      {p}
                    </span>
                  ))}
                </div>
                {word.ipa ? (
                  <p className="font-mono-code text-[15px] text-[var(--p-muted)] mt-1.5">
                    {word.ipa}
                  </p>
                ) : null}
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <PronounceButton text={word.term} accent="en-US" label="US" size="md" />
                <PronounceButton text={word.term} accent="en-GB" label="UK" size="md" />
              </div>
            </div>

            {word.contextSentence ? (
              <div className="ts-panel p-4 space-y-1">
                <span className="text-[13px] font-medium text-[var(--p-muted)] block">
                  Ngữ cảnh gốc bạn đã gặp
                </span>
                <p className="text-[16px] italic text-[var(--p-ink)]">
                  “{word.contextSentence}”
                </p>
              </div>
            ) : null}

            {!flipped ? (
              <button
                type="button"
                onClick={() => setFlipped(true)}
                className="w-full py-12 rounded-[var(--r-md)] border border-dashed border-[var(--p-hairline-strong)] bg-[var(--p-surface-soft)] hover:border-[var(--p-accent)] text-[15px] font-medium text-[var(--p-ink)] transition-colors cursor-pointer"
              >
                Nhẩm nghĩa trong đầu trước, rồi bấm vào đây để lật thẻ
              </button>
            ) : (
              <div className="space-y-5 pt-5 border-t border-[var(--p-hairline)]">
                <div className="space-y-1.5">
                  <p className="text-[20px] font-semibold text-[var(--p-ink)]">
                    {word.meaningVi || 'Chưa có nghĩa tiếng Việt'}
                  </p>
                  {word.meaningEn ? (
                    <p className="text-[16px] text-[var(--c-text)]">{word.meaningEn}</p>
                  ) : null}
                </div>

                {word.nuance ? (
                  <div className="ts-panel p-4 border-l-2 border-[var(--p-accent)]">
                    <span className="text-[13px] font-medium text-[var(--p-muted)] block mb-1">
                      Sắc thái sử dụng (Nuance)
                    </span>
                    <p className="text-[15px] text-[var(--p-ink)] leading-relaxed">
                      {word.nuance}
                    </p>
                  </div>
                ) : null}

                {word.collocations.length > 0 ? (
                  <div className="space-y-2">
                    <span className="text-[13px] font-medium text-[var(--p-muted)] block">
                      Cụm từ đi kèm tự nhiên (Collocations)
                    </span>
                    <div className="flex flex-wrap gap-2">
                      {word.collocations.map((c) => (
                        <span
                          key={c}
                          className="px-3 py-1.5 rounded-[var(--r-sm)] bg-[var(--p-surface-soft)] border border-[var(--p-hairline)] text-[14px] font-medium text-[var(--p-ink)]"
                        >
                          {c}
                        </span>
                      ))}
                    </div>
                  </div>
                ) : null}

                {word.examples.length > 0 ? (
                  <div className="space-y-2">
                    <span className="text-[13px] font-medium text-[var(--p-muted)] block">
                      Ví dụ thực tế
                    </span>
                    {word.examples.slice(0, 2).map((ex, i) => (
                      <div
                        key={i}
                        className="flex items-start justify-between gap-3 text-[15px] text-[var(--c-text)]"
                      >
                        <span>— {ex}</span>
                        <PronounceButton text={ex} />
                      </div>
                    ))}
                  </div>
                ) : null}

                {word.confusableWords.length > 0 ? (
                  <div className="space-y-1.5">
                    <span className="text-[13px] font-medium text-[var(--p-muted)] block">
                      Phân biệt từ dễ nhầm
                    </span>
                    {word.confusableWords.map((cw) => (
                      <p key={cw.word} className="text-[15px] text-[var(--c-text)]">
                        <strong className="text-[var(--p-ink)]">{cw.word}:</strong> {cw.difference}
                      </p>
                    ))}
                  </div>
                ) : null}

                <div className="pt-2 flex flex-wrap gap-3">
                  <button
                    type="button"
                    onClick={() => setStep('typing')}
                    className="ts-btn ts-btn-primary"
                  >
                    <span>Tiếp: Gõ lại từ</span>
                    <ArrowRight className="w-4 h-4 m-arrow" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setStep('explain')}
                    className="ts-btn ts-btn-secondary"
                  >
                    <span>Chuyển sang Explain AI</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        ) : null}

        {/* STEP 2: ACTIVE RECALL TYPING */}
        {step === 'typing' ? (
          <form onSubmit={handleCheckTyping} className="space-y-5">
            <div className="flex items-center justify-between gap-3">
              <span className="text-[14px] font-medium text-[var(--p-muted)]">
                Active Recall · Đọc nghĩa và gõ lại đúng chính tả
              </span>
              <PronounceButton text={word.term} label="Nghe phát âm" size="md" />
            </div>

            <div className="ts-panel p-5 space-y-2">
              <p className="text-[18px] font-medium text-[var(--p-ink)]">
                {word.meaningVi || word.meaningEn}
              </p>
              {word.meaningEn ? (
                <p className="text-[15px] text-[var(--c-text)]">{word.meaningEn}</p>
              ) : null}
              {word.contextSentence || word.examples[0] ? (
                <p className="text-[15px] italic text-[var(--p-muted)] pt-1">
                  “{makeCloze(word.contextSentence || word.examples[0], word.term)}”
                </p>
              ) : null}
            </div>

            <div className="flex flex-col sm:flex-row gap-3">
              <input
                type="text"
                autoFocus
                value={typedWord}
                onChange={(e) => {
                  setTypedWord(e.target.value);
                  setTypingResult('idle');
                }}
                placeholder="Gõ chính xác từ tiếng Anh..."
                className="ts-input flex-1 px-4"
              />
              <button type="submit" className="ts-btn ts-btn-primary min-h-[48px]">
                Kiểm tra
              </button>
            </div>

            {typingResult === 'correct' ? (
              <div className="p-4 rounded-[var(--r-md)] bg-[var(--s-ok-bg)] border border-[var(--s-ok-border)] text-[var(--s-ok)] text-[15px] font-medium flex flex-wrap items-center justify-between gap-3">
                <span>
                  Chính xác: <strong>{word.term}</strong> {word.ipa}
                </span>
                {mode === 'deep_dive' ? (
                  <button
                    type="button"
                    onClick={() => setStep('explain')}
                    className="ts-btn ts-btn-primary ts-btn-sm"
                  >
                    <span>Tiếp: Explain AI</span>
                    <ArrowRight className="w-4 h-4 m-arrow" aria-hidden="true" />
                  </button>
                ) : null}
              </div>
            ) : typingResult === 'wrong' ? (
              <div className="p-4 rounded-[var(--r-md)] bg-[var(--s-err-bg)] border border-[var(--s-err-border)] text-[var(--s-err)] text-[15px]">
                Chưa khớp chính tả. Đáp án đúng là <strong>{word.term}</strong> {word.ipa}. Hãy gõ
                lại một lần để tạo trí nhớ cơ.
              </div>
            ) : null}
          </form>
        ) : null}

        {/* STEP 3: EXPLAIN-TO-AI (FEYNMAN) */}
        {step === 'explain' ? (
          <div className="space-y-5">
            <div className="flex items-start justify-between gap-4">
              <div>
                <span className="text-[13px] font-medium text-[var(--p-muted)] block">
                  Kỹ thuật Feynman · Giải thích bằng lời của bạn để AI phản biện
                </span>
                <div className="flex items-baseline gap-3 mt-1">
                  <h2 className="text-[32px] font-semibold tracking-[-0.03em] text-[var(--p-ink)]">
                    {word.term}
                  </h2>
                  {word.ipa ? (
                    <span className="font-mono-code text-[15px] text-[var(--p-muted)]">
                      {word.ipa}
                    </span>
                  ) : null}
                </div>
              </div>
              <PronounceButton text={word.term} size="md" />
            </div>

            <VoiceRecorderInput
              lang="vi-VN"
              currentText={explanation}
              onTranscriptChange={setExplanation}
              onAudioCaptured={setExplainAudio}
            />

            <div className="space-y-1.5">
              <label htmlFor="explain-textarea" className="block text-[14px] font-medium text-[var(--p-ink)]">
                Lời giải thích của bạn (Tiếng Việt hoặc Tiếng Anh)
              </label>
              <textarea
                id="explain-textarea"
                rows={3}
                value={explanation}
                onChange={(e) => setExplanation(e.target.value)}
                placeholder={`Theo bạn "${word.term}" nghĩa là gì và thường dùng trong tình huống nào?`}
                className="ts-input w-full p-4 min-h-[112px]"
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <button
                type="button"
                disabled={explainLoading}
                onClick={() => void handleEvaluateExplain(false)}
                className="ts-btn ts-btn-primary"
              >
                <span>{explainLoading ? 'AI đang phản biện...' : 'Gửi AI kiểm tra'}</span>
                <ArrowRight className="w-4 h-4 m-arrow" aria-hidden="true" />
              </button>

              <button
                type="button"
                onClick={() => setStep('typing')}
                className="ts-link text-[14px] cursor-pointer"
              >
                Đang bận? Đổi sang gõ lại từ
              </button>
            </div>

            {explainEval ? (
              <div className="space-y-4 pt-5 border-t border-[var(--p-hairline)]">
                <div
                  className={`p-5 rounded-[var(--r-md)] border ${
                    explainEval.verdict === 'accurate'
                      ? 'bg-[var(--s-ok-bg)] border-[var(--s-ok-border)]'
                      : explainEval.verdict === 'partial'
                        ? 'bg-[var(--s-warn-bg)] border-[var(--s-warn-border)]'
                        : 'bg-[var(--s-err-bg)] border-[var(--s-err-border)]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-3 mb-2">
                    <span className="text-[16px] font-semibold text-[var(--p-ink)]">
                      {explainEval.verdict === 'accurate'
                        ? 'Hiểu chuẩn xác'
                        : explainEval.verdict === 'partial'
                          ? 'Đúng ý chính, cần rõ sắc thái hơn'
                          : 'Chưa đúng nghĩa — cùng chỉnh lại'}
                    </span>
                    <span className="font-mono-code text-[13px] font-medium text-[var(--p-ink)]">
                      {explainEval.score}/100 · {explainEval.providerUsed}
                    </span>
                  </div>
                  <p className="text-[15px] text-[var(--c-text)] leading-relaxed">
                    {explainEval.feedbackVi}
                  </p>
                  <p className="text-[14px] text-[var(--p-ink)] mt-2.5">
                    <strong>Mẹo sắc thái:</strong> {explainEval.nuanceTip}
                  </p>
                </div>

                {explainEval.followUpQuestion && !usedFollowUp ? (
                  <div className="ts-panel p-4 space-y-3">
                    <p className="text-[15px] font-medium text-[var(--p-ink)]">
                      Câu hỏi đào sâu (1 lượt): {explainEval.followUpQuestion}
                    </p>
                    <div className="flex flex-col sm:flex-row gap-2.5">
                      <input
                        type="text"
                        value={followUpAnswer}
                        onChange={(e) => setFollowUpAnswer(e.target.value)}
                        placeholder="Trả lời ngắn 1 câu để chốt sắc thái..."
                        className="ts-input flex-1 px-3.5"
                      />
                      <button
                        type="button"
                        disabled={explainLoading || !followUpAnswer.trim()}
                        onClick={() => void handleEvaluateExplain(true)}
                        className="ts-btn ts-btn-primary min-h-[48px]"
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
                    className="ts-btn ts-btn-primary"
                  >
                    <span>Tiếp bước 3: Đặt câu với “{word.term}”</span>
                    <ArrowRight className="w-4 h-4 m-arrow" aria-hidden="true" />
                  </button>
                ) : null}
              </div>
            ) : null}
          </div>
        ) : null}

        {/* STEP 4: CONTEXTUAL SENTENCE BUILDING */}
        {step === 'sentence' ? (
          <div className="space-y-5">
            <div className="flex items-start justify-between gap-4">
              <div>
                <span className="text-[13px] font-medium text-[var(--p-muted)] block">
                  Vận dụng chủ động · Đặt câu tự nhiên như người bản xứ
                </span>
                <h2 className="text-[28px] font-semibold tracking-[-0.03em] mt-1">
                  {word.term}{' '}
                  <span className="text-[18px] font-normal text-[var(--p-muted)]">
                    — {word.meaningVi}
                  </span>
                </h2>
              </div>
              <PronounceButton text={word.term} size="md" />
            </div>

            {word.collocations.length > 0 ? (
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-[13px] font-medium text-[var(--p-muted)]">
                  Gợi ý collocations:
                </span>
                {word.collocations.map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setSentenceText((prev) => (prev ? `${prev} ${c}` : c))}
                    className="px-3 py-1 rounded-[var(--r-sm)] bg-[var(--p-surface-soft)] border border-[var(--p-hairline)] hover:border-[var(--p-accent)] text-[13px] font-medium text-[var(--p-ink)] cursor-pointer transition-colors"
                  >
                    + {c}
                  </button>
                ))}
              </div>
            ) : null}

            {bonusWord ? (
              <p className="text-[14px] text-[var(--p-muted)]">
                Tùy chọn nâng cao: thử kết hợp thêm từ{' '}
                <strong className="text-[var(--p-ink)]">{bonusWord}</strong> vào cùng câu.
              </p>
            ) : null}

            <div className="space-y-1.5">
              <label htmlFor="sentence-textarea" className="block text-[14px] font-medium text-[var(--p-ink)]">
                Câu tiếng Anh của bạn
              </label>
              <textarea
                id="sentence-textarea"
                rows={3}
                value={sentenceText}
                onChange={(e) => setSentenceText(e.target.value)}
                placeholder={`Viết một câu tiếng Anh tự nhiên có chứa "${word.term}"...`}
                className="ts-input w-full p-4 min-h-[112px]"
              />
            </div>

            <button
              type="button"
              disabled={sentenceLoading || !sentenceText.trim()}
              onClick={() => void handleEvaluateSentence()}
              className="ts-btn ts-btn-primary"
            >
              <span>{sentenceLoading ? 'AI đang chấm Naturalness...' : 'Chấm câu với AI'}</span>
              <ArrowRight className="w-4 h-4 m-arrow" aria-hidden="true" />
            </button>

            {sentenceEval ? (
              <div className="space-y-4 pt-5 border-t border-[var(--p-hairline)]">
                <div
                  className={`p-5 rounded-[var(--r-md)] border ${
                    sentenceEval.isCorrect
                      ? 'bg-[var(--s-ok-bg)] border-[var(--s-ok-border)]'
                      : 'bg-[var(--s-err-bg)] border-[var(--s-err-border)]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 mb-2">
                    <span className="text-[16px] font-semibold text-[var(--p-ink)]">
                      {sentenceEval.isCorrect
                        ? 'Dùng đúng ngữ cảnh'
                        : 'Cần điều chỉnh ngữ pháp hoặc cách dùng'}
                    </span>
                    <span className="font-mono-code text-[14px] font-medium text-[var(--p-ink)]">
                      Naturalness {sentenceEval.naturalnessScore}/100
                    </span>
                  </div>
                  <p className="text-[15px] text-[var(--c-text)]">{sentenceEval.explanationVi}</p>
                  {sentenceEval.grammarIssues.length > 0 ? (
                    <ul className="mt-2 list-disc list-inside text-[14px] text-[var(--p-ink)] space-y-1">
                      {sentenceEval.grammarIssues.map((g, i) => (
                        <li key={i}>{g}</li>
                      ))}
                    </ul>
                  ) : null}
                </div>

                <div className="ts-panel p-4 flex items-start justify-between gap-3">
                  <div>
                    <span className="text-[13px] font-medium text-[var(--p-muted)] block">
                      Cách diễn đạt chuẩn bản xứ (Native Rewrite)
                    </span>
                    <p className="text-[16px] font-medium text-[var(--p-ink)] mt-1">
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
          <p className="text-[14px] font-medium text-[var(--s-err)] bg-[var(--s-err-bg)] border border-[var(--s-err-border)] px-4 py-3 rounded-[var(--r-md)]">
            {errorMsg}
          </p>
        ) : null}
      </section>

      {/* FSRS Rating Dock */}
      <section className="ts-card p-5 sm:p-6 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 text-[14px]">
          <span className="text-[var(--p-muted)]">
            Chọn mức độ ghi nhớ để FSRS tính Thời điểm vàng tiếp theo:
          </span>
          {suggestedRating ? (
            <span className="font-medium text-[var(--p-accent)]">
              AI gợi ý mức {suggestedRating}
            </span>
          ) : null}
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          {[
            { rating: 1 as const, label: 'Quên rồi' },
            { rating: 2 as const, label: 'Hơi mơ hồ' },
            { rating: 3 as const, label: 'Nhớ tốt' },
            { rating: 4 as const, label: 'Quá dễ' },
          ].map((btn) => {
            const highlighted = suggestedRating === btn.rating;
            return (
              <button
                key={btn.rating}
                type="button"
                disabled={submittingReview}
                onClick={() => void handleCommitReview(btn.rating)}
                className={`p-3.5 rounded-[var(--r-md)] border text-left transition-all cursor-pointer ${
                  highlighted
                    ? 'border-2 border-[var(--p-accent)] bg-[var(--p-accent-soft)]'
                    : 'border-[var(--p-hairline)] bg-[var(--p-card)] hover:border-[var(--p-hairline-strong)] hover:bg-[var(--p-surface-soft)]'
                }`}
              >
                <span className="block text-[15px] font-semibold text-[var(--p-ink)]">
                  {btn.label}
                </span>
                <span className="block font-mono-code text-[12px] text-[var(--p-muted)] mt-0.5">
                  Ôn lại: {currentItem.intervalPreviews[btn.rating]}
                </span>
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
}

export default function StudyPage() {
  return (
    <Suspense
      fallback={
        <div className="max-w-[780px] mx-auto h-96 rounded-[20px] bg-[var(--p-surface)] animate-pulse" />
      }
    >
      <StudyRoomContent />
    </Suspense>
  );
}
