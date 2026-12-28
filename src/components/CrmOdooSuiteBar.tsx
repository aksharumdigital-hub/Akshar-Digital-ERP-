import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import {
  Bar,
  BarChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  AlertTriangle,
  Award,
  BarChart3,
  CheckCircle2,
  GitBranch,
  Plus,
  ShoppingCart,
  Target,
  Trash2,
  TrendingUp,
} from 'lucide-react';
import { formatCurrency } from '../lib/domain';
import {
  computeCrmForecast,
  computeLeadScore,
  DEFAULT_LOST_REASONS,
  detectDuplicateLeads,
  extractRecurringRevenue,
  getActivitiesByLeadId,
  type CrmAssignmentRule,
} from '../lib/odooSuite';
import { loadWorkspaceSetting, saveWorkspaceSetting } from '../lib/workspaceSettings';
import type { BusinessUnit, Lead, LeadActivityItem } from '../types/crm';
import type { AssignableUserOption } from './CrmModule';

export type CrmSuiteTab = 'workspace' | 'forecast' | 'scoring' | 'teams' | 'lost';

interface CrmOdooSuiteBarProps {
  activeTab: CrmSuiteTab;
  onChangeTab: (tab: CrmSuiteTab) => void;
  leads: Lead[];
  activities: LeadActivityItem[];
  assignableUsers: AssignableUserOption[];
  currentUserUid: string;
  onOpenLead?: (leadId: string) => void;
  onCreateQuotation?: (lead: Lead) => void;
}

export function CrmOdooSuiteBar({
  activeTab,
  onChangeTab,
  leads,
  activities,
  assignableUsers,
  currentUserUid,
  onOpenLead,
  onCreateQuotation,
}: CrmOdooSuiteBarProps) {
  const rulesKey = `akshar_crm_assignment_rules_${currentUserUid || 'workspace'}`;
  const lostReasonsKey = `akshar_crm_lost_reasons_${currentUserUid || 'workspace'}`;

  const [rules, setRules] = useState<CrmAssignmentRule[]>([]);
  const [lostReasons, setLostReasons] = useState<string[]>([...DEFAULT_LOST_REASONS]);
  const rulesLoadedRef = useRef(false);
  const lostLoadedRef = useRef(false);

  useEffect(() => {
    let active = true;
    void loadWorkspaceSetting<CrmAssignmentRule[]>('crm_rules', [], {
      legacyLocalStorageKey: rulesKey,
      currentUserUid,
    }).then((loaded) => {
      if (!active) return;
      setRules(Array.isArray(loaded) ? loaded : []);
      rulesLoadedRef.current = true;
    });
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
  }, [currentUserUid, rulesKey, lostReasonsKey]);

  const persistRules = (next: CrmAssignmentRule[]) => {
    setRules(next);
    if (!rulesLoadedRef.current || !currentUserUid) return;
    void saveWorkspaceSetting('crm_rules', next, currentUserUid).catch(() => {});
  };

  const persistLostReasons = (next: string[]) => {
    setLostReasons(next);
    if (!lostLoadedRef.current || !currentUserUid) return;
    void saveWorkspaceSetting('crm_lost_reasons', next, currentUserUid).catch(() => {});
  };

  const [ruleName, setRuleName] = useState('');
  const [ruleSource, setRuleSource] = useState('ALL');
  const [ruleUnit, setRuleUnit] = useState<'ALL' | BusinessUnit>('ALL');
  const [ruleMinRev, setRuleMinRev] = useState('0');
  const [ruleAssignee, setRuleAssignee] = useState(assignableUsers[0]?.uid || '');
  const [newLostReason, setNewLostReason] = useState('');

  const activityCounts = useMemo(() => getActivitiesByLeadId(activities), [activities]);
  const forecast = useMemo(() => computeCrmForecast(leads), [leads]);
  const duplicates = useMemo(() => detectDuplicateLeads(leads), [leads]);

  const scoredLeads = useMemo(
    () =>
      leads
        .filter((l) => l.stage !== 'won' && l.stage !== 'lost')
        .map((lead) => ({
          lead,
          score: computeLeadScore(lead, activityCounts.get(lead.id) || 0),
          mrr: extractRecurringRevenue(lead.notes),
          dup: duplicates.get(lead.id) || null,
        }))
        .sort((a, b) => b.score.score - a.score.score),
    [leads, activityCounts, duplicates]
  );

  const handleAddRule = (e: FormEvent) => {
    e.preventDefault();
    if (!ruleName.trim()) return;
    const assignee = assignableUsers.find((u) => u.uid === ruleAssignee) || assignableUsers[0];
    if (!assignee) return;
    persistRules([
      {
        id: `rule_${Date.now()}`,
        name: ruleName.trim(),
        sourceMatch: ruleSource.trim() || 'ALL',
        unitMatch: ruleUnit,
        minRevenue: Number(ruleMinRev) || 0,
        assignToUid: assignee.uid,
        assignToName: assignee.name,
        active: true,
      },
      ...rules,
    ]);
    setRuleName('');
    setRuleMinRev('0');
  };

  const handleAddLostReason = (e: FormEvent) => {
    e.preventDefault();
    const clean = newLostReason.trim();
    if (!clean || lostReasons.includes(clean)) return;
    persistLostReasons([...lostReasons, clean]);
    setNewLostReason('');
  };

  const tabs: { id: CrmSuiteTab; label: string; icon: typeof Target; badge?: number }[] = [
    { id: 'workspace', label: 'Pipeline & Leads', icon: Target },
    { id: 'forecast', label: 'Forecast & Attribution', icon: TrendingUp },
    {
      id: 'scoring',
      label: 'AI Lead Scoring',
      icon: Award,
      badge: duplicates.size > 0 ? duplicates.size : undefined,
    },
    { id: 'teams', label: 'Assignment Rules', icon: GitBranch, badge: rules.length || undefined },
    { id: 'lost', label: 'Lost Reasons', icon: AlertTriangle },
  ];

  return (
    <div className="space-y-4 mb-5">
      {/* Compact Odoo CRM Top Suite Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-white border border-[#E5E5E2] rounded-xl px-3 py-2">
        <div className="flex flex-wrap items-center gap-1">
          {tabs.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => onChangeTab(item.id)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold transition-colors ${
                activeTab === item.id
                  ? 'bg-[#0A0A0A] text-white'
                  : 'text-[#525866] hover:bg-[#F7F7F5] hover:text-[#0A0A0A]'
              }`}
            >
              <item.icon className="w-3.5 h-3.5" />
              {item.label}
              {item.badge !== undefined && (
                <span
                  className={`ml-0.5 px-1.5 py-0.5 rounded-full text-[10px] font-bold ${
                    activeTab === item.id ? 'bg-[#FECD04] text-[#0A0A0A]' : 'bg-[#EFEFEA] text-[#0A0A0A]'
                  }`}
                >
                  {item.badge}
                </span>
              )}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-3 text-[11px] font-mono text-[#525866] pr-1">
          <span>
            Weighted: <strong className="text-[#0A0A0A]">{formatCurrency(forecast.totalWeighted)}</strong>
          </span>
          <span className="hidden sm:inline">
            Win Rate: <strong className="text-[#15803D]">{forecast.winRatePercent}%</strong>
          </span>
          {duplicates.size > 0 && (
            <span className="hidden md:inline text-[#B45309] font-semibold">
              {duplicates.size} dup{duplicates.size === 1 ? '' : 's'}
            </span>
          )}
        </div>
      </div>

      {/* Forecast & Marketing Attribution */}
      {activeTab === 'forecast' && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="bg-white border border-[#E5E5E2] rounded-xl p-4">
              <p className="text-[11px] font-medium uppercase tracking-wider text-[#687080]">Expected Pipeline</p>
              <p className="mt-1 font-display text-xl font-semibold text-[#0A0A0A] tabular-nums">
                {formatCurrency(forecast.totalExpected)}
              </p>
            </div>
            <div className="bg-white border border-[#E5E5E2] rounded-xl p-4">
              <p className="text-[11px] font-medium uppercase tracking-wider text-[#687080]">Weighted Forecast</p>
              <p className="mt-1 font-display text-xl font-semibold text-[#15803D] tabular-nums">
                {formatCurrency(forecast.totalWeighted)}
              </p>
            </div>
            <div className="bg-white border border-[#E5E5E2] rounded-xl p-4">
              <p className="text-[11px] font-medium uppercase tracking-wider text-[#687080]">Recurring MRR</p>
              <p className="mt-1 font-display text-xl font-semibold text-[#0369A1] tabular-nums">
                {formatCurrency(forecast.totalMrr)}
              </p>
            </div>
            <div className="bg-white border border-[#E5E5E2] rounded-xl p-4">
              <p className="text-[11px] font-medium uppercase tracking-wider text-[#687080]">Close Win Rate</p>
              <p className="mt-1 font-display text-xl font-semibold text-[#0A0A0A] tabular-nums">
                {forecast.winRatePercent}%
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="bg-white border border-[#E5E5E2] rounded-xl p-5">
              <h3 className="text-sm font-semibold text-[#0A0A0A] mb-3 flex items-center gap-2">
                <BarChart3 className="w-4 h-4" />
                Monthly Revenue Forecast
              </h3>
              {forecast.months.length === 0 ? (
                <p className="text-xs text-[#687080] py-10 text-center">Add expected close dates on deals to view monthly forecast.</p>
              ) : (
                <div className="h-[240px]">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={forecast.months}>
                      <XAxis dataKey="label" tick={{ fontSize: 11 }} />
                      <YAxis tick={{ fontSize: 11 }} />
                      <Tooltip />
                      <Bar dataKey="expectedRevenue" name="Expected" fill="#E5E5E2" radius={[4, 4, 0, 0]} />
                      <Bar dataKey="weightedRevenue" name="Weighted" fill="#FECD04" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </div>

            <div className="bg-white border border-[#E5E5E2] rounded-xl p-5">
              <h3 className="text-sm font-semibold text-[#0A0A0A] mb-3">Marketing Source Attribution</h3>
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="border-b border-[#E5E5E2] text-[#687080]">
                      <th className="text-left py-2">Source</th>
                      <th className="text-right py-2">Leads</th>
                      <th className="text-right py-2">Pipeline</th>
                      <th className="text-right py-2">Won</th>
                    </tr>
                  </thead>
                  <tbody>
                    {forecast.sourceAttribution.slice(0, 10).map((row) => (
                      <tr key={row.source} className="border-b border-[#F4F4F1]">
                        <td className="py-2 font-medium text-[#0A0A0A]">{row.source}</td>
                        <td className="py-2 text-right tabular-nums">{row.count}</td>
                        <td className="py-2 text-right tabular-nums">{formatCurrency(row.value)}</td>
                        <td className="py-2 text-right tabular-nums text-[#15803D] font-semibold">
                          {formatCurrency(row.wonValue)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Predictive Lead Scoring & Duplicate Detection */}
      {activeTab === 'scoring' && (
        <div className="bg-white border border-[#E5E5E2] rounded-xl overflow-x-auto">
          <div className="px-4 py-3 border-b border-[#E5E5E2] flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-semibold text-[#0A0A0A]">Predictive Lead Score &amp; Duplicate Audit</h3>
              <p className="text-[11px] text-[#687080]">
                Scored 0–100 using deal value, probability, contact completeness, stage velocity, and outreach activities.
              </p>
            </div>
            {duplicates.size > 0 && (
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-[#FEF3C7] text-[#92400E] text-[11px] font-semibold">
                <AlertTriangle className="w-3.5 h-3.5" />
                {duplicates.size} potential duplicate{duplicates.size === 1 ? '' : 's'} flagged
              </span>
            )}
          </div>
          <table className="w-full min-w-[740px] text-xs">
            <thead>
              <tr className="border-b border-[#E5E5E2] bg-[#FAF9F6]">
                <th className="text-left px-4 py-2.5 font-semibold text-[#525866]">Lead / Opportunity</th>
                <th className="text-left px-3 py-2.5 font-semibold text-[#525866]">Stage</th>
                <th className="text-right px-3 py-2.5 font-semibold text-[#525866]">Value</th>
                <th className="text-center px-3 py-2.5 font-semibold text-[#525866]">Score</th>
                <th className="text-left px-3 py-2.5 font-semibold text-[#525866]">Signals</th>
                <th className="text-right px-4 py-2.5 font-semibold text-[#525866]">Actions</th>
              </tr>
            </thead>
            <tbody>
              {scoredLeads.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-[#687080]">No open leads to score.</td>
                </tr>
              ) : (
                scoredLeads.slice(0, 40).map(({ lead, score, dup }) => (
                  <tr key={lead.id} className="border-b border-[#F0F0EC] hover:bg-[#FAF9F6]">
                    <td className="px-4 py-2.5">
                      <button
                        type="button"
                        onClick={() => onOpenLead?.(lead.id)}
                        className="font-semibold text-[#0A0A0A] hover:underline text-left"
                      >
                        {lead.title}
                      </button>
                      <div className="text-[11px] text-[#687080] flex items-center gap-2">
                        <span>{lead.company}</span>
                        {dup && (
                          <span className="px-1.5 py-0.5 rounded bg-[#FEF3C7] text-[#92400E] text-[10px] font-semibold">
                            Dup: {dup.reason}
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="px-3 py-2.5 capitalize text-[#525866]">{lead.stage}</td>
                    <td className="px-3 py-2.5 text-right tabular-nums font-medium">
                      {formatCurrency(lead.expectedRevenue || 0)}
                    </td>
                    <td className="px-3 py-2.5 text-center">
                      <span
                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold ${
                          score.grade === 'Hot'
                            ? 'bg-[#DCFCE7] text-[#15803D]'
                            : score.grade === 'Warm'
                              ? 'bg-[#FEF3C7] text-[#B45309]'
                              : 'bg-[#F2F2EE] text-[#525866]'
                        }`}
                      >
                        {score.score} · {score.grade}
                      </span>
                    </td>
                    <td className="px-3 py-2.5 text-[11px] text-[#687080]">
                      {score.factors.slice(0, 2).join(' · ') || 'Needs enrichment'}
                    </td>
                    <td className="px-4 py-2.5 text-right">
                      {onCreateQuotation && (
                        <button
                          type="button"
                          onClick={() => onCreateQuotation(lead)}
                          className="inline-flex items-center gap-1 px-2 py-1 rounded bg-[#0A0A0A] text-white text-[10px] font-semibold hover:bg-[#222222]"
                        >
                          <ShoppingCart className="w-3 h-3" />
                          New Quote
                        </button>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}

      {/* Sales Teams & Auto-Assignment Rules */}
      {activeTab === 'teams' && (
        <div className="bg-white border border-[#E5E5E2] rounded-xl p-5 space-y-4">
          <div>
            <h3 className="text-sm font-semibold text-[#0A0A0A]">Lead Auto-Assignment Rules</h3>
            <p className="text-xs text-[#687080]">
              Define routing rules by business unit, lead source, and minimum deal value to auto-assign reps.
            </p>
          </div>
          <form onSubmit={handleAddRule} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-2 items-end">
            <input
              type="text"
              required
              value={ruleName}
              onChange={(e) => setRuleName(e.target.value)}
              placeholder="Rule name"
              className="px-3 py-2 text-xs border border-[#D0D5DD] rounded-md"
            />
            <input
              type="text"
              value={ruleSource}
              onChange={(e) => setRuleSource(e.target.value)}
              placeholder="Source (or ALL)"
              className="px-3 py-2 text-xs border border-[#D0D5DD] rounded-md"
            />
            <select
              value={ruleUnit}
              onChange={(e) => setRuleUnit(e.target.value as 'ALL' | BusinessUnit)}
              className="px-3 py-2 text-xs border border-[#D0D5DD] rounded-md bg-white"
            >
              <option value="ALL">All Units</option>
              <option value="ADCA">ADCA</option>
              <option value="SB">SB</option>
              <option value="SBS">SBS</option>
            </select>
            <input
              type="number"
              min="0"
              value={ruleMinRev}
              onChange={(e) => setRuleMinRev(e.target.value)}
              placeholder="Min value"
              className="px-3 py-2 text-xs border border-[#D0D5DD] rounded-md"
            />
            <select
              value={ruleAssignee}
              onChange={(e) => setRuleAssignee(e.target.value)}
              className="px-3 py-2 text-xs border border-[#D0D5DD] rounded-md bg-white"
            >
              {assignableUsers.map((u) => (
                <option key={u.uid} value={u.uid}>
                  {u.name}
                </option>
              ))}
            </select>
            <button
              type="submit"
              className="inline-flex items-center justify-center gap-1 px-3 py-2 text-xs font-semibold bg-[#FECD04] text-[#0A0A0A] rounded-md hover:bg-[#E5B800]"
            >
              <Plus className="w-3.5 h-3.5" />
              Add Rule
            </button>
          </form>

          {rules.length === 0 ? (
            <p className="text-xs text-[#687080] py-4 text-center">No routing rules configured yet.</p>
          ) : (
            <div className="divide-y divide-[#F0F0EC]">
              {rules.map((r) => (
                <div key={r.id} className="py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="flex flex-wrap items-center gap-2">
                    <CheckCircle2 className={`w-4 h-4 ${r.active ? 'text-[#15803D]' : 'text-[#9CA3AF]'}`} />
                    <span className="font-semibold text-[#0A0A0A]">{r.name}</span>
                    <span className="text-[#687080]">
                      Unit: {r.unitMatch} · Source: {r.sourceMatch} · Min: {formatCurrency(r.minRevenue)} →{' '}
                      <strong className="text-[#0A0A0A]">{r.assignToName}</strong>
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => persistRules(rules.filter((x) => x.id !== r.id))}
                    className="p-1 text-[#9CA3AF] hover:text-[#DC2626]"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Lost Reasons Catalog & Analytics */}
      {activeTab === 'lost' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="bg-white border border-[#E5E5E2] rounded-xl p-5 space-y-3">
            <h3 className="text-sm font-semibold text-[#0A0A0A]">Lost Reasons Catalog</h3>
            <form onSubmit={handleAddLostReason} className="flex gap-2">
              <input
                type="text"
                value={newLostReason}
                onChange={(e) => setNewLostReason(e.target.value)}
                placeholder="Add custom lost reason..."
                className="flex-1 px-3 py-2 text-xs border border-[#D0D5DD] rounded-md"
              />
              <button
                type="submit"
                className="px-3 py-2 text-xs font-semibold bg-[#0A0A0A] text-white rounded-md"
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
                    onClick={() => persistLostReasons(lostReasons.filter((r) => r !== reason))}
                    className="text-[#9CA3AF] hover:text-[#DC2626]"
                  >
                    ×
                  </button>
                </span>
              ))}
            </div>
          </div>

          <div className="bg-white border border-[#E5E5E2] rounded-xl p-5">
            <h3 className="text-sm font-semibold text-[#0A0A0A] mb-3">Lost Deal Breakdown</h3>
            {forecast.lostReasonCounts.length === 0 ? (
              <p className="text-xs text-[#687080] py-8 text-center">No lost deals recorded yet.</p>
            ) : (
              <div className="h-[220px]">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={forecast.lostReasonCounts}>
                    <XAxis dataKey="reason" tick={{ fontSize: 10 }} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                    <Tooltip />
                    <Bar dataKey="count" fill="#DC2626" radius={[6, 6, 0, 0]} />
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
