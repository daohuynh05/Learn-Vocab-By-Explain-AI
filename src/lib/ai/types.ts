import { z } from 'zod';
import type { AIProviderId, ExplainLanguage, TargetLevel } from '@/lib/types';

export const EnrichWordSchema = z.object({
  ipa: z.string().default(''),
  pos: z.array(z.string()).default([]),
  meaningVi: z.string().default(''),
  meaningEn: z.string().default(''),
  nuance: z.string().default(''),
  collocations: z.array(z.string()).default([]),
  examples: z.array(z.string()).default([]),
  confusableWords: z
    .array(
      z.object({
        word: z.string(),
        difference: z.string(),
      })
    )
    .default([]),
});

export type EnrichWordOutput = z.infer<typeof EnrichWordSchema>;

export const ExplainEvalSchema = z.object({
  verdict: z.enum(['accurate', 'partial', 'incorrect']),
  score: z.number().min(0).max(100),
  feedbackVi: z.string(),
  nuanceTip: z.string(),
  followUpQuestion: z.string().optional().default(''),
});

export type ExplainEvalOutput = z.infer<typeof ExplainEvalSchema> & {
  providerUsed?: string;
};

export const SentenceEvalSchema = z.object({
  isCorrect: z.boolean(),
  naturalnessScore: z.number().min(0).max(100),
  grammarIssues: z.array(z.string()).default([]),
  nativeRewrite: z.string(),
  explanationVi: z.string(),
});

export type SentenceEvalOutput = z.infer<typeof SentenceEvalSchema> & {
  providerUsed?: string;
};

export const DailyEvalSchema = z.object({
  usedWords: z.array(
    z.object({
      term: z.string(),
      used: z.boolean(),
      correctContext: z.boolean(),
      note: z.string(),
    })
  ),
  overallScore: z.number().min(0).max(100),
  summaryVi: z.string(),
  grammarFeedback: z.array(z.string()).default([]),
  improvedVersion: z.string(),
  pronunciationNote: z.string().optional(),
});

export type DailyEvalOutput = z.infer<typeof DailyEvalSchema> & {
  providerUsed: string;
};

export interface EnrichWordInput {
  term: string;
  contextSentence?: string;
  existingMeaningVi?: string;
  existingIpa?: string;
  existingPos?: string[];
  existingExamples?: string[];
}

export interface ExplainEvalInput {
  term: string;
  meaningVi: string;
  meaningEn: string;
  nuance: string;
  userExplanation: string;
  targetLevel: TargetLevel;
  explainLanguage: ExplainLanguage;
  followUpTurn?: boolean;
  previousFeedback?: string;
  audioBase64?: string;
  audioMimeType?: string;
}

export interface SentenceEvalInput {
  term: string;
  meaningVi: string;
  meaningEn: string;
  collocations: string[];
  userSentence: string;
  bonusWord?: string;
  targetLevel: TargetLevel;
}

export interface DailyEvalInput {
  targetWords: Array<{
    term: string;
    meaningVi: string;
    pos: string[];
  }>;
  mode: 'writing' | 'speaking';
  submissionText: string;
  targetLevel: TargetLevel;
  audioBase64?: string;
  audioMimeType?: string;
}

export interface AIAdapterConfig {
  provider: AIProviderId;
  model: string;
  apiKey: string;
  baseUrl?: string;
}

export interface AIProviderAdapter {
  readonly id: string;
  readonly provider: AIProviderId | 'heuristic';
  readonly supportsNativeAudio: boolean;
  enrichWord(input: EnrichWordInput): Promise<EnrichWordOutput>;
  evaluateExplanation(input: ExplainEvalInput): Promise<ExplainEvalOutput>;
  evaluateSentence(input: SentenceEvalInput): Promise<SentenceEvalOutput>;
  evaluateDailyChallenge(input: DailyEvalInput): Promise<DailyEvalOutput>;
}

export const PROVIDER_PRESETS: Record<
  AIProviderId,
  {
    label: string;
    defaultModel: string;
    models: string[];
    defaultBaseUrl: string;
    supportsNativeAudio: boolean;
    keyPlaceholder: string;
  }
> = {
  gemini: {
    label: 'Google Gemini (Hỗ trợ Text + Audio Speaking gốc)',
    defaultModel: 'gemini-2.5-flash',
    models: ['gemini-2.5-flash', 'gemini-2.5-pro', 'gemini-2.0-flash'],
    defaultBaseUrl: 'https://generativelanguage.googleapis.com/v1beta',
    supportsNativeAudio: true,
    keyPlaceholder: 'AIzaSy...',
  },
  deepseek: {
    label: 'DeepSeek (Chi phí siêu rẻ, mạnh Text/Writing)',
    defaultModel: 'deepseek-chat',
    models: ['deepseek-chat', 'deepseek-reasoner'],
    defaultBaseUrl: 'https://api.deepseek.com/v1',
    supportsNativeAudio: false,
    keyPlaceholder: 'sk-...',
  },
  openai: {
    label: 'OpenAI (GPT-4o-mini / GPT-4.1-mini)',
    defaultModel: 'gpt-4o-mini',
    models: ['gpt-4o-mini', 'gpt-4.1-mini', 'gpt-4o'],
    defaultBaseUrl: 'https://api.openai.com/v1',
    supportsNativeAudio: false,
    keyPlaceholder: 'sk-proj-...',
  },
  custom: {
    label: 'Custom OpenAI-Compatible (OpenRouter / Groq / Ollama)',
    defaultModel: 'openai/gpt-4o-mini',
    models: ['openai/gpt-4o-mini', 'llama-3.3-70b-versatile'],
    defaultBaseUrl: 'https://openrouter.ai/api/v1',
    supportsNativeAudio: false,
    keyPlaceholder: 'sk-or-...',
  },
};
