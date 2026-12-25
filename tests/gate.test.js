import test from 'node:test';
import assert from 'node:assert/strict';
import { decide, waitMinutes } from '../scripts/gate.js';

const at = (h, m = 0) => h * 60 + m;
const today = '2026-12-26';

test('decide: 너무 이르면 쉬고, 6시 10분부터는 맡는다', () => {
  assert.equal(decide({ minutes: at(2, 7), today }).go, false);
  assert.equal(decide({ minutes: at(6, 9), today }).go, false);
  assert.equal(decide({ minutes: at(6, 10), today }).go, true);
  assert.equal(decide({ minutes: at(11), today, state: { lastSent: '2026-12-25' } }).go, true);
});

test('decide: 이미 보냈거나, 멈춰서 알렸거나, 다른 실행이 맡고 있으면 쉰다', () => {
  assert.equal(decide({ minutes: at(8), today, state: { lastSent: today } }).go, false);
  assert.equal(decide({ minutes: at(8), today, state: { lastFailed: today } }).go, false);
  assert.equal(decide({ minutes: at(7), today, busy: true }).go, false);
});

test('waitMinutes: 7시 50분까지만 기다린다', () => {
  assert.equal(waitMinutes(at(6, 10)), 100);
  assert.equal(waitMinutes(at(7, 49)), 1);
  assert.equal(waitMinutes(at(7, 50)), 0);
  assert.equal(waitMinutes(at(11)), 0);
});
