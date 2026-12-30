import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildLeadRepairFields,
  calculateLeadTimerStartPayload,
  calculateLeadTimerStopPayload,
  getLeadElapsedSeconds,
  prepareLeadRepairSetDocPayload,
  sanitizeLeadUpdatePayload,
} from './domain';

test('getLeadElapsedSeconds computes stopped, running, and clamped values', () => {
  assert.equal(getLeadElapsedSeconds({}), 0);
  assert.equal(getLeadElapsedSeconds({ accumulatedSeconds: 125, timerStartedAtMs: null }, 999999), 125);
  assert.equal(getLeadElapsedSeconds({ accumulatedSeconds: 60, timerStartedAtMs: 10_000 }, 25_800), 75);
  // Future timerStartedAtMs (clock skew) never produces negative elapsed seconds
  assert.equal(getLeadElapsedSeconds({ accumulatedSeconds: 45, timerStartedAtMs: 50_000 }, 20_000), 45);
  // Single running segment capped at 24 hours (86400s)
  assert.equal(
    getLeadElapsedSeconds({ accumulatedSeconds: 10, timerStartedAtMs: 1_000 }, 1_000 + 200_000 * 1000),
    86_410
  );
});

test('calculateLeadTimerStartPayload and StopPayload produce bounded Firestore updates', () => {
  const start = calculateLeadTimerStartPayload(1_700_000_000_123.9);
  assert.deepEqual(start, { timerStartedAtMs: 1_700_000_000_123 });

  const stop = calculateLeadTimerStopPayload(
    { accumulatedSeconds: 120, timerStartedAtMs: 100_000 },
    100_000 + 90_000
  );
  assert.deepEqual(stop, {
    timerStartedAtMs: null,
    accumulatedSeconds: 210,
    deltaSeconds: 90,
  });

  // Stopping an already stopped timer does not add time
  const alreadyStopped = calculateLeadTimerStopPayload(
    { accumulatedSeconds: 300, timerStartedAtMs: null },
    500_000
  );
  assert.deepEqual(alreadyStopped, {
    timerStartedAtMs: null,
    accumulatedSeconds: 300,
    deltaSeconds: 0,
  });

  // Caps accumulated total at 36,000,000 seconds
  const capped = calculateLeadTimerStopPayload(
    { accumulatedSeconds: 35_999_990, timerStartedAtMs: 1_000 },
    1_000 + 60_000
  );
  assert.equal(capped.accumulatedSeconds, 36_000_000);
  assert.equal(capped.deltaSeconds, 60);
});

test('sanitizeLeadUpdatePayload and buildLeadRepairFields sanitize timer fields safely', () => {
  const clean = sanitizeLeadUpdatePayload({
    timerStartedAtMs: 1_700_000_000_000,
    accumulatedSeconds: 42.8,
  });
  assert.deepEqual(clean, {
    timerStartedAtMs: 1_700_000_000_000,
    accumulatedSeconds: 42,
  });

  const cleanInvalid = sanitizeLeadUpdatePayload({
    timerStartedAtMs: -5,
    accumulatedSeconds: -10,
  });
  assert.deepEqual(cleanInvalid, {
    timerStartedAtMs: null,
    accumulatedSeconds: 0,
  });

  const repairValid = buildLeadRepairFields({
    company: 'Acme',
    contactName: 'Riya',
    title: 'Acme Retainer',
    contactEmail: '',
    contactPhone: '',
    expectedRevenue: 50000,
    probability: 20,
    stage: 'new',
    source: 'Website',
    serviceType: 'SEO',
    expectedCloseDate: '',
    notes: '',
    timerStartedAtMs: 1_700_000_000_000,
    accumulatedSeconds: 300,
  });
  assert.deepEqual(repairValid, {});

  const repairInvalid = buildLeadRepairFields({
    company: 'Acme',
    contactName: 'Riya',
    title: 'Acme Retainer',
    contactEmail: '',
    contactPhone: '',
    expectedRevenue: 50000,
    probability: 20,
    stage: 'new',
    source: 'Website',
    serviceType: 'SEO',
    expectedCloseDate: '',
    notes: '',
    timerStartedAtMs: -100,
    accumulatedSeconds: 99_999_999,
  });
  assert.deepEqual(repairInvalid, {
    timerStartedAtMs: null,
    accumulatedSeconds: 36_000_000,
  });

  const repairedDoc = prepareLeadRepairSetDocPayload(
    {
      ownerId: 'uid_123',
      company: 'Acme',
      contactName: 'Riya',
      title: 'Acme Retainer',
      stage: 'qualified',
      timerStartedAtMs: 1_700_000_000_000,
      accumulatedSeconds: 180,
    },
    { timerStartedAtMs: null, accumulatedSeconds: 240 },
    'TS'
  );
  assert.ok(repairedDoc);
  assert.equal(repairedDoc.timerStartedAtMs, null);
  assert.equal(repairedDoc.accumulatedSeconds, 240);
});
