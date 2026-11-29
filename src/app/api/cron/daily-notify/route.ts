import { getRepository } from '@/lib/db';
import { jsonError, jsonOk } from '@/lib/http';
import { dispatchDailyNotification } from '@/lib/notifications/dispatcher';
import { getOrCreateTodayChallenge } from '@/lib/services/vocab-service';

function getCurrentHHMM(timezone: string): string {
  try {
    return new Intl.DateTimeFormat('en-GB', {
      timeZone: timezone,
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }).format(new Date());
  } catch {
    return new Date().toISOString().slice(11, 16);
  }
}

function isWithinNotifyWindow(currentHHMM: string, targetHHMM: string): boolean {
  const [cH, cM] = currentHHMM.split(':').map(Number);
  const [tH, tM] = targetHHMM.split(':').map(Number);
  if ([cH, cM, tH, tM].some((n) => Number.isNaN(n))) return false;
  const diff = Math.abs(cH * 60 + cM - (tH * 60 + tM));
  return diff <= 29;
}

/**
 * Scheduled job endpoint invoked by Vercel Cron (vercel.json) every 30 minutes.
 * Sends each user's N-word daily challenge at their preferred local time.
 */
async function handleCron(request: Request) {
  const cronSecret = process.env.CRON_SECRET;
  const authHeader = request.headers.get('authorization') || '';
  const { searchParams } = new URL(request.url);
  const force = searchParams.get('force') === 'true';

  if (cronSecret && authHeader !== `Bearer ${cronSecret}`) {
    return jsonError('Invalid CRON_SECRET', 401);
  }

  const repo = getRepository();
  const settingsList = await repo.listNotifiableSettings();
  const dispatched: Array<{ userId: string; channel: string; ok: boolean; detail: string }> = [];

  for (const s of settingsList) {
    const nowHHMM = getCurrentHHMM(s.timezone || 'Asia/Ho_Chi_Minh');
    if (!force && !isWithinNotifyWindow(nowHHMM, s.notifyTime || '20:00')) {
      continue;
    }

    const challenge = await getOrCreateTodayChallenge(repo, s.userId);
    if (!challenge || !challenge.words?.length) continue;
    if (!force && (challenge.notifiedAt || challenge.status === 'completed')) continue;

    const result = await dispatchDailyNotification(s, challenge, challenge.words);
    if (result.ok) {
      await repo.markChallengeNotified(s.userId, challenge.id);
    }
    dispatched.push({
      userId: s.userId,
      channel: result.channel,
      ok: result.ok,
      detail: result.detail,
    });
  }

  return jsonOk({
    ok: true,
    checkedUsers: settingsList.length,
    dispatchedCount: dispatched.length,
    dispatched,
  });
}

export async function GET(request: Request) {
  return handleCron(request);
}

export async function POST(request: Request) {
  return handleCron(request);
}
