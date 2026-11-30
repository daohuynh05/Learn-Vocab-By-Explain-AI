'use client';

import { Volume2 } from 'lucide-react';
import { useState } from 'react';

interface PronounceButtonProps {
  text: string;
  accent?: 'en-US' | 'en-GB';
  label?: string;
  size?: 'sm' | 'md';
}

export function PronounceButton({
  text,
  accent = 'en-US',
  label,
  size = 'sm',
}: PronounceButtonProps) {
  const [speaking, setSpeaking] = useState(false);

  const handleSpeak = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (typeof window === 'undefined' || !('speechSynthesis' in window) || !text.trim()) {
      return;
    }
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = accent;
    utterance.rate = 0.94;
    utterance.onstart = () => setSpeaking(true);
    utterance.onend = () => setSpeaking(false);
    utterance.onerror = () => setSpeaking(false);
    window.speechSynthesis.speak(utterance);
  };

  return (
    <button
      type="button"
      onClick={handleSpeak}
      aria-label={`Nghe phát âm ${text} (${accent === 'en-GB' ? 'Anh-Anh' : 'Anh-Mỹ'})`}
      title={`Nghe phát âm (${accent === 'en-GB' ? 'UK' : 'US'})`}
      className={`inline-flex items-center justify-center gap-1.5 rounded-[var(--r-sm)] border font-medium transition-colors cursor-pointer ${
        speaking
          ? 'border-[var(--p-accent)] bg-[var(--p-accent-soft)] text-[var(--p-accent)]'
          : 'border-[var(--p-hairline-strong)] bg-[var(--p-card)] text-[var(--p-ink)] hover:bg-[var(--p-surface-soft)]'
      } ${size === 'md' ? 'min-h-[38px] px-3 text-[13px]' : 'min-h-[34px] px-2.5 text-[13px]'}`}
    >
      <Volume2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
      {label ? <span>{label}</span> : null}
    </button>
  );
}
