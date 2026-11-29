import { resolveAuthContext } from '@/lib/db';
import { corsPreflight, jsonError, jsonOk } from '@/lib/http';
import {
  captureAndEnrichWord,
  type CaptureWordPayload,
} from '@/lib/services/vocab-service';

export async function OPTIONS() {
  return corsPreflight();
}

/**
 * Unified single-word capture endpoint for:
 * - iOS Shortcut (Share Sheet / Quick Input -> returns concise summary for iPhone Banner)
 * - Auto_Vocab_Study4 Extension Direct Save
 */
export async function POST(request: Request) {
  try {
    const auth = await resolveAuthContext(request);
    if (!auth) {
      return jsonError(
        'Unauthorized. Kiểm tra lại header Authorization: Bearer lvai_...',
        401,
        true
      );
    }

    const body = (await request.json()) as CaptureWordPayload;
    const result = await captureAndEnrichWord(auth.repo, auth.userId, {
      ...body,
      source: body.source || (auth.authMethod === 'api_token' ? 'ios_shortcut' : 'manual'),
    });

    return jsonOk(
      {
        ok: true,
        id: result.word.id,
        duplicated: result.duplicated,
        listName: result.listName,
        aiEnriched: result.aiEnriched,
        notificationText: `${result.duplicated ? 'Đã cập nhật' : 'Đã lưu'}: ${result.word.term}${result.word.ipa ? ` ${result.word.ipa}` : ''} — ${result.word.meaningVi || result.word.meaningEn || 'Đã thêm vào kho từ'}`,
        word: result.word,
      },
      result.duplicated ? 200 : 201,
      true
    );
  } catch (err) {
    return jsonError(err instanceof Error ? err.message : 'Capture failed', 400, true);
  }
}
