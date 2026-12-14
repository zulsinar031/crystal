import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validateSet } from '../panelMessages';
import { panelHtml } from '../panelHtml';
import { buildFixPrompt } from '../prompt';

test('validateSet accepts known settings with valid values', () => {
  assert.deepEqual(validateSet('enabled', true), { key: 'enabled', value: true });
  assert.deepEqual(validateSet('hintOnly', false), { key: 'hintOnly', value: false });
  assert.deepEqual(validateSet('assistLevel', 'block'), { key: 'assistLevel', value: 'block' });
  assert.deepEqual(validateSet('dailyLimit', 25), { key: 'dailyLimit', value: 25 });
  assert.deepEqual(validateSet('dailyLimit', 0), { key: 'dailyLimit', value: 0 });
});

test('validateSet rejects unknown keys and bad values', () => {
  assert.equal(validateSet('baseUrl', 'http://evil.example'), null);   // not editable from the webview
  assert.equal(validateSet('model', 'x'), null);
  assert.equal(validateSet('enabled', 'yes'), null);
  assert.equal(validateSet('assistLevel', 'everything'), null);
  assert.equal(validateSet('dailyLimit', -1), null);
  assert.equal(validateSet('dailyLimit', 1.5), null);
  assert.equal(validateSet('dailyLimit', 10001), null);
  assert.equal(validateSet('dailyLimit', '5'), null);
  assert.equal(validateSet(undefined, true), null);
});

const params = {
  nonce: 'abc123', cspSource: 'vscode-webview://x',
  jakartaUri: 'vscode-webview://x/jakarta.woff2', anuratiUri: 'vscode-webview://x/Anurati.otf', anuratiFormat: 'opentype',
};

test('html carries a strict CSP, the nonce and both fonts', () => {
  const html = panelHtml(params);
  assert.match(html, /default-src 'none'/);
  assert.match(html, /script-src 'nonce-abc123'/);
  assert.match(html, /<script nonce="abc123">/);
  assert.match(html, /font-family: 'Plus Jakarta Sans'; src: url\('vscode-webview:\/\/x\/jakarta\.woff2'\)/);
  assert.match(html, /font-family: 'Anurati'; src: url\('vscode-webview:\/\/x\/Anurati\.otf'\) format\('opentype'\)/);
  assert.match(html, /<h1 class="brand">CRYSTAL<\/h1>/);
  assert.ok(!/onclick=|javascript:/i.test(html));      // no inline handlers
});

test('without the Anurati file the title falls back to Plus Jakarta', () => {
  const html = panelHtml({ ...params, anuratiUri: null });
  assert.ok(!html.includes("font-family: 'Anurati'; src"));
  assert.match(html, /\.brand \{ font-family: 'Anurati', 'Plus Jakarta Sans'/);
});

test('the embedded script is valid JavaScript', () => {
  const html = panelHtml(params);
  const script = html.match(/<script nonce="abc123">([\s\S]*)<\/script>/)![1];
  assert.doesNotThrow(() => new Function('acquireVsCodeApi', 'document', 'window', script));
});

test('the fix prompt forbids guessing the programmer intent', () => {
  const sys = buildFixPrompt('ctx', 11, 'elif:', 'Expected expression')[0].content;
  assert.match(sys, /null/);
  assert.match(sys, /Never invent code/);
  assert.match(sys, /missing colon/i);
});
