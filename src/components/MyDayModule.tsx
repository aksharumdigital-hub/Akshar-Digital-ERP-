import { useMemo, useState, type FormEvent } from 'react';
import {
  ArrowRight,
  Bell,
  CalendarClock,
  Check,
  CheckCircle2,
  Clock,
  FolderKanban,
  LayoutDashboard,
  ListTodo,
  LogIn,
  LogOut,
  Pause,
  Play,
  Plus,
  ReceiptIndianRupee,
  Sun,
  Target,
  Users,
} from 'lucide-react';
import {
  findTodayAttendanceForUser,
  formatAttendanceModeLabel,
  getAttendanceElapsedSeconds,
  getAttendancePhase,
  WORK_MODE_OPTIONS,
} from '../lib/attendance';
import {
  formatCurrency,
  formatDurationSeconds,
  getActivityElapsedSeconds,
  getLeadElapsedSeconds,
  getLocalDateIso,
  getTaskElapsedSeconds,
  isTaskCheckedIn,
} from '../lib/domain';
import type { ErpSectionId } from '../lib/erpCore';
import type {
  AgencyTask,
  AppNotification,
  AttendanceRecord,
  BusinessUnit,
  CustomActivityStatus,
  Lead,
  LeadActivityItem,
  Project,
  TaskStatus,
  WorkMode,
} from '../types/crm';

interface MyDayModuleProps {
  currentUserUid: string;
  currentUserName: string;
  currentMemberId?: string;
  roleLabel: string;
  defaultUnit: BusinessUnit;
  allowedSections: ErpSectionId[];
  nowMs: number;
  tasks: AgencyTask[];
  projects: Project[];
  leads: Lead[];
  activities: LeadActivityItem[];
  attendance: AttendanceRecord[];
  notifications: AppNotification[];
  canEditTasks: boolean;
  canTrackAttendance: boolean;
  onNavigate: (section: ErpSectionId) => void;
  onOpenLead: (leadId: string) => void;
  onCreateTask: (
    data: Omit<AgencyTask, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>
  ) => Promise<void>;
  onUpdateTaskStatus: (task: AgencyTask, status: TaskStatus) => Promise<void>;
  onToggleTaskTimer: (task: AgencyTask) => Promise<void>;
  onUpdateActivityStatus: (item: LeadActivityItem, status: CustomActivityStatus) => Promise<void>;
  onStartActivityTimer: (item: LeadActivityItem) => Promise<void>;
  onStopActivityTimer: (item: LeadActivityItem) => Promise<void>;
  onStopLeadTimer: (lead: Lead) => Promise<void>;
  onCheckIn: (options: { workMode: WorkMode; notes: string }) => Promise<void>;
  onCheckOut: (record: AttendanceRecord, options: { notes: string }) => Promise<void>;
  onMarkNotificationRead: (item: AppNotification, read: boolean) => Promise<void>;
}

function getGreeting(date: Date): string {
  const hour = date.getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

function formatLongDate(date: Date): string {
  try {
    return date.toLocaleDateString('en-IN', {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    });
  } catch {
    return getLocalDateIso(date);
  }
}

export function MyDayModule({
  currentUserUid,
  currentUserName,
  currentMemberId,
  roleLabel,
  defaultUnit,
  allowedSections,
  nowMs,
  tasks,
  projects,
  leads,
  activities,
  attendance,
  notifications,
  canEditTasks,
  canTrackAttendance,
  onNavigate,
  onOpenLead,
  onCreateTask,
  onUpdateTaskStatus,
  onToggleTaskTimer,
  onUpdateActivityStatus,
  onStartActivityTimer,
  onStopActivityTimer,
  onStopLeadTimer,
  onCheckIn,
  onCheckOut,
  onMarkNotificationRead,
}: MyDayModuleProps) {
  const [taskScope, setTaskScope] = useState<'today' | 'all_open'>('today');
  const [quickTaskTitle, setQuickTaskTitle] = useState('');
  const [addingTask, setAddingTask] = useState(false);
  const [selectedWorkMode, setSelectedWorkMode] = useState<WorkMode>('office');
  const [attendanceNote, setAttendanceNote] = useState('');
  const [attendanceBusy, setAttendanceBusy] = useState(false);

  const allow = useMemo(() => new Set(allowedSections), [allowedSections]);
  const canSeeCrm = allow.has('activities') || allow.has('leads') || allow.has('opportunities');
  const canSeeTasks = allow.has('tasks');

  const todayDate = useMemo(() => new Date(), []);
  const todayIso = useMemo(() => getLocalDateIso(todayDate), [todayDate]);
  const firstName = useMemo(
    () => (currentUserName || 'Team').trim().split(/\s+/)[0] || 'Team',
    [currentUserName]
  );

  const projectById = useMemo(() => {
    const map = new Map<string, Project>();
    for (const p of projects) map.set(p.id, p);
    return map;
  }, [projects]);

  const leadById = useMemo(() => {
    const map = new Map<string, Lead>();
    for (const l of leads) map.set(l.id, l);
    return map;
  }, [leads]);

  // Attendance state for today
  const todayAttendance = useMemo(
    () =>
      findTodayAttendanceForUser(
        attendance,
        todayIso,
        currentUserUid,
        currentUserName,
        currentMemberId
      ),
    [attendance, todayIso, currentUserUid, currentUserName, currentMemberId]
  );
  const attendancePhase = useMemo(
    () => getAttendancePhase(todayAttendance),
    [todayAttendance]
  );
  const shiftElapsedSeconds = useMemo(() => {
    if (!todayAttendance || attendancePhase !== 'checked_in') return 0;
    return getAttendanceElapsedSeconds(todayAttendance.date, todayAttendance.checkIn, nowMs);
  }, [todayAttendance, attendancePhase, nowMs]);

  // Task buckets
  const taskBuckets = useMemo(() => {
    const open = tasks.filter((t) => t.status !== 'done');
    const dueToday = open.filter((t) => t.dueDate === todayIso);
    const overdue = open.filter((t) => Boolean(t.dueDate) && t.dueDate < todayIso);
    const inProgress = open.filter((t) => t.status === 'in_progress');
    const done = tasks.filter((t) => t.status === 'done');

    const todayFocusIds = new Set<string>();
    const todayFocus: AgencyTask[] = [];
    for (const t of [...overdue, ...dueToday, ...inProgress]) {
      if (!todayFocusIds.has(t.id)) {
        todayFocusIds.add(t.id);
        todayFocus.push(t);
      }
    }
    return { open, dueToday, overdue, done, todayFocus };
  }, [tasks, todayIso]);

  const visibleTasks = taskScope === 'today' ? taskBuckets.todayFocus : taskBuckets.open;

  // Activity buckets (CRM follow-ups)
  const activityBuckets = useMemo(() => {
    const isClosed = (status: string) => status === 'done' || status === 'cancelled';
    const open = activities.filter((a) => !isClosed(a.status));
    const dueToday = open.filter((a) => a.dueDate === todayIso);
    const overdue = open.filter((a) => Boolean(a.dueDate) && a.dueDate < todayIso);
    const done = activities.filter((a) => a.status === 'done');

    const focus = [...overdue, ...dueToday]
      .slice()
      .sort((a, b) => (a.dueDate || '9999').localeCompare(b.dueDate || '9999'));
    // If nothing is strictly due today/overdue, surface the next upcoming open activities
    const displayList =
      focus.length > 0
        ? focus.slice(0, 8)
        : open
            .slice()
            .sort((a, b) => (a.dueDate || '9999').localeCompare(b.dueDate || '9999'))
            .slice(0, 6);

    return {
      open,
      dueToday,
      overdue,
      done,
      displayList,
      showingUpcoming: focus.length === 0 && open.length > 0,
    };
  }, [activities, todayIso]);

  // Active running timers
  const runningTask = useMemo(() => tasks.find((t) => isTaskCheckedIn(t)) ?? null, [tasks]);
  const runningActivity = useMemo(
    () =>
      activities.find(
        (a) => typeof a.timerStartedAtMs === 'number' && a.timerStartedAtMs > 0
      ) ?? null,
    [activities]
  );
  const runningLead = useMemo(
    () =>
      leads.find(
        (l) => typeof l.timerStartedAtMs === 'number' && l.timerStartedAtMs > 0
      ) ?? null,
    [leads]
  );

  const totalLiveSeconds = useMemo(() => {
    let total = 0;
    if (runningTask) total += getTaskElapsedSeconds(runningTask, nowMs);
    if (runningActivity) total += getActivityElapsedSeconds(runningActivity, nowMs);
    if (runningLead) total += getLeadElapsedSeconds(runningLead, nowMs);
    return total;
  }, [runningTask, runningActivity, runningLead, nowMs]);

  const activeTimerCount =
    (runningTask ? 1 : 0) + (runningActivity ? 1 : 0) + (runningLead ? 1 : 0);

  const dueTodayTotal =
    (canSeeTasks ? taskBuckets.dueToday.length : 0) +
    (canSeeCrm ? activityBuckets.dueToday.length : 0);
  const overdueTotal =
    (canSeeTasks ? taskBuckets.overdue.length : 0) +
    (canSeeCrm ? activityBuckets.overdue.length : 0);
  const completedTotal =
    (canSeeTasks ? taskBuckets.done.length : 0) + (canSeeCrm ? activityBuckets.done.length : 0);

  const hotLeads = useMemo(
    () =>
      leads
        .filter((l) => l.stage !== 'won' && l.stage !== 'lost')
        .slice()
        .sort((a, b) => (b.expectedRevenue || 0) - (a.expectedRevenue || 0))
        .slice(0, 4),
    [leads]
  );

  const unreadAlerts = useMemo(
    () => notifications.filter((n) => !n.read && n.category !== 'admin_event').slice(0, 4),
    [notifications]
  );

  const handleQuickAddTask = async (e: FormEvent) => {
    e.preventDefault();
    const title = quickTaskTitle.trim();
    if (!title || addingTask) return;
    setAddingTask(true);
    try {
      await onCreateTask({
        title,
        description: '',
        dueDate: todayIso,
        priority: 'medium',
        status: 'todo',
        linkedLeadId: '',
        linkedOrderId: '',
        linkedProjectId: '',
        assignedToUid: currentUserUid,
        assignedToName: currentUserName,
        assignedToEmail: '',
        estimatedHours: 2,
        category: 'billable',
        businessUnit: defaultUnit,
      });
      setQuickTaskTitle('');
    } finally {
      setAddingTask(false);
    }
  };

  const handleCheckInClick = async () => {
    if (attendanceBusy || attendancePhase !== 'not_checked_in') return;
    setAttendanceBusy(true);
    try {
      await onCheckIn({ workMode: selectedWorkMode, notes: attendanceNote.trim() });
      setAttendanceNote('');
    } finally {
      setAttendanceBusy(false);
    }
  };

  const handleCheckOutClick = async () => {
    if (attendanceBusy || !todayAttendance || attendancePhase !== 'checked_in') return;
    setAttendanceBusy(true);
    try {
      await onCheckOut(todayAttendance, { notes: attendanceNote.trim() });
      setAttendanceNote('');
    } finally {
      setAttendanceBusy(false);
    }
  };

  const quickLinks = useMemo(() => {
    const candidates: { id: ErpSectionId; label: string; icon: typeof Sun }[] = [
      { id: 'tasks', label: 'Tasks Board', icon: ListTodo },
      { id: 'projects', label: 'Projects', icon: FolderKanban },
      { id: 'leads', label: 'Leads CRM', icon: Users },
      { id: 'opportunities', label: 'Pipeline', icon: Target },
      { id: 'finance', label: 'Finance', icon: ReceiptIndianRupee },
      { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
    ];
    return candidates.filter((c) => allow.has(c.id));
  }, [allow]);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-mono uppercase tracking-wider text-[#666666] flex items-center gap-1.5">
            <Sun className="w-3.5 h-3.5 text-[#D97706]" />
            {formatLongDate(todayDate)} · {roleLabel}
          </p>
          <h1 className="mt-1 text-2xl sm:text-3xl font-semibold tracking-tight text-[#0A0A0A]">
            {getGreeting(todayDate)}, {firstName}
          </h1>
          <p className="mt-1 text-sm text-[#525252]">
            {overdueTotal > 0
              ? `${overdueTotal} overdue and ${dueTodayTotal} due today. Start a timer or clear your top priorities.`
              : dueTodayTotal > 0
                ? `You have ${dueTodayTotal} focus item${dueTodayTotal === 1 ? '' : 's'} scheduled for today.`
                : 'Your schedule for today is clear. Pick up an open task or plan a new deliverable.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {canSeeTasks && (
            <button
              type="button"
              onClick={() => onNavigate('tasks')}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-[#FECD04] hover:bg-[#E5B800] text-[#0A0A0A] rounded-md"
            >
              <ListTodo className="w-3.5 h-3.5" />
              Open Kanban
            </button>
          )}
        </div>
      </div>

      {/* Daily Attendance Check-In / Check-Out */}
      {canTrackAttendance && (
        <section
          aria-label="Daily Attendance"
          className={`rounded-lg border p-4 sm:p-5 transition-colors ${
            attendancePhase === 'checked_in'
              ? 'bg-[#F0FDF4] border-[#BBF7D0]'
              : attendancePhase === 'checked_out'
                ? 'bg-white border-[#E5E5E2]'
                : 'bg-[#FFFBEB] border-[#FDE68A]'
          }`}
        >
          {attendancePhase === 'not_checked_in' && (
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
              <div className="flex items-start gap-3">
                <div className="w-9 h-9 rounded-md bg-[#FECD04] text-[#0A0A0A] flex items-center justify-center shrink-0">
                  <LogIn className="w-4 h-4" />
                </div>
                <div>
                  <h2 className="text-sm font-semibold text-[#0A0A0A]">
                    Daily Attendance
                  </h2>
                  <p className="text-xs text-[#525252] mt-0.5">
                    You have not checked in yet today. Choose your work mode and start your shift.
                  </p>
                </div>
              </div>

              <div className="flex flex-col sm:flex-row sm:items-center gap-2.5">
                <div className="flex items-center gap-1 p-0.5 bg-white border border-[#E5E5E2] rounded-md">
                  {WORK_MODE_OPTIONS.map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setSelectedWorkMode(opt.id)}
                      className={`px-2.5 py-1.5 text-xs font-semibold rounded transition-colors ${
                        selectedWorkMode === opt.id
                          ? 'bg-[#0A0A0A] text-[#FECD04]'
                          : 'text-[#525252] hover:text-[#0A0A0A]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
                <input
                  type="text"
                  value={attendanceNote}
                  onChange={(e) => setAttendanceNote(e.target.value)}
                  maxLength={200}
                  placeholder="Optional check-in note..."
                  aria-label="Check-in note"
                  className="px-3 py-1.5 text-xs bg-white border border-[#E5E5E2] rounded-md focus:outline-none focus:border-[#0A0A0A] sm:w-48"
                />
                <button
                  type="button"
                  onClick={() => void handleCheckInClick()}
                  disabled={attendanceBusy}
                  className="inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-semibold bg-[#0A0A0A] hover:bg-[#262626] text-[#FECD04] rounded-md disabled:opacity-50 whitespace-nowrap"
                >
                  <LogIn className="w-3.5 h-3.5" />
                  {attendanceBusy ? 'Checking in...' : 'Check In'}
                </button>
              </div>
            </div>
          )}

          {attendancePhase === 'checked_in' && todayAttendance && (
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
              <div className="flex items-start gap-3">
                <div className="w-9 h-9 rounded-md bg-[#15803D] text-white flex items-center justify-center shrink-0">
                  <CheckCircle2 className="w-4 h-4" />
                </div>
                <div>
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                    <h2 className="text-sm font-semibold text-[#14532D]">
                      Checked In
                    </h2>
                    <span className="text-xs font-mono text-[#15803D] tabular-nums">
                      since {todayAttendance.checkIn}
                    </span>
                    <span className="text-xs text-[#166534]">
                      · {formatAttendanceModeLabel(todayAttendance.workMode)}
                    </span>
                  </div>
                  <p className="text-xs text-[#166534] mt-0.5 flex flex-wrap items-center gap-x-2">
                    <span>
                      Shift duration:{' '}
                      <strong className="font-mono tabular-nums text-[#14532D]">
                        {formatDurationSeconds(shiftElapsedSeconds)}
                      </strong>
                    </span>
                    {todayAttendance.notes && (
                      <span className="text-[#15803D]/80 truncate max-w-xs">
                        · {todayAttendance.notes}
                      </span>
                    )}
                  </p>
                </div>
              </div>

              <div className="flex flex-col sm:flex-row sm:items-center gap-2.5">
                <input
                  type="text"
                  value={attendanceNote}
                  onChange={(e) => setAttendanceNote(e.target.value)}
                  maxLength={200}
                  placeholder="Optional check-out note..."
                  aria-label="Check-out note"
                  className="px-3 py-1.5 text-xs bg-white border border-[#BBF7D0] rounded-md focus:outline-none focus:border-[#15803D] sm:w-52"
                />
                <button
                  type="button"
                  onClick={() => void handleCheckOutClick()}
                  disabled={attendanceBusy}
                  className="inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-semibold bg-[#DC2626] hover:bg-[#B91C1C] text-white rounded-md disabled:opacity-50 whitespace-nowrap"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  {attendanceBusy ? 'Checking out...' : 'Check Out'}
                </button>
              </div>
            </div>
          )}

          {attendancePhase === 'checked_out' && todayAttendance && (
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-start gap-3">
                <div className="w-9 h-9 rounded-md bg-[#EFEFEA] text-[#0A0A0A] flex items-center justify-center shrink-0">
                  <CheckCircle2 className="w-4 h-4 text-[#15803D]" />
                </div>
                <div>
                  <h2 className="text-sm font-semibold text-[#0A0A0A]">
                    Attendance Complete for Today
                  </h2>
                  <p className="text-xs text-[#525252] mt-0.5">
                    {formatAttendanceModeLabel(todayAttendance.workMode)} ·{' '}
                    <span className="capitalize">{todayAttendance.status.replace('_', ' ')}</span>
                    {todayAttendance.notes ? ` · ${todayAttendance.notes}` : ''}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-4 sm:gap-6 text-left sm:text-right">
                <div>
                  <p className="text-[11px] text-[#666666]">Check In</p>
                  <p className="text-sm font-mono font-semibold text-[#0A0A0A] tabular-nums">
                    {todayAttendance.checkIn}
                  </p>
                </div>
                <div>
                  <p className="text-[11px] text-[#666666]">Check Out</p>
                  <p className="text-sm font-mono font-semibold text-[#0A0A0A] tabular-nums">
                    {todayAttendance.checkOut}
                  </p>
                </div>
                <div>
                  <p className="text-[11px] text-[#666666]">Worked</p>
                  <p className="text-sm font-mono font-semibold text-[#15803D] tabular-nums">
                    {todayAttendance.hoursWorked.toFixed(2)}h
                  </p>
                </div>
              </div>
            </div>
          )}
        </section>
      )}

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="bg-white border border-[#E5E5E2] rounded-lg p-4">
          <p className="text-xs font-medium text-[#666666]">Due Today</p>
          <p className="mt-1.5 text-2xl font-mono font-semibold text-[#0A0A0A] tabular-nums">
            {dueTodayTotal}
          </p>
          <p className="mt-1 text-[11px] text-[#666666]">
            {canSeeTasks ? `${taskBuckets.dueToday.length} tasks` : ''}
            {canSeeTasks && canSeeCrm ? ' · ' : ''}
            {canSeeCrm ? `${activityBuckets.dueToday.length} follow-ups` : ''}
          </p>
        </div>

        <div
          className={`bg-white border rounded-lg p-4 ${
            overdueTotal > 0 ? 'border-[#FECACA]' : 'border-[#E5E5E2]'
          }`}
        >
          <p className="text-xs font-medium text-[#666666]">Overdue</p>
          <p
            className={`mt-1.5 text-2xl font-mono font-semibold tabular-nums ${
              overdueTotal > 0 ? 'text-[#DC2626]' : 'text-[#0A0A0A]'
            }`}
          >
            {overdueTotal}
          </p>
          <p className="mt-1 text-[11px] text-[#666666]">
            {overdueTotal > 0 ? 'Needs attention first' : 'All caught up'}
          </p>
        </div>

        <div
          className={`bg-white border rounded-lg p-4 ${
            activeTimerCount > 0 ? 'border-[#FECD04] bg-[#FFFBEB]' : 'border-[#E5E5E2]'
          }`}
        >
          <p className="text-xs font-medium text-[#666666]">Active Focus Timer</p>
          <p className="mt-1.5 text-2xl font-mono font-semibold text-[#0A0A0A] tabular-nums">
            {activeTimerCount > 0 ? formatDurationSeconds(totalLiveSeconds) : '00:00:00'}
          </p>
          <p className="mt-1 text-[11px] text-[#666666]">
            {activeTimerCount > 0
              ? `${activeTimerCount} running now`
              : 'Start any task or activity'}
          </p>
        </div>

        <div className="bg-white border border-[#E5E5E2] rounded-lg p-4">
          <p className="text-xs font-medium text-[#666666]">Completed</p>
          <p className="mt-1.5 text-2xl font-mono font-semibold text-[#15803D] tabular-nums">
            {completedTotal}
          </p>
          <p className="mt-1 text-[11px] text-[#666666]">
            {canSeeTasks ? `${taskBuckets.open.length} open tasks left` : 'Closed items'}
          </p>
        </div>
      </div>

      {/* Main Two-Column Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Primary Column */}
        <div className="lg:col-span-2 space-y-6">
          {/* Today's Tasks */}
          {canSeeTasks && (
            <section className="bg-white border border-[#E5E5E2] rounded-lg p-5">
              <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[#EFEFEA]">
                <div className="flex items-center gap-2">
                  <ListTodo className="w-4 h-4 text-[#0A0A0A]" />
                  <h2 className="text-base font-semibold text-[#0A0A0A]">My Tasks</h2>
                </div>
                <div className="flex items-center gap-2">
                  <div className="flex items-center gap-1 p-0.5 bg-[#EFEFEA] rounded-md">
                    <button
                      type="button"
                      onClick={() => setTaskScope('today')}
                      className={`px-2.5 py-1 text-[11px] font-semibold rounded transition-colors ${
                        taskScope === 'today'
                          ? 'bg-white text-[#0A0A0A] shadow-sm'
                          : 'text-[#525252] hover:text-[#0A0A0A]'
                      }`}
                    >
                      Focus ({taskBuckets.todayFocus.length})
                    </button>
                    <button
                      type="button"
                      onClick={() => setTaskScope('all_open')}
                      className={`px-2.5 py-1 text-[11px] font-semibold rounded transition-colors ${
                        taskScope === 'all_open'
                          ? 'bg-white text-[#0A0A0A] shadow-sm'
                          : 'text-[#525252] hover:text-[#0A0A0A]'
                      }`}
                    >
                      All Open ({taskBuckets.open.length})
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={() => onNavigate('tasks')}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-[#0A0A0A] hover:underline whitespace-nowrap"
                  >
                    Board <ArrowRight className="w-3 h-3" />
                  </button>
                </div>
              </div>

              {canEditTasks && (
                <form onSubmit={handleQuickAddTask} className="mt-4 flex items-center gap-2">
                  <input
                    type="text"
                    value={quickTaskTitle}
                    onChange={(e) => setQuickTaskTitle(e.target.value)}
                    placeholder="Add a task for today and press Enter..."
                    className="flex-1 px-3 py-2 text-sm bg-[#F7F7F5] border border-[#E5E5E2] rounded-md focus:bg-white focus:outline-none focus:border-[#0A0A0A]"
                  />
                  <button
                    type="submit"
                    disabled={!quickTaskTitle.trim() || addingTask}
                    className="inline-flex items-center gap-1 px-3 py-2 text-xs font-semibold bg-[#0A0A0A] text-white rounded-md hover:bg-[#262626] disabled:opacity-40 whitespace-nowrap"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Add
                  </button>
                </form>
              )}

              <div className="mt-4 divide-y divide-[#EFEFEA]">
                {visibleTasks.length === 0 ? (
                  <div className="py-10 text-center">
                    <p className="text-sm font-medium text-[#0A0A0A]">
                      {taskScope === 'today' ? 'No tasks due today' : 'No open tasks'}
                    </p>
                    <p className="mt-1 text-xs text-[#666666]">
                      Add one above or open the Tasks board to schedule deliverables.
                    </p>
                  </div>
                ) : (
                  visibleTasks.slice(0, 10).map((t) => {
                    const running = isTaskCheckedIn(t);
                    const elapsed = getTaskElapsedSeconds(t, nowMs);
                    const isOverdue = Boolean(t.dueDate) && t.dueDate < todayIso;
                    const projectName = t.linkedProjectId
                      ? projectById.get(t.linkedProjectId)?.name
                      : undefined;
                    return (
                      <div
                        key={t.id}
                        className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
                      >
                        <div className="flex items-start gap-3 min-w-0">
                          <button
                            type="button"
                            aria-label={`Mark ${t.title} complete`}
                            onClick={() => void onUpdateTaskStatus(t, 'done')}
                            className="mt-0.5 w-4 h-4 rounded border border-[#A3A3A3] hover:border-[#0A0A0A] hover:bg-[#FFF8D6] flex items-center justify-center shrink-0 transition-colors"
                          >
                            <Check className="w-3 h-3 text-transparent hover:text-[#0A0A0A]" />
                          </button>
                          <div className="min-w-0">
                            <p className="text-sm font-medium text-[#0A0A0A] truncate">
                              {t.title}
                            </p>
                            <p className="text-[11px] text-[#666666] flex flex-wrap items-center gap-x-2 gap-y-0.5">
                              {projectName && (
                                <span className="font-mono text-[#525252]">{projectName}</span>
                              )}
                              <span
                                className={
                                  isOverdue ? 'text-[#DC2626] font-semibold' : 'font-mono'
                                }
                              >
                                {isOverdue
                                  ? `Overdue · ${t.dueDate}`
                                  : t.dueDate === todayIso
                                    ? 'Due today'
                                    : t.dueDate || 'No date'}
                              </span>
                              <span
                                className={`uppercase font-semibold ${
                                  t.priority === 'high'
                                    ? 'text-[#DC2626]'
                                    : t.priority === 'medium'
                                      ? 'text-[#D97706]'
                                      : 'text-[#666666]'
                                }`}
                              >
                                {t.priority}
                              </span>
                            </p>
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={() => void onToggleTaskTimer(t)}
                          className={`self-start sm:self-auto inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-mono font-semibold rounded border shrink-0 transition-colors ${
                            running
                              ? 'bg-[#FFF8D6] border-[#FECD04] text-[#0A0A0A]'
                              : 'bg-[#F7F7F5] border-[#E5E5E2] text-[#525252] hover:border-[#0A0A0A]'
                          }`}
                        >
                          {running ? <Pause className="w-3 h-3" /> : <Play className="w-3 h-3" />}
                          {formatDurationSeconds(elapsed)}
                        </button>
                      </div>
                    );
                  })
                )}
              </div>
            </section>
          )}

          {/* CRM Follow-ups & Activities */}
          {canSeeCrm && (
            <section className="bg-white border border-[#E5E5E2] rounded-lg p-5">
              <div className="flex items-center justify-between gap-3 pb-4 border-b border-[#EFEFEA]">
                <div className="flex items-center gap-2">
                  <CalendarClock className="w-4 h-4 text-[#0A0A0A]" />
                  <h2 className="text-base font-semibold text-[#0A0A0A]">
                    {activityBuckets.showingUpcoming
                      ? 'Upcoming CRM Follow-ups'
                      : "Today's CRM Follow-ups"}
                  </h2>
                </div>
                {allow.has('activities') && (
                  <button
                    type="button"
                    onClick={() => onNavigate('activities')}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-[#0A0A0A] hover:underline whitespace-nowrap"
                  >
                    Activities <ArrowRight className="w-3 h-3" />
                  </button>
                )}
              </div>

              <div className="mt-2 divide-y divide-[#EFEFEA]">
                {activityBuckets.displayList.length === 0 ? (
                  <div className="py-10 text-center">
                    <p className="text-sm font-medium text-[#0A0A0A]">No open CRM activities</p>
                    <p className="mt-1 text-xs text-[#666666]">
                      Schedule follow-up calls or meetings from Leads or Activities.
                    </p>
                  </div>
                ) : (
                  activityBuckets.displayList.map((act) => {
                    const isOverdue = Boolean(act.dueDate) && act.dueDate < todayIso;
                    const linkedLead = act.leadId ? leadById.get(act.leadId) : undefined;
                    const actRunning =
                      typeof act.timerStartedAtMs === 'number' && act.timerStartedAtMs > 0;
                    const elapsed = getActivityElapsedSeconds(act, nowMs);
                    return (
                      <div
                        key={act.id}
                        className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
                      >
                        <div className="flex items-start gap-3 min-w-0">
                          <button
                            type="button"
                            aria-label={`Complete activity ${act.title}`}
                            onClick={() => void onUpdateActivityStatus(act, 'done')}
                            className="mt-0.5 w-4 h-4 rounded border border-[#A3A3A3] hover:border-[#0A0A0A] hover:bg-[#FFF8D6] flex items-center justify-center shrink-0 transition-colors"
                          >
                            <Check className="w-3 h-3 text-transparent hover:text-[#0A0A0A]" />
                          </button>
                          <div className="min-w-0">
                            <p className="text-sm font-medium text-[#0A0A0A] truncate">
                              {act.title}
                            </p>
                            <p className="text-[11px] text-[#666666] flex flex-wrap items-center gap-x-2">
                              <span className="capitalize">
                                {String(act.activityType || 'activity').replace('_', ' ')}
                              </span>
                              {linkedLead && (
                                <button
                                  type="button"
                                  onClick={() => onOpenLead(linkedLead.id)}
                                  className="text-[#0A0A0A] hover:underline font-medium"
                                >
                                  {linkedLead.company || linkedLead.title}
                                </button>
                              )}
                              <span
                                className={
                                  isOverdue ? 'text-[#DC2626] font-semibold' : 'font-mono'
                                }
                              >
                                {isOverdue
                                  ? `Overdue · ${act.dueDate}`
                                  : act.dueDate === todayIso
                                    ? 'Today'
                                    : act.dueDate || 'Unscheduled'}
                              </span>
                            </p>
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={() =>
                            void (actRunning
                              ? onStopActivityTimer(act)
                              : onStartActivityTimer(act))
                          }
                          className={`self-start sm:self-auto inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-mono font-semibold rounded border shrink-0 transition-colors ${
                            actRunning
                              ? 'bg-[#FFF8D6] border-[#FECD04] text-[#0A0A0A]'
                              : 'bg-[#F7F7F5] border-[#E5E5E2] text-[#525252] hover:border-[#0A0A0A]'
                          }`}
                        >
                          {actRunning ? (
                            <Pause className="w-3 h-3" />
                          ) : (
                            <Play className="w-3 h-3" />
                          )}
                          {formatDurationSeconds(elapsed)}
                        </button>
                      </div>
                    );
                  })
                )}
              </div>
            </section>
          )}
        </div>

        {/* Secondary Column */}
        <div className="space-y-6">
          {/* Active Focus Timer */}
          <section className="bg-[#0A0A0A] text-white rounded-lg p-5">
            <div className="flex items-center gap-2 text-[#FECD04]">
              <Clock className="w-4 h-4" />
              <h2 className="text-xs font-semibold uppercase tracking-wider">Focus Session</h2>
            </div>

            {activeTimerCount === 0 ? (
              <div className="mt-3">
                <p className="text-2xl font-mono font-semibold tabular-nums">00:00:00</p>
                <p className="mt-1.5 text-xs text-neutral-400">
                  No timer running. Hit play on any task or follow-up to log live work hours.
                </p>
              </div>
            ) : (
              <div className="mt-3 space-y-3">
                {runningTask && (
                  <div className="bg-white/10 rounded-md p-3 flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-[10px] uppercase tracking-wide text-[#FECD04] font-semibold">
                        Task
                      </p>
                      <p className="text-xs font-medium truncate">{runningTask.title}</p>
                      <p className="text-sm font-mono font-semibold tabular-nums mt-0.5">
                        {formatDurationSeconds(getTaskElapsedSeconds(runningTask, nowMs))}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => void onToggleTaskTimer(runningTask)}
                      className="px-2.5 py-1.5 bg-[#FECD04] text-[#0A0A0A] text-[11px] font-semibold rounded shrink-0 hover:bg-[#E5B800]"
                    >
                      Stop
                    </button>
                  </div>
                )}

                {runningActivity && (
                  <div className="bg-white/10 rounded-md p-3 flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-[10px] uppercase tracking-wide text-[#FECD04] font-semibold">
                        Activity
                      </p>
                      <p className="text-xs font-medium truncate">{runningActivity.title}</p>
                      <p className="text-sm font-mono font-semibold tabular-nums mt-0.5">
                        {formatDurationSeconds(getActivityElapsedSeconds(runningActivity, nowMs))}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => void onStopActivityTimer(runningActivity)}
                      className="px-2.5 py-1.5 bg-[#FECD04] text-[#0A0A0A] text-[11px] font-semibold rounded shrink-0 hover:bg-[#E5B800]"
                    >
                      Stop
                    </button>
                  </div>
                )}

                {runningLead && (
                  <div className="bg-white/10 rounded-md p-3 flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-[10px] uppercase tracking-wide text-[#FECD04] font-semibold">
                        Deal
                      </p>
                      <p className="text-xs font-medium truncate">
                        {runningLead.company || runningLead.title}
                      </p>
                      <p className="text-sm font-mono font-semibold tabular-nums mt-0.5">
                        {formatDurationSeconds(getLeadElapsedSeconds(runningLead, nowMs))}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => void onStopLeadTimer(runningLead)}
                      className="px-2.5 py-1.5 bg-[#FECD04] text-[#0A0A0A] text-[11px] font-semibold rounded shrink-0 hover:bg-[#E5B800]"
                    >
                      Stop
                    </button>
                  </div>
                )}
              </div>
            )}
          </section>

          {/* Top Open Deals */}
          {canSeeCrm && hotLeads.length > 0 && (
            <section className="bg-white border border-[#E5E5E2] rounded-lg p-5">
              <div className="flex items-center justify-between pb-3 border-b border-[#EFEFEA]">
                <h2 className="text-sm font-semibold text-[#0A0A0A]">Active Deals</h2>
                {allow.has('opportunities') && (
                  <button
                    type="button"
                    onClick={() => onNavigate('opportunities')}
                    className="text-xs font-semibold text-[#0A0A0A] hover:underline"
                  >
                    Pipeline
                  </button>
                )}
              </div>
              <div className="mt-2 divide-y divide-[#EFEFEA]">
                {hotLeads.map((l) => (
                  <button
                    key={l.id}
                    type="button"
                    onClick={() => onOpenLead(l.id)}
                    className="w-full py-2.5 flex items-center justify-between gap-2 text-left hover:bg-[#F7F7F5] -mx-1 px-1 rounded transition-colors"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-[#0A0A0A] truncate">
                        {l.company || l.title}
                      </p>
                      <p className="text-[11px] text-[#666666] capitalize truncate">
                        {l.stage.replace('_', ' ')}
                      </p>
                    </div>
                    <span className="text-xs font-mono font-semibold text-[#0A0A0A] tabular-nums shrink-0">
                      {formatCurrency(l.expectedRevenue || 0, 'INR')}
                    </span>
                  </button>
                ))}
              </div>
            </section>
          )}

          {/* Unread Alerts */}
          <section className="bg-white border border-[#E5E5E2] rounded-lg p-5">
            <div className="flex items-center gap-2 pb-3 border-b border-[#EFEFEA]">
              <Bell className="w-4 h-4 text-[#0A0A0A]" />
              <h2 className="text-sm font-semibold text-[#0A0A0A]">Recent Alerts</h2>
            </div>
            {unreadAlerts.length === 0 ? (
              <p className="py-5 text-xs text-[#666666] text-center">No unread notifications.</p>
            ) : (
              <div className="mt-2 divide-y divide-[#EFEFEA]">
                {unreadAlerts.map((n) => (
                  <button
                    key={n.id}
                    type="button"
                    onClick={() => {
                      void onMarkNotificationRead(n, true);
                      if (n.linkedLeadId) onOpenLead(n.linkedLeadId);
                    }}
                    className="w-full py-2.5 text-left hover:bg-[#F7F7F5] -mx-1 px-1 rounded transition-colors"
                  >
                    <p className="text-xs font-medium text-[#0A0A0A] line-clamp-1">{n.title}</p>
                    {n.body && (
                      <p className="text-[11px] text-[#666666] line-clamp-1 mt-0.5">{n.body}</p>
                    )}
                  </button>
                ))}
              </div>
            )}
          </section>

          {/* Quick Jump */}
          {quickLinks.length > 0 && (
            <section className="bg-white border border-[#E5E5E2] rounded-lg p-5">
              <h2 className="text-sm font-semibold text-[#0A0A0A] pb-3 border-b border-[#EFEFEA]">
                Quick Jump
              </h2>
              <div className="mt-3 grid grid-cols-2 gap-2">
                {quickLinks.map(({ id, label, icon: Icon }) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => onNavigate(id)}
                    className="inline-flex items-center gap-2 px-3 py-2 text-xs font-medium text-[#0A0A0A] bg-[#F7F7F5] hover:bg-[#FFF8D6] rounded-md transition-colors text-left"
                  >
                    <Icon className="w-3.5 h-3.5 text-[#525252] shrink-0" />
                    <span className="truncate">{label}</span>
                  </button>
                ))}
              </div>
            </section>
          )}
        </div>
      </div>
    </div>
  );
}
