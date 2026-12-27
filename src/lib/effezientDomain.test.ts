import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateEffezientBonusXp,
  calculateTravelAllowance,
  computeAmcRenewalStatus,
  computeCalibrationAlert,
  computeInventoryStatus,
  computeOrderTotals,
  evaluateSlaHealth,
  formatGeoPoint,
  getDefaultSlaHours,
  INDUSTRY_WORKFLOW_PRESETS,
} from './effezientDomain';

test('INDUSTRY_WORKFLOW_PRESETS covers all 6 Effezient verticals', () => {
  assert.equal(INDUSTRY_WORKFLOW_PRESETS.length, 6);
  const ids = INDUSTRY_WORKFLOW_PRESETS.map((p) => p.id);
  assert.ok(ids.includes('medical_diagnostics'));
  assert.ok(ids.includes('industrial_manufacturing'));
  assert.ok(ids.includes('textile_apparel'));
  assert.ok(ids.includes('distribution_wholesale'));
  assert.ok(ids.includes('solar_renewable'));
  assert.ok(ids.includes('lab_scientific'));
});

test('getDefaultSlaHours scales by priority and sector', () => {
  assert.equal(getDefaultSlaHours('critical', 'medical_diagnostics'), 2);
  assert.equal(getDefaultSlaHours('high', 'medical_diagnostics'), 4);
  assert.equal(getDefaultSlaHours('medium', 'industrial_manufacturing'), 24);
  assert.equal(getDefaultSlaHours('low', 'industrial_manufacturing'), 48);
});

test('calculateTravelAllowance guards negatives and rounds to 2 decimals', () => {
  assert.equal(calculateTravelAllowance(42.5, 10), 425);
  assert.equal(calculateTravelAllowance(12.345, 7.5), 92.59);
  assert.equal(calculateTravelAllowance(-10, 10), 0);
  assert.equal(calculateTravelAllowance(20, NaN), 0);
});

test('computeOrderTotals calculates subtotal, discount, GST tax, and grand total', () => {
  const res = computeOrderTotals(
    [
      { quantity: 2, unitPrice: 1000 },
      { quantity: 1, unitPrice: 500 },
    ],
    10,
    18
  );
  assert.equal(res.subtotal, 2500);
  assert.equal(res.discountAmount, 250);
  assert.equal(res.taxAmount, 405);
  assert.equal(res.total, 2655);
});

test('evaluateSlaHealth detects on_track, due_soon, breached, and met', () => {
  const now = Date.parse('2026-12-27T10:00:00Z');
  assert.equal(
    evaluateSlaHealth({ status: 'open', slaDueIso: '2026-12-27T20:00:00Z', resolvedAtIso: '' }, now).state,
    'on_track'
  );
  assert.equal(
    evaluateSlaHealth({ status: 'in_progress', slaDueIso: '2026-12-27T12:30:00Z', resolvedAtIso: '' }, now).state,
    'due_soon'
  );
  assert.equal(
    evaluateSlaHealth({ status: 'open', slaDueIso: '2026-12-27T07:00:00Z', resolvedAtIso: '' }, now).state,
    'breached'
  );
  assert.equal(
    evaluateSlaHealth({ status: 'resolved', slaDueIso: '2026-12-27T12:00:00Z', resolvedAtIso: '2026-12-27T11:00:00Z' }, now).state,
    'met'
  );
});

test('computeAmcRenewalStatus flags expired, due_soon, active, and cancelled', () => {
  const today = '2026-12-27';
  assert.equal(
    computeAmcRenewalStatus({ endDate: '2026-12-20', status: 'active', visitsPerYear: 4, visitsCompleted: 3 }, today).computedStatus,
    'expired'
  );
  assert.equal(
    computeAmcRenewalStatus({ endDate: '2027-01-10', status: 'active', visitsPerYear: 4, visitsCompleted: 2 }, today).computedStatus,
    'due_soon'
  );
  const active = computeAmcRenewalStatus({ endDate: '2027-06-30', status: 'active', visitsPerYear: 4, visitsCompleted: 1 }, today);
  assert.equal(active.computedStatus, 'active');
  assert.equal(active.remainingVisits, 3);
  assert.equal(
    computeAmcRenewalStatus({ endDate: '2027-06-30', status: 'cancelled', visitsPerYear: 4, visitsCompleted: 1 }, today).computedStatus,
    'cancelled'
  );
});

test('computeInventoryStatus categorizes stock levels', () => {
  assert.equal(computeInventoryStatus({ stockQty: 0, reorderLevel: 5 }), 'out_of_stock');
  assert.equal(computeInventoryStatus({ stockQty: 5, reorderLevel: 5 }), 'low_stock');
  assert.equal(computeInventoryStatus({ stockQty: 18, reorderLevel: 5 }), 'in_stock');
});

test('computeCalibrationAlert detects upcoming 30-day windows', () => {
  const res = computeCalibrationAlert(
    { nextCalibrationDate: '2027-01-15', warrantyUntil: '2027-09-01' },
    '2026-12-27'
  );
  assert.equal(res.calibrationDueSoon, true);
  assert.equal(res.warrantyExpiringSoon, false);
});

test('formatGeoPoint formats valid coords and handles nulls', () => {
  assert.equal(formatGeoPoint(21.17024, 72.83106), '21.1702, 72.8311');
  assert.equal(formatGeoPoint(null, null), 'Not geo-tagged');
});

test('calculateEffezientBonusXp aggregates field visits, resolved tickets, and orders', () => {
  const xp = calculateEffezientBonusXp({
    visits: [{ outcome: 'order_taken', expenseClaimed: false }, { outcome: 'demo_done', expenseClaimed: true }],
    tickets: [{ status: 'resolved' }, { status: 'open' }],
    orders: [{ status: 'confirmed' }, { status: 'draft' }],
  });
  assert.equal(xp, 40 + 20 + 35 + 30);
});
