'use client';

import { useRouter } from 'next/navigation';
import { Sparkles } from 'lucide-react';
import { useState } from 'react';
import { createBrowserSupabase } from '@/lib/supabase/client';

export default function LoginPage() {
  const router = useRouter();
  const [mode, setMode] = useState<'signin' | 'signup'>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [msg, setMsg] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const supabase = createBrowserSupabase();
    if (!supabase) {
      setMsg(
        'Ứng dụng đang chạy Local Demo Mode (chưa cấu hình Supabase). Bạn có thể vào học ngay không cần đăng nhập.'
      );
      router.push('/');
      return;
    }

    setLoading(true);
    setMsg('');
    try {
      const res =
        mode === 'signin'
          ? await supabase.auth.signInWithPassword({ email, password })
          : await supabase.auth.signUp({ email, password });

      if (res.error) {
        setMsg(res.error.message);
      } else if (mode === 'signup') {
        setMsg('Đăng ký thành công! Kiểm tra email để xác nhận hoặc đăng nhập ngay.');
      } else {
        router.push('/');
        router.refresh();
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-md mx-auto pt-8 animate-soft-in">
      <div className="surface-card p-6 sm:p-8 space-y-5">
        <div className="text-center space-y-1.5">
          <div className="w-11 h-11 rounded-2xl bg-[var(--brand-emerald)] text-white mx-auto flex items-center justify-center">
            <Sparkles className="w-6 h-6" />
          </div>
          <h1 className="text-xl font-bold text-[var(--ink-primary)]">
            {mode === 'signin' ? 'Đăng nhập ExplainVocab AI' : 'Tạo tài khoản mới'}
          </h1>
          <p className="text-xs text-[var(--ink-muted)]">
            Đồng bộ kho từ vựng giữa iPhone, Browser Extension và Web App
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3.5">
          <label className="block space-y-1 text-xs font-semibold text-[var(--ink-secondary)]">
            <span>Email</span>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="input-clean w-full px-3.5 py-2.5 text-sm font-normal"
            />
          </label>
          <label className="block space-y-1 text-xs font-semibold text-[var(--ink-secondary)]">
            <span>Mật khẩu</span>
            <input
              type="password"
              required
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Tối thiểu 6 ký tự"
              className="input-clean w-full px-3.5 py-2.5 text-sm font-normal"
            />
          </label>

          {msg ? (
            <p className="text-xs bg-[var(--bg-subtle)] text-[var(--ink-primary)] p-3 rounded-xl">
              {msg}
            </p>
          ) : null}

          <button
            type="submit"
            disabled={loading}
            className="btn-primary w-full py-2.5 text-sm"
          >
            {loading
              ? 'Đang xử lý...'
              : mode === 'signin'
                ? 'Đăng nhập'
                : 'Đăng ký miễn phí'}
          </button>
        </form>

        <div className="text-center text-xs text-[var(--ink-muted)]">
          {mode === 'signin' ? (
            <button
              type="button"
              onClick={() => setMode('signup')}
              className="text-[var(--brand-emerald-dark)] font-semibold hover:underline"
            >
              Chưa có tài khoản? Đăng ký ngay
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setMode('signin')}
              className="text-[var(--brand-emerald-dark)] font-semibold hover:underline"
            >
              Đã có tài khoản? Quay lại đăng nhập
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
