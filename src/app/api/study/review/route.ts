import { resolveAuthContext } from '@/lib/db';
import { jsonError, jsonOk } from '@/lib/http';
import { getTodayDateForTimezone } from '@/lib/services/vocab-service';
import { scheduleNextReview, type FsrsRating } from '@/lib/srs/fsrs';
import type { StudyStage } from '@/lib/types';

export async function POST(request: Request) {
  try {
    const auth = await resolveAuthContext(request);
    if (!auth) return jsonError('Unauthorized', 401);

    const body = (await request.json()) as {
      wordId?: string;
      stage?: StudyStage;
      rating?: FsrsRating;
      userResponse?: string;
      aiFeedback?: Record<string, unknown> | null;
    };

    if (!body.wordId) return jsonError('Thiếu wordId.', 400);
    const rating = ([1, 2, 3, 4].includes(Number(body.rating))
      ? Number(body.rating)
      : 3) as FsrsRating;

    const [word, settings] = await Promise.all([
      auth.repo.getWordById(auth.userId, body.wordId),
      auth.repo.getSettings(auth.userId),
    ]);
    if (!word) return jsonError('Không tìm thấy từ vựng.', 404);

    const nextFsrs = scheduleNextReview(word, rating, new Date());
    const updatedWord = await auth.repo.updateWord(auth.userId, word.id, nextFsrs);

    await auth.repo.createReviewLog(auth.userId, {
      wordId: word.id,
      stage: body.stage || 'flashcard_recall',
      userResponse: body.userResponse || '',
      aiFeedback: body.aiFeedback || null,
      rating,
    });

    const todayStr = getTodayDateForTimezone(settings.timezone);
    const profile = await auth.repo.touchStudyStreak(auth.userId, todayStr);

    return jsonOk({
      ok: true,
      word: updatedWord,
      profile,
    });
  } catch (err) {
    return jsonError(err instanceof Error ? err.message : 'Review commit failed', 500);
  }
}
