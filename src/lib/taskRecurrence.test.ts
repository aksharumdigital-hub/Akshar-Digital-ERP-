import test from 'node:test';
import assert from 'node:assert/strict';
import type { AgencyTask } from '../types/crm';
import {
  buildNextRecurringTaskPayload,
  computeNextOccurrenceDate,
  formatRecurrenceSummary,
  isTaskRecurring,
  normalizeTaskRecurrence,
  previewUpcomingDates,
  shouldSpawnNextOccurrence,
} from './taskRecurrence';

function makeTask(overrides: Partial<AgencyTask> = {}): AgencyTask {
  return {
    id: 'task_root_1',
    title: 'Publish weekly reel',
    description: 'Edit and schedule reel',
    dueDate: '2026-12-28',
    priority: 'high',
    status: 'in_progress',
    linkedLeadId: '',
    linkedOrderId: '',
    linkedProjectId: 'proj_1',
    assignedToUid: 'user_2',
    assignedToName: 'Riddhi',
    assignedToEmail: 'riddhi@example.com',
    estimatedHours: 3,
    checkedInAtMs: 123456,
    checkedInByUid: 'user_2',
    checkedInByName: 'Riddhi',
    accumulatedSeconds: 1800,
    sessionCount: 2,
    lastCheckInTime: '10:00',
    lastCheckOutTime: '10:30',
    category: 'Content',
    businessUnit: 'ADCA',
    functionalTeam: 'video',
    ownerId: 'user_1',
    ...overrides,
  };
}

test('normalizeTaskRecurrence clamps bounds, sorts weekdays, and defaults safely', () => {
  const clean = normalizeTaskRecurrence({
    recurrenceFrequency: 'custom',
    recurrenceInterval: 999,
    recurrenceCustomUnit: 'week',
    recurrenceDays: [5, 1, 5, 9, -1, 3],
    recurrenceMonthDay: 45,
    recurrenceEndDate: 'invalid',
    recurrenceMaxCount: 2000,
    recurrenceCount: 0,
    recurrenceParentId: 'bad id!',
  });

  assert.equal(clean.recurrenceFrequency, 'custom');
  assert.equal(clean.recurrenceInterval, 365);
  assert.deepEqual(clean.recurrenceDays, [1, 3, 5]);
  assert.equal(clean.recurrenceMonthDay, 0);
  assert.equal(clean.recurrenceEndDate, '');
  assert.equal(clean.recurrenceMaxCount, 999);
  assert.equal(clean.recurrenceCount, 1);
  assert.equal(clean.recurrenceParentId, '');
});

test('computeNextOccurrenceDate handles daily, weekdays, weekly, biweekly, monthly EOM, quarterly, yearly leap year, and custom', () => {
  assert.equal(
    computeNextOccurrenceDate('2026-12-28', { recurrenceFrequency: 'daily' }),
    '2026-12-29'
  );
  // Friday 2027-01-01 -> Monday 2027-01-04
  assert.equal(
    computeNextOccurrenceDate('2027-01-01', { recurrenceFrequency: 'weekdays' }),
    '2027-01-04'
  );
  // Monday 2026-12-28 with Mon/Wed/Fri -> Wednesday 2026-12-30
  assert.equal(
    computeNextOccurrenceDate('2026-12-28', {
      recurrenceFrequency: 'weekly',
      recurrenceDays: [1, 3, 5],
    }),
    '2026-12-30'
  );
  // Friday 2027-01-01 with Mon/Wed/Fri -> Monday 2027-01-04 (next week)
  assert.equal(
    computeNextOccurrenceDate('2027-01-01', {
      recurrenceFrequency: 'weekly',
      recurrenceDays: [1, 3, 5],
    }),
    '2027-01-04'
  );
  // Biweekly on Mon/Thu from Thu 2026-12-31 -> Mon two weeks later (2027-01-11)
  assert.equal(
    computeNextOccurrenceDate('2026-12-31', {
      recurrenceFrequency: 'biweekly',
      recurrenceDays: [1, 4],
    }),
    '2027-01-11'
  );
  // Monthly EOM clamping: Jan 31 -> Feb 28 -> Mar 31
  assert.equal(
    computeNextOccurrenceDate('2027-01-31', {
      recurrenceFrequency: 'monthly',
      recurrenceMonthDay: 31,
    }),
    '2027-02-28'
  );
  assert.equal(
    computeNextOccurrenceDate('2027-02-28', {
      recurrenceFrequency: 'monthly',
      recurrenceMonthDay: 31,
    }),
    '2027-03-31'
  );
  // Quarterly
  assert.equal(
    computeNextOccurrenceDate('2026-11-30', {
      recurrenceFrequency: 'quarterly',
      recurrenceMonthDay: 30,
    }),
    '2027-02-28'
  );
  // Yearly leap day Feb 29 2028 -> Feb 28 2029
  assert.equal(
    computeNextOccurrenceDate('2028-02-29', {
      recurrenceFrequency: 'yearly',
      recurrenceMonthDay: 29,
    }),
    '2029-02-28'
  );
  // Custom every 10 days
  assert.equal(
    computeNextOccurrenceDate('2026-12-25', {
      recurrenceFrequency: 'custom',
      recurrenceInterval: 10,
      recurrenceCustomUnit: 'day',
    }),
    '2027-01-04'
  );
});

test('previewUpcomingDates respects end date and max occurrences', () => {
  const byEnd = previewUpcomingDates(
    '2026-12-28',
    { recurrenceFrequency: 'daily', recurrenceEndDate: '2026-12-30' },
    5
  );
  assert.deepEqual(byEnd, ['2026-12-29', '2026-12-30']);

  const byMax = previewUpcomingDates(
    '2026-12-28',
    { recurrenceFrequency: 'daily', recurrenceMaxCount: 3 },
    5
  );
  assert.deepEqual(byMax, ['2026-12-29', '2026-12-30']);
});

test('shouldSpawnNextOccurrence prevents duplicates and enforces limits', () => {
  const base = makeTask({
    recurrenceFrequency: 'weekly',
    recurrenceDays: [1],
    recurrenceCount: 1,
    recurrenceMaxCount: 3,
    recurrenceEndDate: '2027-02-01',
    recurrenceNextSpawned: false,
  });

  assert.equal(isTaskRecurring(base), true);
  assert.equal(shouldSpawnNextOccurrence(base, 'in_progress').spawn, false);
  assert.deepEqual(shouldSpawnNextOccurrence(base, 'done'), {
    spawn: true,
    nextDueDate: '2027-01-04',
  });
  // Already spawned guard
  assert.equal(
    shouldSpawnNextOccurrence({ ...base, recurrenceNextSpawned: true }, 'done').spawn,
    false
  );
  // Max count reached
  assert.equal(
    shouldSpawnNextOccurrence({ ...base, recurrenceCount: 3 }, 'done').spawn,
    false
  );
  // End date exceeded
  assert.equal(
    shouldSpawnNextOccurrence({ ...base, recurrenceEndDate: '2027-01-02' }, 'done').spawn,
    false
  );
});

test('buildNextRecurringTaskPayload resets timers and increments occurrence metadata', () => {
  const completed = makeTask({
    recurrenceFrequency: 'custom',
    recurrenceInterval: 2,
    recurrenceCustomUnit: 'week',
    recurrenceDays: [1, 4],
    recurrenceCount: 2,
    recurrenceMaxCount: 6,
    recurrenceEndDate: '2027-06-01',
  });

  const next = buildNextRecurringTaskPayload(completed, '2027-01-11');
  assert.equal(next.status, 'todo');
  assert.equal(next.dueDate, '2027-01-11');
  assert.equal(next.accumulatedSeconds, 0);
  assert.equal(next.sessionCount, 0);
  assert.equal(next.checkedInAtMs, null);
  assert.equal(next.recurrenceCount, 3);
  assert.equal(next.recurrenceParentId, 'task_root_1');
  assert.equal(next.recurrenceNextSpawned, false);
  assert.equal(next.recurrenceInterval, 2);
  assert.deepEqual(next.recurrenceDays, [1, 4]);
});

test('formatRecurrenceSummary produces clear human-readable labels', () => {
  assert.equal(formatRecurrenceSummary({ recurrenceFrequency: 'none' }), 'One-time');
  assert.equal(formatRecurrenceSummary({ recurrenceFrequency: 'weekdays' }, { compact: true }), 'Mon–Fri');
  assert.equal(
    formatRecurrenceSummary({
      recurrenceFrequency: 'custom',
      recurrenceInterval: 3,
      recurrenceCustomUnit: 'month',
      recurrenceMonthDay: 15,
      recurrenceEndDate: '2027-12-31',
    }),
    'Every 3 months on the 15th · until 2027-12-31'
  );
});
