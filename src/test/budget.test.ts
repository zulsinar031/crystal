import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Budget, KV } from '../budget';

function memory(): KV {
  const m = new Map<string, unknown>();
  return {
    get: <T>(k: string, d: T) => (m.has(k) ? (m.get(k) as T) : d),
    update: async (k, v) => { m.set(k, v); },
  };
}

test('counts accepted suggestions', async () => {
  const b = new Budget(memory());
  assert.equal(b.count(), 0);
  await b.recordAccept();
  await b.recordAccept();
  assert.equal(b.count(), 2);
});

test('limit 0 means unlimited; a positive limit locks at the limit', async () => {
  const b = new Budget(memory());
  for (let i = 0; i < 5; i++) await b.recordAccept();
  assert.equal(b.isExhausted(0), false);
  assert.equal(b.isExhausted(6), false);
  assert.equal(b.isExhausted(5), true);
});

test('the count resets on a new day', async () => {
  let now = new Date(2026, 11, 1, 23, 59);
  const b = new Budget(memory(), () => now);
  await b.recordAccept();
  assert.equal(b.count(), 1);
  now = new Date(2026, 11, 2, 0, 1);
  assert.equal(b.count(), 0);
});

test('reset zeroes today', async () => {
  const b = new Budget(memory());
  await b.recordAccept();
  await b.reset();
  assert.equal(b.count(), 0);
});
