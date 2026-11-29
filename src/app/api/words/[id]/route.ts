import { resolveAuthContext } from '@/lib/db';
import { jsonError, jsonOk } from '@/lib/http';
import type { VocabWord } from '@/lib/types';

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await resolveAuthContext(request);
    if (!auth) return jsonError('Unauthorized', 401);
    const { id } = await context.params;
    const patch = (await request.json()) as Partial<VocabWord>;
    const updated = await auth.repo.updateWord(auth.userId, id, patch);
    if (!updated) return jsonError('Không tìm thấy từ vựng.', 404);
    return jsonOk({ ok: true, word: updated });
  } catch (err) {
    return jsonError(err instanceof Error ? err.message : 'Update failed', 400);
  }
}

export async function DELETE(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await resolveAuthContext(request);
    if (!auth) return jsonError('Unauthorized', 401);
    const { id } = await context.params;
    await auth.repo.deleteWord(auth.userId, id);
    return jsonOk({ ok: true });
  } catch (err) {
    return jsonError(err instanceof Error ? err.message : 'Delete failed', 400);
  }
}
