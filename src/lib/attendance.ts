import type { AttendanceRecord, AttendanceStatus, WorkMode } from '../types/crm';

export type AttendancePhase = 'not_checked_in' | 'checked_in' | 'checked_out';

export const WORK_MODE_OPTIONS: { id: WorkMode; label: string }[] = [
  { id: 'office', label: 'Office' },
  { id: 'remote', label: 'Remote' },
  { id: 'hybrid', label: 'Hybrid' },
];

export function formatLocalTimeHHMM(input: Date | number = new Date()): string {
  const date = input instanceof Date ? input : new Date(input);
  const safe = Number.isNaN(date.getTime()) ? new Date() : date;
  return `${String(safe.getHours()).padStart(2, '0')}:${String(safe.getMinutes()).padStart(2, '0')}`;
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

export function getAttendancePhase(record: AttendanceRecord | null): AttendancePhase {
  if (!record || !record.checkIn?.trim()) return 'not_checked_in';
  if (!record.checkOut?.trim()) return 'checked_in';
  return 'checked_out';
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
