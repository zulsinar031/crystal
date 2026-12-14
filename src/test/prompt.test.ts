import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseFix, trimContext, buildCompletionPrompt } from '../prompt';

test('parseFix reads JSON, including inside fences', () => {
  const raw = '```json\n{"explanation": "Missing colon.", "fixed_line": "if x:"}\n```';
  assert.deepEqual(parseFix(raw, false), { explanation: 'Missing colon.', fixedLine: 'if x:' });
});

test('hint-only mode never returns code', () => {
  const raw = '{"explanation": "Missing colon.", "fixed_line": "if x:"}';
  assert.equal(parseFix(raw, true).fixedLine, null);
});

test('null, empty or multi-line fixes are handled', () => {
  assert.equal(parseFix('{"explanation":"x","fixed_line":null}', false).fixedLine, null);
  assert.equal(parseFix('{"explanation":"x","fixed_line":"  "}', false).fixedLine, null);
  assert.equal(parseFix('{"explanation":"x","fixed_line":"a\\nb"}', false).fixedLine, 'a');
});

test('non-JSON replies fall back to a plain explanation', () => {
  const fix = parseFix('You forgot a colon.\nMore text.', false);
  assert.equal(fix.explanation, 'You forgot a colon.');
  assert.equal(fix.fixedLine, null);
});

test('trimContext keeps the end of the prefix and the start of the suffix', () => {
  const text = Array.from({ length: 100 }, (_, i) => `l${i}`).join('\n');
  assert.equal(trimContext(text, 3, 'end'), 'l97\nl98\nl99');
  assert.equal(trimContext(text, 3, 'start'), 'l0\nl1\nl2');
});

test('completion prompt carries the cursor marker and the level rule', () => {
  const [system, user] = buildCompletionPrompt('x = ', '\ny = 2', 'line');
  assert.match(system.content, /one line/i);
  assert.equal(user.content, 'x = <CURSOR>\ny = 2');
});
