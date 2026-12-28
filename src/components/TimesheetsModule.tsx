import { useMemo, useState, type FormEvent } from 'react';
import {
  Bar,
  BarChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  Calendar,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Download,
  LogIn,
  LogOut,
  Plus,
  Users,
  XCircle,
} from 'lucide-react';
import {
  buildTimesheetsCsv,
  formatDurationSeconds,
  formatHoursCompact,
  getDailyTargetHours,
} from '../lib/domain';
import { downloadCsvFile } from '../lib/effezientOps';
import {
  AGENCY_UTILIZATION_TARGET_PERCENT,
  getUtilizationBand,
} from '../lib/agencyErpInsights';
import {
  buildTaskTimesheetSummary,
  buildWeeklyTimesheetMatrix,
  filterWeekTimesheetEntries,
  getIsoWeekDates,
} from '../lib/odooSuite';
import type {
  AgencyTask,
  Project,
  TeamMember,
  TimesheetEntry,
  TimesheetStatus,
  WorkMode,
} from '../types/crm';

interface TimesheetsModuleProps {
  timesheets: TimesheetEntry[];
  tasks: AgencyTask[];
  projects: Project[];
  teamMembers: TeamMember[];
  currentUserUid: string;
  currentUserName: string;
  linkedMember: TeamMember | null;
  openShift: TimesheetEntry | null;
  shiftElapsedSeconds: number;
  isAdmin: boolean;
  onCheckIn: (mode: WorkMode) => Promise<void>;
  onCheckOut: (entry: TimesheetEntry) => Promise<void>;
  onUpdateTimesheetStatus?: (entry: TimesheetEntry, status: TimesheetStatus) => Promise<void>;
  onCreateTimesheet?: (data: {
    date: string;
    hoursLogged: number;
    workMode: WorkMode;
    notes: string;
  }) => Promise<void>;
}

const DAY_LABELS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

export function TimesheetsModule({
  timesheets,
  tasks,
  projects,
  teamMembers,
  currentUserUid,
  currentUserName,
  linkedMember,
  openShift,
  shiftElapsedSeconds,
  isAdmin,
  onCheckIn,
  onCheckOut,
  onUpdateTimesheetStatus,
  onCreateTimesheet,
}: TimesheetsModuleProps) {
  const [tab, setTab] = useState<'grid' | 'tasks' | 'analytics'>('grid');
  const [weekAnchor, setWeekAnchor] = useState(() => new Date().toISOString().slice(0, 10));
  const [userFilter, setUserFilter] = useState<string>(isAdmin ? 'all' : currentUserUid);
  const [logOpen, setLogOpen] = useState(false);
  const [logDate, setLogDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [logHours, setLogHours] = useState('4');
  const [logMode, setLogMode] = useState<WorkMode>(linkedMember?.workMode || 'office');
  const [logNotes, setLogNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [reminderSent, setReminderSent] = useState(false);
  const [reviewingId, setReviewingId] = useState<string | null>(null);
  const [bulkApproving, setBulkApproving] = useState(false);

  const weekDates = useMemo(() => getIsoWeekDates(weekAnchor), [weekAnchor]);
  const dailyTarget = getDailyTargetHours(linkedMember?.weeklyCapacityHours);

  const effectiveUserFilter = isAdmin ? userFilter : currentUserUid;
  const matrix = useMemo(
    () => buildWeeklyTimesheetMatrix(timesheets, weekDates, effectiveUserFilter),
    [timesheets, weekDates, effectiveUserFilter]
  );

  const weekEntries = useMemo(
    () => filterWeekTimesheetEntries(timesheets, weekDates, effectiveUserFilter),
    [timesheets, weekDates, effectiveUserFilter]
  );

  const pendingWeekEntries = useMemo(
    () => weekEntries.filter((e) => e.status === 'submitted'),
    [weekEntries]
  );

  const handleReviewEntry = async (entry: TimesheetEntry, nextStatus: TimesheetStatus) => {
    if (!onUpdateTimesheetStatus || reviewingId) return;
    setReviewingId(entry.id);
    try {
      await onUpdateTimesheetStatus(entry, nextStatus);
    } finally {
      setReviewingId(null);
    }
  };

  const handleApproveAllPending = async () => {
    if (!onUpdateTimesheetStatus || pendingWeekEntries.length === 0 || bulkApproving) return;
    setBulkApproving(true);
    try {
      for (const entry of pendingWeekEntries) {
        await onUpdateTimesheetStatus(entry, 'approved');
      }
    } finally {
      setBulkApproving(false);
    }
  };

  const scopedTasks = useMemo(
    () =>
      effectiveUserFilter === 'all'
        ? tasks
        : tasks.filter(
            (tk) => tk.assignedToUid === effectiveUserFilter || tk.ownerId === effectiveUserFilter
          ),
    [tasks, effectiveUserFilter]
  );

  const taskSummary = useMemo(() => buildTaskTimesheetSummary(scopedTasks), [scopedTasks]);

  const weekChartData = useMemo(
    () =>
      weekDates.map((d, idx) => ({
        day: DAY_LABELS[idx],
        date: d,
        hours: matrix.dayTotals[idx] || 0,
      })),
    [weekDates, matrix.dayTotals]
  );

  const missingTodayCount = useMemo(() => {
    const today = new Date().toISOString().slice(0, 10);
    const active = teamMembers.filter((m) => m.active !== false && m.linkedUserId);
    const logged = new Set(timesheets.filter((t) => t.date === today).map((t) => t.userId));
    return active.filter((m) => !logged.has(m.linkedUserId!)).length;
  }, [teamMembers, timesheets]);

  const shiftWeek = (deltaDays: number) => {
    const dt = new Date(`${weekAnchor}T12:00:00Z`);
    dt.setUTCDate(dt.getUTCDate() + deltaDays);
    setWeekAnchor(dt.toISOString().slice(0, 10));
  };

  const handleLogSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!onCreateTimesheet) return;
    const hrs = Number(logHours);
    if (!Number.isFinite(hrs) || hrs <= 0 || hrs > 24) return;
    setSaving(true);
    try {
      await onCreateTimesheet({
        date: logDate,
        hoursLogged: Math.round(hrs * 100) / 100,
        workMode: logMode,
        notes: logNotes.trim(),
      });
      setLogNotes('');
      setLogOpen(false);
    } finally {
      setSaving(false);
    }
  };

  const handleExport = () => {
    const filtered =
      effectiveUserFilter === 'all'
        ? timesheets
        : timesheets.filter((t) => t.userId === effectiveUserFilter);
    downloadCsvFile(`timesheets-${weekDates[0]}.csv`, buildTimesheetsCsv(filtered));
  };

  const weekRangeLabel = `${weekDates[0]} → ${weekDates[6]}`;

  return (
    <div className="space-y-6">
      {/* Header + Live Timer */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-mono uppercase tracking-wider text-[#687080]">
            Timesheets · Weekly Grid &amp; Billing
          </p>
          <h1 className="mt-1 font-display text-2xl sm:text-3xl font-semibold tracking-tight text-[#0A0A0A]">
            Timesheets
          </h1>
          <p className="mt-1 text-sm text-[#687080]">
            Track shifts, billable project hours, weekly utilization, and team validation.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() =>
              void (openShift
                ? onCheckOut(openShift)
                : onCheckIn(linkedMember?.workMode || 'office'))
            }
            className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-md transition-colors ${
              openShift
                ? 'bg-[#DCFCE7] border border-[#15803D]/30 text-[#15803D] hover:bg-[#FEE2E2] hover:border-[#DC2626]/30 hover:text-[#DC2626]'
                : 'bg-[#FECD04] text-[#0A0A0A] hover:bg-[#E5B800]'
            }`}
          >
            {openShift ? (
              <>
                <LogOut className="w-3.5 h-3.5" />
                Stop Timer · {formatDurationSeconds(shiftElapsedSeconds)}
              </>
            ) : (
              <>
                <LogIn className="w-3.5 h-3.5" />
                Start Shift Timer
              </>
            )}
          </button>

          {onCreateTimesheet && (
            <button
              type="button"
              onClick={() => setLogOpen((v) => !v)}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-white bg-[#0A0A0A] hover:bg-[#222222] rounded-md transition-colors"
            >
              <Plus className="w-3.5 h-3.5" />
              Log Hours
            </button>
          )}

          <button
            type="button"
            onClick={handleExport}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-[#0A0A0A] bg-white border border-[#D0D5DD] hover:bg-[#F7F7F5] rounded-md transition-colors"
          >
            <Download className="w-3.5 h-3.5" />
            Export CSV
          </button>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-white border border-[#E5E5E2] rounded-xl p-4">
          <p className="text-[11px] font-medium text-[#687080] uppercase tracking-wider">This Week</p>
          <p className="mt-1 font-display text-2xl font-semibold text-[#0A0A0A] tabular-nums">
            {formatHoursCompact(matrix.grandTotal)}
          </p>
          <p className="text-xs text-[#687080] mt-0.5">Target {dailyTarget * 5}h / wk</p>
        </div>
        <div className="bg-white border border-[#E5E5E2] rounded-xl p-4">
          <p className="text-[11px] font-medium text-[#687080] uppercase tracking-wider">Billable Hours</p>
          <p className="mt-1 font-display text-2xl font-semibold text-[#15803D] tabular-nums">
            {formatHoursCompact(taskSummary.billableHours)}
          </p>
          <p className="text-xs text-[#687080] mt-0.5">Client-linked task time</p>
        </div>
        <div className="bg-white border border-[#E5E5E2] rounded-xl p-4">
          <p className="text-[11px] font-medium text-[#687080] uppercase tracking-wider">Utilization</p>
          {(() => {
            const band = getUtilizationBand(taskSummary.utilizationPercent);
            return (
              <>
                <p
                  className={`mt-1 font-display text-2xl font-semibold tabular-nums ${
                    band === 'optimal'
                      ? 'text-[#15803D]'
                      : band === 'overloaded'
                        ? 'text-[#B91C1C]'
                        : 'text-[#B45309]'
                  }`}
                >
                  {taskSummary.utilizationPercent}%
                </p>
                <div className="relative h-1.5 bg-[#EFEFEB] rounded-full overflow-hidden mt-1.5">
                  <div
                    className={`h-full rounded-full ${
                      band === 'optimal'
                        ? 'bg-[#15803D]'
                        : band === 'overloaded'
                          ? 'bg-[#DC2626]'
                          : 'bg-[#FECD04]'
                    }`}
                    style={{ width: `${Math.min(100, taskSummary.utilizationPercent)}%` }}
                  />
                  <span
                    className="absolute top-0 bottom-0 w-0.5 bg-[#0A0A0A]"
                    style={{ left: `${AGENCY_UTILIZATION_TARGET_PERCENT}%` }}
                  />
                </div>
                <p className="text-[11px] text-[#687080] mt-1">
                  Target {AGENCY_UTILIZATION_TARGET_PERCENT}% · {formatHoursCompact(taskSummary.nonBillableHours)} non-billable
                </p>
              </>
            );
          })()}
        </div>
        <div className="bg-white border border-[#E5E5E2] rounded-xl p-4">
          <p className="text-[11px] font-medium text-[#687080] uppercase tracking-wider">Active Projects</p>
          <p className="mt-1 font-display text-2xl font-semibold text-[#0A0A0A] tabular-nums">
            {projects.filter((p) => p.status !== 'completed' && p.status !== 'on_hold').length}
          </p>
          <p className="text-xs text-[#687080] mt-0.5">{scopedTasks.length} tracked tasks</p>
        </div>
      </div>

      {/* Admin Reminder Strip */}
      {isAdmin && missingTodayCount > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#F59E0B]/40 bg-[#FFFBEB] px-4 py-3 text-xs text-[#92400E]">
          <span>
            <strong>{missingTodayCount}</strong> team {missingTodayCount === 1 ? 'member has' : 'members have'} not logged hours today.
          </span>
          <button
            type="button"
            onClick={() => setReminderSent(true)}
            className="rounded-md bg-white border border-[#F59E0B]/40 px-2.5 py-1 text-[11px] font-semibold text-[#78350F] hover:bg-[#FEF3C7]"
          >
            {reminderSent ? 'Reminder queued' : 'Queue Reminder'}
          </button>
        </div>
      )}

      {/* Manual Log Drawer */}
      {logOpen && (
        <form
          onSubmit={handleLogSubmit}
          className="bg-white border border-[#E5E5E2] rounded-xl p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 items-end"
        >
          <div>
            <label className="block text-[11px] font-semibold text-[#525866] mb-1">Date</label>
            <input
              type="date"
              value={logDate}
              onChange={(e) => setLogDate(e.target.value)}
              required
              className="w-full px-3 py-2 text-xs border border-[#D0D5DD] rounded-md"
            />
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-[#525866] mb-1">Hours</label>
            <input
              type="number"
              step="0.25"
              min="0.25"
              max="24"
              value={logHours}
              onChange={(e) => setLogHours(e.target.value)}
              required
              className="w-full px-3 py-2 text-xs border border-[#D0D5DD] rounded-md"
            />
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-[#525866] mb-1">Mode</label>
            <select
              value={logMode}
              onChange={(e) => setLogMode(e.target.value as WorkMode)}
              className="w-full px-3 py-2 text-xs border border-[#D0D5DD] rounded-md bg-white"
            >
              <option value="office">Office</option>
              <option value="remote">Remote</option>
              <option value="hybrid">Hybrid</option>
              <option value="field">Field</option>
            </select>
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-[#525866] mb-1">Notes</label>
            <input
              type="text"
              value={logNotes}
              onChange={(e) => setLogNotes(e.target.value)}
              placeholder={`Logged by ${currentUserName}`}
              className="w-full px-3 py-2 text-xs border border-[#D0D5DD] rounded-md"
            />
          </div>
          <div className="flex gap-2">
            <button
              type="submit"
              disabled={saving}
              className="flex-1 px-3 py-2 text-xs font-semibold bg-[#FECD04] text-[#0A0A0A] hover:bg-[#E5B800] rounded-md disabled:opacity-50"
            >
              {saving ? 'Saving...' : 'Save Entry'}
            </button>
            <button
              type="button"
              onClick={() => setLogOpen(false)}
              className="px-3 py-2 text-xs border border-[#D0D5DD] rounded-md hover:bg-[#F7F7F5]"
            >
              Cancel
            </button>
          </div>
        </form>
      )}

      {/* Toolbar: Tabs + Week Switcher + Member Filter */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="inline-flex rounded-lg bg-[#EFEFEA] p-1 self-start">
          {[
            { id: 'grid', label: 'Weekly Grid', icon: Calendar },
            { id: 'tasks', label: 'Task Time', icon: Clock },
            { id: 'analytics', label: 'Analytics', icon: CheckCircle2 },
          ].map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id as 'grid' | 'tasks' | 'analytics')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-md transition-colors ${
                tab === item.id ? 'bg-white text-[#0A0A0A] shadow-xs' : 'text-[#525866] hover:text-[#0A0A0A]'
              }`}
            >
              <item.icon className="w-3.5 h-3.5" />
              {item.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {isAdmin && (
            <div className="inline-flex items-center gap-1.5 px-2.5 py-1.5 bg-white border border-[#D0D5DD] rounded-md">
              <Users className="w-3.5 h-3.5 text-[#525866]" />
              <select
                value={userFilter}
                onChange={(e) => setUserFilter(e.target.value)}
                className="text-xs font-medium text-[#0A0A0A] bg-transparent focus:outline-none"
              >
                <option value="all">All Employees</option>
                {teamMembers
                  .filter((m) => m.linkedUserId)
                  .map((m) => (
                    <option key={m.id} value={m.linkedUserId!}>
                      {m.name}
                    </option>
                  ))}
              </select>
            </div>
          )}
          <div className="inline-flex items-center gap-1 bg-white border border-[#D0D5DD] rounded-md px-1 py-1">
            <button
              type="button"
              onClick={() => shiftWeek(-7)}
              className="p-1 rounded hover:bg-[#F7F7F5]"
              aria-label="Previous week"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
            </button>
            <span className="text-[11px] font-mono text-[#0A0A0A] px-1.5">{weekRangeLabel}</span>
            <button
              type="button"
              onClick={() => shiftWeek(7)}
              className="p-1 rounded hover:bg-[#F7F7F5]"
              aria-label="Next week"
            >
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* Tab Content */}
      {tab === 'grid' && (
        <div className="space-y-4">
          <div className="bg-white border border-[#E5E5E2] rounded-xl overflow-x-auto">
            <table className="w-full min-w-[760px] text-xs">
              <thead>
                <tr className="border-b border-[#E5E5E2] bg-[#FAF9F6]">
                  <th className="text-left font-semibold text-[#525866] px-4 py-3">Employee / Shift</th>
                  {weekDates.map((d, i) => (
                    <th key={d} className="text-right font-semibold text-[#525866] px-3 py-3 tabular-nums">
                      <div>{DAY_LABELS[i]}</div>
                      <div className="text-[10px] font-normal text-[#9CA3AF]">{d.slice(5)}</div>
                    </th>
                  ))}
                  <th className="text-right font-semibold text-[#0A0A0A] px-4 py-3">Total</th>
                </tr>
              </thead>
              <tbody>
                {matrix.rows.length === 0 ? (
                  <tr>
                    <td colSpan={9} className="px-4 py-10 text-center text-[#687080]">
                      No timesheet hours recorded for this week. Start the shift timer or click &quot;Log Hours&quot;.
                    </td>
                  </tr>
                ) : (
                  matrix.rows.map((row) => (
                    <tr key={row.key} className="border-b border-[#F0F0EC] hover:bg-[#FAF9F6]">
                      <td className="px-4 py-3">
                        <p className="font-semibold text-[#0A0A0A]">{row.userName}</p>
                        <p className="text-[11px] text-[#687080]">{row.label}</p>
                      </td>
                      {row.days.map((hrs, idx) => (
                        <td key={idx} className="px-3 py-3 text-right tabular-nums">
                          {hrs > 0 ? (
                            <span className="inline-block px-2 py-0.5 rounded bg-[#FFF8D6] text-[#0A0A0A] font-semibold">
                              {hrs.toFixed(1)}h
                            </span>
                          ) : (
                            <span className="text-[#C4C4BC]">—</span>
                          )}
                        </td>
                      ))}
                      <td className="px-4 py-3 text-right font-semibold text-[#0A0A0A] tabular-nums">
                        {row.totalHours.toFixed(2)}h
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
              {matrix.rows.length > 0 && (
                <tfoot>
                  <tr className="bg-[#FAF9F6] font-semibold text-[#0A0A0A]">
                    <td className="px-4 py-3">Daily Total</td>
                    {matrix.dayTotals.map((hrs, idx) => (
                      <td key={idx} className="px-3 py-3 text-right tabular-nums">
                        {hrs.toFixed(1)}h
                      </td>
                    ))}
                    <td className="px-4 py-3 text-right tabular-nums">{matrix.grandTotal.toFixed(2)}h</td>
                  </tr>
                </tfoot>
              )}
            </table>
          </div>

          {/* Manager Approve / Reject Workflow Queue */}
          <div className="bg-white border border-[#E5E5E2] rounded-xl overflow-x-auto">
            <div className="px-4 py-3 border-b border-[#E5E5E2] flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <h2 className="text-sm font-semibold text-[#0A0A0A]">Weekly Entries &amp; Approvals</h2>
                {pendingWeekEntries.length > 0 && (
                  <span className="px-2 py-0.5 rounded-full bg-[#FEF3C7] text-[#92400E] text-[10px] font-bold">
                    {pendingWeekEntries.length} pending
                  </span>
                )}
              </div>
              {isAdmin && onUpdateTimesheetStatus && pendingWeekEntries.length > 0 && (
                <button
                  type="button"
                  disabled={bulkApproving}
                  onClick={() => void handleApproveAllPending()}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-[#15803D] text-white hover:bg-[#166534] rounded-md disabled:opacity-50"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  {bulkApproving ? 'Approving...' : `Approve All Pending (${pendingWeekEntries.length})`}
                </button>
              )}
            </div>
            <table className="w-full min-w-[680px] text-xs">
              <thead>
                <tr className="border-b border-[#E5E5E2] bg-[#FAF9F6]">
                  <th className="text-left font-semibold text-[#525866] px-4 py-2.5">Date</th>
                  <th className="text-left font-semibold text-[#525866] px-3 py-2.5">Employee</th>
                  <th className="text-left font-semibold text-[#525866] px-3 py-2.5">Mode &amp; Notes</th>
                  <th className="text-right font-semibold text-[#525866] px-3 py-2.5">Hours</th>
                  <th className="text-center font-semibold text-[#525866] px-3 py-2.5">Status</th>
                  {isAdmin && onUpdateTimesheetStatus && (
                    <th className="text-right font-semibold text-[#525866] px-4 py-2.5">Review</th>
                  )}
                </tr>
              </thead>
              <tbody>
                {weekEntries.length === 0 ? (
                  <tr>
                    <td colSpan={isAdmin && onUpdateTimesheetStatus ? 6 : 5} className="px-4 py-6 text-center text-[#687080]">
                      No entries submitted for this week.
                    </td>
                  </tr>
                ) : (
                  weekEntries.map((entry) => {
                    const busy = reviewingId === entry.id || bulkApproving;
                    const statusStyle =
                      entry.status === 'approved'
                        ? 'bg-[#DCFCE7] text-[#15803D]'
                        : entry.status === 'rejected'
                          ? 'bg-[#FEE2E2] text-[#DC2626]'
                          : entry.status === 'submitted'
                            ? 'bg-[#FEF3C7] text-[#92400E]'
                            : 'bg-[#E0F2FE] text-[#0369A1]';
                    return (
                      <tr key={entry.id} className="border-b border-[#F0F0EC] hover:bg-[#FAF9F6]">
                        <td className="px-4 py-2.5 font-mono text-[#525866]">{entry.date}</td>
                        <td className="px-3 py-2.5 font-semibold text-[#0A0A0A]">{entry.memberName}</td>
                        <td className="px-3 py-2.5 text-[#525866] max-w-[260px] truncate">
                          <span className="capitalize font-medium text-[#0A0A0A]">{entry.workMode}</span>
                          {entry.notes ? ` · ${entry.notes}` : ''}
                        </td>
                        <td className="px-3 py-2.5 text-right font-mono font-semibold tabular-nums">
                          {(Number(entry.hours) || 0).toFixed(2)}h
                        </td>
                        <td className="px-3 py-2.5 text-center">
                          <span className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${statusStyle}`}>
                            {entry.status}
                          </span>
                        </td>
                        {isAdmin && onUpdateTimesheetStatus && (
                          <td className="px-4 py-2.5 text-right whitespace-nowrap">
                            {entry.status !== 'open' ? (
                              <div className="inline-flex items-center gap-1.5">
                                {entry.status !== 'approved' && (
                                  <button
                                    type="button"
                                    disabled={busy}
                                    onClick={() => void handleReviewEntry(entry, 'approved')}
                                    aria-label={`Approve timesheet for ${entry.memberName} on ${entry.date}`}
                                    className="inline-flex items-center gap-1 px-2 py-1 rounded bg-[#DCFCE7] text-[#15803D] hover:bg-[#BBF7D0] text-[11px] font-semibold disabled:opacity-50"
                                  >
                                    <CheckCircle2 className="w-3 h-3" />
                                    Approve
                                  </button>
                                )}
                                {entry.status !== 'rejected' && (
                                  <button
                                    type="button"
                                    disabled={busy}
                                    onClick={() => void handleReviewEntry(entry, 'rejected')}
                                    aria-label={`Reject timesheet for ${entry.memberName} on ${entry.date}`}
                                    className="inline-flex items-center gap-1 px-2 py-1 rounded bg-[#FEE2E2] text-[#DC2626] hover:bg-[#FECACA] text-[11px] font-semibold disabled:opacity-50"
                                  >
                                    <XCircle className="w-3 h-3" />
                                    Reject
                                  </button>
                                )}
                              </div>
                            ) : (
                              <span className="text-[11px] text-[#9CA3AF]">Active shift</span>
                            )}
                          </td>
                        )}
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'tasks' && (
        <div className="bg-white border border-[#E5E5E2] rounded-xl overflow-x-auto">
          <table className="w-full min-w-[680px] text-xs">
            <thead>
              <tr className="border-b border-[#E5E5E2] bg-[#FAF9F6]">
                <th className="text-left font-semibold text-[#525866] px-4 py-3">Task</th>
                <th className="text-left font-semibold text-[#525866] px-4 py-3">Project / Client</th>
                <th className="text-left font-semibold text-[#525866] px-4 py-3">Billing</th>
                <th className="text-left font-semibold text-[#525866] px-4 py-3">Status</th>
                <th className="text-right font-semibold text-[#0A0A0A] px-4 py-3">Logged Time</th>
              </tr>
            </thead>
            <tbody>
              {scopedTasks.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-4 py-10 text-center text-[#687080]">
                    No tasks found. Create tasks inside the Projects app to track billable hours.
                  </td>
                </tr>
              ) : (
                scopedTasks
                  .slice()
                  .sort((a, b) => (b.accumulatedSeconds || 0) - (a.accumulatedSeconds || 0))
                  .slice(0, 60)
                  .map((tk) => {
                    const isBillable = Boolean(tk.linkedProjectId || tk.linkedOrderId || tk.linkedLeadId);
                    const linkedProject = tk.linkedProjectId
                      ? projects.find((p) => p.id === tk.linkedProjectId)?.name
                      : '';
                    return (
                    <tr key={tk.id} className="border-b border-[#F0F0EC] hover:bg-[#FAF9F6]">
                      <td className="px-4 py-3 font-medium text-[#0A0A0A]">{tk.title}</td>
                      <td className="px-4 py-3 text-[#687080]">
                        {linkedProject || tk.category || 'Internal'}
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`inline-block px-2 py-0.5 rounded text-[11px] font-semibold ${
                            isBillable
                              ? 'bg-[#DCFCE7] text-[#15803D]'
                              : 'bg-[#F2F2EE] text-[#525866]'
                          }`}
                        >
                          {isBillable ? 'Billable' : 'Non-billable'}
                        </span>
                      </td>
                      <td className="px-4 py-3 capitalize text-[#525866]">{tk.status.replace('_', ' ')}</td>
                      <td className="px-4 py-3 text-right font-mono font-semibold text-[#0A0A0A] tabular-nums">
                        {formatDurationSeconds(tk.accumulatedSeconds || 0)}
                      </td>
                    </tr>
                    );
                  })
              )}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'analytics' && (
        <div className="bg-white border border-[#E5E5E2] rounded-xl p-5">
          <h2 className="text-sm font-semibold text-[#0A0A0A] mb-4">Hours Logged by Day</h2>
          <div className="h-[260px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={weekChartData}>
                <XAxis dataKey="day" tick={{ fontSize: 12 }} />
                <YAxis tick={{ fontSize: 12 }} />
                <Tooltip />
                <Bar dataKey="hours" fill="#FECD04" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}
    </div>
  );
}
