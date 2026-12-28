import { useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  Briefcase,
  Check,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Eye,
  ListChecks,
  LogIn,
  LogOut,
  MapPin,
  Pause,
  Pencil,
  Play,
  Plus,
  RefreshCw,
  Search,
  ShoppingCart,
  Trash2,
  Users,
  Wrench,
  Zap,
} from 'lucide-react';
import {
  formatCurrency,
  formatDurationSeconds,
  getTaskPermissionsForCaller,
  isTaskCheckedIn,
} from '../lib/domain';
import {
  buildMyDayAssignments,
  filterMyDayAssignments,
  type AssignmentKind,
  type MyDayAssignmentItem,
} from '../lib/myDayAssignments';
import type {
  AgencyTask,
  ApprovalItem,
  CurrencyCode,
  CustomActivityStatus,
  FieldVisit,
  Lead,
  LeadActivityItem,
  MyDayShortcutId,
  PermissionLevel,
  Project,
  SalesOrder,
  ServiceTicket,
  TaskStatus,
} from '../types/crm';

type StatusFilter = 'all' | 'pending' | 'in_progress' | 'completed' | 'overdue';

const KIND_META: Record<
  AssignmentKind,
  { label: string; shortLabel: string; bg: string; color: string; icon: typeof ListChecks }
> = {
  task: {
    label: 'Tasks',
    shortLabel: 'Task',
    bg: 'bg-[#E0E7FF]',
    color: 'text-[#312E81]',
    icon: ListChecks,
  },
  activity: {
    label: 'Activities',
    shortLabel: 'Activity',
    bg: 'bg-[#DCFCE7]',
    color: 'text-[#166534]',
    icon: Zap,
  },
  lead: {
    label: 'CRM Leads',
    shortLabel: 'CRM',
    bg: 'bg-[#DBEAFE]',
    color: 'text-[#1E40AF]',
    icon: Users,
  },
  project: {
    label: 'Projects',
    shortLabel: 'Project',
    bg: 'bg-[#CCFBF1]',
    color: 'text-[#115E59]',
    icon: Briefcase,
  },
  ticket: {
    label: 'Service Tickets',
    shortLabel: 'Ticket',
    bg: 'bg-[#FFE4E6]',
    color: 'text-[#9F1239]',
    icon: Wrench,
  },
  visit: {
    label: 'Field Visits',
    shortLabel: 'Visit',
    bg: 'bg-[#FEF3C7]',
    color: 'text-[#92400E]',
    icon: MapPin,
  },
  approval: {
    label: 'Approvals',
    shortLabel: 'Approval',
    bg: 'bg-[#FCE7F3]',
    color: 'text-[#9D174D]',
    icon: ClipboardCheck,
  },
  order: {
    label: 'Sales Orders',
    shortLabel: 'Order',
    bg: 'bg-[#F3E8FF]',
    color: 'text-[#6B21A8]',
    icon: ShoppingCart,
  },
};

const KIND_ORDER: AssignmentKind[] = [
  'task',
  'activity',
  'lead',
  'project',
  'ticket',
  'visit',
  'approval',
  'order',
];

interface MyDayAssignmentsHubProps {
  currentUserUid: string;
  targetUserUid: string;
  targetMemberId?: string | null;
  targetUserName: string;
  isAllMode: boolean;
  isSelfView: boolean;
  isCrmAdmin: boolean;
  taskAccessLevel: PermissionLevel;
  todayIso: string;
  nowMs: number;
  tasks: AgencyTask[];
  activities: LeadActivityItem[];
  leads: Lead[];
  projects: Project[];
  serviceTickets: ServiceTicket[];
  fieldVisits: FieldVisit[];
  approvals: ApprovalItem[];
  salesOrders: SalesOrder[];
  unsyncedCount?: number;
  syncingActivities?: boolean;
  onSyncActivitiesToTasks?: () => Promise<void>;
  onCreateTaskQuick?: () => void;
  onUpdateTaskStatus: (taskId: string, status: TaskStatus) => Promise<void>;
  onUpdateActivityStatus: (item: LeadActivityItem, status: CustomActivityStatus) => Promise<void>;
  onStartTimer: (item: LeadActivityItem) => Promise<void>;
  onStopTimer: (item: LeadActivityItem) => Promise<void>;
  onCheckInTask: (task: AgencyTask) => Promise<void>;
  onCheckOutTask: (task: AgencyTask) => Promise<void>;
  onOpenLead: (leadId: string) => void;
  onOpenTask?: (taskId: string, mode: 'view' | 'edit') => void;
  onDeleteTask?: (task: AgencyTask) => void;
  onNavigate: (section: MyDayShortcutId) => void;
  onOpenOpsModule?: (section: 'field-sales' | 'field-service' | 'orders') => void;
}

export function MyDayAssignmentsHub({
  currentUserUid,
  targetUserUid,
  targetMemberId,
  targetUserName,
  isAllMode,
  isSelfView,
  isCrmAdmin,
  taskAccessLevel,
  todayIso,
  nowMs,
  tasks,
  activities,
  leads,
  projects,
  serviceTickets,
  fieldVisits,
  approvals,
  salesOrders,
  unsyncedCount = 0,
  syncingActivities = false,
  onSyncActivitiesToTasks,
  onCreateTaskQuick,
  onUpdateTaskStatus,
  onUpdateActivityStatus,
  onStartTimer,
  onStopTimer,
  onCheckInTask,
  onCheckOutTask,
  onOpenLead,
  onOpenTask,
  onDeleteTask,
  onNavigate,
  onOpenOpsModule,
}: MyDayAssignmentsHubProps) {
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [kindFilter, setKindFilter] = useState<'all' | AssignmentKind>('all');
  const [search, setSearch] = useState('');
  const [expanded, setExpanded] = useState(false);

  const summary = useMemo(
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

  const filteredItems = useMemo(
    () =>
      filterMyDayAssignments(summary.items, {
        status: statusFilter,
        kind: kindFilter,
        search,
      }),
    [summary.items, statusFilter, kindFilter, search]
  );

  const activeCategories = useMemo(
    () => KIND_ORDER.filter((k) => summary.byKind[k].total > 0),
    [summary.byKind]
  );

  const visibleItems = expanded ? filteredItems : filteredItems.slice(0, 12);

  const openItemTarget = (item: MyDayAssignmentItem) => {
    if (item.kind === 'lead' && item.leadId) {
      onOpenLead(item.leadId);
      return;
    }
    if (item.kind === 'activity' && item.leadId) {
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

  const titleLabel = isAllMode
    ? 'All Team Assignments & Progress'
    : isSelfView
      ? 'My Assignments & Progress'
      : `${targetUserName}'s Assignments & Progress`;

  return (
    <section className="animate-card-rise bg-white border border-[#E5E5E2] rounded-2xl overflow-hidden">
      {/* Header + Overall Progress Bar */}
      <div className="p-5 sm:p-6 border-b border-[#E5E5E2] space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <span className="w-8 h-8 rounded-lg bg-[#0A0A0A] text-[#FECD04] flex items-center justify-center shrink-0">
                <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
              </span>
              <div>
                <h2 className="font-display text-lg font-semibold tracking-tight text-[#0A0A0A]">
                  {titleLabel}
                </h2>
                <p className="text-xs text-[#687080] tabular-nums">
                  Everything assigned across CRM, Tasks, Projects, Sales, Field Ops &amp; Approvals ·{' '}
                  {summary.counts.completed} of {summary.counts.total} completed
                </p>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative flex-1 sm:flex-initial">
              <Search
                className="w-3.5 h-3.5 text-[#687080] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search assignments..."
                className="w-full sm:w-52 pl-8 pr-3 py-1.5 text-xs bg-[#FAF9F6] border border-[#D4D4CF] rounded-md focus:outline-none focus:border-[#0A0A0A]"
              />
            </div>
            {onSyncActivitiesToTasks && unsyncedCount > 0 && (
              <button
                type="button"
                disabled={syncingActivities}
                onClick={() => void onSyncActivitiesToTasks()}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold bg-[#FECD04] text-[#0A0A0A] hover:bg-[#E5B800] rounded-md transition-colors disabled:opacity-60"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${syncingActivities ? 'animate-spin' : ''}`} />
                Sync ({unsyncedCount})
              </button>
            )}
            {onCreateTaskQuick && (
              <button
                type="button"
                onClick={onCreateTaskQuick}
                className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold bg-[#0A0A0A] text-[#FECD04] hover:bg-[#222222] rounded-md transition-colors"
              >
                <Plus className="w-3.5 h-3.5" />
                New Task
              </button>
            )}
          </div>
        </div>

        {/* Overall Completion Bar */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-xs font-medium">
            <span className="text-[#525866]">Overall Assignment Completion</span>
            <span className="font-mono font-semibold text-[#0A0A0A] tabular-nums">
              {summary.counts.progressPercent}% ({summary.counts.completed}/{summary.counts.total})
            </span>
          </div>
          <div className="h-2.5 bg-[#EFEFEB] rounded-full overflow-hidden flex">
            {summary.counts.total > 0 && (
              <>
                <div
                  className="h-full bg-[#15803D] transition-all duration-500"
                  style={{
                    width: `${(summary.counts.completed / summary.counts.total) * 100}%`,
                  }}
                />
                <div
                  className="h-full bg-[#0284C7] transition-all duration-500"
                  style={{
                    width: `${(summary.counts.inProgress / summary.counts.total) * 100}%`,
                  }}
                />
                <div
                  className="h-full bg-[#FECD04] transition-all duration-500"
                  style={{
                    width: `${(summary.counts.pending / summary.counts.total) * 100}%`,
                  }}
                />
              </>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-[#687080]">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-sm bg-[#15803D]" />
              Completed ({summary.counts.completed})
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-sm bg-[#0284C7]" />
              In Progress ({summary.counts.inProgress})
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-sm bg-[#FECD04]" />
              Pending ({summary.counts.pending})
            </span>
          </div>
        </div>

        {/* Status Filter Cards */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5">
          {[
            {
              id: 'all' as StatusFilter,
              label: 'All Assigned',
              count: summary.counts.total,
              tone: 'text-[#0A0A0A]',
              activeRing: 'border-[#0A0A0A] bg-[#FAF9F6]',
            },
            {
              id: 'pending' as StatusFilter,
              label: 'Pending',
              count: summary.counts.pending,
              tone: 'text-[#B45309]',
              activeRing: 'border-[#F59E0B] bg-[#FFFBEB]',
            },
            {
              id: 'in_progress' as StatusFilter,
              label: 'In Progress',
              count: summary.counts.inProgress,
              tone: 'text-[#0369A1]',
              activeRing: 'border-[#0284C7] bg-[#F0F9FF]',
            },
            {
              id: 'completed' as StatusFilter,
              label: 'Completed',
              count: summary.counts.completed,
              tone: 'text-[#15803D]',
              activeRing: 'border-[#16A34A] bg-[#F0FDF4]',
            },
            {
              id: 'overdue' as StatusFilter,
              label: 'Overdue',
              count: summary.counts.overdue,
              tone: summary.counts.overdue > 0 ? 'text-[#B91C1C]' : 'text-[#687080]',
              activeRing: 'border-[#DC2626] bg-[#FEF2F2]',
            },
          ].map((card) => {
            const active = statusFilter === card.id;
            return (
              <button
                key={card.id}
                type="button"
                onClick={() => {
                  setStatusFilter(card.id);
                  setExpanded(false);
                }}
                className={`text-left px-3.5 py-2.5 rounded-xl border transition-all ${
                  active
                    ? `${card.activeRing} shadow-xs`
                    : 'bg-white border-[#E5E5E2] hover:border-[#0A0A0A]/30'
                }`}
              >
                <p className="text-[11px] font-medium text-[#687080]">{card.label}</p>
                <p className={`mt-0.5 font-display text-2xl font-semibold tabular-nums ${card.tone}`}>
                  {card.count}
                </p>
              </button>
            );
          })}
        </div>

        {/* Category Progress Strip */}
        {activeCategories.length > 0 && (
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => {
                setKindFilter('all');
                setExpanded(false);
              }}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-semibold transition-colors ${
                kindFilter === 'all'
                  ? 'bg-[#0A0A0A] border-[#0A0A0A] text-[#FECD04]'
                  : 'bg-[#FAF9F6] border-[#E5E5E2] text-[#525866] hover:border-[#0A0A0A]'
              }`}
            >
              All Modules ({summary.counts.total})
            </button>
            {activeCategories.map((kind) => {
              const meta = KIND_META[kind];
              const stats = summary.byKind[kind];
              const Icon = meta.icon;
              const selected = kindFilter === kind;
              return (
                <button
                  key={kind}
                  type="button"
                  onClick={() => {
                    setKindFilter(selected ? 'all' : kind);
                    setExpanded(false);
                  }}
                  className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-lg border text-xs transition-all ${
                    selected
                      ? 'bg-[#0A0A0A] border-[#0A0A0A] text-white'
                      : 'bg-[#FAF9F6] border-[#E5E5E2] text-[#0A0A0A] hover:border-[#0A0A0A]/40'
                  }`}
                >
                  <Icon
                    className={`w-3.5 h-3.5 shrink-0 ${selected ? 'text-[#FECD04]' : meta.color}`}
                    aria-hidden="true"
                  />
                  <span className="font-semibold">{meta.label}</span>
                  <span
                    className={`font-mono text-[11px] tabular-nums ${
                      selected ? 'text-[#FECD04]' : 'text-[#687080]'
                    }`}
                  >
                    {stats.completed}/{stats.total} · {stats.progressPercent}%
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Unified Assignments List */}
      <div className="divide-y divide-[#F0F1F4]">
        {filteredItems.length === 0 ? (
          <div className="py-12 px-6 text-center space-y-1.5">
            <CheckCircle2 className="w-8 h-8 text-[#9CA3AF] mx-auto" aria-hidden="true" />
            <p className="text-sm font-semibold text-[#0A0A0A]">
              {summary.counts.total === 0
                ? 'No assignments found yet'
                : 'No assignments match the current filter'}
            </p>
            <p className="text-xs text-[#687080]">
              {summary.counts.total === 0
                ? 'Assigned tasks, CRM deals, activities, projects, tickets, visits, and approvals will automatically appear here.'
                : 'Try switching status tabs or clearing the search filter.'}
            </p>
            {(statusFilter !== 'all' || kindFilter !== 'all' || search) && (
              <button
                type="button"
                onClick={() => {
                  setStatusFilter('all');
                  setKindFilter('all');
                  setSearch('');
                }}
                className="mt-2 inline-flex items-center px-3 py-1.5 text-xs font-semibold bg-[#F7F7F5] border border-[#D4D4CF] hover:bg-[#EFEFEA] rounded-md"
              >
                Clear filters
              </button>
            )}
          </div>
        ) : (
          visibleItems.map((item) => {
            const meta = KIND_META[item.kind];
            const isDone = item.status === 'completed';
            const fullActivity = item.activityId
              ? activities.find((a) => a.id === item.activityId)
              : undefined;
            const fullTask = item.taskId ? tasks.find((tk) => tk.id === item.taskId) : undefined;
            const canToggle = Boolean(fullActivity || fullTask);
            const actRunning = Boolean(
              fullActivity?.timerStartedAtMs && fullActivity.timerStartedAtMs > 0
            );
            const taskLive = fullTask ? isTaskCheckedIn(fullTask) : false;

            const handleToggleComplete = () => {
              if (fullActivity) {
                void onUpdateActivityStatus(fullActivity, isDone ? 'todo' : 'done');
              } else if (fullTask) {
                void onUpdateTaskStatus(fullTask.id, isDone ? 'todo' : 'done');
              }
            };

            const statusBadgeClass =
              item.status === 'completed'
                ? 'bg-[#DCFCE7] text-[#15803D]'
                : item.status === 'in_progress'
                  ? 'bg-[#E0F2FE] text-[#0369A1]'
                  : 'bg-[#FEF3C7] text-[#B45309]';

            return (
              <div
                key={item.key}
                className="px-5 py-3.5 flex flex-col lg:flex-row lg:items-center justify-between gap-3 hover:bg-[#FAF9F6] transition-colors"
              >
                <div className="flex items-start gap-3 min-w-0 flex-1">
                  {canToggle ? (
                    <button
                      type="button"
                      onClick={handleToggleComplete}
                      aria-label={isDone ? `Mark ${item.title} pending` : `Mark ${item.title} completed`}
                      className={`mt-0.5 w-4 h-4 rounded border flex items-center justify-center shrink-0 transition-colors ${
                        isDone
                          ? 'bg-[#15803D] border-[#15803D] text-white'
                          : 'border-[#C4C4C4] hover:border-[#0A0A0A]'
                      }`}
                    >
                      {isDone && <Check className="w-3 h-3" />}
                    </button>
                  ) : (
                    <span
                      className={`mt-0.5 w-4 h-4 rounded-full flex items-center justify-center shrink-0 ${
                        isDone ? 'bg-[#DCFCE7] text-[#15803D]' : `${meta.bg} ${meta.color}`
                      }`}
                    >
                      <meta.icon className="w-2.5 h-2.5" aria-hidden="true" />
                    </span>
                  )}

                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => openItemTarget(item)}
                        className={`text-sm font-semibold text-left hover:underline truncate max-w-full ${
                          isDone ? 'line-through text-[#687080]' : 'text-[#0A0A0A]'
                        }`}
                      >
                        {item.title}
                      </button>
                      <span
                        className={`px-1.5 py-0.5 rounded text-[10px] font-semibold ${meta.bg} ${meta.color}`}
                      >
                        {meta.shortLabel}
                      </span>
                      <span className={`px-1.5 py-0.5 rounded text-[10px] font-semibold ${statusBadgeClass}`}>
                        {item.statusLabel}
                      </span>
                      {item.isOverdue && (
                        <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-[#FEE2E2] text-[#B91C1C] text-[10px] font-semibold">
                          <AlertCircle className="w-2.5 h-2.5" />
                          Overdue
                        </span>
                      )}
                      {item.priority === 'critical' || item.priority === 'high' ? (
                        <span className="text-[10px] font-mono uppercase font-semibold text-[#B91C1C]">
                          {item.priority}
                        </span>
                      ) : null}
                    </div>

                    <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px] text-[#687080]">
                      <span className="truncate">{item.subtitle}</span>
                      {item.dueDate && (
                        <span
                          className={`inline-flex items-center gap-1 font-mono tabular-nums ${
                            item.isOverdue ? 'text-[#B91C1C] font-semibold' : ''
                          }`}
                        >
                          <Clock className="w-3 h-3" />
                          {item.dueDate}
                        </span>
                      )}
                      {!isSelfView && (
                        <span>Assignee: {item.assigneeName}</span>
                      )}
                      {typeof item.valueAmount === 'number' && item.valueAmount > 0 && (
                        <span className="font-mono font-semibold text-[#0A0A0A] tabular-nums">
                          {formatCurrency(item.valueAmount, (item.valueCurrency as CurrencyCode) || 'INR')}
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                {/* Progress Bar + Quick Controls */}
                <div className="flex flex-wrap items-center justify-between lg:justify-end gap-3 pl-7 lg:pl-0 shrink-0">
                  <div className="w-28 flex items-center gap-2">
                    <div className="flex-1 h-1.5 bg-[#EFEFEB] rounded-full overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all duration-300 ${
                          isDone
                            ? 'bg-[#15803D]'
                            : item.status === 'in_progress'
                              ? 'bg-[#0284C7]'
                              : 'bg-[#FECD04]'
                        }`}
                        style={{ width: `${item.progressPercent}%` }}
                      />
                    </div>
                    <span className="font-mono text-[11px] font-semibold text-[#525866] tabular-nums w-8 text-right">
                      {item.progressPercent}%
                    </span>
                  </div>

                  {item.elapsedSeconds > 0 && (
                    <span className="font-mono text-[11px] text-[#525866] tabular-nums">
                      {formatDurationSeconds(item.elapsedSeconds)}
                    </span>
                  )}

                  <div className="flex items-center gap-1">
                    {!isDone && fullActivity ? (
                      <button
                        type="button"
                        onClick={() =>
                          void (actRunning ? onStopTimer(fullActivity) : onStartTimer(fullActivity))
                        }
                        className={`inline-flex items-center gap-1 px-2 py-1 text-[11px] font-semibold rounded transition-colors ${
                          actRunning
                            ? 'bg-[#FECD04] text-[#0A0A0A] hover:bg-[#E5B800]'
                            : 'bg-[#F7F7F5] text-[#0A0A0A] border border-[#D0D5DD] hover:bg-[#EFEFEB]'
                        }`}
                      >
                        {actRunning ? <Pause className="w-3 h-3" /> : <Play className="w-3 h-3" />}
                        {actRunning ? 'Stop' : 'Start'}
                      </button>
                    ) : !isDone && fullTask ? (
                      <button
                        type="button"
                        onClick={() =>
                          void (taskLive ? onCheckOutTask(fullTask) : onCheckInTask(fullTask))
                        }
                        className={`inline-flex items-center gap-1 px-2 py-1 text-[11px] font-semibold rounded transition-colors ${
                          taskLive
                            ? 'bg-[#DCFCE7] text-[#15803D] border border-[#86EFAC] hover:bg-[#BBF7D0]'
                            : 'bg-[#0A0A0A] text-white hover:bg-[#222222]'
                        }`}
                      >
                        {taskLive ? (
                          <LogOut className="w-3 h-3" />
                        ) : (
                          <LogIn className="w-3 h-3 text-[#FECD04]" />
                        )}
                        {taskLive ? 'Out' : 'In'}
                      </button>
                    ) : null}

                    {fullTask ? (() => {
                      const taskPerms = getTaskPermissionsForCaller(fullTask, {
                        uid: currentUserUid,
                        isCrmAdmin,
                        accessLevel: taskAccessLevel,
                      });
                      return (
                        <>
                          {onOpenTask && (
                            <button
                              type="button"
                              onClick={() => onOpenTask(fullTask.id, 'view')}
                              aria-label={`View ${fullTask.title}`}
                              className="p-1 text-[#687080] hover:text-[#0A0A0A] rounded hover:bg-[#EFEFEB]"
                            >
                              <Eye className="w-3.5 h-3.5" />
                            </button>
                          )}
                          {onOpenTask && taskPerms.canEdit && (
                            <button
                              type="button"
                              onClick={() => onOpenTask(fullTask.id, 'edit')}
                              aria-label={`Edit ${fullTask.title}`}
                              className="p-1 text-[#687080] hover:text-[#0A0A0A] rounded hover:bg-[#EFEFEB]"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                          )}
                          {onDeleteTask && taskPerms.canDelete && (
                            <button
                              type="button"
                              onClick={() => onDeleteTask(fullTask)}
                              aria-label={`Delete ${fullTask.title}`}
                              className="p-1 text-[#687080] hover:text-[#B91C1C] rounded hover:bg-[#FEF2F2]"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </>
                      );
                    })() : (
                      <button
                        type="button"
                        onClick={() => openItemTarget(item)}
                        className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-semibold text-[#0A0A0A] bg-[#F7F7F5] border border-[#D4D4CF] hover:bg-[#0A0A0A] hover:text-[#FECD04] hover:border-[#0A0A0A] rounded transition-colors"
                      >
                        Open
                        <ArrowRight className="w-3 h-3" />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Expand / Collapse Footer */}
      {filteredItems.length > 12 && (
        <div className="px-5 py-3 bg-[#FAF9F6] border-t border-[#E5E5E2] flex items-center justify-between text-xs">
          <span className="text-[#687080] tabular-nums">
            Showing {visibleItems.length} of {filteredItems.length} assignments
          </span>
          <button
            type="button"
            onClick={() => setExpanded((v) => !v)}
            className="font-semibold text-[#0A0A0A] hover:underline"
          >
            {expanded ? 'Show fewer' : `Show all (${filteredItems.length})`}
          </button>
        </div>
      )}
    </section>
  );
}
