import assert from 'node:assert/strict';
import test from 'node:test';
import {
  applyLostReasonToNotes,
  applyRecurringRevenueToNotes,
  buildOrgChartGroups,
  buildTaskTimesheetSummary,
  buildUtmUrl,
  buildWeeklyTimesheetMatrix,
  computeCrmForecast,
  computeLeadScore,
  computeProjectProfitability,
  computeSalesOrderSummary,
  computeSocialMetrics,
  createLostReason,
  deleteLostReason,
  detectDuplicateLeads,
  extractLostReason,
  extractRecurringRevenue,
  filterWeekTimesheetEntries,
  getIsoWeekDates,
  matchLeadAssignmentRule,
  sanitizeLostReasons,
  updateLostReason,
} from './odooSuite.ts';
import {
  DEFAULT_PROJECT_RATES,
  resolveProjectHourlyRate,
  sanitizeProjectRatesConfig,
  sanitizeQuotationTemplate,
  sanitizeSalesPdfTerms,
} from './workspaceSettingsPure.ts';
import type { AgencyTask, Lead, Project, SalesOrder, TeamMember, TimesheetEntry } from '../types/crm';

test('computeLeadScore grades won, lost, hot, and cold leads accurately', () => {
  const won = computeLeadScore({
    expectedRevenue: 100000,
    probability: 100,
    stage: 'won',
    contactEmail: 'a@b.com',
    contactPhone: '9876543210',
    company: 'Acme',
  });
  assert.equal(won.score, 100);
  assert.equal(won.grade, 'Hot');

  const lost = computeLeadScore({
    expectedRevenue: 100000,
    probability: 0,
    stage: 'lost',
    contactEmail: '',
    contactPhone: '',
    company: 'Acme',
  });
  assert.equal(lost.score, 0);
  assert.equal(lost.grade, 'Cold');

  const hot = computeLeadScore(
    {
      expectedRevenue: 600000,
      probability: 90,
      stage: 'negotiation',
      contactEmail: 'buyer@acme.in',
      contactPhone: '9876543210',
      company: 'Acme Industrial',
      website: 'https://acme.in',
      tags: [{ id: 't1', label: 'VIP', color: 'amber' }],
    },
    6
  );
  assert.ok(hot.score >= 75);
  assert.equal(hot.grade, 'Hot');
});

test('lost reason and recurring revenue note markers round-trip cleanly', () => {
  const withReason = applyLostReasonToNotes('Initial call notes', 'Price too high');
  assert.equal(extractLostReason(withReason), 'Price too high');
  assert.equal(extractLostReason(applyLostReasonToNotes(withReason, '')), null);

  const withMrr = applyRecurringRevenueToNotes(withReason, 25000);
  assert.equal(extractRecurringRevenue(withMrr), 25000);
  assert.equal(extractLostReason(withMrr), 'Price too high');
  assert.equal(extractRecurringRevenue(applyRecurringRevenueToNotes(withMrr, 0)), 0);
});

test('detectDuplicateLeads flags matching email and phone numbers', () => {
  const leads = [
    { id: 'l1', contactEmail: 'raj@acme.com', contactPhone: '+91 98765-43210' },
    { id: 'l2', contactEmail: 'RAJ@acme.com', contactPhone: '12345' },
    { id: 'l3', contactEmail: 'other@acme.com', contactPhone: '9876543210' },
    { id: 'l4', contactEmail: 'unique@beta.com', contactPhone: '9999900000' },
  ] as Lead[];

  const dups = detectDuplicateLeads(leads);
  assert.ok(dups.has('l1'));
  assert.deepEqual(dups.get('l1')?.matchedLeadIds.sort(), ['l2', 'l3']);
  assert.equal(dups.has('l4'), false);
});

test('matchLeadAssignmentRule matches unit, source, and minimum revenue', () => {
  const rule = matchLeadAssignmentRule(
    { source: 'Instagram Ads', businessUnit: 'ADCA', expectedRevenue: 150000 },
    [
      {
        id: 'r1',
        name: 'Enterprise ADCA',
        sourceMatch: 'instagram',
        unitMatch: 'ADCA',
        minRevenue: 100000,
        assignToUid: 'u1',
        assignToName: 'Neha',
        active: true,
      },
    ]
  );
  assert.equal(rule?.assignToUid, 'u1');
});

test('computeCrmForecast aggregates weighted pipeline, MRR, win rate, and lost reasons', () => {
  const leads = [
    {
      id: '1',
      stage: 'proposal',
      expectedRevenue: 100000,
      probability: 50,
      expectedCloseDate: '2026-12-28',
      source: 'Website',
      notes: '[MRR: 10000]',
    },
    {
      id: '2',
      stage: 'won',
      expectedRevenue: 200000,
      probability: 100,
      source: 'Website',
      notes: '[MRR: 15000]',
    },
    {
      id: '3',
      stage: 'lost',
      expectedRevenue: 50000,
      probability: 0,
      source: 'Cold Call',
      notes: '[LOST_REASON: Chose competitor]',
    },
  ] as Lead[];

  const forecast = computeCrmForecast(leads);
  assert.equal(forecast.totalExpected, 100000);
  assert.equal(forecast.totalWeighted, 50000);
  assert.equal(forecast.totalMrr, 25000);
  assert.equal(forecast.winRatePercent, 50);
  assert.equal(forecast.lostReasonCounts[0].reason, 'Chose competitor');
});

test('configurable lost reasons sanitize, deduplicate, and enforce CRUD guards', () => {
  const sanitized = sanitizeLostReasons([
    '  Price [too] high  ',
    'price too high',
    '   ',
    123,
    'Budget freeze',
  ]);
  assert.deepEqual(sanitized, ['Price too high', 'Budget freeze']);

  const added = createLostReason(sanitized, '  Delayed launch ');
  assert.equal(added.ok, true);
  if (added.ok) {
    assert.deepEqual(added.reasons, ['Price too high', 'Budget freeze', 'Delayed launch']);
  }

  const dup = createLostReason(sanitized, 'BUDGET FREEZE');
  assert.equal(dup.ok, false);

  const updated = updateLostReason(sanitized, 1, 'No budget this quarter');
  assert.equal(updated.ok, true);
  if (updated.ok) {
    assert.deepEqual(updated.reasons, ['Price too high', 'No budget this quarter']);
  }

  const removed = deleteLostReason(sanitized, 0);
  assert.equal(removed.ok, true);
  if (removed.ok) {
    assert.deepEqual(removed.reasons, ['Budget freeze']);
    const blocked = deleteLostReason(removed.reasons, 0);
    assert.equal(blocked.ok, false);
  }
});

test('buildWeeklyTimesheetMatrix and task summary compute accurate weekly hours and utilization', () => {
  const week = getIsoWeekDates('2026-12-23'); // Wednesday
  assert.equal(week[0], '2026-12-21'); // Monday
  assert.equal(week[6], '2026-12-27'); // Sunday

  const entries = [
    { id: 't1', userId: 'u1', memberName: 'Asha', date: '2026-12-21', hours: 8, workMode: 'office' },
    { id: 't2', userId: 'u1', memberName: 'Asha', date: '2026-12-22', hours: 6.5, workMode: 'office' },
  ] as unknown as TimesheetEntry[];

  const matrix = buildWeeklyTimesheetMatrix(entries, week);
  assert.equal(matrix.grandTotal, 14.5);
  assert.equal(matrix.dayTotals[0], 8);
  assert.equal(matrix.dayTotals[1], 6.5);

  const summary = buildTaskTimesheetSummary([
    { id: 'k1', linkedProjectId: 'p1', accumulatedSeconds: 7200 },
    { id: 'k2', linkedProjectId: '', linkedLeadId: '', linkedOrderId: '', accumulatedSeconds: 3600 },
  ] as unknown as AgencyTask[]);
  assert.equal(summary.billableHours, 2);
  assert.equal(summary.nonBillableHours, 1);
  assert.equal(summary.utilizationPercent, 67);
});

test('computeProjectProfitability, sales summary, social UTM/metrics, and org chart work', () => {
  const prof = computeProjectProfitability(
    { id: 'p1', name: 'Website Redesign', budget: 100000, progress: 50 } as unknown as Project,
    [
      { id: 'k1', linkedProjectId: 'p1', status: 'done', accumulatedSeconds: 36000 },
      { id: 'k2', linkedProjectId: 'p1', status: 'todo', accumulatedSeconds: 0 },
    ] as unknown as AgencyTask[],
    1000
  );
  assert.equal(prof.progressPercent, 50);
  assert.equal(prof.loggedHours, 10);
  assert.equal(prof.margin, 90000);

  const sales = computeSalesOrderSummary([
    { id: 'o1', status: 'draft', total: 50000 },
    { id: 'o2', status: 'confirmed', total: 150000 },
  ] as unknown as SalesOrder[]);
  assert.equal(sales.conversionRatePercent, 50);

  const utm = buildUtmUrl({
    baseUrl: 'akshargroup.in/demo',
    source: 'LinkedIn',
    medium: 'Social',
    campaign: 'Q1 Launch',
  });
  assert.ok(utm.includes('utm_source=linkedin'));
  assert.ok(utm.includes('utm_campaign=q1_launch'));

  const social = computeSocialMetrics([
    {
      id: 's1',
      campaign: 'Q1',
      title: 'Post',
      content: 'Hi',
      platforms: ['linkedin'],
      status: 'published',
      scheduledDate: '2026-12-27',
      scheduledTime: '10:00',
      ctaUrl: utm,
      utmSource: 'linkedin',
      utmMedium: 'social',
      utmCampaign: 'q1',
      likes: 20,
      comments: 5,
      shares: 5,
      clicks: 40,
      leadsGenerated: 3,
      authorName: 'Team',
      createdAt: Date.now(),
    },
  ]);
  assert.equal(social.totalEngagements, 30);
  assert.equal(social.totalLeads, 3);

  const org = buildOrgChartGroups([
    { id: 'm1', name: 'Riya', department: 'Design', role: 'Design Lead', active: true },
    { id: 'm2', name: 'Amit', department: 'Design', role: 'Designer', active: true },
  ] as unknown as TeamMember[]);
  assert.equal(org.length, 1);
  assert.equal(org[0].head?.name, 'Riya');
});

test('filterWeekTimesheetEntries filters by ISO week and userId sorted newest first', () => {
  const week = getIsoWeekDates('2026-12-23');
  const entries = [
    { id: 'e1', userId: 'u1', date: '2026-12-21', hours: 8, status: 'submitted' },
    { id: 'e2', userId: 'u2', date: '2026-12-24', hours: 6, status: 'approved' },
    { id: 'e3', userId: 'u1', date: '2026-12-25', hours: 4, status: 'submitted' },
    { id: 'e4', userId: 'u1', date: '2026-12-01', hours: 8, status: 'approved' },
  ] as unknown as TimesheetEntry[];

  const allInWeek = filterWeekTimesheetEntries(entries, week);
  assert.deepEqual(
    allInWeek.map((e) => e.id),
    ['e3', 'e2', 'e1']
  );

  const userOneInWeek = filterWeekTimesheetEntries(entries, week, 'u1');
  assert.deepEqual(
    userOneInWeek.map((e) => e.id),
    ['e3', 'e1']
  );
});

test('workspaceSettingsPure resolves project rates and sanitizes templates and PDF terms', () => {
  const rates = sanitizeProjectRatesConfig({
    defaultRate: 1500.4,
    byProject: { p1: 2200, p2: -50 },
    byRole: { designer: 1400 },
  });
  assert.equal(rates.defaultRate, 1500);
  assert.equal(resolveProjectHourlyRate('p1', rates), 2200);
  assert.equal(resolveProjectHourlyRate('p3', rates), 1500);
  assert.equal(resolveProjectHourlyRate('p3', null), DEFAULT_PROJECT_RATES.defaultRate);

  assert.equal(sanitizeQuotationTemplate({ name: '   ', lineItems: [] }), null);
  const tpl = sanitizeQuotationTemplate({
    name: '  AMC Starter ',
    currency: 'INR',
    discountPercent: 150,
    taxPercent: 18,
    lineItems: [{ id: 'l1', description: 'Annual Maintenance', quantity: 2, unitPrice: 12000 }],
    notes: 'Includes 4 visits',
  });
  assert.ok(tpl);
  assert.equal(tpl.name, 'AMC Starter');
  assert.equal(tpl.discountPercent, 100);
  assert.equal(tpl.lineItems[0].unitPrice, 12000);

  const terms = sanitizeSalesPdfTerms({
    gstin: '24abcde1234f1z5',
    paymentDays: 999,
    bankDetails: 'HDFC A/C 1234',
    footerNote: 'Thank you!',
  });
  assert.equal(terms.gstin, '24ABCDE1234F1Z5');
  assert.equal(terms.paymentDays, 365);
  assert.equal(terms.bankDetails, 'HDFC A/C 1234');
});
