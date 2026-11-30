'use client';

import { useRouter } from 'next/navigation';
import { ArrowRight } from 'lucide-react';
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
        'Ứng dụng đang chạy Local Mode (chưa cấu hình Supabase). Đang đưa bạn vào học ngay.'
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
        setMsg('Đăng ký thành công. Kiểm tra email để xác nhận hoặc đăng nhập ngay.');
      } else {
        router.push('/');
        router.refresh();
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-[440px] mx-auto pt-8 ts-enter">
      <div className="ts-card p-8 space-y-6">
        <div className="space-y-1.5">
          <h1 className="text-[24px] font-semibold tracking-[-0.03em] text-[var(--p-ink)]">
            {mode === 'signin' ? 'Đăng nhập tài khoản' : 'Tạo tài khoản mới'}
          </h1>
          <p className="text-[15px] text-[var(--p-muted)]">
            Đồng bộ kho từ vựng giữa iPhone, Extension và trình duyệt.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <label htmlFor="auth-email" className="block text-[14px] font-medium text-[var(--p-ink)]">
              Email
            </label>
            <input
              id="auth-email"
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="ts-input w-full px-3.5"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="auth-password" className="block text-[14px] font-medium text-[var(--p-ink)]">
              Mật khẩu
            </label>
            <input
              id="auth-password"
              type="password"
              autoComplete={mode === 'signin' ? 'current-password' : 'new-password'}
              required
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Tối thiểu 6 ký tự"
              className="ts-input w-full px-3.5"
            />
          </div>

          {msg ? (
            <p role="status" className="text-[14px] ts-panel p-3.5 text-[var(--p-ink)]">
              {msg}
            </p>
          ) : null}

          <button type="submit" disabled={loading} className="ts-btn ts-btn-primary w-full">
            <span>
              {loading
                ? 'Đang xử lý...'
                : mode === 'signin'
                  ? 'Đăng nhập'
                  : 'Đăng ký miễn phí'}
            </span>
            <ArrowRight className="w-4 h-4 m-arrow" aria-hidden="true" />
          </button>
        </form>

        <div className="pt-2 border-t border-[var(--p-hairline)] text-[14px] text-[var(--p-muted)]">
          {mode === 'signin' ? (
            <button
              type="button"
              onClick={() => setMode('signup')}
              className="ts-link cursor-pointer"
            >
              Chưa có tài khoản? Đăng ký ngay
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setMode('signin')}
              className="ts-link cursor-pointer"
            >
              Đã có tài khoản? Quay lại đăng nhập
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
