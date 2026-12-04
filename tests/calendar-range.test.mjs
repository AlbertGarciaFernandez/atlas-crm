import test from 'node:test';
import assert from 'node:assert/strict';
import {calendarRange, shiftDate, gridDays} from '../src/calendar-range.ts';

test('ranges and steps cross month and year boundaries', () => {
  assert.deepEqual(calendarRange('month', '2028-02-10'), {start: '2028-02-01', end: '2028-02-29'});
  assert.deepEqual(calendarRange('week', '2027-01-01'), {start: '2026-12-28', end: '2027-01-03'});
  assert.equal(shiftDate('month', '2027-01-31', 1), '2027-02-01');
  assert.equal(shiftDate('month', '2027-01-15', -1), '2026-12-01');
  assert.equal(shiftDate('week', '2026-12-30', 1), '2027-01-06');
  const grid = gridDays('month', '2027-04-01');
  assert.equal(grid[0], '2027-03-29');
  assert.equal(grid.at(-1), '2027-05-02');
  assert.equal(grid.length % 7, 0);
});
