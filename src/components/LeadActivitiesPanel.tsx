import { ArrowRight, Check, Minus } from 'lucide-react';
import {
  calculateLeadActivityProgress,
  LEAD_ACTIVITIES,
  LEAD_ACTIVITY_GROUPS,
} from '../lib/domain';
import type { Lead, LeadActivityKey, LeadActivityStatus } from '../types/crm';

interface LeadActivitiesPanelProps {
  lead: Lead;
  isLeadRecord: boolean;
  onUpdateActivity: (
    lead: Lead,
    key: LeadActivityKey,
    status: LeadActivityStatus
  ) => Promise<void>;
  onConvertToOpportunity?: (lead: Lead) => Promise<void>;
}

export function LeadActivitiesPanel({
  lead,
  isLeadRecord,
  onUpdateActivity,
  onConvertToOpportunity,
}: LeadActivitiesPanelProps) {
  const progress = calculateLeadActivityProgress(lead.activities);

  return (
    <div className="space-y-5">
      {/* Progress summary */}
      <div className="bg-[#FAF9F7] border border-[#E5E5E2] rounded-lg p-4">
        <div className="flex items-baseline justify-between gap-2">
          <div>
            <p className="text-xs font-medium text-[#525866]">Activity progress</p>
            <p className="mt-0.5 font-mono text-lg font-semibold text-[#0A0A0A] tabular-nums">
              {progress.done} / {progress.total - progress.na} completed
              <span className="ml-2 text-xs font-normal text-[#687080]">
                ({progress.percent}%)
              </span>
            </p>
          </div>
          {progress.na > 0 && (
            <span className="text-[11px] text-[#687080] tabular-nums">
              {progress.na} N/A
            </span>
          )}
        </div>
        <div className="mt-2.5 h-1.5 w-full bg-[#E5E5E2] rounded-full overflow-hidden">
          <div
            className="h-full bg-[#FECD04] transition-all"
            style={{ width: `${progress.percent}%` }}
          />
        </div>
        {progress.nextPendingLabel && (
          <p className="mt-2 text-xs text-[#687080] truncate">
            Next step: <span className="text-[#0A0A0A] font-medium">{progress.nextPendingLabel}</span>
          </p>
        )}
      </div>

      {isLeadRecord && onConvertToOpportunity && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-[#FFF8D6]/55 border border-[#FECD04] rounded-lg px-4 py-3">
          <div>
            <p className="text-xs font-semibold text-[#0A0A0A]">Ready to move into pipeline?</p>
            <p className="text-[11px] text-[#525866]">
              Convert this lead to an Opportunity to track it across Kanban stages and quotes.
            </p>
          </div>
          <button
            type="button"
            onClick={() => void onConvertToOpportunity(lead)}
            className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-[#0A0A0A] hover:bg-[#222222] rounded-md transition-colors whitespace-nowrap shrink-0"
          >
            Convert to Opportunity
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* 4 grouped checklist stages (22 exact steps) */}
      <div className="space-y-5">
        {LEAD_ACTIVITY_GROUPS.map((group) => {
          const items = LEAD_ACTIVITIES.filter((a) => a.group === group.id);
          const groupDone = items.filter(
            (a) => (lead.activities?.[a.key] ?? 'pending') === 'done'
          ).length;

          return (
            <section key={group.id}>
              <div className="flex items-center justify-between pb-2 border-b border-[#E5E5E2]">
                <h3 className="text-xs font-semibold text-[#0A0A0A]">{group.label}</h3>
                <span className="font-mono text-[11px] text-[#687080] tabular-nums">
                  {groupDone}/{items.length}
                </span>
              </div>
              <ul className="divide-y divide-[#F0F1F4]">
                {items.map((item) => {
                  const status: LeadActivityStatus = lead.activities?.[item.key] ?? 'pending';
                  const completedDate = lead.activityDates?.[item.key] || '';
                  const isDone = status === 'done';
                  const isNa = status === 'na';

                  return (
                    <li
                      key={item.key}
                      className="py-2.5 flex items-center justify-between gap-3"
                    >
                      <div className="flex items-start gap-2.5 min-w-0">
                        <button
                          type="button"
                          onClick={() =>
                            void onUpdateActivity(lead, item.key, isDone ? 'pending' : 'done')
                          }
                          aria-label={
                            isDone ? `Mark "${item.label}" pending` : `Mark "${item.label}" done`
                          }
                          className={`mt-0.5 w-5 h-5 shrink-0 rounded border flex items-center justify-center transition-colors ${
                            isDone
                              ? 'bg-[#16A34A] border-[#16A34A] text-white'
                              : isNa
                              ? 'bg-[#F2F2EE] border-[#D0D5DD] text-[#687080]'
                              : 'bg-white border-[#B4BAC5] hover:border-[#0A0A0A]'
                          }`}
                        >
                          {isDone ? (
                            <Check className="w-3.5 h-3.5" />
                          ) : isNa ? (
                            <Minus className="w-3 h-3" />
                          ) : null}
                        </button>
                        <div className="min-w-0">
                          <p
                            className={`text-xs font-medium leading-snug ${
                              isDone
                                ? 'text-[#525866] line-through'
                                : isNa
                                ? 'text-[#8A92A0] line-through'
                                : 'text-[#0A0A0A]'
                            }`}
                          >
                            <span className="font-mono text-[#687080] mr-1.5 tabular-nums">
                              {String(item.order).padStart(2, '0')}.
                            </span>
                            {item.label}
                          </p>
                          {isDone && completedDate && (
                            <p className="text-[10px] font-mono text-[#687080] tabular-nums mt-0.5">
                              Done {completedDate}
                            </p>
                          )}
                        </div>
                      </div>

                      <div className="inline-flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() =>
                            void onUpdateActivity(lead, item.key, isDone ? 'pending' : 'done')
                          }
                          className={`px-2 py-1 text-[10px] font-semibold rounded transition-colors ${
                            isDone
                              ? 'bg-[#DCFCE7] text-[#15803D]'
                              : 'text-[#525866] hover:bg-[#F2F2EE]'
                          }`}
                        >
                          Done
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            void onUpdateActivity(lead, item.key, isNa ? 'pending' : 'na')
                          }
                          className={`px-2 py-1 text-[10px] font-semibold rounded transition-colors ${
                            isNa
                              ? 'bg-[#E5E5E2] text-[#0A0A0A]'
                              : 'text-[#687080] hover:bg-[#F2F2EE]'
                          }`}
                        >
                          N/A
                        </button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            </section>
          );
        })}
      </div>
    </div>
  );
}
