import type { DailyChallenge, UserSettings, VocabWord } from '@/lib/types';

export interface NotificationResult {
  ok: boolean;
  channel: string;
  detail: string;
}

function buildPlainMessage(
  challenge: DailyChallenge,
  words: VocabWord[],
  appUrl: string
): string {
  const listLines = words
    .map(
      (w, idx) =>
        `${idx + 1}. ${w.term}${w.ipa ? ` ${w.ipa}` : ''} — ${w.meaningVi || w.meaningEn || ''}`
    )
    .join('\n');

  const promptHint = challenge.suggestedPrompts[0]
    ? `\nGợi ý chủ đề: ${challenge.suggestedPrompts[0]}`
    : '';

  return [
    `🎯 Thử thách ${words.length} từ vựng hôm nay (${challenge.challengeDate})`,
    '',
    listLines,
    promptHint,
    '',
    `✍️ Viết đoạn văn hoặc thu âm bài nói có đủ ${words.length} từ tại:`,
    `${appUrl.replace(/\/$/, '')}/daily`,
  ].join('\n');
}

export async function sendTelegramChallenge(
  chatId: string,
  challenge: DailyChallenge,
  words: VocabWord[],
  appUrl: string
): Promise<NotificationResult> {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  if (!token) {
    return {
      ok: false,
      channel: 'telegram',
      detail: 'Chưa cấu hình TELEGRAM_BOT_TOKEN trong biến môi trường server.',
    };
  }
  if (!chatId.trim()) {
    return {
      ok: false,
      channel: 'telegram',
      detail: 'Chưa nhập Telegram Chat ID trong Cài đặt.',
    };
  }

  const dailyUrl = `${appUrl.replace(/\/$/, '')}/daily`;
  const text = buildPlainMessage(challenge, words, appUrl);

  const res = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      chat_id: chatId.trim(),
      text,
      reply_markup: {
        inline_keyboard: [
          [{ text: `🚀 Làm thử thách ${words.length} từ ngay`, url: dailyUrl }],
        ],
      },
    }),
  });

  if (!res.ok) {
    const err = await res.text();
    return {
      ok: false,
      channel: 'telegram',
      detail: `Telegram API lỗi (${res.status}): ${err.slice(0, 180)}`,
    };
  }

  return { ok: true, channel: 'telegram', detail: 'Đã gửi thử thách qua Telegram Bot.' };
}

export async function sendWebhookChallenge(
  webhookUrl: string,
  challenge: DailyChallenge,
  words: VocabWord[],
  appUrl: string
): Promise<NotificationResult> {
  if (!webhookUrl.trim()) {
    return {
      ok: false,
      channel: 'webhook',
      detail: 'Chưa nhập Webhook URL trong Cài đặt.',
    };
  }

  const res = await fetch(webhookUrl.trim(), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      event: 'daily_vocab_challenge',
      date: challenge.challengeDate,
      dailyUrl: `${appUrl.replace(/\/$/, '')}/daily`,
      message: buildPlainMessage(challenge, words, appUrl),
      words: words.map((w) => ({
        id: w.id,
        term: w.term,
        ipa: w.ipa,
        meaningVi: w.meaningVi,
        masteryLevel: w.masteryLevel,
      })),
      suggestedPrompts: challenge.suggestedPrompts,
    }),
  });

  if (!res.ok) {
    return {
      ok: false,
      channel: 'webhook',
      detail: `Webhook trả lỗi HTTP ${res.status}.`,
    };
  }

  return { ok: true, channel: 'webhook', detail: 'Đã gửi payload tới Webhook.' };
}

export async function dispatchDailyNotification(
  settings: UserSettings,
  challenge: DailyChallenge,
  words: VocabWord[]
): Promise<NotificationResult> {
  const appUrl = process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000';

  switch (settings.notifyChannel) {
    case 'telegram':
      return sendTelegramChallenge(settings.telegramChatId, challenge, words, appUrl);
    case 'webhook':
      return sendWebhookChallenge(settings.webhookUrl, challenge, words, appUrl);
    case 'zalo':
      return {
        ok: false,
        channel: 'zalo',
        detail:
          'Kênh Zalo OA / ZBS Template (ZNS) được mở khóa ở Phase 2 (khi có OA doanh nghiệp xác thực). Hiện hãy chọn Telegram hoặc Webhook.',
      };
    case 'none':
    default:
      return { ok: true, channel: 'none', detail: 'Thông báo đang tắt.' };
  }
}
