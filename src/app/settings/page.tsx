'use client';

import { Check, Copy, Save, Send, Trash2 } from 'lucide-react';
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

  const [tokenLabel, setTokenLabel] = useState('iPhone Shortcut & Extension');
  const [newlyCreatedToken, setNewlyCreatedToken] = useState('');
  const [copiedId, setCopiedId] = useState('');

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
        setSaveMsg('Đã lưu cài đặt thành công.');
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
      setSaveMsg('Đã xóa API Key cá nhân.');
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
      <div className="space-y-6 animate-pulse">
        <div className="h-64 rounded-[20px] bg-[var(--p-surface)]" />
        <div className="h-64 rounded-[20px] bg-[var(--p-surface)]" />
      </div>
    );
  }

  const providerPreset = PROVIDER_PRESETS[settings.aiProvider];
  const captureEndpoint = `${appUrl}/api/v1/words/capture`;
  const batchEndpoint = `${appUrl}/api/v1/words/batch`;
  const listsEndpoint = `${appUrl}/api/v1/lists`;

  const extensionSnippet = `// Drop-in adapter cho Auto_Vocab_Study4 (chi tiết tại docs/extension-adapter-explain-ai.js)
const EXPLAIN_AI_BASE = "${appUrl}";
const EXPLAIN_AI_TOKEN = "${newlyCreatedToken || 'lvai_YOUR_PERSONAL_TOKEN'}";

await fetch(\`\${EXPLAIN_AI_BASE}/api/v1/words/capture\`, {
  method: "POST",
  headers: {
    "Content-Type": "application/json",
    "Authorization": \`Bearer \${EXPLAIN_AI_TOKEN}\`
  },
  body: JSON.stringify({ ...entry, listId, source: "extension" })
});`;

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4 ts-enter">
        <div>
          <p className="font-mono-code text-[13px] text-[var(--p-muted)]">
            {appMode.toUpperCase()} · {storageMode.toUpperCase()}
          </p>
          <h1 className="text-[28px] sm:text-[34px] font-semibold tracking-[-0.03em] mt-1">
            Cài đặt hệ thống.{' '}
            <span className="text-[var(--p-muted)] font-normal">
              AI Adapter, API Token và lịch nhắc học.
            </span>
          </h1>
        </div>
      </div>

      {/* SECTION 1 & 2: AI ADAPTER + NOTIFICATIONS (2-Column Editorial Settings Layout) */}
      <form onSubmit={handleSaveSettings} className="ts-card p-6 sm:p-8 space-y-8">
        {/* AI Provider Block */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 pb-8 border-b border-[var(--p-hairline)]">
          <div className="lg:col-span-4 space-y-1.5">
            <h2 className="text-[18px] font-medium text-[var(--p-ink)]">AI Provider Adapter</h2>
            <p className="text-[14px] text-[var(--p-muted)] leading-relaxed">
              Chuyển đổi linh hoạt giữa Gemini, DeepSeek, OpenAI hoặc endpoint tương thích OpenAI.
              Key cá nhân (BYOK) được mã hóa AES-256-GCM.
            </p>
          </div>

          <div className="lg:col-span-8 space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label htmlFor="ai-provider" className="block text-[14px] font-medium text-[var(--p-ink)]">
                  Nhà cung cấp AI
                </label>
                <select
                  id="ai-provider"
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
                  className="ts-input w-full px-3.5"
                >
                  {(Object.keys(PROVIDER_PRESETS) as AIProviderId[]).map((id) => (
                    <option key={id} value={id}>
                      {PROVIDER_PRESETS[id].label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <label htmlFor="ai-model" className="block text-[14px] font-medium text-[var(--p-ink)]">
                  Model AI
                </label>
                <input
                  id="ai-model"
                  type="text"
                  list="ai-model-suggestions"
                  value={settings.aiModel}
                  onChange={(e) => setSettings({ ...settings, aiModel: e.target.value })}
                  className="ts-input w-full px-3.5"
                />
                <datalist id="ai-model-suggestions">
                  {providerPreset.models.map((m) => (
                    <option key={m} value={m} />
                  ))}
                </datalist>
              </div>
            </div>

            {settings.aiProvider === 'custom' ? (
              <div className="space-y-1.5">
                <label htmlFor="ai-base-url" className="block text-[14px] font-medium text-[var(--p-ink)]">
                  Custom OpenAI-Compatible Base URL
                </label>
                <input
                  id="ai-base-url"
                  type="url"
                  value={settings.aiBaseUrl}
                  onChange={(e) => setSettings({ ...settings, aiBaseUrl: e.target.value })}
                  placeholder="https://openrouter.ai/api/v1"
                  className="ts-input w-full px-3.5"
                />
              </div>
            ) : null}

            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <label htmlFor="ai-api-key" className="text-[14px] font-medium text-[var(--p-ink)]">
                  API Key cá nhân (BYOK)
                </label>
                {settings.hasPersonalApiKey ? (
                  <button
                    type="button"
                    onClick={() => void handleClearKey()}
                    className="text-[13px] font-medium text-[var(--s-err)] hover:underline cursor-pointer"
                  >
                    Xóa key đã lưu
                  </button>
                ) : null}
              </div>
              <input
                id="ai-api-key"
                type="password"
                value={apiKeyInput}
                onChange={(e) => setApiKeyInput(e.target.value)}
                placeholder={
                  settings.hasPersonalApiKey
                    ? 'Đã lưu key cá nhân (nhập key mới nếu muốn thay đổi)'
                    : `${providerPreset.keyPlaceholder} (Để trống nếu dùng System Key)`
                }
                className="ts-input w-full px-3.5 font-mono-code"
              />
              <p className="text-[13px] text-[var(--p-muted)]">
                {providerPreset.supportsNativeAudio
                  ? 'Hỗ trợ Audio gốc: bài Speaking sẽ được chấm cả phát âm và độ trôi chảy.'
                  : 'Xử lý Text: bài Speaking tự động dùng Web Speech STT chuyển thành văn bản trước khi chấm.'}
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label htmlFor="target-level" className="block text-[14px] font-medium text-[var(--p-ink)]">
                  Trình độ mục tiêu (CEFR)
                </label>
                <select
                  id="target-level"
                  value={settings.targetLevel}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      targetLevel: e.target.value as UserSettings['targetLevel'],
                    })
                  }
                  className="ts-input w-full px-3.5"
                >
                  <option value="A2">A2 — Cơ bản</option>
                  <option value="B1">B1 — Trung cấp</option>
                  <option value="B2">B2 — Khá / IELTS 6.0–6.5</option>
                  <option value="C1">C1 — Nâng cao / IELTS 7.0+</option>
                </select>
              </div>

              <div className="space-y-1.5">
                <label htmlFor="explain-lang" className="block text-[14px] font-medium text-[var(--p-ink)]">
                  Ngôn ngữ giải thích (Explain AI)
                </label>
                <select
                  id="explain-lang"
                  value={settings.explainLanguage}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      explainLanguage: e.target.value as UserSettings['explainLanguage'],
                    })
                  }
                  className="ts-input w-full px-3.5"
                >
                  <option value="both">Linh hoạt (Tiếng Việt hoặc Tiếng Anh)</option>
                  <option value="vi">Ưu tiên Tiếng Việt</option>
                  <option value="en">Ép giải thích bằng Tiếng Anh</option>
                </select>
              </div>
            </div>
          </div>
        </div>

        {/* Daily Notification Block */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-4 space-y-1.5">
            <h2 className="text-[18px] font-medium text-[var(--p-ink)]">Lịch gửi thử thách</h2>
            <p className="text-[14px] text-[var(--p-muted)] leading-relaxed">
              Mỗi ngày hệ thống chọn N từ ưu tiên theo Thời điểm vàng và gửi qua Telegram Bot hoặc
              Webhook tùy chỉnh (Zalo OA/ZNS mở ở Phase 2).
            </p>
          </div>

          <div className="lg:col-span-8 space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="space-y-1.5">
                <label htmlFor="daily-count" className="block text-[14px] font-medium text-[var(--p-ink)]">
                  Số từ mỗi ngày
                </label>
                <select
                  id="daily-count"
                  value={settings.dailyWordCount}
                  onChange={(e) =>
                    setSettings({ ...settings, dailyWordCount: Number(e.target.value) })
                  }
                  className="ts-input w-full px-3.5"
                >
                  {[3, 5, 7, 10].map((n) => (
                    <option key={n} value={n}>
                      {n} từ / ngày
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <label htmlFor="notify-time" className="block text-[14px] font-medium text-[var(--p-ink)]">
                  Khung giờ gửi
                </label>
                <input
                  id="notify-time"
                  type="time"
                  value={settings.notifyTime}
                  onChange={(e) => setSettings({ ...settings, notifyTime: e.target.value })}
                  className="ts-input w-full px-3.5"
                />
              </div>

              <div className="space-y-1.5">
                <label htmlFor="notify-channel" className="block text-[14px] font-medium text-[var(--p-ink)]">
                  Kênh thông báo
                </label>
                <select
                  id="notify-channel"
                  value={settings.notifyChannel}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      notifyChannel: e.target.value as NotifyChannel,
                    })
                  }
                  className="ts-input w-full px-3.5"
                >
                  <option value="telegram">Telegram Bot (Miễn phí)</option>
                  <option value="webhook">Custom Webhook (n8n / Make)</option>
                  <option value="zalo">Zalo OA / ZNS (Phase 2)</option>
                  <option value="none">Tắt thông báo</option>
                </select>
              </div>
            </div>

            {settings.notifyChannel === 'telegram' ? (
              <div className="space-y-1.5">
                <label htmlFor="tg-chat-id" className="block text-[14px] font-medium text-[var(--p-ink)]">
                  Telegram Chat ID
                </label>
                <input
                  id="tg-chat-id"
                  type="text"
                  value={settings.telegramChatId}
                  onChange={(e) => setSettings({ ...settings, telegramChatId: e.target.value })}
                  placeholder="VD: 123456789 (nhắn /start cho bot của bạn rồi lấy qua @userinfobot)"
                  className="ts-input w-full px-3.5"
                />
              </div>
            ) : null}

            {settings.notifyChannel === 'webhook' ? (
              <div className="space-y-1.5">
                <label htmlFor="webhook-url" className="block text-[14px] font-medium text-[var(--p-ink)]">
                  Webhook URL
                </label>
                <input
                  id="webhook-url"
                  type="url"
                  value={settings.webhookUrl}
                  onChange={(e) => setSettings({ ...settings, webhookUrl: e.target.value })}
                  placeholder="https://hook.n8n.cloud/..."
                  className="ts-input w-full px-3.5"
                />
              </div>
            ) : null}

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2">
              <button
                type="button"
                disabled={testingNotif}
                onClick={() => void handleTestNotification()}
                className="ts-btn ts-btn-secondary"
              >
                <Send className="w-4 h-4" aria-hidden="true" />
                <span>{testingNotif ? 'Đang gửi thử...' : 'Gửi thông báo thử'}</span>
              </button>

              <button type="submit" disabled={saving} className="ts-btn ts-btn-primary">
                <Save className="w-4 h-4" aria-hidden="true" />
                <span>{saving ? 'Đang lưu...' : 'Lưu cài đặt'}</span>
              </button>
            </div>

            {saveMsg ? (
              <p
                role="status"
                className="text-[14px] font-medium text-[var(--s-ok)] bg-[var(--s-ok-bg)] border border-[var(--s-ok-border)] px-4 py-2.5 rounded-[var(--r-md)]"
              >
                {saveMsg}
              </p>
            ) : null}
            {notifResult ? (
              <p role="status" className="text-[14px] text-[var(--p-ink)] ts-panel px-4 py-2.5">
                {notifResult}
              </p>
            ) : null}
          </div>
        </div>
      </form>

      {/* SECTION 3: PERSONAL API TOKENS + IOS SHORTCUT & EXTENSION */}
      <section id="capture-guide" className="ts-card p-6 sm:p-8 space-y-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 pb-8 border-b border-[var(--p-hairline)]">
          <div className="lg:col-span-4 space-y-1.5">
            <h2 className="text-[18px] font-medium text-[var(--p-ink)]">Personal API Token</h2>
            <p className="text-[14px] text-[var(--p-muted)] leading-relaxed">
              Dùng token này trong header <code className="font-mono-code">Authorization: Bearer</code>{' '}
              cho iOS Shortcut và Browser Extension.
            </p>
          </div>

          <div className="lg:col-span-8 space-y-4">
            <form onSubmit={handleCreateToken} className="flex flex-col sm:flex-row gap-3">
              <input
                type="text"
                aria-label="Tên gợi nhớ của API Token"
                value={tokenLabel}
                onChange={(e) => setTokenLabel(e.target.value)}
                placeholder="VD: iPhone 15 Pro, Chrome Extension..."
                className="ts-input flex-1 px-3.5"
              />
              <button type="submit" className="ts-btn ts-btn-primary min-h-[48px]">
                Tạo API Token mới
              </button>
            </form>

            {newlyCreatedToken ? (
              <div className="p-4 rounded-[var(--r-md)] bg-[var(--s-ok-bg)] border border-[var(--s-ok-border)] space-y-2.5">
                <p className="text-[14px] font-medium text-[var(--p-ink)]">
                  Token mới đã tạo (chỉ hiển thị một lần — hãy sao chép ngay):
                </p>
                <div className="flex items-center gap-2">
                  <code className="font-mono-code text-[13px] bg-white px-3.5 py-2.5 rounded-[var(--r-sm)] border border-[var(--p-hairline)] flex-1 overflow-x-auto">
                    {newlyCreatedToken}
                  </code>
                  <button
                    type="button"
                    onClick={() => void copyText('new-token', newlyCreatedToken)}
                    className="ts-btn ts-btn-primary ts-btn-sm"
                  >
                    {copiedId === 'new-token' ? (
                      <Check className="w-4 h-4" aria-hidden="true" />
                    ) : (
                      <Copy className="w-4 h-4" aria-hidden="true" />
                    )}
                    <span>{copiedId === 'new-token' ? 'Đã chép' : 'Chép'}</span>
                  </button>
                </div>
              </div>
            ) : null}

            {tokens.length > 0 ? (
              <div className="border-t border-[var(--p-hairline)]">
                {tokens.map((t) => (
                  <div
                    key={t.id}
                    className="ts-row py-3 flex items-center justify-between gap-3 text-[14px]"
                  >
                    <div>
                      <span className="font-medium text-[var(--p-ink)]">{t.label}</span>
                      <span className="font-mono-code text-[13px] text-[var(--p-muted)] ml-3">
                        {t.tokenPrefix}••••••
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => void handleDeleteToken(t.id)}
                      className="text-[13px] font-medium text-[var(--s-err)] hover:underline inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Thu hồi</span>
                    </button>
                  </div>
                ))}
              </div>
            ) : null}
          </div>
        </div>

        {/* iOS Shortcut & Extension Integration */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-4 space-y-1.5">
            <h2 className="text-[18px] font-medium text-[var(--p-ink)]">
              iOS Shortcut & Extension
            </h2>
            <p className="text-[14px] text-[var(--p-muted)] leading-relaxed">
              Thiết lập lưu từ 1 chạm từ iPhone Share Sheet và ghép trực tiếp vào repo{' '}
              <code className="font-mono-code">Auto_Vocab_Study4</code>.
            </p>
          </div>

          <div className="lg:col-span-8 space-y-6">
            <div className="space-y-2.5">
              <h3 className="text-[15px] font-semibold text-[var(--p-ink)]">
                Cài iOS Shortcut trên iPhone (4 bước)
              </h3>
              <ol className="list-decimal list-inside text-[15px] text-[var(--c-text)] space-y-2 leading-relaxed">
                <li>
                  Mở ứng dụng <strong>Phím tắt (Shortcuts)</strong> → tạo phím tắt mới, bật{' '}
                  <em>Hiển thị trong Bảng chia sẻ</em> nhận văn bản.
                </li>
                <li>
                  Thêm tác vụ <strong>Lấy nội dung URL</strong> với phương thức{' '}
                  <code className="font-mono-code text-[13px]">POST</code> tới endpoint:
                  <div className="mt-2 flex items-center gap-2">
                    <code className="font-mono-code text-[13px] bg-[var(--p-surface-soft)] border border-[var(--p-hairline)] px-3 py-2 rounded-[var(--r-sm)] flex-1 overflow-x-auto">
                      {captureEndpoint}
                    </code>
                    <button
                      type="button"
                      onClick={() => void copyText('ios-url', captureEndpoint)}
                      className="ts-btn ts-btn-secondary ts-btn-sm"
                    >
                      {copiedId === 'ios-url' ? 'Đã chép' : 'Chép URL'}
                    </button>
                  </div>
                </li>
                <li>
                  Header: <code className="font-mono-code text-[13px]">Authorization: Bearer &lt;TOKEN&gt;</code>{' '}
                  và JSON Body:{' '}
                  <code className="font-mono-code text-[13px]">
                    {'{"word": "<Shortcut Input>", "source": "ios_shortcut"}'}
                  </code>
                  .
                </li>
                <li>
                  Thêm <strong>Hiển thị thông báo</strong> đọc trường{' '}
                  <code className="font-mono-code text-[13px]">notificationText</code> để hiện ngay
                  nghĩa tiếng Việt và IPA trên màn hình iPhone.
                </li>
              </ol>
            </div>

            <div className="space-y-3 pt-4 border-t border-[var(--p-hairline)]">
              <div className="flex items-center justify-between gap-3">
                <h3 className="text-[15px] font-semibold text-[var(--p-ink)]">
                  Kết nối Extension Auto_Vocab_Study4
                </h3>
                <button
                  type="button"
                  onClick={() => void copyText('ext-snippet', extensionSnippet)}
                  className="ts-btn ts-btn-secondary ts-btn-sm"
                >
                  {copiedId === 'ext-snippet' ? (
                    <Check className="w-3.5 h-3.5" aria-hidden="true" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                  )}
                  <span>{copiedId === 'ext-snippet' ? 'Đã chép' : 'Chép snippet'}</span>
                </button>
              </div>
              <p className="text-[14px] text-[var(--p-muted)]">
                3 endpoint chuẩn hóa: <code className="font-mono-code">{listsEndpoint}</code>,{' '}
                <code className="font-mono-code">{captureEndpoint}</code> và{' '}
                <code className="font-mono-code">{batchEndpoint}</code>.
              </p>
              <pre className="font-mono-code text-[13px] bg-[var(--p-inv-bg)] text-[var(--p-inv-ink)] p-5 rounded-[var(--r-md)] overflow-x-auto leading-relaxed">
                {extensionSnippet}
              </pre>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
