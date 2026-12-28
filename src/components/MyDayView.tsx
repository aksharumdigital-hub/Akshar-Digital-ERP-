import { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  AlertCircle,
  ArrowRight,
  BarChart3,
  CalendarClock,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Eye,
  Flame,
  LogIn,
  LogOut,
  Pause,
  Pencil,
  Play,
  Plus,
  RefreshCw,
  RotateCcw,
  SlidersHorizontal,
  Target,
  Trash2,
  UserPlus,
  Users,
  X,
  Zap,
} from 'lucide-react';
import {
  ATTENDANCE_STATUSES,
  buildDailyQuests,
  buildUnifiedMyDayItems,
  calculateUserGamificationStats,
  DEFAULT_MY_DAY_SHORTCUTS,
  findUnsyncedActivitiesForTasks,
  formatCurrency,
  formatDurationSeconds,
  formatHoursCompact,
  getLeadRecordType,
  getMyDaySnapshot,
  getTaskPermissionsForCaller,
  isActivityForMyDayUser,
  isTaskCheckedIn,
  normalizeMyDayShortcuts,
  reorderMyDayShortcuts,
  STAGE_LABELS,
} from '../lib/domain';
import { useLanguage } from '../lib/i18n';
import { buildMyDayOperationsSummary } from '../lib/effezientOps';
import { MyDayAssignmentsHub } from './MyDayAssignmentsHub';
import { MyDayExecutiveStrip } from './MyDayExecutiveStrip';
import type {
  AgencyTask,
  AmcContract,
  ApprovalItem,
  AttendanceRecord,
  BusinessUnit,
  CustomActivityStatus,
  FieldVisit,
  InventoryItem,
  Invoice,
  Lead,
  LeadActivityItem,
  MyDayShortcutId,
  Project,
  SalesOrder,
  ServiceTicket,
  TaskStatus,
  TeamMember,
  TimesheetEntry,
  WorkMode,
} from '../types/crm';

export interface MyDayShortcutOption {
  id: MyDayShortcutId;
  label: string;
  description: string;
  icon: typeof BarChart3;
  count?: number;
}

interface MyDayViewProps {
  currentUserUid: string;
  currentUserName: string;
  linkedMember: TeamMember | null;
  selectedUnit: 'ALL' | BusinessUnit;
  leads: Lead[];
  activities: LeadActivityItem[];
  tasks: AgencyTask[];
  unsyncedActivityCount?: number;
  attendance: AttendanceRecord[];
  timesheets: TimesheetEntry[];
  openShift: TimesheetEntry | null;
  shortcutCatalog: MyDayShortcutOption[];
  shortcuts: MyDayShortcutId[];
  onSaveShortcuts: (next: MyDayShortcutId[]) => Promise<void>;
  onCheckIn: (workMode: WorkMode) => Promise<void>;
  onCheckOut: (shift: TimesheetEntry) => Promise<void>;
  onStartTimer: (item: LeadActivityItem) => Promise<void>;
  onStopTimer: (item: LeadActivityItem) => Promise<void>;
  onUpdateActivityStatus: (item: LeadActivityItem, status: CustomActivityStatus) => Promise<void>;
  onUpdateTaskStatus: (taskId: string, status: TaskStatus) => Promise<void>;
  onCheckInTask: (task: AgencyTask) => Promise<void>;
  onCheckOutTask: (task: AgencyTask) => Promise<void>;
  onSyncActivitiesToTasks?: () => Promise<void>;
  onOpenLead: (leadId: string) => void;
  onQuickCreate: (type: 'lead' | 'opportunity') => void;
  onCreateTaskQuick?: () => void;
  onOpenTask?: (taskId: string, mode: 'view' | 'edit') => void;
  onDeleteTask?: (task: AgencyTask) => void;
  taskAccessLevel?: import('../types/crm').PermissionLevel;
  onNavigate: (section: MyDayShortcutId) => void;
  level?: number;
  levelTitle?: string;
  totalXp?: number;
  attendanceStreak?: number;
  isCrmAdmin?: boolean;
  teamMembers?: TeamMember[];
  assignableUsers?: { uid: string; name: string; email: string; role?: string }[];
  projects?: Project[];
  approvals?: ApprovalItem[];
  messages?: { ownerId: string }[];
  fieldVisits?: FieldVisit[];
  serviceTickets?: ServiceTicket[];
  amcContracts?: AmcContract[];
  inventoryItems?: InventoryItem[];
  salesOrders?: SalesOrder[];
  invoices?: Invoice[];
  onOpenOpsModule?: (section: 'field-sales' | 'field-service' | 'orders') => void;
  onOpenWorkspaceModule?: (section: 'timesheets' | 'socials') => void;
}

function getGreetingKey(hour: number): string {
  if (hour < 12) return 'greeting.morning';
  if (hour < 17) return 'greeting.afternoon';
  return 'greeting.evening';
}

export function MyDayView({
  currentUserUid,
  currentUserName,
  linkedMember,
  selectedUnit,
  leads,
  activities,
  tasks,
  unsyncedActivityCount = 0,
  attendance,
  timesheets,
  openShift,
  shortcutCatalog,
  shortcuts,
  onSaveShortcuts,
  onCheckIn,
  onCheckOut,
  onStartTimer,
  onStopTimer,
  onUpdateActivityStatus,
  onUpdateTaskStatus,
  onCheckInTask,
  onCheckOutTask,
  onSyncActivitiesToTasks,
  onOpenLead,
  onQuickCreate,
  onCreateTaskQuick,
  onOpenTask,
  onDeleteTask,
  taskAccessLevel = 'edit',
  onNavigate,
  level = 1,
  levelTitle = 'Rookie Creator',
  totalXp = 0,
  attendanceStreak = 0,
  isCrmAdmin = false,
  teamMembers = [],
  assignableUsers = [],
  projects = [],
  approvals = [],
  messages = [],
  fieldVisits = [],
  serviceTickets = [],
  amcContracts = [],
  inventoryItems = [],
  salesOrders = [],
  invoices = [],
  onOpenOpsModule,
  onOpenWorkspaceModule,
}: MyDayViewProps) {
  const { t, locale } = useLanguage();
  const [nowMs, setNowMs] = useState(() => Date.now());
  const opsSummary = useMemo(
    () =>
      buildMyDayOperationsSummary({
        fieldVisits,
        serviceTickets,
        amcContracts,
        inventoryItems,
        salesOrders,
        uid: currentUserUid,
        isAdmin: isCrmAdmin,
      }),
    [fieldVisits, serviceTickets, amcContracts, inventoryItems, salesOrders, currentUserUid, isCrmAdmin]
  );
  const hasOpsPulse =
    fieldVisits.length > 0 ||
    serviceTickets.length > 0 ||
    amcContracts.length > 0 ||
    inventoryItems.length > 0 ||
    salesOrders.length > 0;
  const [selectedScope, setSelectedScope] = useState<string>(currentUserUid);
  const [shiftWorkMode, setShiftWorkMode] = useState<WorkMode>(linkedMember?.workMode || 'office');
  const [shiftBusy, setShiftBusy] = useState(false);
  const [syncingActivities, setSyncingActivities] = useState(false);
  const [customizerOpen, setCustomizerOpen] = useState(false);

  // Always default back to the logged-in user's own My Day when signing in / switching account
  useEffect(() => {
    setSelectedScope(currentUserUid);
  }, [currentUserUid]);

  const effectiveScope = isCrmAdmin ? selectedScope : currentUserUid;
  const isAllMode = isCrmAdmin && effectiveScope === 'all';
  const isSelfView = !isAllMode && effectiveScope === currentUserUid;

  const adminUserOptions = useMemo(() => {
    if (!isCrmAdmin) return [];
    const map = new Map<string, { uid: string; memberId?: string; name: string; role?: string }>();
    for (const m of teamMembers) {
      if (!m.active) continue;
      const uid = m.linkedUserId || m.id;
      if (!uid || uid === currentUserUid) continue;
      if (!map.has(uid)) {
        map.set(uid, { uid, memberId: m.id, name: m.name, role: m.role });
      }
    }
    for (const u of assignableUsers) {
      if (!u.uid || u.uid === currentUserUid) continue;
      if (!map.has(u.uid)) {
        map.set(u.uid, { uid: u.uid, name: u.name || u.email, role: u.role });
      }
    }
    return Array.from(map.values()).sort((a, b) =>
      a.name.localeCompare(b.name, undefined, { sensitivity: 'base' })
    );
  }, [isCrmAdmin, teamMembers, assignableUsers, currentUserUid]);

  const targetMember = useMemo(() => {
    if (isSelfView) return linkedMember;
    if (isAllMode) return null;
    return (
      teamMembers.find(
        (m) => m.linkedUserId === effectiveScope || m.id === effectiveScope
      ) ?? null
    );
  }, [isSelfView, isAllMode, linkedMember, teamMembers, effectiveScope]);

  const targetUserName = useMemo(() => {
    if (isSelfView) return currentUserName;
    if (isAllMode) return 'All Users';
    return (
      targetMember?.name ||
      adminUserOptions.find((u) => u.uid === effectiveScope)?.name ||
      'Team Member'
    );
  }, [isSelfView, isAllMode, currentUserName, targetMember?.name, adminUserOptions, effectiveScope]);

  const targetWeeklyCapacityHours = useMemo(() => {
    if (isAllMode) {
      const activeMembers = teamMembers.filter((m) => m.active);
      if (activeMembers.length === 0) return 40;
      return activeMembers.reduce(
        (sum, m) => sum + (Number.isFinite(m.weeklyCapacityHours) && m.weeklyCapacityHours > 0 ? m.weeklyCapacityHours : 40),
        0
      );
    }
    return targetMember?.weeklyCapacityHours ?? 40;
  }, [isAllMode, teamMembers, targetMember?.weeklyCapacityHours]);
  const [draftShortcuts, setDraftShortcuts] = useState<MyDayShortcutId[]>(shortcuts);
  const [savingShortcuts, setSavingShortcuts] = useState(false);

  const allowedIds = useMemo(() => shortcutCatalog.map((item) => item.id), [shortcutCatalog]);
  const shortcutMap = useMemo(
    () => new Map(shortcutCatalog.map((item) => [item.id, item])),
    [shortcutCatalog]
  );
  const visibleShortcuts = useMemo(
    () =>
      normalizeMyDayShortcuts(shortcuts, allowedIds)
        .map((id) => shortcutMap.get(id))
        .filter((item): item is MyDayShortcutOption => Boolean(item)),
    [shortcuts, allowedIds, shortcutMap]
  );

  const openCustomizer = () => {
    setDraftShortcuts(normalizeMyDayShortcuts(shortcuts, allowedIds));
    setCustomizerOpen(true);
  };

  const toggleDraftShortcut = (id: MyDayShortcutId) => {
    setDraftShortcuts((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleSaveDraftShortcuts = async () => {
    setSavingShortcuts(true);
    try {
      await onSaveShortcuts(normalizeMyDayShortcuts(draftShortcuts, allowedIds));
      setCustomizerOpen(false);
    } finally {
      setSavingShortcuts(false);
    }
  };

  const todayIso = new Date().toISOString().slice(0, 10);
  const formattedDate = useMemo(
    () =>
      new Intl.DateTimeFormat(locale, {
        weekday: 'long',
        month: 'long',
        day: 'numeric',
        year: 'numeric',
      }).format(new Date()),
    [locale]
  );

  const hasRunningActivity = useMemo(
    () =>
      activities.some((a) => typeof a.timerStartedAtMs === 'number' && a.timerStartedAtMs > 0) ||
      tasks.some((task) => isTaskCheckedIn(task)),
    [activities, tasks]
  );

  const viewingOpenShift = useMemo(() => {
    if (isSelfView) return openShift;
    if (isAllMode) return null;
    const matched = timesheets.filter(
      (ts) =>
        ts.date === todayIso &&
        ts.source === 'shift' &&
        ts.status === 'open' &&
        (ts.userId === effectiveScope ||
          (Boolean(targetMember?.id) &&
            (ts.memberId === targetMember?.id || ts.userId === targetMember?.id)))
    );
    if (matched.length === 0) return null;
    return matched.sort((a, b) => (b.checkInIso || '').localeCompare(a.checkInIso || ''))[0];
  }, [isSelfView, isAllMode, openShift, timesheets, todayIso, effectiveScope, targetMember?.id]);

  useEffect(() => {
    if (!hasRunningActivity && !viewingOpenShift) return;
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [hasRunningActivity, viewingOpenShift]);

  const shiftElapsedSec = useMemo(() => {
    if (!viewingOpenShift?.checkInIso) return 0;
    const startedMs = new Date(viewingOpenShift.checkInIso).getTime();
    if (Number.isNaN(startedMs)) return 0;
    return Math.max(0, Math.floor((nowMs - startedMs) / 1000));
  }, [viewingOpenShift?.checkInIso, nowMs]);

  const runningShiftHours = viewingOpenShift ? Math.round((shiftElapsedSec / 3600) * 100) / 100 : 0;

  const handleShiftAction = async () => {
    if (!isSelfView) return;
    setShiftBusy(true);
    try {
      if (openShift) {
        await onCheckOut(openShift);
      } else {
        await onCheckIn(shiftWorkMode);
      }
    } finally {
      setShiftBusy(false);
    }
  };

  const snapshot = useMemo(
    () =>
      getMyDaySnapshot({
        leads,
        activities,
        attendance,
        timesheets,
        currentUserUid: isAllMode ? '' : effectiveScope,
        linkedMemberId: isAllMode ? null : targetMember?.id,
        weeklyCapacityHours: targetWeeklyCapacityHours,
        todayIso,
        scopeMode: isAllMode ? 'all' : 'user',
      }),
    [
      leads,
      activities,
      attendance,
      timesheets,
      isAllMode,
      effectiveScope,
      targetMember?.id,
      targetWeeklyCapacityHours,
      todayIso,
    ]
  );

  const runningActivityHours = useMemo(() => {
    let sec = 0;
    for (const a of activities) {
      if (typeof a.timerStartedAtMs === 'number' && a.timerStartedAtMs > 0) {
        const matches =
          isAllMode || isActivityForMyDayUser(a, effectiveScope, targetMember?.id);
        if (matches) {
          sec += Math.max(0, Math.floor((nowMs - a.timerStartedAtMs) / 1000));
        }
      }
    }
    return Math.round((sec / 3600) * 100) / 100;
  }, [activities, isAllMode, effectiveScope, targetMember?.id, nowMs]);

  const totalWorkedToday =
    Math.round((snapshot.totalWorkedHoursToday + runningActivityHours + runningShiftHours) * 100) / 100;
  const remainingToday = Math.max(
    0,
    Math.round((snapshot.dailyTargetHours - totalWorkedToday) * 100) / 100
  );
  const overtimeToday = Math.max(
    0,
    Math.round((totalWorkedToday - snapshot.dailyTargetHours) * 100) / 100
  );
  const targetProgressPercent =
    snapshot.dailyTargetHours > 0
      ? Math.min(100, Math.round((totalWorkedToday / snapshot.dailyTargetHours) * 100))
      : 0;

  const attendanceMeta = snapshot.todayAttendance
    ? ATTENDANCE_STATUSES.find((s) => s.id === snapshot.todayAttendance?.status)
    : null;

  const unifiedToday = useMemo(
    () =>
      buildUnifiedMyDayItems({
        activities,
        tasks,
        leads,
        currentUserUid: isAllMode ? '' : effectiveScope,
        linkedMemberId: isAllMode ? null : targetMember?.id,
        scopeMode: isAllMode ? 'all' : 'user',
        todayIso,
        nowMs,
      }),
    [activities, tasks, leads, isAllMode, effectiveScope, targetMember?.id, todayIso, nowMs]
  );

  const displayGamification = useMemo(() => {
    if (isSelfView) {
      return { level, levelTitle, totalXp, attendanceStreak };
    }
    if (isAllMode) {
      return { level: 0, levelTitle: 'All Team', totalXp: 0, attendanceStreak: 0 };
    }
    const computed = calculateUserGamificationStats({
      userUid: effectiveScope,
      userName: targetUserName,
      memberId: targetMember?.id,
      leads,
      activities,
      attendance,
      projects,
      approvals,
      messages,
      todayIso,
      nowMs,
    });
    return {
      level: computed.level,
      levelTitle: computed.levelTitle,
      totalXp: computed.totalXp,
      attendanceStreak: computed.attendanceStreak,
    };
  }, [
    isSelfView,
    isAllMode,
    level,
    levelTitle,
    totalXp,
    attendanceStreak,
    effectiveScope,
    targetUserName,
    targetMember?.id,
    leads,
    activities,
    attendance,
    projects,
    approvals,
    messages,
    todayIso,
    nowMs,
  ]);

  const dailyQuestBoard = useMemo(
    () =>
      buildDailyQuests({
        hasCheckedInToday:
          snapshot.todayShifts.length > 0 || Boolean(viewingOpenShift) || Boolean(snapshot.todayAttendance),
        activitiesCompletedToday: unifiedToday.completedCount,
        leadsCreatedToday: snapshot.todayLeadsCreated.length,
        workedHoursToday: totalWorkedToday,
        dailyTargetHours: snapshot.dailyTargetHours,
      }),
    [
      snapshot.todayShifts.length,
      snapshot.todayAttendance,
      snapshot.todayLeadsCreated.length,
      snapshot.dailyTargetHours,
      viewingOpenShift,
      unifiedToday.completedCount,
      totalWorkedToday,
    ]
  );

  const visibleUnsyncedCount = useMemo(() => {
    if (isAllMode) return unsyncedActivityCount;
    const myActs = activities.filter((a) =>
      isActivityForMyDayUser(a, effectiveScope, targetMember?.id)
    );
    return findUnsyncedActivitiesForTasks(myActs, tasks).length;
  }, [isAllMode, unsyncedActivityCount, activities, effectiveScope, targetMember?.id, tasks]);

  const handleQuestClick = (questId: 'check_in' | 'activity' | 'lead' | 'focus_hours') => {
    if (questId === 'check_in') {
      if (isSelfView && !openShift) void handleShiftAction();
      return;
    }
    if (questId === 'activity') {
      onNavigate('activities');
      return;
    }
    if (questId === 'lead') {
      onQuickCreate('lead');
      return;
    }
    onNavigate('workforce');
  };

  const handleSyncClick = async () => {
    if (!onSyncActivitiesToTasks || syncingActivities) return;
    setSyncingActivities(true);
    try {
      await onSyncActivitiesToTasks();
    } finally {
      setSyncingActivities(false);
    }
  };

  const firstName = (currentUserName || 'Team Member').trim().split(/\s+/)[0];
  const greeting = t(getGreetingKey(new Date().getHours()));

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-mono font-medium uppercase tracking-wider text-[#687080]">
            {formattedDate}
            {selectedUnit !== 'ALL' ? ` · ${selectedUnit}` : ''}
          </p>
          <h1 className="mt-1 font-display text-2xl sm:text-3xl font-semibold tracking-tight text-[#0A0A0A]">
            {isSelfView
              ? `${greeting}, ${firstName}`
              : isAllMode
                ? 'My Day · All Users'
                : `${targetUserName}'s My Day`}
          </h1>
          <p className="mt-1 text-sm text-[#687080]">
            {isSelfView
              ? 'Your daily workspace — total worked hours, daily target, tasks, leads created, and deadlines.'
              : isAllMode
                ? 'Team-wide daily overview — combined worked hours, tasks, activities, leads, and deadlines across all users.'
                : `Viewing ${targetUserName}'s assigned tasks, activities, leads created, deadlines, and worked hours.`}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {isCrmAdmin && (
            <div className="inline-flex items-center gap-1.5 px-2.5 py-1.5 bg-white border border-[#D0D5DD] rounded-md">
              <Users className="w-3.5 h-3.5 text-[#525866] shrink-0" aria-hidden="true" />
              <label htmlFor="myday-admin-scope" className="sr-only">
                View My Day for user
              </label>
              <select
                id="myday-admin-scope"
                value={effectiveScope}
                onChange={(e) => setSelectedScope(e.target.value)}
                className="text-xs font-semibold text-[#0A0A0A] bg-transparent focus:outline-none max-w-[210px]"
              >
                <option value={currentUserUid}>My Day (Me)</option>
                <option value="all">All Users (Team Overview)</option>
                {adminUserOptions.length > 0 && (
                  <optgroup label="Team Members">
                    {adminUserOptions.map((u) => (
                      <option key={u.uid} value={u.uid}>
                        {u.name}
                        {u.role ? ` — ${u.role}` : ''}
                      </option>
                    ))}
                  </optgroup>
                )}
              </select>
            </div>
          )}
          <button
            type="button"
            onClick={() => onQuickCreate('opportunity')}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-[#0A0A0A] bg-[#FECD04] hover:bg-[#E5B800] rounded-md transition-colors"
          >
            <Plus className="w-3.5 h-3.5" />
            New opportunity
          </button>
          <button
            type="button"
            onClick={() => onQuickCreate('lead')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#0A0A0A] hover:bg-[#222222] rounded-md transition-colors"
          >
            <UserPlus className="w-3.5 h-3.5" />
            New lead
          </button>
        </div>
      </div>

      {/* Connected Field, Service & Stock Pulse */}
      {hasOpsPulse && (
        <div className="bg-white border border-[#E5E5E2] rounded-xl p-3.5 sm:p-4">
          <div className="flex items-center justify-between gap-2 mb-3">
            <div className="flex items-center gap-2">
              <Activity className="w-4 h-4 text-[#0A0A0A]" aria-hidden="true" />
              <h2 className="text-xs font-semibold uppercase tracking-wider text-[#525866]">
                Field, Service &amp; Stock Pulse
              </h2>
            </div>
            <span className="text-[11px] font-mono text-[#687080]">
              {opsSummary.activeOrders} active {opsSummary.activeOrders === 1 ? 'order' : 'orders'}
            </span>
          </div>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
            <button
              type="button"
              onClick={() => onOpenOpsModule?.('field-sales')}
              className="group text-left p-3 rounded-lg bg-[#F7F7F5] border border-[#E5E5E2] hover:border-[#0A0A0A] hover:bg-white transition-all"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-medium text-[#525866]">Visits Today</span>
                <ArrowRight className="w-3.5 h-3.5 text-[#9CA3AF] group-hover:text-[#0A0A0A] transition-colors" />
              </div>
              <p className="mt-1 font-display text-xl font-semibold text-[#0A0A0A] tabular-nums">
                {opsSummary.visitsToday}
              </p>
              <p className="text-[11px] text-[#687080]">Open Field Sales</p>
            </button>

            <button
              type="button"
              onClick={() => onOpenOpsModule?.('field-service')}
              className="group text-left p-3 rounded-lg bg-[#F7F7F5] border border-[#E5E5E2] hover:border-[#0A0A0A] hover:bg-white transition-all"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-medium text-[#525866]">Service Tickets</span>
                <ArrowRight className="w-3.5 h-3.5 text-[#9CA3AF] group-hover:text-[#0A0A0A] transition-colors" />
              </div>
              <p className="mt-1 font-display text-xl font-semibold text-[#0A0A0A] tabular-nums">
                {opsSummary.openTickets}
              </p>
              <p className={`text-[11px] ${opsSummary.overdueTickets > 0 ? 'text-[#B91C1C] font-semibold' : 'text-[#687080]'}`}>
                {opsSummary.overdueTickets > 0 ? `${opsSummary.overdueTickets} SLA overdue` : 'Within SLA'}
              </p>
            </button>

            <button
              type="button"
              onClick={() => onOpenOpsModule?.('field-service')}
              className="group text-left p-3 rounded-lg bg-[#F7F7F5] border border-[#E5E5E2] hover:border-[#0A0A0A] hover:bg-white transition-all"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-medium text-[#525866]">AMC Renewing (30d)</span>
                <ArrowRight className="w-3.5 h-3.5 text-[#9CA3AF] group-hover:text-[#0A0A0A] transition-colors" />
              </div>
              <p className="mt-1 font-display text-xl font-semibold text-[#0A0A0A] tabular-nums">
                {opsSummary.amcRenewingSoon}
              </p>
              <p className={`text-[11px] ${opsSummary.amcRenewingSoon > 0 ? 'text-[#B45309] font-medium' : 'text-[#687080]'}`}>
                {opsSummary.amcRenewingSoon > 0 ? 'Follow up renewal' : 'All AMCs healthy'}
              </p>
            </button>

            <button
              type="button"
              onClick={() => onOpenOpsModule?.('orders')}
              className="group text-left p-3 rounded-lg bg-[#F7F7F5] border border-[#E5E5E2] hover:border-[#0A0A0A] hover:bg-white transition-all"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-medium text-[#525866]">Low Stock Alerts</span>
                <ArrowRight className="w-3.5 h-3.5 text-[#9CA3AF] group-hover:text-[#0A0A0A] transition-colors" />
              </div>
              <p className="mt-1 font-display text-xl font-semibold text-[#0A0A0A] tabular-nums">
                {opsSummary.lowStockAlerts}
              </p>
              <p className={`text-[11px] ${opsSummary.lowStockAlerts > 0 ? 'text-[#B91C1C] font-medium' : 'text-[#687080]'}`}>
                {opsSummary.lowStockAlerts > 0 ? 'Review SKUs to reorder' : 'Stock levels healthy'}
              </p>
            </button>
          </div>
        </div>
      )}

      {/* Admin Viewing Indicator Banner */}
      {isCrmAdmin && !isSelfView && (
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-2.5 bg-[#FFF8D6] border border-[#FECD04]/70 rounded-lg text-xs text-[#0A0A0A]">
          <div className="flex items-center gap-2">
            <Users className="w-4 h-4 text-[#8A6D00] shrink-0" aria-hidden="true" />
            <span>
              {isAllMode ? (
                <>
                  Showing <strong>All Users&apos; My Day</strong> data combined across your team.
                </>
              ) : (
                <>
                  Inspecting <strong>{targetUserName}&apos;s My Day</strong>. Personal check-in controls are hidden.
                </>
              )}
            </span>
          </div>
          <button
            type="button"
            onClick={() => setSelectedScope(currentUserUid)}
            className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold bg-[#0A0A0A] text-[#FECD04] hover:bg-[#222222] rounded transition-colors whitespace-nowrap"
          >
            <RotateCcw className="w-3 h-3" />
            Back to my My Day
          </button>
        </div>
      )}

      {/* Total Worked Hours, Multi Check-In/Out & Daily Target Banner */}
      <section className="animate-card-rise bg-[#0A0A0A] text-white rounded-2xl p-6 sm:p-7 space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs font-mono uppercase tracking-wider">
              <Clock className="w-3.5 h-3.5 text-[#FECD04]" aria-hidden="true" />
              <span className="text-[#A3A3A3]">
                {isAllMode ? "Team's Shift Today" : isSelfView ? "Today's Shift" : `${targetUserName}'s Shift`}
              </span>
              {!isAllMode && (
                <>
                  <span className="text-[#404040]">·</span>
                  <span className="inline-flex items-center gap-1 text-[#FECD04]">
                    <Zap className="w-3 h-3" aria-hidden="true" />
                    Lv.{displayGamification.level} {displayGamification.levelTitle}
                  </span>
                </>
              )}
              {!isAllMode && displayGamification.attendanceStreak > 0 && (
                <>
                  <span className="text-[#404040]">·</span>
                  <span className="inline-flex items-center gap-1 text-[#FB923C] tabular-nums">
                    <Flame className="w-3 h-3 animate-streak-flicker" aria-hidden="true" />
                    {displayGamification.attendanceStreak}d streak
                  </span>
                </>
              )}
              <span className="text-[#404040]">·</span>
              {viewingOpenShift ? (
                <span className="text-[#86EFAC] tabular-nums">
                  Session #{Math.max(1, snapshot.todayShifts.length)} ({formatDurationSeconds(shiftElapsedSec)})
                </span>
              ) : (
                <span className="text-[#D4D4D4]">
                  {snapshot.todayShifts.length > 0
                    ? `${snapshot.todayShifts.length} session${snapshot.todayShifts.length === 1 ? '' : 's'} today`
                    : isAllMode
                      ? 'No shifts logged today'
                      : 'Not checked in'}
                </span>
              )}
              {attendanceMeta && (
                <>
                  <span className="text-[#404040]">·</span>
                  <span className="text-[#FECD04]">{attendanceMeta.label}</span>
                </>
              )}
              <span className="text-[#404040]">·</span>
              {overtimeToday > 0 ? (
                <span className="text-[#86EFAC] tabular-nums">+{formatHoursCompact(overtimeToday)} overtime</span>
              ) : remainingToday === 0 ? (
                <span className="text-[#86EFAC]">Daily target met</span>
              ) : (
                <span className="text-[#C4C4C4] tabular-nums">{formatHoursCompact(remainingToday)} left</span>
              )}
            </div>

            <div className="flex flex-wrap items-baseline gap-2.5">
              <p className="font-mono text-3xl sm:text-4xl font-semibold text-[#FECD04] tabular-nums">
                {formatHoursCompact(totalWorkedToday)}
              </p>
              <p className="text-sm text-[#C4C4C4] tabular-nums">
                worked of{' '}
                <span className="font-mono font-semibold text-white">
                  {formatHoursCompact(snapshot.dailyTargetHours)}
                </span>{' '}
                required today
              </p>
            </div>
            <p className="text-xs text-[#A3A3A3] leading-relaxed tabular-nums">
              {isSelfView
                ? openShift
                  ? `Checked in at ${openShift.checkInTime} (${openShift.workMode}) · Check out manually anytime`
                  : `Weekly target ${formatHoursCompact(snapshot.weeklyTargetHours)}/week · Multiple check-ins supported · Check out manually anytime`
                : viewingOpenShift
                  ? `${targetUserName} is currently checked in since ${viewingOpenShift.checkInTime} (${viewingOpenShift.workMode})`
                  : isAllMode
                    ? `Combined daily target across active team members (${formatHoursCompact(snapshot.weeklyTargetHours)}/week)`
                    : `Weekly target ${formatHoursCompact(snapshot.weeklyTargetHours)}/week · ${snapshot.todayShifts.length} shift session${snapshot.todayShifts.length === 1 ? '' : 's'} today`}
              {runningActivityHours > 0 ? ' · Includes live activity timer' : ''}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {isSelfView && !openShift && (
              <select
                value={shiftWorkMode}
                onChange={(e) => setShiftWorkMode(e.target.value as WorkMode)}
                aria-label="Work mode for check-in"
                className="px-3 py-2.5 text-xs font-semibold text-white bg-[#1A1A1A] border border-[#333333] rounded-lg focus:outline-none focus:border-[#FECD04]"
              >
                <option value="office">Office</option>
                <option value="remote">Remote</option>
                <option value="hybrid">Hybrid</option>
              </select>
            )}
            {isSelfView && (
              <button
                type="button"
                disabled={shiftBusy}
                onClick={() => void handleShiftAction()}
                className={`inline-flex items-center gap-1.5 px-4 py-2.5 text-xs font-semibold rounded-lg transition-colors disabled:opacity-60 ${
                  openShift
                    ? 'bg-[#DC2626] text-white hover:bg-[#B91C1C]'
                    : 'bg-[#FECD04] text-[#0A0A0A] hover:bg-[#E5B800]'
                }`}
              >
                {openShift ? <LogOut className="w-3.5 h-3.5" /> : <LogIn className="w-3.5 h-3.5" />}
                {shiftBusy
                  ? 'Saving...'
                  : openShift
                    ? `Check Out (${formatDurationSeconds(shiftElapsedSec)})`
                    : snapshot.todayShifts.length > 0
                      ? 'Check In Again'
                      : 'Check In'}
              </button>
            )}
            <button
              type="button"
              onClick={() => onNavigate('workforce')}
              className="inline-flex items-center gap-1.5 px-3.5 py-2.5 text-xs font-medium text-[#D4D4D4] border border-[#2F2F2F] hover:text-white hover:border-[#525252] rounded-lg transition-colors whitespace-nowrap"
            >
              Timesheets &amp; HRMS
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        <div className="space-y-1.5">
          <div className="h-2 bg-[#262626] rounded-full overflow-hidden">
            <div
              className="h-full bg-[#FECD04] rounded-full transition-all duration-500 xp-bar-shimmer"
              style={{ width: `${targetProgressPercent}%` }}
            />
          </div>
          <div className="flex items-center justify-between text-[11px] font-mono text-[#A3A3A3] tabular-nums">
            <span>{targetProgressPercent}% of daily target</span>
            <span>
              {!isAllMode ? `${displayGamification.totalXp.toLocaleString()} XP · ` : ''}
              {formatHoursCompact(snapshot.dailyTargetHours)}/day ·{' '}
              {formatHoursCompact(snapshot.weeklyTargetHours)}/wk
            </span>
          </div>
        </div>
      </section>

      {/* Creative Agency Executive Command Center */}
      <MyDayExecutiveStrip
        targetUserUid={effectiveScope}
        targetMemberId={targetMember?.id}
        targetUserName={targetUserName}
        isAllMode={isAllMode}
        weeklyCapacityHours={targetWeeklyCapacityHours}
        todayIso={todayIso}
        nowMs={nowMs}
        tasks={tasks}
        activities={activities}
        leads={leads}
        projects={projects}
        approvals={approvals}
        invoices={invoices}
        salesOrders={salesOrders}
        serviceTickets={serviceTickets}
        fieldVisits={fieldVisits}
        timesheets={timesheets}
        onQuickCreate={onQuickCreate}
        onCreateTaskQuick={onCreateTaskQuick}
        onOpenLead={onOpenLead}
        onOpenTask={onOpenTask}
        onNavigate={onNavigate}
        onOpenOpsModule={onOpenOpsModule}
        onOpenWorkspaceModule={onOpenWorkspaceModule}
      />

      {/* Complete Assignments Hub — Everything Assigned with Progress, Pending & Completed */}
      <MyDayAssignmentsHub
        currentUserUid={currentUserUid}
        targetUserUid={effectiveScope}
        targetMemberId={targetMember?.id}
        targetUserName={targetUserName}
        isAllMode={isAllMode}
        isSelfView={isSelfView}
        isCrmAdmin={isCrmAdmin}
        taskAccessLevel={taskAccessLevel}
        todayIso={todayIso}
        nowMs={nowMs}
        tasks={tasks}
        activities={activities}
        leads={leads}
        projects={projects}
        serviceTickets={serviceTickets}
        fieldVisits={fieldVisits}
        approvals={approvals}
        salesOrders={salesOrders}
        unsyncedCount={visibleUnsyncedCount}
        syncingActivities={syncingActivities}
        onSyncActivitiesToTasks={onSyncActivitiesToTasks ? handleSyncClick : undefined}
        onCreateTaskQuick={onCreateTaskQuick}
        onUpdateTaskStatus={onUpdateTaskStatus}
        onUpdateActivityStatus={onUpdateActivityStatus}
        onStartTimer={onStartTimer}
        onStopTimer={onStopTimer}
        onCheckInTask={onCheckInTask}
        onCheckOutTask={onCheckOutTask}
        onOpenLead={onOpenLead}
        onOpenTask={onOpenTask}
        onDeleteTask={onDeleteTask}
        onNavigate={onNavigate}
        onOpenOpsModule={onOpenOpsModule}
      />

      {/* Today's Quests & XP Progress */}
      <section className="animate-card-rise bg-white border border-[#E5E5E2] rounded-xl p-4 sm:p-5 space-y-3.5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="w-8 h-8 rounded-lg bg-[#0A0A0A] text-[#FECD04] flex items-center justify-center shrink-0">
              <Target className="w-4 h-4" aria-hidden="true" />
            </span>
            <div>
              <h2 className="text-sm font-semibold text-[#0A0A0A]">
                Today&apos;s Quests
              </h2>
              <p className="text-xs text-[#687080] tabular-nums">
                {dailyQuestBoard.completedCount}/{dailyQuestBoard.totalCount} complete · +
                {dailyQuestBoard.earnedQuestXp} of +{dailyQuestBoard.totalQuestXp} XP earned today
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('rewards')}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#0A0A0A] bg-[#F7F7F5] border border-[#D0D5DD] hover:bg-[#FECD04]/30 hover:border-[#FECD04] rounded-md transition-colors"
          >
            <Zap className="w-3.5 h-3.5 text-[#8A6D00]" />
            Rewards Hub
            <ArrowRight className="w-3 h-3" />
          </button>
        </div>

        <div className="h-1.5 bg-[#EFEFEB] rounded-full overflow-hidden">
          <div
            className="h-full bg-[#0A0A0A] rounded-full transition-all duration-500 xp-bar-shimmer"
            style={{
              width: `${Math.round(
                (dailyQuestBoard.completedCount / Math.max(1, dailyQuestBoard.totalCount)) * 100
              )}%`,
            }}
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
          {dailyQuestBoard.quests.map((quest) => {
            const pct = Math.min(100, Math.round((quest.progress / Math.max(1, quest.target)) * 100));
            return (
              <button
                key={quest.id}
                type="button"
                onClick={() => handleQuestClick(quest.id)}
                className={`group text-left rounded-lg border p-3 transition-all duration-200 hover:-translate-y-0.5 ${
                  quest.completed
                    ? 'bg-[#F0FDF4] border-[#86EFAC]'
                    : 'bg-[#FAF9F6] border-[#E5E5E2] hover:border-[#0A0A0A]/40 hover:bg-white'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    {quest.completed ? (
                      <CheckCircle2
                        className="w-4 h-4 text-[#15803D] shrink-0 animate-badge-pop"
                        aria-hidden="true"
                      />
                    ) : (
                      <span className="w-4 h-4 rounded-full border-2 border-[#C4C4C4] group-hover:border-[#0A0A0A] shrink-0 transition-colors" />
                    )}
                    <p
                      className={`text-xs font-semibold truncate ${
                        quest.completed ? 'text-[#15803D]' : 'text-[#0A0A0A]'
                      }`}
                    >
                      {quest.title}
                    </p>
                  </div>
                  <span
                    className={`font-mono text-[10px] font-bold shrink-0 tabular-nums ${
                      quest.completed ? 'text-[#15803D]' : 'text-[#8A6D00]'
                    }`}
                  >
                    +{quest.xpReward} XP
                  </span>
                </div>
                <p className="mt-1 pl-6 text-[11px] text-[#687080]">{quest.description}</p>
                <div className="mt-2 pl-6 flex items-center gap-2">
                  <div className="flex-1 h-1 bg-[#E5E5E2] rounded-full overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-500 ${
                        quest.completed ? 'bg-[#15803D]' : 'bg-[#FECD04]'
                      }`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                  <span className="font-mono text-[10px] text-[#687080] tabular-nums shrink-0">
                    {quest.progress}/{quest.target}
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Customizable Per-User Module Shortcuts */}
      <section className="bg-white border border-[#E5E5E2] rounded-xl p-4 sm:p-5 space-y-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-semibold text-[#0A0A0A]">{t('myday.quickShortcuts')}</h2>
            <p className="text-xs text-[#687080]">
              Quick-launch shortcuts customized for your account ({visibleShortcuts.length} of{' '}
              {shortcutCatalog.length} modules pinned)
            </p>
          </div>
          {isSelfView && (
            <button
              type="button"
              onClick={openCustomizer}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#0A0A0A] bg-[#F7F7F5] border border-[#D0D5DD] hover:bg-[#FECD04]/30 hover:border-[#FECD04] rounded-md transition-colors"
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              {t('action.customize')}
            </button>
          )}
        </div>

        {visibleShortcuts.length === 0 ? (
          <div className="py-5 text-center border border-dashed border-[#D0D5DD] rounded-lg bg-[#FAF9F6]">
            <p className="text-sm font-medium text-[#0A0A0A]">No shortcuts pinned yet</p>
            <p className="text-xs text-[#687080] mt-1">
              Choose which modules appear on your personal My Day dashboard.
            </p>
            <button
              type="button"
              onClick={openCustomizer}
              className="mt-3 inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-[#0A0A0A] text-[#FECD04] rounded-md hover:bg-[#222222]"
            >
              <Plus className="w-3.5 h-3.5" />
              Add shortcuts
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6 gap-2.5">
            {visibleShortcuts.map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onNavigate(item.id)}
                  className="group flex items-center justify-between gap-2 p-3 text-left bg-[#FAF9F6] border border-[#E5E5E2] hover:bg-[#0A0A0A] hover:border-[#0A0A0A] rounded-lg transition-colors"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="w-8 h-8 rounded-md bg-white border border-[#E5E5E2] group-hover:bg-[#FECD04] group-hover:border-[#FECD04] flex items-center justify-center shrink-0 transition-colors">
                      <Icon className="w-4 h-4 text-[#0A0A0A]" aria-hidden="true" />
                    </span>
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-[#0A0A0A] group-hover:text-white truncate">
                        {item.label}
                      </p>
                      {typeof item.count === 'number' &&
                        (item.id !== 'notifications' || item.count > 0) && (
                          <p className="text-[11px] font-mono text-[#687080] group-hover:text-[#FECD04] tabular-nums">
                            {item.count}
                          </p>
                        )}
                    </div>
                  </div>
                  <ArrowRight className="w-3.5 h-3.5 text-[#A3A3A3] group-hover:text-[#FECD04] shrink-0 transition-colors" />
                </button>
              );
            })}
          </div>
        )}
      </section>

      {/* 4 Core My Day KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="bg-white border border-[#E5E5E2] rounded-xl p-5 hover:border-[#0A0A0A]/25 transition-colors">
          <div className="flex items-center justify-between text-xs font-medium text-[#687080]">
            <span>{t('myday.workedHours')}</span>
            <Clock className="w-4 h-4 text-[#8A6D00]" />
          </div>
          <p className="mt-2.5 font-mono text-2xl font-semibold text-[#0A0A0A] tabular-nums">
            {formatHoursCompact(totalWorkedToday)}
          </p>
          <p className="mt-1.5 text-xs text-[#687080] tabular-nums">
            {t('myday.target')} {formatHoursCompact(snapshot.dailyTargetHours)}/day ·{' '}
            {overtimeToday > 0
              ? `+${formatHoursCompact(overtimeToday)} ${t('myday.overtime')}`
              : remainingToday === 0
                ? t('myday.targetMet')
                : `${formatHoursCompact(remainingToday)} ${t('myday.left')}`}
          </p>
        </div>

        <div className="bg-white border border-[#E5E5E2] rounded-xl p-5 hover:border-[#0A0A0A]/25 transition-colors">
          <div className="flex items-center justify-between text-xs font-medium text-[#687080]">
            <span>{t('myday.todayTasksActivities')}</span>
            <Check className="w-4 h-4 text-[#15803D]" />
          </div>
          <p className="mt-2.5 font-mono text-2xl font-semibold text-[#0A0A0A] tabular-nums">
            {unifiedToday.openCount}
          </p>
          <p className="mt-1.5 text-xs text-[#687080] tabular-nums">
            {unifiedToday.completedCount} {t('myday.completed')} · {unifiedToday.totalCount} {t('myday.totalScheduled')}
          </p>
        </div>

        <div className="bg-white border border-[#E5E5E2] rounded-xl p-5 hover:border-[#0A0A0A]/25 transition-colors">
          <div className="flex items-center justify-between text-xs font-medium text-[#687080]">
            <span>{t('myday.leadsCreatedToday')}</span>
            <UserPlus className="w-4 h-4 text-[#0A0A0A]" />
          </div>
          <p className="mt-2.5 font-mono text-2xl font-semibold text-[#0A0A0A] tabular-nums">
            {snapshot.todayLeadsCreated.length}
          </p>
          <p className="mt-1.5 text-xs text-[#687080] tabular-nums">
            {formatCurrency(snapshot.todayLeadsValue, 'INR')} {t('myday.estimatedValue')}
          </p>
        </div>

        <div className="bg-white border border-[#E5E5E2] rounded-xl p-5 hover:border-[#0A0A0A]/25 transition-colors">
          <div className="flex items-center justify-between text-xs font-medium text-[#687080]">
            <span>{t('myday.todayDeadlines')}</span>
            <CalendarClock className="w-4 h-4 text-[#DC2626]" />
          </div>
          <p className="mt-2.5 font-mono text-2xl font-semibold text-[#0A0A0A] tabular-nums">
            {snapshot.todayDeadlines.length}
          </p>
          <p className="mt-1.5 text-xs text-[#687080] tabular-nums">
            {snapshot.overdueDeadlines.length > 0 ? (
              <span className="text-[#DC2626] font-medium">
                {snapshot.overdueDeadlines.length} overdue requiring action
              </span>
            ) : (
              'No overdue items'
            )}
          </p>
        </div>
      </div>

      {/* Main 2x2 Actionable Panels */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Panel 1: Unified Today's Tasks & Activities */}
        <section className="bg-white border border-[#E5E5E2] rounded-lg flex flex-col">
          <div className="px-5 py-4 border-b border-[#E5E5E2] flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold text-[#0A0A0A]">
                {t('myday.todayTasksActivities')}
              </h2>
              <p className="text-xs text-[#687080] mt-0.5">
                {t('myday.todayTasksActivitiesSub')}
              </p>
            </div>
            <div className="flex items-center gap-2">
              {onCreateTaskQuick && (
                <button
                  type="button"
                  onClick={onCreateTaskQuick}
                  className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold bg-[#0A0A0A] hover:bg-[#222222] text-[#FECD04] rounded transition-colors"
                >
                  <Plus className="w-3 h-3" />
                  Task
                </button>
              )}
              {onSyncActivitiesToTasks && visibleUnsyncedCount > 0 && (
                <button
                  type="button"
                  disabled={syncingActivities}
                  onClick={() => void handleSyncClick()}
                  className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold bg-[#FECD04] hover:bg-[#E5B800] text-[#0A0A0A] rounded transition-colors disabled:opacity-60"
                >
                  <RefreshCw className={`w-3 h-3 ${syncingActivities ? 'animate-spin' : ''}`} />
                  {t('action.sync')} ({visibleUnsyncedCount})
                </button>
              )}
              <button
                type="button"
                onClick={() => onNavigate('tasks')}
                className="text-xs font-medium text-[#525866] hover:text-[#0A0A0A] inline-flex items-center gap-1 whitespace-nowrap"
              >
                {t('section.tasks')}
                <ArrowRight className="w-3 h-3" />
              </button>
              <button
                type="button"
                onClick={() => onNavigate('activities')}
                className="text-xs font-medium text-[#525866] hover:text-[#0A0A0A] inline-flex items-center gap-1 whitespace-nowrap"
              >
                {t('section.activitiesShort')}
                <ArrowRight className="w-3 h-3" />
              </button>
            </div>
          </div>
          <div className="p-5 flex-1">
            {unifiedToday.items.length === 0 ? (
              <div className="py-8 text-center">
                <p className="text-sm font-medium text-[#0A0A0A]">{t('myday.clearSchedule')}</p>
                <p className="text-xs text-[#687080] mt-1">
                  {t('myday.clearScheduleSub')}
                </p>
              </div>
            ) : (
              <ul className="divide-y divide-[#F0F1F4]">
                {unifiedToday.items.slice(0, 10).map((item) => {
                  const fullActivity = item.activityId
                    ? activities.find((a) => a.id === item.activityId)
                    : undefined;
                  const fullTask = item.taskId
                    ? tasks.find((tk) => tk.id === item.taskId)
                    : undefined;
                  const isDone = item.status === 'done';
                  const actRunning = Boolean(
                    fullActivity?.timerStartedAtMs && fullActivity.timerStartedAtMs > 0
                  );
                  const taskLive = fullTask ? isTaskCheckedIn(fullTask) : false;

                  const badgeLabel =
                    item.kind === 'synced'
                      ? t('myday.badge.synced')
                      : item.kind === 'activity'
                        ? t('myday.badge.activity')
                        : t('myday.badge.task');
                    const kindTone =
                      item.kind === 'synced'
                        ? 'text-[#15803D]'
                        : item.kind === 'activity'
                          ? 'text-[#8A6D00]'
                          : 'text-[#687080]';

                  const handleToggleDone = () => {
                    if (fullActivity) {
                      void onUpdateActivityStatus(fullActivity, isDone ? 'todo' : 'done');
                    } else if (fullTask) {
                      void onUpdateTaskStatus(fullTask.id, isDone ? 'todo' : 'done');
                    }
                  };

                  return (
                    <li key={item.key} className="py-3 flex items-start justify-between gap-3">
                      <div className="flex items-start gap-2.5 min-w-0">
                        <button
                          type="button"
                          onClick={handleToggleDone}
                          aria-label={isDone ? `Mark ${item.title} pending` : `Mark ${item.title} done`}
                          className={`mt-0.5 w-4 h-4 rounded border flex items-center justify-center shrink-0 transition-colors ${
                            isDone
                              ? 'bg-[#15803D] border-[#15803D] text-white'
                              : 'border-[#C4C4C4] hover:border-[#0A0A0A]'
                          }`}
                        >
                          {isDone && <Check className="w-3 h-3" />}
                        </button>
                        <div className="min-w-0">
                          {item.leadId ? (
                            <button
                              type="button"
                              onClick={() => onOpenLead(item.leadId)}
                              className={`text-sm font-medium text-left truncate block max-w-full hover:underline ${
                                isDone ? 'line-through text-[#687080]' : 'text-[#0A0A0A]'
                              }`}
                            >
                              {item.title}
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => onNavigate('tasks')}
                              className={`text-sm font-medium text-left truncate block max-w-full hover:underline ${
                                isDone ? 'line-through text-[#687080]' : 'text-[#0A0A0A]'
                              }`}
                            >
                              {item.title}
                            </button>
                          )}
                          <p className="text-xs text-[#687080] truncate mt-0.5">
                            <span className={`font-medium ${kindTone}`}>{badgeLabel}</span>
                            {' · '}
                            {item.subtitle}
                            {item.isOverdue && (
                              <span className="ml-1.5 text-[#DC2626] font-medium">
                                · Overdue ({item.dueDate})
                              </span>
                            )}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <span className="font-mono text-[11px] text-[#525866] tabular-nums mr-0.5">
                          {formatDurationSeconds(item.elapsedSeconds)}
                        </span>
                        {!isDone && fullActivity ? (
                          <button
                            type="button"
                            onClick={() =>
                              void (actRunning
                                ? onStopTimer(fullActivity)
                                : onStartTimer(fullActivity))
                            }
                            className={`inline-flex items-center gap-1 px-2 py-1 text-[11px] font-semibold rounded transition-colors ${
                              actRunning
                                ? 'bg-[#FECD04] text-[#0A0A0A] hover:bg-[#E5B800]'
                                : 'bg-[#F7F7F5] text-[#0A0A0A] border border-[#D0D5DD] hover:bg-[#EFEFEB]'
                            }`}
                          >
                            {actRunning ? <Pause className="w-3 h-3" /> : <Play className="w-3 h-3" />}
                            {actRunning ? t('action.stop') : t('action.start')}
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
                            {taskLive ? t('action.checkOut') : t('action.checkIn')}
                          </button>
                        ) : null}
                        {fullTask && (() => {
                          const taskPerms = getTaskPermissionsForCaller(fullTask, {
                            uid: currentUserUid,
                            isCrmAdmin,
                            accessLevel: taskAccessLevel,
                          });
                          return (
                            <div className="inline-flex items-center gap-0.5">
                              {onOpenTask && (
                                <button
                                  type="button"
                                  onClick={() => onOpenTask(fullTask.id, 'view')}
                                  title="View task details"
                                  aria-label={`View ${fullTask.title}`}
                                  className="p-1 text-[#687080] hover:text-[#0A0A0A] rounded hover:bg-[#F2F2EE]"
                                >
                                  <Eye className="w-3.5 h-3.5" />
                                </button>
                              )}
                              {onOpenTask && taskPerms.canEdit && (
                                <button
                                  type="button"
                                  onClick={() => onOpenTask(fullTask.id, 'edit')}
                                  title="Edit task"
                                  aria-label={`Edit ${fullTask.title}`}
                                  className="p-1 text-[#687080] hover:text-[#0A0A0A] rounded hover:bg-[#F2F2EE]"
                                >
                                  <Pencil className="w-3.5 h-3.5" />
                                </button>
                              )}
                              {onDeleteTask && taskPerms.canDelete && (
                                <button
                                  type="button"
                                  onClick={() => onDeleteTask(fullTask)}
                                  title="Delete task"
                                  aria-label={`Delete ${fullTask.title}`}
                                  className="p-1 text-[#687080] hover:text-[#B91C1C] rounded hover:bg-[#FEF2F2]"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </div>
                          );
                        })()}
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </section>

        {/* Panel 2: Today's Leads Created */}
        <section className="bg-white border border-[#E5E5E2] rounded-lg flex flex-col">
          <div className="px-5 py-4 border-b border-[#E5E5E2] flex items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-semibold text-[#0A0A0A]">{t('myday.todayLeadsCreated')}</h2>
              <p className="text-xs text-[#687080] mt-0.5">
                New CRM leads and opportunities added on {todayIso}
              </p>
            </div>
            <button
              type="button"
              onClick={() => onQuickCreate('lead')}
              className="text-xs font-semibold text-[#0A0A0A] bg-[#FECD04] hover:bg-[#E5B800] px-2.5 py-1 rounded inline-flex items-center gap-1 whitespace-nowrap"
            >
              <Plus className="w-3 h-3" />
              {t('action.addLead')}
            </button>
          </div>
          <div className="p-5 flex-1">
            {snapshot.todayLeadsCreated.length === 0 ? (
              <div className="py-8 text-center">
                <p className="text-sm font-medium text-[#0A0A0A]">{t('myday.noLeadsToday')}</p>
                <p className="text-xs text-[#687080] mt-1">
                  Add a new prospect to start outreach and track conversion.
                </p>
              </div>
            ) : (
              <ul className="divide-y divide-[#F0F1F4]">
                {snapshot.todayLeadsCreated.map((lead) => (
                  <li key={lead.id} className="py-3 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <button
                        type="button"
                        onClick={() => onOpenLead(lead.id)}
                        className="text-sm font-semibold text-[#0A0A0A] hover:underline truncate block text-left"
                      >
                        {lead.company}
                      </button>
                      <p className="text-xs text-[#687080] truncate mt-0.5">
                        {lead.leadCode ? `${lead.leadCode} · ` : ''}
                        {lead.contactName} · {getLeadRecordType(lead) === 'lead' ? 'Lead' : STAGE_LABELS[lead.stage]}
                      </p>
                    </div>
                    <div className="text-right shrink-0">
                      <p className="font-mono text-xs font-semibold text-[#0A0A0A] tabular-nums">
                        {formatCurrency(lead.expectedRevenue, 'INR')}
                      </p>
                      <p className="text-[11px] text-[#687080]">{lead.leadOwner || 'Unassigned'}</p>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>

        {/* Panel 3: Today's Deadlines (+ Overdue Alert) */}
        <section className="bg-white border border-[#E5E5E2] rounded-lg flex flex-col">
          <div className="px-5 py-4 border-b border-[#E5E5E2] flex items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-semibold text-[#0A0A0A]">{t('myday.todayDeadlines')}</h2>
              <p className="text-xs text-[#687080] mt-0.5">
                Deals closing and activities due on {todayIso}
              </p>
            </div>
            {snapshot.overdueDeadlines.length > 0 && (
              <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#DC2626]">
                <AlertCircle className="w-3.5 h-3.5" />
                {snapshot.overdueDeadlines.length} overdue
              </span>
            )}
          </div>
          <div className="p-5 flex-1 space-y-4">
            {snapshot.todayDeadlines.length === 0 && snapshot.overdueDeadlines.length === 0 ? (
              <div className="py-8 text-center">
                <p className="text-sm font-medium text-[#0A0A0A]">{t('myday.noDeadlinesToday')}</p>
                <p className="text-xs text-[#687080] mt-1">
                  Set expected close dates on deals or due dates on activities to track them here.
                </p>
              </div>
            ) : (
              <>
                {snapshot.todayDeadlines.length > 0 && (
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-[#687080] mb-2">
                      Due Today ({snapshot.todayDeadlines.length})
                    </p>
                    <ul className="divide-y divide-[#F0F1F4]">
                      {snapshot.todayDeadlines.map((d) => (
                        <li key={d.id} className="py-2.5 flex items-center justify-between gap-3">
                          <div className="min-w-0">
                            <button
                              type="button"
                              onClick={() => onOpenLead(d.leadId)}
                              className="text-sm font-medium text-[#0A0A0A] hover:underline truncate block text-left"
                            >
                              {d.title}
                            </button>
                            <p className="text-xs text-[#687080] truncate">{d.subtitle}</p>
                          </div>
                          <div className="text-right shrink-0">
                            <span className="text-xs font-medium text-[#8A6D00]">
                              {d.statusLabel}
                            </span>
                            {typeof d.value === 'number' && (
                              <p className="font-mono text-[11px] text-[#0A0A0A] mt-0.5 tabular-nums">
                                {formatCurrency(d.value, 'INR')}
                              </p>
                            )}
                          </div>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {snapshot.overdueDeadlines.length > 0 && (
                  <div className="pt-2 border-t border-[#F0F1F4]">
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-[#DC2626] mb-2">
                      Overdue ({snapshot.overdueDeadlines.length})
                    </p>
                    <ul className="divide-y divide-[#F0F1F4]">
                      {snapshot.overdueDeadlines.slice(0, 5).map((d) => (
                        <li key={d.id} className="py-2.5 flex items-center justify-between gap-3">
                          <div className="min-w-0">
                            <button
                              type="button"
                              onClick={() => onOpenLead(d.leadId)}
                              className="text-sm font-medium text-[#0A0A0A] hover:underline truncate block text-left"
                            >
                              {d.title}
                            </button>
                            <p className="text-xs text-[#687080] truncate">{d.subtitle}</p>
                          </div>
                          <span className="font-mono text-[11px] font-semibold text-[#DC2626] tabular-nums shrink-0">
                            {d.dueDate}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </>
            )}
          </div>
        </section>

        {/* Panel 4: Today's Worked Hours & Target */}
        <section className="bg-white border border-[#E5E5E2] rounded-lg flex flex-col">
          <div className="px-5 py-4 border-b border-[#E5E5E2] flex items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-semibold text-[#0A0A0A]">{t('myday.workedHoursBreakdown')}</h2>
              <p className="text-xs text-[#687080] mt-0.5">
                Combined hours from manual entries, attendance, task timers, and activity timers
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('workforce')}
              className="text-xs font-medium text-[#525866] hover:text-[#0A0A0A] inline-flex items-center gap-1 whitespace-nowrap"
            >
              Timesheets
              <ArrowRight className="w-3 h-3" />
            </button>
          </div>
          <div className="p-5 flex-1 space-y-4">
            <div className="grid grid-cols-2 gap-x-6 gap-y-4 pb-4 border-b border-[#F0F1F4]">
              <div>
                <p className="text-[11px] font-medium text-[#687080]">Should Work Today</p>
                <p className="mt-0.5 font-mono text-xl font-semibold text-[#0A0A0A] tabular-nums">
                  {formatHoursCompact(snapshot.dailyTargetHours)}
                </p>
                <p className="text-[11px] text-[#687080]">
                  {formatHoursCompact(snapshot.weeklyTargetHours)}/week target
                </p>
              </div>
              <div>
                <p className="text-[11px] font-medium text-[#687080]">Attendance / Manual</p>
                <p className="mt-0.5 font-mono text-xl font-semibold text-[#0A0A0A] tabular-nums">
                  {formatHoursCompact(
                    Math.max(snapshot.attendanceHoursToday, snapshot.shiftHoursToday) +
                      snapshot.manualHoursToday
                  )}
                </p>
              </div>
              <div>
                <p className="text-[11px] font-medium text-[#687080]">Task Timer Hours</p>
                <p className="mt-0.5 font-mono text-xl font-semibold text-[#0A0A0A] tabular-nums">
                  {formatHoursCompact(snapshot.taskTimerHoursToday)}
                </p>
              </div>
              <div>
                <p className="text-[11px] font-medium text-[#687080]">Activity Timer Hours</p>
                <p className="mt-0.5 font-mono text-xl font-semibold text-[#0A0A0A] tabular-nums">
                  {formatHoursCompact(snapshot.activityTimerHoursToday + runningActivityHours)}
                </p>
              </div>
            </div>

            {snapshot.todayTimesheets.length === 0 ? (
              <p className="text-xs text-[#687080] text-center py-4">
                No worked hours logged today yet. Start a task/activity timer or log hours in Workforce &amp; HRMS.
              </p>
            ) : (
              <ul className="divide-y divide-[#F0F1F4] text-sm">
                {snapshot.todayTimesheets.map((s) => (
                  <li key={s.id} className="py-2.5 flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-[#0A0A0A] truncate">
                        {s.activityTitle}
                        {s.status === 'open' && (
                          <span className="ml-1.5 font-medium text-[#15803D]">· Active</span>
                        )}
                      </p>
                      <p className="text-[11px] text-[#687080] capitalize">
                        {s.source.replace('_', ' ')} · {s.workMode}
                        {s.checkInTime ? ` · ${s.checkInTime}` : ''}
                        {s.checkOutTime ? ` → ${s.checkOutTime}` : s.status === 'open' ? ' → ongoing' : ''}
                      </p>
                    </div>
                    <span className="font-mono text-xs font-semibold text-[#0A0A0A] tabular-nums shrink-0">
                      {s.status === 'open' && viewingOpenShift?.id === s.id
                        ? formatDurationSeconds(shiftElapsedSec)
                        : formatHoursCompact(s.hours)}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>
      </div>

      {/* Customize My Day Shortcuts Modal */}
      {customizerOpen && (
        <div
          className="fixed inset-0 z-50 bg-[#0A0A0A]/55 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Customize My Day shortcuts"
        >
          <div className="bg-white border border-[#E5E5E2] rounded-xl w-full max-w-2xl max-h-[88vh] flex flex-col shadow-xl">
            <div className="px-5 py-4 border-b border-[#E5E5E2] flex items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-lg font-semibold text-[#0A0A0A]">
                  Customize My Day Shortcuts
                </h2>
                <p className="text-xs text-[#687080]">
                  Saved privately to your account — choose and order quick-access shortcuts for every module.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setCustomizerOpen(false)}
                aria-label="Close customizer"
                className="p-1.5 text-[#687080] hover:text-[#0A0A0A] rounded"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 overflow-y-auto space-y-5 flex-1">
              {/* Pinned Order */}
              <div className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-xs font-semibold uppercase tracking-wider text-[#525866]">
                    Pinned Order ({draftShortcuts.length})
                  </p>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setDraftShortcuts(allowedIds)}
                      className="text-[11px] font-semibold px-2 py-1 bg-[#F7F7F5] border border-[#D0D5DD] hover:bg-[#EFEFEB] rounded"
                    >
                      Show all
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setDraftShortcuts(
                          DEFAULT_MY_DAY_SHORTCUTS.filter((id) => allowedIds.includes(id))
                        )
                      }
                      className="inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-1 bg-[#F7F7F5] border border-[#D0D5DD] hover:bg-[#EFEFEB] rounded"
                    >
                      <RotateCcw className="w-3 h-3" />
                      Defaults
                    </button>
                    <button
                      type="button"
                      onClick={() => setDraftShortcuts([])}
                      className="text-[11px] font-semibold px-2 py-1 text-[#DC2626] bg-[#FEF2F2] border border-[#FECACA] hover:bg-[#FEE2E2] rounded"
                    >
                      Clear
                    </button>
                  </div>
                </div>
                {draftShortcuts.length === 0 ? (
                  <p className="text-xs text-[#687080] py-3 px-3 bg-[#FAF9F6] border border-dashed border-[#D0D5DD] rounded-md">
                    Select modules below to pin them to your My Day shortcuts.
                  </p>
                ) : (
                  <div className="flex flex-wrap gap-2">
                    {draftShortcuts.map((id, idx) => {
                      const meta = shortcutMap.get(id);
                      if (!meta) return null;
                      const Icon = meta.icon;
                      return (
                        <div
                          key={id}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 bg-[#0A0A0A] text-white text-xs font-medium rounded-md"
                        >
                          <Icon className="w-3.5 h-3.5 text-[#FECD04] shrink-0" />
                          <span>{meta.label}</span>
                          <button
                            type="button"
                            disabled={idx === 0}
                            onClick={() =>
                              setDraftShortcuts((prev) => reorderMyDayShortcuts(prev, id, 'prev'))
                            }
                            aria-label={`Move ${meta.label} earlier`}
                            className="p-0.5 text-[#A3A3A3] hover:text-white disabled:opacity-30"
                          >
                            <ChevronLeft className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={idx === draftShortcuts.length - 1}
                            onClick={() =>
                              setDraftShortcuts((prev) => reorderMyDayShortcuts(prev, id, 'next'))
                            }
                            aria-label={`Move ${meta.label} later`}
                            className="p-0.5 text-[#A3A3A3] hover:text-white disabled:opacity-30"
                          >
                            <ChevronRight className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => toggleDraftShortcut(id)}
                            aria-label={`Remove ${meta.label}`}
                            className="p-0.5 text-[#A3A3A3] hover:text-[#FECD04]"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* All Available Modules */}
              <div className="space-y-2">
                <p className="text-xs font-semibold uppercase tracking-wider text-[#525866]">
                  Available Modules
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {shortcutCatalog.map((item) => {
                    const Icon = item.icon;
                    const checked = draftShortcuts.includes(item.id);
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => toggleDraftShortcut(item.id)}
                        className={`flex items-start justify-between gap-3 p-3 text-left rounded-lg border transition-colors ${
                          checked
                            ? 'bg-[#FFF8D6] border-[#FECD04]'
                            : 'bg-white border-[#E5E5E2] hover:bg-[#FAF9F6]'
                        }`}
                      >
                        <div className="flex items-start gap-2.5 min-w-0">
                          <span
                            className={`w-8 h-8 rounded-md flex items-center justify-center shrink-0 ${
                              checked
                                ? 'bg-[#0A0A0A] text-[#FECD04]'
                                : 'bg-[#F2F2EE] text-[#525866]'
                            }`}
                          >
                            <Icon className="w-4 h-4" aria-hidden="true" />
                          </span>
                          <div className="min-w-0">
                            <p className="text-xs font-semibold text-[#0A0A0A]">{item.label}</p>
                            <p className="text-[11px] text-[#687080] line-clamp-1">
                              {item.description}
                            </p>
                          </div>
                        </div>
                        <span
                          className={`w-5 h-5 rounded border flex items-center justify-center shrink-0 mt-0.5 ${
                            checked
                              ? 'bg-[#0A0A0A] border-[#0A0A0A] text-[#FECD04]'
                              : 'border-[#C4C4C4] bg-white'
                          }`}
                        >
                          {checked && <Check className="w-3 h-3" />}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="px-5 py-3.5 border-t border-[#E5E5E2] flex items-center justify-end gap-2 bg-[#FAF9F6] rounded-b-xl">
              <button
                type="button"
                onClick={() => setCustomizerOpen(false)}
                className="px-3.5 py-2 text-xs font-medium text-[#525866] hover:text-[#0A0A0A] bg-white border border-[#D0D5DD] rounded-md"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={savingShortcuts}
                onClick={() => void handleSaveDraftShortcuts()}
                className="px-4 py-2 text-xs font-semibold bg-[#0A0A0A] text-[#FECD04] hover:bg-[#222222] rounded-md disabled:opacity-60"
              >
                {savingShortcuts ? 'Saving...' : 'Save my layout'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
