import { AssistLevel, LEVEL_LIMITS } from './types';

/** Turn the model's raw reply into text that is safe to insert at the cursor ('' = show nothing). */
export function cleanCompletion(raw: string, level: AssistLevel, linePrefix: string): string {
  let text = raw.replace(/\r/g, '');

  // strip markdown fences if the model ignored instructions
  text = text.replace(/^\s*```[a-zA-Z]*\n?/, '').replace(/\n?```\s*$/, '');
  text = text.replace(/<CURSOR>/g, '');

  // models sometimes repeat what is already typed; remove that echo
  const typed = linePrefix.trimStart();
  if (linePrefix && text.startsWith(linePrefix)) {
    text = text.slice(linePrefix.length);
  } else if (typed.length > 2 && text.trimStart().startsWith(typed)) {
    text = text.trimStart().slice(typed.length);
  }

  text = text.replace(/\s+$/, ''); // trailing whitespace and newlines

  const { maxLines, maxChars } = LEVEL_LIMITS[level];
  // a leading blank line would push the suggestion off the line being typed
  const lines = text.replace(/^\n+/, '').split('\n').slice(0, maxLines);
  text = lines.join('\n');
  if (text.length > maxChars) text = text.slice(0, maxChars).replace(/\s+\S*$/, '');

  return text.trim().length === 0 ? '' : text;
}
