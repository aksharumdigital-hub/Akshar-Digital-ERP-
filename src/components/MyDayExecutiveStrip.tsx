import { useMemo } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Briefcase,
  CheckCircle2,
  Clock,
  Flame,
  Gauge,
  IndianRupee,
  Megaphone,
  Plus,
  ShoppingCart,
  Target,
  UserPlus,
} from 'lucide-react';
import { formatCurrency } from '../lib/domain';
import { getIsoWeekDates } from '../lib/odooSuite';
import { buildMyDayAssignments, type MyDayAssignmentItem } from '../lib/myDayAssignments';
import {
  AGENCY_UTILIZATION_TARGET_PERCENT,
  computeAgencyExecutivePulse,
} from '../lib/agencyErpInsights';
import type {
  AgencyTask,
  ApprovalItem,
  FieldVisit,
  Invoice,
  Lead,
  LeadActivityItem,
  MyDayShortcutId,
  Project,
  SalesOrder,
  ServiceTicket,
  TimesheetEntry,
} from '../types/crm';

interface MyDayExecutiveStripProps {
  targetUserUid: string;
  targetMemberId?: string | null;
  targetUserName: string;
  isAllMode: boolean;
  weeklyCapacityHours: number;
  todayIso: string;
  nowMs: number;
  tasks: AgencyTask[];
  activities: LeadActivityItem[];
  leads: Lead[];
  projects: Project[];
  approvals: ApprovalItem[];
  invoices?: Invoice[];
  salesOrders: SalesOrder[];
  serviceTickets: ServiceTicket[];
  fieldVisits: FieldVisit[];
  timesheets: TimesheetEntry[];
  onQuickCreate: (type: 'lead' | 'opportunity') => void;
  onCreateTaskQuick?: () => void;
  onOpenLead: (leadId: string) => void;
  onOpenTask?: (taskId: string, mode: 'view' | 'edit') => void;
  onNavigate: (section: MyDayShortcutId) => void;
  onOpenOpsModule?: (section: 'field-sales' | 'field-service' | 'orders') => void;
  onOpenWorkspaceModule?: (section: 'timesheets' | 'socials') => void;
}

export function MyDayExecutiveStrip({
  targetUserUid,
  targetMemberId,
  targetUserName,
  isAllMode,
  weeklyCapacityHours,
  todayIso,
  nowMs,
  tasks,
  activities,
  leads,
  projects,
  approvals,
  invoices = [],
  salesOrders,
  serviceTickets,
  fieldVisits,
  timesheets,
  onQuickCreate,
  onCreateTaskQuick,
  onOpenLead,
  onOpenTask,
  onNavigate,
  onOpenOpsModule,
  onOpenWorkspaceModule,
}: MyDayExecutiveStripProps) {
  const weekDates = useMemo(() => getIsoWeekDates(todayIso), [todayIso]);

  const assignmentSummary = useMemo(
    () =>
      buildMyDayAssignments({
        tasks,
        activities,
        leads,
        projects,
        serviceTickets,
        fieldVisits,
        approvals,
        salesOrders,
        currentUserUid: isAllMode ? '' : targetUserUid,
        linkedMemberId: isAllMode ? null : targetMemberId,
        targetUserName: isAllMode ? '' : targetUserName,
        scopeMode: isAllMode ? 'all' : 'user',
        todayIso,
        nowMs,
      }),
    [
      tasks,
      activities,
      leads,
      projects,
      serviceTickets,
      fieldVisits,
      approvals,
      salesOrders,
      isAllMode,
      targetUserUid,
      targetMemberId,
      targetUserName,
      todayIso,
      nowMs,
    ]
  );

  const pulse = useMemo(
    () =>
      computeAgencyExecutivePulse({
        assignments: assignmentSummary.items,
        tasks,
        leads,
        projects,
        approvals,
        invoices,
        salesOrders,
        timesheets,
        weekDates,
        weeklyCapacityHours,
        targetUserUid,
        targetMemberId,
        isAllMode,
        todayIso,
      }),
    [
      assignmentSummary.items,
      tasks,
      leads,
      projects,
      approvals,
      invoices,
      salesOrders,
      timesheets,
      weekDates,
      weeklyCapacityHours,
      targetUserUid,
      targetMemberId,
      isAllMode,
      todayIso,
    ]
  );

  const openFocusItem = (item: MyDayAssignmentItem) => {
    if ((item.kind === 'lead' || item.kind === 'activity') && item.leadId) {
      onOpenLead(item.leadId);
      return;
    }
    if (item.kind === 'task' && item.taskId) {
      if (onOpenTask) onOpenTask(item.taskId, 'view');
      else onNavigate('tasks');
      return;
    }
    if (item.kind === 'project') {
      onNavigate('projects');
      return;
    }
    if (item.kind === 'approval') {
      onNavigate('approvals');
      return;
    }
    if (item.kind === 'ticket') {
      onOpenOpsModule?.('field-service');
      return;
    }
    if (item.kind === 'visit') {
      onOpenOpsModule?.('field-sales');
      return;
    }
    if (item.kind === 'order') {
      onOpenOpsModule?.('orders');
    }
  };

  const utilTone =
    pulse.utilizationStatus === 'optimal'
      ? 'text-[#15803D]'
      : pulse.utilizationStatus === 'overloaded'
        ? 'text-[#B91C1C]'
        : 'text-[#B45309]';
  const utilBar =
    pulse.utilizationStatus === 'optimal'
      ? 'bg-[#15803D]'
      : pulse.utilizationStatus === 'overloaded'
        ? 'bg-[#DC2626]'
        : 'bg-[#FECD04]';

  const capTone =
    pulse.capacityStatus === 'overloaded'
      ? 'text-[#B91C1C]'
      : pulse.capacityStatus === 'balanced'
        ? 'text-[#0369A1]'
        : 'text-[#15803D]';
  const capLabel =
    pulse.capacityStatus === 'overloaded'
      ? 'Overloaded'
      : pulse.capacityStatus === 'balanced'
        ? 'Balanced'
        : 'Bench Ready';

  return (
    <div className="space-y-4">
      {/* Quick Capture Agency Action Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 bg-white border border-[#E5E5E2] rounded-xl px-4 py-2.5">
        <span className="text-[11px] font-mono uppercase tracking-wider font-semibold text-[#687080]">
          Quick Actions
        </span>
        <div className="flex flex-wrap items-center gap-1.5">
          {onCreateTaskQuick && (
            <button
              type="button"
              onClick={onCreateTaskQuick}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-semibold bg-[#0A0A0A] text-[#FECD04] hover:bg-[#222222] rounded-md transition-colors"
            >
              <Plus className="w-3 h-3" />
              Task
            </button>
          )}
          <button
            type="button"
            onClick={() => onQuickCreate('lead')}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-semibold bg-[#FAF9F6] border border-[#D4D4CF] text-[#0A0A0A] hover:border-[#0A0A0A] rounded-md transition-colors"
          >
            <UserPlus className="w-3 h-3" />
            Lead
          </button>
          <button
            type="button"
            onClick={() => onQuickCreate('opportunity')}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-semibold bg-[#FFF8D6] border border-[#FECD04] text-[#0A0A0A] hover:bg-[#FECD04]/50 rounded-md transition-colors"
          >
            <Target className="w-3 h-3" />
            Deal
          </button>
          <button
            type="button"
            onClick={() => onNavigate('projects')}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-semibold bg-[#FAF9F6] border border-[#D4D4CF] text-[#0A0A0A] hover:border-[#0A0A0A] rounded-md transition-colors"
          >
            <Briefcase className="w-3 h-3" />
            Projects
          </button>
          <button
            type="button"
            onClick={() => onOpenOpsModule?.('orders')}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-semibold bg-[#FAF9F6] border border-[#D4D4CF] text-[#0A0A0A] hover:border-[#0A0A0A] rounded-md transition-colors"
          >
            <ShoppingCart className="w-3 h-3" />
            Sales Quote
          </button>
          {onOpenWorkspaceModule && (
            <>
              <button
                type="button"
                onClick={() => onOpenWorkspaceModule('timesheets')}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-semibold bg-[#FAF9F6] border border-[#D4D4CF] text-[#0A0A0A] hover:border-[#0A0A0A] rounded-md transition-colors"
              >
                <Clock className="w-3 h-3" />
                Timesheets
              </button>
              <button
                type="button"
                onClick={() => onOpenWorkspaceModule('socials')}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-semibold bg-[#FAF9F6] border border-[#D4D4CF] text-[#0A0A0A] hover:border-[#0A0A0A] rounded-md transition-colors"
              >
                <Megaphone className="w-3 h-3" />
                Socials
              </button>
            </>
          )}
        </div>
      </div>

      {/* 4 Creative Agency Executive Intelligence Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3.5">
        {/* Billable Utilization */}
        <div className="bg-white border border-[#E5E5E2] rounded-xl p-4 space-y-2.5">
          <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-[#687080]">
            <span>Weekly Utilization</span>
            <Gauge className="w-4 h-4 text-[#0A0A0A]" aria-hidden="true" />
          </div>
          <div className="flex items-baseline justify-between gap-2">
            <p className={`font-display text-2xl font-semibold tabular-nums ${utilTone}`}>
              {pulse.utilizationPercent}%
            </p>
            <span className="text-[11px] font-mono text-[#687080] tabular-nums">
              {pulse.billableHoursThisWeek}h / {pulse.weeklyCapacityHours}h
            </span>
          </div>
          <div className="relative h-2 bg-[#EFEFEB] rounded-full overflow-hidden">
            <div
              className={`h-full rounded-full transition-all duration-500 ${utilBar}`}
              style={{ width: `${Math.min(100, pulse.utilizationPercent)}%` }}
            />
            <span
              title={`${AGENCY_UTILIZATION_TARGET_PERCENT}% agency benchmark`}
              className="absolute top-0 bottom-0 w-0.5 bg-[#0A0A0A]"
              style={{ left: `${AGENCY_UTILIZATION_TARGET_PERCENT}%` }}
            />
          </div>
          <p className="text-[11px] text-[#687080]">
            Agency benchmark: <strong className="text-[#0A0A0A]">{AGENCY_UTILIZATION_TARGET_PERCENT}%</strong>
            {pulse.utilizationStatus === 'optimal'
              ? ' · On target'
              : pulse.utilizationStatus === 'overloaded'
                ? ' · Burnout risk'
                : ' · Capacity available'}
          </p>
        </div>

        {/* Workload Capacity */}
        <div className="bg-white border border-[#E5E5E2] rounded-xl p-4 space-y-2.5">
          <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-[#687080]">
            <span>Workload Load</span>
            <Flame className="w-4 h-4 text-[#B45309]" aria-hidden="true" />
          </div>
          <div className="flex items-baseline justify-between gap-2">
            <p className={`font-display text-2xl font-semibold tabular-nums ${capTone}`}>
              {pulse.capacityLoadPercent}%
            </p>
            <span className={`text-[11px] font-semibold ${capTone}`}>{capLabel}</span>
          </div>
          <div className="h-2 bg-[#EFEFEB] rounded-full overflow-hidden">
            <div
              className={`h-full rounded-full transition-all duration-500 ${
                pulse.capacityStatus === 'overloaded'
                  ? 'bg-[#DC2626]'
                  : pulse.capacityStatus === 'balanced'
                    ? 'bg-[#0284C7]'
                    : 'bg-[#15803D]'
              }`}
              style={{ width: `${Math.min(100, pulse.capacityLoadPercent)}%` }}
            />
          </div>
          <p className="text-[11px] text-[#687080] tabular-nums">
            {pulse.assignedEstimatedHours}h open task load vs {pulse.weeklyCapacityHours}h wk cap
          </p>
        </div>

        {/* Delivery & Approval Risk Radar */}
        <div className="bg-white border border-[#E5E5E2] rounded-xl p-4 space-y-2.5">
          <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-[#687080]">
            <span>Delivery Risk Radar</span>
            <AlertTriangle
              className={`w-4 h-4 ${
                pulse.atRiskProjects.length > 0 ? 'text-[#DC2626]' : 'text-[#15803D]'
              }`}
              aria-hidden="true"
            />
          </div>
          <div className="flex items-baseline justify-between gap-2">
            <p
              className={`font-display text-2xl font-semibold tabular-nums ${
                pulse.atRiskProjects.length > 0 ? 'text-[#B91C1C]' : 'text-[#15803D]'
              }`}
            >
              {pulse.atRiskProjects.length}
            </p>
            <span className="text-[11px] font-medium text-[#687080]">
              at-risk {pulse.atRiskProjects.length === 1 ? 'project' : 'projects'}
            </span>
          </div>
          <div className="flex items-center justify-between text-[11px] text-[#687080] pt-1 border-t border-[#F0F1F4]">
            <button
              type="button"
              onClick={() => onNavigate('approvals')}
              className="hover:text-[#0A0A0A] hover:underline font-medium"
            >
              {pulse.pendingApprovalsCount} pending {pulse.pendingApprovalsCount === 1 ? 'approval' : 'approvals'}
            </button>
            <button
              type="button"
              onClick={() => onNavigate('projects')}
              className="inline-flex items-center gap-0.5 font-semibold text-[#0A0A0A] hover:underline"
            >
              Review <ArrowRight className="w-3 h-3" />
            </button>
          </div>
        </div>

        {/* Revenue & Receivables Snapshot */}
        <div className="bg-white border border-[#E5E5E2] rounded-xl p-4 space-y-2.5">
          <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-[#687080]">
            <span>Weighted Pipeline</span>
            <IndianRupee className="w-4 h-4 text-[#15803D]" aria-hidden="true" />
          </div>
          <p className="font-display text-2xl font-semibold text-[#0A0A0A] tabular-nums">
            {formatCurrency(pulse.weightedPipelineValue, 'INR')}
          </p>
          <div className="flex flex-wrap items-center justify-between gap-1 text-[11px] text-[#687080] pt-1 border-t border-[#F0F1F4]">
            <span className="tabular-nums">
              {pulse.activePipelineCount} active {pulse.activePipelineCount === 1 ? 'deal' : 'deals'}
            </span>
            {pulse.overdueInvoicesCount > 0 ? (
              <span className="font-semibold text-[#B91C1C] tabular-nums">
                {formatCurrency(pulse.overdueInvoicesValue, 'INR')} overdue
              </span>
            ) : (
              <span className="tabular-nums">
                Quotes: {formatCurrency(pulse.openQuotesValue, 'INR')}
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Top 3 Must-Win Priorities + At-Risk Projects Radar */}
      <div
        className={`grid grid-cols-1 gap-4 ${
          pulse.atRiskProjects.length > 0 ? 'lg:grid-cols-2' : ''
        }`}
      >
        {/* Top 3 Must-Win Today */}
        <section className="bg-white border border-[#E5E5E2] rounded-xl p-4 sm:p-5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold text-[#0A0A0A] flex items-center gap-1.5">
                <Target className="w-4 h-4 text-[#B45309]" aria-hidden="true" />
                Top 3 Must-Win Priorities
              </h2>
              <p className="text-[11px] text-[#687080]">
                Auto-ranked by live timers, SLA urgency, approvals &amp; deal value
              </p>
            </div>
            <span className="font-mono text-[11px] font-semibold text-[#525866] tabular-nums">
              {assignmentSummary.counts.pending + assignmentSummary.counts.inProgress} open
            </span>
          </div>

          {pulse.topFocusPriorities.length === 0 ? (
            <div className="py-5 text-center rounded-lg bg-[#F0FDF4] border border-[#BBF7D0]">
              <CheckCircle2 className="w-6 h-6 text-[#15803D] mx-auto mb-1" />
              <p className="text-xs font-semibold text-[#15803D]">
                Inbox Zero — all assigned priorities are complete!
              </p>
            </div>
          ) : (
            <div className="space-y-2">
              {pulse.topFocusPriorities.map((entry, idx) => (
                <button
                  key={entry.item.key}
                  type="button"
                  onClick={() => openFocusItem(entry.item)}
                  className="w-full text-left flex items-center justify-between gap-3 p-3 rounded-lg bg-[#FAF9F6] border border-[#E5E5E2] hover:border-[#0A0A0A] hover:bg-white transition-all group"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="w-6 h-6 rounded-md bg-[#0A0A0A] text-[#FECD04] font-mono text-xs font-bold flex items-center justify-center shrink-0">
                      {idx + 1}
                    </span>
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-[#0A0A0A] truncate">
                        {entry.item.title}
                      </p>
                      <p className="text-[11px] text-[#687080] truncate">
                        <span
                          className={`font-semibold ${
                            entry.item.isOverdue
                              ? 'text-[#B91C1C]'
                              : entry.item.isActive
                                ? 'text-[#15803D]'
                                : 'text-[#B45309]'
                          }`}
                        >
                          {entry.reasonTag}
                        </span>
                        {' · '}
                        {entry.item.subtitle}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="font-mono text-[11px] font-semibold text-[#525866] tabular-nums">
                      {entry.item.progressPercent}%
                    </span>
                    <ArrowRight className="w-3.5 h-3.5 text-[#9CA3AF] group-hover:text-[#0A0A0A]" />
                  </div>
                </button>
              ))}
            </div>
          )}
        </section>

        {/* At-Risk Projects Radar */}
        {pulse.atRiskProjects.length > 0 && (
          <section className="bg-[#FFFBEB] border border-[#FCD34D] rounded-xl p-4 sm:p-5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-semibold text-[#78350F] flex items-center gap-1.5">
                  <AlertTriangle className="w-4 h-4 text-[#B45309]" aria-hidden="true" />
                  Projects Needing Attention ({pulse.atRiskProjects.length})
                </h2>
                <p className="text-[11px] text-[#92400E]">
                  Overdue milestones, budget hour burn, or low progress near deadline
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('projects')}
                className="text-[11px] font-semibold text-[#78350F] hover:underline whitespace-nowrap"
              >
                Open Projects →
              </button>
            </div>
            <div className="space-y-2">
              {pulse.atRiskProjects.slice(0, 3).map((risk) => (
                <div
                  key={risk.projectId}
                  className="bg-white border border-[#FDE68A] rounded-lg p-3 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <p className="text-xs font-semibold text-[#0A0A0A] truncate">
                        {risk.projectName}
                      </p>
                      <span
                        className={`px-1.5 py-0.5 rounded text-[10px] font-semibold ${
                          risk.status === 'overdue' || risk.status === 'over_budget'
                            ? 'bg-[#FEE2E2] text-[#B91C1C]'
                            : 'bg-[#FEF3C7] text-[#B45309]'
                        }`}
                      >
                        {risk.label}
                      </span>
                    </div>
                    <p className="text-[11px] text-[#687080] mt-0.5 truncate">
                      {risk.clientName} · {risk.reasons.join(' · ')}
                    </p>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="font-mono text-xs font-semibold text-[#0A0A0A] tabular-nums">
                      {risk.progressPercent}%
                    </p>
                    <p className="font-mono text-[10px] text-[#687080] tabular-nums">
                      {risk.hoursLogged}h/{risk.hoursBudgeted || '—'}h
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}
      </div>
    </div>
  );
}
