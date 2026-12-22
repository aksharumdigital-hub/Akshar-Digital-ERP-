import { useMemo, useState } from 'react';
import { Check, Minus, Search } from 'lucide-react';
import {
  calculateLeadActivityProgress,
  getLeadRecordType,
  LEAD_ACTIVITIES,
  LEAD_ACTIVITY_GROUPS,
  type LeadActivityMeta,
} from '../lib/domain';
import type { Lead, LeadActivityKey, LeadActivityStatus } from '../types/crm';

interface CrmActivitiesViewProps {
  leads: Lead[];
  onUpdateLead: (
    leadId: string,
    data: Partial<Omit<Lead, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>>
  ) => Promise<void>;
}

export function CrmActivitiesView({ leads, onUpdateLead }: CrmActivitiesViewProps) {
  const todayIso = new Date().toISOString().slice(0, 10);
  const [search, setSearch] = useState('');
  const [recordFilter, setRecordFilter] = useState<'all' | 'lead' | 'opportunity'>('all');
  const [groupFilter, setGroupFilter] = useState<'all' | LeadActivityMeta['group']>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | LeadActivityStatus>('pending');
  const [busyKey, setBusyKey] = useState<string | null>(null);

  const visibleSteps = useMemo(
    () =>
      groupFilter === 'all'
        ? LEAD_ACTIVITIES
        : LEAD_ACTIVITIES.filter((a) => a.group === groupFilter),
    [groupFilter]
  );

  const filteredLeads = useMemo(() => {
    const q = search.trim().toLowerCase();
    return leads.filter((lead) => {
      const kind = getLeadRecordType(lead);
      if (recordFilter !== 'all' && kind !== recordFilter) return false;
      if (!q) return true;
      return (
        lead.company.toLowerCase().includes(q) ||
        lead.contactName.toLowerCase().includes(q) ||
        (lead.leadCode || '').toLowerCase().includes(q) ||
        (lead.leadOwner || '').toLowerCase().includes(q)
      );
    });
  }, [leads, recordFilter, search]);

  const rows = useMemo(() => {
    const result: {
      lead: Lead;
      step: LeadActivityMeta;
      status: LeadActivityStatus;
      completedDate: string;
    }[] = [];

    for (const lead of filteredLeads) {
      for (const step of visibleSteps) {
        const status: LeadActivityStatus = lead.activities?.[step.key] ?? 'pending';
        if (statusFilter !== 'all' && status !== statusFilter) continue;
        result.push({
          lead,
          step,
          status,
          completedDate: lead.activityDates?.[step.key] || '',
        });
      }
    }

    return result;
  }, [filteredLeads, visibleSteps, statusFilter]);

  const summary = useMemo(() => {
    let done = 0;
    let na = 0;
    let pending = 0;
    for (const lead of leads) {
      const p = calculateLeadActivityProgress(lead.activities);
      done += p.done;
      na += p.na;
      pending += p.pending;
    }
    return { done, na, pending };
  }, [leads]);

  const handleToggle = async (
    lead: Lead,
    key: LeadActivityKey,
    nextStatus: LeadActivityStatus
  ) => {
    const token = `${lead.id}:${key}`;
    setBusyKey(token);
    try {
      const nextActivities = { ...(lead.activities ?? {}), [key]: nextStatus };
      const nextDates = { ...(lead.activityDates ?? {}) };
      if (nextStatus === 'done') {
        nextDates[key] = todayIso;
      } else {
        delete nextDates[key];
      }
      await onUpdateLead(lead.id, {
        activities: nextActivities,
        activityDates: nextDates,
      });
    } finally {
      setBusyKey(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight text-[#0A0A0A]">
            22-Step Activity Tracker
          </h1>
          <p className="mt-1 text-sm text-[#687080] tabular-nums">
            {summary.pending} pending · {summary.done} completed · {summary.na} N/A across{' '}
            {leads.length} CRM record{leads.length === 1 ? '' : 's'}
          </p>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white border border-[#E5E5E2] rounded-lg p-3 flex flex-wrap items-center gap-2.5">
        <div className="relative flex-1 min-w-[200px] max-w-xs">
          <Search
            className="w-4 h-4 text-[#687080] absolute left-3 top-1/2 -translate-y-1/2"
            aria-hidden="true"
          />
          <label htmlFor="activity-search" className="sr-only">
            Search activities
          </label>
          <input
            id="activity-search"
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search lead ID, business, owner..."
            className="w-full pl-9 pr-3 py-1.5 text-sm border border-[#D0D5DD] rounded-md focus:outline-none focus:ring-2 focus:ring-[#FECD04]/45 focus:border-[#0A0A0A]"
          />
        </div>

        <label htmlFor="activity-record-filter" className="sr-only">
          Filter record type
        </label>
        <select
          id="activity-record-filter"
          value={recordFilter}
          onChange={(e) => setRecordFilter(e.target.value as 'all' | 'lead' | 'opportunity')}
          className="px-3 py-1.5 text-sm bg-white border border-[#D0D5DD] rounded-md text-[#0A0A0A]"
        >
          <option value="all">Leads &amp; Opportunities</option>
          <option value="lead">Leads only</option>
          <option value="opportunity">Opportunities only</option>
        </select>

        <label htmlFor="activity-group-filter" className="sr-only">
          Filter activity group
        </label>
        <select
          id="activity-group-filter"
          value={groupFilter}
          onChange={(e) =>
            setGroupFilter(e.target.value as 'all' | LeadActivityMeta['group'])
          }
          className="px-3 py-1.5 text-sm bg-white border border-[#D0D5DD] rounded-md text-[#0A0A0A]"
        >
          <option value="all">All 4 groups (22 steps)</option>
          {LEAD_ACTIVITY_GROUPS.map((g) => (
            <option key={g.id} value={g.id}>
              {g.label}
            </option>
          ))}
        </select>

        <label htmlFor="activity-status-filter" className="sr-only">
          Filter status
        </label>
        <select
          id="activity-status-filter"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as 'all' | LeadActivityStatus)}
          className="px-3 py-1.5 text-sm bg-white border border-[#D0D5DD] rounded-md text-[#0A0A0A]"
        >
          <option value="pending">Pending</option>
          <option value="done">Completed</option>
          <option value="na">N/A</option>
          <option value="all">All statuses</option>
        </select>
      </div>

      {/* Table */}
      <div className="bg-white border border-[#E5E5E2] rounded-lg overflow-x-auto">
        {leads.length === 0 ? (
          <div className="py-16 px-6 text-center">
            <h2 className="text-base font-semibold text-[#0A0A0A]">No CRM records yet</h2>
            <p className="mt-1 text-sm text-[#687080]">
              Add a lead to start tracking all 22 verification, outreach, follow-up, and closing steps.
            </p>
          </div>
        ) : rows.length === 0 ? (
          <div className="py-12 px-6 text-center text-sm text-[#687080]">
            No activity items match your current filters.
          </div>
        ) : (
          <table className="w-full text-left border-collapse min-w-[780px]">
            <thead>
              <tr className="border-b border-[#E5E5E2] text-xs font-medium text-[#687080] bg-[#FAF9F7]">
                <th className="py-3 px-4">Step</th>
                <th className="py-3 px-4">Lead / Opportunity</th>
                <th className="py-3 px-4">Owner / Unit</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Mark</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E5E5E2] text-sm">
              {rows.slice(0, 150).map(({ lead, step, status, completedDate }) => {
                const isDone = status === 'done';
                const isNa = status === 'na';
                const isBusy = busyKey === `${lead.id}:${step.key}`;
                const kind = getLeadRecordType(lead);

                return (
                  <tr
                    key={`${lead.id}-${step.key}`}
                    className="hover:bg-[#F7F7F5] transition-colors"
                  >
                    <td className="py-3 px-4">
                      <p className="text-xs font-medium text-[#0A0A0A]">
                        <span className="font-mono text-[#687080] mr-1.5 tabular-nums">
                          {String(step.order).padStart(2, '0')}.
                        </span>
                        {step.label}
                      </p>
                    </td>
                    <td className="py-3 px-4">
                      <p className="text-xs font-semibold text-[#0A0A0A]">
                        {lead.company}
                        <span className="ml-2 font-mono text-[10px] font-normal text-[#687080] uppercase">
                          {kind}
                        </span>
                      </p>
                      <p className="text-[11px] text-[#687080]">
                        {lead.leadCode ? `${lead.leadCode} · ` : ''}
                        {lead.contactName}
                      </p>
                    </td>
                    <td className="py-3 px-4 text-xs text-[#525866]">
                      {lead.leadOwner || '—'}
                      <span className="block font-mono text-[10px] text-[#687080]">
                        {lead.businessUnit ?? 'ADCA'}
                      </span>
                    </td>
                    <td className="py-3 px-4">
                      <span
                        className={`text-xs font-medium ${
                          isDone
                            ? 'text-[#15803D]'
                            : isNa
                            ? 'text-[#687080]'
                            : 'text-[#8A6D00]'
                        }`}
                      >
                        {isDone
                          ? completedDate
                            ? `Done (${completedDate})`
                            : 'Done'
                          : isNa
                          ? 'N/A'
                          : 'Pending'}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() =>
                            void handleToggle(lead, step.key, isDone ? 'pending' : 'done')
                          }
                          className={`inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold rounded transition-colors disabled:opacity-50 ${
                            isDone
                              ? 'bg-[#DCFCE7] text-[#15803D]'
                              : 'bg-[#F2F2EE] text-[#0A0A0A] hover:bg-[#FECD04]'
                          }`}
                        >
                          <Check className="w-3 h-3" />
                          Done
                        </button>
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() =>
                            void handleToggle(lead, step.key, isNa ? 'pending' : 'na')
                          }
                          className={`inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold rounded transition-colors disabled:opacity-50 ${
                            isNa
                              ? 'bg-[#0A0A0A] text-white'
                              : 'text-[#687080] hover:bg-[#F2F2EE]'
                          }`}
                        >
                          <Minus className="w-3 h-3" />
                          N/A
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
        {rows.length > 150 && (
          <p className="px-4 py-3 text-xs text-[#687080] border-t border-[#E5E5E2]">
            Showing first 150 of {rows.length} matching activity items. Filter by group or search to narrow down.
          </p>
        )}
      </div>
    </div>
  );
}
