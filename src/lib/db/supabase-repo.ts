import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { normalizeTerm } from '@/lib/crypto';
import type {
  ApiToken,
  ConfusableWord,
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

function createAdminSupabase(): SupabaseClient {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
  const key =
    process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;
  return createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

function mapWordRow(row: Record<string, unknown>, listNameMap?: Map<string, string>): VocabWord {
  const listId = (row.list_id as string | null) || null;
  return {
    id: String(row.id),
    userId: String(row.user_id),
    listId,
    listName: listId && listNameMap ? listNameMap.get(listId) || '' : '',
    term: String(row.term || ''),
    normalizedTerm: String(row.normalized_term || ''),
    ipa: String(row.ipa || ''),
    pos: Array.isArray(row.pos) ? (row.pos as string[]) : [],
    meaningVi: String(row.meaning_vi || ''),
    meaningEn: String(row.meaning_en || ''),
    nuance: String(row.nuance || ''),
    collocations: Array.isArray(row.collocations) ? (row.collocations as string[]) : [],
    examples: Array.isArray(row.examples) ? (row.examples as string[]) : [],
    confusableWords: Array.isArray(row.confusable_words)
      ? (row.confusable_words as ConfusableWord[])
      : [],
    contextSentence: String(row.context_sentence || ''),
    sourceUrl: String(row.source_url || ''),
    note: String(row.note || ''),
    tags: Array.isArray(row.tags) ? (row.tags as string[]) : [],
    source: (row.source as VocabWord['source']) || 'manual',
    encounterCount: Number(row.encounter_count || 1),
    masteryLevel: Math.min(5, Math.max(1, Number(row.mastery_level || 1))) as 1 | 2 | 3 | 4 | 5,
    fsrsState: Number(row.fsrs_state || 0),
    fsrsStability: Number(row.fsrs_stability || 0),
    fsrsDifficulty: Number(row.fsrs_difficulty || 0),
    fsrsElapsedDays: Number(row.fsrs_elapsed_days || 0),
    fsrsScheduledDays: Number(row.fsrs_scheduled_days || 0),
    fsrsReps: Number(row.fsrs_reps || 0),
    fsrsLapses: Number(row.fsrs_lapses || 0),
    lastReviewAt: (row.last_review_at as string | null) || null,
    nextReviewAt: String(row.next_review_at || new Date().toISOString()),
    archived: Boolean(row.archived),
    createdAt: String(row.created_at || new Date().toISOString()),
    updatedAt: String(row.updated_at || new Date().toISOString()),
  };
}

function mapSettingsRow(row: Record<string, unknown>, userId: string): UserSettings {
  return {
    userId,
    dailyWordCount: Number(row.daily_word_count || 5),
    notifyTime: String(row.notify_time || '20:00'),
    timezone: String(row.timezone || 'Asia/Ho_Chi_Minh'),
    notifyChannel: (row.notify_channel as UserSettings['notifyChannel']) || 'telegram',
    telegramChatId: String(row.telegram_chat_id || ''),
    zaloUid: String(row.zalo_uid || ''),
    webhookUrl: String(row.webhook_url || ''),
    targetLevel: (row.target_level as UserSettings['targetLevel']) || 'B1',
    explainLanguage: (row.explain_language as UserSettings['explainLanguage']) || 'both',
    aiProvider: (row.ai_provider as UserSettings['aiProvider']) || 'gemini',
    aiModel: String(row.ai_model || 'gemini-2.5-flash'),
    aiBaseUrl: String(row.ai_base_url || ''),
    encryptedApiKey: String(row.encrypted_api_key || ''),
    hasPersonalApiKey: Boolean(row.encrypted_api_key),
  };
}

export class SupabaseRepository implements AppRepository {
  readonly mode = 'supabase' as const;
  private readonly client: SupabaseClient;

  constructor(client?: SupabaseClient) {
    this.client = client || createAdminSupabase();
  }

  async getProfile(userId: string): Promise<UserProfile> {
    const today = new Date().toISOString().slice(0, 10);
    const { data, error } = await this.client
      .from('profiles')
      .select('*')
      .eq('id', userId)
      .maybeSingle();
    if (error) throw error;

    if (!data) {
      const { data: inserted, error: insertErr } = await this.client
        .from('profiles')
        .insert({ id: userId, ai_credits_reset_at: today })
        .select('*')
        .single();
      if (insertErr) throw insertErr;
      return {
        id: inserted.id,
        email: inserted.email || '',
        displayName: inserted.display_name || 'Learner',
        planTier: inserted.plan_tier || 'free',
        streakDays: inserted.streak_days || 0,
        lastStudiedDate: inserted.last_studied_date || null,
        aiCreditsUsedToday: inserted.ai_credits_used_today || 0,
        aiCreditsResetAt: inserted.ai_credits_reset_at || today,
      };
    }

    if (data.ai_credits_reset_at !== today) {
      await this.client
        .from('profiles')
        .update({ ai_credits_used_today: 0, ai_credits_reset_at: today })
        .eq('id', userId);
      data.ai_credits_used_today = 0;
      data.ai_credits_reset_at = today;
    }

    return {
      id: data.id,
      email: data.email || '',
      displayName: data.display_name || 'Learner',
      planTier: data.plan_tier || 'free',
      streakDays: data.streak_days || 0,
      lastStudiedDate: data.last_studied_date || null,
      aiCreditsUsedToday: data.ai_credits_used_today || 0,
      aiCreditsResetAt: data.ai_credits_reset_at || today,
    };
  }

  async incrementAiCredits(userId: string): Promise<void> {
    const profile = await this.getProfile(userId);
    await this.client
      .from('profiles')
      .update({
        ai_credits_used_today: profile.aiCreditsUsedToday + 1,
        updated_at: new Date().toISOString(),
      })
      .eq('id', userId);
  }

  async touchStudyStreak(userId: string, todayIsoDate: string): Promise<UserProfile> {
    const profile = await this.getProfile(userId);
    if (profile.lastStudiedDate === todayIsoDate) return profile;

    const yesterday = new Date(new Date(todayIsoDate).getTime() - 86400000)
      .toISOString()
      .slice(0, 10);
    const nextStreak =
      profile.lastStudiedDate === yesterday ? profile.streakDays + 1 : 1;

    await this.client
      .from('profiles')
      .update({
        streak_days: nextStreak,
        last_studied_date: todayIsoDate,
        updated_at: new Date().toISOString(),
      })
      .eq('id', userId);

    return { ...profile, streakDays: nextStreak, lastStudiedDate: todayIsoDate };
  }

  async getSettings(userId: string): Promise<UserSettings> {
    const { data, error } = await this.client
      .from('user_settings')
      .select('*')
      .eq('user_id', userId)
      .maybeSingle();
    if (error) throw error;
    if (!data) {
      const { data: inserted, error: insErr } = await this.client
        .from('user_settings')
        .insert({ user_id: userId })
        .select('*')
        .single();
      if (insErr) throw insErr;
      return mapSettingsRow(inserted, userId);
    }
    return mapSettingsRow(data, userId);
  }

  async updateSettings(userId: string, patch: Partial<UserSettings>): Promise<UserSettings> {
    const dbPatch: Record<string, unknown> = {
      user_id: userId,
      updated_at: new Date().toISOString(),
    };
    if (patch.dailyWordCount !== undefined) dbPatch.daily_word_count = patch.dailyWordCount;
    if (patch.notifyTime !== undefined) dbPatch.notify_time = patch.notifyTime;
    if (patch.timezone !== undefined) dbPatch.timezone = patch.timezone;
    if (patch.notifyChannel !== undefined) dbPatch.notify_channel = patch.notifyChannel;
    if (patch.telegramChatId !== undefined) dbPatch.telegram_chat_id = patch.telegramChatId;
    if (patch.zaloUid !== undefined) dbPatch.zalo_uid = patch.zaloUid;
    if (patch.webhookUrl !== undefined) dbPatch.webhook_url = patch.webhookUrl;
    if (patch.targetLevel !== undefined) dbPatch.target_level = patch.targetLevel;
    if (patch.explainLanguage !== undefined) dbPatch.explain_language = patch.explainLanguage;
    if (patch.aiProvider !== undefined) dbPatch.ai_provider = patch.aiProvider;
    if (patch.aiModel !== undefined) dbPatch.ai_model = patch.aiModel;
    if (patch.aiBaseUrl !== undefined) dbPatch.ai_base_url = patch.aiBaseUrl;
    if (patch.encryptedApiKey !== undefined) dbPatch.encrypted_api_key = patch.encryptedApiKey;

    const { data, error } = await this.client
      .from('user_settings')
      .upsert(dbPatch, { onConflict: 'user_id' })
      .select('*')
      .single();
    if (error) throw error;
    return mapSettingsRow(data, userId);
  }

  async listApiTokens(userId: string): Promise<ApiToken[]> {
    const { data, error } = await this.client
      .from('api_tokens')
      .select('*')
      .eq('user_id', userId)
      .order('created_at', { ascending: false });
    if (error) throw error;
    return (data || []).map((t) => ({
      id: t.id,
      userId: t.user_id,
      label: t.label,
      tokenPrefix: t.token_prefix,
      tokenHash: t.token_hash,
      lastUsedAt: t.last_used_at,
      createdAt: t.created_at,
    }));
  }

  async createApiToken(
    userId: string,
    label: string,
    tokenPrefix: string,
    tokenHash: string
  ): Promise<ApiToken> {
    const { data, error } = await this.client
      .from('api_tokens')
      .insert({
        user_id: userId,
        label: label.trim() || 'API Token',
        token_prefix: tokenPrefix,
        token_hash: tokenHash,
      })
      .select('*')
      .single();
    if (error) throw error;
    return {
      id: data.id,
      userId: data.user_id,
      label: data.label,
      tokenPrefix: data.token_prefix,
      tokenHash: data.token_hash,
      lastUsedAt: data.last_used_at,
      createdAt: data.created_at,
    };
  }

  async deleteApiToken(userId: string, tokenId: string): Promise<void> {
    const { error } = await this.client
      .from('api_tokens')
      .delete()
      .eq('user_id', userId)
      .eq('id', tokenId);
    if (error) throw error;
  }

  async resolveUserIdByTokenHash(tokenHash: string): Promise<string | null> {
    const { data, error } = await this.client
      .from('api_tokens')
      .select('id, user_id')
      .eq('token_hash', tokenHash)
      .maybeSingle();
    if (error || !data) return null;
    await this.client
      .from('api_tokens')
      .update({ last_used_at: new Date().toISOString() })
      .eq('id', data.id);
    return data.user_id;
  }

  async listVocabLists(userId: string): Promise<VocabList[]> {
    const [{ data: lists, error: listErr }, { data: words, error: wordErr }] =
      await Promise.all([
        this.client.from('vocab_lists').select('*').eq('user_id', userId).order('created_at'),
        this.client
          .from('vocab_words')
          .select('list_id')
          .eq('user_id', userId)
          .eq('archived', false),
      ]);
    if (listErr) throw listErr;
    if (wordErr) throw wordErr;

    const counts = new Map<string, number>();
    for (const w of words || []) {
      if (w.list_id) counts.set(w.list_id, (counts.get(w.list_id) || 0) + 1);
    }

    return (lists || []).map((l) => ({
      id: l.id,
      userId: l.user_id,
      name: l.name,
      description: l.description || '',
      color: l.color || '#059669',
      isDefault: Boolean(l.is_default),
      wordCount: counts.get(l.id) || 0,
      createdAt: l.created_at,
      updatedAt: l.updated_at,
    }));
  }

  async createVocabList(
    userId: string,
    input: { name: string; description?: string; color?: string }
  ): Promise<VocabList> {
    const existingLists = await this.listVocabLists(userId);
    const found = existingLists.find(
      (l) => l.name.toLowerCase() === input.name.trim().toLowerCase()
    );
    if (found) return found;

    const { data, error } = await this.client
      .from('vocab_lists')
      .insert({
        user_id: userId,
        name: input.name.trim(),
        description: input.description?.trim() || '',
        color: input.color || '#059669',
      })
      .select('*')
      .single();
    if (error) throw error;

    return {
      id: data.id,
      userId: data.user_id,
      name: data.name,
      description: data.description || '',
      color: data.color || '#059669',
      isDefault: Boolean(data.is_default),
      wordCount: 0,
      createdAt: data.created_at,
      updatedAt: data.updated_at,
    };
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
    let query = this.client
      .from('vocab_words')
      .select('*')
      .eq('user_id', userId)
      .order('created_at', { ascending: false });

    if (!filter?.includeArchived) query = query.eq('archived', false);
    if (filter?.listId) query = query.eq('list_id', filter.listId);
    if (filter?.level) query = query.eq('mastery_level', filter.level);
    if (filter?.dueOnly) query = query.lte('next_review_at', new Date().toISOString());

    const [{ data: rows, error }, lists] = await Promise.all([
      query,
      this.listVocabLists(userId),
    ]);
    if (error) throw error;

    const listMap = new Map(lists.map((l) => [l.id, l.name]));
    let mapped = (rows || []).map((r) => mapWordRow(r, listMap));

    if (filter?.search?.trim()) {
      const q = filter.search.trim().toLowerCase();
      mapped = mapped.filter(
        (w) =>
          w.term.toLowerCase().includes(q) ||
          w.meaningVi.toLowerCase().includes(q) ||
          w.meaningEn.toLowerCase().includes(q) ||
          w.tags.some((t) => t.toLowerCase().includes(q))
      );
    }
    return mapped;
  }

  async getWordById(userId: string, wordId: string): Promise<VocabWord | null> {
    const { data, error } = await this.client
      .from('vocab_words')
      .select('*')
      .eq('user_id', userId)
      .eq('id', wordId)
      .maybeSingle();
    if (error || !data) return null;
    return mapWordRow(data);
  }

  async upsertWord(userId: string, input: CreateWordInput): Promise<UpsertWordResult> {
    const norm = normalizeTerm(input.term);
    const { data: existing } = await this.client
      .from('vocab_words')
      .select('*')
      .eq('user_id', userId)
      .eq('normalized_term', norm)
      .maybeSingle();

    if (existing) {
      const existingExamples = Array.isArray(existing.examples)
        ? (existing.examples as string[])
        : [];
      const mergedExamples = input.examples?.length
        ? Array.from(new Set([...existingExamples, ...input.examples])).slice(0, 6)
        : existingExamples;

      const { data: updated, error } = await this.client
        .from('vocab_words')
        .update({
          encounter_count: Number(existing.encounter_count || 1) + 1,
          archived: false,
          ipa: existing.ipa || input.ipa || '',
          pos: existing.pos?.length ? existing.pos : input.pos || [],
          meaning_vi: existing.meaning_vi || input.meaningVi || '',
          meaning_en: existing.meaning_en || input.meaningEn || '',
          nuance: existing.nuance || input.nuance || '',
          collocations: existing.collocations?.length
            ? existing.collocations
            : input.collocations || [],
          examples: mergedExamples,
          context_sentence: input.contextSentence || existing.context_sentence || '',
          source_url: input.sourceUrl || existing.source_url || '',
          note: input.note || existing.note || '',
          updated_at: new Date().toISOString(),
        })
        .eq('id', existing.id)
        .select('*')
        .single();
      if (error) throw error;
      return { word: mapWordRow(updated), duplicated: true };
    }

    let listId = input.listId || null;
    if (!listId) {
      const lists = await this.listVocabLists(userId);
      listId = lists.find((l) => l.isDefault)?.id || lists[0]?.id || null;
    }

    const { data: inserted, error } = await this.client
      .from('vocab_words')
      .insert({
        user_id: userId,
        list_id: listId,
        term: input.term.trim(),
        normalized_term: norm,
        ipa: input.ipa || '',
        pos: input.pos || [],
        meaning_vi: input.meaningVi || '',
        meaning_en: input.meaningEn || '',
        nuance: input.nuance || '',
        collocations: input.collocations || [],
        examples: input.examples || [],
        confusable_words: input.confusableWords || [],
        context_sentence: input.contextSentence || '',
        source_url: input.sourceUrl || '',
        note: input.note || '',
        tags: input.tags || [],
        source: input.source || 'manual',
      })
      .select('*')
      .single();
    if (error) throw error;
    return { word: mapWordRow(inserted), duplicated: false };
  }

  async updateWord(
    userId: string,
    wordId: string,
    patch: Partial<VocabWord>
  ): Promise<VocabWord | null> {
    const dbPatch: Record<string, unknown> = { updated_at: new Date().toISOString() };
    if (patch.listId !== undefined) dbPatch.list_id = patch.listId;
    if (patch.ipa !== undefined) dbPatch.ipa = patch.ipa;
    if (patch.pos !== undefined) dbPatch.pos = patch.pos;
    if (patch.meaningVi !== undefined) dbPatch.meaning_vi = patch.meaningVi;
    if (patch.meaningEn !== undefined) dbPatch.meaning_en = patch.meaningEn;
    if (patch.nuance !== undefined) dbPatch.nuance = patch.nuance;
    if (patch.collocations !== undefined) dbPatch.collocations = patch.collocations;
    if (patch.examples !== undefined) dbPatch.examples = patch.examples;
    if (patch.confusableWords !== undefined) dbPatch.confusable_words = patch.confusableWords;
    if (patch.contextSentence !== undefined) dbPatch.context_sentence = patch.contextSentence;
    if (patch.note !== undefined) dbPatch.note = patch.note;
    if (patch.tags !== undefined) dbPatch.tags = patch.tags;
    if (patch.masteryLevel !== undefined) dbPatch.mastery_level = patch.masteryLevel;
    if (patch.fsrsState !== undefined) dbPatch.fsrs_state = patch.fsrsState;
    if (patch.fsrsStability !== undefined) dbPatch.fsrs_stability = patch.fsrsStability;
    if (patch.fsrsDifficulty !== undefined) dbPatch.fsrs_difficulty = patch.fsrsDifficulty;
    if (patch.fsrsElapsedDays !== undefined) dbPatch.fsrs_elapsed_days = patch.fsrsElapsedDays;
    if (patch.fsrsScheduledDays !== undefined)
      dbPatch.fsrs_scheduled_days = patch.fsrsScheduledDays;
    if (patch.fsrsReps !== undefined) dbPatch.fsrs_reps = patch.fsrsReps;
    if (patch.fsrsLapses !== undefined) dbPatch.fsrs_lapses = patch.fsrsLapses;
    if (patch.lastReviewAt !== undefined) dbPatch.last_review_at = patch.lastReviewAt;
    if (patch.nextReviewAt !== undefined) dbPatch.next_review_at = patch.nextReviewAt;
    if (patch.archived !== undefined) dbPatch.archived = patch.archived;

    const { data, error } = await this.client
      .from('vocab_words')
      .update(dbPatch)
      .eq('user_id', userId)
      .eq('id', wordId)
      .select('*')
      .maybeSingle();
    if (error || !data) return null;
    return mapWordRow(data);
  }

  async deleteWord(userId: string, wordId: string): Promise<void> {
    const { error } = await this.client
      .from('vocab_words')
      .delete()
      .eq('user_id', userId)
      .eq('id', wordId);
    if (error) throw error;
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
    const { data, error } = await this.client
      .from('review_logs')
      .insert({
        user_id: userId,
        word_id: input.wordId,
        stage: input.stage,
        user_response: input.userResponse,
        ai_feedback: input.aiFeedback,
        rating: input.rating,
      })
      .select('*')
      .single();
    if (error) throw error;
    return {
      id: data.id,
      userId: data.user_id,
      wordId: data.word_id,
      stage: data.stage,
      userResponse: data.user_response,
      aiFeedback: data.ai_feedback,
      rating: data.rating,
      reviewedAt: data.reviewed_at,
    };
  }

  async countReviewsSince(userId: string, sinceIso: string): Promise<number> {
    const { count, error } = await this.client
      .from('review_logs')
      .select('id', { count: 'exact', head: true })
      .eq('user_id', userId)
      .gte('reviewed_at', sinceIso);
    if (error) throw error;
    return count || 0;
  }

  private async hydrateChallenge(
    userId: string,
    row: Record<string, unknown>
  ): Promise<DailyChallenge> {
    const wordIds = Array.isArray(row.word_ids) ? (row.word_ids as string[]) : [];
    const words = wordIds.length
      ? (
          await this.client
            .from('vocab_words')
            .select('*')
            .eq('user_id', userId)
            .in('id', wordIds)
        ).data || []
      : [];
    const byId = new Map(words.map((w) => [String(w.id), mapWordRow(w)]));

    return {
      id: String(row.id),
      userId: String(row.user_id),
      challengeDate: String(row.challenge_date),
      wordIds,
      words: wordIds.map((id) => byId.get(id)).filter((w): w is VocabWord => Boolean(w)),
      suggestedPrompts: Array.isArray(row.suggested_prompts)
        ? (row.suggested_prompts as string[])
        : [],
      status: (row.status as DailyChallenge['status']) || 'pending',
      submissionMode: (row.submission_mode as DailyChallenge['submissionMode']) || null,
      submissionText: (row.submission_text as string | null) || null,
      aiEvaluation: (row.ai_evaluation as DailyEvaluation | null) || null,
      score: row.score !== null && row.score !== undefined ? Number(row.score) : null,
      notifiedAt: (row.notified_at as string | null) || null,
      submittedAt: (row.submitted_at as string | null) || null,
      createdAt: String(row.created_at),
    };
  }

  async getDailyChallenge(userId: string, dateStr: string): Promise<DailyChallenge | null> {
    const { data, error } = await this.client
      .from('daily_challenges')
      .select('*')
      .eq('user_id', userId)
      .eq('challenge_date', dateStr)
      .maybeSingle();
    if (error || !data) return null;
    return this.hydrateChallenge(userId, data);
  }

  async listDailyChallenges(userId: string, limit = 10): Promise<DailyChallenge[]> {
    const { data, error } = await this.client
      .from('daily_challenges')
      .select('*')
      .eq('user_id', userId)
      .order('challenge_date', { ascending: false })
      .limit(limit);
    if (error) throw error;
    return Promise.all((data || []).map((row) => this.hydrateChallenge(userId, row)));
  }

  async saveDailyChallenge(
    userId: string,
    input: { challengeDate: string; wordIds: string[]; suggestedPrompts: string[] }
  ): Promise<DailyChallenge> {
    const { data, error } = await this.client
      .from('daily_challenges')
      .upsert(
        {
          user_id: userId,
          challenge_date: input.challengeDate,
          word_ids: input.wordIds,
          suggested_prompts: input.suggestedPrompts,
        },
        { onConflict: 'user_id,challenge_date' }
      )
      .select('*')
      .single();
    if (error) throw error;
    return this.hydrateChallenge(userId, data);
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
    const { data, error } = await this.client
      .from('daily_challenges')
      .update({
        status: 'completed',
        submission_mode: input.submissionMode,
        submission_text: input.submissionText,
        ai_evaluation: input.aiEvaluation,
        score: input.score,
        submitted_at: new Date().toISOString(),
      })
      .eq('user_id', userId)
      .eq('id', challengeId)
      .select('*')
      .single();
    if (error) throw error;
    return this.hydrateChallenge(userId, data);
  }

  async markChallengeNotified(userId: string, challengeId: string): Promise<void> {
    await this.client
      .from('daily_challenges')
      .update({ notified_at: new Date().toISOString() })
      .eq('user_id', userId)
      .eq('id', challengeId);
  }

  async getDictionaryCache(normalizedTerm: string): Promise<DictionaryCacheEntry | null> {
    const { data, error } = await this.client
      .from('global_dictionary_cache')
      .select('*')
      .eq('normalized_term', normalizedTerm)
      .maybeSingle();
    if (error || !data) return null;
    return {
      normalizedTerm: data.normalized_term,
      term: data.term,
      ipa: data.ipa || '',
      pos: data.pos || [],
      meaningVi: data.meaning_vi || '',
      meaningEn: data.meaning_en || '',
      nuance: data.nuance || '',
      collocations: data.collocations || [],
      examples: data.examples || [],
      confusableWords: data.confusable_words || [],
      updatedAt: data.updated_at,
    };
  }

  async setDictionaryCache(entry: DictionaryCacheEntry): Promise<void> {
    await this.client.from('global_dictionary_cache').upsert(
      {
        normalized_term: entry.normalizedTerm,
        term: entry.term,
        ipa: entry.ipa,
        pos: entry.pos,
        meaning_vi: entry.meaningVi,
        meaning_en: entry.meaningEn,
        nuance: entry.nuance,
        collocations: entry.collocations,
        examples: entry.examples,
        confusable_words: entry.confusableWords,
        updated_at: entry.updatedAt,
      },
      { onConflict: 'normalized_term' }
    );
  }

  async listNotifiableSettings(): Promise<UserSettings[]> {
    const { data, error } = await this.client
      .from('user_settings')
      .select('*')
      .neq('notify_channel', 'none');
    if (error) throw error;
    return (data || []).map((row) => mapSettingsRow(row, String(row.user_id)));
  }
}
