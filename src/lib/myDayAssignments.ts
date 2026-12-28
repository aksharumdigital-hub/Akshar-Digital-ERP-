import {
  getActivityElapsedSeconds,
  getLeadRecordType,
  getTaskElapsedSeconds,
  isActivityForMyDayUser,
  isTaskCheckedIn,
  isTaskForMyDayUser,
  STAGE_LABELS,
} from './domain.ts';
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

export type AssignmentKind =
  | 'task'
  | 'activity'
  | 'lead'
  | 'project'
  | 'ticket'
  | 'visit'
  | 'approval'
  | 'order';

export type AssignmentStatusBucket = 'pending' | 'in_progress' | 'completed';

export interface MyDayAssignmentItem {
  key: string;
  kind: AssignmentKind;
  id: string;
  title: string;
  subtitle: string;
  status: AssignmentStatusBucket;
  statusLabel: string;
  progressPercent: number;
  dueDate: string;
  isOverdue: boolean;
  isActive: boolean;
  priority?: 'low' | 'medium' | 'high' | 'critical';
  assigneeName: string;
  elapsedSeconds: number;
  synced?: boolean;
  leadId?: string;
  taskId?: string;
  activityId?: string;
  valueAmount?: number;
  valueCurrency?: string;
}

export interface AssignmentBucketCounts {
  total: number;
  pending: number;
  inProgress: number;
  completed: number;
  overdue: number;
  progressPercent: number;
}

export interface MyDayAssignmentsSummary {
  items: MyDayAssignmentItem[];
  counts: AssignmentBucketCounts;
  byKind: Record<AssignmentKind, AssignmentBucketCounts>;
}

const ALL_KINDS: AssignmentKind[] = [
  'task',
  'activity',
  'lead',
  'project',
  'ticket',
  'visit',
  'approval',
  'order',
];

function emptyBucket(): AssignmentBucketCounts {
  return { total: 0, pending: 0, inProgress: 0, completed: 0, overdue: 0, progressPercent: 0 };
}

function finalizeBucket(b: AssignmentBucketCounts): AssignmentBucketCounts {
  return {
    ...b,
    progressPercent: b.total > 0 ? Math.round((b.completed / b.total) * 100) : 0,
  };
}

function normalizeName(value: string | undefined): string {
  return (value || '').trim().toLowerCase();
}

function matchesUserOrName(params: {
  assignedUid?: string;
  assignedName?: string;
  ownerId?: string;
  targetUid: string;
  targetMemberId?: string | null;
  targetName?: string;
  isAllMode: boolean;
}): boolean {
  if (params.isAllMode) return true;
  const uid = (params.assignedUid || '').trim();
  const owner = (params.ownerId || '').trim();
  const target = params.targetUid.trim();
  const memberId = (params.targetMemberId || '').trim();
  const name = normalizeName(params.assignedName);
  const tName = normalizeName(params.targetName);

  if (uid && ((target && uid === target) || (memberId && uid === memberId))) return true;
  if (name && tName && name === tName) return true;
  // Fall back to creator/owner only when no explicit assignee is set
  if (!uid && !name && target && owner === target) return true;
  return false;
}

function calcProgress(status: AssignmentStatusBucket, explicit?: number): number {
  if (status === 'completed') return 100;
  if (typeof explicit === 'number' && Number.isFinite(explicit)) {
    return Math.max(0, Math.min(99, Math.round(explicit)));
  }
  return status === 'in_progress' ? 50 : 0;
}

export function buildMyDayAssignments(params: {
  tasks: AgencyTask[];
  activities: LeadActivityItem[];
  leads: Lead[];
  projects?: Project[];
  serviceTickets?: ServiceTicket[];
  fieldVisits?: FieldVisit[];
  approvals?: ApprovalItem[];
  salesOrders?: SalesOrder[];
  currentUserUid: string;
  linkedMemberId?: string | null;
  targetUserName?: string;
  scopeMode?: 'user' | 'all';
  todayIso: string;
  nowMs: number;
}): MyDayAssignmentsSummary {
  const {
    tasks,
    activities,
    leads,
    projects = [],
    serviceTickets = [],
    fieldVisits = [],
    approvals = [],
    salesOrders = [],
    currentUserUid,
    linkedMemberId,
    targetUserName = '',
    scopeMode = 'user',
    todayIso,
    nowMs,
  } = params;

  const isAllMode = scopeMode === 'all';
  const leadMap = new Map(leads.map((l) => [l.id, l]));
  const taskByActivityId = new Map<string, AgencyTask>();
  for (const t of tasks) {
    if (t.linkedActivityId) taskByActivityId.set(t.linkedActivityId, t);
  }

  const matchedTaskIds = new Set<string>();
  const items: MyDayAssignmentItem[] = [];

  // 1. CRM Activities (deduplicated with synced tasks)
  for (const a of activities) {
    if (a.status === 'cancelled') continue;
    const linkedTask = taskByActivityId.get(a.id);
    const isMine =
      isAllMode ||
      isActivityForMyDayUser(a, currentUserUid, linkedMemberId) ||
      Boolean(linkedTask && isTaskForMyDayUser(linkedTask, currentUserUid, linkedMemberId));
    if (!isMine) continue;

    if (linkedTask) matchedTaskIds.add(linkedTask.id);
    const isRunning = typeof a.timerStartedAtMs === 'number' && a.timerStartedAtMs > 0;
    const taskCheckedIn = linkedTask ? isTaskCheckedIn(linkedTask) : false;
    const status: AssignmentStatusBucket =
      a.status === 'done' || linkedTask?.status === 'done'
        ? 'completed'
        : a.status === 'in_progress' || linkedTask?.status === 'in_progress' || isRunning || taskCheckedIn
          ? 'in_progress'
          : 'pending';
    const dueDate = a.dueDate || linkedTask?.dueDate || '';
    const actElapsed = getActivityElapsedSeconds(a, nowMs);
    const taskElapsed = linkedTask ? getTaskElapsedSeconds(linkedTask, nowMs) : 0;

    items.push({
      key: `activity:${a.id}`,
      kind: 'activity',
      id: a.id,
      title: a.title,
      subtitle: `${a.company || leadMap.get(a.leadId)?.company || 'CRM'} · ${linkedTask ? 'Synced Task' : 'CRM Activity'}`,
      status,
      statusLabel:
        status === 'completed' ? 'Completed' : status === 'in_progress' ? 'In Progress' : 'Pending',
      progressPercent: calcProgress(status),
      dueDate,
      isOverdue: Boolean(dueDate && dueDate < todayIso && status !== 'completed'),
      isActive: isRunning || taskCheckedIn,
      priority: linkedTask?.priority,
      assigneeName: a.assignedToName || linkedTask?.assignedToName || 'Unassigned',
      elapsedSeconds: Math.max(actElapsed, taskElapsed),
      synced: Boolean(linkedTask),
      leadId: a.leadId,
      activityId: a.id,
      taskId: linkedTask?.id,
    });
  }

  // 2. Standalone Tasks (ALL assigned tasks — pending, in progress, completed, any due date)
  for (const t of tasks) {
    if (matchedTaskIds.has(t.id)) continue;
    const isMine = isAllMode || isTaskForMyDayUser(t, currentUserUid, linkedMemberId);
    if (!isMine) continue;

    const checkedIn = isTaskCheckedIn(t);
    const status: AssignmentStatusBucket =
      t.status === 'done'
        ? 'completed'
        : t.status === 'in_progress' || checkedIn
          ? 'in_progress'
          : 'pending';
    const leadCompany = t.linkedLeadId ? leadMap.get(t.linkedLeadId)?.company || '' : '';

    items.push({
      key: `task:${t.id}`,
      kind: 'task',
      id: t.id,
      title: t.title,
      subtitle: [leadCompany || t.category || 'Task', t.priority ? `${t.priority} priority` : '']
        .filter(Boolean)
        .join(' · '),
      status,
      statusLabel:
        status === 'completed' ? 'Completed' : status === 'in_progress' ? 'In Progress' : 'Pending',
      progressPercent: calcProgress(status),
      dueDate: t.dueDate || '',
      isOverdue: Boolean(t.dueDate && t.dueDate < todayIso && status !== 'completed'),
      isActive: checkedIn,
      priority: t.priority,
      assigneeName: t.assignedToName || 'Unassigned',
      elapsedSeconds: getTaskElapsedSeconds(t, nowMs),
      leadId: t.linkedLeadId || undefined,
      taskId: t.id,
    });
  }

  // 3. Assigned Leads & Opportunities
  for (const l of leads) {
    const isMine = matchesUserOrName({
      assignedUid: l.assignedToUid,
      assignedName: l.leadOwner,
      ownerId: l.ownerId,
      targetUid: currentUserUid,
      targetMemberId: linkedMemberId,
      targetName: targetUserName,
      isAllMode,
    });
    if (!isMine) continue;

    const isClosedWon = l.stage === 'won';
    const isClosedLost = l.stage === 'lost';
    const status: AssignmentStatusBucket =
      isClosedWon || isClosedLost
        ? 'completed'
        : l.stage === 'proposal' || l.stage === 'negotiation' || l.stage === 'qualified'
          ? 'in_progress'
          : 'pending';
    const recType = getLeadRecordType(l) === 'lead' ? 'Lead' : 'Opportunity';
    const dueDate = l.expectedCloseDate || '';

    items.push({
      key: `lead:${l.id}`,
      kind: 'lead',
      id: l.id,
      title: l.company || l.title || 'Untitled Lead',
      subtitle: `${recType} · ${l.contactName || l.source || 'Pipeline'}`,
      status,
      statusLabel: STAGE_LABELS[l.stage] || l.stage,
      progressPercent: isClosedWon ? 100 : isClosedLost ? 100 : calcProgress(status, l.probability),
      dueDate,
      isOverdue: Boolean(dueDate && dueDate < todayIso && status !== 'completed'),
      isActive: false,
      assigneeName: l.leadOwner || 'Unassigned',
      elapsedSeconds: 0,
      leadId: l.id,
      valueAmount: l.expectedRevenue,
      valueCurrency: 'INR',
    });
  }

  // 4. Assigned Projects
  for (const p of projects) {
    const isMine = matchesUserOrName({
      assignedUid: p.assignedToUid,
      assignedName: p.assigneeName,
      ownerId: p.ownerId,
      targetUid: currentUserUid,
      targetMemberId: linkedMemberId,
      targetName: targetUserName,
      isAllMode,
    });
    if (!isMine) continue;

    const status: AssignmentStatusBucket =
      p.status === 'completed'
        ? 'completed'
        : p.status === 'in_progress' || p.status === 'review'
          ? 'in_progress'
          : 'pending';
    const statusMap: Record<string, string> = {
      planning: 'Planning',
      in_progress: 'In Progress',
      review: 'In Review',
      on_hold: 'On Hold',
      completed: 'Completed',
    };

    items.push({
      key: `project:${p.id}`,
      kind: 'project',
      id: p.id,
      title: p.name,
      subtitle: [p.clientName || 'Internal', p.serviceType || 'Project'].filter(Boolean).join(' · '),
      status,
      statusLabel: statusMap[p.status] || p.status,
      progressPercent: calcProgress(status, p.progress),
      dueDate: p.dueDate || '',
      isOverdue: Boolean(p.dueDate && p.dueDate < todayIso && status !== 'completed'),
      isActive: false,
      assigneeName: p.assigneeName || 'Unassigned',
      elapsedSeconds: Math.max(0, Math.round((p.hoursLogged || 0) * 3600)),
      valueAmount: p.budget,
      valueCurrency: 'INR',
    });
  }

  // 5. Assigned Field Service Tickets
  for (const tk of serviceTickets) {
    const isMine = matchesUserOrName({
      assignedUid: tk.engineerUid,
      assignedName: tk.engineerName,
      ownerId: tk.ownerId,
      targetUid: currentUserUid,
      targetMemberId: linkedMemberId,
      targetName: targetUserName,
      isAllMode,
    });
    if (!isMine) continue;

    const status: AssignmentStatusBucket =
      tk.status === 'resolved' || tk.status === 'closed'
        ? 'completed'
        : tk.status === 'in_progress'
          ? 'in_progress'
          : 'pending';
    const dueDate = tk.slaDueIso ? tk.slaDueIso.slice(0, 10) : '';

    items.push({
      key: `ticket:${tk.id}`,
      kind: 'ticket',
      id: tk.id,
      title: `${tk.ticketNumber ? `${tk.ticketNumber} · ` : ''}${tk.title}`,
      subtitle: [tk.clientName, tk.equipmentName || 'Service Ticket'].filter(Boolean).join(' · '),
      status,
      statusLabel: tk.status.replace('_', ' '),
      progressPercent: calcProgress(status),
      dueDate,
      isOverdue: Boolean(dueDate && dueDate < todayIso && status !== 'completed'),
      isActive: false,
      priority: tk.priority,
      assigneeName: tk.engineerName || 'Unassigned',
      elapsedSeconds: 0,
    });
  }

  // 6. Field Visits
  for (const v of fieldVisits) {
    const isMine = matchesUserOrName({
      assignedUid: v.repUid,
      assignedName: v.repName,
      ownerId: v.ownerId,
      targetUid: currentUserUid,
      targetMemberId: linkedMemberId,
      targetName: targetUserName,
      isAllMode,
    });
    if (!isMine) continue;

    const isDone =
      Boolean(v.checkOutTime) ||
      v.outcome === 'service_completed' ||
      v.outcome === 'order_taken';
    const status: AssignmentStatusBucket = isDone
      ? 'completed'
      : v.checkInTime
        ? 'in_progress'
        : 'pending';

    items.push({
      key: `visit:${v.id}`,
      kind: 'visit',
      id: v.id,
      title: `Visit: ${v.clientName || v.locationLabel}`,
      subtitle: v.locationLabel || 'Field Sales Visit',
      status,
      statusLabel: isDone ? 'Completed' : v.checkInTime ? 'Checked In' : 'Scheduled',
      progressPercent: calcProgress(status),
      dueDate: v.visitDate || '',
      isOverdue: Boolean(v.visitDate && v.visitDate < todayIso && status !== 'completed'),
      isActive: Boolean(v.checkInTime && !v.checkOutTime),
      assigneeName: v.repName || 'Unassigned',
      elapsedSeconds: 0,
      leadId: v.leadId || undefined,
    });
  }

  // 7. Approvals (as approver or requester)
  for (const ap of approvals) {
    const isApprover =
      isAllMode ||
      (Boolean(targetUserName) && normalizeName(ap.approverName) === normalizeName(targetUserName));
    const isRequester =
      !isAllMode &&
      ((Boolean(targetUserName) && normalizeName(ap.requestedBy) === normalizeName(targetUserName)) ||
        (Boolean(currentUserUid) && ap.ownerId === currentUserUid));
    if (!isApprover && !isRequester) continue;

    const status: AssignmentStatusBucket =
      ap.status === 'approved' || ap.status === 'rejected'
        ? 'completed'
        : ap.status === 'revision_requested'
          ? 'in_progress'
          : 'pending';

    items.push({
      key: `approval:${ap.id}`,
      kind: 'approval',
      id: ap.id,
      title: ap.title,
      subtitle: `Approval · ${ap.category.replace('_', ' ')} (${ap.requestedBy || 'Team'})`,
      status,
      statusLabel:
        ap.status === 'revision_requested'
          ? 'Revision'
          : ap.status.charAt(0).toUpperCase() + ap.status.slice(1),
      progressPercent: calcProgress(status),
      dueDate: ap.dueDate || '',
      isOverdue: Boolean(ap.dueDate && ap.dueDate < todayIso && status !== 'completed'),
      isActive: false,
      assigneeName: ap.approverName || ap.requestedBy || 'Unassigned',
      elapsedSeconds: 0,
      valueAmount: ap.amount,
      valueCurrency: ap.currency,
    });
  }

  // 8. Sales Orders / Quotations
  for (const so of salesOrders) {
    if (so.status === 'cancelled') continue;
    const isMine = isAllMode || (Boolean(currentUserUid) && so.ownerId === currentUserUid);
    if (!isMine) continue;

    const status: AssignmentStatusBucket =
      so.status === 'confirmed' || so.status === 'invoiced'
        ? 'completed'
        : so.status === 'sent'
          ? 'in_progress'
          : 'pending';

    items.push({
      key: `order:${so.id}`,
      kind: 'order',
      id: so.id,
      title: `${so.orderNumber || 'Order'} · ${so.clientName}`,
      subtitle: 'Sales Quotation / Order',
      status,
      statusLabel: so.status.charAt(0).toUpperCase() + so.status.slice(1),
      progressPercent: calcProgress(status, so.status === 'sent' ? 60 : undefined),
      dueDate: so.validUntil || '',
      isOverdue: Boolean(so.validUntil && so.validUntil < todayIso && status !== 'completed'),
      isActive: false,
      assigneeName: 'Sales Owner',
      elapsedSeconds: 0,
      leadId: so.leadId || undefined,
      valueAmount: so.total,
      valueCurrency: so.currency,
    });
  }

  // Sort: live timers first -> overdue pending -> in_progress -> pending (by due date) -> completed
  const statusRank: Record<AssignmentStatusBucket, number> = {
    in_progress: 0,
    pending: 1,
    completed: 2,
  };
  items.sort((a, b) => {
    if (a.isActive !== b.isActive) return a.isActive ? -1 : 1;
    if (a.isOverdue !== b.isOverdue) return a.isOverdue ? -1 : 1;
    if (statusRank[a.status] !== statusRank[b.status]) return statusRank[a.status] - statusRank[b.status];
    if (a.dueDate && b.dueDate && a.dueDate !== b.dueDate) {
      return a.dueDate.localeCompare(b.dueDate);
    }
    if (a.dueDate && !b.dueDate) return -1;
    if (!a.dueDate && b.dueDate) return 1;
    return a.title.localeCompare(b.title);
  });

  const overall = emptyBucket();
  const byKind = ALL_KINDS.reduce((acc, k) => {
    acc[k] = emptyBucket();
    return acc;
  }, {} as Record<AssignmentKind, AssignmentBucketCounts>);

  for (const item of items) {
    overall.total += 1;
    byKind[item.kind].total += 1;
    if (item.status === 'pending') {
      overall.pending += 1;
      byKind[item.kind].pending += 1;
    } else if (item.status === 'in_progress') {
      overall.inProgress += 1;
      byKind[item.kind].inProgress += 1;
    } else {
      overall.completed += 1;
      byKind[item.kind].completed += 1;
    }
    if (item.isOverdue) {
      overall.overdue += 1;
      byKind[item.kind].overdue += 1;
    }
  }

  for (const k of ALL_KINDS) {
    byKind[k] = finalizeBucket(byKind[k]);
  }

  return {
    items,
    counts: finalizeBucket(overall),
    byKind,
  };
}

export function filterMyDayAssignments(
  items: MyDayAssignmentItem[],
  filters: {
    status?: 'all' | 'pending' | 'in_progress' | 'completed' | 'overdue';
    kind?: 'all' | AssignmentKind;
    search?: string;
  }
): MyDayAssignmentItem[] {
  const status = filters.status || 'all';
  const kind = filters.kind || 'all';
  const query = (filters.search || '').trim().toLowerCase();

  return items.filter((item) => {
    if (status === 'overdue') {
      if (!item.isOverdue) return false;
    } else if (status !== 'all' && item.status !== status) {
      return false;
    }
    if (kind !== 'all' && item.kind !== kind) return false;
    if (query) {
      const haystack = `${item.title} ${item.subtitle} ${item.assigneeName} ${item.statusLabel}`.toLowerCase();
      if (!haystack.includes(query)) return false;
    }
    return true;
  });
}
