import type {
  AIProviderAdapter,
  DailyEvalInput,
  DailyEvalOutput,
  EnrichWordInput,
  EnrichWordOutput,
  ExplainEvalInput,
  ExplainEvalOutput,
  SentenceEvalInput,
  SentenceEvalOutput,
} from './types';

function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9\s-]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length > 2);
}

function containsTargetWord(text: string, term: string): boolean {
  const cleanText = text.toLowerCase();
  const base = term.toLowerCase().trim();
  if (!base) return false;
  if (cleanText.includes(base)) return true;
  // Handle simple inflections (e.g. mitigate -> mitigating/mitigated)
  const stem = base.length > 4 ? base.replace(/(e|y)$/, '') : base;
  return new RegExp(`\\b${stem.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\w*`, 'i').test(cleanText);
}

/**
 * Offline/Zero-Key fallback adapter so users can experience the entire app flow
 * immediately before entering their Gemini, DeepSeek, or OpenAI API key.
 */
export class HeuristicFallbackAdapter implements AIProviderAdapter {
  readonly id = 'heuristic:offline-demo';
  readonly provider = 'heuristic' as const;
  readonly supportsNativeAudio = false;

  async enrichWord(input: EnrichWordInput): Promise<EnrichWordOutput> {
    return {
      ipa: input.existingIpa || '',
      pos: input.existingPos?.length ? input.existingPos : ['vocab'],
      meaningVi:
        input.existingMeaningVi ||
        `Chưa có AI Key — hãy thêm Gemini/DeepSeek/OpenAI API Key trong Cài đặt để tự động giải nghĩa "${input.term}".`,
      meaningEn: `Vocabulary item: ${input.term}`,
      nuance: 'Chế độ chạy thử (chưa cấu hình AI Key). Kết nối AI trong Cài đặt để nhận phân tích sắc thái chi tiết.',
      collocations: [],
      examples: input.existingExamples?.length
        ? input.existingExamples
        : input.contextSentence
          ? [input.contextSentence]
          : [],
      confusableWords: [],
    };
  }

  async evaluateExplanation(input: ExplainEvalInput): Promise<ExplainEvalOutput> {
    const userTokens = new Set(tokenize(input.userExplanation));
    const refTokens = tokenize(`${input.meaningVi} ${input.meaningEn} ${input.nuance}`);
    let matches = 0;
    for (const token of refTokens) {
      if (userTokens.has(token)) matches += 1;
    }

    const wordCount = input.userExplanation.trim().split(/\s+/).filter(Boolean).length;
    const verdict =
      wordCount >= 4 && (matches >= 2 || wordCount >= 10)
        ? 'accurate'
        : wordCount >= 3
          ? 'partial'
          : 'incorrect';

    const score = verdict === 'accurate' ? 84 : verdict === 'partial' ? 62 : 28;

    return {
      verdict,
      score,
      feedbackVi:
        verdict === 'accurate'
          ? `[Chế độ Demo chưa có AI Key] Giải thích của bạn khá sát với nghĩa "${input.meaningVi}". Hãy thêm Gemini/DeepSeek/OpenAI key trong Cài đặt để nhận chấm sắc thái chuẩn AI thật.`
          : verdict === 'partial'
            ? `[Chế độ Demo chưa có AI Key] Bạn mới nêu được một phần ý. Gợi ý nghĩa chuẩn: "${input.meaningVi}".`
            : `[Chế độ Demo chưa có AI Key] Câu giải thích còn quá ngắn hoặc chưa khớp nghĩa "${input.meaningVi}".`,
      nuanceTip: input.nuance || `Hãy liên hệ từ "${input.term}" với 1 tình huống cụ thể bạn vừa gặp.`,
      followUpQuestion:
        !input.followUpTurn && verdict !== 'accurate'
          ? `Bạn thử nêu 1 ví dụ đời thực khi nào sẽ dùng "${input.term}" nhé?`
          : '',
      providerUsed: this.id,
    };
  }

  async evaluateSentence(input: SentenceEvalInput): Promise<SentenceEvalOutput> {
    const hasWord = containsTargetWord(input.userSentence, input.term);
    const wordCount = input.userSentence.trim().split(/\s+/).filter(Boolean).length;
    const isCorrect = hasWord && wordCount >= 5;

    return {
      isCorrect,
      naturalnessScore: isCorrect ? 80 : hasWord ? 55 : 25,
      grammarIssues: !hasWord
        ? [`Câu của bạn chưa chứa từ "${input.term}".`]
        : wordCount < 5
          ? ['Câu hơi ngắn, nên mở rộng thêm ngữ cảnh để não ghi nhớ sâu hơn.']
          : [],
      nativeRewrite:
        input.userSentence.trim() ||
        `We should apply "${input.term}" naturally in a clear real-life context.`,
      explanationVi: isCorrect
        ? `[Chế độ Demo chưa có AI Key] Bạn đã đưa "${input.term}" vào câu hợp lý. Cấu hình Gemini/DeepSeek/OpenAI API Key trong Cài đặt để chấm Naturalness & Collocation chuẩn bản xứ.`
        : `[Chế độ Demo chưa có AI Key] Hãy đảm bảo câu có chứa từ "${input.term}" và đủ ngữ cảnh (tối thiểu 5 từ).`,
      providerUsed: this.id,
    };
  }

  async evaluateDailyChallenge(input: DailyEvalInput): Promise<DailyEvalOutput> {
    const usedWords = input.targetWords.map((w) => {
      const used = containsTargetWord(input.submissionText, w.term);
      return {
        term: w.term,
        used,
        correctContext: used,
        note: used
          ? 'Đã xuất hiện trong bài nộp.'
          : `Chưa thấy dùng từ "${w.term}" (${w.meaningVi}).`,
      };
    });

    const hitCount = usedWords.filter((u) => u.used).length;
    const ratio = input.targetWords.length ? hitCount / input.targetWords.length : 0;
    const overallScore = Math.round(ratio * 85 + (input.submissionText.trim().length > 60 ? 10 : 0));

    return {
      usedWords,
      overallScore,
      summaryVi: `[Chế độ Demo chưa có AI Key] Bạn đã dùng ${hitCount}/${input.targetWords.length} từ mục tiêu. Nhập API Key Gemini / DeepSeek / OpenAI trong trang Cài đặt để nhận chấm ngữ pháp, collocation và bản nâng cấp chi tiết.`,
      grammarFeedback:
        hitCount < input.targetWords.length
          ? ['Hãy bổ sung những từ còn thiếu để hoàn thành đủ thử thách hôm nay.']
          : ['Độ phủ từ tốt! Kết nối AI Key thật để nhận góp ý ngữ pháp sâu hơn.'],
      improvedVersion: input.submissionText.trim(),
      pronunciationNote:
        input.mode === 'speaking'
          ? 'Đã nhận transcript giọng nói. Dùng Gemini API Key trong Cài đặt để AI nghe trực tiếp audio và nhận xét phát âm.'
          : undefined,
      providerUsed: this.id,
    };
  }
}
