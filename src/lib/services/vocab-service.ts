import { resolveAIAdapter } from '@/lib/ai/factory';
import { normalizeTerm } from '@/lib/crypto';
import type { AppRepository } from '@/lib/db/repository';
import { isWordDue } from '@/lib/srs/fsrs';
import type {
  DailyChallenge,
  DashboardSummary,
  VocabWord,
  WordSource,
} from '@/lib/types';

export interface CaptureWordPayload {
  word?: string;
  term?: string;
  text?: string;
  phonetic?: string;
  ipa?: string;
  pos?: string[] | string;
  definitions?: string[] | string;
  meaningVi?: string;
  meaningEn?: string;
  examples?: string[] | string;
  context?: string;
  contextSentence?: string;
  sentence?: string;
  sourceUrl?: string;
  url?: string;
  note?: string;
  tags?: string[];
  listId?: string;
  termListId?: string;
  newListTitle?: string;
  newListDescription?: string;
  source?: WordSource;
  skipAiEnrich?: boolean;
}

function toStringArray(input?: string[] | string): string[] {
  if (Array.isArray(input)) {
    return input.map((s) => String(s).trim()).filter(Boolean);
  }
  if (typeof input === 'string' && input.trim()) {
    return input
      .split(/[\n;]+/)
      .map((s) => s.trim())
      .filter(Boolean);
  }
  return [];
}

/**
 * Capture and enrich a vocabulary word.
 * Compatible with Auto_Vocab_Study4 payload AND lightweight iOS Shortcut payload.
 */
export async function captureAndEnrichWord(
  repo: AppRepository,
  userId: string,
  payload: CaptureWordPayload
): Promise<{ word: VocabWord; duplicated: boolean; listName: string; aiEnriched: boolean }> {
  const rawTerm = (payload.word || payload.term || payload.text || '').trim();
  if (!rawTerm) {
    throw new Error('Thiếu từ vựng cần lưu (word / term).');
  }

  let resolvedListId = payload.listId || payload.termListId || null;
  let resolvedListName = '';

  if (payload.newListTitle?.trim()) {
    const createdList = await repo.findOrCreateListByName(
      userId,
      payload.newListTitle.trim(),
      payload.newListDescription || ''
    );
    resolvedListId = createdList.id;
    resolvedListName = createdList.name;
  }

  const incomingIpa = (payload.ipa || payload.phonetic || '').trim();
  const incomingPos = toStringArray(payload.pos);
  const incomingDefs = toStringArray(payload.definitions);
  const incomingMeaningVi = (payload.meaningVi || incomingDefs.join('; ')).trim();
  const incomingExamples = toStringArray(payload.examples);
  const incomingContext = (
    payload.contextSentence ||
    payload.context ||
    payload.sentence ||
    ''
  ).trim();
  const incomingUrl = (payload.sourceUrl || payload.url || '').trim();

  const norm = normalizeTerm(rawTerm);
  let enriched = {
    ipa: incomingIpa,
    pos: incomingPos,
    meaningVi: incomingMeaningVi,
    meaningEn: payload.meaningEn?.trim() || '',
    nuance: '',
    collocations: [] as string[],
    examples: incomingExamples,
    confusableWords: [] as Array<{ word: string; difference: string }>,
  };

  let aiEnriched = false;

  // 1. Check Shared Dictionary Cache first (0 AI token!)
  const cached = await repo.getDictionaryCache(norm);
  if (cached) {
    enriched = {
      ipa: enriched.ipa || cached.ipa,
      pos: enriched.pos.length ? enriched.pos : cached.pos,
      meaningVi: enriched.meaningVi || cached.meaningVi,
      meaningEn: enriched.meaningEn || cached.meaningEn,
      nuance: cached.nuance,
      collocations: cached.collocations,
      examples: enriched.examples.length ? enriched.examples : cached.examples,
      confusableWords: cached.confusableWords,
    };
  }

  // 2. Call AI only for missing enrichment fields (saves tokens for Auto_Vocab_Study4 entries!)
  const needsEnrich =
    !payload.skipAiEnrich &&
    (!enriched.meaningVi || !enriched.meaningEn || !enriched.collocations.length || !enriched.ipa);

  if (needsEnrich) {
    try {
      const [settings, profile] = await Promise.all([
        repo.getSettings(userId),
        repo.getProfile(userId),
      ]);
      const aiCtx = resolveAIAdapter(settings, profile);
      if (!aiCtx.quotaExceeded) {
        const aiData = await aiCtx.adapter.enrichWord({
          term: rawTerm,
          contextSentence: incomingContext,
          existingMeaningVi: enriched.meaningVi,
          existingIpa: enriched.ipa,
          existingPos: enriched.pos,
          existingExamples: enriched.examples,
        });

        enriched = {
          ipa: enriched.ipa || aiData.ipa,
          pos: enriched.pos.length ? enriched.pos : aiData.pos,
          meaningVi: enriched.meaningVi || aiData.meaningVi,
          meaningEn: enriched.meaningEn || aiData.meaningEn,
          nuance: enriched.nuance || aiData.nuance,
          collocations: enriched.collocations.length
            ? enriched.collocations
            : aiData.collocations,
          examples: enriched.examples.length ? enriched.examples : aiData.examples,
          confusableWords: enriched.confusableWords.length
            ? enriched.confusableWords
            : aiData.confusableWords,
        };

        aiEnriched = aiCtx.source !== 'heuristic';
        if (aiCtx.source === 'system') {
          await repo.incrementAiCredits(userId);
        }
        if (aiEnriched) {
          await repo.setDictionaryCache({
            normalizedTerm: norm,
            term: rawTerm,
            ...enriched,
            updatedAt: new Date().toISOString(),
          });
        }
      }
    } catch {
      // Never block word capture if AI provider temporarily fails
    }
  }

  const { word, duplicated } = await repo.upsertWord(userId, {
    listId: resolvedListId,
    term: rawTerm,
    ipa: enriched.ipa,
    pos: enriched.pos,
    meaningVi: enriched.meaningVi,
    meaningEn: enriched.meaningEn,
    nuance: enriched.nuance,
    collocations: enriched.collocations,
    examples: enriched.examples,
    confusableWords: enriched.confusableWords,
    contextSentence: incomingContext,
    sourceUrl: incomingUrl,
    note: payload.note?.trim() || '',
    tags: payload.tags || [],
    source: payload.source || 'manual',
  });

  if (!resolvedListName && word.listId) {
    const lists = await repo.listVocabLists(userId);
    resolvedListName = lists.find((l) => l.id === word.listId)?.name || 'Inbox';
  }

  return { word, duplicated, listName: resolvedListName || 'Inbox', aiEnriched };
}

export function getTodayDateForTimezone(timezone = 'Asia/Ho_Chi_Minh'): string {
  try {
    return new Intl.DateTimeFormat('en-CA', {
      timeZone: timezone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(new Date());
  } catch {
    return new Date().toISOString().slice(0, 10);
  }
}

export function buildSuggestedPrompts(words: VocabWord[]): string[] {
  const sample = words.map((w) => w.term).join(', ');
  return [
    `Kể lại một trải nghiệm gần đây trong công việc hoặc học tập có sử dụng tự nhiên các từ: ${sample}.`,
    `Chia sẻ quan điểm cá nhân (60–120 từ) về một xu hướng công nghệ/đời sống hiện nay bằng bộ từ hôm nay.`,
    `Viết một đoạn hội thoại ngắn hoặc email gửi đồng nghiệp lồng ghép đủ ${words.length} từ mục tiêu.`,
  ];
}

/**
 * Get or generate today's N-word Daily Challenge prioritizing Golden Time (due) words + high-encounter words.
 */
export async function getOrCreateTodayChallenge(
  repo: AppRepository,
  userId: string,
  forceRegenerate = false
): Promise<DailyChallenge | null> {
  const settings = await repo.getSettings(userId);
  const todayStr = getTodayDateForTimezone(settings.timezone);

  if (!forceRegenerate) {
    const existing = await repo.getDailyChallenge(userId, todayStr);
    if (existing && existing.words && existing.words.length > 0) {
      return existing;
    }
  }

  const allWords = await repo.listWords(userId);
  if (allWords.length === 0) return null;

  const now = new Date();
  const scored = [...allWords].sort((a, b) => {
    const aDue = isWordDue(a, now) ? 1 : 0;
    const bDue = isWordDue(b, now) ? 1 : 0;
    if (aDue !== bDue) return bDue - aDue;
    // Prefer words encountered often or in intermediate levels ready for active output
    const aPriority = a.encounterCount * 2 + (a.masteryLevel >= 2 && a.masteryLevel <= 4 ? 3 : 0);
    const bPriority = b.encounterCount * 2 + (b.masteryLevel >= 2 && b.masteryLevel <= 4 ? 3 : 0);
    if (aPriority !== bPriority) return bPriority - aPriority;
    return a.nextReviewAt.localeCompare(b.nextReviewAt);
  });

  const targetCount = Math.min(settings.dailyWordCount || 5, scored.length);
  const selected = scored.slice(0, targetCount);

  return repo.saveDailyChallenge(userId, {
    challengeDate: todayStr,
    wordIds: selected.map((w) => w.id),
    suggestedPrompts: buildSuggestedPrompts(selected),
  });
}

export async function getDashboardSummary(
  repo: AppRepository,
  userId: string
): Promise<DashboardSummary> {
  const [profile, words, lists, todayChallenge] = await Promise.all([
    repo.getProfile(userId),
    repo.listWords(userId),
    repo.listVocabLists(userId),
    getOrCreateTodayChallenge(repo, userId),
  ]);

  const now = new Date();
  const startOfDay = new Date();
  startOfDay.setHours(0, 0, 0, 0);
  const todayReviewedCount = await repo.countReviewsSince(userId, startOfDay.toISOString());

  const levelCounts: Record<1 | 2 | 3 | 4 | 5, number> = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
  let dueCount = 0;
  let nextUpcomingMs: number | null = null;

  for (const w of words) {
    levelCounts[w.masteryLevel] += 1;
    const dueMs = new Date(w.nextReviewAt).getTime();
    if (dueMs <= now.getTime()) {
      dueCount += 1;
    } else if (nextUpcomingMs === null || dueMs < nextUpcomingMs) {
      nextUpcomingMs = dueMs;
    }
  }

  return {
    profile,
    totalWords: words.length,
    dueCount,
    nextGoldenTime:
      dueCount > 0
        ? now.toISOString()
        : nextUpcomingMs
          ? new Date(nextUpcomingMs).toISOString()
          : null,
    levelCounts,
    todayReviewedCount,
    todayChallenge,
    lists,
    storageMode: repo.mode,
    appMode: process.env.APP_MODE === 'saas' ? 'saas' : 'personal',
  };
}
