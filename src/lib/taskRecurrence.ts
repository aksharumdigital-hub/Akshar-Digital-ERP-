import type {
  AgencyTask,
  TaskRecurrenceCustomUnit,
  TaskRecurrenceFrequency,
} from '../types/crm';

export interface TaskRecurrenceConfig {
  recurrenceFrequency: TaskRecurrenceFrequency;
  recurrenceInterval: number;
  recurrenceCustomUnit: TaskRecurrenceCustomUnit;
  recurrenceDays: number[];
  recurrenceMonthDay: number;
  recurrenceEndDate: string;
  recurrenceMaxCount: number;
  recurrenceCount: number;
  recurrenceParentId: string;
  recurrenceNextSpawned: boolean;
}

export const TASK_RECURRENCE_FREQUENCIES: {
  id: TaskRecurrenceFrequency;
  label: string;
  shortLabel: string;
}[] = [
  { id: 'none', label: 'Does not repeat', shortLabel: 'One-time' },
  { id: 'daily', label: 'Daily', shortLabel: 'Daily' },
  { id: 'weekdays', label: 'Weekdays (Mon–Fri)', shortLabel: 'Weekdays' },
  { id: 'weekly', label: 'Weekly', shortLabel: 'Weekly' },
  { id: 'biweekly', label: 'Every 2 weeks', shortLabel: 'Bi-weekly' },
  { id: 'monthly', label: 'Monthly', shortLabel: 'Monthly' },
  { id: 'quarterly', label: 'Quarterly (Every 3 months)', shortLabel: 'Quarterly' },
  { id: 'yearly', label: 'Yearly', shortLabel: 'Yearly' },
  { id: 'custom', label: 'Custom schedule', shortLabel: 'Custom' },
];

export const TASK_RECURRENCE_CUSTOM_UNITS: {
  id: TaskRecurrenceCustomUnit;
  singular: string;
  plural: string;
}[] = [
  { id: 'day', singular: 'day', plural: 'days' },
  { id: 'week', singular: 'week', plural: 'weeks' },
  { id: 'month', singular: 'month', plural: 'months' },
  { id: 'year', singular: 'year', plural: 'years' },
];

export const WEEKDAY_OPTIONS: { index: number; short: string; letter: string }[] = [
  { index: 0, short: 'Sun', letter: 'S' },
  { index: 1, short: 'Mon', letter: 'M' },
  { index: 2, short: 'Tue', letter: 'T' },
  { index: 3, short: 'Wed', letter: 'W' },
  { index: 4, short: 'Thu', letter: 'T' },
  { index: 5, short: 'Fri', letter: 'F' },
  { index: 6, short: 'Sat', letter: 'S' },
];

export const TASK_RECURRENCE_FILTER_OPTIONS = [
  { id: 'all', label: 'All Schedules' },
  { id: 'recurring', label: 'Recurring Only' },
  { id: 'one_time', label: 'One-Time Only' },
] as const;

export type TaskRecurrenceFilter = (typeof TASK_RECURRENCE_FILTER_OPTIONS)[number]['id'];

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const SAFE_ID_RE = /^[a-zA-Z0-9_-]{1,128}$/;

function parseIsoUtc(dateIso: string): Date | null {
  if (!dateIso || !ISO_DATE_RE.test(dateIso)) return null;
  const [y, m, d] = dateIso.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  if (
    dt.getUTCFullYear() !== y ||
    dt.getUTCMonth() !== m - 1 ||
    dt.getUTCDate() !== d
  ) {
    return null;
  }
  return dt;
}

function formatIsoUtc(date: Date): string {
  const y = String(date.getUTCFullYear()).padStart(4, '0');
  const m = String(date.getUTCMonth() + 1).padStart(2, '0');
  const d = String(date.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function daysInUtcMonth(year: number, monthIndex: number): number {
  return new Date(Date.UTC(year, monthIndex + 1, 0)).getUTCDate();
}

function addMonthsClamped(date: Date, months: number, preferredDay?: number): Date {
  const totalMonths = date.getUTCFullYear() * 12 + date.getUTCMonth() + months;
  const targetYear = Math.floor(totalMonths / 12);
  const targetMonth = ((totalMonths % 12) + 12) % 12;
  const desiredDay =
    preferredDay && preferredDay >= 1 && preferredDay <= 31
      ? preferredDay
      : date.getUTCDate();
  const maxDay = daysInUtcMonth(targetYear, targetMonth);
  return new Date(Date.UTC(targetYear, targetMonth, Math.min(desiredDay, maxDay)));
}

function getOrdinal(day: number): string {
  if (day >= 11 && day <= 13) return `${day}th`;
  switch (day % 10) {
    case 1:
      return `${day}st`;
    case 2:
      return `${day}nd`;
    case 3:
      return `${day}rd`;
    default:
      return `${day}th`;
  }
}

export function normalizeTaskRecurrence(
  input?: Partial<TaskRecurrenceConfig> | null
): TaskRecurrenceConfig {
  const validFrequencies = new Set<TaskRecurrenceFrequency>(
    TASK_RECURRENCE_FREQUENCIES.map((f) => f.id)
  );
  const validUnits = new Set<TaskRecurrenceCustomUnit>(['day', 'week', 'month', 'year']);

  const frequency: TaskRecurrenceFrequency =
    input?.recurrenceFrequency && validFrequencies.has(input.recurrenceFrequency)
      ? input.recurrenceFrequency
      : 'none';

  const rawInterval = Number(input?.recurrenceInterval);
  const interval =
    Number.isFinite(rawInterval) && rawInterval >= 1
      ? Math.min(365, Math.round(rawInterval))
      : 1;

  const customUnit: TaskRecurrenceCustomUnit =
    input?.recurrenceCustomUnit && validUnits.has(input.recurrenceCustomUnit)
      ? input.recurrenceCustomUnit
      : 'week';

  const daySet = new Set<number>();
  if (Array.isArray(input?.recurrenceDays)) {
    for (const d of input.recurrenceDays) {
      const n = Number(d);
      if (Number.isInteger(n) && n >= 0 && n <= 6) {
        daySet.add(n);
      }
    }
  }
  const recurrenceDays = Array.from(daySet).sort((a, b) => a - b).slice(0, 7);

  const rawMonthDay = Number(input?.recurrenceMonthDay);
  const recurrenceMonthDay =
    Number.isFinite(rawMonthDay) && rawMonthDay >= 1 && rawMonthDay <= 31
      ? Math.round(rawMonthDay)
      : 0;

  const rawEnd = typeof input?.recurrenceEndDate === 'string' ? input.recurrenceEndDate.trim() : '';
  const recurrenceEndDate = ISO_DATE_RE.test(rawEnd) && parseIsoUtc(rawEnd) ? rawEnd : '';

  const rawMax = Number(input?.recurrenceMaxCount);
  const recurrenceMaxCount =
    Number.isFinite(rawMax) && rawMax >= 1 ? Math.min(999, Math.round(rawMax)) : 0;

  const rawCount = Number(input?.recurrenceCount);
  const defaultCount = frequency === 'none' ? 0 : 1;
  const recurrenceCount =
    Number.isFinite(rawCount) && rawCount >= 0
      ? Math.min(9999, Math.round(rawCount))
      : defaultCount;

  const rawParent =
    typeof input?.recurrenceParentId === 'string' ? input.recurrenceParentId.trim() : '';
  const recurrenceParentId = SAFE_ID_RE.test(rawParent) ? rawParent : '';

  return {
    recurrenceFrequency: frequency,
    recurrenceInterval: interval,
    recurrenceCustomUnit: customUnit,
    recurrenceDays,
    recurrenceMonthDay,
    recurrenceEndDate,
    recurrenceMaxCount,
    recurrenceCount: frequency === 'none' ? 0 : Math.max(1, recurrenceCount),
    recurrenceParentId,
    recurrenceNextSpawned: Boolean(input?.recurrenceNextSpawned),
  };
}

export function isTaskRecurring(
  task: Pick<AgencyTask, 'recurrenceFrequency'> | null | undefined
): boolean {
  return Boolean(task?.recurrenceFrequency && task.recurrenceFrequency !== 'none');
}

function advanceByWeekdays(
  baseDate: Date,
  selectedDays: number[],
  weekInterval: number
): Date {
  const uniqueDays = Array.from(new Set(selectedDays.filter((d) => d >= 0 && d <= 6))).sort(
    (a, b) => a - b
  );
  if (uniqueDays.length === 0) {
    const next = new Date(baseDate.getTime());
    next.setUTCDate(next.getUTCDate() + 7 * weekInterval);
    return next;
  }

  const currentDay = baseDate.getUTCDay();
  // First check if there is another selected day later in the same week
  const laterSameWeek = uniqueDays.find((d) => d > currentDay);
  if (laterSameWeek !== undefined) {
    const next = new Date(baseDate.getTime());
    next.setUTCDate(next.getUTCDate() + (laterSameWeek - currentDay));
    return next;
  }

  // Otherwise jump to the start of the week + weekInterval weeks + first selected day
  const startOfCurrentWeek = new Date(baseDate.getTime());
  startOfCurrentWeek.setUTCDate(startOfCurrentWeek.getUTCDate() - currentDay);
  const next = new Date(startOfCurrentWeek.getTime());
  next.setUTCDate(next.getUTCDate() + 7 * weekInterval + uniqueDays[0]);
  return next;
}

export function computeNextOccurrenceDate(
  baseDateIso: string,
  input?: Partial<TaskRecurrenceConfig> | null,
  fallbackTodayIso?: string
): string | null {
  const cfg = normalizeTaskRecurrence(input);
  if (cfg.recurrenceFrequency === 'none') return null;

  const fallback =
    fallbackTodayIso && parseIsoUtc(fallbackTodayIso)
      ? fallbackTodayIso
      : new Date().toISOString().slice(0, 10);
  const baseDate = parseIsoUtc(baseDateIso) || parseIsoUtc(fallback);
  if (!baseDate) return null;

  let next: Date;
  switch (cfg.recurrenceFrequency) {
    case 'daily': {
      next = new Date(baseDate.getTime());
      next.setUTCDate(next.getUTCDate() + 1);
      break;
    }
    case 'weekdays': {
      next = new Date(baseDate.getTime());
      do {
        next.setUTCDate(next.getUTCDate() + 1);
      } while (next.getUTCDay() === 0 || next.getUTCDay() === 6);
      break;
    }
    case 'weekly': {
      next = advanceByWeekdays(baseDate, cfg.recurrenceDays, 1);
      break;
    }
    case 'biweekly': {
      next = advanceByWeekdays(baseDate, cfg.recurrenceDays, 2);
      break;
    }
    case 'monthly': {
      next = addMonthsClamped(baseDate, 1, cfg.recurrenceMonthDay || undefined);
      break;
    }
    case 'quarterly': {
      next = addMonthsClamped(baseDate, 3, cfg.recurrenceMonthDay || undefined);
      break;
    }
    case 'yearly': {
      next = addMonthsClamped(baseDate, 12, cfg.recurrenceMonthDay || undefined);
      break;
    }
    case 'custom': {
      const n = Math.max(1, cfg.recurrenceInterval);
      if (cfg.recurrenceCustomUnit === 'day') {
        next = new Date(baseDate.getTime());
        next.setUTCDate(next.getUTCDate() + n);
      } else if (cfg.recurrenceCustomUnit === 'week') {
        next = advanceByWeekdays(baseDate, cfg.recurrenceDays, n);
      } else if (cfg.recurrenceCustomUnit === 'month') {
        next = addMonthsClamped(baseDate, n, cfg.recurrenceMonthDay || undefined);
      } else {
        next = addMonthsClamped(baseDate, 12 * n, cfg.recurrenceMonthDay || undefined);
      }
      break;
    }
    default:
      return null;
  }

  return formatIsoUtc(next);
}

export function previewUpcomingDates(
  startDateIso: string,
  input?: Partial<TaskRecurrenceConfig> | null,
  count = 4
): string[] {
  const cfg = normalizeTaskRecurrence(input);
  if (cfg.recurrenceFrequency === 'none' || count <= 0) return [];
  const start = parseIsoUtc(startDateIso);
  if (!start) return [];

  const dates: string[] = [];
  let cursor = formatIsoUtc(start);
  let occurrencesSoFar = 1;

  for (let i = 0; i < count; i += 1) {
    if (cfg.recurrenceMaxCount > 0 && occurrencesSoFar >= cfg.recurrenceMaxCount) break;
    const next = computeNextOccurrenceDate(cursor, cfg);
    if (!next) break;
    if (cfg.recurrenceEndDate && next > cfg.recurrenceEndDate) break;
    dates.push(next);
    cursor = next;
    occurrencesSoFar += 1;
  }
  return dates;
}

export function formatRecurrenceSummary(
  input?: Partial<TaskRecurrenceConfig> | null,
  options?: { includeLimits?: boolean; compact?: boolean }
): string {
  const cfg = normalizeTaskRecurrence(input);
  if (cfg.recurrenceFrequency === 'none') return 'One-time';

  const compact = Boolean(options?.compact);
  const includeLimits = options?.includeLimits !== false;
  const daysText = cfg.recurrenceDays
    .map((idx) => WEEKDAY_OPTIONS.find((w) => w.index === idx)?.short || '')
    .filter(Boolean)
    .join(', ');

  let base = 'Repeats';
  switch (cfg.recurrenceFrequency) {
    case 'daily':
      base = 'Daily';
      break;
    case 'weekdays':
      base = compact ? 'Mon–Fri' : 'Every weekday (Mon–Fri)';
      break;
    case 'weekly':
      base = daysText
        ? compact
          ? `Weekly (${daysText})`
          : `Every week on ${daysText}`
        : 'Weekly';
      break;
    case 'biweekly':
      base = daysText
        ? compact
          ? `Bi-weekly (${daysText})`
          : `Every 2 weeks on ${daysText}`
        : 'Every 2 weeks';
      break;
    case 'monthly':
      base =
        cfg.recurrenceMonthDay > 0 && !compact
          ? `Monthly on the ${getOrdinal(cfg.recurrenceMonthDay)}`
          : 'Monthly';
      break;
    case 'quarterly':
      base =
        cfg.recurrenceMonthDay > 0 && !compact
          ? `Quarterly on the ${getOrdinal(cfg.recurrenceMonthDay)}`
          : 'Quarterly';
      break;
    case 'yearly':
      base = 'Yearly';
      break;
    case 'custom': {
      const unitMeta =
        TASK_RECURRENCE_CUSTOM_UNITS.find((u) => u.id === cfg.recurrenceCustomUnit) ||
        TASK_RECURRENCE_CUSTOM_UNITS[1];
      const unitLabel = cfg.recurrenceInterval === 1 ? unitMeta.singular : unitMeta.plural;
      base =
        cfg.recurrenceInterval === 1
          ? `Every ${unitLabel}`
          : `Every ${cfg.recurrenceInterval} ${unitLabel}`;
      if (cfg.recurrenceCustomUnit === 'week' && daysText) {
        base += compact ? ` (${daysText})` : ` on ${daysText}`;
      } else if (cfg.recurrenceCustomUnit === 'month' && cfg.recurrenceMonthDay > 0 && !compact) {
        base += ` on the ${getOrdinal(cfg.recurrenceMonthDay)}`;
      }
      break;
    }
  }

  if (!includeLimits || compact) return base;

  const extras: string[] = [];
  if (cfg.recurrenceEndDate) {
    extras.push(`until ${cfg.recurrenceEndDate}`);
  }
  if (cfg.recurrenceMaxCount > 0) {
    const remaining = Math.max(0, cfg.recurrenceMaxCount - Math.max(1, cfg.recurrenceCount));
    extras.push(
      remaining > 0
        ? `${cfg.recurrenceMaxCount} total (${remaining} left)`
        : `${cfg.recurrenceMaxCount} total (final)`
    );
  }

  return extras.length > 0 ? `${base} · ${extras.join(' · ')}` : base;
}

export function shouldSpawnNextOccurrence(
  task: AgencyTask,
  nextStatus: AgencyTask['status'],
  todayIso?: string
): { spawn: boolean; nextDueDate: string | null } {
  if (nextStatus !== 'done') return { spawn: false, nextDueDate: null };
  if (!isTaskRecurring(task)) return { spawn: false, nextDueDate: null };
  if (task.recurrenceNextSpawned) return { spawn: false, nextDueDate: null };

  const cfg = normalizeTaskRecurrence(task);
  if (cfg.recurrenceMaxCount > 0 && cfg.recurrenceCount >= cfg.recurrenceMaxCount) {
    return { spawn: false, nextDueDate: null };
  }

  const nextDueDate = computeNextOccurrenceDate(task.dueDate, cfg, todayIso);
  if (!nextDueDate) return { spawn: false, nextDueDate: null };
  if (cfg.recurrenceEndDate && nextDueDate > cfg.recurrenceEndDate) {
    return { spawn: false, nextDueDate: null };
  }

  return { spawn: true, nextDueDate };
}

export function buildNextRecurringTaskPayload(
  completedTask: AgencyTask,
  nextDueDate: string
): Omit<AgencyTask, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'> {
  const cfg = normalizeTaskRecurrence(completedTask);
  return {
    title: completedTask.title,
    description: completedTask.description,
    dueDate: nextDueDate,
    priority: completedTask.priority,
    status: 'todo',
    linkedLeadId: completedTask.linkedLeadId || '',
    linkedOrderId: completedTask.linkedOrderId || '',
    linkedProjectId: completedTask.linkedProjectId || '',
    linkedActivityId: '',
    assignedToUid: completedTask.assignedToUid || '',
    assignedToName: completedTask.assignedToName || '',
    assignedToEmail: completedTask.assignedToEmail || '',
    estimatedHours: completedTask.estimatedHours ?? 0,
    checkedInAtMs: null,
    checkedInByUid: '',
    checkedInByName: '',
    accumulatedSeconds: 0,
    sessionCount: 0,
    lastCheckInTime: '',
    lastCheckOutTime: '',
    category: completedTask.category || 'General',
    businessUnit: completedTask.businessUnit ?? 'ADCA',
    functionalTeam: completedTask.functionalTeam ?? 'operation',
    recurrenceFrequency: cfg.recurrenceFrequency,
    recurrenceInterval: cfg.recurrenceInterval,
    recurrenceCustomUnit: cfg.recurrenceCustomUnit,
    recurrenceDays: cfg.recurrenceDays,
    recurrenceMonthDay: cfg.recurrenceMonthDay,
    recurrenceEndDate: cfg.recurrenceEndDate,
    recurrenceMaxCount: cfg.recurrenceMaxCount,
    recurrenceCount: cfg.recurrenceCount + 1,
    recurrenceParentId: cfg.recurrenceParentId || completedTask.id,
    recurrenceNextSpawned: false,
  };
}

export function formatShortDisplayDate(dateIso: string): string {
  const dt = parseIsoUtc(dateIso);
  if (!dt) return dateIso;
  return dt.toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    timeZone: 'UTC',
  });
}
