import assert from 'node:assert/strict';
import test from 'node:test';
import { engineState } from './engine-audio.js';

test('revving at a standstill raises the pitch above idle without shifting', () => {
  const idle = engineState(0, 0, 0), rev = engineState(0, 0, 1);
  assert.equal(rev.gear, idle.gear);
  assert.ok(rev.rpm > idle.rpm * 2);
});

test('upshifting drops engine pitch, and coasting through the threshold does not hunt', () => {
  const before = engineState(0, 5.7, 1), after = engineState(before.gear, 5.9, 1);
  assert.equal(after.gear, 1);
  assert.ok(after.rpm < before.rpm);
  assert.equal(engineState(after.gear, 5.6, 0).gear, 1);
  assert.equal(engineState(after.gear, 3.8, 0).gear, 0);
});

test('reversing uses the low gear even if the car was previously in top gear', () => {
  const reverse = engineState(3, -6.8, 1);
  assert.equal(reverse.gear, 0);
  assert.ok(reverse.rpm > engineState(0, -6.8, 0).rpm);
});
