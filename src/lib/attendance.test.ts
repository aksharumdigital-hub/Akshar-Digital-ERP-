import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeAttendanceHoursWorked,
  deriveCheckInStatus,
  deriveCheckOutStatus,
  findTodayAttendanceForUser,
  formatLocalTimeHHMM,
  getAttendanceElapsedSeconds,
  getAttendancePhase,
  mergeAttendanceNotes,
  parseHHMMToMinutes,
} from './attendance';
import type { AttendanceRecord } from '../types/crm';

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

test('formatLocalTimeHHMM formats local clock times with leading zeros', () => {
  const sample = new Date(2027, 0, 2, 9, 5, 0, 0);
  assert.equal(formatLocalTimeHHMM(sample), '09:05');
  const afternoon = new Date(2027, 0, 2, 18, 42, 0, 0);
  assert.equal(formatLocalTimeHHMM(afternoon), '18:42');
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

test('getAttendancePhase classifies not checked in, active shift, and completed shift', () => {
  assert.equal(getAttendancePhase(null), 'not_checked_in');
  assert.equal(getAttendancePhase(makeRecord({ checkIn: '', checkOut: '' })), 'not_checked_in');
  assert.equal(getAttendancePhase(makeRecord({ checkIn: '09:30', checkOut: '' })), 'checked_in');
  assert.equal(
    getAttendancePhase(makeRecord({ checkIn: '09:30', checkOut: '18:00' })),
    'checked_out'
  );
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
