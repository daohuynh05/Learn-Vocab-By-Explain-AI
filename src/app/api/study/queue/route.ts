import { resolveAuthContext } from '@/lib/db';
import { jsonError, jsonOk } from '@/lib/http';
import {
  isWordDue,
  previewIntervals,
  recommendedStageForWord,
} from '@/lib/srs/fsrs';

export async function GET(request: Request) {
  try {
    const auth = await resolveAuthContext(request);
    if (!auth) return jsonError('Unauthorized', 401);

    const { searchParams } = new URL(request.url);
    const mode = searchParams.get('mode') || 'golden'; // 'golden' | 'deep_dive' | 'all'
    const listId = searchParams.get('listId') || undefined;
    const limit = Math.min(20, Math.max(1, Number(searchParams.get('limit') || '12')));

    const [words, settings] = await Promise.all([
      auth.repo.listWords(auth.userId, { listId }),
      auth.repo.getSettings(auth.userId),
    ]);

    const now = new Date();
    const dueWords = words
      .filter((w) => isWordDue(w, now))
      .sort((a, b) => a.nextReviewAt.localeCompare(b.nextReviewAt));

    const selected =
      mode === 'golden'
        ? (dueWords.length > 0 ? dueWords : words.slice(0, 6)).slice(0, limit)
        : mode === 'deep_dive'
          ? (dueWords.length > 0 ? dueWords : words).slice(0, Math.min(5, limit))
          : words.slice(0, limit);

    const queue = selected.map((w) => ({
      word: w,
      recommendedStage: recommendedStageForWord(w),
      intervalPreviews: previewIntervals(w, now),
      isDue: isWordDue(w, now),
    }));

    return jsonOk({
      ok: true,
      mode,
      dueTotal: dueWords.length,
      queue,
      settings: {
        targetLevel: settings.targetLevel,
        explainLanguage: settings.explainLanguage,
        aiProvider: settings.aiProvider,
        aiModel: settings.aiModel,
        hasPersonalApiKey: settings.hasPersonalApiKey,
      },
    });
  } catch (err) {
    return jsonError(err instanceof Error ? err.message : 'Failed to load study queue', 500);
  }
}
