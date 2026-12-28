import assert from 'node:assert/strict';
import test from 'node:test';
import { buildMyDayAssignments, filterMyDayAssignments } from './myDayAssignments.ts';
import type {
  AgencyTask,
  ApprovalItem,
  FieldVisit,
  Lead,
  LeadActivityItem,
  Project,
  SalesOrder,
  ServiceTicket,
} from '../types/crm';

test('buildMyDayAssignments aggregates all assigned ERP modules, deduplicates synced tasks, and computes progress', () => {
  const todayIso = '2026-12-28';
  const nowMs = new Date('2026-12-28T10:00:00Z').getTime();

  const activities = [
    {
      id: 'act_1',
      leadId: 'lead_1',
      company: 'Acme Corp',
      title: 'Follow-up call',
      status: 'in_progress',
      assignedToUid: 'u1',
      assignedToName: 'Riya',
      ownerId: 'u1',
      dueDate: '2026-12-29',
      timerStartedAtMs: null,
      accumulatedSeconds: 120,
    },
    {
      id: 'act_other',
      leadId: 'lead_2',
      company: 'Beta',
      title: 'Someone else call',
      status: 'todo',
      assignedToUid: 'u2',
      assignedToName: 'Amit',
      ownerId: 'u2',
      dueDate: '2026-12-28',
      timerStartedAtMs: null,
      accumulatedSeconds: 0,
    },
  ] as unknown as LeadActivityItem[];

  const tasks = [
    {
      id: 'task_synced',
      title: 'Follow-up call',
      status: 'todo',
      priority: 'high',
      dueDate: '2026-12-29',
      linkedActivityId: 'act_1',
      assignedToUid: 'u1',
      assignedToName: 'Riya',
      ownerId: 'u1',
    },
    {
      id: 'task_overdue',
      title: 'Send final deck',
      status: 'todo',
      priority: 'high',
      dueDate: '2026-12-25',
      assignedToUid: 'u1',
      assignedToName: 'Riya',
      ownerId: 'u1',
    },
    {
      id: 'task_done',
      title: 'Setup folder',
      status: 'done',
      priority: 'low',
      dueDate: '',
      assignedToUid: 'u1',
      assignedToName: 'Riya',
      ownerId: 'u1',
    },
  ] as unknown as AgencyTask[];

  const leads = [
    {
      id: 'lead_1',
      company: 'Acme Corp',
      contactName: 'Raj',
      stage: 'proposal',
      probability: 70,
      expectedRevenue: 150000,
      expectedCloseDate: '2026-12-30',
      assignedToUid: 'u1',
      leadOwner: 'Riya',
      ownerId: 'u1',
    },
  ] as unknown as Lead[];

  const projects = [
    {
      id: 'proj_1',
      name: 'Brand Refresh',
      clientName: 'Acme Corp',
      serviceType: 'Design',
      status: 'in_progress',
      progress: 60,
      assigneeName: 'Riya',
      assignedToUid: 'u1',
      dueDate: '2027-01-10',
      budget: 200000,
      hoursLogged: 12,
      ownerId: 'admin',
    },
  ] as unknown as Project[];

  const serviceTickets = [
    {
      id: 'tk_1',
      ticketNumber: 'SRV-1',
      title: 'Printer repair',
      clientName: 'Nova',
      equipmentName: 'Laser X',
      priority: 'critical',
      status: 'resolved',
      engineerUid: 'u1',
      engineerName: 'Riya',
      slaDueIso: '2026-12-27T12:00:00Z',
      ownerId: 'admin',
    },
  ] as unknown as ServiceTicket[];

  const fieldVisits = [
    {
      id: 'fv_1',
      clientName: 'Surat Textiles',
      locationLabel: 'Ring Road',
      visitDate: '2026-12-28',
      checkInTime: '',
      checkOutTime: '',
      outcome: 'follow_up',
      repUid: 'u1',
      repName: 'Riya',
      ownerId: 'admin',
    },
  ] as unknown as FieldVisit[];

  const approvals = [
    {
      id: 'ap_1',
      title: 'Ad Budget Sign-off',
      category: 'budget',
      requestedBy: 'Amit',
      approverName: 'Riya',
      amount: 50000,
      currency: 'INR',
      dueDate: '2026-12-28',
      status: 'pending',
      ownerId: 'u2',
    },
  ] as unknown as ApprovalItem[];

  const salesOrders = [
    {
      id: 'so_1',
      orderNumber: 'SO-100',
      clientName: 'Acme Corp',
      status: 'confirmed',
      currency: 'INR',
      total: 120000,
      validUntil: '2026-12-31',
      ownerId: 'u1',
    },
  ] as unknown as SalesOrder[];

  const result = buildMyDayAssignments({
    tasks,
    activities,
    leads,
    projects,
    serviceTickets,
    fieldVisits,
    approvals,
    salesOrders,
    currentUserUid: 'u1',
    targetUserName: 'Riya',
    scopeMode: 'user',
    todayIso,
    nowMs,
  });

  // act_other excluded, task_synced deduped into act_1 -> 9 total items
  assert.equal(result.counts.total, 9);
  assert.equal(result.counts.pending, 3); // task_overdue, fv_1, ap_1
  assert.equal(result.counts.inProgress, 3); // act_1, lead_1, proj_1
  assert.equal(result.counts.completed, 3); // task_done, tk_1, so_1
  assert.equal(result.counts.overdue, 1); // task_overdue
  assert.equal(result.counts.progressPercent, 33);
  assert.equal(result.byKind.task.total, 2); // task_overdue + task_done
  assert.equal(result.byKind.activity.total, 1); // act_1 (synced)
  assert.equal(result.items[0].id, 'task_overdue'); // overdue appears near top

  // Filter helpers
  assert.equal(filterMyDayAssignments(result.items, { status: 'completed' }).length, 3);
  assert.equal(filterMyDayAssignments(result.items, { status: 'pending' }).length, 3);
  assert.equal(filterMyDayAssignments(result.items, { status: 'overdue' }).length, 1);
  assert.equal(filterMyDayAssignments(result.items, { kind: 'project' }).length, 1);
  assert.equal(filterMyDayAssignments(result.items, { search: 'budget' }).length, 1);

  // All-users scope includes act_other as well
  const allResult = buildMyDayAssignments({
    tasks,
    activities,
    leads,
    projects,
    serviceTickets,
    fieldVisits,
    approvals,
    salesOrders,
    currentUserUid: 'u1',
    scopeMode: 'all',
    todayIso,
    nowMs,
  });
  assert.equal(allResult.counts.total, 10);
});
