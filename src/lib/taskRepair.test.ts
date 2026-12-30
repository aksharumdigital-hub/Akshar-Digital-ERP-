import test from 'node:test';
import assert from 'node:assert/strict';
import {
  diagnoseLegacyTaskFields,
  prepareTaskRepairSetDocPayload,
  sanitizeTaskUpdatePayload,
} from './domain';

test('sanitizeTaskUpdatePayload clamps strings, timers, and rejects invalid enums', () => {
  const clean = sanitizeTaskUpdatePayload({
    checkedInByName: 'A'.repeat(150),
    lastCheckInTime: '2026-12-30T10:00:00.000Z',
    checkedInAtMs: 0,
    accumulatedSeconds: -12,
    sessionCount: 999999,
    status: 'invalid' as 'todo',
  });
  assert.equal(clean.checkedInByName?.length, 100);
  assert.equal(clean.lastCheckInTime?.length, 16);
  assert.equal(clean.checkedInAtMs, null);
  assert.equal(clean.accumulatedSeconds, 0);
  assert.equal(clean.sessionCount, 100000);
  assert.equal(clean.status, undefined);
});

test('prepareTaskRepairSetDocPayload repairs malformed legacy task docs while preserving ownerId', () => {
  const repaired = prepareTaskRepairSetDocPayload(
    {
      ownerId: 'w7iKpd2BruVd78zffqyEykL5vFH2',
      title: 'Design reel cover',
      description: 'x'.repeat(2000),
      lastCheckInTime: '2026-12-20T09:15:30.000Z',
      checkedInAtMs: 0,
      linkedLeadId: 'bad id with spaces',
      businessUnit: 'INVALID',
      category: '',
      legacyUnusedField: 'remove-me',
      createdAt: { seconds: 1700000000, nanoseconds: 0, toMillis: () => 1700000000000 },
    },
    {
      checkedInAtMs: 1735555555000,
      checkedInByUid: 'w7iKpd2BruVd78zffqyEykL5vFH2',
      checkedInByName: 'Akshar Gandhi',
      lastCheckInTime: '11:45',
      status: 'in_progress',
    },
    'SERVER_TS',
    'other-caller-uid'
  );

  assert.ok(repaired);
  assert.equal(repaired.ownerId, 'w7iKpd2BruVd78zffqyEykL5vFH2');
  assert.equal(repaired.description.length, 1200);
  assert.equal(repaired.lastCheckInTime, '11:45');
  assert.equal(repaired.linkedLeadId, '');
  assert.equal(repaired.businessUnit, 'ADCA');
  assert.equal(repaired.category, 'General');
  assert.equal(repaired.checkedInAtMs, 1735555555000);
  assert.equal(repaired.status, 'in_progress');
  assert.equal('legacyUnusedField' in repaired, false);
  assert.equal(repaired.updatedAt, 'SERVER_TS');
  assert.equal(typeof (repaired.createdAt as { toMillis: () => number }).toMillis, 'function');
  assert.equal((repaired.createdAt as { toMillis: () => number }).toMillis(), 1700000000000);
});

test('prepareTaskRepairSetDocPayload handles orphaned ownerId safely without overwriting non-empty owners', () => {
  assert.equal(
    prepareTaskRepairSetDocPayload({ title: 'No owner' }, { status: 'done' }, 'TS'),
    null
  );
  assert.equal(
    prepareTaskRepairSetDocPayload(
      { ownerId: 'bad id!' },
      { status: 'done' },
      'TS',
      'w7iKpd2BruVd78zffqyEykL5vFH2'
    ),
    null
  );
  const orphaned = prepareTaskRepairSetDocPayload(
    { title: 'Orphaned task', ownerId: '' },
    { status: 'in_progress' },
    'TS',
    'w7iKpd2BruVd78zffqyEykL5vFH2'
  );
  assert.ok(orphaned);
  assert.equal(orphaned.ownerId, 'w7iKpd2BruVd78zffqyEykL5vFH2');
  assert.equal(orphaned.createdAt, 'TS');
  assert.equal(orphaned.updatedAt, 'TS');
});

test('diagnoseLegacyTaskFields flags invalid fields and unknown keys without leaking values', () => {
  const diag = diagnoseLegacyTaskFields(
    {
      title: 'Check campaign',
      description: '',
      dueDate: '2026-12-30',
      priority: 'high',
      status: 'todo',
      linkedLeadId: '',
      linkedOrderId: '',
      category: 'General',
      assignedToEmail: 'akshargandhi.adca@gmail.com',
      checkedInAtMs: 0,
      extraLegacyKey: 'secret-value',
    },
    'w7iKpd2BruVd78zffqyEykL5vFH2',
    'AKSHARGANDHI.ADCA@gmail.com'
  );
  assert.equal(diag.hasOwnerId, false);
  assert.equal(diag.ownerIdValid, false);
  assert.equal(diag.assignedEmailMatchesAuth, true);
  assert.equal(diag.createdAtIsTimestamp, false);
  assert.ok(diag.invalidOrMissingFields.includes('ownerId'));
  assert.ok(diag.invalidOrMissingFields.includes('checkedInAtMs'));
  assert.ok(diag.invalidOrMissingFields.includes('createdAt'));
  assert.ok(diag.invalidOrMissingFields.includes('unknown:extraLegacyKey'));
  assert.equal(JSON.stringify(diag).includes('secret-value'), false);
});
