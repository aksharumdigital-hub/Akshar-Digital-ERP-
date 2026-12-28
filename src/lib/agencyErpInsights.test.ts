import assert from 'node:assert/strict';
import test from 'node:test';
import {
  computeAgencyExecutivePulse,
  computeProjectHealthBadge,
  getUtilizationBand,
  rankTopFocusPriorities,
} from './agencyErpInsights.ts';
import type { MyDayAssignmentItem } from './myDayAssignments.ts';
import type { AgencyTask, ApprovalItem, Invoice, Lead, Project, SalesOrder, TimesheetEntry } from '../types/crm';

test('computeProjectHealthBadge detects overdue, over_budget, at_risk, on_track, and completed', () => {
  const todayIso = '2026-12-28';

  const overdue = computeProjectHealthBadge(
    { id: 'p1', name: 'Launch Video', clientName: 'Acme', status: 'in_progress', dueDate: '2026-12-20', progress: 60, hoursBudgeted: 40, hoursLogged: 20 } as Project,
    [],
    todayIso
  );
  assert.equal(overdue.status, 'overdue');

  const overBudget = computeProjectHealthBadge(
    { id: 'p2', name: 'Brand Kit', clientName: 'Nova', status: 'in_progress', dueDate: '2027-01-20', progress: 70, hoursBudgeted: 20, hoursLogged: 26 } as Project,
    [],
    todayIso
  );
  assert.equal(overBudget.status, 'over_budget');

  const atRisk = computeProjectHealthBadge(
    { id: 'p3', name: 'Web Sprint', clientName: 'Zed', status: 'in_progress', dueDate: '2026-12-31', progress: 25, hoursBudgeted: 40, hoursLogged: 10 } as Project,
    [],
    todayIso
  );
  assert.equal(atRisk.status, 'at_risk');

  const onTrack = computeProjectHealthBadge(
    { id: 'p4', name: 'SEO Retainer', clientName: 'Sky', status: 'in_progress', dueDate: '2027-01-25', progress: 65, hoursBudgeted: 40, hoursLogged: 20 } as Project,
    [],
    todayIso
  );
  assert.equal(onTrack.status, 'on_track');

  const done = computeProjectHealthBadge(
    { id: 'p5', name: 'Old Site', clientName: 'Sky', status: 'completed', dueDate: '2026-12-01', progress: 100, hoursBudgeted: 40, hoursLogged: 38 } as Project,
    [],
    todayIso
  );
  assert.equal(done.status, 'completed');
});

test('rankTopFocusPriorities ranks live timers, overdue items, and approvals first', () => {
  const todayIso = '2026-12-28';
  const items: MyDayAssignmentItem[] = [
    { key: '1', kind: 'task', id: 't1', title: 'Low task', subtitle: '', status: 'pending', statusLabel: 'Pending', progressPercent: 0, dueDate: '2027-01-10', isOverdue: false, isActive: false, priority: 'low', assigneeName: 'A', elapsedSeconds: 0 },
    { key: '2', kind: 'task', id: 't2', title: 'Overdue deck', subtitle: '', status: 'pending', statusLabel: 'Pending', progressPercent: 0, dueDate: '2026-12-24', isOverdue: true, isActive: false, priority: 'high', assigneeName: 'A', elapsedSeconds: 0 },
    { key: '3', kind: 'activity', id: 'a1', title: 'Live call', subtitle: '', status: 'in_progress', statusLabel: 'In Progress', progressPercent: 50, dueDate: '2026-12-28', isOverdue: false, isActive: true, assigneeName: 'A', elapsedSeconds: 60 },
    { key: '4', kind: 'approval', id: 'ap1', title: 'Client signoff', subtitle: '', status: 'pending', statusLabel: 'Pending', progressPercent: 0, dueDate: '2026-12-28', isOverdue: false, isActive: false, assigneeName: 'A', elapsedSeconds: 0 },
    { key: '5', kind: 'task', id: 't5', title: 'Completed', subtitle: '', status: 'completed', statusLabel: 'Completed', progressPercent: 100, dueDate: '2026-12-20', isOverdue: false, isActive: false, assigneeName: 'A', elapsedSeconds: 0 },
  ];

  const top3 = rankTopFocusPriorities(items, todayIso, 3);
  assert.equal(top3.length, 3);
  assert.equal(top3[0].item.id, 'a1');
  assert.equal(top3[1].item.id, 't2');
  assert.equal(top3[2].item.id, 'ap1');
});

test('computeAgencyExecutivePulse calculates utilization, capacity, pipeline, invoices, and risk radar', () => {
  assert.equal(getUtilizationBand(60), 'under');
  assert.equal(getUtilizationBand(78), 'optimal');
  assert.equal(getUtilizationBand(95), 'overloaded');

  const pulse = computeAgencyExecutivePulse({
    assignments: [],
    tasks: [
      { id: 't1', status: 'todo', assignedToUid: 'u1', ownerId: 'u1', estimatedHours: 20, linkedProjectId: 'p1', accumulatedSeconds: 0 },
      { id: 't2', status: 'in_progress', assignedToUid: 'u1', ownerId: 'u1', estimatedHours: 12, linkedProjectId: '', accumulatedSeconds: 0 },
    ] as unknown as AgencyTask[],
    leads: [
      { id: 'l1', stage: 'proposal', expectedRevenue: 100000, probability: 50 },
      { id: 'l2', stage: 'won', expectedRevenue: 500000, probability: 100 },
    ] as unknown as Lead[],
    projects: [
      { id: 'p1', name: 'Film', clientName: 'Acme', status: 'in_progress', dueDate: '2026-12-22', progress: 30, hoursBudgeted: 20, hoursLogged: 10 },
    ] as unknown as Project[],
    approvals: [
      { id: 'ap1', status: 'pending', amount: 25000 },
    ] as unknown as ApprovalItem[],
    invoices: [
      { id: 'inv1', status: 'overdue', amount: 40000, amountPaid: 10000, dueDate: '2026-12-10' },
    ] as unknown as Invoice[],
    salesOrders: [
      { id: 'so1', status: 'sent', total: 80000 },
    ] as unknown as SalesOrder[],
    timesheets: [
      { id: 'ts1', userId: 'u1', date: '2026-12-28', hours: 16, source: 'shift' },
      { id: 'ts2', userId: 'u1', date: '2026-12-29', hours: 16, source: 'task_timer' },
    ] as unknown as TimesheetEntry[],
    weekDates: ['2026-12-28', '2026-12-29', '2026-12-30'],
    weeklyCapacityHours: 40,
    targetUserUid: 'u1',
    isAllMode: false,
    todayIso: '2026-12-28',
  });

  assert.equal(pulse.billableHoursThisWeek, 32);
  assert.equal(pulse.utilizationPercent, 80);
  assert.equal(pulse.utilizationStatus, 'optimal');
  assert.equal(pulse.assignedEstimatedHours, 32);
  assert.equal(pulse.capacityLoadPercent, 80);
  assert.equal(pulse.capacityStatus, 'balanced');
  assert.equal(pulse.weightedPipelineValue, 50000);
  assert.equal(pulse.pendingApprovalsCount, 1);
  assert.equal(pulse.overdueInvoicesCount, 1);
  assert.equal(pulse.overdueInvoicesValue, 30000);
  assert.equal(pulse.openQuotesValue, 80000);
  assert.equal(pulse.atRiskProjects.length, 1);
  assert.equal(pulse.atRiskProjects[0].status, 'overdue');
});
