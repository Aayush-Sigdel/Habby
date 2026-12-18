import test from 'node:test';
import assert from 'node:assert/strict';
import { draftTimes } from '../src/domain/drafts';
import { atTime, dateKey } from '../src/domain/dates';
const now = atTime('2026-12-18', 10 * 60);
test('a calendar draft only suggests the next chosen day after the reminder time', () => {
  const dates = draftTimes({ days: [0, 2, 4], minutes: 540, duration: 25 }, now);
  assert.equal(dateKey(dates.startDate), '2026-12-21');
  assert.equal(dates.startDate?.getHours(), 9);
  assert.equal(dates.endDate?.getMinutes(), 25);
  assert.deepEqual(draftTimes({}, now), {});
});
test('calendar draft keeps the task date across all-day UTC and local alert times', () => {
  const date = '2027-01-01';
  const allDay = draftTimes({ date }, now);
  assert.equal(allDay.startDate?.toISOString(), '2027-01-01T00:00:00.000Z');
  assert.equal(allDay.endDate?.toISOString(), '2027-01-02T00:00:00.000Z');
  assert.equal(
    draftTimes({ date, minutes: 0 }, now).startDate?.getTime(),
    atTime(date, 0).getTime(),
  );
});
