import { CalendarClock, Repeat } from 'lucide-react';
import {
  formatRecurrenceSummary,
  formatShortDisplayDate,
  previewUpcomingDates,
  TASK_RECURRENCE_CUSTOM_UNITS,
  TASK_RECURRENCE_FREQUENCIES,
  WEEKDAY_OPTIONS,
} from '../lib/taskRecurrence';
import type { TaskRecurrenceCustomUnit, TaskRecurrenceFrequency } from '../types/crm';

export interface TaskRecurrenceFormValue {
  recurrenceFrequency: TaskRecurrenceFrequency;
  recurrenceInterval: string;
  recurrenceCustomUnit: TaskRecurrenceCustomUnit;
  recurrenceDays: number[];
  recurrenceMonthDay: string;
  recurrenceEndMode: 'never' | 'on_date' | 'after_count';
  recurrenceEndDate: string;
  recurrenceMaxCount: string;
}

export const DEFAULT_RECURRENCE_FORM: TaskRecurrenceFormValue = {
  recurrenceFrequency: 'none',
  recurrenceInterval: '1',
  recurrenceCustomUnit: 'week',
  recurrenceDays: [],
  recurrenceMonthDay: '',
  recurrenceEndMode: 'never',
  recurrenceEndDate: '',
  recurrenceMaxCount: '5',
};

interface TaskRecurrenceFieldsProps {
  value: TaskRecurrenceFormValue;
  dueDate: string;
  recurrenceCount?: number;
  onChange: (next: TaskRecurrenceFormValue) => void;
}

export function TaskRecurrenceFields({
  value,
  dueDate,
  recurrenceCount = 1,
  onChange,
}: TaskRecurrenceFieldsProps) {
  const isRecurring = value.recurrenceFrequency !== 'none';
  const showWeekdays =
    value.recurrenceFrequency === 'weekly' ||
    value.recurrenceFrequency === 'biweekly' ||
    (value.recurrenceFrequency === 'custom' && value.recurrenceCustomUnit === 'week');
  const showMonthDay =
    value.recurrenceFrequency === 'monthly' ||
    value.recurrenceFrequency === 'quarterly' ||
    value.recurrenceFrequency === 'yearly' ||
    (value.recurrenceFrequency === 'custom' && value.recurrenceCustomUnit === 'month');

  const intervalNum = Math.max(1, Math.min(365, Math.round(Number(value.recurrenceInterval) || 1)));
  const monthDayNum = Math.max(
    0,
    Math.min(31, Math.round(Number(value.recurrenceMonthDay) || 0))
  );
  const endDateVal = value.recurrenceEndMode === 'on_date' ? value.recurrenceEndDate : '';
  const maxCountVal =
    value.recurrenceEndMode === 'after_count'
      ? Math.max(1, Math.min(999, Math.round(Number(value.recurrenceMaxCount) || 1)))
      : 0;

  const normalizedConfig = {
    recurrenceFrequency: value.recurrenceFrequency,
    recurrenceInterval: intervalNum,
    recurrenceCustomUnit: value.recurrenceCustomUnit,
    recurrenceDays: value.recurrenceDays,
    recurrenceMonthDay: showMonthDay ? monthDayNum : 0,
    recurrenceEndDate: endDateVal,
    recurrenceMaxCount: maxCountVal,
    recurrenceCount: Math.max(1, recurrenceCount),
  };

  const upcomingDates = isRecurring ? previewUpcomingDates(dueDate, normalizedConfig, 4) : [];
  const summaryText = isRecurring ? formatRecurrenceSummary(normalizedConfig) : '';

  const handleFrequencyChange = (nextFreq: TaskRecurrenceFrequency) => {
    let nextDays = value.recurrenceDays;
    if (
      (nextFreq === 'weekly' ||
        nextFreq === 'biweekly' ||
        (nextFreq === 'custom' && value.recurrenceCustomUnit === 'week')) &&
      nextDays.length === 0 &&
      /^\d{4}-\d{2}-\d{2}$/.test(dueDate)
    ) {
      const [y, m, d] = dueDate.split('-').map(Number);
      const dayIdx = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
      if (Number.isInteger(dayIdx)) nextDays = [dayIdx];
    }

    let nextMonthDay = value.recurrenceMonthDay;
    if (
      (nextFreq === 'monthly' || nextFreq === 'quarterly' || nextFreq === 'yearly') &&
      !nextMonthDay &&
      /^\d{4}-\d{2}-\d{2}$/.test(dueDate)
    ) {
      nextMonthDay = String(Number(dueDate.split('-')[2]));
    }

    onChange({
      ...value,
      recurrenceFrequency: nextFreq,
      recurrenceDays: nextDays,
      recurrenceMonthDay: nextMonthDay,
    });
  };

  const toggleWeekday = (dayIndex: number) => {
    const exists = value.recurrenceDays.includes(dayIndex);
    const nextDays = exists
      ? value.recurrenceDays.filter((d) => d !== dayIndex)
      : [...value.recurrenceDays, dayIndex].sort((a, b) => a - b);
    onChange({ ...value, recurrenceDays: nextDays });
  };

  return (
    <div className="bg-[#F7F7F5] border border-[#E5E5E2] rounded-lg p-3.5 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <label
          htmlFor="task-recurrence-frequency"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0A0A0A]"
        >
          <Repeat className="w-3.5 h-3.5 text-[#8A6D00]" />
          Repeat schedule
        </label>
        {isRecurring && (
          <span className="text-[11px] font-medium text-[#525866]">
            Auto-creates next task when marked Done
          </span>
        )}
      </div>

      <select
        id="task-recurrence-frequency"
        value={value.recurrenceFrequency}
        onChange={(e) => handleFrequencyChange(e.target.value as TaskRecurrenceFrequency)}
        className="w-full px-2.5 py-2 text-xs bg-white border border-[#E5E5E2] rounded-md text-[#0A0A0A] focus:outline-none focus:border-[#0A0A0A]"
      >
        {TASK_RECURRENCE_FREQUENCIES.map((opt) => (
          <option key={opt.id} value={opt.id}>
            {opt.label}
          </option>
        ))}
      </select>

      {isRecurring && (
        <div className="space-y-3 pt-1">
          {/* Custom interval + unit */}
          {value.recurrenceFrequency === 'custom' && (
            <div className="flex flex-wrap items-center gap-2 text-xs text-[#0A0A0A]">
              <span className="font-medium">Repeat every</span>
              <input
                type="number"
                aria-label="Repeat interval"
                min={1}
                max={365}
                value={value.recurrenceInterval}
                onChange={(e) => onChange({ ...value, recurrenceInterval: e.target.value })}
                className="w-16 px-2 py-1.5 font-mono text-xs bg-white border border-[#E5E5E2] rounded-md text-[#0A0A0A]"
              />
              <select
                aria-label="Repeat unit"
                value={value.recurrenceCustomUnit}
                onChange={(e) =>
                  onChange({
                    ...value,
                    recurrenceCustomUnit: e.target.value as TaskRecurrenceCustomUnit,
                  })
                }
                className="px-2.5 py-1.5 text-xs bg-white border border-[#E5E5E2] rounded-md text-[#0A0A0A]"
              >
                {TASK_RECURRENCE_CUSTOM_UNITS.map((unit) => (
                  <option key={unit.id} value={unit.id}>
                    {intervalNum === 1 ? unit.singular : unit.plural}
                  </option>
                ))}
              </select>
            </div>
          )}

          {/* Weekday selector */}
          {showWeekdays && (
            <div className="space-y-1.5">
              <p className="text-[11px] font-semibold text-[#525866]">Repeat on days</p>
              <div className="flex flex-wrap gap-1.5">
                {WEEKDAY_OPTIONS.map((day) => {
                  const active = value.recurrenceDays.includes(day.index);
                  return (
                    <button
                      key={day.index}
                      type="button"
                      onClick={() => toggleWeekday(day.index)}
                      aria-pressed={active}
                      aria-label={day.short}
                      className={`px-2.5 py-1.5 text-[11px] font-semibold rounded-md border transition-colors ${
                        active
                          ? 'bg-[#0A0A0A] text-[#FECD04] border-[#0A0A0A]'
                          : 'bg-white text-[#525866] border-[#E5E5E2] hover:border-[#0A0A0A] hover:text-[#0A0A0A]'
                      }`}
                    >
                      {day.short}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Month day anchor */}
          {showMonthDay && (
            <div className="flex flex-wrap items-center gap-2 text-xs text-[#0A0A0A]">
              <label htmlFor="task-recurrence-monthday" className="text-[11px] font-semibold text-[#525866]">
                Day of month
              </label>
              <input
                id="task-recurrence-monthday"
                type="number"
                min={1}
                max={31}
                placeholder="Same as due date"
                value={value.recurrenceMonthDay}
                onChange={(e) => onChange({ ...value, recurrenceMonthDay: e.target.value })}
                className="w-28 px-2.5 py-1.5 text-xs font-mono bg-white border border-[#E5E5E2] rounded-md text-[#0A0A0A]"
              />
              <span className="text-[11px] text-[#666666]">
                (Clamps to month end on shorter months)
              </span>
            </div>
          )}

          {/* End condition */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <div>
              <label
                htmlFor="task-recurrence-end-mode"
                className="block text-[11px] font-semibold text-[#525866] mb-1"
              >
                Ends
              </label>
              <select
                id="task-recurrence-end-mode"
                value={value.recurrenceEndMode}
                onChange={(e) =>
                  onChange({
                    ...value,
                    recurrenceEndMode: e.target.value as TaskRecurrenceFormValue['recurrenceEndMode'],
                  })
                }
                className="w-full px-2.5 py-1.5 text-xs bg-white border border-[#E5E5E2] rounded-md text-[#0A0A0A]"
              >
                <option value="never">Never</option>
                <option value="on_date">On a date</option>
                <option value="after_count">After number of occurrences</option>
              </select>
            </div>

            {value.recurrenceEndMode === 'on_date' && (
              <div>
                <label
                  htmlFor="task-recurrence-end-date"
                  className="block text-[11px] font-semibold text-[#525866] mb-1"
                >
                  End date
                </label>
                <input
                  id="task-recurrence-end-date"
                  type="date"
                  min={dueDate || undefined}
                  value={value.recurrenceEndDate}
                  onChange={(e) => onChange({ ...value, recurrenceEndDate: e.target.value })}
                  className="w-full px-2.5 py-1.5 text-xs bg-white border border-[#E5E5E2] rounded-md text-[#0A0A0A]"
                />
              </div>
            )}

            {value.recurrenceEndMode === 'after_count' && (
              <div>
                <label
                  htmlFor="task-recurrence-max-count"
                  className="block text-[11px] font-semibold text-[#525866] mb-1"
                >
                  Total occurrences
                </label>
                <input
                  id="task-recurrence-max-count"
                  type="number"
                  min={1}
                  max={999}
                  value={value.recurrenceMaxCount}
                  onChange={(e) => onChange({ ...value, recurrenceMaxCount: e.target.value })}
                  className="w-full px-2.5 py-1.5 text-xs font-mono bg-white border border-[#E5E5E2] rounded-md text-[#0A0A0A]"
                />
              </div>
            )}
          </div>

          {/* Live summary & upcoming dates preview */}
          <div className="bg-white border border-[#E5E5E2] rounded-md px-3 py-2 text-[11px] space-y-1">
            <p className="font-semibold text-[#0A0A0A] inline-flex items-center gap-1.5">
              <CalendarClock className="w-3.5 h-3.5 text-[#8A6D00] shrink-0" />
              <span>{summaryText}</span>
            </p>
            {upcomingDates.length > 0 ? (
              <p className="text-[#525866] tabular-nums">
                Next dates: {upcomingDates.map((d) => formatShortDisplayDate(d)).join(' · ')}
              </p>
            ) : (
              <p className="text-[#666666]">
                {dueDate
                  ? 'No additional occurrences within the selected end limit.'
                  : 'Pick a due date above to preview upcoming occurrences.'}
              </p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
