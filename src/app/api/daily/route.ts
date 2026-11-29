import { resolveAIAdapter } from '@/lib/ai/factory';
import { resolveAuthContext } from '@/lib/db';
import { jsonError, jsonOk } from '@/lib/http';
import {
  getOrCreateTodayChallenge,
  getTodayDateForTimezone,
} from '@/lib/services/vocab-service';
import { scheduleNextReview } from '@/lib/srs/fsrs';

export async function GET(request: Request) {
  try {
    const auth = await resolveAuthContext(request);
    if (!auth) return jsonError('Unauthorized', 401);

    const [todayChallenge, history, settings] = await Promise.all([
      getOrCreateTodayChallenge(auth.repo, auth.userId),
      auth.repo.listDailyChallenges(auth.userId, 10),
      auth.repo.getSettings(auth.userId),
    ]);

    return jsonOk({
      ok: true,
      today: todayChallenge,
      history,
      settings: {
        dailyWordCount: settings.dailyWordCount,
        aiProvider: settings.aiProvider,
        aiModel: settings.aiModel,
        targetLevel: settings.targetLevel,
      },
    });
  } catch (err) {
    return jsonError(err instanceof Error ? err.message : 'Failed to load daily challenge', 500);
  }
}

export async function POST(request: Request) {
  try {
    const auth = await resolveAuthContext(request);
    if (!auth) return jsonError('Unauthorized', 401);

    const body = (await request.json()) as {
      action?: 'regenerate' | 'submit';
      challengeId?: string;
      mode?: 'writing' | 'speaking';
      submissionText?: string;
      audioBase64?: string;
      audioMimeType?: string;
    };

    if (body.action === 'regenerate') {
      const regenerated = await getOrCreateTodayChallenge(auth.repo, auth.userId, true);
      return jsonOk({ ok: true, challenge: regenerated });
    }

    const mode = body.mode === 'speaking' ? 'speaking' : 'writing';
    const submissionText = (body.submissionText || '').trim();
    if (!submissionText && !body.audioBase64) {
      return jsonError('Hãy viết bài hoặc thu âm bài nói trước khi nộp.', 400);
    }

    const [todayChallenge, settings, profile] = await Promise.all([
      getOrCreateTodayChallenge(auth.repo, auth.userId),
      auth.repo.getSettings(auth.userId),
      auth.repo.getProfile(auth.userId),
    ]);

    if (!todayChallenge || !todayChallenge.words?.length) {
      return jsonError('Kho từ của bạn chưa có từ để tạo thử thách hôm nay.', 400);
    }

    const aiCtx = resolveAIAdapter(settings, profile);
    if (aiCtx.quotaExceeded) {
      return jsonError(
        'Đã hết hạn mức AI miễn phí hôm nay. Hãy thêm API Key cá nhân (BYOK) trong Cài đặt.',
        429
      );
    }

    const evaluation = await aiCtx.adapter.evaluateDailyChallenge({
      targetWords: todayChallenge.words.map((w) => ({
        term: w.term,
        meaningVi: w.meaningVi,
        pos: w.pos,
      })),
      mode,
      submissionText: submissionText || '(Audio recording submitted)',
      targetLevel: settings.targetLevel,
      audioBase64: aiCtx.adapter.supportsNativeAudio ? body.audioBase64 : undefined,
      audioMimeType: body.audioMimeType,
    });

    if (aiCtx.source === 'system') {
      await auth.repo.incrementAiCredits(auth.userId);
    }

    const completed = await auth.repo.completeDailyChallenge(
      auth.userId,
      body.challengeId || todayChallenge.id,
      {
        submissionMode: mode,
        submissionText: submissionText || '(Speaking Audio)',
        aiEvaluation: evaluation,
        score: evaluation.overallScore,
      }
    );

    // Boost FSRS for every target word correctly used in the daily challenge!
    const now = new Date();
    for (const word of todayChallenge.words) {
      const check = evaluation.usedWords.find(
        (u) => u.term.toLowerCase() === word.term.toLowerCase()
      );
      if (check?.used) {
        const rating = check.correctContext ? 3 : 2;
        const nextFsrs = scheduleNextReview(word, rating, now);
        await auth.repo.updateWord(auth.userId, word.id, nextFsrs);
        await auth.repo.createReviewLog(auth.userId, {
          wordId: word.id,
          stage: 'daily_challenge',
          userResponse: submissionText.slice(0, 400),
          aiFeedback: { note: check.note, score: evaluation.overallScore },
          rating,
        });
      }
    }

    const todayStr = getTodayDateForTimezone(settings.timezone);
    const updatedProfile = await auth.repo.touchStudyStreak(auth.userId, todayStr);

    return jsonOk({
      ok: true,
      challenge: completed,
      evaluation,
      profile: updatedProfile,
      aiSource: aiCtx.source,
    });
  } catch (err) {
    return jsonError(err instanceof Error ? err.message : 'Daily submit failed', 500);
  }
}
