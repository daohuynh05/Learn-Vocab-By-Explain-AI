'use client';

import {
  Bell,
  Bot,
  Check,
  Copy,
  KeyRound,
  Save,
  Send,
  Smartphone,
  Trash2,
} from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { PROVIDER_PRESETS } from '@/lib/ai/types';
import type { AIProviderId, NotifyChannel, UserSettings } from '@/lib/types';

interface TokenItem {
  id: string;
  label: string;
  tokenPrefix: string;
  lastUsedAt: string | null;
  createdAt: string;
}

export default function SettingsPage() {
  const [settings, setSettings] = useState<UserSettings | null>(null);
  const [tokens, setTokens] = useState<TokenItem[]>([]);
  const [appUrl, setAppUrl] = useState('http://localhost:3000');
  const [storageMode, setStorageMode] = useState<'local' | 'supabase'>('local');
  const [appMode, setAppMode] = useState<'personal' | 'saas'>('personal');
  const [loading, setLoading] = useState(true);

  const [apiKeyInput, setApiKeyInput] = useState('');
  const [saving, setSaving] = useState(false);
  const [saveMsg, setSaveMsg] = useState('');

  // Token creation
  const [tokenLabel, setTokenLabel] = useState('iPhone Shortcut & Extension');
  const [newlyCreatedToken, setNewlyCreatedToken] = useState('');
  const [copiedId, setCopiedId] = useState('');

  // Test notification
  const [testingNotif, setTestingNotif] = useState(false);
  const [notifResult, setNotifResult] = useState('');

  const loadSettings = useCallback(async () => {
    try {
      const res = await fetch('/api/settings');
      const json = await res.json();
      if (json.ok) {
        setSettings(json.settings);
        setTokens(json.tokens || []);
        setStorageMode(json.storageMode);
        setAppMode(json.appMode);
        if (typeof window !== 'undefined' && window.location.origin) {
          setAppUrl(window.location.origin);
        } else if (json.appUrl) {
          setAppUrl(json.appUrl);
        }
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadSettings();
  }, [loadSettings]);

  const copyText = async (id: string, value: string) => {
    await navigator.clipboard.writeText(value);
    setCopiedId(id);
    setTimeout(() => setCopiedId(''), 1800);
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!settings) return;
    setSaving(true);
    setSaveMsg('');
    try {
      const res = await fetch('/api/settings', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...settings,
          apiKey: apiKeyInput.trim() || undefined,
        }),
      });
      const json = await res.json();
      if (json.ok) {
        setSettings(json.settings);
        setApiKeyInput('');
        setSaveMsg('Đã lưu cài đặt thành công!');
      } else {
        setSaveMsg(json.error || 'Lỗi lưu cài đặt.');
      }
    } finally {
      setSaving(false);
    }
  };

  const handleClearKey = async () => {
    const res = await fetch('/api/settings', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ clearApiKey: true }),
    });
    const json = await res.json();
    if (json.ok) {
      setSettings(json.settings);
      setSaveMsg('Đã xóa API Key cá nhân (sẽ dùng System Key nếu có).');
    }
  };

  const handleCreateToken = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch('/api/settings', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'create_token', label: tokenLabel }),
    });
    const json = await res.json();
    if (json.ok) {
      setNewlyCreatedToken(json.rawToken);
      await loadSettings();
    }
  };

  const handleDeleteToken = async (tokenId: string) => {
    await fetch('/api/settings', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'delete_token', tokenId }),
    });
    await loadSettings();
  };

  const handleTestNotification = async () => {
    setTestingNotif(true);
    setNotifResult('');
    try {
      const res = await fetch('/api/settings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'test_notification' }),
      });
      const json = await res.json();
      setNotifResult(json.result?.detail || json.error || 'Hoàn tất gửi thử.');
    } finally {
      setTestingNotif(false);
    }
  };

  if (loading || !settings) {
    return (
      <div className="max-w-3xl mx-auto space-y-4 animate-pulse">
        <div className="h-64 rounded-2xl bg-[var(--bg-subtle)]" />
        <div className="h-64 rounded-2xl bg-[var(--bg-subtle)]" />
      </div>
    );
  }

  const providerPreset = PROVIDER_PRESETS[settings.aiProvider];
  const captureEndpoint = `${appUrl}/api/v1/words/capture`;
  const batchEndpoint = `${appUrl}/api/v1/words/batch`;
  const listsEndpoint = `${appUrl}/api/v1/lists`;

  const extensionSnippet = `// Dán vào adapter mới trong Auto_Vocab_Study4
const EXPLAIN_AI_BASE = "${appUrl}";
const EXPLAIN_AI_TOKEN = "${newlyCreatedToken || 'lvai_YOUR_PERSONAL_TOKEN'}";

// Direct save 1 từ (khớp 100% object entry của Auto_Vocab_Study4)
await fetch(\`\${EXPLAIN_AI_BASE}/api/v1/words/capture\`, {
  method: "POST",
  headers: {
    "Content-Type": "application/json",
    "Authorization": \`Bearer \${EXPLAIN_AI_TOKEN}\`
  },
  body: JSON.stringify({ ...entry, listId, source: "extension" })
});`;

  return (
    <div className="max-w-3xl mx-auto space-y-6 animate-soft-in">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-2xl font-bold text-[var(--ink-primary)]">Cài đặt hệ thống</h1>
          <p className="text-xs text-[var(--ink-muted)] mt-0.5">
            Chuyển đổi AI Adapter (Gemini / DeepSeek / OpenAI), kết nối iOS Shortcut, Extension & Telegram
          </p>
        </div>
        <span className="px-3 py-1 rounded-full text-xs font-semibold bg-[var(--bg-subtle)] text-[var(--ink-secondary)]">
          Mode: {appMode.toUpperCase()} · Storage: {storageMode.toUpperCase()}
        </span>
      </div>

      {/* SECTION 1: AI ADAPTER & LEARNING PREFERENCES */}
      <form onSubmit={handleSaveSettings} className="surface-card p-6 space-y-5">
        <div className="flex items-center gap-2">
          <Bot className="w-5 h-5 text-[var(--brand-emerald)]" />
          <h2 className="text-base font-bold text-[var(--ink-primary)]">
            1. AI Provider Adapter (BYOK hoặc System Key)
          </h2>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <label className="space-y-1.5 text-xs font-semibold text-[var(--ink-secondary)]">
            <span>Nhà cung cấp AI</span>
            <select
              value={settings.aiProvider}
              onChange={(e) => {
                const nextProvider = e.target.value as AIProviderId;
                setSettings({
                  ...settings,
                  aiProvider: nextProvider,
                  aiModel: PROVIDER_PRESETS[nextProvider].defaultModel,
                  aiBaseUrl: PROVIDER_PRESETS[nextProvider].defaultBaseUrl,
                });
              }}
              className="input-clean w-full px-3 py-2.5 text-sm font-normal"
            >
              {(Object.keys(PROVIDER_PRESETS) as AIProviderId[]).map((id) => (
                <option key={id} value={id}>
                  {PROVIDER_PRESETS[id].label}
                </option>
              ))}
            </select>
          </label>

          <label className="space-y-1.5 text-xs font-semibold text-[var(--ink-secondary)]">
            <span>Model AI</span>
            <input
              type="text"
              list="ai-model-suggestions"
              value={settings.aiModel}
              onChange={(e) => setSettings({ ...settings, aiModel: e.target.value })}
              className="input-clean w-full px-3 py-2.5 text-sm font-normal"
            />
            <datalist id="ai-model-suggestions">
              {providerPreset.models.map((m) => (
                <option key={m} value={m} />
              ))}
            </datalist>
          </label>
        </div>

        {settings.aiProvider === 'custom' ? (
          <label className="block space-y-1.5 text-xs font-semibold text-[var(--ink-secondary)]">
            <span>Custom OpenAI-Compatible Base URL</span>
            <input
              type="url"
              value={settings.aiBaseUrl}
              onChange={(e) => setSettings({ ...settings, aiBaseUrl: e.target.value })}
              placeholder="https://openrouter.ai/api/v1"
              className="input-clean w-full px-3 py-2.5 text-sm font-normal"
            />
          </label>
        ) : null}

        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-xs">
            <span className="font-semibold text-[var(--ink-secondary)]">
              API Key cá nhân (BYOK — mã hóa AES-256-GCM)
            </span>
            {settings.hasPersonalApiKey ? (
              <button
                type="button"
                onClick={handleClearKey}
                className="text-[var(--brand-rose)] hover:underline"
              >
                Xóa key đã lưu
              </button>
            ) : null}
          </div>
          <input
            type="password"
            value={apiKeyInput}
            onChange={(e) => setApiKeyInput(e.target.value)}
            placeholder={
              settings.hasPersonalApiKey
                ? 'Đã lưu key cá nhân (nhập mới để ghi đè)'
                : `${providerPreset.keyPlaceholder} (Để trống nếu dùng System Key)`
            }
            className="input-clean w-full px-3.5 py-2.5 text-sm font-mono-code"
          />
          <p className="text-[11px] text-[var(--ink-muted)]">
            {providerPreset.supportsNativeAudio
              ? 'Provider này hỗ trợ Audio gốc: bài Speaking sẽ được chấm cả phát âm và độ trôi chảy.'
              : 'Provider này xử lý Text: bài Speaking sẽ tự động chuyển giọng nói sang text (Web Speech STT) trước khi gửi AI chấm.'}
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-[var(--border-hairline)]">
          <label className="space-y-1.5 text-xs font-semibold text-[var(--ink-secondary)]">
            <span>Trình độ mục tiêu (CEFR)</span>
            <select
              value={settings.targetLevel}
              onChange={(e) =>
                setSettings({
                  ...settings,
                  targetLevel: e.target.value as UserSettings['targetLevel'],
                })
              }
              className="input-clean w-full px-3 py-2.5 text-sm font-normal"
            >
              <option value="A2">A2 — Cơ bản</option>
              <option value="B1">B1 — Trung cấp</option>
              <option value="B2">B2 — Khá / IELTS 6.0–6.5</option>
              <option value="C1">C1 — Nâng cao / IELTS 7.0+</option>
            </select>
          </label>

          <label className="space-y-1.5 text-xs font-semibold text-[var(--ink-secondary)]">
            <span>Ngôn ngữ giải thích (Explain-to-AI)</span>
            <select
              value={settings.explainLanguage}
              onChange={(e) =>
                setSettings({
                  ...settings,
                  explainLanguage: e.target.value as UserSettings['explainLanguage'],
                })
              }
              className="input-clean w-full px-3 py-2.5 text-sm font-normal"
            >
              <option value="both">Linh hoạt (Tiếng Việt hoặc Tiếng Anh)</option>
              <option value="vi">Ưu tiên Tiếng Việt</option>
              <option value="en">Ép giải thích bằng Tiếng Anh</option>
            </select>
          </label>
        </div>

        {/* Daily Notification settings inside the same form */}
        <div className="pt-4 border-t border-[var(--border-hairline)] space-y-4">
          <div className="flex items-center gap-2">
            <Bell className="w-5 h-5 text-[var(--brand-amber)]" />
            <h2 className="text-base font-bold text-[var(--ink-primary)]">
              2. Lịch gửi thử thách hằng ngày (Telegram / Webhook / Zalo)
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <label className="space-y-1.5 text-xs font-semibold text-[var(--ink-secondary)]">
              <span>Số từ mỗi ngày</span>
              <select
                value={settings.dailyWordCount}
                onChange={(e) =>
                  setSettings({ ...settings, dailyWordCount: Number(e.target.value) })
                }
                className="input-clean w-full px-3 py-2.5 text-sm font-normal"
              >
                {[3, 5, 7, 10].map((n) => (
                  <option key={n} value={n}>
                    {n} từ / ngày
                  </option>
                ))}
              </select>
            </label>

            <label className="space-y-1.5 text-xs font-semibold text-[var(--ink-secondary)]">
              <span>Khung giờ gửi</span>
              <input
                type="time"
                value={settings.notifyTime}
                onChange={(e) => setSettings({ ...settings, notifyTime: e.target.value })}
                className="input-clean w-full px-3 py-2.5 text-sm font-normal"
              />
            </label>

            <label className="space-y-1.5 text-xs font-semibold text-[var(--ink-secondary)]">
              <span>Kênh nhận thông báo</span>
              <select
                value={settings.notifyChannel}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    notifyChannel: e.target.value as NotifyChannel,
                  })
                }
                className="input-clean w-full px-3 py-2.5 text-sm font-normal"
              >
                <option value="telegram">Telegram Bot (Miễn phí 100%)</option>
                <option value="webhook">Custom Webhook (n8n / Make / Zalo Bridge)</option>
                <option value="zalo">Zalo OA / ZNS (Phase 2 SaaS)</option>
                <option value="none">Tắt thông báo</option>
              </select>
            </label>
          </div>

          {settings.notifyChannel === 'telegram' ? (
            <label className="block space-y-1.5 text-xs font-semibold text-[var(--ink-secondary)]">
              <span>Telegram Chat ID</span>
              <input
                type="text"
                value={settings.telegramChatId}
                onChange={(e) => setSettings({ ...settings, telegramChatId: e.target.value })}
                placeholder="VD: 123456789 (Lấy qua @userinfobot sau khi nhắn /start cho bot của bạn)"
                className="input-clean w-full px-3.5 py-2.5 text-sm font-normal"
              />
            </label>
          ) : null}

          {settings.notifyChannel === 'webhook' ? (
            <label className="block space-y-1.5 text-xs font-semibold text-[var(--ink-secondary)]">
              <span>Webhook URL</span>
              <input
                type="url"
                value={settings.webhookUrl}
                onChange={(e) => setSettings({ ...settings, webhookUrl: e.target.value })}
                placeholder="https://hook.n8n.cloud/..."
                className="input-clean w-full px-3.5 py-2.5 text-sm font-normal"
              />
            </label>
          ) : null}

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
            <button
              type="button"
              disabled={testingNotif}
              onClick={handleTestNotification}
              className="btn-secondary px-4 py-2 text-xs inline-flex items-center gap-1.5"
            >
              <Send className="w-3.5 h-3.5" />
              <span>{testingNotif ? 'Đang gửi thử...' : 'Gửi thông báo thử ngay'}</span>
            </button>

            <button
              type="submit"
              disabled={saving}
              className="btn-primary px-6 py-2.5 text-sm inline-flex items-center gap-2"
            >
              <Save className="w-4 h-4" />
              <span>{saving ? 'Đang lưu...' : 'Lưu cài đặt'}</span>
            </button>
          </div>

          {saveMsg ? (
            <p className="text-xs font-medium text-[var(--brand-emerald-dark)] bg-[var(--brand-emerald-soft)] px-3.5 py-2 rounded-xl">
              {saveMsg}
            </p>
          ) : null}
          {notifResult ? (
            <p className="text-xs font-medium text-[var(--ink-primary)] bg-[var(--bg-subtle)] px-3.5 py-2 rounded-xl">
              {notifResult}
            </p>
          ) : null}
        </div>
      </form>

      {/* SECTION 3: PERSONAL API TOKENS + IOS SHORTCUT & EXTENSION GUIDE */}
      <section id="capture-guide" className="surface-card p-6 space-y-5">
        <div className="flex items-center gap-2">
          <KeyRound className="w-5 h-5 text-[var(--brand-emerald)]" />
          <h2 className="text-base font-bold text-[var(--ink-primary)]">
            3. Personal API Token (iOS Shortcut & Extension Auto_Vocab_Study4)
          </h2>
        </div>

        <form onSubmit={handleCreateToken} className="flex flex-col sm:flex-row gap-2">
          <input
            type="text"
            value={tokenLabel}
            onChange={(e) => setTokenLabel(e.target.value)}
            placeholder="Tên gợi nhớ (VD: iPhone 15 Pro, Chrome Extension)..."
            className="input-clean flex-1 px-3.5 py-2 text-sm"
          />
          <button type="submit" className="btn-primary px-4 py-2 text-xs">
            Tạo API Token mới
          </button>
        </form>

        {newlyCreatedToken ? (
          <div className="p-4 rounded-xl bg-[var(--brand-emerald-soft)] border border-emerald-200 space-y-2">
            <p className="text-xs font-bold text-emerald-950">
              Token mới đã được tạo (chỉ hiển thị 1 lần duy nhất — hãy copy ngay):
            </p>
            <div className="flex items-center gap-2">
              <code className="font-mono-code text-xs bg-white px-3 py-2 rounded-lg border border-emerald-200 flex-1 overflow-x-auto">
                {newlyCreatedToken}
              </code>
              <button
                type="button"
                onClick={() => copyText('new-token', newlyCreatedToken)}
                className="btn-primary px-3 py-2 text-xs inline-flex items-center gap-1"
              >
                {copiedId === 'new-token' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copiedId === 'new-token' ? 'Đã copy' : 'Copy'}</span>
              </button>
            </div>
          </div>
        ) : null}

        {tokens.length > 0 ? (
          <div className="space-y-2">
            {tokens.map((t) => (
              <div
                key={t.id}
                className="surface-subtle px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs"
              >
                <div>
                  <span className="font-semibold text-[var(--ink-primary)]">{t.label}</span>
                  <span className="font-mono-code text-[var(--ink-muted)] ml-2">
                    {t.tokenPrefix}••••••
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => handleDeleteToken(t.id)}
                  className="text-[var(--brand-rose)] hover:underline inline-flex items-center gap-1"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Thu hồi</span>
                </button>
              </div>
            ))}
          </div>
        ) : null}

        {/* iOS Shortcut Setup Guide */}
        <div className="pt-4 border-t border-[var(--border-hairline)] space-y-3">
          <h3 className="text-sm font-bold text-[var(--ink-primary)] flex items-center gap-1.5">
            <Smartphone className="w-4 h-4 text-[var(--brand-amber)]" />
            <span>Hướng dẫn cài iOS Shortcut (Lưu từ trên iPhone trong 1 chạm)</span>
          </h3>
          <ol className="list-decimal list-inside text-xs text-[var(--ink-secondary)] space-y-1.5 leading-relaxed">
            <li>
              Mở app <strong>Phím tắt (Shortcuts)</strong> trên iPhone → tạo phím tắt mới, bật{' '}
              <em>Hiển thị trong Bảng chia sẻ (Share Sheet)</em> nhận văn bản.
            </li>
            <li>
              Thêm tác vụ <strong>Lấy nội dung URL (Get Contents of URL)</strong> trỏ tới:
              <div className="mt-1 flex items-center gap-2">
                <code className="font-mono-code bg-[var(--bg-subtle)] px-2.5 py-1.5 rounded-lg text-[11px] flex-1 overflow-x-auto">
                  POST {captureEndpoint}
                </code>
                <button
                  type="button"
                  onClick={() => copyText('ios-url', captureEndpoint)}
                  className="btn-secondary px-2.5 py-1.5 text-[11px]"
                >
                  {copiedId === 'ios-url' ? 'Đã copy' : 'Copy URL'}
                </button>
              </div>
            </li>
            <li>
              Đặt Header: <code className="font-mono-code">Authorization: Bearer &lt;TOKEN&gt;</code>{' '}
              và Request Body JSON: <code className="font-mono-code">{'{"word": "<Shortcut Input>", "source": "ios_shortcut"}'}</code>.
            </li>
            <li>
              Thêm tác vụ <strong>Hiển thị Thông báo (Show Notification)</strong> đọc trường{' '}
              <code className="font-mono-code">notificationText</code> từ JSON trả về → nghĩa tiếng
              Việt + IPA sẽ hiện ngay trên màn hình iPhone!
            </li>
          </ol>
        </div>

        {/* Auto_Vocab_Study4 Extension Guide */}
        <div className="pt-4 border-t border-[var(--border-hairline)] space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-sm font-bold text-[var(--ink-primary)]">
              Kết nối Extension Auto_Vocab_Study4 (Tương thích 1-1)
            </h3>
            <button
              type="button"
              onClick={() => copyText('ext-snippet', extensionSnippet)}
              className="btn-secondary px-2.5 py-1 text-[11px] inline-flex items-center gap-1"
            >
              {copiedId === 'ext-snippet' ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
              <span>{copiedId === 'ext-snippet' ? 'Đã copy' : 'Copy snippet'}</span>
            </button>
          </div>
          <p className="text-xs text-[var(--ink-secondary)]">
            3 endpoint khớp cấu trúc của <code className="font-mono-code">study4-api.js</code>:{' '}
            <code className="font-mono-code">GET {listsEndpoint}</code>,{' '}
            <code className="font-mono-code">POST {captureEndpoint}</code> và{' '}
            <code className="font-mono-code">POST {batchEndpoint}</code>.
          </p>
          <pre className="font-mono-code text-[11px] bg-[#18181B] text-[#F4F4F5] p-3.5 rounded-xl overflow-x-auto leading-relaxed">
            {extensionSnippet}
          </pre>
        </div>
      </section>
    </div>
  );
}
