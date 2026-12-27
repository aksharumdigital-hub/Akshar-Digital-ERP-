import { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Download } from 'lucide-react';
import {
  BUSINESS_UNITS,
  calculateBiDashboardStats,
  formatCurrency,
  formatHoursCompact,
} from '../lib/domain';
import { calculateOperationsBiStats } from '../lib/effezientOps';
import type {
  AmcContract,
  AttendanceRecord,
  BusinessUnit,
  EquipmentAsset,
  FieldVisit,
  InventoryItem,
  Lead,
  LeadActivityItem,
  LeaveRequest,
  PayrollRecord,
  SalesOrder,
  ServiceTicket,
  TeamMember,
  TimesheetEntry,
  TourPlan,
} from '../types/crm';

type BiTab = 'sales' | 'activity' | 'hrms' | 'operations';

interface BiDashboardsModuleProps {
  leads: Lead[];
  activities: LeadActivityItem[];
  timesheets: TimesheetEntry[];
  attendance: AttendanceRecord[];
  leaveRequests: LeaveRequest[];
  payrollRecords: PayrollRecord[];
  members: TeamMember[];
  selectedUnit: 'ALL' | BusinessUnit;
  onExportCsv: () => void;
  fieldVisits?: FieldVisit[];
  tourPlans?: TourPlan[];
  serviceTickets?: ServiceTicket[];
  amcContracts?: AmcContract[];
  equipmentAssets?: EquipmentAsset[];
  salesOrders?: SalesOrder[];
  inventoryItems?: InventoryItem[];
}

const CHART_COLORS = ['#FECD04', '#0A0A0A', '#525866', '#15803D', '#0369A1', '#B45309', '#DC2626'];

export function BiDashboardsModule({
  leads,
  activities,
  timesheets,
  attendance,
  leaveRequests,
  payrollRecords,
  members,
  selectedUnit,
  onExportCsv,
  fieldVisits = [],
  tourPlans = [],
  serviceTickets = [],
  amcContracts = [],
  equipmentAssets = [],
  salesOrders = [],
  inventoryItems = [],
}: BiDashboardsModuleProps) {
  const [tab, setTab] = useState<BiTab>('sales');

  const opsStats = useMemo(
    () =>
      calculateOperationsBiStats({
        fieldVisits,
        tourPlans,
        serviceTickets,
        amcContracts,
        equipmentAssets,
        salesOrders,
        inventoryItems,
      }),
    [fieldVisits, tourPlans, serviceTickets, amcContracts, equipmentAssets, salesOrders, inventoryItems]
  );

  const stats = useMemo(
    () =>
      calculateBiDashboardStats({
        leads,
        activities,
        timesheets,
        attendance,
        leaveRequests,
        payrollRecords,
        members,
      }),
    [leads, activities, timesheets, attendance, leaveRequests, payrollRecords, members]
  );

  const timeSourceData = useMemo(
    () =>
      [
        { name: 'Shift Check-In/Out', hours: stats.activity.shiftHours },
        { name: 'Activity Timers', hours: stats.activity.timerHours },
        { name: 'Manual Entries', hours: stats.activity.manualHours },
      ].filter((d) => d.hours > 0),
    [stats.activity]
  );

  const attendancePieData = useMemo(
    () => stats.hrms.attendanceBreakdown.filter((r) => r.count > 0),
    [stats.hrms.attendanceBreakdown]
  );

  const leaveStatusData = useMemo(
    () => stats.hrms.leaveByStatus.filter((r) => r.count > 0),
    [stats.hrms.leaveByStatus]
  );

  const tabs: { id: BiTab; label: string }[] = [
    { id: 'sales', label: 'Sales & Funnel' },
    { id: 'activity', label: 'Activities & Time' },
    { id: 'hrms', label: 'Workforce & HRMS' },
    { id: 'operations', label: 'Field, Service & Orders' },
  ];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight text-[#0A0A0A]">
            BI Dashboards
          </h1>
          <p className="mt-1 text-sm text-[#687080]">
            {selectedUnit === 'ALL'
              ? 'Live sales, activity productivity, and HRMS analytics across ADCA, SB, and SBS.'
              : `Focused executive insights for ${BUSINESS_UNITS.find((u) => u.id === selectedUnit)?.description ?? selectedUnit}.`}
          </p>
        </div>

        <button
          type="button"
          onClick={onExportCsv}
          disabled={leads.length === 0}
          className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-[#0A0A0A] bg-[#FECD04] hover:bg-[#E5B800] rounded-md transition-colors disabled:opacity-50 self-start md:self-auto"
        >
          <Download className="w-3.5 h-3.5" />
          Export CRM CSV
        </button>
      </div>

      {/* Executive Summary KPI Row */}
      <div className="grid grid-cols-2 lg:grid-cols-6 gap-3">
        <div className="bg-white border border-[#E5E5E2] rounded-lg p-4">
          <p className="text-[11px] font-medium text-[#687080]">Open Pipeline</p>
          <p className="mt-1 font-mono text-lg font-semibold text-[#0A0A0A] tabular-nums">
            {formatCurrency(stats.sales.pipeline.totalPipelineValue, 'INR')}
          </p>
        </div>
        <div className="bg-white border border-[#E5E5E2] rounded-lg p-4">
          <p className="text-[11px] font-medium text-[#687080]">Won Revenue</p>
          <p className="mt-1 font-mono text-lg font-semibold text-[#15803D] tabular-nums">
            {formatCurrency(stats.sales.pipeline.wonValue, 'INR')}
          </p>
        </div>
        <div className="bg-white border border-[#E5E5E2] rounded-lg p-4">
          <p className="text-[11px] font-medium text-[#687080]">Lead Conversion</p>
          <p className="mt-1 font-mono text-lg font-semibold text-[#0A0A0A] tabular-nums">
            {stats.sales.conversionRatePercent}%
          </p>
        </div>
        <div className="bg-white border border-[#E5E5E2] rounded-lg p-4">
          <p className="text-[11px] font-medium text-[#687080]">Win Rate</p>
          <p className="mt-1 font-mono text-lg font-semibold text-[#0A0A0A] tabular-nums">
            {stats.sales.pipeline.winRatePercent}%
          </p>
        </div>
        <div className="bg-white border border-[#E5E5E2] rounded-lg p-4">
          <p className="text-[11px] font-medium text-[#687080]">Logged Hours</p>
          <p className="mt-1 font-mono text-lg font-semibold text-[#0A0A0A] tabular-nums">
            {formatHoursCompact(stats.activity.totalLoggedHours)}
          </p>
        </div>
        <div className="bg-white border border-[#E5E5E2] rounded-lg p-4">
          <p className="text-[11px] font-medium text-[#687080]">Attendance Rate</p>
          <p className="mt-1 font-mono text-lg font-semibold text-[#0A0A0A] tabular-nums">
            {stats.hrms.attendanceRatePercent}%
          </p>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-1 border-b border-[#E5E5E2]">
        {tabs.map((t) => {
          const active = tab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`px-4 py-2.5 text-sm font-medium border-b-2 transition-colors ${
                active
                  ? 'border-[#FECD04] text-[#0A0A0A] font-semibold'
                  : 'border-transparent text-[#687080] hover:text-[#0A0A0A]'
              }`}
            >
              {t.label}
            </button>
          );
        })}
      </div>

      {/* TAB 1: SALES & FUNNEL */}
      {tab === 'sales' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <section className="lg:col-span-7 bg-white border border-[#E5E5E2] rounded-lg p-6">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h2 className="text-sm font-semibold text-[#0A0A0A]">
                    Pipeline vs Weighted Forecast by Stage
                  </h2>
                  <p className="text-xs text-[#687080] mt-0.5">
                    Avg open deal size: {formatCurrency(stats.sales.avgDealSize, 'INR')}
                  </p>
                </div>
              </div>
              <div className="mt-4 h-64 w-full">
                {stats.sales.totalOpportunities === 0 ? (
                  <div className="h-full flex items-center justify-center text-xs text-[#687080]">
                    Convert leads into opportunities to populate stage analytics.
                  </div>
                ) : (
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={stats.sales.pipelineByStage}
                      margin={{ top: 8, right: 12, left: 0, bottom: 0 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" stroke="#EFEFEB" vertical={false} />
                      <XAxis
                        dataKey="label"
                        tick={{ fill: '#525866', fontSize: 11 }}
                        axisLine={{ stroke: '#E5E5E2' }}
                        tickLine={false}
                      />
                      <YAxis
                        tick={{ fill: '#687080', fontSize: 11 }}
                        axisLine={false}
                        tickLine={false}
                        width={60}
                      />
                      <Tooltip
                        formatter={(val) => formatCurrency(Number(val), 'INR')}
                        contentStyle={{ borderColor: '#E5E5E2', borderRadius: 6, fontSize: 12 }}
                      />
                      <Legend wrapperStyle={{ fontSize: 12 }} />
                      <Bar dataKey="value" name="Pipeline Value" fill="#FECD04" radius={[4, 4, 0, 0]} />
                      <Bar
                        dataKey="weightedValue"
                        name="Weighted Forecast"
                        fill="#0A0A0A"
                        radius={[4, 4, 0, 0]}
                      />
                    </BarChart>
                  </ResponsiveContainer>
                )}
              </div>
            </section>

            <section className="lg:col-span-5 bg-white border border-[#E5E5E2] rounded-lg p-6">
              <h2 className="text-sm font-semibold text-[#0A0A0A]">Business Unit Comparison</h2>
              <p className="text-xs text-[#687080] mt-0.5">
                Open pipeline vs won revenue across ADCA, SB, and SBS
              </p>
              <div className="mt-4 h-64 w-full">
                {stats.sales.totalRecords === 0 ? (
                  <div className="h-full flex items-center justify-center text-xs text-[#687080]">
                    Add CRM records to compare business units.
                  </div>
                ) : (
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={stats.sales.byUnit}
                      margin={{ top: 8, right: 12, left: 0, bottom: 0 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" stroke="#EFEFEB" vertical={false} />
                      <XAxis
                        dataKey="unit"
                        tick={{ fill: '#0A0A0A', fontSize: 12, fontWeight: 600 }}
                        axisLine={{ stroke: '#E5E5E2' }}
                        tickLine={false}
                      />
                      <YAxis
                        tick={{ fill: '#687080', fontSize: 11 }}
                        axisLine={false}
                        tickLine={false}
                        width={60}
                      />
                      <Tooltip
                        formatter={(val) => formatCurrency(Number(val), 'INR')}
                        contentStyle={{ borderColor: '#E5E5E2', borderRadius: 6, fontSize: 12 }}
                      />
                      <Legend wrapperStyle={{ fontSize: 12 }} />
                      <Bar
                        dataKey="openPipelineValue"
                        name="Open Pipeline"
                        fill="#FECD04"
                        radius={[4, 4, 0, 0]}
                      />
                      <Bar dataKey="wonValue" name="Won Value" fill="#15803D" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                )}
              </div>
            </section>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <section className="bg-white border border-[#E5E5E2] rounded-lg overflow-hidden">
              <div className="px-5 py-4 border-b border-[#E5E5E2]">
                <h2 className="text-sm font-semibold text-[#0A0A0A]">Lead Source Effectiveness</h2>
                <p className="text-xs text-[#687080] mt-0.5">
                  Conversion rate and revenue generated by acquisition channel
                </p>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse min-w-[460px]">
                  <thead>
                    <tr className="border-b border-[#E5E5E2] bg-[#FAF9F7] text-xs font-medium text-[#687080]">
                      <th className="py-2.5 px-4">Source</th>
                      <th className="py-2.5 px-3 text-right">Leads</th>
                      <th className="py-2.5 px-3 text-right">Opps</th>
                      <th className="py-2.5 px-3 text-right">Conv %</th>
                      <th className="py-2.5 px-4 text-right">Won</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F0F1F4] text-sm">
                    {stats.sales.bySource.length === 0 ? (
                      <tr>
                        <td colSpan={5} className="py-8 text-center text-xs text-[#687080]">
                          No lead source data yet.
                        </td>
                      </tr>
                    ) : (
                      stats.sales.bySource.map((s) => (
                        <tr key={s.source} className="hover:bg-[#F7F7F5]">
                          <td className="py-2.5 px-4 font-medium text-[#0A0A0A]">{s.source}</td>
                          <td className="py-2.5 px-3 text-right font-mono tabular-nums">{s.leads}</td>
                          <td className="py-2.5 px-3 text-right font-mono tabular-nums">
                            {s.opportunities}
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono tabular-nums text-[#8A6D00] font-semibold">
                            {s.conversionRatePercent}%
                          </td>
                          <td className="py-2.5 px-4 text-right font-mono tabular-nums text-[#15803D]">
                            {formatCurrency(s.wonValue, 'INR')}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </section>

            <section className="bg-white border border-[#E5E5E2] rounded-lg overflow-hidden">
              <div className="px-5 py-4 border-b border-[#E5E5E2]">
                <h2 className="text-sm font-semibold text-[#0A0A0A]">Demand by Service Line</h2>
                <p className="text-xs text-[#687080] mt-0.5">
                  Total estimated value across interested services
                </p>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse min-w-[400px]">
                  <thead>
                    <tr className="border-b border-[#E5E5E2] bg-[#FAF9F7] text-xs font-medium text-[#687080]">
                      <th className="py-2.5 px-4">Service</th>
                      <th className="py-2.5 px-3 text-right">Records</th>
                      <th className="py-2.5 px-4 text-right">Total Value</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F0F1F4] text-sm">
                    {stats.sales.byService.length === 0 ? (
                      <tr>
                        <td colSpan={3} className="py-8 text-center text-xs text-[#687080]">
                          No service demand data yet.
                        </td>
                      </tr>
                    ) : (
                      stats.sales.byService.map((svc) => (
                        <tr key={svc.service} className="hover:bg-[#F7F7F5]">
                          <td className="py-2.5 px-4 font-medium text-[#0A0A0A]">{svc.service}</td>
                          <td className="py-2.5 px-3 text-right font-mono tabular-nums">
                            {svc.count}
                          </td>
                          <td className="py-2.5 px-4 text-right font-mono tabular-nums text-[#0A0A0A]">
                            {formatCurrency(svc.value, 'INR')}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </section>
          </div>
        </div>
      )}

      {/* TAB 2: ACTIVITIES & TIME */}
      {tab === 'activity' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
            <div className="bg-white border border-[#E5E5E2] rounded-lg p-4">
              <p className="text-xs text-[#687080]">Total Activities</p>
              <p className="mt-1 font-mono text-2xl font-semibold text-[#0A0A0A] tabular-nums">
                {stats.activity.totalActivities}
              </p>
              <p className="text-[11px] text-[#687080] mt-0.5">
                {stats.activity.completionRatePercent}% completion rate
              </p>
            </div>
            <div className="bg-white border border-[#E5E5E2] rounded-lg p-4">
              <p className="text-xs text-[#687080]">Shift Hours</p>
              <p className="mt-1 font-mono text-2xl font-semibold text-[#0A0A0A] tabular-nums">
                {formatHoursCompact(stats.activity.shiftHours)}
              </p>
            </div>
            <div className="bg-white border border-[#E5E5E2] rounded-lg p-4">
              <p className="text-xs text-[#687080]">Activity Timer Hours</p>
              <p className="mt-1 font-mono text-2xl font-semibold text-[#8A6D00] tabular-nums">
                {formatHoursCompact(stats.activity.timerHours)}
              </p>
            </div>
            <div className="bg-white border border-[#E5E5E2] rounded-lg p-4">
              <p className="text-xs text-[#687080]">Manual Timesheet Hours</p>
              <p className="mt-1 font-mono text-2xl font-semibold text-[#0A0A0A] tabular-nums">
                {formatHoursCompact(stats.activity.manualHours)}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <section className="lg:col-span-7 bg-white border border-[#E5E5E2] rounded-lg p-6">
              <h2 className="text-sm font-semibold text-[#0A0A0A]">Activities by Channel / Type</h2>
              <p className="text-xs text-[#687080] mt-0.5">Total vs completed custom activities</p>
              <div className="mt-4 h-64 w-full">
                {stats.activity.byType.length === 0 ? (
                  <div className="h-full flex items-center justify-center text-xs text-[#687080]">
                    Create activities inside leads to see channel breakdowns.
                  </div>
                ) : (
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={stats.activity.byType}
                      margin={{ top: 8, right: 12, left: 0, bottom: 0 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" stroke="#EFEFEB" vertical={false} />
                      <XAxis
                        dataKey="label"
                        tick={{ fill: '#525866', fontSize: 10 }}
                        axisLine={{ stroke: '#E5E5E2' }}
                        tickLine={false}
                      />
                      <YAxis
                        allowDecimals={false}
                        tick={{ fill: '#687080', fontSize: 11 }}
                        axisLine={false}
                        tickLine={false}
                        width={36}
                      />
                      <Tooltip
                        contentStyle={{ borderColor: '#E5E5E2', borderRadius: 6, fontSize: 12 }}
                      />
                      <Legend wrapperStyle={{ fontSize: 12 }} />
                      <Bar dataKey="count" name="Total" fill="#FECD04" radius={[4, 4, 0, 0]} />
                      <Bar dataKey="done" name="Completed" fill="#15803D" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                )}
              </div>
            </section>

            <section className="lg:col-span-5 bg-white border border-[#E5E5E2] rounded-lg p-6">
              <h2 className="text-sm font-semibold text-[#0A0A0A]">Time Logged by Source</h2>
              <p className="text-xs text-[#687080] mt-0.5">
                Distribution across shift check-ins, timers, and manual logs
              </p>
              <div className="mt-4 h-64 w-full">
                {timeSourceData.length === 0 ? (
                  <div className="h-full flex items-center justify-center text-xs text-[#687080]">
                    No timesheet hours recorded yet.
                  </div>
                ) : (
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={timeSourceData}
                        dataKey="hours"
                        nameKey="name"
                        cx="50%"
                        cy="50%"
                        innerRadius={52}
                        outerRadius={82}
                        paddingAngle={2}
                      >
                        {timeSourceData.map((entry, idx) => (
                          <Cell key={entry.name} fill={CHART_COLORS[idx % CHART_COLORS.length]} />
                        ))}
                      </Pie>
                      <Tooltip
                        formatter={(val) => formatHoursCompact(Number(val))}
                        contentStyle={{ borderColor: '#E5E5E2', borderRadius: 6, fontSize: 12 }}
                      />
                      <Legend wrapperStyle={{ fontSize: 12 }} />
                    </PieChart>
                  </ResponsiveContainer>
                )}
              </div>
            </section>
          </div>

          <section className="bg-white border border-[#E5E5E2] rounded-lg overflow-hidden">
            <div className="px-5 py-4 border-b border-[#E5E5E2]">
              <h2 className="text-sm font-semibold text-[#0A0A0A]">Assignee Productivity Leaderboard</h2>
              <p className="text-xs text-[#687080] mt-0.5">
                Task completion and timer hours logged per team member
              </p>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse min-w-[460px]">
                <thead>
                  <tr className="border-b border-[#E5E5E2] bg-[#FAF9F7] text-xs font-medium text-[#687080]">
                    <th className="py-2.5 px-4">Assignee</th>
                    <th className="py-2.5 px-3 text-right">Assigned</th>
                    <th className="py-2.5 px-3 text-right">Completed</th>
                    <th className="py-2.5 px-3 text-right">Completion %</th>
                    <th className="py-2.5 px-4 text-right">Hours Logged</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F0F1F4] text-sm">
                  {stats.activity.byAssignee.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="py-8 text-center text-xs text-[#687080]">
                        No assigned activities yet.
                      </td>
                    </tr>
                  ) : (
                    stats.activity.byAssignee.map((a) => (
                      <tr key={a.uid} className="hover:bg-[#F7F7F5]">
                        <td className="py-2.5 px-4 font-medium text-[#0A0A0A]">{a.name}</td>
                        <td className="py-2.5 px-3 text-right font-mono tabular-nums">{a.total}</td>
                        <td className="py-2.5 px-3 text-right font-mono tabular-nums text-[#15803D]">
                          {a.done}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono tabular-nums">
                          {a.total > 0 ? Math.round((a.done / a.total) * 100) : 0}%
                        </td>
                        <td className="py-2.5 px-4 text-right font-mono tabular-nums font-semibold text-[#0A0A0A]">
                          {formatHoursCompact(a.loggedHours)}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      )}

      {/* TAB 3: WORKFORCE & HRMS */}
      {tab === 'hrms' && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white border border-[#E5E5E2] rounded-lg p-4">
              <p className="text-xs text-[#687080]">Active Headcount</p>
              <p className="mt-1 font-mono text-2xl font-semibold text-[#0A0A0A] tabular-nums">
                {stats.hrms.activeMembers}
              </p>
              <p className="text-[11px] text-[#687080] mt-0.5">
                {stats.hrms.weeklyCapacityHours}h/wk total capacity
              </p>
            </div>
            <div className="bg-white border border-[#E5E5E2] rounded-lg p-4">
              <p className="text-xs text-[#687080]">Attendance Rate</p>
              <p className="mt-1 font-mono text-2xl font-semibold text-[#15803D] tabular-nums">
                {stats.hrms.attendanceRatePercent}%
              </p>
              <p className="text-[11px] text-[#687080] mt-0.5">
                {stats.hrms.attendanceRecordsCount} logs tracked
              </p>
            </div>
            <div className="bg-white border border-[#E5E5E2] rounded-lg p-4">
              <p className="text-xs text-[#687080]">Payroll Paid</p>
              <p className="mt-1 font-mono text-2xl font-semibold text-[#0A0A0A] tabular-nums">
                {formatCurrency(stats.hrms.payrollSummary.paidNetPay, 'INR')}
              </p>
            </div>
            <div className="bg-white border border-[#E5E5E2] rounded-lg p-4">
              <p className="text-xs text-[#687080]">Pending Payroll</p>
              <p className="mt-1 font-mono text-2xl font-semibold text-[#8A6D00] tabular-nums">
                {formatCurrency(
                  stats.hrms.payrollSummary.draftNetPay + stats.hrms.payrollSummary.processedNetPay,
                  'INR'
                )}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <section className="lg:col-span-6 bg-white border border-[#E5E5E2] rounded-lg p-6">
              <h2 className="text-sm font-semibold text-[#0A0A0A]">Attendance Status Breakdown</h2>
              <p className="text-xs text-[#687080] mt-0.5">
                Present, remote, late, half-day, absent, and on-leave logs
              </p>
              <div className="mt-4 h-64 w-full">
                {attendancePieData.length === 0 ? (
                  <div className="h-full flex items-center justify-center text-xs text-[#687080]">
                    No attendance records logged yet.
                  </div>
                ) : (
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={attendancePieData}
                        dataKey="count"
                        nameKey="label"
                        cx="50%"
                        cy="50%"
                        innerRadius={52}
                        outerRadius={82}
                        paddingAngle={2}
                      >
                        {attendancePieData.map((entry, idx) => (
                          <Cell key={entry.status} fill={CHART_COLORS[idx % CHART_COLORS.length]} />
                        ))}
                      </Pie>
                      <Tooltip
                        contentStyle={{ borderColor: '#E5E5E2', borderRadius: 6, fontSize: 12 }}
                      />
                      <Legend wrapperStyle={{ fontSize: 12 }} />
                    </PieChart>
                  </ResponsiveContainer>
                )}
              </div>
            </section>

            <section className="lg:col-span-6 bg-white border border-[#E5E5E2] rounded-lg p-6">
              <h2 className="text-sm font-semibold text-[#0A0A0A]">Leave Days by Type</h2>
              <p className="text-xs text-[#687080] mt-0.5">
                {leaveStatusData.map((s) => `${s.count} ${s.label.toLowerCase()}`).join(' · ') ||
                  'No leave requests submitted yet'}
              </p>
              <div className="mt-4 h-64 w-full">
                {stats.hrms.leaveByType.every((l) => l.days === 0) ? (
                  <div className="h-full flex items-center justify-center text-xs text-[#687080]">
                    Submit leave requests to visualize leave utilization.
                  </div>
                ) : (
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={stats.hrms.leaveByType}
                      margin={{ top: 8, right: 12, left: 0, bottom: 0 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" stroke="#EFEFEB" vertical={false} />
                      <XAxis
                        dataKey="label"
                        tick={{ fill: '#525866', fontSize: 10 }}
                        axisLine={{ stroke: '#E5E5E2' }}
                        tickLine={false}
                      />
                      <YAxis
                        allowDecimals={false}
                        tick={{ fill: '#687080', fontSize: 11 }}
                        axisLine={false}
                        tickLine={false}
                        width={36}
                      />
                      <Tooltip
                        contentStyle={{ borderColor: '#E5E5E2', borderRadius: 6, fontSize: 12 }}
                      />
                      <Bar dataKey="days" name="Total Days" fill="#0A0A0A" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                )}
              </div>
            </section>
          </div>

          <section className="bg-white border border-[#E5E5E2] rounded-lg p-6">
            <h2 className="text-sm font-semibold text-[#0A0A0A]">
              12-Team Capacity vs Logged Hours
            </h2>
            <p className="text-xs text-[#687080] mt-0.5">
              Weekly available capacity compared against timesheet hours logged per functional team
            </p>
            <div className="mt-4 h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={stats.hrms.capacityByTeam}
                  margin={{ top: 8, right: 12, left: 0, bottom: 20 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#EFEFEB" vertical={false} />
                  <XAxis
                    dataKey="shortLabel"
                    tick={{ fill: '#525866', fontSize: 10 }}
                    axisLine={{ stroke: '#E5E5E2' }}
                    tickLine={false}
                    angle={-20}
                    textAnchor="end"
                  />
                  <YAxis
                    tick={{ fill: '#687080', fontSize: 11 }}
                    axisLine={false}
                    tickLine={false}
                    width={42}
                  />
                  <Tooltip
                    formatter={(val) => formatHoursCompact(Number(val))}
                    contentStyle={{ borderColor: '#E5E5E2', borderRadius: 6, fontSize: 12 }}
                  />
                  <Legend wrapperStyle={{ fontSize: 12 }} />
                  <Bar
                    dataKey="weeklyCapacityHours"
                    name="Weekly Capacity (h)"
                    fill="#FECD04"
                    radius={[4, 4, 0, 0]}
                  />
                  <Bar
                    dataKey="timesheetHours"
                    name="Logged Timesheet (h)"
                    fill="#0A0A0A"
                    radius={[4, 4, 0, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </section>
        </div>
      )}

      {tab === 'operations' && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white border border-[#E5E5E2] rounded-lg p-4">
              <p className="text-xs text-[#687080]">Field Visits Logged</p>
              <p className="mt-1 font-mono text-2xl font-semibold text-[#0A0A0A] tabular-nums">
                {opsStats.totalVisits}
              </p>
              <p className="mt-1 text-[11px] text-[#687080] tabular-nums">
                {opsStats.totalDistanceKm} km · {opsStats.ordersFromVisits} orders taken
              </p>
            </div>
            <div className="bg-white border border-[#E5E5E2] rounded-lg p-4">
              <p className="text-xs text-[#687080]">Service SLA Compliance</p>
              <p className="mt-1 font-mono text-2xl font-semibold text-[#0A0A0A] tabular-nums">
                {opsStats.slaCompliancePercent}%
              </p>
              <p className="mt-1 text-[11px] text-[#687080] tabular-nums">
                {opsStats.openTickets} open · {opsStats.breachedTickets} overdue
              </p>
            </div>
            <div className="bg-white border border-[#E5E5E2] rounded-lg p-4">
              <p className="text-xs text-[#687080]">Active AMC Value</p>
              <p className="mt-1 font-mono text-2xl font-semibold text-[#0A0A0A] tabular-nums">
                {formatCurrency(opsStats.amcAnnualValue, 'INR')}
              </p>
              <p className="mt-1 text-[11px] text-[#687080] tabular-nums">
                {opsStats.activeAmcCount} contracts · {opsStats.amcRenewingSoon} due in 30d
              </p>
            </div>
            <div className="bg-white border border-[#E5E5E2] rounded-lg p-4">
              <p className="text-xs text-[#687080]">Confirmed Order Value</p>
              <p className="mt-1 font-mono text-2xl font-semibold text-[#15803D] tabular-nums">
                {formatCurrency(opsStats.confirmedOrderValue, 'INR')}
              </p>
              <p className="mt-1 text-[11px] text-[#687080] tabular-nums">
                {opsStats.lowStockSkus + opsStats.outOfStockSkus} SKUs need reorder
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <section className="bg-white border border-[#E5E5E2] rounded-lg p-5">
              <h2 className="text-sm font-semibold text-[#0A0A0A]">Order Book by Status</h2>
              <p className="text-xs text-[#687080] mt-0.5">Total order value (INR ₹) across B2B pipeline</p>
              {opsStats.orderStatusBreakdown.length === 0 ? (
                <p className="py-12 text-center text-xs text-[#687080]">No sales orders recorded yet.</p>
              ) : (
                <div className="mt-4 h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={opsStats.orderStatusBreakdown}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#ECECE8" />
                      <XAxis dataKey="status" tick={{ fill: '#525866', fontSize: 12 }} />
                      <YAxis tick={{ fill: '#687080', fontSize: 11 }} width={58} />
                      <Tooltip
                        formatter={(val) => [formatCurrency(Number(val), 'INR'), 'Value']}
                        contentStyle={{ borderColor: '#E5E5E2', borderRadius: 6, fontSize: 12 }}
                      />
                      <Bar dataKey="value" fill="#FECD04" radius={[4, 4, 0, 0]} maxBarSize={48} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </section>

            <section className="bg-white border border-[#E5E5E2] rounded-lg p-5">
              <h2 className="text-sm font-semibold text-[#0A0A0A]">Industry Sector Activity</h2>
              <p className="text-xs text-[#687080] mt-0.5">Service tickets &amp; catalog SKUs across verticals</p>
              {opsStats.sectorBreakdown.length === 0 ? (
                <p className="py-12 text-center text-xs text-[#687080]">No sector data logged yet.</p>
              ) : (
                <div className="mt-4 h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={opsStats.sectorBreakdown}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#ECECE8" />
                      <XAxis dataKey="label" tick={{ fill: '#525866', fontSize: 11 }} />
                      <YAxis tick={{ fill: '#687080', fontSize: 11 }} width={36} allowDecimals={false} />
                      <Tooltip contentStyle={{ borderColor: '#E5E5E2', borderRadius: 6, fontSize: 12 }} />
                      <Legend wrapperStyle={{ fontSize: 12 }} />
                      <Bar dataKey="tickets" name="Service Tickets" fill="#0A0A0A" radius={[4, 4, 0, 0]} />
                      <Bar dataKey="skus" name="Inventory SKUs" fill="#FECD04" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </section>
          </div>
        </div>
      )}
    </div>
  );
}
