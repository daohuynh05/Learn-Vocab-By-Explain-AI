export type AIProviderId = 'gemini' | 'deepseek' | 'openai' | 'custom';
export type TargetLevel = 'A2' | 'B1' | 'B2' | 'C1';
export type ExplainLanguage = 'vi' | 'en' | 'both';
export type NotifyChannel = 'telegram' | 'webhook' | 'zalo' | 'none';
export type StudyStage = 'flashcard_recall' | 'explain_ai' | 'sentence' | 'daily_challenge';
export type WordSource = 'manual' | 'extension' | 'ios_shortcut' | 'starter_pack';

export interface UserProfile {
  id: string;
  email: string;
  displayName: string;
  planTier: 'free' | 'pro';
  streakDays: number;
  lastStudiedDate: string | null;
  aiCreditsUsedToday: number;
  aiCreditsResetAt: string;
}

export interface UserSettings {
  userId: string;
  dailyWordCount: number;
  notifyTime: string; // HH:mm
  timezone: string;
  notifyChannel: NotifyChannel;
  telegramChatId: string;
  zaloUid: string;
  webhookUrl: string;
  targetLevel: TargetLevel;
  explainLanguage: ExplainLanguage;
  aiProvider: AIProviderId;
  aiModel: string;
  aiBaseUrl: string;
  encryptedApiKey: string;
  hasPersonalApiKey?: boolean;
}

export interface ApiToken {
  id: string;
  userId: string;
  label: string;
  tokenPrefix: string;
  tokenHash: string;
  lastUsedAt: string | null;
  createdAt: string;
}

export interface VocabList {
  id: string;
  userId: string;
  name: string;
  description: string;
  color: string;
  isDefault: boolean;
  wordCount?: number;
  createdAt: string;
  updatedAt: string;
}

export interface ConfusableWord {
  word: string;
  difference: string;
}

export interface VocabWord {
  id: string;
  userId: string;
  listId: string | null;
  listName?: string;
  term: string;
  normalizedTerm: string;
  ipa: string;
  pos: string[];
  meaningVi: string;
  meaningEn: string;
  nuance: string;
  collocations: string[];
  examples: string[];
  confusableWords: ConfusableWord[];
  contextSentence: string;
  sourceUrl: string;
  note: string;
  tags: string[];
  source: WordSource;
  encounterCount: number;
  masteryLevel: 1 | 2 | 3 | 4 | 5;
  fsrsState: number; // 0=New, 1=Learning, 2=Review, 3=Relearning
  fsrsStability: number;
  fsrsDifficulty: number;
  fsrsElapsedDays: number;
  fsrsScheduledDays: number;
  fsrsReps: number;
  fsrsLapses: number;
  lastReviewAt: string | null;
  nextReviewAt: string;
  archived: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface ReviewLog {
  id: string;
  userId: string;
  wordId: string;
  stage: StudyStage;
  userResponse: string;
  aiFeedback: Record<string, unknown> | null;
  rating: 1 | 2 | 3 | 4;
  reviewedAt: string;
}

export interface DailyWordCheck {
  term: string;
  used: boolean;
  correctContext: boolean;
  note: string;
}

export interface DailyEvaluation {
  usedWords: DailyWordCheck[];
  overallScore: number; // 0-100
  summaryVi: string;
  grammarFeedback: string[];
  improvedVersion: string;
  pronunciationNote?: string;
  providerUsed: string;
}

export interface DailyChallenge {
  id: string;
  userId: string;
  challengeDate: string; // YYYY-MM-DD
  wordIds: string[];
  words?: VocabWord[];
  suggestedPrompts: string[];
  status: 'pending' | 'completed';
  submissionMode: 'writing' | 'speaking' | null;
  submissionText: string | null;
  aiEvaluation: DailyEvaluation | null;
  score: number | null;
  notifiedAt: string | null;
  submittedAt: string | null;
  createdAt: string;
}

export interface DictionaryCacheEntry {
  normalizedTerm: string;
  term: string;
  ipa: string;
  pos: string[];
  meaningVi: string;
  meaningEn: string;
  nuance: string;
  collocations: string[];
  examples: string[];
  confusableWords: ConfusableWord[];
  updatedAt: string;
}

export interface DashboardSummary {
  profile: UserProfile;
  totalWords: number;
  dueCount: number;
  nextGoldenTime: string | null;
  levelCounts: Record<1 | 2 | 3 | 4 | 5, number>;
  todayReviewedCount: number;
  todayChallenge: DailyChallenge | null;
  lists: VocabList[];
  storageMode: 'supabase' | 'local';
  appMode: 'personal' | 'saas';
}
