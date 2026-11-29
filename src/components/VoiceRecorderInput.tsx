'use client';

import { Mic, Square, Trash2 } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';

interface VoiceRecorderInputProps {
  lang?: 'en-US' | 'vi-VN';
  onTranscriptChange: (text: string) => void;
  onAudioCaptured?: (audio: { base64: string; mimeType: string } | null) => void;
  currentText: string;
}

type BrowserSpeechRecognition = {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult: ((event: { results: ArrayLike<{ isFinal: boolean; 0: { transcript: string } }> }) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
};

export function VoiceRecorderInput({
  lang = 'en-US',
  onTranscriptChange,
  onAudioCaptured,
  currentText,
}: VoiceRecorderInputProps) {
  const [recording, setRecording] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [hint, setHint] = useState<string>('');

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const speechRef = useRef<BrowserSpeechRecognition | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const baseTextRef = useRef<string>('');

  useEffect(() => {
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
      if (audioUrl) URL.revokeObjectURL(audioUrl);
    };
  }, [audioUrl]);

  const startRecording = async () => {
    setHint('');
    baseTextRef.current = currentText.trim();
    chunksRef.current = [];
    setSeconds(0);

    // 1. Start browser Web Speech API for live transcript (works with DeepSeek/OpenAI/Gemini)
    const w = window as unknown as {
      SpeechRecognition?: new () => BrowserSpeechRecognition;
      webkitSpeechRecognition?: new () => BrowserSpeechRecognition;
    };
    const SpeechCtor = w.SpeechRecognition || w.webkitSpeechRecognition;

    if (SpeechCtor) {
      try {
        const rec = new SpeechCtor();
        rec.continuous = true;
        rec.interimResults = true;
        rec.lang = lang;
        rec.onresult = (event) => {
          let combined = '';
          for (let i = 0; i < event.results.length; i += 1) {
            combined += event.results[i][0].transcript + ' ';
          }
          const merged = [baseTextRef.current, combined.trim()].filter(Boolean).join(' ');
          onTranscriptChange(merged);
        };
        rec.onerror = () => {
          setHint('Trình duyệt không nhận diện giọng nói live — file audio vẫn đang được thu để Gemini chấm.');
        };
        rec.start();
        speechRef.current = rec;
      } catch {
        // Ignore if blocked
      }
    } else {
      setHint('Trình duyệt chưa hỗ trợ Web Speech STT; bạn có thể vừa thu audio (cho Gemini) vừa sửa transcript bên dưới.');
    }

    // 2. Simultaneously capture raw audio via MediaRecorder for Gemini native multimodal grading
    try {
      if (navigator.mediaDevices?.getUserMedia) {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        const mimeType = MediaRecorder.isTypeSupported('audio/webm;codecs=opus')
          ? 'audio/webm;codecs=opus'
          : 'audio/webm';
        const recorder = new MediaRecorder(stream, { mimeType });
        recorder.ondataavailable = (e) => {
          if (e.data.size > 0) chunksRef.current.push(e.data);
        };
        recorder.onstop = async () => {
          stream.getTracks().forEach((t) => t.stop());
          const blob = new Blob(chunksRef.current, { type: mimeType });
          if (audioUrl) URL.revokeObjectURL(audioUrl);
          setAudioUrl(URL.createObjectURL(blob));

          if (onAudioCaptured && blob.size > 0) {
            const reader = new FileReader();
            reader.onloadend = () => {
              const result = String(reader.result || '');
              const base64 = result.includes(',') ? result.split(',')[1] : '';
              onAudioCaptured(base64 ? { base64, mimeType: mimeType.split(';')[0] } : null);
            };
            reader.readAsDataURL(blob);
          }
        };
        recorder.start();
        mediaRecorderRef.current = recorder;
      }
    } catch {
      setHint('Không thể truy cập Microphone. Hãy cấp quyền Mic hoặc gõ câu trả lời trực tiếp.');
      return;
    }

    setRecording(true);
    timerRef.current = setInterval(() => setSeconds((s) => s + 1), 1000);
  };

  const stopRecording = () => {
    setRecording(false);
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    try {
      speechRef.current?.stop();
    } catch {
      // ignore
    }
    speechRef.current = null;

    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop();
    }
  };

  const clearAudio = () => {
    if (audioUrl) URL.revokeObjectURL(audioUrl);
    setAudioUrl(null);
    setSeconds(0);
    onAudioCaptured?.(null);
  };

  const mm = String(Math.floor(seconds / 60)).padStart(2, '0');
  const ss = String(seconds % 60).padStart(2, '0');

  return (
    <div className="surface-subtle p-3.5 flex flex-col gap-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          {!recording ? (
            <button
              type="button"
              onClick={startRecording}
              className="btn-primary px-3.5 py-2 text-xs inline-flex items-center gap-1.5"
            >
              <Mic className="w-4 h-4" />
              <span>Bắt đầu thu âm ({lang === 'en-US' ? 'EN' : 'VI'})</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={stopRecording}
              className="bg-[var(--brand-rose)] hover:bg-rose-700 text-white font-semibold rounded-[11px] px-3.5 py-2 text-xs inline-flex items-center gap-1.5"
            >
              <Square className="w-3.5 h-3.5 fill-current" />
              <span>Dừng thu · {mm}:{ss}</span>
            </button>
          )}
          <span className="text-xs text-[var(--ink-muted)]">
            {recording
              ? 'Đang nghe & chuyển thành văn bản...'
              : 'Hỗ trợ cả STT live (DeepSeek/OpenAI) & Audio gốc (Gemini)'}
          </span>
        </div>

        {audioUrl && !recording ? (
          <button
            type="button"
            onClick={clearAudio}
            className="text-xs text-[var(--ink-muted)] hover:text-[var(--brand-rose)] inline-flex items-center gap-1"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>Xóa bản thu</span>
          </button>
        ) : null}
      </div>

      {audioUrl && !recording ? (
        <audio controls src={audioUrl} className="w-full h-9" />
      ) : null}

      {hint ? <p className="text-xs text-[var(--brand-amber)]">{hint}</p> : null}
    </div>
  );
}
