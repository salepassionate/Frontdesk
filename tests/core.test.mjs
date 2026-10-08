import assert from 'node:assert/strict';
import test from 'node:test';
import { initials, slugify, formatPrice } from '../src/lib/utils.ts';
import { INDUSTRIES, PLANS, termsFor, industry } from '../src/constants/index.ts';

test('slugify makes URL-safe business slugs', () => {
  assert.equal(slugify('Sweet Restaurant!'), 'sweet-restaurant');
  assert.equal(slugify('  Car  Fix  '), 'car-fix');
  assert.equal(slugify('!!!'), 'business');
});

test('initials match the sidebar avatars', () => {
  assert.equal(initials('CarFix'), 'CA');
  assert.equal(initials('Health Care'), 'HC');
  assert.equal(initials(''), '?');
});

test('industry terms relabel the dashboard', () => {
  assert.equal(INDUSTRIES.length, 12);
  assert.equal(termsFor('auto_dealership').appointments, 'Test Drives');
  assert.equal(termsFor('medical').customers, 'Patients');
  assert.equal(termsFor('unknown').customers, 'Clients');
  assert.equal(industry('unknown').id, 'other');
});

test('plans match the video', () => {
  assert.deepEqual([PLANS.free.agents, PLANS.free.bookings], [1, 5]);
  assert.deepEqual([PLANS.pro.price, PLANS.pro.agents, PLANS.pro.bookings], [49, 10, 99]);
  assert.equal(PLANS.business.price, 199);
  assert.equal(formatPrice(49), '$49.00');
});
