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
  WordSource,
} from '@/lib/types';

export interface CreateWordInput {
  listId?: string | null;
  term: string;
  ipa?: string;
  pos?: string[];
  meaningVi?: string;
  meaningEn?: string;
  nuance?: string;
  collocations?: string[];
  examples?: string[];
  confusableWords?: Array<{ word: string; difference: string }>;
  contextSentence?: string;
  sourceUrl?: string;
  note?: string;
  tags?: string[];
  source?: WordSource;
}

export interface UpsertWordResult {
  word: VocabWord;
  duplicated: boolean;
}

export interface AppRepository {
  readonly mode: 'supabase' | 'local';

  // User & Settings
  getProfile(userId: string): Promise<UserProfile>;
  incrementAiCredits(userId: string): Promise<void>;
  touchStudyStreak(userId: string, todayIsoDate: string): Promise<UserProfile>;
  getSettings(userId: string): Promise<UserSettings>;
  updateSettings(userId: string, patch: Partial<UserSettings>): Promise<UserSettings>;

  // Personal API Tokens
  listApiTokens(userId: string): Promise<ApiToken[]>;
  createApiToken(
    userId: string,
    label: string,
    tokenPrefix: string,
    tokenHash: string
  ): Promise<ApiToken>;
  deleteApiToken(userId: string, tokenId: string): Promise<void>;
  resolveUserIdByTokenHash(tokenHash: string): Promise<string | null>;

  // Lists / Decks
  listVocabLists(userId: string): Promise<VocabList[]>;
  createVocabList(
    userId: string,
    input: { name: string; description?: string; color?: string }
  ): Promise<VocabList>;
  findOrCreateListByName(
    userId: string,
    name: string,
    description?: string
  ): Promise<VocabList>;

  // Words
  listWords(
    userId: string,
    filter?: {
      listId?: string;
      level?: number;
      dueOnly?: boolean;
      search?: string;
      includeArchived?: boolean;
    }
  ): Promise<VocabWord[]>;
  getWordById(userId: string, wordId: string): Promise<VocabWord | null>;
  upsertWord(userId: string, input: CreateWordInput): Promise<UpsertWordResult>;
  updateWord(
    userId: string,
    wordId: string,
    patch: Partial<VocabWord>
  ): Promise<VocabWord | null>;
  deleteWord(userId: string, wordId: string): Promise<void>;

  // Review Logs
  createReviewLog(
    userId: string,
    input: {
      wordId: string;
      stage: StudyStage;
      userResponse: string;
      aiFeedback: Record<string, unknown> | null;
      rating: 1 | 2 | 3 | 4;
    }
  ): Promise<ReviewLog>;
  countReviewsSince(userId: string, sinceIso: string): Promise<number>;

  // Daily Challenges
  getDailyChallenge(userId: string, dateStr: string): Promise<DailyChallenge | null>;
  listDailyChallenges(userId: string, limit?: number): Promise<DailyChallenge[]>;
  saveDailyChallenge(
    userId: string,
    input: {
      challengeDate: string;
      wordIds: string[];
      suggestedPrompts: string[];
    }
  ): Promise<DailyChallenge>;
  completeDailyChallenge(
    userId: string,
    challengeId: string,
    input: {
      submissionMode: 'writing' | 'speaking';
      submissionText: string;
      aiEvaluation: DailyEvaluation;
      score: number;
    }
  ): Promise<DailyChallenge>;
  markChallengeNotified(userId: string, challengeId: string): Promise<void>;

  // Shared Dictionary Cache
  getDictionaryCache(normalizedTerm: string): Promise<DictionaryCacheEntry | null>;
  setDictionaryCache(entry: DictionaryCacheEntry): Promise<void>;

  // Cron helper
  listNotifiableSettings(): Promise<UserSettings[]>;
}
