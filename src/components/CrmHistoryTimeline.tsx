import { useMemo, useState } from 'react';
import {
  ArrowRightLeft,
  CheckCircle2,
  Clock,
  History,
  Pencil,
  Plus,
  Search,
  Trash2,
  UserCheck,
} from 'lucide-react';
import type { CrmHistoryAction, CrmHistoryEntityType, CrmHistoryEntry } from '../types/crm';

interface CrmHistoryTimelineProps {
  entries: CrmHistoryEntry[];
  emptyTitle?: string;
  emptyDescription?: string;
  showFilterBar?: boolean;
  defaultEntityFilter?: 'all' | CrmHistoryEntityType;
}

const ACTION_META: Record<
  CrmHistoryAction,
  { label: string; bg: string; text: string; Icon: typeof History }
> = {
  created: { label: 'Created', bg: 'bg-[#DCFCE7]', text: 'text-[#15803D]', Icon: Plus },
  updated: { label: 'Edited', bg: 'bg-[#F2F2EE]', text: 'text-[#0A0A0A]', Icon: Pencil },
  stage_changed: { label: 'Stage', bg: 'bg-[#FFF8D6]', text: 'text-[#8A6D00]', Icon: ArrowRightLeft },
  converted: { label: 'Converted', bg: 'bg-[#FECD04]', text: 'text-[#0A0A0A]', Icon: ArrowRightLeft },
  reassigned: { label: 'Assigned', bg: 'bg-[#E0F2FE]', text: 'text-[#0369A1]', Icon: UserCheck },
  status_changed: { label: 'Status', bg: 'bg-[#DCFCE7]', text: 'text-[#15803D]', Icon: CheckCircle2 },
  timer_started: { label: 'Timer On', bg: 'bg-[#FFF8D6]', text: 'text-[#8A6D00]', Icon: Clock },
  timer_stopped: { label: 'Timer Logged', bg: 'bg-[#0A0A0A]', text: 'text-[#FECD04]', Icon: Clock },
  deleted: { label: 'Deleted', bg: 'bg-[#FEE2E2]', text: 'text-[#B91C1C]', Icon: Trash2 },
};

const ENTITY_BADGE: Record<CrmHistoryEntityType, string> = {
  lead: 'LEAD',
  opportunity: 'OPP',
  activity: 'ACTIVITY',
};

function getTimestampMs(val: unknown): number {
  if (!val) return 0;
  if (typeof val === 'number') return val;
  if (val instanceof Date) return val.getTime();
  if (typeof val === 'object') {
    const rec = val as { toMillis?: () => number; seconds?: number };
    if (typeof rec.toMillis === 'function') return rec.toMillis();
    if (typeof rec.seconds === 'number') return rec.seconds * 1000;
  }
  if (typeof val === 'string') {
    const parsed = Date.parse(val);
    return Number.isNaN(parsed) ? 0 : parsed;
  }
  return 0;
}

function formatHistoryTime(val: unknown): string {
  const ms = getTimestampMs(val);
  if (!ms) return 'Just now';
  const d = new Date(ms);
  const datePart = d.toISOString().slice(0, 10);
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  return `${datePart} · ${hh}:${mm}`;
}

export function CrmHistoryTimeline({
  entries,
  emptyTitle = 'No history recorded yet',
  emptyDescription = 'Changes to leads, opportunities, and activities will appear here automatically.',
  showFilterBar = false,
  defaultEntityFilter = 'all',
}: CrmHistoryTimelineProps) {
  const [entityFilter, setEntityFilter] = useState<'all' | CrmHistoryEntityType>(defaultEntityFilter);
  const [search, setSearch] = useState('');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return [...entries]
      .filter((entry) => {
        if (entityFilter !== 'all' && entry.entityType !== entityFilter) return false;
        if (!q) return true;
        return (
          entry.entityLabel.toLowerCase().includes(q) ||
          entry.summary.toLowerCase().includes(q) ||
          entry.actorName.toLowerCase().includes(q) ||
          entry.action.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => getTimestampMs(b.createdAt) - getTimestampMs(a.createdAt));
  }, [entries, entityFilter, search]);

  return (
    <div className="space-y-4">
      {showFilterBar && (
        <div className="bg-white border border-[#E5E5E2] rounded-lg p-3 flex flex-wrap items-center gap-2.5 min-w-0">
          <div className="inline-flex items-center p-1 bg-[#F2F2EE] rounded-md overflow-x-auto max-w-full no-scrollbar">
            {(
              [
                ['all', 'All'],
                ['lead', 'Leads'],
                ['opportunity', 'Opportunities'],
                ['activity', 'Activities'],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => setEntityFilter(id)}
                className={`px-3 py-1 text-xs font-semibold rounded whitespace-nowrap shrink-0 transition-colors ${
                  entityFilter === id
                    ? 'bg-[#0A0A0A] text-white'
                    : 'text-[#525866] hover:text-[#0A0A0A]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
          <div className="relative w-full sm:w-auto sm:flex-1 sm:min-w-[200px] sm:max-w-xs">
            <Search className="w-4 h-4 text-[#687080] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search history, person, action..."
              className="w-full pl-9 pr-3 py-1.5 text-sm border border-[#D0D5DD] rounded-md"
            />
          </div>
          <span className="sm:ml-auto font-mono text-xs text-[#687080] tabular-nums whitespace-nowrap">
            {filtered.length} event{filtered.length === 1 ? '' : 's'}
          </span>
        </div>
      )}

      {filtered.length === 0 ? (
        <div className="bg-white border border-[#E5E5E2] rounded-lg py-10 px-6 text-center">
          <History className="w-6 h-6 text-[#687080] mx-auto" />
          <p className="mt-2 text-sm font-semibold text-[#0A0A0A]">{emptyTitle}</p>
          <p className="mt-1 text-xs text-[#687080] max-w-sm mx-auto">{emptyDescription}</p>
        </div>
      ) : (
        <ol className="relative border-l border-[#E5E5E2] ml-2.5 space-y-3">
          {filtered.map((entry) => {
            const meta = ACTION_META[entry.action] ?? ACTION_META.updated;
            const Icon = meta.Icon;
            return (
              <li key={entry.id} className="pl-5 relative">
                <span
                  className={`absolute -left-[11px] top-2.5 w-5 h-5 rounded-full flex items-center justify-center ring-4 ring-white ${meta.bg} ${meta.text}`}
                >
                  <Icon className="w-3 h-3" />
                </span>
                <div className="bg-white border border-[#E5E5E2] rounded-lg p-3 hover:border-[#D0D5DD] transition-colors">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                      <span className="font-mono text-[10px] font-semibold px-1.5 py-0.5 rounded bg-[#F2F2EE] text-[#525866]">
                        {ENTITY_BADGE[entry.entityType]}
                      </span>
                      <span
                        className={`text-[10px] font-semibold px-1.5 py-0.5 rounded ${meta.bg} ${meta.text}`}
                      >
                        {meta.label}
                      </span>
                      <span className="text-xs font-semibold text-[#0A0A0A] truncate">
                        {entry.entityLabel}
                      </span>
                    </div>
                    <span className="font-mono text-[10px] text-[#687080] tabular-nums shrink-0">
                      {formatHistoryTime(entry.createdAt)}
                    </span>
                  </div>
                  <p className="mt-1.5 text-xs text-[#525866]">{entry.summary}</p>
                  <p className="mt-1 text-[11px] text-[#687080]">
                    By <span className="font-medium text-[#0A0A0A]">{entry.actorName}</span>
                    {entry.businessUnit ? ` · ${entry.businessUnit}` : ''}
                  </p>
                </div>
              </li>
            );
          })}
        </ol>
      )}
    </div>
  );
}
