/**
 * Drop-in adapter for Auto_Vocab_Study4 (https://github.com/daohuynh05/Auto_Vocab_Study4)
 *
 * Mirrors the exact function signatures of `src/background/study4-api.js`:
 * - fetchExplainAiLists(config)
 * - directSaveToExplainAi(entry, config, preferredListId)
 * - batchSaveToExplainAi(entries, config, options, onItemSuccess)
 */

function buildHeaders(apiToken) {
  return {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${String(apiToken || '').trim()}`,
  };
}

export async function fetchExplainAiLists({ baseUrl, apiToken }) {
  const url = `${String(baseUrl || '').replace(/\/$/, '')}/api/v1/lists`;
  const res = await fetch(url, { headers: buildHeaders(apiToken) });
  const json = await res.json();
  if (!res.ok || !json.ok) {
    return { ok: false, error: { message: json.error || `HTTP ${res.status}` } };
  }
  return { ok: true, lists: json.lists || [] };
}

export async function directSaveToExplainAi(entry, { baseUrl, apiToken }, preferredListId = '') {
  const url = `${String(baseUrl || '').replace(/\/$/, '')}/api/v1/words/capture`;
  const res = await fetch(url, {
    method: 'POST',
    headers: buildHeaders(apiToken),
    body: JSON.stringify({
      word: entry.word,
      phonetic: entry.phonetic,
      pos: entry.pos,
      definitions: entry.definitions,
      examples: entry.examples,
      note: entry.note,
      context: entry.context || '',
      sourceUrl: entry.sourceUrl || '',
      listId: preferredListId || '',
      source: 'extension',
    }),
  });
  const json = await res.json();
  if (!res.ok || !json.ok) {
    return { ok: false, error: { message: json.error || `HTTP ${res.status}` } };
  }
  return {
    ok: true,
    id: json.id,
    listName: json.listName || 'Inbox',
    duplicated: Boolean(json.duplicated),
  };
}

export async function batchSaveToExplainAi(
  entries,
  { baseUrl, apiToken },
  options = {},
  onItemSuccess = null
) {
  const url = `${String(baseUrl || '').replace(/\/$/, '')}/api/v1/words/batch`;
  const res = await fetch(url, {
    method: 'POST',
    headers: buildHeaders(apiToken),
    body: JSON.stringify({
      listId: options.termListId || options.listId || '',
      newListTitle: options.newListTitle || '',
      newListDescription: options.newListDescription || '',
      entries: (entries || []).map((entry) => ({
        word: entry.word,
        phonetic: entry.phonetic,
        pos: entry.pos,
        definitions: entry.definitions,
        examples: entry.examples,
        note: entry.note,
        source: 'extension',
      })),
    }),
  });
  const json = await res.json();
  if (!res.ok) {
    return { ok: false, error: { message: json.error || `HTTP ${res.status}` } };
  }

  if (typeof onItemSuccess === 'function' && Array.isArray(json.succeeded)) {
    for (const item of json.succeeded) {
      const matched = entries.find(
        (e) => String(e.word || '').toLowerCase() === String(item.word || '').toLowerCase()
      );
      if (matched) {
        await onItemSuccess(matched, { id: item.id, listName: json.listName || '' });
      }
    }
  }
  return json;
}
