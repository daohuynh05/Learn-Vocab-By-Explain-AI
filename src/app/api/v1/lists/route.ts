import { resolveAuthContext } from '@/lib/db';
import { corsPreflight, jsonError, jsonOk } from '@/lib/http';

export async function OPTIONS() {
  return corsPreflight();
}

export async function GET(request: Request) {
  try {
    const auth = await resolveAuthContext(request);
    if (!auth) {
      return jsonError('Unauthorized. Hãy cung cấp Personal API Token hợp lệ.', 401, true);
    }
    const lists = await auth.repo.listVocabLists(auth.userId);
    return jsonOk({ ok: true, lists }, 200, true);
  } catch (err) {
    return jsonError(err instanceof Error ? err.message : 'Server error', 500, true);
  }
}

export async function POST(request: Request) {
  try {
    const auth = await resolveAuthContext(request);
    if (!auth) {
      return jsonError('Unauthorized', 401, true);
    }
    const body = (await request.json()) as {
      name?: string;
      description?: string;
      color?: string;
    };
    if (!body.name?.trim()) {
      return jsonError('Tên danh sách (name) không được để trống.', 400, true);
    }
    const list = await auth.repo.createVocabList(auth.userId, {
      name: body.name,
      description: body.description,
      color: body.color,
    });
    return jsonOk({ ok: true, list }, 201, true);
  } catch (err) {
    return jsonError(err instanceof Error ? err.message : 'Server error', 500, true);
  }
}
