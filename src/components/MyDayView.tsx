import { useMemo, useState, type FormEvent } from 'react';
import { Calendar, Check, Database, ExternalLink, Plus, RefreshCw, Trash2, Video } from 'lucide-react';
import {
  bucketTasksByDate,
  BUSINESS_UNITS,
  calculateExecutiveSummary,
  formatCurrency,
  FUNCTIONAL_TEAMS,
  getDefaultTeamForUnit,
  getFunctionalTeamMeta,
} from '../lib/domain';
import { taskInputSchema } from '../lib/validation';
import type {
  AgencyTask,
  AppModuleId,
  ApprovalItem,
  BusinessUnit,
  CalendarMeeting,
  Client,
  Expense,
  FunctionalTeam,
  Invoice,
  Lead,
  Project,
  SalesOrder,
  TaskPriority,
  TeamMember,
  WorkflowRule,
} from '../types/crm';

interface MyDayViewProps {
  userName: string;
  leads: Lead[];
  orders: SalesOrder[];
  clients: Client[];
  projects: Project[];
  invoices: Invoice[];
  expenses: Expense[];
  teamMembers: TeamMember[];
  approvals: ApprovalItem[];
  tasks: AgencyTask[];
  workflows: WorkflowRule[];
  meetings: CalendarMeeting[];
  meetingsLoading: boolean;
  meetingsError: string | null;
  selectedUnit: 'ALL' | BusinessUnit;
  onSelectUnit: (unit: 'ALL' | BusinessUnit) => void;
  onLoadSheetSample: () => void;
  onRefreshMeetings: () => void;
  onCreateInstantMeet: () => void;
  onCreateTask: (data: Omit<AgencyTask, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>) => Promise<void>;
  onToggleTaskDone: (task: AgencyTask) => Promise<void>;
  onDeleteTask: (task: AgencyTask) => void;
  onNavigate: (module: AppModuleId) => void;
  onReconnect: () => void;
}

export function MyDayView({
  userName,
  clients,
  projects,
  invoices,
  teamMembers,
  approvals,
  tasks,
  workflows,
  meetings,
  meetingsLoading,
  meetingsError,
  selectedUnit,
  onSelectUnit,
  onLoadSheetSample,
  onRefreshMeetings,
  onCreateInstantMeet,
  onCreateTask,
  onToggleTaskDone,
  onDeleteTask,
  onNavigate,
  onReconnect,
}: MyDayViewProps) {
  const todayIso = new Date().toISOString().slice(0, 10);
  const [title, setTitle] = useState('');
  const [priority, setPriority] = useState<TaskPriority>('medium');
  const [businessUnit, setBusinessUnit] = useState<BusinessUnit>(
    selectedUnit === 'ALL' ? 'ADCA' : selectedUnit
  );
  const [functionalTeam, setFunctionalTeam] = useState<FunctionalTeam>(
    getDefaultTeamForUnit(selectedUnit === 'ALL' ? 'ADCA' : selectedUnit)
  );
  const [dueDate, setDueDate] = useState(todayIso);
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const scopedTasks = useMemo(
    () =>
      selectedUnit === 'ALL'
        ? tasks
        : tasks.filter((t) => (t.businessUnit ?? 'ADCA') === selectedUnit),
    [tasks, selectedUnit]
  );

  const execSummary = useMemo(
    () =>
      calculateExecutiveSummary({
        tasks,
        approvals,
        invoices,
        todayIso,
      }),
    [tasks, approvals, invoices, todayIso]
  );

  const activeSummary =
    selectedUnit === 'ALL' ? execSummary.overall : execSummary.byUnit[selectedUnit];
  const buckets = useMemo(() => bucketTasksByDate(scopedTasks, todayIso), [scopedTasks, todayIso]);
  const activeRulesCount = workflows.filter((w) => w.enabled).length;
  const activeTeamCount = teamMembers.filter((m) => m.active).length;

  const todayLabel = new Intl.DateTimeFormat('en-US', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  }).format(new Date());

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);
    const parsed = taskInputSchema.safeParse({
      title,
      description: '',
      dueDate,
      priority,
      status: 'todo',
      linkedLeadId: '',
      linkedOrderId: '',
      category: 'My Day',
      businessUnit,
      functionalTeam,
    });
    if (!parsed.success) {
      setFormError(parsed.error.issues[0]?.message || 'Please enter a valid task title.');
      return;
    }
    setSubmitting(true);
    try {
      await onCreateTask(parsed.data);
      setTitle('');
      setPriority('medium');
      setDueDate(todayIso);
    } finally {
      setSubmitting(false);
    }
  };

  const renderTaskRow = (task: AgencyTask, isOverdue = false) => {
    const isDone = task.status === 'done';
    return (
      <li
        key={task.id}
        className="flex items-start justify-between gap-3 py-3 border-b border-[#E5E5E2] last:border-b-0"
      >
        <div className="flex items-start gap-3 min-w-0">
          <button
            type="button"
            onClick={() => void onToggleTaskDone(task)}
            aria-label={isDone ? `Mark "${task.title}" incomplete` : `Complete "${task.title}"`}
            className={`mt-0.5 w-5 h-5 shrink-0 rounded border flex items-center justify-center transition-colors ${
              isDone
                ? 'bg-[#16A34A] border-[#16A34A] text-white'
                : 'border-[#B4BAC5] bg-white hover:border-[#0A0A0A]'
            }`}
          >
            {isDone && <Check className="w-3.5 h-3.5" />}
          </button>
          <div className="min-w-0">
            <p className={`text-sm font-medium ${isDone ? 'line-through text-[#687080]' : 'text-[#0A0A0A]'}`}>
              {task.title}
            </p>
            <p className="mt-0.5 text-xs text-[#687080] tabular-nums">
              <span className="font-mono font-medium text-[#0A0A0A]">
                {task.businessUnit ?? 'ADCA'}
              </span>
              {task.functionalTeam && (
                <>
                  {' · '}
                  <span>{getFunctionalTeamMeta(task.functionalTeam).label}</span>
                </>
              )}
              {' · '}
              <span className={isOverdue ? 'text-[#DC2626] font-medium' : task.priority === 'high' ? 'text-[#D97706] font-medium' : ''}>
                {isOverdue ? 'Overdue' : task.priority.charAt(0).toUpperCase() + task.priority.slice(1)}
              </span>
              {' · '}
              <span>{task.category || 'Task'}</span>
              {task.dueDate && (
                <>
                  {' · '}
                  <span>{task.dueDate}</span>
                </>
              )}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => onDeleteTask(task)}
          aria-label={`Delete task "${task.title}"`}
          className="p-1.5 text-[#687080] hover:text-[#DC2626] rounded transition-colors shrink-0"
        >
          <Trash2 className="w-4 h-4" />
        </button>
      </li>
    );
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <p className="text-sm text-[#687080]">{todayLabel}</p>
          <h1 className="mt-1 font-display text-2xl font-semibold tracking-tight text-[#0A0A0A]">
            Good day, {userName.split(' ')[0] || 'Team'}
          </h1>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={onCreateInstantMeet}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-[#0A0A0A] hover:bg-[#222222] rounded-md transition-colors whitespace-nowrap"
          >
            <Video className="w-4 h-4" />
            New Google Meet
          </button>
          <button
            type="button"
            onClick={() => onNavigate('crm')}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-[#0A0A0A] bg-white border border-[#D0D5DD] hover:bg-[#F7F7F5] rounded-md transition-colors whitespace-nowrap"
          >
            Open CRM Pipeline
          </button>
        </div>
      </div>

      {/* Master Management Database KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 bg-white border border-[#E5E5E2] rounded-lg divide-y lg:divide-y-0 lg:divide-x divide-[#E5E5E2]">
        <div className="p-5">
          <p className="text-xs text-[#687080]">Task Completion Rate</p>
          <p className="mt-1.5 font-mono text-xl font-semibold text-[#0A0A0A] tabular-nums">
            {activeSummary.taskCompletionRate.toFixed(2)}%
          </p>
          <p className="mt-1 text-xs text-[#687080] tabular-nums">
            {activeSummary.completedTasks} of {activeSummary.totalTasks} completed
          </p>
        </div>
        <div className="p-5">
          <p className="text-xs text-[#687080]">Overdue Task Count</p>
          <p className={`mt-1.5 font-mono text-xl font-semibold tabular-nums ${activeSummary.overdueTasks > 0 ? 'text-[#DC2626]' : 'text-[#0A0A0A]'}`}>
            {activeSummary.overdueTasks}
          </p>
          <p className="mt-1 text-xs text-[#687080] tabular-nums">
            {activeRulesCount} active workflows
          </p>
        </div>
        <button
          type="button"
          onClick={() => onNavigate('approvals')}
          className="text-left p-5 hover:bg-[#FFF8D6]/40 transition-colors"
        >
          <p className="text-xs text-[#687080]">Pending Approvals</p>
          <p className="mt-1.5 font-mono text-xl font-semibold text-[#0A0A0A] tabular-nums">
            {activeSummary.pendingApprovals}
          </p>
          <p className="mt-1 text-xs text-[#8A6D00] font-medium">Open queue</p>
        </button>
        <button
          type="button"
          onClick={() => onNavigate('finance')}
          className="text-left p-5 hover:bg-[#FFF8D6]/40 transition-colors"
        >
          <p className="text-xs text-[#687080]">Outstanding Revenue</p>
          <p className="mt-1.5 font-mono text-xl font-semibold text-[#0A0A0A] tabular-nums">
            {formatCurrency(activeSummary.outstandingRevenue, 'USD')}
          </p>
          <p className="mt-1 text-xs text-[#687080] tabular-nums">
            {clients.length} clients · {projects.length} projects · {activeTeamCount} team
          </p>
        </button>
      </div>

      {/* Business Unit Breakdown (ADCA / SB / SBS) from Master Management Database */}
      <section className="bg-white border border-[#E5E5E2] rounded-lg overflow-hidden">
        <div className="px-5 py-3.5 border-b border-[#E5E5E2] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-semibold text-[#0A0A0A]">
              Business Unit Summary
            </h2>
            <p className="text-xs text-[#687080]">
              Live rollup across ADCA, SB, and SBS
            </p>
          </div>
          {tasks.length === 0 && approvals.length === 0 && (
            <button
              type="button"
              onClick={onLoadSheetSample}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#0A0A0A] bg-[#FECD04] hover:bg-[#E5B800] rounded-md transition-colors whitespace-nowrap self-start sm:self-auto"
            >
              <Database className="w-3.5 h-3.5" />
              Load sheet baseline
            </button>
          )}
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[640px]">
            <thead>
              <tr className="border-b border-[#E5E5E2] text-xs font-medium text-[#687080] bg-[#FAF9F7]">
                <th className="py-2.5 px-5">Entity</th>
                <th className="py-2.5 px-4 text-right">Completed Tasks</th>
                <th className="py-2.5 px-4 text-right">Completion Rate</th>
                <th className="py-2.5 px-4 text-right">Overdue</th>
                <th className="py-2.5 px-4 text-right">Pending Approvals</th>
                <th className="py-2.5 px-5 text-right">Outstanding Revenue</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E5E5E2] text-sm">
              {BUSINESS_UNITS.map((unit) => {
                const row = execSummary.byUnit[unit.id];
                const isSelected = selectedUnit === unit.id;
                return (
                  <tr
                    key={unit.id}
                    onClick={() => onSelectUnit(isSelected ? 'ALL' : unit.id)}
                    className={`cursor-pointer transition-colors ${
                      isSelected ? 'bg-[#FFF8D6]/60' : 'hover:bg-[#F7F7F5]'
                    }`}
                  >
                    <td className="py-2.5 px-5 font-medium text-[#0A0A0A]">
                      <span className="font-mono font-semibold">{unit.label}</span>
                      <span className="ml-2 text-xs text-[#687080] hidden sm:inline">
                        {unit.description}
                      </span>
                    </td>
                    <td className="py-2.5 px-4 text-right font-mono tabular-nums text-[#0A0A0A]">
                      {row.completedTasks}
                    </td>
                    <td className="py-2.5 px-4 text-right font-mono tabular-nums text-[#525866]">
                      {row.taskCompletionRate.toFixed(2)}%
                    </td>
                    <td className={`py-2.5 px-4 text-right font-mono tabular-nums ${row.overdueTasks > 0 ? 'text-[#DC2626] font-semibold' : 'text-[#525866]'}`}>
                      {row.overdueTasks}
                    </td>
                    <td className="py-2.5 px-4 text-right font-mono tabular-nums text-[#525866]">
                      {row.pendingApprovals}
                    </td>
                    <td className="py-2.5 px-5 text-right font-mono font-semibold tabular-nums text-[#0A0A0A]">
                      {formatCurrency(row.outstandingRevenue, 'USD')}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* Main 2-column My Day workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Tasks panel */}
        <section className="lg:col-span-7 bg-white border border-[#E5E5E2] rounded-lg p-6">
          <div className="flex items-center justify-between gap-4 pb-4 border-b border-[#E5E5E2]">
            <div>
              <h2 className="text-base font-semibold text-[#0A0A0A]">Agency tasks</h2>
              <p className="text-xs text-[#687080] mt-0.5 tabular-nums">
                {buckets.overdue.length} overdue · {buckets.today.length} today · {buckets.upcoming.length} upcoming
              </p>
            </div>
          </div>

          <form onSubmit={(e) => void handleSubmit(e)} className="mt-4 space-y-2.5">
            <div className="flex flex-col sm:flex-row gap-2.5">
              <label htmlFor="myday-task-input" className="sr-only">
                Add a task
              </label>
              <input
                id="myday-task-input"
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Add follow-up, proposal review, or client call..."
                className="flex-1 px-3 py-2 text-sm bg-white border border-[#D0D5DD] rounded-md text-[#0A0A0A] placeholder:text-[#8A92A0] focus:outline-none focus:ring-2 focus:ring-[#FECD04]/45 focus:border-[#0A0A0A]"
              />
              <button
                type="submit"
                disabled={submitting}
                className="inline-flex items-center justify-center gap-1.5 px-4 py-2 text-sm font-medium text-white bg-[#0A0A0A] hover:bg-[#222222] rounded-md transition-colors whitespace-nowrap disabled:opacity-60"
              >
                <Plus className="w-4 h-4" />
                Add
              </button>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <label htmlFor="myday-task-due" className="sr-only">
                Due date
              </label>
              <input
                id="myday-task-due"
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="px-2.5 py-1.5 text-xs bg-white border border-[#D0D5DD] rounded-md text-[#0A0A0A] tabular-nums focus:outline-none focus:ring-2 focus:ring-[#FECD04]/45 focus:border-[#0A0A0A]"
              />
              <label htmlFor="myday-task-unit" className="sr-only">
                Business unit
              </label>
              <select
                id="myday-task-unit"
                value={businessUnit}
                onChange={(e) => {
                  const next = e.target.value as BusinessUnit;
                  setBusinessUnit(next);
                  setFunctionalTeam(getDefaultTeamForUnit(next));
                }}
                className="px-2.5 py-1.5 text-xs font-mono bg-white border border-[#D0D5DD] rounded-md text-[#0A0A0A] focus:outline-none focus:ring-2 focus:ring-[#FECD04]/45 focus:border-[#0A0A0A]"
              >
                {BUSINESS_UNITS.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.label}
                  </option>
                ))}
              </select>
              <label htmlFor="myday-task-team" className="sr-only">
                Functional team
              </label>
              <select
                id="myday-task-team"
                value={functionalTeam}
                onChange={(e) => {
                  const nextTeam = e.target.value as FunctionalTeam;
                  setFunctionalTeam(nextTeam);
                  setBusinessUnit(getFunctionalTeamMeta(nextTeam).businessUnit);
                }}
                className="px-2.5 py-1.5 text-xs bg-white border border-[#D0D5DD] rounded-md text-[#0A0A0A] focus:outline-none focus:ring-2 focus:ring-[#FECD04]/45 focus:border-[#0A0A0A]"
              >
                {FUNCTIONAL_TEAMS.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.label}
                  </option>
                ))}
              </select>
              <label htmlFor="myday-task-priority" className="sr-only">
                Priority
              </label>
              <select
                id="myday-task-priority"
                value={priority}
                onChange={(e) => setPriority(e.target.value as TaskPriority)}
                className="px-2.5 py-1.5 text-xs bg-white border border-[#D0D5DD] rounded-md text-[#0A0A0A] focus:outline-none focus:ring-2 focus:ring-[#FECD04]/45 focus:border-[#0A0A0A]"
              >
                <option value="high">High</option>
                <option value="medium">Medium</option>
                <option value="low">Low</option>
              </select>
            </div>
          </form>
          {formError && <p className="mt-2 text-xs text-[#DC2626]">{formError}</p>}

          {tasks.length === 0 ? (
            <div className="py-12 text-center">
              <p className="text-sm font-medium text-[#0A0A0A]">No tasks queued yet</p>
              <p className="mt-1 text-sm text-[#687080]">
                Add a priority task above or let Workflow Automation create follow-ups as deals move.
              </p>
            </div>
          ) : (
            <div className="mt-5 space-y-6">
              {buckets.overdue.length > 0 && (
                <div>
                  <h3 className="text-xs font-semibold text-[#DC2626] mb-1">Overdue</h3>
                  <ul>{buckets.overdue.map((t) => renderTaskRow(t, true))}</ul>
                </div>
              )}
              {buckets.today.length > 0 && (
                <div>
                  <h3 className="text-xs font-semibold text-[#0A0A0A] mb-1">Today</h3>
                  <ul>{buckets.today.map((t) => renderTaskRow(t))}</ul>
                </div>
              )}
              {buckets.upcoming.length > 0 && (
                <div>
                  <h3 className="text-xs font-semibold text-[#525866] mb-1">Upcoming</h3>
                  <ul>{buckets.upcoming.map((t) => renderTaskRow(t))}</ul>
                </div>
              )}
              {buckets.completed.length > 0 && (
                <div>
                  <h3 className="text-xs font-semibold text-[#687080] mb-1">Completed</h3>
                  <ul>{buckets.completed.slice(0, 5).map((t) => renderTaskRow(t))}</ul>
                </div>
              )}
            </div>
          )}
        </section>

        {/* Live Google Calendar Agenda */}
        <section className="lg:col-span-5 bg-white border border-[#E5E5E2] rounded-lg p-6">
          <div className="flex items-center justify-between gap-4 pb-4 border-b border-[#E5E5E2]">
            <div>
              <h2 className="text-base font-semibold text-[#0A0A0A]">Google Calendar</h2>
              <p className="text-xs text-[#687080] mt-0.5">Live upcoming meetings</p>
            </div>
            <button
              type="button"
              onClick={onRefreshMeetings}
              aria-label="Refresh Google Calendar events"
              className="p-2 text-[#525866] hover:text-[#0A0A0A] hover:bg-[#F7F7F5] rounded-md transition-colors"
            >
              <RefreshCw className={`w-4 h-4 ${meetingsLoading ? 'animate-spin' : ''}`} />
            </button>
          </div>

          {meetingsError ? (
            <div className="py-8 space-y-3">
              <p className="text-sm text-[#B91C1C]">{meetingsError}</p>
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={onRefreshMeetings}
                  className="px-3 py-1.5 text-xs font-medium text-[#0A0A0A] bg-white border border-[#D0D5DD] rounded-md hover:bg-[#F7F7F5]"
                >
                  Retry
                </button>
                <button
                  type="button"
                  onClick={onReconnect}
                  className="px-3 py-1.5 text-xs font-medium text-white bg-[#0A0A0A] rounded-md hover:bg-[#222222]"
                >
                  Reconnect Google
                </button>
              </div>
            </div>
          ) : meetingsLoading ? (
            <div className="py-4 space-y-4">
              {[1, 2, 3].map((i) => (
                <div key={i} className="animate-pulse space-y-2 py-2 border-b border-[#E5E5E2] last:border-b-0">
                  <div className="h-4 w-3/4 bg-[#ECEEF1] rounded" />
                  <div className="h-3 w-1/2 bg-[#F2F4F7] rounded" />
                </div>
              ))}
            </div>
          ) : meetings.length === 0 ? (
            <div className="py-12 text-center">
              <Calendar className="w-6 h-6 text-[#687080] mx-auto" aria-hidden="true" />
              <p className="mt-2.5 text-sm font-medium text-[#0A0A0A]">No upcoming events</p>
              <p className="mt-1 text-sm text-[#687080]">
                Your Google Calendar is clear for now.
              </p>
              <button
                type="button"
                onClick={() => onNavigate('meetings')}
                className="mt-4 px-4 py-2 text-sm font-medium text-[#0A0A0A] border border-[#0A0A0A]/25 hover:bg-[#FFF8D6] rounded-md transition-colors"
              >
                Schedule meeting
              </button>
            </div>
          ) : (
            <ul className="divide-y divide-[#E5E5E2]">
              {meetings.slice(0, 6).map((meeting) => {
                const startLabel = meeting.start
                  ? meeting.isAllDay
                    ? meeting.start
                    : new Intl.DateTimeFormat('en-US', {
                        month: 'short',
                        day: 'numeric',
                        hour: 'numeric',
                        minute: '2-digit',
                      }).format(new Date(meeting.start))
                  : 'TBD';
                return (
                  <li key={meeting.id} className="py-3.5 flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-[#0A0A0A] truncate">
                        {meeting.summary}
                      </p>
                      <p className="mt-0.5 text-xs text-[#687080] tabular-nums">
                        {startLabel}
                        {meeting.attendees.length > 0 && ` · ${meeting.attendees.length} guests`}
                      </p>
                    </div>
                    {meeting.meetLink ? (
                      <a
                        href={meeting.meetLink}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-[#0A0A0A] bg-[#FFF8D6] hover:bg-[#FECD04]/50 rounded transition-colors whitespace-nowrap shrink-0"
                      >
                        Join Meet
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    ) : meeting.htmlLink ? (
                      <a
                        href={meeting.htmlLink}
                        target="_blank"
                        rel="noreferrer"
                        className="text-xs text-[#525866] hover:text-[#0A0A0A] whitespace-nowrap shrink-0"
                      >
                        Details
                      </a>
                    ) : null}
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
