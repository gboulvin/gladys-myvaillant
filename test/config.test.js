import { test } from 'node:test';
import assert from 'node:assert/strict';
import { normalizeConfig, DEFAULT_CONFIG } from '../src/config.js';

test('normalizeConfig returns the defaults when called with no argument', () => {
  assert.deepEqual(normalizeConfig(), DEFAULT_CONFIG);
});

test('normalizeConfig keeps user values and trims the username', () => {
  const config = normalizeConfig({ username: ' a@b.fr ', password: 'x', brand: 'bulex' });
  assert.equal(config.username, 'a@b.fr');
  assert.equal(config.password, 'x');
  assert.equal(config.brand, 'bulex');
});

test('poll_frequency is coerced to a number and never faster than a minute', () => {
  assert.equal(normalizeConfig({ poll_frequency: '600' }).poll_frequency, 600);
  assert.equal(normalizeConfig({ poll_frequency: 10 }).poll_frequency, 60);
  assert.equal(normalizeConfig({ poll_frequency: 'abc' }).poll_frequency, 300);
});
