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
 * Batch save endpoint tailored 1-to-1 for Auto_Vocab_Study4's batchSave workflow.
 */
export async function POST(request: Request) {
  try {
    const auth = await resolveAuthContext(request);
    if (!auth) {
      return jsonError('Unauthorized. Thiếu hoặc sai Personal API Token.', 401, true);
    }

    const body = (await request.json()) as {
      listId?: string;
      termListId?: string;
      newListTitle?: string;
      newListDescription?: string;
      entries?: CaptureWordPayload[];
      skipAiEnrich?: boolean;
    };

    const entries = Array.isArray(body.entries) ? body.entries : [];
    if (entries.length === 0) {
      return jsonError('Danh sách entries trống.', 400, true);
    }

    let resolvedListId = body.listId || body.termListId || '';
    let resolvedListName = body.newListTitle?.trim() || '';

    if (body.newListTitle?.trim()) {
      const created = await auth.repo.findOrCreateListByName(
        auth.userId,
        body.newListTitle.trim(),
        body.newListDescription || ''
      );
      resolvedListId = created.id;
      resolvedListName = created.name;
    }

    const succeeded: Array<{ word: string; id: string; duplicated: boolean }> = [];
    const failed: Array<{ word: string; error: string }> = [];

    for (const entry of entries.slice(0, 100)) {
      const term = entry.word || entry.term || '';
      try {
        const res = await captureAndEnrichWord(auth.repo, auth.userId, {
          ...entry,
          listId: resolvedListId || entry.listId,
          source: entry.source || 'extension',
          skipAiEnrich: body.skipAiEnrich,
        });
        succeeded.push({ word: res.word.term, id: res.word.id, duplicated: res.duplicated });
        if (!resolvedListName) resolvedListName = res.listName;
      } catch (err) {
        failed.push({
          word: term,
          error: err instanceof Error ? err.message : 'Lỗi lưu từ',
        });
      }
    }

    return jsonOk(
      {
        ok: succeeded.length > 0 && failed.length === 0,
        partial: succeeded.length > 0 && failed.length > 0,
        total: entries.length,
        succeededCount: succeeded.length,
        failedCount: failed.length,
        listId: resolvedListId,
        listName: resolvedListName,
        succeeded,
        failed,
      },
      200,
      true
    );
  } catch (err) {
    return jsonError(err instanceof Error ? err.message : 'Batch capture failed', 400, true);
  }
}
