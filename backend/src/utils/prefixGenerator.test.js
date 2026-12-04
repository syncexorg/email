import test from 'node:test';
import assert from 'node:assert/strict';
import { generateHumanPrefix } from './prefixGenerator.js';

test('generates valid human-like email prefix', () => {
  for (let i = 0; i < 20; i++) {
    const prefix = generateHumanPrefix();
    assert.match(prefix, /^[a-z]+([._]?[a-z]+)?\d{0,4}$/);
  }
});

test('includes custom prefixBase when provided', () => {
  const prefix = generateHumanPrefix('gh');
  assert.match(prefix, /^gh[._][a-z]+\d{2,4}$/);
});
