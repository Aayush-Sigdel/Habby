import test from 'node:test';
import assert from 'node:assert/strict';
import { launch } from '../src/domain/timer';
import { sunWeek, sunStage } from '../src/domain/sun';

test('a sun opens one quarter at a time and stays incomplete until the transaction commits', () => {
  const session = launch({ id: 'a', name: 'A', focus: 2, break: 1 }, Date.now());
  assert.deepEqual(
    [0, 0.249, 0.25, 0.5, 0.75, 0.999, 1].map((progress) => sunStage(session, progress, false)),
    [0, 0, 1, 2, 3, 3, 3],
  );
  assert.equal(sunStage(null, 0, false), 0);
  assert.equal(sunStage(null, 0, true), 4);
  assert.equal(sunStage({ ...session, phase: 'break' }, 0, false), 4);
  assert.equal(sunStage({ ...session, deadline: null }, 0.52, false), 2);
});
test('each day of focused time earns one sun and a missed day never clears one', () => {
  const log = {
    '2026-12-13': 1500,
    '2026-12-14': 3000,
    '2026-12-16': 300,
    '2026-12-18': 0,
    '2026-12-20': 120,
  };
  const first = sunWeek(log, '2026-12-18');
  assert.equal(first.count, 2);
  assert.equal(first.seconds, 3300);
  assert.equal(first.days.length, 7);
  assert.equal(sunWeek(log, '2026-12-15', '2026-12-20').count, 3);
  assert.equal(sunWeek(log, '2026-12-21').count, 0);
});
