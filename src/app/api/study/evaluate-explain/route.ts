import { resolveAIAdapter } from '@/lib/ai/factory';
import { resolveAuthContext } from '@/lib/db';
import { jsonError, jsonOk } from '@/lib/http';
import { ratingFromVerdict } from '@/lib/srs/fsrs';

export async function POST(request: Request) {
  try {
    const auth = await resolveAuthContext(request);
    if (!auth) return jsonError('Unauthorized', 401);

    const body = (await request.json()) as {
      wordId?: string;
      userExplanation?: string;
      followUpTurn?: boolean;
      previousFeedback?: string;
      audioBase64?: string;
      audioMimeType?: string;
    };

    if (!body.wordId) return jsonError('Thiếu wordId.', 400);
    if (!body.userExplanation?.trim() && !body.audioBase64) {
      return jsonError('Hãy nhập lời giải thích hoặc ghi âm giọng nói trước khi gửi.', 400);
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
        'Bạn đã dùng hết hạn mức AI miễn phí hôm nay. Hãy thêm API Key cá nhân (BYOK) trong Cài đặt hoặc nâng cấp Pro.',
        429
      );
    }

    const evaluation = await aiCtx.adapter.evaluateExplanation({
      term: word.term,
      meaningVi: word.meaningVi,
      meaningEn: word.meaningEn,
      nuance: word.nuance,
      userExplanation: body.userExplanation?.trim() || '(Người học giải thích bằng giọng nói)',
      targetLevel: settings.targetLevel,
      explainLanguage: settings.explainLanguage,
      followUpTurn: Boolean(body.followUpTurn),
      previousFeedback: body.previousFeedback,
      audioBase64: aiCtx.adapter.supportsNativeAudio ? body.audioBase64 : undefined,
      audioMimeType: body.audioMimeType,
    });

    if (aiCtx.source === 'system') {
      await auth.repo.incrementAiCredits(auth.userId);
    }

    return jsonOk({
      ok: true,
      evaluation,
      suggestedRating: ratingFromVerdict(evaluation.verdict),
      aiSource: aiCtx.source,
    });
  } catch (err) {
    return jsonError(err instanceof Error ? err.message : 'Explain evaluation failed', 500);
  }
}
