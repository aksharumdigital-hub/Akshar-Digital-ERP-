import { useMemo } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  AlertTriangle,
  ArrowRight,
  Download,
  TrendingUp,
} from 'lucide-react';
import { formatCurrency } from '../lib/domain';
import {
  buildProfitLossCsv,
  computeErpProfitabilityAndKpis,
  triggerCsvDownload,
  type CreativeProof,
  type ErpSectionId,
  type RetainerPlan,
} from '../lib/erpCore';
import type {
  AgencyTask,
  BusinessUnit,
  Client,
  Expense,
  Invoice,
  Lead,
  Project,
  TeamMember,
  TimesheetEntry,
} from '../types/crm';

interface ErpDashboardViewProps {
  selectedUnit: 'ALL' | BusinessUnit;
  leads: Lead[];
  clients: Client[];
  projects: Project[];
  tasks: AgencyTask[];
  invoices: Invoice[];
  expenses: Expense[];
  retainers: RetainerPlan[];
  teamMembers: TeamMember[];
  timesheets: TimesheetEntry[];
  proofs: CreativeProof[];
  onNavigate: (section: ErpSectionId) => void;
}

export function ErpDashboardView({
  selectedUnit,
  leads,
  clients,
  projects,
  tasks,
  invoices,
  expenses,
  retainers,
  teamMembers,
  timesheets,
  proofs,
  onNavigate,
}: ErpDashboardViewProps) {
  const kpis = useMemo(
    () =>
      computeErpProfitabilityAndKpis({
        clients,
        projects,
        invoices,
        expenses,
        retainers,
        teamMembers,
        timesheets,
        proofs,
      }),
    [clients, projects, invoices, expenses, retainers, teamMembers, timesheets, proofs]
  );

  const openPipelineInr = useMemo(
    () =>
      leads
        .filter((l) => l.stage !== 'won' && l.stage !== 'lost')
        .reduce((s, l) => s + (l.expectedRevenue || 0), 0),
    [leads]
  );

  const chartData = useMemo(
    () =>
      kpis.clientPnl.slice(0, 6).map((row) => ({
        name: row.name.length > 14 ? `${row.name.slice(0, 12)}…` : row.name,
        Revenue: row.revenueInr,
        Profit: Math.max(0, row.netProfitInr),
        Cost: row.expensesInr + row.laborCostInr,
      })),
    [kpis.clientPnl]
  );

  const memberUtilization = useMemo(() => {
    const active = teamMembers.filter((m) => m.active);
    return active.slice(0, 8).map((m) => {
      const cap = m.weeklyCapacityHours || 40;
      const logged = timesheets
        .filter((t) => t.memberId === m.id || t.memberName === m.name)
        .reduce((s, t) => s + (t.hours || 0), 0);
      const projHours = projects
        .filter((p) => p.assigneeName === m.name)
        .reduce((s, p) => s + (p.hoursLogged || 0), 0);
      const hrs = Math.round((logged || projHours) * 10) / 10;
      const pct = cap > 0 ? Math.min(120, Math.round((hrs / cap) * 100)) : 0;
      return { id: m.id, name: m.name, role: m.role, hrs, cap, pct };
    });
  }, [teamMembers, timesheets, projects]);

  const unitBreakdown = useMemo(() => {
    const units: BusinessUnit[] = ['ADCA', 'SB', 'SBS'];
    return units.map((u) => {
      const uLeads = leads.filter((l) => (l.businessUnit ?? 'ADCA') === u);
      const uProj = projects.filter((p) => (p.businessUnit ?? 'ADCA') === u);
      const uInv = invoices.filter(
        (i) => (i.businessUnit ?? 'ADCA') === u && i.status !== 'void'
      );
      return {
        unit: u,
        pipeline: uLeads
          .filter((l) => l.stage !== 'lost')
          .reduce((s, l) => s + (l.expectedRevenue || 0), 0),
        activeProjects: uProj.filter((p) => p.status !== 'completed').length,
        invoiced: uInv.reduce((s, i) => s + (i.amount || 0), 0),
      };
    });
  }, [leads, projects, invoices]);

  const handleDownloadClientPnl = () => {
    const csv = buildProfitLossCsv(kpis.clientPnl, 'Client');
    triggerCsvDownload(`akshar-client-pnl-${selectedUnit.toLowerCase()}.csv`, csv);
  };

  const handleDownloadProjectPnl = () => {
    const csv = buildProfitLossCsv(kpis.projectPnl, 'Project');
    triggerCsvDownload(`akshar-project-pnl-${selectedUnit.toLowerCase()}.csv`, csv);
  };

  const openTasksCount = tasks.filter((t) => t.status !== 'done').length;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-[#666666]">
            Akshar Group of Companies · {selectedUnit === 'ALL' ? 'All Business Units' : selectedUnit}
          </p>
          <h1 className="mt-1 text-2xl sm:text-3xl font-semibold tracking-tight text-[#0A0A0A]">
            Executive Dashboard
          </h1>
          <p className="mt-1 text-sm text-[#525252]">
            Live agency snapshot across recurring revenue, profitability, utilization, and receivables.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleDownloadClientPnl}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-[#0A0A0A] bg-white border border-[#E5E5E2] hover:border-[#0A0A0A] rounded-md whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            Client P&amp;L CSV
          </button>
          <button
            type="button"
            onClick={handleDownloadProjectPnl}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-[#0A0A0A] bg-[#FECD04] hover:bg-[#E5B800] rounded-md whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            Project P&amp;L CSV
          </button>
        </div>
      </div>

      {/* Primary KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <button
          type="button"
          onClick={() => onNavigate('finance')}
          className="text-left bg-white border border-[#E5E5E2] hover:border-[#0A0A0A] rounded-lg p-5 transition-colors"
        >
          <p className="text-xs font-medium text-[#666666]">Monthly Recurring Revenue</p>
          <p className="mt-2 font-mono text-2xl font-semibold text-[#0A0A0A] tabular-nums">
            {formatCurrency(kpis.mrrInr, 'INR')}
          </p>
          <p className="mt-1.5 text-xs text-[#525252] tabular-nums">
            {retainers.filter((r) => r.status === 'active').length} active retainers ·{' '}
            {clients.filter((c) => c.status === 'active').length} active clients
          </p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('finance')}
          className="text-left bg-white border border-[#E5E5E2] hover:border-[#0A0A0A] rounded-lg p-5 transition-colors"
        >
          <p className="text-xs font-medium text-[#666666]">Agency Net Profit</p>
          <p
            className={`mt-2 font-mono text-2xl font-semibold tabular-nums ${
              kpis.netProfitInr >= 0 ? 'text-[#15803D]' : 'text-[#DC2626]'
            }`}
          >
            {formatCurrency(kpis.netProfitInr, 'INR')}
          </p>
          <p className="mt-1.5 text-xs text-[#525252] tabular-nums">
            {kpis.avgMarginPercent}% margin · {formatCurrency(kpis.totalRevenueInr, 'INR')} billed
          </p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('workforce')}
          className="text-left bg-white border border-[#E5E5E2] hover:border-[#0A0A0A] rounded-lg p-5 transition-colors"
        >
          <p className="text-xs font-medium text-[#666666]">Team Utilization</p>
          <p className="mt-2 font-mono text-2xl font-semibold text-[#0A0A0A] tabular-nums">
            {kpis.teamUtilizationPercent}%
          </p>
          <p className="mt-1.5 text-xs text-[#525252] tabular-nums">
            {kpis.billableHoursRatio}% billable ratio · {teamMembers.filter((m) => m.active).length} active members
          </p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('finance')}
          className="text-left bg-white border border-[#E5E5E2] hover:border-[#0A0A0A] rounded-lg p-5 transition-colors"
        >
          <p className="text-xs font-medium text-[#666666]">Overdue Receivables</p>
          <p
            className={`mt-2 font-mono text-2xl font-semibold tabular-nums ${
              kpis.overdueReceivablesInr > 0 ? 'text-[#DC2626]' : 'text-[#0A0A0A]'
            }`}
          >
            {formatCurrency(kpis.overdueReceivablesInr, 'INR')}
          </p>
          <p className="mt-1.5 text-xs text-[#525252] tabular-nums">
            {kpis.overdueCount} overdue invoices · {formatCurrency(openPipelineInr, 'INR')} open pipeline
          </p>
        </button>
      </div>

      {/* Main Analytics Row */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <section className="lg:col-span-2 bg-white border border-[#E5E5E2] rounded-lg p-5 sm:p-6">
          <div className="flex items-center justify-between gap-3 mb-4">
            <div>
              <h2 className="text-base font-semibold text-[#0A0A0A]">Client Revenue vs Cost</h2>
              <p className="text-xs text-[#666666]">Top accounts normalized in INR</p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('finance')}
              className="inline-flex items-center gap-1 text-xs font-medium text-[#0A0A0A] hover:text-[#8A6D00]"
            >
              Full P&amp;L <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
          {chartData.length === 0 ? (
            <div className="h-[260px] flex flex-col items-center justify-center text-center border border-dashed border-[#E5E5E2] rounded-md px-6">
              <TrendingUp className="w-6 h-6 text-[#666666] mb-2" />
              <p className="text-sm font-medium text-[#0A0A0A]">No billing data yet</p>
              <p className="mt-1 text-xs text-[#666666]">
                Create invoices, projects, or expenses to see real-time profitability charts.
              </p>
            </div>
          ) : (
            <div className="h-[260px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData} margin={{ top: 8, right: 12, left: 0, bottom: 4 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#EFEFEA" vertical={false} />
                  <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#525252' }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fontSize: 11, fill: '#666666' }} axisLine={false} tickLine={false} width={58} />
                  <Tooltip
                    formatter={(val) => formatCurrency(Number(val) || 0, 'INR')}
                    contentStyle={{
                      borderRadius: 8,
                      border: '1px solid #E5E5E2',
                      fontSize: 12,
                    }}
                  />
                  <Bar dataKey="Revenue" fill="#0A0A0A" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="Profit" fill="#FECD04" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="Cost" fill="#D4D4CF" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </section>

        <section className="bg-white border border-[#E5E5E2] rounded-lg p-5 sm:p-6 flex flex-col">
          <div className="flex items-center justify-between gap-2 mb-4">
            <div>
              <h2 className="text-base font-semibold text-[#0A0A0A]">Churn Risk Watch</h2>
              <p className="text-xs text-[#666666]">Overdue billing, paused projects, revision caps</p>
            </div>
            <AlertTriangle className="w-4 h-4 text-[#D97706] shrink-0" />
          </div>
          {kpis.churnRiskClients.length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center text-center py-8 border border-dashed border-[#E5E5E2] rounded-md px-4">
              <p className="text-sm font-medium text-[#15803D]">All active clients healthy</p>
              <p className="mt-1 text-xs text-[#666666]">
                No overdue balances, stalled projects, or maxed-out revision rounds detected.
              </p>
            </div>
          ) : (
            <ul className="divide-y divide-[#E5E5E2]">
              {kpis.churnRiskClients.slice(0, 6).map((risk) => (
                <li key={risk.clientName} className="py-3 first:pt-0 last:pb-0">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-medium text-[#0A0A0A] truncate">
                      {risk.clientName}
                    </span>
                    <span
                      className={`text-[11px] font-semibold uppercase tracking-wide shrink-0 ${
                        risk.riskLevel === 'high' ? 'text-[#DC2626]' : 'text-[#D97706]'
                      }`}
                    >
                      {risk.riskLevel} risk
                    </span>
                  </div>
                  <p className="mt-0.5 text-xs text-[#666666]">
                    {risk.reasons.join(' · ')}
                    {risk.overdueInr > 0 ? ` · ${formatCurrency(risk.overdueInr, 'INR')}` : ''}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      {/* Team Capacity & Business Units */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <section className="bg-white border border-[#E5E5E2] rounded-lg p-5 sm:p-6">
          <div className="flex items-center justify-between gap-2 mb-4">
            <div>
              <h2 className="text-base font-semibold text-[#0A0A0A]">Team Capacity &amp; Workload</h2>
              <p className="text-xs text-[#666666]">{openTasksCount} open tasks across active production</p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('workforce')}
              className="text-xs font-medium text-[#0A0A0A] hover:text-[#8A6D00]"
            >
              Manage team
            </button>
          </div>
          {memberUtilization.length === 0 ? (
            <p className="text-xs text-[#666666] py-6">Add team members in Resource &amp; HR to track capacity.</p>
          ) : (
            <ul className="space-y-3">
              {memberUtilization.map((m) => (
                <li key={m.id}>
                  <div className="flex items-baseline justify-between gap-2 text-xs">
                    <span className="font-medium text-[#0A0A0A] truncate">
                      {m.name} <span className="font-normal text-[#666666]">· {m.role}</span>
                    </span>
                    <span className="font-mono text-[#525252] tabular-nums shrink-0">
                      {m.hrs}h / {m.cap}h ({m.pct}%)
                    </span>
                  </div>
                  <div className="mt-1.5 h-1.5 w-full bg-[#EFEFEA] rounded-full overflow-hidden">
                    <div
                      className={`h-full rounded-full ${
                        m.pct > 95 ? 'bg-[#DC2626]' : m.pct > 75 ? 'bg-[#FECD04]' : 'bg-[#0A0A0A]'
                      }`}
                      style={{ width: `${Math.min(100, m.pct)}%` }}
                    />
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="bg-white border border-[#E5E5E2] rounded-lg p-5 sm:p-6">
          <h2 className="text-base font-semibold text-[#0A0A0A]">Akshar Business Units</h2>
          <p className="text-xs text-[#666666] mb-4">Performance across ADCA, SB, and SBS</p>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-[#E5E5E2] text-xs font-medium text-[#666666]">
                  <th className="py-2.5 pr-4">Unit</th>
                  <th className="py-2.5 px-3 text-right">Pipeline</th>
                  <th className="py-2.5 px-3 text-right">Active Projects</th>
                  <th className="py-2.5 pl-3 text-right">Invoiced</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5E5E2]">
                {unitBreakdown.map((u) => (
                  <tr key={u.unit} className="hover:bg-[#F7F7F5]">
                    <td className="py-3 pr-4 font-mono text-xs font-semibold text-[#0A0A0A]">{u.unit}</td>
                    <td className="py-3 px-3 text-right font-mono text-xs tabular-nums text-[#0A0A0A]">
                      {formatCurrency(u.pipeline, 'INR')}
                    </td>
                    <td className="py-3 px-3 text-right font-mono text-xs tabular-nums text-[#525252]">
                      {u.activeProjects}
                    </td>
                    <td className="py-3 pl-3 text-right font-mono text-xs tabular-nums text-[#0A0A0A]">
                      {formatCurrency(u.invoiced, 'INR')}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="mt-5 grid grid-cols-2 sm:grid-cols-5 gap-2 pt-4 border-t border-[#E5E5E2]">
            {(
              [
                ['leads', 'Leads CRM'],
                ['proposals', 'Proposals'],
                ['projects', 'Projects'],
                ['tasks', 'Tasks'],
                ['client_portal', 'Client Portal'],
              ] as [ErpSectionId, string][]
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => onNavigate(id)}
                className="px-2.5 py-2 text-xs font-medium text-[#0A0A0A] bg-[#F7F7F5] hover:bg-[#FFF8D6] rounded-md transition-colors whitespace-nowrap"
              >
                {label}
              </button>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
