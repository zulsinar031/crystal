import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cleanCompletion } from '../postprocess';

test('strips markdown fences', () => {
  assert.equal(cleanCompletion('```python\nrange(10):\n```', 'line', 'for i in '), 'range(10):');
});

test('removes an echoed line prefix', () => {
  assert.equal(cleanCompletion('for i in range(10):', 'line', 'for i in '), 'range(10):');
  assert.equal(cleanCompletion('    for i in range(10):', 'line', '    for i in '), 'range(10):');
});

test('line and syntax levels never return more than one line', () => {
  assert.equal(cleanCompletion('a(1)\nb(2)\nc(3)', 'line', 'x = '), 'a(1)');
  assert.equal(cleanCompletion('a(1)\nb(2)', 'syntax', 'x = '), 'a(1)');
});

test('block level is capped at 5 lines', () => {
  const raw = Array.from({ length: 9 }, (_, i) => `    line${i}`).join('\n');
  assert.equal(cleanCompletion(raw, 'block', 'if x:').split('\n').length, 5);
});

test('syntax level cuts long output', () => {
  const out = cleanCompletion('word '.repeat(60), 'syntax', 'x = ');
  assert.ok(out.length <= 80);
});

test('blank or whitespace-only replies become empty', () => {
  assert.equal(cleanCompletion('', 'line', 'x = '), '');
  assert.equal(cleanCompletion('  \n\n ', 'block', 'x = '), '');
});

test('trailing newlines and a stray cursor marker are removed', () => {
  assert.equal(cleanCompletion('foo()<CURSOR>\n\n', 'line', 'x = '), 'foo()');
});

test('leading blank lines do not push the suggestion off the line', () => {
  assert.equal(cleanCompletion('\n\nfoo()', 'line', 'x = '), 'foo()');
});
