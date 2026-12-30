import { useMemo } from 'react';
import {
  Bar,
  BarChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ArrowRight, CheckSquare, Download, Plus, Users } from 'lucide-react';
import {
  BUSINESS_UNITS,
  calculateCrmOverviewStats,
  formatCurrency,
  getLeadRecordType,
  PIPELINE_STAGES,
} from '../lib/domain';
import type { BusinessUnit, Lead } from '../types/crm';

export type CrmSection = 'overview' | 'leads' | 'opportunities' | 'activities';

interface CrmOverviewProps {
  leads: Lead[];
  selectedUnit: 'ALL' | BusinessUnit;
  onNavigate: (section: CrmSection) => void;
  onQuickCreate: (type: 'lead' | 'opportunity') => void;
  onExportCsv: () => void;
}

export function CrmOverview({
  leads,
  selectedUnit,
  onNavigate,
  onQuickCreate,
  onExportCsv,
}: CrmOverviewProps) {
  const stats = useMemo(() => calculateCrmOverviewStats(leads), [leads]);

  const opportunities = useMemo(
    () => leads.filter((l) => getLeadRecordType(l) === 'opportunity'),
    [leads]
  );

  const stageChartData = useMemo(
    () =>
      PIPELINE_STAGES.filter((s) => s.id !== 'lost').map((stage) => ({
        stage: stage.label,
        value: opportunities
          .filter((o) => o.stage === stage.id)
          .reduce((sum, o) => sum + (Number.isFinite(o.expectedRevenue) ? o.expectedRevenue : 0), 0),
      })),
    [opportunities]
  );

  const unitRows = useMemo(
    () =>
      BUSINESS_UNITS.filter((u) => selectedUnit === 'ALL' || u.id === selectedUnit).map((u) => ({
        meta: u,
        row: stats.byUnit[u.id],
      })),
    [selectedUnit, stats.byUnit]
  );

  return (
    <div className="space-y-6 min-w-0">
      {/* Header & Quick Actions */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight text-[#0A0A0A]">
            CRM Overview
          </h1>
          <p className="mt-1 text-sm text-[#687080]">
            {selectedUnit === 'ALL'
              ? 'Unified lead, opportunity, and 22-step outreach view across ADCA, SB, and SBS.'
              : `Focused CRM performance for ${BUSINESS_UNITS.find((u) => u.id === selectedUnit)?.description ?? selectedUnit}.`}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onExportCsv}
            disabled={leads.length === 0}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-[#0A0A0A] bg-white border border-[#D0D5DD] hover:bg-[#F7F7F5] rounded-md transition-colors whitespace-nowrap disabled:opacity-50"
          >
            <Download className="w-3.5 h-3.5 shrink-0" />
            Export CSV
          </button>
          <button
            type="button"
            onClick={() => onQuickCreate('opportunity')}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-[#0A0A0A] bg-[#FECD04] hover:bg-[#E5B800] rounded-md transition-colors whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5 shrink-0" />
            New opportunity
          </button>
          <button
            type="button"
            onClick={() => onQuickCreate('lead')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#0A0A0A] hover:bg-[#222222] rounded-md transition-colors whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5 shrink-0" />
            New lead
          </button>
        </div>
      </div>

      {/* Primary KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="bg-white border border-[#E5E5E2] rounded-lg p-4 sm:p-5 min-w-0">
          <p className="text-xs font-medium text-[#687080]">Active Leads</p>
          <p className="mt-2 font-mono text-xl sm:text-2xl font-semibold text-[#0A0A0A] tabular-nums break-words">
            {stats.totalLeads}
          </p>
          <button
            type="button"
            onClick={() => onNavigate('leads')}
            className="mt-2 inline-flex items-center gap-1 text-xs font-medium text-[#525866] hover:text-[#0A0A0A] whitespace-nowrap"
          >
            Manage leads
            <ArrowRight className="w-3 h-3" />
          </button>
        </div>

        <div className="bg-white border border-[#E5E5E2] rounded-lg p-4 sm:p-5 min-w-0">
          <p className="text-xs font-medium text-[#687080]">Open Pipeline Value</p>
          <p className="mt-2 font-mono text-xl sm:text-2xl font-semibold text-[#0A0A0A] tabular-nums break-words">
            {formatCurrency(stats.pipeline.totalPipelineValue, 'INR')}
          </p>
          <p className="mt-2 text-xs text-[#687080] tabular-nums">
            {stats.pipeline.openDeals} open · {formatCurrency(stats.pipeline.weightedForecast, 'INR')} weighted
          </p>
        </div>

        <div className="bg-white border border-[#E5E5E2] rounded-lg p-4 sm:p-5 min-w-0">
          <p className="text-xs font-medium text-[#687080]">Won Revenue &amp; Win Rate</p>
          <p className="mt-2 font-mono text-xl sm:text-2xl font-semibold text-[#0A0A0A] tabular-nums break-words">
            {formatCurrency(stats.pipeline.wonValue, 'INR')}
          </p>
          <p className="mt-2 text-xs text-[#687080] tabular-nums">
            {stats.pipeline.wonDeals} won · {stats.pipeline.winRatePercent}% win rate
          </p>
        </div>

        <div className="bg-white border border-[#E5E5E2] rounded-lg p-4 sm:p-5 min-w-0">
          <p className="text-xs font-medium text-[#687080]">22-Step Activity Completion</p>
          <p className="mt-2 font-mono text-xl sm:text-2xl font-semibold text-[#0A0A0A] tabular-nums break-words">
            {stats.activityCompletionPercent}%
          </p>
          <p className="mt-2 text-xs text-[#687080] tabular-nums">
            {stats.totalDoneSteps} done · {stats.totalPendingSteps} pending
          </p>
        </div>
      </div>

      {/* Empty State Prompt */}
      {leads.length === 0 ? (
        <div className="bg-white border border-[#E5E5E2] rounded-lg py-16 px-6 text-center">
          <div className="w-10 h-10 rounded-full bg-[#FFF8D6] text-[#0A0A0A] mx-auto flex items-center justify-center">
            <Users className="w-5 h-5" />
          </div>
          <h2 className="mt-4 text-base font-semibold text-[#0A0A0A]">
            Start building your Akshar Digital CRM
          </h2>
          <p className="mt-1.5 text-sm text-[#687080] max-w-md mx-auto">
            Add your first lead with contact details, Website / IG / FB / GMB / LN links, complete the 22-step outreach checklist, and convert qualified leads into opportunities.
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <button
              type="button"
              onClick={() => onQuickCreate('lead')}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-[#0A0A0A] hover:bg-[#222222] rounded-md"
            >
              <Plus className="w-4 h-4" />
              Create first lead
            </button>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Pipeline Value by Stage */}
          <section className="lg:col-span-7 min-w-0 bg-white border border-[#E5E5E2] rounded-lg p-4 sm:p-6">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0">
                <h2 className="text-sm font-semibold text-[#0A0A0A]">Pipeline Value by Stage</h2>
                <p className="text-xs text-[#687080] mt-0.5">
                  Opportunity value across active and won stages (INR ₹)
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('opportunities')}
                className="text-xs font-medium text-[#525866] hover:text-[#0A0A0A] inline-flex items-center gap-1 whitespace-nowrap shrink-0"
              >
                Open board
                <ArrowRight className="w-3 h-3" />
              </button>
            </div>
            <div className="mt-5 h-60 w-full min-w-0">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={stageChartData} margin={{ top: 8, right: 8, left: 0, bottom: 4 }}>
                  <XAxis
                    dataKey="stage"
                    tick={{ fill: '#525866', fontSize: 11 }}
                    axisLine={{ stroke: '#E4E6EB' }}
                    tickLine={false}
                    interval={0}
                  />
                  <YAxis
                    tick={{ fill: '#687080', fontSize: 11 }}
                    axisLine={false}
                    tickLine={false}
                    width={54}
                  />
                  <Tooltip
                    formatter={(val) => [formatCurrency(Number(val), 'INR'), 'Total']}
                    contentStyle={{ borderColor: '#E4E6EB', borderRadius: 6, fontSize: 12 }}
                  />
                  <Bar dataKey="value" fill="#FECD04" radius={[4, 4, 0, 0]} maxBarSize={48} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </section>

          {/* 4-Group Activity Funnel */}
          <section className="lg:col-span-5 min-w-0 bg-white border border-[#E5E5E2] rounded-lg p-4 sm:p-6 flex flex-col">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0">
                <h2 className="text-sm font-semibold text-[#0A0A0A]">22-Step Activity Funnel</h2>
                <p className="text-xs text-[#687080] mt-0.5">
                  Completion across all {stats.totalRecords} CRM records
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('activities')}
                className="text-xs font-medium text-[#525866] hover:text-[#0A0A0A] inline-flex items-center gap-1 whitespace-nowrap shrink-0"
              >
                Tracker
                <CheckSquare className="w-3 h-3" />
              </button>
            </div>

            <div className="mt-5 space-y-4 flex-1">
              {stats.activityFunnel.map((group) => (
                <div key={group.id}>
                  <div className="flex items-baseline justify-between gap-2 text-xs">
                    <span className="font-medium text-[#0A0A0A]">{group.label}</span>
                    <span className="font-mono text-[#525866] tabular-nums">
                      {group.doneChecks}/{group.totalChecks - group.naChecks} ({group.percent}%)
                    </span>
                  </div>
                  <div className="mt-1.5 h-2 w-full bg-[#EFEFEB] rounded-full overflow-hidden">
                    <div
                      className="h-full bg-[#FECD04] transition-all"
                      style={{ width: `${group.percent}%` }}
                    />
                  </div>
                  <p className="mt-1 text-[11px] text-[#687080] tabular-nums">
                    {group.pendingChecks} pending
                    {group.naChecks > 0 ? ` · ${group.naChecks} N/A` : ''}
                  </p>
                </div>
              ))}
            </div>
          </section>

          {/* Business Unit Breakdown Table */}
          <section className="lg:col-span-12 min-w-0 bg-white border border-[#E5E5E2] rounded-lg overflow-hidden">
            <div className="px-4 sm:px-6 py-4 border-b border-[#E5E5E2] flex flex-col sm:flex-row sm:items-center justify-between gap-2 sm:gap-4">
              <div className="min-w-0">
                <h2 className="text-sm font-semibold text-[#0A0A0A]">Business Unit Breakdown</h2>
                <p className="text-xs text-[#687080] mt-0.5">
                  Lead-to-opportunity split and pending outreach steps by unit
                </p>
              </div>
              <span className="font-mono text-xs text-[#525866] tabular-nums whitespace-nowrap">
                {stats.conversionRatePercent}% converted to opportunity
              </span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse min-w-[640px]">
                <thead>
                  <tr className="border-b border-[#E5E5E2] text-xs font-medium text-[#687080] bg-[#FAF9F7]">
                    <th className="py-3 px-4 sm:px-6">Unit</th>
                    <th className="py-3 px-4 text-right">Leads</th>
                    <th className="py-3 px-4 text-right">Opportunities</th>
                    <th className="py-3 px-4 text-right">Open Pipeline</th>
                    <th className="py-3 px-4 text-right">Won Value</th>
                    <th className="py-3 px-4 sm:px-6 text-right">Pending Steps</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E5E5E2] text-sm">
                  {unitRows.map(({ meta, row }) => (
                    <tr key={meta.id} className="hover:bg-[#F7F7F5] transition-colors">
                      <td className="py-3.5 px-4 sm:px-6">
                        <span className="font-mono text-xs font-semibold text-[#0A0A0A] whitespace-nowrap">
                          {meta.label}
                        </span>
                        <span className="block sm:inline sm:ml-2 text-xs text-[#687080]">
                          {meta.description}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono tabular-nums text-[#0A0A0A]">
                        {row.leads}
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono tabular-nums text-[#0A0A0A]">
                        {row.opportunities}
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono tabular-nums text-[#0A0A0A]">
                        {formatCurrency(row.openPipelineValue, 'INR')}
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono tabular-nums text-[#15803D]">
                        {formatCurrency(row.wonValue, 'INR')}
                      </td>
                      <td className="py-3.5 px-6 text-right font-mono tabular-nums text-[#525866]">
                        {row.pendingSteps}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
