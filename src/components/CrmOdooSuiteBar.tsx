import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import {
  Bar,
  BarChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { AlertTriangle, Target } from 'lucide-react';
import { formatCurrency } from '../lib/domain';
import { computeCrmForecast, DEFAULT_LOST_REASONS } from '../lib/odooSuite';
import { loadWorkspaceSetting, saveWorkspaceSetting } from '../lib/workspaceSettings';
import type { Lead } from '../types/crm';

export type CrmSuiteTab = 'workspace' | 'lost';

interface CrmOdooSuiteBarProps {
  activeTab: CrmSuiteTab;
  onChangeTab: (tab: CrmSuiteTab) => void;
  leads: Lead[];
  currentUserUid: string;
}

export function CrmOdooSuiteBar({
  activeTab,
  onChangeTab,
  leads,
  currentUserUid,
}: CrmOdooSuiteBarProps) {
  const lostReasonsKey = `akshar_crm_lost_reasons_${currentUserUid || 'workspace'}`;

  const [lostReasons, setLostReasons] = useState<string[]>([...DEFAULT_LOST_REASONS]);
  const [newLostReason, setNewLostReason] = useState('');
  const lostLoadedRef = useRef(false);

  useEffect(() => {
    let active = true;
    void loadWorkspaceSetting<string[]>('crm_lost_reasons', [...DEFAULT_LOST_REASONS], {
      legacyLocalStorageKey: lostReasonsKey,
      currentUserUid,
    }).then((loaded) => {
      if (!active) return;
      setLostReasons(Array.isArray(loaded) && loaded.length > 0 ? loaded : [...DEFAULT_LOST_REASONS]);
      lostLoadedRef.current = true;
    });
    return () => {
      active = false;
    };
  }, [currentUserUid, lostReasonsKey]);

  const persistLostReasons = (next: string[]) => {
    setLostReasons(next);
    if (!lostLoadedRef.current || !currentUserUid) return;
    void saveWorkspaceSetting('crm_lost_reasons', next, currentUserUid).catch(() => {});
  };

  const forecast = useMemo(() => computeCrmForecast(leads), [leads]);

  const handleAddLostReason = (e: FormEvent) => {
    e.preventDefault();
    const clean = newLostReason.trim();
    if (!clean || lostReasons.includes(clean)) return;
    persistLostReasons([...lostReasons, clean]);
    setNewLostReason('');
  };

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
            <h3 className="text-sm font-semibold text-[#0A0A0A]">Lost Reasons Catalog</h3>
            <form onSubmit={handleAddLostReason} className="flex gap-2">
              <input
                type="text"
                aria-label="New lost reason"
                value={newLostReason}
                onChange={(e) => setNewLostReason(e.target.value)}
                placeholder="Add custom lost reason..."
                className="flex-1 min-w-0 px-3 py-2 text-xs border border-[#D0D5DD] rounded-md"
              />
              <button
                type="submit"
                className="px-3.5 py-2 text-xs font-semibold bg-[#0A0A0A] text-white rounded-md whitespace-nowrap shrink-0"
              >
                Add
              </button>
            </form>
            <div className="flex flex-wrap gap-2 pt-1">
              {lostReasons.map((reason) => (
                <span
                  key={reason}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-[#F7F7F5] border border-[#E5E5E2] text-xs font-medium text-[#0A0A0A]"
                >
                  {reason}
                  <button
                    type="button"
                    aria-label={`Remove lost reason ${reason}`}
                    onClick={() => persistLostReasons(lostReasons.filter((r) => r !== reason))}
                    className="p-0.5 text-[#9CA3AF] hover:text-[#DC2626]"
                  >
                    ×
                  </button>
                </span>
              ))}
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
