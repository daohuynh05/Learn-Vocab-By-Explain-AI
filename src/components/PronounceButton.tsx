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
      title={`Nghe phát âm (${accent === 'en-GB' ? 'UK' : 'US'})`}
      className={`inline-flex items-center gap-1.5 rounded-lg border transition-colors ${
        speaking
          ? 'border-[var(--brand-emerald)] bg-[var(--brand-emerald-soft)] text-[var(--brand-emerald-dark)]'
          : 'border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--ink-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--ink-primary)]'
      } ${size === 'md' ? 'px-3 py-1.5 text-xs font-medium' : 'px-2 py-1 text-xs'}`}
    >
      <Volume2 className={`${size === 'md' ? 'w-4 h-4' : 'w-3.5 h-3.5'} ${speaking ? 'animate-pulse' : ''}`} />
      {label ? <span>{label}</span> : null}
    </button>
  );
}
