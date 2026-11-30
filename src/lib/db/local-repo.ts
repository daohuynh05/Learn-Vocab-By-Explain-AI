import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { normalizeTerm } from '@/lib/crypto';
import { STARTER_PACKS } from '@/lib/starter-packs';
import type {
  ApiToken,
  DailyChallenge,
  DailyEvaluation,
  DictionaryCacheEntry,
  ReviewLog,
  StudyStage,
  UserProfile,
  UserSettings,
  VocabList,
  VocabWord,
} from '@/lib/types';
import type { AppRepository, CreateWordInput, UpsertWordResult } from './repository';

export const LOCAL_DEMO_USER_ID = 'local-user-default';

interface LocalDbSchema {
  profiles: Record<string, UserProfile>;
  settings: Record<string, UserSettings>;
  apiTokens: ApiToken[];
  lists: VocabList[];
  words: VocabWord[];
  reviewLogs: ReviewLog[];
  dailyChallenges: DailyChallenge[];
  dictionaryCache: Record<string, DictionaryCacheEntry>;
}

const DB_FILE =
  process.env.VERCEL === '1'
    ? path.join('/tmp', 'explain-vocab-local-db.json')
    : path.join(process.cwd(), '.data', 'local-db.json');

let writeChain: Promise<unknown> = Promise.resolve();

function todayDateString(): string {
  return new Date().toISOString().slice(0, 10);
}

function createInitialDb(): LocalDbSchema {
  const now = new Date();
  const nowIso = now.toISOString();
  const today = todayDateString();

  const inboxId = 'list-inbox-default';
  const ieltsListId = 'list-ielts-starter';

  // Seed 6 rich starter words across levels so the Mochi 5-level chart & Golden Time shine immediately
  const starterWords = STARTER_PACKS[0].words;
  const seededWords: VocabWord[] = starterWords.map((item, idx) => {
    const masteryLevel = ([1, 1, 2, 2, 3, 4][idx] || 1) as 1 | 2 | 3 | 4 | 5;
    const dueOffsetHours = idx < 4 ? -2 : idx === 4 ? 12 : 72;
    const nextReview = new Date(now.getTime() + dueOffsetHours * 3600 * 1000).toISOString();

    return {
      id: `word-seed-${idx + 1}`,
      userId: LOCAL_DEMO_USER_ID,
      listId: ieltsListId,
      term: item.term,
      normalizedTerm: normalizeTerm(item.term),
      ipa: item.ipa,
      pos: item.pos,
      meaningVi: item.meaningVi,
      meaningEn: item.meaningEn,
      nuance: item.nuance,
      collocations: item.collocations,
      examples: item.examples,
      confusableWords: item.confusableWords,
      contextSentence: item.contextSentence,
      sourceUrl: '',
      note: '',
      tags: item.tags,
      source: 'starter_pack',
      encounterCount: 1,
      masteryLevel,
      fsrsState: masteryLevel === 1 ? 0 : 2,
      fsrsStability: [0, 0, 3.2, 4.1, 9.5, 22.0][idx] || 0,
      fsrsDifficulty: 5.0,
      fsrsElapsedDays: idx,
      fsrsScheduledDays: idx * 2,
      fsrsReps: masteryLevel === 1 ? 0 : masteryLevel,
      fsrsLapses: 0,
      lastReviewAt: masteryLevel === 1 ? null : new Date(now.getTime() - 86400000).toISOString(),
      nextReviewAt: nextReview,
      archived: false,
      createdAt: nowIso,
      updatedAt: nowIso,
    };
  });

  return {
    profiles: {
      [LOCAL_DEMO_USER_ID]: {
        id: LOCAL_DEMO_USER_ID,
        email: 'learner@explain-ai.local',
        displayName: 'Bạn Học Từ Vựng',
        planTier: 'free',
        streakDays: 3,
        lastStudiedDate: today,
        aiCreditsUsedToday: 0,
        aiCreditsResetAt: today,
      },
    },
    settings: {
      [LOCAL_DEMO_USER_ID]: {
        userId: LOCAL_DEMO_USER_ID,
        dailyWordCount: 5,
        notifyTime: '20:00',
        timezone: 'Asia/Ho_Chi_Minh',
        notifyChannel: 'telegram',
        telegramChatId: '',
        zaloUid: '',
        webhookUrl: '',
        targetLevel: 'B1',
        explainLanguage: 'both',
        aiProvider: 'gemini',
        aiModel: 'gemini-2.5-flash',
        aiBaseUrl: '',
        encryptedApiKey: '',
      },
    },
    apiTokens: [],
    lists: [
      {
        id: inboxId,
        userId: LOCAL_DEMO_USER_ID,
        name: 'Inbox',
        description: 'Từ vựng lưu nhanh từ iOS Shortcut & Browser Extension',
        color: '#059669',
        isDefault: true,
        createdAt: nowIso,
        updatedAt: nowIso,
      },
      {
        id: ieltsListId,
        userId: LOCAL_DEMO_USER_ID,
        name: 'IELTS Core',
        description: 'Bộ từ mẫu khởi động nhanh — Học thuật & Viết luận',
        color: '#D97706',
        isDefault: false,
        createdAt: nowIso,
        updatedAt: nowIso,
      },
    ],
    words: seededWords,
    reviewLogs: [],
    dailyChallenges: [],
    dictionaryCache: {},
  };
}

async function readDb(): Promise<LocalDbSchema> {
  try {
    const raw = await fs.readFile(DB_FILE, 'utf8');
    return JSON.parse(raw) as LocalDbSchema;
  } catch {
    const initial = createInitialDb();
    await fs.mkdir(path.dirname(DB_FILE), { recursive: true });
    await fs.writeFile(DB_FILE, JSON.stringify(initial, null, 2), 'utf8');
    return initial;
  }
}

async function mutateDb<T>(mutator: (db: LocalDbSchema) => T | Promise<T>): Promise<T> {
  const run = async () => {
    const db = await readDb();
    const result = await mutator(db);
    await fs.mkdir(path.dirname(DB_FILE), { recursive: true });
    await fs.writeFile(DB_FILE, JSON.stringify(db, null, 2), 'utf8');
    return result;
  };
  const next = writeChain.then(run, run);
  writeChain = next.catch(() => {});
  return next;
}

export class LocalFileRepository implements AppRepository {
  readonly mode = 'local' as const;

  async getProfile(userId: string): Promise<UserProfile> {
    return mutateDb((db) => {
      const today = todayDateString();
      let profile = db.profiles[userId];
      if (!profile) {
        profile = {
          id: userId,
          email: 'learner@explain-ai.local',
          displayName: 'Bạn Học Từ Vựng',
          planTier: 'free',
          streakDays: 0,
          lastStudiedDate: null,
          aiCreditsUsedToday: 0,
          aiCreditsResetAt: today,
        };
        db.profiles[userId] = profile;
      }
      if (profile.aiCreditsResetAt !== today) {
        profile.aiCreditsUsedToday = 0;
        profile.aiCreditsResetAt = today;
      }
      return { ...profile };
    });
  }

  async incrementAiCredits(userId: string): Promise<void> {
    await mutateDb((db) => {
      const today = todayDateString();
      const profile = db.profiles[userId];
      if (!profile) return;
      if (profile.aiCreditsResetAt !== today) {
        profile.aiCreditsUsedToday = 1;
        profile.aiCreditsResetAt = today;
      } else {
        profile.aiCreditsUsedToday += 1;
      }
    });
  }

  async touchStudyStreak(userId: string, todayIsoDate: string): Promise<UserProfile> {
    return mutateDb((db) => {
      const profile = db.profiles[userId];
      if (!profile) {
        throw new Error('Profile not found');
      }
      if (profile.lastStudiedDate === todayIsoDate) {
        return { ...profile };
      }

      const yesterday = new Date(new Date(todayIsoDate).getTime() - 86400000)
        .toISOString()
        .slice(0, 10);

      profile.streakDays =
        profile.lastStudiedDate === yesterday ? profile.streakDays + 1 : 1;
      profile.lastStudiedDate = todayIsoDate;
      return { ...profile };
    });
  }

  async getSettings(userId: string): Promise<UserSettings> {
    return mutateDb((db) => {
      let s = db.settings[userId];
      if (!s) {
        s = {
          userId,
          dailyWordCount: 5,
          notifyTime: '20:00',
          timezone: 'Asia/Ho_Chi_Minh',
          notifyChannel: 'telegram',
          telegramChatId: '',
          zaloUid: '',
          webhookUrl: '',
          targetLevel: 'B1',
          explainLanguage: 'both',
          aiProvider: 'gemini',
          aiModel: 'gemini-2.5-flash',
          aiBaseUrl: '',
          encryptedApiKey: '',
        };
        db.settings[userId] = s;
      }
      return { ...s, hasPersonalApiKey: Boolean(s.encryptedApiKey) };
    });
  }

  async updateSettings(userId: string, patch: Partial<UserSettings>): Promise<UserSettings> {
    return mutateDb((db) => {
      const current = db.settings[userId] || {
        userId,
        dailyWordCount: 5,
        notifyTime: '20:00',
        timezone: 'Asia/Ho_Chi_Minh',
        notifyChannel: 'telegram' as const,
        telegramChatId: '',
        zaloUid: '',
        webhookUrl: '',
        targetLevel: 'B1' as const,
        explainLanguage: 'both' as const,
        aiProvider: 'gemini' as const,
        aiModel: 'gemini-2.5-flash',
        aiBaseUrl: '',
        encryptedApiKey: '',
      };
      const updated = { ...current, ...patch, userId };
      db.settings[userId] = updated;
      return { ...updated, hasPersonalApiKey: Boolean(updated.encryptedApiKey) };
    });
  }

  async listApiTokens(userId: string): Promise<ApiToken[]> {
    const db = await readDb();
    return db.apiTokens
      .filter((t) => t.userId === userId)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }

  async createApiToken(
    userId: string,
    label: string,
    tokenPrefix: string,
    tokenHash: string
  ): Promise<ApiToken> {
    return mutateDb((db) => {
      const token: ApiToken = {
        id: crypto.randomUUID(),
        userId,
        label: label.trim() || 'API Token',
        tokenPrefix,
        tokenHash,
        lastUsedAt: null,
        createdAt: new Date().toISOString(),
      };
      db.apiTokens.unshift(token);
      return token;
    });
  }

  async deleteApiToken(userId: string, tokenId: string): Promise<void> {
    await mutateDb((db) => {
      db.apiTokens = db.apiTokens.filter(
        (t) => !(t.userId === userId && t.id === tokenId)
      );
    });
  }

  async resolveUserIdByTokenHash(tokenHash: string): Promise<string | null> {
    return mutateDb((db) => {
      const match = db.apiTokens.find((t) => t.tokenHash === tokenHash);
      if (!match) return null;
      match.lastUsedAt = new Date().toISOString();
      return match.userId;
    });
  }

  async listVocabLists(userId: string): Promise<VocabList[]> {
    const db = await readDb();
    const userWords = db.words.filter((w) => w.userId === userId && !w.archived);
    return db.lists
      .filter((l) => l.userId === userId)
      .map((l) => ({
        ...l,
        wordCount: userWords.filter((w) => w.listId === l.id).length,
      }));
  }

  async createVocabList(
    userId: string,
    input: { name: string; description?: string; color?: string }
  ): Promise<VocabList> {
    return mutateDb((db) => {
      const existing = db.lists.find(
        (l) => l.userId === userId && l.name.toLowerCase() === input.name.trim().toLowerCase()
      );
      if (existing) return existing;
      const nowIso = new Date().toISOString();
      const list: VocabList = {
        id: crypto.randomUUID(),
        userId,
        name: input.name.trim(),
        description: input.description?.trim() || '',
        color: input.color || '#059669',
        isDefault: false,
        createdAt: nowIso,
        updatedAt: nowIso,
      };
      db.lists.push(list);
      return list;
    });
  }

  async findOrCreateListByName(
    userId: string,
    name: string,
    description?: string
  ): Promise<VocabList> {
    return this.createVocabList(userId, { name, description });
  }

  async listWords(
    userId: string,
    filter?: {
      listId?: string;
      level?: number;
      dueOnly?: boolean;
      search?: string;
      includeArchived?: boolean;
    }
  ): Promise<VocabWord[]> {
    const db = await readDb();
    const listNameMap = new Map(db.lists.map((l) => [l.id, l.name]));
    const nowMs = Date.now();
    const q = filter?.search?.trim().toLowerCase() || '';

    return db.words
      .filter((w) => {
        if (w.userId !== userId) return false;
        if (!filter?.includeArchived && w.archived) return false;
        if (filter?.listId && w.listId !== filter.listId) return false;
        if (filter?.level && w.masteryLevel !== filter.level) return false;
        if (filter?.dueOnly && new Date(w.nextReviewAt).getTime() > nowMs) return false;
        if (
          q &&
          !w.term.toLowerCase().includes(q) &&
          !w.meaningVi.toLowerCase().includes(q) &&
          !w.meaningEn.toLowerCase().includes(q) &&
          !w.tags.some((t) => t.toLowerCase().includes(q))
        ) {
          return false;
        }
        return true;
      })
      .map((w) => ({
        ...w,
        listName: w.listId ? listNameMap.get(w.listId) || '' : '',
      }))
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }

  async getWordById(userId: string, wordId: string): Promise<VocabWord | null> {
    const db = await readDb();
    const word = db.words.find((w) => w.userId === userId && w.id === wordId);
    if (!word) return null;
    const list = db.lists.find((l) => l.id === word.listId);
    return { ...word, listName: list?.name || '' };
  }

  async upsertWord(userId: string, input: CreateWordInput): Promise<UpsertWordResult> {
    return mutateDb((db) => {
      const norm = normalizeTerm(input.term);
      const nowIso = new Date().toISOString();
      const defaultList = db.lists.find((l) => l.userId === userId && l.isDefault);
      const resolvedListId = input.listId || defaultList?.id || null;

      const existing = db.words.find(
        (w) => w.userId === userId && w.normalizedTerm === norm
      );

      if (existing) {
        existing.encounterCount += 1;
        existing.archived = false;
        if (input.ipa && !existing.ipa) existing.ipa = input.ipa;
        if (input.pos?.length && !existing.pos.length) existing.pos = input.pos;
        if (input.meaningVi && !existing.meaningVi) existing.meaningVi = input.meaningVi;
        if (input.meaningEn && !existing.meaningEn) existing.meaningEn = input.meaningEn;
        if (input.nuance && !existing.nuance) existing.nuance = input.nuance;
        if (input.collocations?.length && !existing.collocations.length) {
          existing.collocations = input.collocations;
        }
        if (input.examples?.length) {
          existing.examples = Array.from(new Set([...existing.examples, ...input.examples])).slice(0, 6);
        }
        if (input.contextSentence) existing.contextSentence = input.contextSentence;
        if (input.sourceUrl) existing.sourceUrl = input.sourceUrl;
        if (input.note) existing.note = input.note;
        if (input.tags?.length) {
          existing.tags = Array.from(new Set([...existing.tags, ...input.tags]));
        }
        existing.updatedAt = nowIso;
        return { word: { ...existing }, duplicated: true };
      }

      const word: VocabWord = {
        id: crypto.randomUUID(),
        userId,
        listId: resolvedListId,
        term: input.term.trim(),
        normalizedTerm: norm,
        ipa: input.ipa || '',
        pos: input.pos || [],
        meaningVi: input.meaningVi || '',
        meaningEn: input.meaningEn || '',
        nuance: input.nuance || '',
        collocations: input.collocations || [],
        examples: input.examples || [],
        confusableWords: input.confusableWords || [],
        contextSentence: input.contextSentence || '',
        sourceUrl: input.sourceUrl || '',
        note: input.note || '',
        tags: input.tags || [],
        source: input.source || 'manual',
        encounterCount: 1,
        masteryLevel: 1,
        fsrsState: 0,
        fsrsStability: 0,
        fsrsDifficulty: 0,
        fsrsElapsedDays: 0,
        fsrsScheduledDays: 0,
        fsrsReps: 0,
        fsrsLapses: 0,
        lastReviewAt: null,
        nextReviewAt: nowIso,
        archived: false,
        createdAt: nowIso,
        updatedAt: nowIso,
      };
      db.words.unshift(word);
      return { word: { ...word }, duplicated: false };
    });
  }

  async updateWord(
    userId: string,
    wordId: string,
    patch: Partial<VocabWord>
  ): Promise<VocabWord | null> {
    return mutateDb((db) => {
      const idx = db.words.findIndex((w) => w.userId === userId && w.id === wordId);
      if (idx === -1) return null;
      const updated: VocabWord = {
        ...db.words[idx],
        ...patch,
        id: wordId,
        userId,
        updatedAt: new Date().toISOString(),
      };
      db.words[idx] = updated;
      return { ...updated };
    });
  }

  async deleteWord(userId: string, wordId: string): Promise<void> {
    await mutateDb((db) => {
      db.words = db.words.filter((w) => !(w.userId === userId && w.id === wordId));
    });
  }

  async createReviewLog(
    userId: string,
    input: {
      wordId: string;
      stage: StudyStage;
      userResponse: string;
      aiFeedback: Record<string, unknown> | null;
      rating: 1 | 2 | 3 | 4;
    }
  ): Promise<ReviewLog> {
    return mutateDb((db) => {
      const log: ReviewLog = {
        id: crypto.randomUUID(),
        userId,
        wordId: input.wordId,
        stage: input.stage,
        userResponse: input.userResponse,
        aiFeedback: input.aiFeedback,
        rating: input.rating,
        reviewedAt: new Date().toISOString(),
      };
      db.reviewLogs.unshift(log);
      return log;
    });
  }

  async countReviewsSince(userId: string, sinceIso: string): Promise<number> {
    const db = await readDb();
    const sinceMs = new Date(sinceIso).getTime();
    return db.reviewLogs.filter(
      (r) => r.userId === userId && new Date(r.reviewedAt).getTime() >= sinceMs
    ).length;
  }

  async getDailyChallenge(userId: string, dateStr: string): Promise<DailyChallenge | null> {
    const db = await readDb();
    const ch = db.dailyChallenges.find(
      (c) => c.userId === userId && c.challengeDate === dateStr
    );
    if (!ch) return null;
    const words = ch.wordIds
      .map((id) => db.words.find((w) => w.id === id))
      .filter((w): w is VocabWord => Boolean(w));
    return { ...ch, words };
  }

  async listDailyChallenges(userId: string, limit = 10): Promise<DailyChallenge[]> {
    const db = await readDb();
    return db.dailyChallenges
      .filter((c) => c.userId === userId)
      .sort((a, b) => b.challengeDate.localeCompare(a.challengeDate))
      .slice(0, limit)
      .map((ch) => ({
        ...ch,
        words: ch.wordIds
          .map((id) => db.words.find((w) => w.id === id))
          .filter((w): w is VocabWord => Boolean(w)),
      }));
  }

  async saveDailyChallenge(
    userId: string,
    input: { challengeDate: string; wordIds: string[]; suggestedPrompts: string[] }
  ): Promise<DailyChallenge> {
    return mutateDb((db) => {
      const existing = db.dailyChallenges.find(
        (c) => c.userId === userId && c.challengeDate === input.challengeDate
      );
      if (existing) {
        existing.wordIds = input.wordIds;
        existing.suggestedPrompts = input.suggestedPrompts;
        return {
          ...existing,
          words: existing.wordIds
            .map((id) => db.words.find((w) => w.id === id))
            .filter((w): w is VocabWord => Boolean(w)),
        };
      }
      const ch: DailyChallenge = {
        id: crypto.randomUUID(),
        userId,
        challengeDate: input.challengeDate,
        wordIds: input.wordIds,
        suggestedPrompts: input.suggestedPrompts,
        status: 'pending',
        submissionMode: null,
        submissionText: null,
        aiEvaluation: null,
        score: null,
        notifiedAt: null,
        submittedAt: null,
        createdAt: new Date().toISOString(),
      };
      db.dailyChallenges.unshift(ch);
      return {
        ...ch,
        words: ch.wordIds
          .map((id) => db.words.find((w) => w.id === id))
          .filter((w): w is VocabWord => Boolean(w)),
      };
    });
  }

  async completeDailyChallenge(
    userId: string,
    challengeId: string,
    input: {
      submissionMode: 'writing' | 'speaking';
      submissionText: string;
      aiEvaluation: DailyEvaluation;
      score: number;
    }
  ): Promise<DailyChallenge> {
    return mutateDb((db) => {
      const ch = db.dailyChallenges.find((c) => c.userId === userId && c.id === challengeId);
      if (!ch) throw new Error('Challenge not found');
      ch.status = 'completed';
      ch.submissionMode = input.submissionMode;
      ch.submissionText = input.submissionText;
      ch.aiEvaluation = input.aiEvaluation;
      ch.score = input.score;
      ch.submittedAt = new Date().toISOString();
      return {
        ...ch,
        words: ch.wordIds
          .map((id) => db.words.find((w) => w.id === id))
          .filter((w): w is VocabWord => Boolean(w)),
      };
    });
  }

  async markChallengeNotified(userId: string, challengeId: string): Promise<void> {
    await mutateDb((db) => {
      const ch = db.dailyChallenges.find((c) => c.userId === userId && c.id === challengeId);
      if (ch) ch.notifiedAt = new Date().toISOString();
    });
  }

  async getDictionaryCache(normalizedTerm: string): Promise<DictionaryCacheEntry | null> {
    const db = await readDb();
    return db.dictionaryCache[normalizedTerm] || null;
  }

  async setDictionaryCache(entry: DictionaryCacheEntry): Promise<void> {
    await mutateDb((db) => {
      db.dictionaryCache[entry.normalizedTerm] = entry;
    });
  }

  async listNotifiableSettings(): Promise<UserSettings[]> {
    const db = await readDb();
    return Object.values(db.settings).filter((s) => s.notifyChannel !== 'none');
  }
}
