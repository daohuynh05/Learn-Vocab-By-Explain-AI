import { encryptSecret, generatePersonalApiToken } from '@/lib/crypto';
import { resolveAuthContext } from '@/lib/db';
import { jsonError, jsonOk } from '@/lib/http';
import { dispatchDailyNotification } from '@/lib/notifications/dispatcher';
import { getOrCreateTodayChallenge } from '@/lib/services/vocab-service';
import type { UserSettings } from '@/lib/types';

export async function GET(request: Request) {
  try {
    const auth = await resolveAuthContext(request);
    if (!auth) return jsonError('Unauthorized', 401);

    const [settings, tokens, profile] = await Promise.all([
      auth.repo.getSettings(auth.userId),
      auth.repo.listApiTokens(auth.userId),
      auth.repo.getProfile(auth.userId),
    ]);

    return jsonOk({
      ok: true,
      settings: {
        ...settings,
        encryptedApiKey: '',
        hasPersonalApiKey: Boolean(settings.encryptedApiKey),
      },
      tokens: tokens.map((t) => ({
        id: t.id,
        label: t.label,
        tokenPrefix: t.tokenPrefix,
        lastUsedAt: t.lastUsedAt,
        createdAt: t.createdAt,
      })),
      profile,
      storageMode: auth.repo.mode,
      appMode: process.env.APP_MODE === 'saas' ? 'saas' : 'personal',
      appUrl: process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000',
    });
  } catch (err) {
    return jsonError(err instanceof Error ? err.message : 'Settings load failed', 500);
  }
}

export async function PATCH(request: Request) {
  try {
    const auth = await resolveAuthContext(request);
    if (!auth) return jsonError('Unauthorized', 401);

    const body = (await request.json()) as Partial<UserSettings> & {
      apiKey?: string;
      clearApiKey?: boolean;
    };

    const patch: Partial<UserSettings> = {};
    if (body.dailyWordCount !== undefined) {
      patch.dailyWordCount = Math.min(20, Math.max(1, Number(body.dailyWordCount)));
    }
    if (body.notifyTime !== undefined) patch.notifyTime = body.notifyTime;
    if (body.timezone !== undefined) patch.timezone = body.timezone;
    if (body.notifyChannel !== undefined) patch.notifyChannel = body.notifyChannel;
    if (body.telegramChatId !== undefined) patch.telegramChatId = body.telegramChatId.trim();
    if (body.zaloUid !== undefined) patch.zaloUid = body.zaloUid.trim();
    if (body.webhookUrl !== undefined) patch.webhookUrl = body.webhookUrl.trim();
    if (body.targetLevel !== undefined) patch.targetLevel = body.targetLevel;
    if (body.explainLanguage !== undefined) patch.explainLanguage = body.explainLanguage;
    if (body.aiProvider !== undefined) patch.aiProvider = body.aiProvider;
    if (body.aiModel !== undefined) patch.aiModel = body.aiModel.trim();
    if (body.aiBaseUrl !== undefined) patch.aiBaseUrl = body.aiBaseUrl.trim();

    if (body.clearApiKey) {
      patch.encryptedApiKey = '';
    } else if (body.apiKey?.trim()) {
      patch.encryptedApiKey = encryptSecret(body.apiKey.trim());
    }

    const updated = await auth.repo.updateSettings(auth.userId, patch);
    return jsonOk({
      ok: true,
      settings: {
        ...updated,
        encryptedApiKey: '',
        hasPersonalApiKey: Boolean(updated.encryptedApiKey),
      },
    });
  } catch (err) {
    return jsonError(err instanceof Error ? err.message : 'Settings update failed', 400);
  }
}

export async function POST(request: Request) {
  try {
    const auth = await resolveAuthContext(request);
    if (!auth) return jsonError('Unauthorized', 401);

    const body = (await request.json()) as {
      action: 'create_token' | 'delete_token' | 'test_notification';
      label?: string;
      tokenId?: string;
    };

    if (body.action === 'create_token') {
      const { rawToken, tokenPrefix, tokenHash } = generatePersonalApiToken();
      const created = await auth.repo.createApiToken(
        auth.userId,
        body.label || 'iOS Shortcut / Extension',
        tokenPrefix,
        tokenHash
      );
      return jsonOk(
        {
          ok: true,
          rawToken,
          token: {
            id: created.id,
            label: created.label,
            tokenPrefix: created.tokenPrefix,
            createdAt: created.createdAt,
          },
        },
        201
      );
    }

    if (body.action === 'delete_token') {
      if (!body.tokenId) return jsonError('Thiếu tokenId.', 400);
      await auth.repo.deleteApiToken(auth.userId, body.tokenId);
      return jsonOk({ ok: true });
    }

    if (body.action === 'test_notification') {
      const [settings, challenge] = await Promise.all([
        auth.repo.getSettings(auth.userId),
        getOrCreateTodayChallenge(auth.repo, auth.userId),
      ]);
      if (!challenge || !challenge.words?.length) {
        return jsonError('Kho từ đang trống, hãy thêm ít nhất 1 từ trước khi gửi thử.', 400);
      }
      const res = await dispatchDailyNotification(settings, challenge, challenge.words);
      return jsonOk({ ok: res.ok, result: res }, res.ok ? 200 : 400);
    }

    return jsonError('Unsupported action', 400);
  } catch (err) {
    return jsonError(err instanceof Error ? err.message : 'Action failed', 400);
  }
}
