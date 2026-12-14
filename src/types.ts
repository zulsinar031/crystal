export type AssistLevel = 'syntax' | 'line' | 'block';

// Hard caps applied to whatever the model returns, whatever the prompt said.
export const LEVEL_LIMITS: Record<AssistLevel, { maxLines: number; maxChars: number }> = {
  syntax: { maxLines: 1, maxChars: 80 },
  line: { maxLines: 1, maxChars: 240 },
  block: { maxLines: 5, maxChars: 800 },
};
