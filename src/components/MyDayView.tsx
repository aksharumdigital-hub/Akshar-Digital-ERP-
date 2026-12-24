import { useEffect, useMemo, useRef, useState, type ChangeEvent } from 'react';
import {
  AlertCircle,
  ArrowRight,
  BarChart3,
  CalendarClock,
  Camera,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Flame,
  ImagePlus,
  LogIn,
  LogOut,
  Pause,
  Play,
  Plus,
  RefreshCw,
  RotateCcw,
  SlidersHorizontal,
  Target,
  UserPlus,
  X,
  Zap,
} from 'lucide-react';
import {
  ATTENDANCE_STATUSES,
  buildDailyQuests,
  buildUnifiedMyDayItems,
  DEFAULT_MY_DAY_SHORTCUTS,
  formatCurrency,
  formatDurationSeconds,
  formatHoursCompact,
  getLeadRecordType,
  getMyDaySnapshot,
  isTaskCheckedIn,
  normalizeMyDayShortcuts,
  reorderMyDayShortcuts,
  STAGE_LABELS,
} from '../lib/domain';
import { useLanguage } from '../lib/i18n';
import type {
  AgencyTask,
  AttendanceRecord,
  BusinessUnit,
  CustomActivityStatus,
  Lead,
  LeadActivityItem,
  MyDayShortcutId,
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
  onNavigate: (section: MyDayShortcutId) => void;
  isCapturingScreen?: boolean;
  activityPercent?: number;
  nextCaptureInSec?: number;
  onStartScreenCapture?: () => Promise<boolean>;
  onStopScreenCapture?: () => void;
  onUploadScreenshotFile?: (file: File, source?: 'check_in' | 'auto_5m' | 'manual') => Promise<boolean>;
  isMobileDevice?: boolean;
  supportsDisplayMedia?: boolean;
  capturingNow?: boolean;
  tabSwitchCount?: number;
  tabAwaySeconds?: number;
  level?: number;
  levelTitle?: string;
  totalXp?: number;
  attendanceStreak?: number;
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
  onNavigate,
  isCapturingScreen = false,
  activityPercent = 100,
  nextCaptureInSec = 0,
  onStartScreenCapture,
  onStopScreenCapture,
  onUploadScreenshotFile,
  isMobileDevice = false,
  supportsDisplayMedia = true,
  capturingNow = false,
  tabSwitchCount = 0,
  tabAwaySeconds = 0,
  level = 1,
  levelTitle = 'Rookie Creator',
  totalXp = 0,
  attendanceStreak = 0,
}: MyDayViewProps) {
  const { t, locale } = useLanguage();
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [shiftWorkMode, setShiftWorkMode] = useState<WorkMode>(linkedMember?.workMode || 'office');
  const [shiftBusy, setShiftBusy] = useState(false);
  const [syncingActivities, setSyncingActivities] = useState(false);
  const [customizerOpen, setCustomizerOpen] = useState(false);
  const galleryRef = useRef<HTMLInputElement | null>(null);
  const cameraRef = useRef<HTMLInputElement | null>(null);

  const handleMobileCapturePick = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (file && onUploadScreenshotFile) {
      void onUploadScreenshotFile(file, 'manual');
    }
  };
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

  useEffect(() => {
    if (!hasRunningActivity && !openShift) return;
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [hasRunningActivity, openShift]);

  const shiftElapsedSec = useMemo(() => {
    if (!openShift?.checkInIso) return 0;
    const startedMs = new Date(openShift.checkInIso).getTime();
    if (Number.isNaN(startedMs)) return 0;
    return Math.max(0, Math.floor((nowMs - startedMs) / 1000));
  }, [openShift?.checkInIso, nowMs]);

  const runningShiftHours = openShift ? Math.round((shiftElapsedSec / 3600) * 100) / 100 : 0;

  const handleShiftAction = async () => {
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
        currentUserUid,
        linkedMemberId: linkedMember?.id,
        weeklyCapacityHours: linkedMember?.weeklyCapacityHours,
        todayIso,
      }),
    [
      leads,
      activities,
      attendance,
      timesheets,
      currentUserUid,
      linkedMember?.id,
      linkedMember?.weeklyCapacityHours,
      todayIso,
    ]
  );

  const runningActivityHours = useMemo(() => {
    let sec = 0;
    for (const a of activities) {
      if (typeof a.timerStartedAtMs === 'number' && a.timerStartedAtMs > 0) {
        const isMine =
          a.assignedToUid === currentUserUid || (!a.assignedToUid && a.ownerId === currentUserUid);
        if (isMine) {
          sec += Math.max(0, Math.floor((nowMs - a.timerStartedAtMs) / 1000));
        }
      }
    }
    return Math.round((sec / 3600) * 100) / 100;
  }, [activities, currentUserUid, nowMs]);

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
        currentUserUid,
        todayIso,
        nowMs,
      }),
    [activities, tasks, leads, currentUserUid, todayIso, nowMs]
  );

  const dailyQuestBoard = useMemo(
    () =>
      buildDailyQuests({
        hasCheckedInToday: snapshot.todayShifts.length > 0 || Boolean(openShift) || Boolean(snapshot.todayAttendance),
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
      openShift,
      unifiedToday.completedCount,
      totalWorkedToday,
    ]
  );

  const handleQuestClick = (questId: 'check_in' | 'activity' | 'lead' | 'focus_hours') => {
    if (questId === 'check_in') {
      if (!openShift) void handleShiftAction();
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
            {greeting}, {firstName}
          </h1>
          <p className="mt-1 text-sm text-[#687080]">
            Your daily workspace — total worked hours, daily target, tasks, leads created, and deadlines.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => onNavigate('bi')}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-[#0A0A0A] bg-white border border-[#D0D5DD] hover:bg-[#F7F7F5] rounded-md transition-colors"
          >
            <BarChart3 className="w-3.5 h-3.5" />
            BI Dashboards
          </button>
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

      {/* Total Worked Hours, Multi Check-In/Out & Daily Target Banner */}
      <section className="animate-card-rise bg-[#0A0A0A] text-white rounded-2xl p-6 sm:p-7 space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs font-mono uppercase tracking-wider">
              <Clock className="w-3.5 h-3.5 text-[#FECD04]" aria-hidden="true" />
              <span className="text-[#A3A3A3]">Today&apos;s Shift</span>
              <span className="text-[#404040]">·</span>
              <span className="inline-flex items-center gap-1 text-[#FECD04]">
                <Zap className="w-3 h-3" aria-hidden="true" />
                Lv.{level} {levelTitle}
              </span>
              {attendanceStreak > 0 && (
                <>
                  <span className="text-[#404040]">·</span>
                  <span className="inline-flex items-center gap-1 text-[#FB923C] tabular-nums">
                    <Flame className="w-3 h-3 animate-streak-flicker" aria-hidden="true" />
                    {attendanceStreak}d streak
                  </span>
                </>
              )}
              <span className="text-[#404040]">·</span>
              {openShift ? (
                <span className="text-[#86EFAC] tabular-nums">
                  Session #{Math.max(1, snapshot.todayShifts.length)} ({formatDurationSeconds(shiftElapsedSec)})
                </span>
              ) : (
                <span className="text-[#D4D4D4]">
                  {snapshot.todayShifts.length > 0
                    ? `${snapshot.todayShifts.length} session${snapshot.todayShifts.length === 1 ? '' : 's'} today`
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
              {openShift
                ? `Checked in at ${openShift.checkInTime} (${openShift.workMode}) · ${
                    isCapturingScreen ? 'System activity' : 'Activity'
                  } ${activityPercent}% · ${
                    isCapturingScreen
                      ? `Entire-system tracking on (next in ${formatDurationSeconds(nextCaptureInSec)})`
                      : isMobileDevice || !supportsDisplayMedia
                        ? `Mobile capture mode (reminder in ${formatDurationSeconds(nextCaptureInSec)})`
                        : 'Screen capture paused'
                  }${
                    tabSwitchCount > 0
                      ? ` · ${tabSwitchCount} app switch${tabSwitchCount === 1 ? '' : 'es'} (${formatDurationSeconds(tabAwaySeconds)} away)`
                      : ''
                  } · Idle auto check-out at 10m`
                : `Weekly target ${formatHoursCompact(snapshot.weeklyTargetHours)}/week · Multiple check-ins supported · Idle auto check-out at 10m`}
              {runningActivityHours > 0 ? ' · Includes live activity timer' : ''}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {!openShift && (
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
            {openShift && onUploadScreenshotFile && (
              <>
                <input
                  ref={galleryRef}
                  type="file"
                  accept="image/*"
                  onChange={handleMobileCapturePick}
                  className="hidden"
                />
                <input
                  ref={cameraRef}
                  type="file"
                  accept="image/*"
                  capture="environment"
                  onChange={handleMobileCapturePick}
                  className="hidden"
                />
              </>
            )}
            {openShift && isCapturingScreen && onStopScreenCapture && (
              <button
                type="button"
                onClick={onStopScreenCapture}
                className="inline-flex items-center gap-1.5 px-3.5 py-2.5 text-xs font-medium text-[#E5E5E5] border border-[#333333] hover:text-white hover:border-[#FECD04] rounded-lg transition-colors whitespace-nowrap"
              >
                Stop capture
              </button>
            )}
            {openShift && !isCapturingScreen && !isMobileDevice && supportsDisplayMedia && onStartScreenCapture && (
              <button
                type="button"
                onClick={() => void onStartScreenCapture()}
                className="inline-flex items-center gap-1.5 px-3.5 py-2.5 text-xs font-medium text-[#E5E5E5] border border-[#333333] hover:text-white hover:border-[#FECD04] rounded-lg transition-colors whitespace-nowrap"
              >
                Share entire screen
              </button>
            )}
            {openShift && !isCapturingScreen && (isMobileDevice || !supportsDisplayMedia) && onUploadScreenshotFile && (
              <>
                <button
                  type="button"
                  disabled={capturingNow}
                  onClick={() => galleryRef.current?.click()}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2.5 text-xs font-medium text-[#E5E5E5] border border-[#333333] hover:text-white hover:border-[#FECD04] rounded-lg transition-colors whitespace-nowrap disabled:opacity-60"
                >
                  <ImagePlus className="w-3.5 h-3.5 text-[#FECD04]" />
                  {capturingNow ? 'Uploading...' : 'Upload screenshot'}
                </button>
                <button
                  type="button"
                  disabled={capturingNow}
                  onClick={() => cameraRef.current?.click()}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2.5 text-xs font-medium text-[#E5E5E5] border border-[#333333] hover:text-white hover:border-[#FECD04] rounded-lg transition-colors whitespace-nowrap disabled:opacity-60"
                >
                  <Camera className="w-3.5 h-3.5 text-[#FECD04]" />
                  Work photo
                </button>
              </>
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
              {totalXp.toLocaleString()} XP · {formatHoursCompact(snapshot.dailyTargetHours)}/day ·{' '}
              {formatHoursCompact(snapshot.weeklyTargetHours)}/wk
            </span>
          </div>
        </div>
      </section>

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
          <button
            type="button"
            onClick={openCustomizer}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#0A0A0A] bg-[#F7F7F5] border border-[#D0D5DD] hover:bg-[#FECD04]/30 hover:border-[#FECD04] rounded-md transition-colors"
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            {t('action.customize')}
          </button>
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
              {onSyncActivitiesToTasks && unsyncedActivityCount > 0 && (
                <button
                  type="button"
                  disabled={syncingActivities}
                  onClick={() => void handleSyncClick()}
                  className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold bg-[#FECD04] hover:bg-[#E5B800] text-[#0A0A0A] rounded transition-colors disabled:opacity-60"
                >
                  <RefreshCw className={`w-3 h-3 ${syncingActivities ? 'animate-spin' : ''}`} />
                  {t('action.sync')} ({unsyncedActivityCount})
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

                      <div className="flex items-center gap-2 shrink-0">
                        <span className="font-mono text-[11px] text-[#525866] tabular-nums">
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
                      {s.status === 'open' && openShift?.id === s.id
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
