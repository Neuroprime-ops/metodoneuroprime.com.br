import test from 'node:test';
import assert from 'node:assert/strict';
import { parseGaClientIdFromCookie } from './analytics';

test('parseGaClientIdFromCookie extracts GA4 client id from valid _ga cookie', () => {
  const cookie = '_fbp=fb.1.123; _ga=GA1.2.1234567890.1700000000; other=abc';
  assert.equal(parseGaClientIdFromCookie(cookie), '1234567890.1700000000');
});

test('parseGaClientIdFromCookie returns undefined when _ga cookie is absent or malformed', () => {
  assert.equal(parseGaClientIdFromCookie('session=xyz'), undefined);
  assert.equal(parseGaClientIdFromCookie('_ga=invalid'), undefined);
  assert.equal(parseGaClientIdFromCookie('_ga=GA1.2.bad!char.123'), undefined);
});
