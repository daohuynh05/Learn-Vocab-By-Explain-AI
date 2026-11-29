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

/**
 * Unified adapter for DeepSeek, OpenAI, and any OpenAI-compatible provider
 * (OpenRouter, Groq, Together, Ollama, vLLM).
 */
export class OpenAICompatibleAdapter implements AIProviderAdapter {
  readonly id: string;
  readonly provider: AIAdapterConfig['provider'];
  readonly supportsNativeAudio = false;

  private readonly apiKey: string;
  private readonly model: string;
  private readonly baseUrl: string;

  constructor(config: AIAdapterConfig) {
    const preset = PROVIDER_PRESETS[config.provider];
    this.provider = config.provider;
    this.apiKey = config.apiKey;
    this.model = config.model || preset.defaultModel;
    this.baseUrl = (config.baseUrl || preset.defaultBaseUrl).replace(/\/$/, '');
    this.id = `${this.provider}:${this.model}`;
  }

  private async chatJson(system: string, user: string): Promise<unknown> {
    const url = `${this.baseUrl}/chat/completions`;
    const isReasoner = this.model.includes('reasoner');

    const body: Record<string, unknown> = {
      model: this.model,
      messages: [
        { role: 'system', content: system },
        { role: 'user', content: user },
      ],
    };

    if (!isReasoner) {
      body.temperature = 0.3;
      body.response_format = { type: 'json_object' };
    }

    const res = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${this.apiKey}`,
      },
      body: JSON.stringify(body),
    });

    if (!res.ok) {
      const errText = await res.text();
      throw new Error(`${this.provider} API error (${res.status}): ${errText.slice(0, 240)}`);
    }

    const data = (await res.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
    };
    const rawText = data.choices?.[0]?.message?.content || '';
    if (!rawText) {
      throw new Error(`${this.provider} returned empty response.`);
    }
    return extractJsonObject(rawText);
  }

  async enrichWord(input: EnrichWordInput): Promise<EnrichWordOutput> {
    const { system, user } = buildEnrichPrompt(input);
    const json = await this.chatJson(system, user);
    return EnrichWordSchema.parse(json);
  }

  async evaluateExplanation(input: ExplainEvalInput): Promise<ExplainEvalOutput> {
    const { system, user } = buildExplainPrompt({
      ...input,
      audioBase64: undefined,
    });
    const json = await this.chatJson(system, user);
    return {
      ...ExplainEvalSchema.parse(json),
      providerUsed: this.id,
    };
  }

  async evaluateSentence(input: SentenceEvalInput): Promise<SentenceEvalOutput> {
    const { system, user } = buildSentencePrompt(input);
    const json = await this.chatJson(system, user);
    return {
      ...SentenceEvalSchema.parse(json),
      providerUsed: this.id,
    };
  }

  async evaluateDailyChallenge(input: DailyEvalInput): Promise<DailyEvalOutput> {
    const { system, user } = buildDailyEvalPrompt({
      ...input,
      audioBase64: undefined,
    });
    const json = await this.chatJson(system, user);
    const parsed = DailyEvalSchema.parse(json);
    return {
      ...parsed,
      pronunciationNote:
        input.mode === 'speaking'
          ? parsed.pronunciationNote ||
            'Chấm qua transcript (STT). Chuyển sang Gemini trong Cài đặt để AI nghe trực tiếp audio và nhận xét phát âm.'
          : undefined,
      providerUsed: this.id,
    };
  }
}
