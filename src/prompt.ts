import { AssistLevel } from './types';

export interface Message { role: 'system' | 'user'; content: string }

const LEVEL_RULES: Record<AssistLevel, string> = {
  syntax:
    'Complete only the syntax the user is in the middle of: a closing bracket or quote, a keyword, ' +
    'the rest of a call or function signature. One short line, often just a few characters.',
  line: 'Complete the rest of the current line only. Never output more than one line.',
  block:
    'Complete the current statement. Output up to 5 lines only if the construct needs them ' +
    '(for example a short loop or condition body). Never write a whole function.',
};

export function trimContext(text: string, maxLines: number, keep: 'start' | 'end'): string {
  const lines = text.split('\n');
  if (lines.length <= maxLines) return text;
  return (keep === 'end' ? lines.slice(-maxLines) : lines.slice(0, maxLines)).join('\n');
}

export function buildCompletionPrompt(prefix: string, suffix: string, level: AssistLevel): Message[] {
  return [
    {
      role: 'system',
      content:
        'You are a Python code completion engine. Output ONLY the text to insert at <CURSOR>. ' +
        'No explanations, no markdown, no code fences. Do not repeat code that is already before the cursor. ' +
        LEVEL_RULES[level],
    },
    { role: 'user', content: `${trimContext(prefix, 60, 'end')}<CURSOR>${trimContext(suffix, 20, 'start')}` },
  ];
}

export function buildFixPrompt(context: string, lineNumber: number, lineText: string, error: string): Message[] {
  return [
    {
      role: 'system',
      content:
        'You are a Python tutor helping someone who wants to understand their mistakes, not be handed code. ' +
        'Reply with JSON only: {"explanation": "<one short sentence: what is wrong and why>", ' +
        '"fixed_line": "<the corrected version of the error line with its original indentation, ' +
        'or null>"}. Give fixed_line ONLY for mechanical fixes: a missing colon, bracket or quote, a misspelled keyword, ' +
        'a wrong indent. Set it to null when the right fix depends on something only the programmer knows (a missing ' +
        'condition, name or value) or needs more than that one line; then use the explanation to say what they need ' +
        'to supply. Never invent code to fill a gap. Never rewrite more than the error line.',
    },
    {
      role: 'user',
      content: `File excerpt:\n${context}\n\nError on line ${lineNumber}: ${error}\nLine ${lineNumber}: ${lineText}`,
    },
  ];
}

export interface Fix { explanation: string; fixedLine: string | null }

export function parseFix(raw: string, hintOnly: boolean): Fix {
  const match = raw.match(/\{[\s\S]*\}/);
  if (match) {
    try {
      const o = JSON.parse(match[0]);
      const explanation = typeof o.explanation === 'string' ? o.explanation.trim() : '';
      let fixed: string | null =
        typeof o.fixed_line === 'string' ? o.fixed_line.replace(/\r/g, '').split('\n')[0] : null;
      if (hintOnly || !fixed || !fixed.trim()) fixed = null;
      return { explanation: explanation || 'No explanation returned.', fixedLine: fixed };
    } catch {
      /* fall through to plain text */
    }
  }
  return { explanation: raw.trim().split('\n')[0].slice(0, 300) || 'No explanation returned.', fixedLine: null };
}
