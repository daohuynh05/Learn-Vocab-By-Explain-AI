import type {
  DailyEvalInput,
  EnrichWordInput,
  ExplainEvalInput,
  SentenceEvalInput,
} from './types';

export function buildEnrichPrompt(input: EnrichWordInput): {
  system: string;
  user: string;
} {
  return {
    system:
      'You are an expert bilingual English-Vietnamese lexicographer and language coach. Always respond with valid JSON only, no markdown fences, no commentary.',
    user: `Enrich the English vocabulary item below for a Vietnamese learner.
Term: "${input.term}"
Context sentence (if any): "${input.contextSentence || ''}"
Existing Vietnamese meaning (preserve/refine if accurate): "${input.existingMeaningVi || ''}"
Existing IPA (if any): "${input.existingIpa || ''}"
Existing POS (if any): ${JSON.stringify(input.existingPos || [])}

Return ONLY a JSON object with this exact shape:
{
  "ipa": "/.../",
  "pos": ["adj"],
  "meaningVi": "nghĩa tiếng Việt ngắn gọn, rõ sắc thái",
  "meaningEn": "clear Learner-friendly English definition",
  "nuance": "1-2 câu tiếng Việt chỉ rõ sắc thái (formal/informal, tích cực/tiêu cực, khi nào nên dùng)",
  "collocations": ["cụm từ hay đi kèm 1", "cụm từ 2", "cụm từ 3"],
  "examples": ["Natural example sentence 1.", "Natural example sentence 2."],
  "confusableWords": [{"word": "near-synonym", "difference": "Khác biệt ngắn gọn bằng tiếng Việt"}]
}`,
  };
}

export function buildExplainPrompt(input: ExplainEvalInput): {
  system: string;
  user: string;
} {
  const langRule =
    input.explainLanguage === 'en'
      ? 'The learner is aiming to explain in English.'
      : input.explainLanguage === 'vi'
        ? 'The learner is explaining in Vietnamese.'
        : 'The learner may explain in Vietnamese, English, or a mix of both.';

  const followUpRule = input.followUpTurn
    ? 'This is already the follow-up turn. Do NOT ask another followUpQuestion; leave followUpQuestion as an empty string "".'
    : 'ONLY if verdict is "partial" or "incorrect", provide 1 short, practical scenario followUpQuestion in Vietnamese/English to help them nail the nuance. If verdict is "accurate", set followUpQuestion to "".';

  return {
    system:
      'You are a warm, sharp Feynman-method English vocabulary coach for Vietnamese learners. Evaluate whether the learner truly understands the word and its nuance — not rote dictionary memorization. Return valid JSON only.',
    user: `Target word: "${input.term}"
Reference Vietnamese meaning: "${input.meaningVi}"
Reference English definition: "${input.meaningEn}"
Nuance: "${input.nuance}"
Learner CEFR goal: ${input.targetLevel}. ${langRule}
Learner's explanation: "${input.userExplanation}"
${input.previousFeedback ? `Previous coaching feedback: "${input.previousFeedback}"` : ''}
${input.audioBase64 ? 'Note: An audio recording of the learner speaking is also attached. Listen closely and mention clarity if relevant.' : ''}

${followUpRule}

Return ONLY a JSON object:
{
  "verdict": "accurate" | "partial" | "incorrect",
  "score": 0-100,
  "feedbackVi": "Nhận xét ngắn gọn 2-3 câu bằng tiếng Việt: khen điểm đúng, sửa điểm chưa chuẩn",
  "nuanceTip": "1 mẹo ngắn ghi nhớ sắc thái hoặc tránh nhầm với từ gần nghĩa (tiếng Việt)",
  "followUpQuestion": ""
}`,
  };
}

export function buildSentencePrompt(input: SentenceEvalInput): {
  system: string;
  user: string;
} {
  return {
    system:
      'You are an exacting yet encouraging native English writing coach for Vietnamese learners. Judge both grammatical accuracy and naturalness/collocation usage. Return valid JSON only.',
    user: `Target word: "${input.term}" (${input.meaningVi} / ${input.meaningEn})
Common collocations: ${JSON.stringify(input.collocations)}
${input.bonusWord ? `Optional bonus word requested: "${input.bonusWord}"` : ''}
Learner CEFR target: ${input.targetLevel}
Learner's sentence: "${input.userSentence}"

Evaluate if "${input.term}" is used accurately in context and naturally like a native speaker.
Return ONLY a JSON object:
{
  "isCorrect": true | false,
  "naturalnessScore": 0-100,
  "grammarIssues": ["Lỗi cụ thể bằng tiếng Việt (mảng rỗng nếu không có lỗi)"],
  "nativeRewrite": "Một phiên bản câu tự nhiên hơn giống người bản xứ giữ nguyên ý của người học",
  "explanationVi": "Giải thích ngắn gọn 1-2 câu bằng tiếng Việt vì sao câu tự nhiên hoặc cần chỉnh điểm nào"
}`,
  };
}

export function buildDailyEvalPrompt(input: DailyEvalInput): {
  system: string;
  user: string;
} {
  const wordsBlock = input.targetWords
    .map((w, i) => `${i + 1}. ${w.term} (${w.pos.join(', ') || 'vocab'}) — ${w.meaningVi}`)
    .join('\n');

  return {
    system:
      'You are an IELTS/CEFR English examiner evaluating a learner daily vocabulary challenge. Check every required word carefully (inflections/forms like plural, past tense, -ing count as used). Respond with valid JSON only.',
    user: `Challenge mode: ${input.mode.toUpperCase()}
Learner CEFR target: ${input.targetLevel}
Required vocabulary list:
${wordsBlock}

Learner submission text/transcript:
"""
${input.submissionText}
"""
${input.audioBase64 ? 'An audio recording of the learner speaking is attached. Also evaluate pronunciation of the target words, pacing, and fluency in "pronunciationNote" (in Vietnamese).' : ''}

Return ONLY a JSON object:
{
  "usedWords": [
    {
      "term": "exact target word",
      "used": true | false,
      "correctContext": true | false,
      "note": "Nhận xét ngắn bằng tiếng Việt về cách dùng từ này"
    }
  ],
  "overallScore": 0-100,
  "summaryVi": "Đánh giá tổng quan 2-3 câu bằng tiếng Việt về độ mạch lạc, tự nhiên và độ phủ từ",
  "grammarFeedback": ["Góp ý ngữ pháp/collocation cụ thể bằng tiếng Việt"],
  "improvedVersion": "Phiên bản nâng cấp tự nhiên hơn bằng tiếng Anh giữ nguyên ý tưởng và dùng đủ các từ mục tiêu",
  "pronunciationNote": "${input.audioBase64 ? 'Nhận xét phát âm & độ trôi chảy bằng tiếng Việt' : ''}"
}`,
  };
}

/**
 * Extract JSON safely even if an LLM wraps it inside ```json ... ``` fences.
 */
export function extractJsonObject(raw: string): unknown {
  const trimmed = raw.trim();
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fenced ? fenced[1].trim() : trimmed;
  const firstBrace = candidate.indexOf('{');
  const lastBrace = candidate.lastIndexOf('}');
  if (firstBrace === -1 || lastBrace === -1) {
    throw new Error('AI response did not contain a valid JSON object.');
  }
  return JSON.parse(candidate.slice(firstBrace, lastBrace + 1));
}
