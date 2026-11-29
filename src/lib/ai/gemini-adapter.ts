import {
  buildDailyEvalPrompt,
  buildEnrichPrompt,
  buildExplainPrompt,
  buildSentencePrompt,
  extractJsonObject,
} from './prompts';
import {
  DailyEvalSchema,
  EnrichWordSchema,
  ExplainEvalSchema,
  PROVIDER_PRESETS,
  SentenceEvalSchema,
  type AIAdapterConfig,
  type AIProviderAdapter,
  type DailyEvalInput,
  type DailyEvalOutput,
  type EnrichWordInput,
  type EnrichWordOutput,
  type ExplainEvalInput,
  type ExplainEvalOutput,
  type SentenceEvalInput,
  type SentenceEvalOutput,
} from './types';

export class GeminiAdapter implements AIProviderAdapter {
  readonly id: string;
  readonly provider = 'gemini' as const;
  readonly supportsNativeAudio = true;

  private readonly apiKey: string;
  private readonly model: string;
  private readonly baseUrl: string;

  constructor(config: AIAdapterConfig) {
    this.apiKey = config.apiKey;
    this.model = config.model || PROVIDER_PRESETS.gemini.defaultModel;
    this.baseUrl = (config.baseUrl || PROVIDER_PRESETS.gemini.defaultBaseUrl).replace(/\/$/, '');
    this.id = `gemini:${this.model}`;
  }

  private async generateJson(
    system: string,
    user: string,
    audio?: { base64?: string; mimeType?: string }
  ): Promise<unknown> {
    const parts: Array<Record<string, unknown>> = [{ text: user }];
    if (audio?.base64) {
      parts.push({
        inlineData: {
          mimeType: audio.mimeType || 'audio/webm',
          data: audio.base64,
        },
      });
    }

    const url = `${this.baseUrl}/models/${encodeURIComponent(this.model)}:generateContent?key=${encodeURIComponent(this.apiKey)}`;

    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: system }] },
        contents: [{ role: 'user', parts }],
        generationConfig: {
          temperature: 0.3,
          responseMimeType: 'application/json',
        },
      }),
    });

    if (!res.ok) {
      const errText = await res.text();
      throw new Error(`Gemini API error (${res.status}): ${errText.slice(0, 240)}`);
    }

    const data = (await res.json()) as {
      candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
    };
    const rawText = data.candidates?.[0]?.content?.parts?.map((p) => p.text || '').join('') || '';
    if (!rawText) {
      throw new Error('Gemini returned empty response.');
    }
    return extractJsonObject(rawText);
  }

  async enrichWord(input: EnrichWordInput): Promise<EnrichWordOutput> {
    const { system, user } = buildEnrichPrompt(input);
    const json = await this.generateJson(system, user);
    return EnrichWordSchema.parse(json);
  }

  async evaluateExplanation(input: ExplainEvalInput): Promise<ExplainEvalOutput> {
    const { system, user } = buildExplainPrompt(input);
    const json = await this.generateJson(system, user, {
      base64: input.audioBase64,
      mimeType: input.audioMimeType,
    });
    return {
      ...ExplainEvalSchema.parse(json),
      providerUsed: this.id,
    };
  }

  async evaluateSentence(input: SentenceEvalInput): Promise<SentenceEvalOutput> {
    const { system, user } = buildSentencePrompt(input);
    const json = await this.generateJson(system, user);
    return {
      ...SentenceEvalSchema.parse(json),
      providerUsed: this.id,
    };
  }

  async evaluateDailyChallenge(input: DailyEvalInput): Promise<DailyEvalOutput> {
    const { system, user } = buildDailyEvalPrompt(input);
    const json = await this.generateJson(system, user, {
      base64: input.audioBase64,
      mimeType: input.audioMimeType,
    });
    return {
      ...DailyEvalSchema.parse(json),
      providerUsed: this.id,
    };
  }
}
