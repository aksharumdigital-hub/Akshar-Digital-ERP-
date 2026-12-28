import type { MyDayAssignmentItem } from './myDayAssignments.ts';
import type {
  AgencyTask,
  ApprovalItem,
  Invoice,
  Lead,
  Project,
  SalesOrder,
  TimesheetEntry,
} from '../types/crm';

export type ProjectHealthStatus =
  | 'completed'
  | 'on_track'
  | 'at_risk'
  | 'overdue'
  | 'over_budget';

export interface ProjectHealthAssessment {
  projectId: string;
  projectName: string;
  clientName: string;
  status: ProjectHealthStatus;
  label: string;
  reasons: string[];
  progressPercent: number;
  hoursLogged: number;
  hoursBudgeted: number;
  hoursBurnPercent: number;
  dueDate: string;
  daysToDue: number | null;
  openTasksCount: number;
}

export interface FocusPriorityItem {
  item: MyDayAssignmentItem;
  score: number;
  reasonTag: string;
}

export interface AgencyExecutivePulse {
  utilizationPercent: number;
  utilizationStatus: 'under' | 'optimal' | 'overloaded';
  billableHoursThisWeek: number;
  weeklyCapacityHours: number;
  capacityLoadPercent: number;
  capacityStatus: 'available' | 'balanced' | 'overloaded';
  assignedEstimatedHours: number;
  weightedPipelineValue: number;
  activePipelineCount: number;
  pendingApprovalsCount: number;
  pendingApprovalsValue: number;
  overdueInvoicesCount: number;
  overdueInvoicesValue: number;
  openQuotesValue: number;
  atRiskProjects: ProjectHealthAssessment[];
  topFocusPriorities: FocusPriorityItem[];
}

export const AGENCY_UTILIZATION_TARGET_PERCENT = 75;

function daysBetweenIso(fromIso: string, toIso: string): number | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(fromIso) || !/^\d{4}-\d{2}-\d{2}$/.test(toIso)) {
    return null;
  }
  const from = new Date(`${fromIso}T00:00:00Z`).getTime();
  const to = new Date(`${toIso}T00:00:00Z`).getTime();
  if (!Number.isFinite(from) || !Number.isFinite(to)) return null;
  return Math.round((to - from) / (24 * 60 * 60 * 1000));
}

export function computeProjectHealthBadge(
  project: Project,
  tasks: AgencyTask[],
  todayIso: string
): ProjectHealthAssessment {
  const linkedTasks = tasks.filter((t) => t.linkedProjectId === project.id);
  const openTasksCount = linkedTasks.filter((t) => t.status !== 'done').length;
  const taskLoggedHours =
    linkedTasks.reduce((sum, t) => sum + Math.max(0, t.accumulatedSeconds || 0), 0) / 3600;
  const hoursLogged = Math.round(Math.max(project.hoursLogged || 0, taskLoggedHours) * 10) / 10;
  const hoursBudgeted = Math.max(0, project.hoursBudgeted || 0);
  const hoursBurnPercent =
    hoursBudgeted > 0 ? Math.round((hoursLogged / hoursBudgeted) * 100) : 0;
  const progressPercent = Math.max(0, Math.min(100, Math.round(project.progress || 0)));
  const daysToDue = project.dueDate ? daysBetweenIso(todayIso, project.dueDate) : null;

  if (project.status === 'completed') {
    return {
      projectId: project.id,
      projectName: project.name,
      clientName: project.clientName || 'Internal',
      status: 'completed',
      label: 'Completed',
      reasons: [],
      progressPercent: 100,
      hoursLogged,
      hoursBudgeted,
      hoursBurnPercent,
      dueDate: project.dueDate || '',
      daysToDue,
      openTasksCount,
    };
  }

  const reasons: string[] = [];
  let status: ProjectHealthStatus = 'on_track';
  let label = 'On Track';

  const isOverdue = daysToDue !== null && daysToDue < 0;
  const isOverBudget = hoursBudgeted > 0 && hoursLogged > hoursBudgeted;
  const isNearDeadlineLowProgress =
    daysToDue !== null && daysToDue >= 0 && daysToDue <= 7 && progressPercent < 50;
  const isBurnExceedingProgress =
    hoursBudgeted > 0 && hoursBurnPercent >= 80 && progressPercent + 20 < hoursBurnPercent;

  if (isOverdue) {
    reasons.push(`Overdue by ${Math.abs(daysToDue!)}d`);
  }
  if (isOverBudget) {
    reasons.push(`Over budget (+${Math.round((hoursLogged - hoursBudgeted) * 10) / 10}h)`);
  }
  if (isNearDeadlineLowProgress) {
    reasons.push(`Due in ${daysToDue === 0 ? 'today' : `${daysToDue}d`} · ${progressPercent}% done`);
  }
  if (isBurnExceedingProgress && !isOverBudget) {
    reasons.push(`${hoursBurnPercent}% hrs burned vs ${progressPercent}% done`);
  }

  if (isOverdue) {
    status = 'overdue';
    label = 'Overdue';
  } else if (isOverBudget) {
    status = 'over_budget';
    label = 'Over Budget';
  } else if (isNearDeadlineLowProgress || isBurnExceedingProgress) {
    status = 'at_risk';
    label = 'At Risk';
  }

  return {
    projectId: project.id,
    projectName: project.name,
    clientName: project.clientName || 'Internal',
    status,
    label,
    reasons,
    progressPercent,
    hoursLogged,
    hoursBudgeted,
    hoursBurnPercent,
    dueDate: project.dueDate || '',
    daysToDue,
    openTasksCount,
  };
}

export function rankTopFocusPriorities(
  items: MyDayAssignmentItem[],
  todayIso: string,
  limit = 3
): FocusPriorityItem[] {
  const open = items.filter((item) => item.status !== 'completed');
  const scored: FocusPriorityItem[] = open.map((item) => {
    let score = 0;
    let reasonTag = 'Queued';

    if (item.isActive) {
      score += 120;
      reasonTag = 'Timer Live';
    }
    if (item.isOverdue) {
      const overdueDays = item.dueDate ? Math.max(1, Math.abs(daysBetweenIso(todayIso, item.dueDate) || 1)) : 1;
      score += 90 + Math.min(30, overdueDays * 3);
      if (!item.isActive) reasonTag = `Overdue ${overdueDays}d`;
    } else if (item.dueDate === todayIso) {
      score += 65;
      if (!item.isActive) reasonTag = 'Due Today';
    } else if (item.dueDate) {
      const delta = daysBetweenIso(todayIso, item.dueDate);
      if (delta !== null && delta > 0 && delta <= 3) {
        score += 35;
        if (!item.isActive) reasonTag = `Due in ${delta}d`;
      }
    }

    if (item.priority === 'critical') {
      score += 45;
      if (reasonTag === 'Queued') reasonTag = 'Critical';
    } else if (item.priority === 'high') {
      score += 28;
      if (reasonTag === 'Queued') reasonTag = 'High Priority';
    }

    if (item.kind === 'approval' && item.status === 'pending') {
      score += 30;
      if (reasonTag === 'Queued') reasonTag = 'Needs Sign-off';
    }
    if (item.kind === 'lead' && typeof item.valueAmount === 'number' && item.valueAmount >= 50000) {
      score += 20;
      if (reasonTag === 'Queued') reasonTag = 'High-Value Deal';
    }
    if (item.status === 'in_progress') {
      score += 15;
      if (reasonTag === 'Queued') reasonTag = 'In Progress';
    }

    return { item, score, reasonTag };
  });

  scored.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    return (b.item.valueAmount || 0) - (a.item.valueAmount || 0);
  });

  return scored.slice(0, Math.max(1, limit));
}

export function getUtilizationBand(
  percent: number
): 'under' | 'optimal' | 'overloaded' {
  if (percent > 90) return 'overloaded';
  if (percent >= AGENCY_UTILIZATION_TARGET_PERCENT) return 'optimal';
  return 'under';
}

export function computeAgencyExecutivePulse(params: {
  assignments: MyDayAssignmentItem[];
  tasks: AgencyTask[];
  leads: Lead[];
  projects: Project[];
  approvals: ApprovalItem[];
  invoices?: Invoice[];
  salesOrders?: SalesOrder[];
  timesheets: TimesheetEntry[];
  weekDates: string[];
  weeklyCapacityHours: number;
  targetUserUid: string;
  targetMemberId?: string | null;
  isAllMode: boolean;
  todayIso: string;
}): AgencyExecutivePulse {
  const {
    assignments,
    tasks,
    leads,
    projects,
    approvals,
    invoices = [],
    salesOrders = [],
    timesheets,
    weekDates,
    weeklyCapacityHours,
    targetUserUid,
    targetMemberId,
    isAllMode,
    todayIso,
  } = params;

  const weekSet = new Set(weekDates);
  const safeCapacity = Math.max(1, weeklyCapacityHours || 40);

  // Logged hours this week for target scope (task + activity + shift/manual billable estimate)
  let billableHoursThisWeek = 0;
  for (const ts of timesheets) {
    if (!weekSet.has(ts.date)) continue;
    const matches =
      isAllMode ||
      ts.userId === targetUserUid ||
      (Boolean(targetMemberId) && (ts.memberId === targetMemberId || ts.userId === targetMemberId));
    if (!matches) continue;
    const isBillable =
      ts.source === 'task_timer' ||
      ts.source === 'activity_timer' ||
      ts.source === 'shift' ||
      ts.source === 'manual';
    if (isBillable) {
      billableHoursThisWeek += Math.max(0, ts.hours || 0);
    }
  }
  billableHoursThisWeek = Math.round(billableHoursThisWeek * 10) / 10;

  const utilizationPercent = Math.round((billableHoursThisWeek / safeCapacity) * 100);
  const utilizationStatus = getUtilizationBand(utilizationPercent);

  // Open assigned task estimated hours vs weekly capacity (burnout radar)
  let assignedEstimatedHours = 0;
  for (const tk of tasks) {
    if (tk.status === 'done') continue;
    const matches =
      isAllMode ||
      tk.assignedToUid === targetUserUid ||
      (Boolean(targetMemberId) && tk.assignedToUid === targetMemberId) ||
      (!tk.assignedToUid && tk.ownerId === targetUserUid);
    if (!matches) continue;
    assignedEstimatedHours += Math.max(0, tk.estimatedHours || 2);
  }
  assignedEstimatedHours = Math.round(assignedEstimatedHours * 10) / 10;
  const capacityLoadPercent = Math.round((assignedEstimatedHours / safeCapacity) * 100);
  const capacityStatus: 'available' | 'balanced' | 'overloaded' =
    capacityLoadPercent > 90 ? 'overloaded' : capacityLoadPercent >= 60 ? 'balanced' : 'available';

  // Weighted active CRM pipeline
  let weightedPipelineValue = 0;
  let activePipelineCount = 0;
  for (const lead of leads) {
    if (lead.stage === 'won' || lead.stage === 'lost') continue;
    activePipelineCount += 1;
    const rev = Math.max(0, lead.expectedRevenue || 0);
    const prob = Math.max(0, Math.min(100, lead.probability || 0)) / 100;
    weightedPipelineValue += rev * prob;
  }
  weightedPipelineValue = Math.round(weightedPipelineValue);

  // Approvals blocking creative delivery
  const pendingApprovals = approvals.filter(
    (a) => a.status === 'pending' || a.status === 'revision_requested'
  );
  const pendingApprovalsCount = pendingApprovals.length;
  const pendingApprovalsValue = pendingApprovals.reduce(
    (sum, a) => sum + Math.max(0, a.amount || 0),
    0
  );

  // Overdue invoices
  const overdueInvoices = invoices.filter(
    (inv) =>
      inv.status === 'overdue' ||
      ((inv.status === 'sent' || inv.status === 'partial') &&
        Boolean(inv.dueDate && inv.dueDate < todayIso))
  );
  const overdueInvoicesCount = overdueInvoices.length;
  const overdueInvoicesValue = overdueInvoices.reduce(
    (sum, inv) => sum + Math.max(0, (inv.amount || 0) - (inv.amountPaid || 0)),
    0
  );

  // Open quotations value
  const openQuotesValue = salesOrders
    .filter((so) => so.status === 'draft' || so.status === 'sent')
    .reduce((sum, so) => sum + Math.max(0, so.total || 0), 0);

  // Project delivery risks
  const atRiskProjects = projects
    .map((p) => computeProjectHealthBadge(p, tasks, todayIso))
    .filter((h) => h.status !== 'completed' && h.status !== 'on_track')
    .sort((a, b) => {
      const rank: Record<ProjectHealthStatus, number> = {
        overdue: 0,
        over_budget: 1,
        at_risk: 2,
        on_track: 3,
        completed: 4,
      };
      return rank[a.status] - rank[b.status];
    });

  const topFocusPriorities = rankTopFocusPriorities(assignments, todayIso, 3);

  return {
    utilizationPercent,
    utilizationStatus,
    billableHoursThisWeek,
    weeklyCapacityHours: safeCapacity,
    capacityLoadPercent,
    capacityStatus,
    assignedEstimatedHours,
    weightedPipelineValue,
    activePipelineCount,
    pendingApprovalsCount,
    pendingApprovalsValue,
    overdueInvoicesCount,
    overdueInvoicesValue,
    openQuotesValue,
    atRiskProjects,
    topFocusPriorities,
  };
}
