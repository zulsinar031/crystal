import { test } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import type { AddressInfo } from 'node:net';
import { chat, LlmOptions } from '../llm';

function server(handler: (body: any, res: http.ServerResponse) => void) {
  return new Promise<{ url: string; seen: any[]; close: () => void }>((resolve) => {
    const seen: any[] = [];
    const s = http.createServer((req, res) => {
      let data = '';
      req.on('data', (c) => (data += c));
      req.on('end', () => {
        const body = JSON.parse(data);
        seen.push({ url: req.url, auth: req.headers.authorization, body });
        handler(body, res);
      });
    });
    s.listen(0, () => resolve({
      url: `http://127.0.0.1:${(s.address() as AddressInfo).port}/v1`,
      seen,
      close: () => s.close(),
    }));
  });
}

const base = (url: string, over: Partial<LlmOptions> = {}): LlmOptions => ({
  baseUrl: url, apiKey: 'k', model: 'openai/gpt-oss-20b', reasoningEffort: 'low',
  maxTokens: 400, temperature: 0.1, ...over,
});
const msgs = [{ role: 'user' as const, content: 'hi' }];

test('sends the expected request and returns the content', async () => {
  const s = await server((_, res) => res.end(JSON.stringify({ choices: [{ message: { content: 'foo()' } }] })));
  const out = await chat(msgs, base(s.url, { stop: ['\n'] }));
  assert.equal(out, 'foo()');
  const { url, auth, body } = s.seen[0];
  assert.equal(url, '/v1/chat/completions');
  assert.equal(auth, 'Bearer k');
  assert.equal(body.model, 'openai/gpt-oss-20b');
  assert.equal(body.reasoning_effort, 'low');
  assert.equal(body.include_reasoning, false);   // gpt-oss: don't return the thinking
  assert.equal(body.max_completion_tokens, 400);
  assert.deepEqual(body.stop, ['\n']);
  s.close();
});

test('non-gpt-oss models get no include_reasoning, and empty effort is omitted', async () => {
  const s = await server((_, res) => res.end(JSON.stringify({ choices: [{ message: { content: 'x' } }] })));
  await chat(msgs, base(s.url, { model: 'qwen/qwen3.8-27b', reasoningEffort: '' }));
  assert.ok(!('include_reasoning' in s.seen[0].body));
  assert.ok(!('reasoning_effort' in s.seen[0].body));
  s.close();
});

test('HTTP errors surface the status and message', async () => {
  const s = await server((_, res) => { res.statusCode = 404; res.end('{"error":{"code":"model_not_found"}}'); });
  await assert.rejects(chat(msgs, base(s.url)), /API 404.*model_not_found/);
  s.close();
});

test('null content becomes an empty string', async () => {
  const s = await server((_, res) => res.end(JSON.stringify({ choices: [{ message: { content: null } }] })));
  assert.equal(await chat(msgs, base(s.url)), '');
  s.close();
});

test('cancelling aborts the request', async () => {
  const s = await server(() => { /* never answer */ });
  const ctrl = new AbortController();
  const p = chat(msgs, base(s.url), ctrl.signal);
  setTimeout(() => ctrl.abort(), 50);
  await assert.rejects(p, (e: Error) => e.name === 'AbortError');
  s.close();
});

test('a slow server hits the timeout', async () => {
  const s = await server(() => { /* never answer */ });
  await assert.rejects(chat(msgs, base(s.url, { timeoutMs: 80 })), (e: Error) => e.name === 'AbortError');
  s.close();
});
