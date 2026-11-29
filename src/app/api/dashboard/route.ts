import { resolveAuthContext } from '@/lib/db';
import { jsonError, jsonOk } from '@/lib/http';
import { getDashboardSummary } from '@/lib/services/vocab-service';

export async function GET(request: Request) {
  try {
    const auth = await resolveAuthContext(request);
    if (!auth) return jsonError('Unauthorized', 401);
    const summary = await getDashboardSummary(auth.repo, auth.userId);
    return jsonOk({ ok: true, data: summary });
  } catch (err) {
    return jsonError(err instanceof Error ? err.message : 'Dashboard load failed', 500);
  }
}
