import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildShiftBreakEndPatch,
  buildShiftBreakStartPatch,
  buildShiftCheckOutPatch,
  computeAttendanceHoursWorked,
  deriveCheckInStatus,
  deriveCheckOutStatus,
  findTodayAttendanceForUser,
  formatCompactDuration,
  formatLocalTimeHHMM,
  getAttendanceElapsedSeconds,
  getShiftActiveBreakSeconds,
  getShiftBreakSeconds,
  getShiftNetWorkSeconds,
  getTodayShiftSessions,
  isShiftOnBreak,
  mergeAttendanceNotes,
  parseHHMMToMinutes,
  summarizeDailyAttendanceFromSessions,
} from './attendance';
import type { AttendanceRecord, TimesheetEntry } from '../types/crm';

function makeRecord(overrides: Partial<AttendanceRecord> = {}): AttendanceRecord {
  return {
    id: 'att_1',
    memberId: 'mem_1',
    memberName: 'Priya Sharma',
    memberUserId: 'uid_1',
    date: '2027-01-02',
    status: 'present',
    checkIn: '09:30',
    checkOut: '',
    hoursWorked: 0,
    workMode: 'office',
    businessUnit: 'ADCA',
    functionalTeam: 'operation',
    notes: '',
    ownerId: 'uid_1',
    ...overrides,
  };
}

function makeShift(overrides: Partial<TimesheetEntry> = {}): TimesheetEntry {
  const start = new Date(2027, 0, 2, 9, 0, 0, 0);
  return {
    id: 'sh_1',
    userId: 'uid_1',
    memberId: 'mem_1',
    memberName: 'Priya Sharma',
    date: '2027-01-02',
    source: 'shift',
    workMode: 'office',
    checkInIso: start.toISOString(),
    checkOutIso: '',
    checkInTime: '09:00',
    checkOutTime: '',
    durationSeconds: 0,
    hours: 0,
    breakStartedAtMs: 0,
    breakSeconds: 0,
    breakCount: 0,
    breakLabel: '',
    status: 'open',
    linkedLeadId: '',
    linkedActivityId: '',
    activityTitle: 'Daily Attendance Shift',
    businessUnit: 'ADCA',
    functionalTeam: 'operation',
    notes: '',
    ownerId: 'uid_1',
    ...overrides,
  };
}

test('formatLocalTimeHHMM formats local clock times with leading zeros', () => {
  const sample = new Date(2027, 0, 2, 9, 5, 0, 0);
  assert.equal(formatLocalTimeHHMM(sample), '09:05');
  const afternoon = new Date(2027, 0, 2, 18, 42, 0, 0);
  assert.equal(formatLocalTimeHHMM(afternoon), '18:42');
});

test('formatCompactDuration renders concise readable durations', () => {
  assert.equal(formatCompactDuration(0), '0m');
  assert.equal(formatCompactDuration(45), '45s');
  assert.equal(formatCompactDuration(900), '15m');
  assert.equal(formatCompactDuration(3600), '1h');
  assert.equal(formatCompactDuration(5100), '1h 25m');
});

test('parseHHMMToMinutes rejects invalid strings and out-of-range times', () => {
  assert.equal(parseHHMMToMinutes('00:00'), 0);
  assert.equal(parseHHMMToMinutes('23:59'), 1439);
  assert.equal(parseHHMMToMinutes('24:00'), null);
  assert.equal(parseHHMMToMinutes('09:60'), null);
  assert.equal(parseHHMMToMinutes('not-a-time'), null);
});

test('computeAttendanceHoursWorked computes rounded hours and guards edge cases', () => {
  assert.equal(computeAttendanceHoursWorked('09:30', '18:00'), 8.5);
  assert.equal(computeAttendanceHoursWorked('09:00', '12:15'), 3.25);
  assert.equal(computeAttendanceHoursWorked('10:00', '10:00'), 0);
  assert.equal(computeAttendanceHoursWorked('18:00', '09:00'), 0);
  assert.equal(computeAttendanceHoursWorked('bad', '18:00'), 0);
});

test('getAttendanceElapsedSeconds returns live local shift seconds clamped to 24h', () => {
  const now = new Date(2027, 0, 2, 11, 45, 30, 0).getTime();
  assert.equal(getAttendanceElapsedSeconds('2027-01-02', '09:30', now), 2 * 3600 + 15 * 60 + 30);

  const beforeStart = new Date(2027, 0, 2, 8, 0, 0, 0).getTime();
  assert.equal(getAttendanceElapsedSeconds('2027-01-02', '09:30', beforeStart), 0);

  const wayLater = new Date(2027, 0, 5, 12, 0, 0, 0).getTime();
  assert.equal(getAttendanceElapsedSeconds('2027-01-02', '09:30', wayLater), 24 * 3600);
});

test('deriveCheckInStatus and deriveCheckOutStatus handle modes and half-day rule', () => {
  assert.equal(deriveCheckInStatus('office'), 'present');
  assert.equal(deriveCheckInStatus('hybrid'), 'present');
  assert.equal(deriveCheckInStatus('remote'), 'remote');

  assert.equal(deriveCheckOutStatus('present', 'office', 8), 'present');
  assert.equal(deriveCheckOutStatus('remote', 'remote', 7.5), 'remote');
  assert.equal(deriveCheckOutStatus('late', 'office', 6), 'late');
  assert.equal(deriveCheckOutStatus('present', 'office', 2.5), 'half_day');
  assert.equal(deriveCheckOutStatus('remote', 'remote', 0), 'remote');
});

test('mergeAttendanceNotes combines notes cleanly and enforces 500 char cap', () => {
  assert.equal(mergeAttendanceNotes('', 'Morning standup'), 'Morning standup');
  assert.equal(mergeAttendanceNotes('In office', ''), 'In office');
  assert.equal(mergeAttendanceNotes('In office', 'In office'), 'In office');
  assert.equal(
    mergeAttendanceNotes('In office', 'Wrapped client deck'),
    'In office | Wrapped client deck'
  );
  assert.equal(mergeAttendanceNotes('a'.repeat(400), 'b'.repeat(200)).length, 500);
});

test('findTodayAttendanceForUser matches by today date and prefers userId/ownerId/memberId', () => {
  const records: AttendanceRecord[] = [
    makeRecord({ id: 'old', date: '2027-01-01', memberUserId: 'uid_1' }),
    makeRecord({ id: 'other', date: '2027-01-02', memberUserId: 'uid_2', ownerId: 'uid_2', memberId: 'mem_2', memberName: 'Other User' }),
    makeRecord({ id: 'mine_by_uid', date: '2027-01-02', memberUserId: 'uid_1', ownerId: 'uid_admin', memberId: 'mem_1' }),
  ];
  assert.equal(findTodayAttendanceForUser(records, '2027-01-02', 'uid_1', 'Priya Sharma', 'mem_1')?.id, 'mine_by_uid');
  assert.equal(findTodayAttendanceForUser(records, '2027-01-02', 'uid_missing', 'Other User', '')?.id, 'other');
  assert.equal(findTodayAttendanceForUser(records, '2027-01-03', 'uid_1', 'Priya Sharma', 'mem_1'), null);
});

test('break start, end, and live net work subtract break duration accurately', () => {
  const startMs = new Date(2027, 0, 2, 9, 0, 0, 0).getTime();
  const breakStartMs = new Date(2027, 0, 2, 10, 30, 0, 0).getTime();
  const duringBreakMs = new Date(2027, 0, 2, 10, 45, 0, 0).getTime();
  const breakEndMs = new Date(2027, 0, 2, 11, 0, 0, 0).getTime();
  const afterWorkMs = new Date(2027, 0, 2, 12, 0, 0, 0).getTime();

  const shift = makeShift({ checkInIso: new Date(startMs).toISOString(), checkInTime: '09:00' });
  assert.equal(isShiftOnBreak(shift), false);

  const startedPatch = buildShiftBreakStartPatch(shift, 'Lunch', breakStartMs);
  assert.equal(startedPatch.breakCount, 1);
  assert.equal(startedPatch.breakLabel, 'Lunch');

  const onBreakShift = { ...shift, ...startedPatch };
  assert.equal(isShiftOnBreak(onBreakShift), true);
  assert.equal(getShiftActiveBreakSeconds(onBreakShift, duringBreakMs), 900);
  // Gross is 1h45m (6300s), break is 15m (900s), net work paused at 1h30m (5400s)
  assert.equal(getShiftNetWorkSeconds(onBreakShift, duringBreakMs), 5400);

  const endedPatch = buildShiftBreakEndPatch(onBreakShift, breakEndMs);
  assert.equal(endedPatch.breakStartedAtMs, 0);
  assert.equal(endedPatch.breakSeconds, 1800);
  assert.equal(endedPatch.breakLabel, '');

  const resumedShift = { ...onBreakShift, ...endedPatch };
  assert.equal(getShiftBreakSeconds(resumedShift, afterWorkMs), 1800);
  // Gross 3h (10800s) - break 30m (1800s) = 2h30m (9000s)
  assert.equal(getShiftNetWorkSeconds(resumedShift, afterWorkMs), 9000);
});

test('buildShiftCheckOutPatch auto-closes an active break before computing net duration', () => {
  const startMs = new Date(2027, 0, 2, 9, 0, 0, 0).getTime();
  const breakStartMs = new Date(2027, 0, 2, 12, 0, 0, 0).getTime();
  const checkOutMs = new Date(2027, 0, 2, 12, 30, 0, 0).getTime();

  const shift = makeShift({
    checkInIso: new Date(startMs).toISOString(),
    checkInTime: '09:00',
    breakStartedAtMs: breakStartMs,
    breakSeconds: 600, // earlier 10m tea break
    breakCount: 2,
    breakLabel: 'Lunch',
    notes: 'Morning kickoff',
  });

  const patch = buildShiftCheckOutPatch(shift, checkOutMs, 'Done for lunch');
  assert.equal(patch.status, 'submitted');
  assert.equal(patch.breakStartedAtMs, 0);
  assert.equal(patch.breakLabel, '');
  assert.equal(patch.breakSeconds, 2400); // 10m + 30m = 40m
  // Gross 3h30m (12600s) - 40m (2400s) = 2h50m (10200s) = 2.83h
  assert.equal(patch.durationSeconds, 10200);
  assert.equal(patch.hours, 2.83);
  assert.equal(patch.notes, 'Morning kickoff | Done for lunch');
});

test('getTodayShiftSessions filters to shift source for today and orders chronologically', () => {
  const s1 = makeShift({
    id: 's1',
    checkInIso: new Date(2027, 0, 2, 9, 0, 0, 0).toISOString(),
    checkInTime: '09:00',
  });
  const s2 = makeShift({
    id: 's2',
    checkInIso: new Date(2027, 0, 2, 14, 0, 0, 0).toISOString(),
    checkInTime: '14:00',
  });
  const manual = makeShift({ id: 'm1', source: 'manual' });
  const yesterday = makeShift({ id: 'y1', date: '2027-01-01' });
  const otherUser = makeShift({ id: 'o1', userId: 'uid_2', ownerId: 'uid_2', memberId: 'mem_2', memberName: 'Other' });

  const ordered = getTodayShiftSessions([s2, manual, yesterday, otherUser, s1], '2027-01-02', 'uid_1', 'Priya Sharma', 'mem_1');
  assert.deepEqual(ordered.map((s) => s.id), ['s1', 's2']);
});

test('summarizeDailyAttendanceFromSessions aggregates multiple check-in/out sessions and breaks', () => {
  const nowMs = new Date(2027, 0, 2, 15, 30, 0, 0).getTime();
  const s1Closed = makeShift({
    id: 's1',
    status: 'submitted',
    workMode: 'office',
    checkInIso: new Date(2027, 0, 2, 9, 30, 0, 0).toISOString(),
    checkInTime: '09:30',
    checkOutIso: new Date(2027, 0, 2, 13, 0, 0, 0).toISOString(),
    checkOutTime: '13:00',
    durationSeconds: 11700, // 3h15m net
    hours: 3.25,
    breakSeconds: 900, // 15m break
    breakCount: 1,
  });
  const s2Open = makeShift({
    id: 's2',
    status: 'open',
    workMode: 'remote',
    checkInIso: new Date(2027, 0, 2, 14, 0, 0, 0).toISOString(),
    checkInTime: '14:00',
    breakSeconds: 600, // 10m break
    breakCount: 1,
  });

  const activeSummary = summarizeDailyAttendanceFromSessions([s1Closed, s2Open], nowMs);
  assert.equal(activeSummary.phase, 'checked_in');
  assert.equal(activeSummary.sessionCount, 2);
  assert.equal(activeSummary.closedSessionCount, 1);
  assert.equal(activeSummary.firstCheckInTime, '09:30');
  assert.equal(activeSummary.lastCheckOutTime, '13:00');
  assert.equal(activeSummary.totalBreakSeconds, 1500);
  assert.equal(activeSummary.totalBreakCount, 2);
  // Session 1: 11700s + Session 2: 90m(5400s) - 10m(600s) = 4800s => 16500s
  assert.equal(activeSummary.totalNetWorkSeconds, 16500);
  assert.equal(activeSummary.summaryNote, '2 sessions · 25m break');

  const s2Closed = makeShift({
    ...s2Open,
    status: 'submitted',
    checkOutIso: new Date(2027, 0, 2, 18, 0, 0, 0).toISOString(),
    checkOutTime: '18:00',
    durationSeconds: 13800,
    hours: 3.83,
  });
  const closedSummary = summarizeDailyAttendanceFromSessions([s1Closed, s2Closed], nowMs);
  assert.equal(closedSummary.phase, 'not_checked_in');
  assert.equal(closedSummary.firstCheckInTime, '09:30');
  assert.equal(closedSummary.lastCheckOutTime, '18:00');
  assert.equal(closedSummary.totalHoursWorked, 7.08);
  assert.equal(closedSummary.status, 'remote');
});
