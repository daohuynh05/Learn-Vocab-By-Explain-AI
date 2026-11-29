import { resolveAIAdapter } from '@/lib/ai/factory';
import { resolveAuthContext } from '@/lib/db';
import { jsonError, jsonOk } from '@/lib/http';

export async function POST(request: Request) {
  try {
    const auth = await resolveAuthContext(request);
    if (!auth) return jsonError('Unauthorized', 401);

    const body = (await request.json()) as {
      wordId?: string;
      userSentence?: string;
      bonusWord?: string;
    };

    if (!body.wordId) return jsonError('Thiếu wordId.', 400);
    if (!body.userSentence?.trim()) {
      return jsonError('Hãy đặt một câu tiếng Anh trước khi chấm.', 400);
    }

    const [word, settings, profile] = await Promise.all([
      auth.repo.getWordById(auth.userId, body.wordId),
      auth.repo.getSettings(auth.userId),
      auth.repo.getProfile(auth.userId),
    ]);
    if (!word) return jsonError('Không tìm thấy từ vựng.', 404);

    const aiCtx = resolveAIAdapter(settings, profile);
    if (aiCtx.quotaExceeded) {
      return jsonError(
        'Đã hết hạn mức AI miễn phí hôm nay. Hãy thêm API Key cá nhân (BYOK) trong Cài đặt.',
        429
      );
    }

    const evaluation = await aiCtx.adapter.evaluateSentence({
      term: word.term,
      meaningVi: word.meaningVi,
      meaningEn: word.meaningEn,
      collocations: word.collocations,
      userSentence: body.userSentence.trim(),
      bonusWord: body.bonusWord,
      targetLevel: settings.targetLevel,
    });

    if (aiCtx.source === 'system') {
      await auth.repo.incrementAiCredits(auth.userId);
    }

    const suggestedRating =
      evaluation.isCorrect && evaluation.naturalnessScore >= 85
        ? 4
        : evaluation.isCorrect && evaluation.naturalnessScore >= 65
          ? 3
          : evaluation.isCorrect
            ? 2
            : 1;

    return jsonOk({
      ok: true,
      evaluation,
      suggestedRating,
      aiSource: aiCtx.source,
    });
  } catch (err) {
    return jsonError(err instanceof Error ? err.message : 'Sentence evaluation failed', 500);
  }
}
