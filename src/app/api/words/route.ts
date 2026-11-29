import { resolveAuthContext } from '@/lib/db';
import { jsonError, jsonOk } from '@/lib/http';
import {
  captureAndEnrichWord,
  type CaptureWordPayload,
} from '@/lib/services/vocab-service';
import { STARTER_PACKS } from '@/lib/starter-packs';

export async function GET(request: Request) {
  try {
    const auth = await resolveAuthContext(request);
    if (!auth) return jsonError('Unauthorized', 401);

    const { searchParams } = new URL(request.url);
    const listId = searchParams.get('listId') || undefined;
    const levelParam = searchParams.get('level');
    const level = levelParam ? Number(levelParam) : undefined;
    const dueOnly = searchParams.get('dueOnly') === 'true';
    const search = searchParams.get('search') || undefined;

    const [words, lists] = await Promise.all([
      auth.repo.listWords(auth.userId, { listId, level, dueOnly, search }),
      auth.repo.listVocabLists(auth.userId),
    ]);

    return jsonOk({
      ok: true,
      words,
      lists,
      starterPacks: STARTER_PACKS.map((p) => ({
        id: p.id,
        name: p.name,
        description: p.description,
        color: p.color,
        level: p.level,
        wordCount: p.words.length,
      })),
    });
  } catch (err) {
    return jsonError(err instanceof Error ? err.message : 'Failed to list words', 500);
  }
}

export async function POST(request: Request) {
  try {
    const auth = await resolveAuthContext(request);
    if (!auth) return jsonError('Unauthorized', 401);

    const body = (await request.json()) as CaptureWordPayload & {
      action?: 'import_pack' | 'create_list';
      packId?: string;
      name?: string;
      description?: string;
      color?: string;
    };

    if (body.action === 'create_list') {
      if (!body.name?.trim()) return jsonError('Vui lòng nhập tên bộ từ.', 400);
      const list = await auth.repo.createVocabList(auth.userId, {
        name: body.name,
        description: body.description,
        color: body.color,
      });
      return jsonOk({ ok: true, list }, 201);
    }

    if (body.action === 'import_pack') {
      const pack = STARTER_PACKS.find((p) => p.id === body.packId);
      if (!pack) return jsonError('Không tìm thấy bộ từ mẫu.', 404);

      const list = await auth.repo.createVocabList(auth.userId, {
        name: pack.name,
        description: pack.description,
        color: pack.color,
      });

      let added = 0;
      for (const item of pack.words) {
        const res = await auth.repo.upsertWord(auth.userId, {
          listId: list.id,
          term: item.term,
          ipa: item.ipa,
          pos: item.pos,
          meaningVi: item.meaningVi,
          meaningEn: item.meaningEn,
          nuance: item.nuance,
          collocations: item.collocations,
          examples: item.examples,
          confusableWords: item.confusableWords,
          contextSentence: item.contextSentence,
          tags: item.tags,
          source: 'starter_pack',
        });
        if (!res.duplicated) added += 1;
      }

      return jsonOk({ ok: true, list, addedCount: added, totalInPack: pack.words.length }, 201);
    }

    const res = await captureAndEnrichWord(auth.repo, auth.userId, {
      ...body,
      source: body.source || 'manual',
    });
    return jsonOk({ ok: true, ...res }, res.duplicated ? 200 : 201);
  } catch (err) {
    return jsonError(err instanceof Error ? err.message : 'Failed to create word', 400);
  }
}
