import { useMemo } from 'react';
import {
  Bar,
  BarChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { AlertTriangle, Settings2, Target } from 'lucide-react';
import { formatCurrency } from '../lib/domain';
import { computeCrmForecast } from '../lib/odooSuite';
import type { Lead } from '../types/crm';

export type CrmSuiteTab = 'workspace' | 'lost';

interface CrmOdooSuiteBarProps {
  activeTab: CrmSuiteTab;
  onChangeTab: (tab: CrmSuiteTab) => void;
  leads: Lead[];
  lostReasons: string[];
  onManageLostReasons?: () => void;
}

export function CrmOdooSuiteBar({
  activeTab,
  onChangeTab,
  leads,
  lostReasons,
  onManageLostReasons,
}: CrmOdooSuiteBarProps) {
  const forecast = useMemo(() => computeCrmForecast(leads), [leads]);

  const tabs: { id: CrmSuiteTab; label: string; icon: typeof Target }[] = [
    { id: 'workspace', label: 'Pipeline & Leads', icon: Target },
    { id: 'lost', label: 'Lost Reasons', icon: AlertTriangle },
  ];

  return (
    <div className="space-y-4 mb-5 min-w-0">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 bg-white border border-[#E5E5E2] rounded-xl px-3 py-2 min-w-0">
        <div className="flex items-center gap-1 overflow-x-auto no-scrollbar min-w-0 pb-0.5 sm:pb-0">
          {tabs.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => onChangeTab(item.id)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                activeTab === item.id
                  ? 'bg-[#0A0A0A] text-white'
                  : 'text-[#525866] hover:bg-[#F7F7F5] hover:text-[#0A0A0A]'
              }`}
            >
              <item.icon className="w-3.5 h-3.5 shrink-0" />
              {item.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] font-mono text-[#525866] px-1 sm:pr-1 shrink-0 tabular-nums">
          <span className="whitespace-nowrap">
            Weighted: <strong className="text-[#0A0A0A]">{formatCurrency(forecast.totalWeighted)}</strong>
          </span>
          <span className="whitespace-nowrap">
            Win Rate: <strong className="text-[#15803D]">{forecast.winRatePercent}%</strong>
          </span>
        </div>
      </div>

      {activeTab === 'lost' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="bg-white border border-[#E5E5E2] rounded-xl p-4 sm:p-5 space-y-3 min-w-0">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-semibold text-[#0A0A0A]">Configured Lost Reasons</h3>
                <p className="text-xs text-[#687080] mt-0.5">
                  Add, rename, or remove reasons in System Settings.
                </p>
              </div>
              {onManageLostReasons && (
                <button
                  type="button"
                  onClick={onManageLostReasons}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-[#0A0A0A] text-[#FECD04] hover:bg-[#222222] rounded-md whitespace-nowrap shrink-0 transition-colors"
                >
                  <Settings2 className="w-3.5 h-3.5 shrink-0" />
                  Manage in Settings
                </button>
              )}
            </div>
            <div className="flex flex-wrap gap-2 pt-1">
              {lostReasons.length === 0 ? (
                <p className="text-xs text-[#687080]">No lost reasons configured yet.</p>
              ) : (
                lostReasons.map((reason) => (
                  <span
                    key={reason}
                    className="inline-flex items-center px-2.5 py-1 rounded-md bg-[#F7F7F5] border border-[#E5E5E2] text-xs font-medium text-[#0A0A0A]"
                  >
                    {reason}
                  </span>
                ))
              )}
            </div>
          </div>

          <div className="bg-white border border-[#E5E5E2] rounded-xl p-4 sm:p-5 min-w-0">
            <h3 className="text-sm font-semibold text-[#0A0A0A] mb-3">Lost Deal Breakdown</h3>
            {forecast.lostReasonCounts.length === 0 ? (
              <p className="text-xs text-[#687080] py-8 text-center">No lost deals recorded yet.</p>
            ) : (
              <div className="h-[220px] w-full min-w-0">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={forecast.lostReasonCounts}>
                    <XAxis dataKey="reason" tick={{ fontSize: 10, fill: '#525866' }} axisLine={{ stroke: '#E4E6EB' }} tickLine={false} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#687080' }} axisLine={false} tickLine={false} />
                    <Tooltip contentStyle={{ borderColor: '#E4E6EB', borderRadius: 6, fontSize: 12 }} />
                    <Bar dataKey="count" name="Deals" fill="#DC2626" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
