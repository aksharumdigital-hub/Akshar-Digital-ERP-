import type { AttendanceRecord, AttendanceStatus, TimesheetEntry, WorkMode } from '../types/crm';

export type AttendancePhase = 'not_checked_in' | 'checked_in' | 'on_break';

export const WORK_MODE_OPTIONS: { id: WorkMode; label: string }[] = [
  { id: 'office', label: 'Office' },
  { id: 'remote', label: 'Remote' },
  { id: 'hybrid', label: 'Hybrid' },
];

export const BREAK_TYPE_OPTIONS: { id: string; label: string }[] = [
  { id: 'Tea / Coffee', label: 'Tea / Coffee' },
  { id: 'Lunch', label: 'Lunch' },
  { id: 'Short Break', label: 'Short Break' },
  { id: 'Personal', label: 'Personal' },
];

export function formatLocalTimeHHMM(input: Date | number = new Date()): string {
  const date = input instanceof Date ? input : new Date(input);
  const safe = Number.isNaN(date.getTime()) ? new Date() : date;
  return `${String(safe.getHours()).padStart(2, '0')}:${String(safe.getMinutes()).padStart(2, '0')}`;
}

export function formatCompactDuration(totalSeconds: number): string {
  const safe = Number.isFinite(totalSeconds) ? Math.max(0, Math.floor(totalSeconds)) : 0;
  if (safe === 0) return '0m';
  const hours = Math.floor(safe / 3600);
  const minutes = Math.floor((safe % 3600) / 60);
  const seconds = safe % 60;
  if (hours > 0 && minutes > 0) return `${hours}h ${minutes}m`;
  if (hours > 0) return `${hours}h`;
  if (minutes > 0) return `${minutes}m`;
  return `${seconds}s`;
}

export function parseHHMMToMinutes(value: string): number | null {
  const match = /^(\d{1,2}):(\d{2})$/.exec((value || '').trim());
  if (!match) return null;
  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  if (!Number.isInteger(hours) || !Number.isInteger(minutes)) return null;
  if (hours < 0 || hours > 23 || minutes < 0 || minutes > 59) return null;
  return hours * 60 + minutes;
}

export function computeAttendanceHoursWorked(checkInHHMM: string, checkOutHHMM: string): number {
  const inMinutes = parseHHMMToMinutes(checkInHHMM);
  const outMinutes = parseHHMMToMinutes(checkOutHHMM);
  if (inMinutes === null || outMinutes === null) return 0;
  let diffMinutes = outMinutes - inMinutes;
  if (diffMinutes < 0) return 0;
  diffMinutes = Math.min(diffMinutes, 24 * 60);
  return Math.round((diffMinutes / 60) * 100) / 100;
}

export function getAttendanceElapsedSeconds(
  dateIso: string,
  checkInHHMM: string,
  nowMs: number
): number {
  const dateMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec((dateIso || '').trim());
  const timeMinutes = parseHHMMToMinutes(checkInHHMM);
  if (!dateMatch || timeMinutes === null || !Number.isFinite(nowMs)) return 0;

  const year = Number(dateMatch[1]);
  const month = Number(dateMatch[2]) - 1;
  const day = Number(dateMatch[3]);
  const hours = Math.floor(timeMinutes / 60);
  const minutes = timeMinutes % 60;

  const startMs = new Date(year, month, day, hours, minutes, 0, 0).getTime();
  if (Number.isNaN(startMs)) return 0;
  const rawSeconds = Math.floor((nowMs - startMs) / 1000);
  if (rawSeconds <= 0) return 0;
  return Math.min(rawSeconds, 24 * 3600);
}

export function deriveCheckInStatus(workMode: WorkMode): AttendanceStatus {
  return workMode === 'remote' ? 'remote' : 'present';
}

export function deriveCheckOutStatus(
  currentStatus: AttendanceStatus | undefined,
  workMode: WorkMode | undefined,
  hoursWorked: number
): AttendanceStatus {
  if (Number.isFinite(hoursWorked) && hoursWorked > 0 && hoursWorked < 4) {
    return 'half_day';
  }
  if (currentStatus === 'late') return 'late';
  if (currentStatus === 'remote' || workMode === 'remote') return 'remote';
  return 'present';
}

export function mergeAttendanceNotes(existingNote: string, nextNote: string): string {
  const prev = (existingNote || '').trim();
  const extra = (nextNote || '').trim();
  if (!extra) return prev.slice(0, 500);
  if (!prev) return extra.slice(0, 500);
  if (prev === extra) return prev.slice(0, 500);
  return `${prev} | ${extra}`.slice(0, 500);
}

export function findTodayAttendanceForUser(
  records: AttendanceRecord[],
  todayIso: string,
  uid: string,
  memberName: string,
  memberId?: string
): AttendanceRecord | null {
  if (!todayIso) return null;
  const todayRecords = records.filter((r) => r.date === todayIso);
  if (todayRecords.length === 0) return null;

  const byUserId = uid ? todayRecords.find((r) => r.memberUserId === uid) : undefined;
  if (byUserId) return byUserId;

  const byOwnerId = uid ? todayRecords.find((r) => r.ownerId === uid) : undefined;
  if (byOwnerId) return byOwnerId;

  const byMemberId = memberId ? todayRecords.find((r) => r.memberId === memberId) : undefined;
  if (byMemberId) return byMemberId;

  const nameLower = (memberName || '').trim().toLowerCase();
  if (nameLower) {
    const byName = todayRecords.find((r) => r.memberName.trim().toLowerCase() === nameLower);
    if (byName) return byName;
  }

  return null;
}

export function formatAttendanceModeLabel(workMode: WorkMode | undefined): string {
  if (workMode === 'remote') return 'Remote';
  if (workMode === 'hybrid') return 'Hybrid';
  return 'Office';
}

// --- Multi-Session Check-In / Check-Out & Break Timer Helpers ---

export function isShiftOnBreak(
  shift: Pick<TimesheetEntry, 'status' | 'breakStartedAtMs'> | null | undefined
): boolean {
  if (!shift || shift.status !== 'open') return false;
  return typeof shift.breakStartedAtMs === 'number' && Number.isFinite(shift.breakStartedAtMs) && shift.breakStartedAtMs > 0;
}

export function getShiftStartMs(
  shift: Pick<TimesheetEntry, 'date' | 'checkInIso' | 'checkInTime'>
): number | null {
  if (shift.checkInIso) {
    const parsed = new Date(shift.checkInIso).getTime();
    if (!Number.isNaN(parsed) && parsed > 0) return parsed;
  }
  const dateMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec((shift.date || '').trim());
  const timeMinutes = parseHHMMToMinutes(shift.checkInTime || '');
  if (!dateMatch || timeMinutes === null) return null;
  const start = new Date(
    Number(dateMatch[1]),
    Number(dateMatch[2]) - 1,
    Number(dateMatch[3]),
    Math.floor(timeMinutes / 60),
    timeMinutes % 60,
    0,
    0
  ).getTime();
  return Number.isNaN(start) ? null : start;
}

export function getShiftActiveBreakSeconds(
  shift: Pick<TimesheetEntry, 'status' | 'breakStartedAtMs'>,
  nowMs: number
): number {
  if (!isShiftOnBreak(shift) || !Number.isFinite(nowMs)) return 0;
  const started = shift.breakStartedAtMs as number;
  const raw = Math.floor((nowMs - started) / 1000);
  if (raw <= 0) return 0;
  return Math.min(raw, 24 * 3600);
}

export function getShiftBreakSeconds(
  shift: Pick<TimesheetEntry, 'status' | 'breakStartedAtMs' | 'breakSeconds'>,
  nowMs: number
): number {
  const closed =
    typeof shift.breakSeconds === 'number' && Number.isFinite(shift.breakSeconds)
      ? Math.max(0, Math.round(shift.breakSeconds))
      : 0;
  const active = getShiftActiveBreakSeconds(shift, nowMs);
  return Math.min(24 * 3600, closed + active);
}

export function getShiftGrossSeconds(
  shift: Pick<TimesheetEntry, 'date' | 'checkInIso' | 'checkInTime' | 'status' | 'durationSeconds' | 'breakSeconds'>,
  nowMs: number
): number {
  if (shift.status !== 'open') {
    const dur = Number.isFinite(shift.durationSeconds) ? Math.max(0, Math.round(shift.durationSeconds)) : 0;
    const brk = typeof shift.breakSeconds === 'number' && Number.isFinite(shift.breakSeconds) ? Math.max(0, Math.round(shift.breakSeconds)) : 0;
    return Math.min(24 * 3600, dur + brk);
  }
  const startMs = getShiftStartMs(shift);
  if (startMs === null || !Number.isFinite(nowMs)) return 0;
  const raw = Math.floor((nowMs - startMs) / 1000);
  if (raw <= 0) return 0;
  return Math.min(raw, 24 * 3600);
}

export function getShiftNetWorkSeconds(
  shift: Pick<
    TimesheetEntry,
    'date' | 'checkInIso' | 'checkInTime' | 'status' | 'durationSeconds' | 'hours' | 'breakStartedAtMs' | 'breakSeconds'
  >,
  nowMs: number
): number {
  if (shift.status !== 'open') {
    if (typeof shift.durationSeconds === 'number' && Number.isFinite(shift.durationSeconds) && shift.durationSeconds > 0) {
      return Math.min(24 * 3600, Math.round(shift.durationSeconds));
    }
    if (typeof shift.hours === 'number' && Number.isFinite(shift.hours) && shift.hours > 0) {
      return Math.min(24 * 3600, Math.round(shift.hours * 3600));
    }
    return 0;
  }
  const gross = getShiftGrossSeconds(shift, nowMs);
  const brk = getShiftBreakSeconds(shift, nowMs);
  return Math.max(0, Math.min(24 * 3600, gross - brk));
}

export function getTodayShiftSessions(
  timesheets: TimesheetEntry[],
  todayIso: string,
  uid: string,
  memberName: string,
  memberId?: string
): TimesheetEntry[] {
  if (!todayIso) return [];
  const nameLower = (memberName || '').trim().toLowerCase();
  const matched = timesheets.filter((t) => {
    if (t.source !== 'shift' || t.date !== todayIso) return false;
    if (uid && (t.userId === uid || t.ownerId === uid)) return true;
    if (memberId && t.memberId === memberId) return true;
    if (nameLower && t.memberName.trim().toLowerCase() === nameLower) return true;
    return false;
  });

  return matched.sort((a, b) => {
    const aMs = getShiftStartMs(a) ?? 0;
    const bMs = getShiftStartMs(b) ?? 0;
    if (aMs !== bMs) return aMs - bMs;
    return (a.id || '').localeCompare(b.id || '');
  });
}

export function buildShiftBreakStartPatch(
  shift: Pick<TimesheetEntry, 'breakCount'>,
  label: string,
  nowMs: number
): Pick<TimesheetEntry, 'breakStartedAtMs' | 'breakCount' | 'breakLabel'> {
  const safeLabel = (label || 'Short Break').trim().slice(0, 40) || 'Short Break';
  const prevCount =
    typeof shift.breakCount === 'number' && Number.isFinite(shift.breakCount)
      ? Math.max(0, Math.round(shift.breakCount))
      : 0;
  return {
    breakStartedAtMs: Math.max(1, Math.round(nowMs)),
    breakCount: Math.min(50, prevCount + 1),
    breakLabel: safeLabel,
  };
}

export function buildShiftBreakEndPatch(
  shift: Pick<TimesheetEntry, 'status' | 'breakStartedAtMs' | 'breakSeconds'>,
  nowMs: number
): Pick<TimesheetEntry, 'breakStartedAtMs' | 'breakSeconds' | 'breakLabel'> {
  const nextBreakSeconds = getShiftBreakSeconds(shift, nowMs);
  return {
    breakStartedAtMs: 0,
    breakSeconds: nextBreakSeconds,
    breakLabel: '',
  };
}

export function buildShiftCheckOutPatch(
  shift: Pick<
    TimesheetEntry,
    | 'date'
    | 'checkInIso'
    | 'checkInTime'
    | 'status'
    | 'durationSeconds'
    | 'hours'
    | 'breakStartedAtMs'
    | 'breakSeconds'
    | 'notes'
  >,
  nowMs: number,
  extraNote = ''
): Pick<
  TimesheetEntry,
  | 'checkOutIso'
  | 'checkOutTime'
  | 'durationSeconds'
  | 'hours'
  | 'breakStartedAtMs'
  | 'breakSeconds'
  | 'breakLabel'
  | 'status'
  | 'notes'
> {
  const nowDate = new Date(nowMs);
  const totalBreakSeconds = getShiftBreakSeconds(shift, nowMs);
  const grossSeconds = getShiftGrossSeconds({ ...shift, status: 'open' }, nowMs);
  const netSeconds = Math.max(0, Math.min(24 * 3600, grossSeconds - totalBreakSeconds));
  const hours = Math.round((netSeconds / 3600) * 100) / 100;

  return {
    checkOutIso: nowDate.toISOString(),
    checkOutTime: formatLocalTimeHHMM(nowDate),
    durationSeconds: netSeconds,
    hours,
    breakStartedAtMs: 0,
    breakSeconds: totalBreakSeconds,
    breakLabel: '',
    status: 'submitted',
    notes: mergeAttendanceNotes(shift.notes, extraNote),
  };
}

export interface DailyMultiSessionSummary {
  phase: AttendancePhase;
  activeShift: TimesheetEntry | null;
  sessionCount: number;
  closedSessionCount: number;
  firstCheckInTime: string;
  lastCheckOutTime: string;
  totalNetWorkSeconds: number;
  totalBreakSeconds: number;
  totalBreakCount: number;
  totalHoursWorked: number;
  activeBreakSeconds: number;
  activeShiftNetSeconds: number;
  workMode: WorkMode;
  status: AttendanceStatus;
  summaryNote: string;
}

export function buildDailySummaryNote(
  sessionCount: number,
  totalBreakSeconds: number
): string {
  const parts: string[] = [];
  if (sessionCount > 0) {
    parts.push(`${sessionCount} session${sessionCount === 1 ? '' : 's'}`);
  }
  if (totalBreakSeconds > 0) {
    parts.push(`${formatCompactDuration(totalBreakSeconds)} break`);
  }
  return parts.join(' · ');
}

export function summarizeDailyAttendanceFromSessions(
  sessions: TimesheetEntry[],
  nowMs: number,
  fallbackWorkMode: WorkMode = 'office'
): DailyMultiSessionSummary {
  if (sessions.length === 0) {
    return {
      phase: 'not_checked_in',
      activeShift: null,
      sessionCount: 0,
      closedSessionCount: 0,
      firstCheckInTime: '',
      lastCheckOutTime: '',
      totalNetWorkSeconds: 0,
      totalBreakSeconds: 0,
      totalBreakCount: 0,
      totalHoursWorked: 0,
      activeBreakSeconds: 0,
      activeShiftNetSeconds: 0,
      workMode: fallbackWorkMode,
      status: deriveCheckInStatus(fallbackWorkMode),
      summaryNote: '',
    };
  }

  const ordered = [...sessions].sort((a, b) => (getShiftStartMs(a) ?? 0) - (getShiftStartMs(b) ?? 0));
  const openShifts = ordered.filter((s) => s.status === 'open');
  const activeShift = openShifts.length > 0 ? openShifts[openShifts.length - 1] : null;
  const closedShifts = ordered.filter((s) => s.status !== 'open');

  let totalNetWorkSeconds = 0;
  let totalBreakSeconds = 0;
  let totalBreakCount = 0;

  for (const s of ordered) {
    totalNetWorkSeconds += getShiftNetWorkSeconds(s, nowMs);
    totalBreakSeconds += getShiftBreakSeconds(s, nowMs);
    totalBreakCount +=
      typeof s.breakCount === 'number' && Number.isFinite(s.breakCount)
        ? Math.max(0, Math.round(s.breakCount))
        : 0;
  }

  totalNetWorkSeconds = Math.min(24 * 3600, Math.max(0, Math.round(totalNetWorkSeconds)));
  totalBreakSeconds = Math.min(24 * 3600, Math.max(0, Math.round(totalBreakSeconds)));
  const totalHoursWorked = Math.round((totalNetWorkSeconds / 3600) * 100) / 100;

  const firstCheckInTime = ordered.find((s) => Boolean(s.checkInTime))?.checkInTime || '';
  const lastCheckOutTime =
    [...closedShifts].reverse().find((s) => Boolean(s.checkOutTime))?.checkOutTime || '';

  const workMode: WorkMode =
    activeShift?.workMode || ordered[ordered.length - 1]?.workMode || fallbackWorkMode;

  const phase: AttendancePhase = activeShift
    ? isShiftOnBreak(activeShift)
      ? 'on_break'
      : 'checked_in'
    : 'not_checked_in';

  const status: AttendanceStatus = activeShift
    ? deriveCheckInStatus(workMode)
    : deriveCheckOutStatus(deriveCheckInStatus(workMode), workMode, totalHoursWorked);

  return {
    phase,
    activeShift,
    sessionCount: ordered.length,
    closedSessionCount: closedShifts.length,
    firstCheckInTime,
    lastCheckOutTime,
    totalNetWorkSeconds,
    totalBreakSeconds,
    totalBreakCount,
    totalHoursWorked,
    activeBreakSeconds: activeShift ? getShiftActiveBreakSeconds(activeShift, nowMs) : 0,
    activeShiftNetSeconds: activeShift ? getShiftNetWorkSeconds(activeShift, nowMs) : 0,
    workMode,
    status,
    summaryNote: buildDailySummaryNote(ordered.length, totalBreakSeconds),
  };
}
