import { useMemo, useState, type FormEvent } from 'react';
import {
  Download,
  FileText,
  Plus,
  Printer,
  Trash2,
  UserPlus,
  X,
} from 'lucide-react';
import {
  buildAttendanceCsv,
  buildPayslipText,
  buildTimesheetsCsv,
  formatCurrency,
  getSafeHttpUrl,
} from '../lib/domain';
import { ERP_ROLES, triggerCsvDownload, type ErpRoleId } from '../lib/erpCore';
import type {
  AttendanceRecord,
  BusinessUnit,
  EmploymentType,
  FunctionalTeam,
  HrDocument,
  LeaveRequest,
  LeaveStatus,
  LeaveType,
  PayrollRecord,
  PayrollStatus,
  Project,
  TeamMember,
  TimesheetEntry,
} from '../types/crm';

interface WorkforceModuleProps {
  teamMembers: TeamMember[];
  projects: Project[];
  attendance: AttendanceRecord[];
  leaveRequests: LeaveRequest[];
  timesheets: TimesheetEntry[];
  payrollRecords: PayrollRecord[];
  hrDocuments: HrDocument[];
  currentUserUid: string;
  currentUserName: string;
  defaultUnit: BusinessUnit;
  canAdmin: boolean;
  onCreateMember: (data: Omit<TeamMember, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>) => Promise<void>;
  onUpdateMember: (id: string, data: Partial<Omit<TeamMember, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>>) => Promise<void>;
  onDeleteMember: (member: TeamMember) => void;
  onCreateLeave: (data: Omit<LeaveRequest, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>) => Promise<void>;
  onUpdateLeaveStatus: (id: string, status: LeaveStatus) => Promise<void>;
  onCreateTimesheet: (data: Omit<TimesheetEntry, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>) => Promise<void>;
  onCreatePayroll: (data: Omit<PayrollRecord, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>) => Promise<void>;
  onUpdatePayrollStatus: (id: string, status: PayrollStatus) => Promise<void>;
  onCreateHrDocument: (data: Omit<HrDocument, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>) => Promise<void>;
  onDeleteHrDocument: (id: string) => void;
}

export function WorkforceModule({
  teamMembers,
  projects,
  attendance,
  leaveRequests,
  timesheets,
  payrollRecords,
  hrDocuments,
  currentUserUid,
  currentUserName,
  defaultUnit,
  canAdmin,
  onCreateMember,
  onUpdateMember,
  onDeleteMember,
  onCreateLeave,
  onUpdateLeaveStatus,
  onCreateTimesheet,
  onCreatePayroll,
  onUpdatePayrollStatus,
  onCreateHrDocument,
  onDeleteHrDocument,
}: WorkforceModuleProps) {
  const [subTab, setSubTab] = useState<'team' | 'attendance' | 'timesheets' | 'payroll'>('team');
  const [memberModal, setMemberModal] = useState(false);
  const [leaveModal, setLeaveModal] = useState(false);
  const [tsModal, setTsModal] = useState(false);
  const [payModal, setPayModal] = useState(false);
  const [docModal, setDocModal] = useState(false);
  const [payslipText, setPayslipText] = useState<string | null>(null);

  const todayIso = new Date().toISOString().slice(0, 10);
  const currentMonth = todayIso.slice(0, 7);

  const [mForm, setMForm] = useState({
    name: '',
    email: '',
    role: 'Account Manager',
    employmentType: 'full_time' as EmploymentType,
    hourlyRate: 800,
    weeklyCapacityHours: 40,
    monthlySalary: 50000,
  });

  const [lForm, setLForm] = useState({
    leaveType: 'casual' as LeaveType,
    startDate: todayIso,
    endDate: todayIso,
    reason: '',
  });

  const [tsForm, setTsForm] = useState({
    hours: 4,
    notes: '',
    isBillable: true,
    date: todayIso,
  });

  const [payForm, setPayForm] = useState({
    memberId: '',
    month: currentMonth,
    allowances: 0,
    deductions: 0,
  });

  const [docForm, setDocForm] = useState({
    title: '',
    memberName: '',
    docType: 'contract' as HrDocument['docType'],
    fileUrl: '',
  });

  const utilizationByMember = useMemo(() => {
    const map = new Map<string, number>();
    for (const m of teamMembers) {
      const tsHrs = timesheets
        .filter((t) => t.memberId === m.id || t.memberName === m.name)
        .reduce((s, t) => s + (t.hours || 0), 0);
      const projHrs = projects
        .filter((p) => p.assigneeName === m.name)
        .reduce((s, p) => s + (p.hoursLogged || 0), 0);
      map.set(m.id, Math.round((tsHrs || projHrs) * 10) / 10);
    }
    return map;
  }, [teamMembers, timesheets, projects]);

  const billableSummary = useMemo(() => {
    let billable = 0;
    let nonBillable = 0;
    for (const t of timesheets) {
      const h = Number.isFinite(t.hours) ? Math.max(0, t.hours) : 0;
      if (t.source === 'task_timer' || t.source === 'activity_timer' || t.linkedLeadId || t.notes.toLowerCase().includes('billable')) {
        billable += h;
      } else {
        nonBillable += h;
      }
    }
    return {
      billable: Math.round(billable * 10) / 10,
      nonBillable: Math.round(nonBillable * 10) / 10,
    };
  }, [timesheets]);

  const handleAddMember = async (e: FormEvent) => {
    e.preventDefault();
    if (!mForm.name.trim() || !mForm.email.trim()) return;
    await onCreateMember({
      name: mForm.name.trim(),
      email: mForm.email.trim().toLowerCase(),
      role: mForm.role.trim(),
      department: 'operation' as FunctionalTeam,
      departments: ['operation'],
      employmentType: mForm.employmentType,
      hourlyRate: Math.max(0, Number(mForm.hourlyRate) || 0),
      weeklyCapacityHours: Math.max(1, Math.min(80, Number(mForm.weeklyCapacityHours) || 40)),
      monthlySalary: Math.max(0, Number(mForm.monthlySalary) || 0),
      active: true,
    });
    setMemberModal(false);
    setMForm({ name: '', email: '', role: 'Account Manager', employmentType: 'full_time', hourlyRate: 800, weeklyCapacityHours: 40, monthlySalary: 50000 });
  };

  const handleRoleChange = async (member: TeamMember, roleId: ErpRoleId) => {
    const meta = ERP_ROLES.find((r) => r.id === roleId);
    if (!meta) return;
    await onUpdateMember(member.id, {
      role: meta.label,
      permissions: meta.defaultPermissions,
    });
  };

  const handleSubmitLeave = async (e: FormEvent) => {
    e.preventDefault();
    const start = new Date(`${lForm.startDate}T00:00:00Z`);
    const end = new Date(`${lForm.endDate}T00:00:00Z`);
    const days =
      !Number.isNaN(start.getTime()) && !Number.isNaN(end.getTime())
        ? Math.max(1, Math.round((end.getTime() - start.getTime()) / 86400000) + 1)
        : 1;
    await onCreateLeave({
      memberId: '',
      memberName: currentUserName,
      memberUserId: currentUserUid,
      leaveType: lForm.leaveType,
      startDate: lForm.startDate,
      endDate: lForm.endDate,
      days,
      status: 'pending',
      businessUnit: defaultUnit,
      functionalTeam: 'operation',
      reason: lForm.reason.trim(),
    });
    setLeaveModal(false);
    setLForm({ leaveType: 'casual', startDate: todayIso, endDate: todayIso, reason: '' });
  };

  const handleLogTimesheet = async (e: FormEvent) => {
    e.preventDefault();
    const hours = Math.max(0.25, Math.min(24, Number(tsForm.hours) || 1));
    await onCreateTimesheet({
      userId: currentUserUid,
      memberId: '',
      memberName: currentUserName,
      date: tsForm.date,
      source: 'manual',
      workMode: 'office',
      checkInIso: new Date().toISOString(),
      checkOutIso: new Date().toISOString(),
      checkInTime: '10:00',
      checkOutTime: '14:00',
      durationSeconds: Math.round(hours * 3600),
      hours,
      status: 'submitted',
      linkedLeadId: '',
      linkedActivityId: '',
      activityTitle: tsForm.notes.trim() || 'Project work',
      businessUnit: defaultUnit,
      functionalTeam: 'operation',
      notes: `${tsForm.isBillable ? '[Billable]' : '[Non-billable]'} ${tsForm.notes.trim()}`.trim(),
    });
    setTsModal(false);
    setTsForm({ hours: 4, notes: '', isBillable: true, date: todayIso });
  };

  const handleGeneratePayroll = async (e: FormEvent) => {
    e.preventDefault();
    const m = teamMembers.find((x) => x.id === payForm.memberId);
    if (!m) return;
    const baseSalary = m.monthlySalary || (m.hourlyRate || 0) * (m.weeklyCapacityHours || 40) * 4;
    const allowances = Math.max(0, Number(payForm.allowances) || 0);
    const deductions = Math.max(0, Number(payForm.deductions) || 0);
    const netPay = Math.max(0, baseSalary + allowances - deductions);
    await onCreatePayroll({
      memberId: m.id,
      memberName: m.name,
      employeeUid: m.linkedUserId || '',
      month: payForm.month,
      currency: 'INR',
      baseSalary,
      workingDays: 22,
      presentDays: 22,
      paidLeaveDays: 0,
      unpaidLeaveDays: 0,
      absentDays: 0,
      overtimeHours: 0,
      allowances,
      deductions,
      netPay,
      status: 'draft',
      businessUnit: defaultUnit,
      functionalTeam: 'operation',
      notes: m.employmentType === 'contractor' ? 'Freelancer Payout' : 'Monthly Payroll',
    });
    setPayModal(false);
  };

  const handleAddDoc = async (e: FormEvent) => {
    e.preventDefault();
    if (!docForm.title.trim()) return;
    await onCreateHrDocument({
      memberId: '',
      memberName: docForm.memberName.trim() || currentUserName,
      employeeUid: currentUserUid,
      title: docForm.title.trim(),
      docType: docForm.docType,
      fileUrl: docForm.fileUrl.trim(),
      issuedDate: todayIso,
      notes: '',
    });
    setDocModal(false);
    setDocForm({ title: '', memberName: '', docType: 'contract', fileUrl: '' });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-[#0A0A0A]">
            Resource &amp; HR Management
          </h1>
          <p className="mt-1 text-sm text-[#525252]">
            Team directory, real-time capacity planning, attendance &amp; leave, billable time logs, freelancers, and payroll.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {subTab === 'team' && canAdmin && (
            <button
              type="button"
              onClick={() => setMemberModal(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-[#FECD04] hover:bg-[#E5B800] text-[#0A0A0A] rounded-md"
            >
              <UserPlus className="w-3.5 h-3.5" /> Add Member / Freelancer
            </button>
          )}
          {subTab === 'attendance' && (
            <button
              type="button"
              onClick={() => setLeaveModal(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-[#FECD04] text-[#0A0A0A] rounded-md"
            >
              <Plus className="w-3.5 h-3.5" /> Request Leave
            </button>
          )}
          {subTab === 'timesheets' && (
            <button
              type="button"
              onClick={() => setTsModal(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-[#FECD04] text-[#0A0A0A] rounded-md"
            >
              <Plus className="w-3.5 h-3.5" /> Log Time
            </button>
          )}
          {subTab === 'payroll' && canAdmin && (
            <>
              <button
                type="button"
                onClick={() => setDocModal(true)}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium bg-white border border-[#E5E5E2] rounded-md"
              >
                <FileText className="w-3.5 h-3.5" /> Add HR Doc
              </button>
              <button
                type="button"
                onClick={() => {
                  setPayForm({ memberId: teamMembers[0]?.id || '', month: currentMonth, allowances: 0, deductions: 0 });
                  setPayModal(true);
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-[#FECD04] text-[#0A0A0A] rounded-md"
              >
                <Plus className="w-3.5 h-3.5" /> Run Payroll / Payout
              </button>
            </>
          )}
        </div>
      </div>

      <div className="flex items-center gap-1 p-1 bg-[#EFEFEA] rounded-lg w-fit max-w-full overflow-x-auto">
        {(
          [
            ['team', `Team & Capacity (${teamMembers.length})`],
            ['attendance', `Attendance & Leave`],
            ['timesheets', `Time Tracking`],
            ['payroll', `Payroll & Payouts`],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => setSubTab(id)}
            className={`px-3 py-1.5 text-xs font-semibold rounded-md whitespace-nowrap ${
              subTab === id ? 'bg-white text-[#0A0A0A] shadow-sm' : 'text-[#525252]'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* TEAM & CAPACITY */}
      {subTab === 'team' && (
        <div className="bg-white border border-[#E5E5E2] rounded-lg overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[820px] text-sm">
            <thead>
              <tr className="border-b border-[#E5E5E2] text-xs font-medium text-[#666666]">
                <th className="py-3 px-4">Member</th>
                <th className="py-3 px-4">Type</th>
                <th className="py-3 px-4">RBAC Role</th>
                <th className="py-3 px-4 text-right">Hourly Rate</th>
                <th className="py-3 px-4">Capacity / Utilization</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E5E5E2]">
              {teamMembers.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-xs text-[#666666]">
                    No team members added yet.
                  </td>
                </tr>
              ) : (
                teamMembers.map((m) => {
                  const cap = m.weeklyCapacityHours || 40;
                  const hrs = utilizationByMember.get(m.id) ?? 0;
                  const pct = cap > 0 ? Math.min(120, Math.round((hrs / cap) * 100)) : 0;
                  return (
                    <tr key={m.id} className="hover:bg-[#F7F7F5]">
                      <td className="py-3 px-4">
                        <p className="font-medium text-[#0A0A0A]">{m.name}</p>
                        <p className="text-xs text-[#666666]">{m.email}</p>
                      </td>
                      <td className="py-3 px-4 text-xs capitalize text-[#525252]">
                        {m.employmentType === 'contractor' ? 'Freelancer' : m.employmentType.replace('_', ' ')}
                      </td>
                      <td className="py-3 px-4">
                        {canAdmin ? (
                          <select
                            aria-label={`Role for ${m.name}`}
                            defaultValue=""
                            onChange={(e) => {
                              if (e.target.value) void handleRoleChange(m, e.target.value as ErpRoleId);
                            }}
                            className="text-xs border border-[#E5E5E2] rounded px-2 py-1 bg-white"
                          >
                            <option value="">{m.role || 'Assign preset'}</option>
                            {ERP_ROLES.map((r) => (
                              <option key={r.id} value={r.id}>
                                {r.label}
                              </option>
                            ))}
                          </select>
                        ) : (
                          <span className="text-xs text-[#525252]">{m.role}</span>
                        )}
                      </td>
                      <td className="py-3 px-4 text-right font-mono text-xs tabular-nums text-[#0A0A0A]">
                        {formatCurrency(m.hourlyRate || 0, 'INR')}/h
                      </td>
                      <td className="py-3 px-4 w-52">
                        <div className="flex justify-between text-[11px] font-mono tabular-nums">
                          <span>{hrs}h / {cap}h</span>
                          <span className={pct > 95 ? 'text-[#DC2626] font-semibold' : ''}>{pct}%</span>
                        </div>
                        <div className="mt-1 h-1.5 bg-[#EFEFEA] rounded-full overflow-hidden">
                          <div
                            className={`h-full ${pct > 95 ? 'bg-[#DC2626]' : pct > 75 ? 'bg-[#FECD04]' : 'bg-[#0A0A0A]'}`}
                            style={{ width: `${Math.min(100, pct)}%` }}
                          />
                        </div>
                      </td>
                      <td className="py-3 px-4 text-right">
                        {canAdmin && (
                          <button
                            type="button"
                            onClick={() => onDeleteMember(m)}
                            className="p-1 text-[#666666] hover:text-[#DC2626]"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      )}

      {/* ATTENDANCE & LEAVE */}
      {subTab === 'attendance' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <section className="bg-white border border-[#E5E5E2] rounded-lg p-5">
            <div className="flex items-start justify-between gap-2 mb-3">
              <div>
                <h2 className="text-base font-semibold text-[#0A0A0A]">Attendance Log</h2>
                <p className="text-[11px] text-[#666666] mt-0.5">
                  Daily employee check-in and check-out is recorded in My Day.
                </p>
              </div>
              <button
                type="button"
                onClick={() => triggerCsvDownload('akshar-attendance.csv', buildAttendanceCsv(attendance))}
                className="inline-flex items-center gap-1 text-xs text-[#525252] hover:text-[#0A0A0A] shrink-0"
              >
                <Download className="w-3.5 h-3.5" /> CSV
              </button>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs min-w-[480px]">
                <thead>
                  <tr className="border-b border-[#E5E5E2] text-[#666666]">
                    <th className="py-2 pr-2">Member</th>
                    <th className="py-2 px-2">Date</th>
                    <th className="py-2 px-2">In</th>
                    <th className="py-2 px-2">Out</th>
                    <th className="py-2 px-2">Mode</th>
                    <th className="py-2 px-2">Status</th>
                    <th className="py-2 pl-2 text-right">Hours</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EFEFEA]">
                  {attendance.slice(0, 20).map((r) => (
                    <tr key={r.id}>
                      <td className="py-2.5 pr-2 font-medium text-[#0A0A0A]">{r.memberName}</td>
                      <td className="py-2.5 px-2 font-mono tabular-nums text-[#525252]">{r.date}</td>
                      <td className="py-2.5 px-2 font-mono tabular-nums text-[#0A0A0A]">{r.checkIn || '—'}</td>
                      <td className="py-2.5 px-2 font-mono tabular-nums text-[#525252]">{r.checkOut || 'Active'}</td>
                      <td className="py-2.5 px-2 capitalize text-[#525252]">{r.workMode || 'office'}</td>
                      <td className="py-2.5 px-2 capitalize text-[#525252]">{r.status.replace('_', ' ')}</td>
                      <td className="py-2.5 pl-2 text-right font-mono tabular-nums">{r.hoursWorked}h</td>
                    </tr>
                  ))}
                  {attendance.length === 0 && (
                    <tr><td colSpan={7} className="py-6 text-center text-[#666666]">No attendance logged yet.</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          </section>

          <section className="bg-white border border-[#E5E5E2] rounded-lg p-5">
            <h2 className="text-base font-semibold text-[#0A0A0A] mb-3">Leave Requests</h2>
            <div className="divide-y divide-[#EFEFEA]">
              {leaveRequests.length === 0 ? (
                <p className="py-6 text-center text-xs text-[#666666]">No leave requests submitted.</p>
              ) : (
                leaveRequests.map((req) => (
                  <div key={req.id} className="py-3 flex items-center justify-between gap-2 text-xs">
                    <div>
                      <p className="font-medium text-[#0A0A0A]">
                        {req.memberName} · <span className="capitalize">{req.leaveType}</span> ({req.days}d)
                      </p>
                      <p className="text-[#666666] font-mono tabular-nums">
                        {req.startDate} → {req.endDate}
                      </p>
                    </div>
                    {canAdmin ? (
                      <select
                        value={req.status}
                        onChange={(e) => void onUpdateLeaveStatus(req.id, e.target.value as LeaveStatus)}
                        className="border border-[#E5E5E2] rounded px-2 py-1 bg-white"
                      >
                        <option value="pending">Pending</option>
                        <option value="approved">Approved</option>
                        <option value="rejected">Rejected</option>
                      </select>
                    ) : (
                      <span className="capitalize font-semibold text-[#525252]">{req.status}</span>
                    )}
                  </div>
                ))
              )}
            </div>
          </section>
        </div>
      )}

      {/* TIME TRACKING */}
      {subTab === 'timesheets' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="bg-white border border-[#E5E5E2] rounded-lg p-4">
              <p className="text-xs text-[#666666]">Billable Hours</p>
              <p className="mt-1 font-mono text-xl font-semibold text-[#15803D] tabular-nums">{billableSummary.billable}h</p>
            </div>
            <div className="bg-white border border-[#E5E5E2] rounded-lg p-4">
              <p className="text-xs text-[#666666]">Non-Billable Hours</p>
              <p className="mt-1 font-mono text-xl font-semibold text-[#525252] tabular-nums">{billableSummary.nonBillable}h</p>
            </div>
            <div className="bg-white border border-[#E5E5E2] rounded-lg p-4 flex items-center justify-between">
              <div>
                <p className="text-xs text-[#666666]">Total Entries</p>
                <p className="mt-1 font-mono text-xl font-semibold text-[#0A0A0A] tabular-nums">{timesheets.length}</p>
              </div>
              <button
                type="button"
                onClick={() => triggerCsvDownload('akshar-timesheets.csv', buildTimesheetsCsv(timesheets))}
                className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium border border-[#E5E5E2] rounded"
              >
                <Download className="w-3.5 h-3.5" /> CSV
              </button>
            </div>
          </div>

          <div className="bg-white border border-[#E5E5E2] rounded-lg overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[680px] text-sm">
              <thead>
                <tr className="border-b border-[#E5E5E2] text-xs font-medium text-[#666666]">
                  <th className="py-3 px-4">Date</th>
                  <th className="py-3 px-4">Member</th>
                  <th className="py-3 px-4">Source</th>
                  <th className="py-3 px-4">Notes</th>
                  <th className="py-3 px-4 text-right">Break</th>
                  <th className="py-3 px-4 text-right">Hours</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5E5E2]">
                {timesheets.slice(0, 30).map((t) => (
                  <tr key={t.id} className="hover:bg-[#F7F7F5]">
                    <td className="py-3 px-4 font-mono text-xs tabular-nums">{t.date}</td>
                    <td className="py-3 px-4 text-xs font-medium text-[#0A0A0A]">{t.memberName}</td>
                    <td className="py-3 px-4 text-xs capitalize text-[#525252]">{t.source.replace('_', ' ')}</td>
                    <td className="py-3 px-4 text-xs text-[#525252] truncate max-w-[260px]">{t.notes || t.activityTitle || '—'}</td>
                    <td className="py-3 px-4 text-right font-mono text-xs text-[#B45309] tabular-nums">
                      {t.breakSeconds && t.breakSeconds > 0 ? `${Math.round(t.breakSeconds / 60)}m` : '—'}
                    </td>
                    <td className="py-3 px-4 text-right font-mono text-xs font-semibold tabular-nums">{t.hours}h</td>
                  </tr>
                ))}
                {timesheets.length === 0 && (
                  <tr><td colSpan={6} className="py-10 text-center text-xs text-[#666666]">No time logs recorded yet.</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* PAYROLL & HR DOCUMENTS */}
      {subTab === 'payroll' && (
        <div className="space-y-6">
          <section className="bg-white border border-[#E5E5E2] rounded-lg overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[740px] text-sm">
              <thead>
                <tr className="border-b border-[#E5E5E2] text-xs font-medium text-[#666666]">
                  <th className="py-3 px-4">Member / Contractor</th>
                  <th className="py-3 px-4">Month</th>
                  <th className="py-3 px-4 text-right">Base</th>
                  <th className="py-3 px-4 text-right">Net Pay</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Payslip</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5E5E2]">
                {payrollRecords.length === 0 ? (
                  <tr><td colSpan={6} className="py-10 text-center text-xs text-[#666666]">No payroll or freelancer payouts generated yet.</td></tr>
                ) : (
                  payrollRecords.map((rec) => (
                    <tr key={rec.id} className="hover:bg-[#F7F7F5]">
                      <td className="py-3 px-4">
                        <p className="font-medium text-[#0A0A0A]">{rec.memberName}</p>
                        <p className="text-xs text-[#666666]">{rec.notes}</p>
                      </td>
                      <td className="py-3 px-4 font-mono text-xs tabular-nums">{rec.month}</td>
                      <td className="py-3 px-4 text-right font-mono text-xs tabular-nums">{formatCurrency(rec.baseSalary, rec.currency)}</td>
                      <td className="py-3 px-4 text-right font-mono text-xs font-semibold tabular-nums">{formatCurrency(rec.netPay, rec.currency)}</td>
                      <td className="py-3 px-4">
                        {canAdmin ? (
                          <select
                            value={rec.status}
                            onChange={(e) => void onUpdatePayrollStatus(rec.id, e.target.value as PayrollStatus)}
                            className="text-xs border border-[#E5E5E2] rounded px-2 py-1 bg-white"
                          >
                            <option value="draft">Draft</option>
                            <option value="processed">Processed</option>
                            <option value="paid">Paid</option>
                          </select>
                        ) : (
                          <span className="capitalize text-xs">{rec.status}</span>
                        )}
                      </td>
                      <td className="py-3 px-4 text-right">
                        <button
                          type="button"
                          onClick={() => setPayslipText(buildPayslipText(rec))}
                          className="inline-flex items-center gap-1 text-xs font-medium text-[#0A0A0A] underline"
                        >
                          <Printer className="w-3.5 h-3.5" /> View
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </section>

          <section className="bg-white border border-[#E5E5E2] rounded-lg p-5">
            <h2 className="text-base font-semibold text-[#0A0A0A] mb-3">HR Documents &amp; Freelancer Agreements</h2>
            <div className="divide-y divide-[#EFEFEA]">
              {hrDocuments.length === 0 ? (
                <p className="py-4 text-xs text-[#666666]">No HR documents uploaded yet.</p>
              ) : (
                hrDocuments.map((d) => {
                  const safeUrl = d.fileUrl ? getSafeHttpUrl(d.fileUrl) : null;
                  return (
                    <div key={d.id} className="py-2.5 flex items-center justify-between gap-3 text-xs">
                      <div>
                        <p className="font-medium text-[#0A0A0A]">{d.title}</p>
                        <p className="text-[#666666] capitalize">{d.docType.replace('_', ' ')} · {d.memberName} · {d.issuedDate}</p>
                      </div>
                      <div className="flex items-center gap-2">
                        {safeUrl && <a href={safeUrl} target="_blank" rel="noreferrer" className="underline text-[#0A0A0A]">Open</a>}
                        {canAdmin && (
                          <button type="button" onClick={() => onDeleteHrDocument(d.id)} className="text-[#666666] hover:text-[#DC2626]">
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </section>
        </div>
      )}

      {/* Modals */}
      {memberModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="bg-white border border-[#E5E5E2] rounded-xl w-full max-w-md p-6">
            <div className="flex justify-between items-center mb-4">
              <h2 className="text-base font-semibold">Add Team Member / Freelancer</h2>
              <button type="button" onClick={() => setMemberModal(false)}><X className="w-4 h-4" /></button>
            </div>
            <form onSubmit={handleAddMember} className="space-y-3">
              <input required placeholder="Full name" value={mForm.name} onChange={(e) => setMForm({ ...mForm, name: e.target.value })} className="w-full px-3 py-2 text-sm border border-[#E5E5E2] rounded-md" />
              <input required type="email" placeholder="Work email" value={mForm.email} onChange={(e) => setMForm({ ...mForm, email: e.target.value })} className="w-full px-3 py-2 text-sm border border-[#E5E5E2] rounded-md" />
              <div className="grid grid-cols-2 gap-3">
                <select value={mForm.employmentType} onChange={(e) => setMForm({ ...mForm, employmentType: e.target.value as EmploymentType })} className="px-3 py-2 text-sm border border-[#E5E5E2] rounded-md bg-white">
                  <option value="full_time">Full-Time</option>
                  <option value="part_time">Part-Time</option>
                  <option value="contractor">Freelancer / Contractor</option>
                </select>
                <input placeholder="Role title" value={mForm.role} onChange={(e) => setMForm({ ...mForm, role: e.target.value })} className="px-3 py-2 text-sm border border-[#E5E5E2] rounded-md" />
                <input type="number" min="0" placeholder="Hourly rate (INR)" value={mForm.hourlyRate} onChange={(e) => setMForm({ ...mForm, hourlyRate: Number(e.target.value) })} className="px-3 py-2 text-sm font-mono border border-[#E5E5E2] rounded-md" />
                <input type="number" min="1" max="80" placeholder="Weekly hrs" value={mForm.weeklyCapacityHours} onChange={(e) => setMForm({ ...mForm, weeklyCapacityHours: Number(e.target.value) })} className="px-3 py-2 text-sm font-mono border border-[#E5E5E2] rounded-md" />
              </div>
              <input type="number" min="0" placeholder="Monthly salary / retainer (INR)" value={mForm.monthlySalary} onChange={(e) => setMForm({ ...mForm, monthlySalary: Number(e.target.value) })} className="w-full px-3 py-2 text-sm font-mono border border-[#E5E5E2] rounded-md" />
              <div className="flex justify-end gap-2">
                <button type="button" onClick={() => setMemberModal(false)} className="px-3 py-2 text-xs text-[#525252]">Cancel</button>
                <button type="submit" className="px-4 py-2 text-xs font-semibold bg-[#FECD04] text-[#0A0A0A] rounded-md">Save Member</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {leaveModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="bg-white border border-[#E5E5E2] rounded-xl w-full max-w-md p-6">
            <div className="flex justify-between items-center mb-4">
              <h2 className="text-base font-semibold">Request Leave</h2>
              <button type="button" onClick={() => setLeaveModal(false)}><X className="w-4 h-4" /></button>
            </div>
            <form onSubmit={handleSubmitLeave} className="space-y-3">
              <select value={lForm.leaveType} onChange={(e) => setLForm({ ...lForm, leaveType: e.target.value as LeaveType })} className="w-full px-3 py-2 text-sm border border-[#E5E5E2] rounded-md bg-white">
                <option value="casual">Casual Leave</option>
                <option value="sick">Sick Leave</option>
                <option value="annual">Annual Leave</option>
                <option value="wfh">Work From Home</option>
                <option value="unpaid">Unpaid Leave</option>
              </select>
              <div className="grid grid-cols-2 gap-3">
                <input type="date" value={lForm.startDate} onChange={(e) => setLForm({ ...lForm, startDate: e.target.value })} className="px-3 py-2 text-sm border border-[#E5E5E2] rounded-md" />
                <input type="date" value={lForm.endDate} onChange={(e) => setLForm({ ...lForm, endDate: e.target.value })} className="px-3 py-2 text-sm border border-[#E5E5E2] rounded-md" />
              </div>
              <textarea rows={2} placeholder="Reason" value={lForm.reason} onChange={(e) => setLForm({ ...lForm, reason: e.target.value })} className="w-full px-3 py-2 text-sm border border-[#E5E5E2] rounded-md" />
              <div className="flex justify-end gap-2">
                <button type="button" onClick={() => setLeaveModal(false)} className="px-3 py-2 text-xs text-[#525252]">Cancel</button>
                <button type="submit" className="px-4 py-2 text-xs font-semibold bg-[#FECD04] text-[#0A0A0A] rounded-md">Submit</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {tsModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="bg-white border border-[#E5E5E2] rounded-xl w-full max-w-md p-6">
            <div className="flex justify-between items-center mb-4">
              <h2 className="text-base font-semibold">Log Manual Time</h2>
              <button type="button" onClick={() => setTsModal(false)}><X className="w-4 h-4" /></button>
            </div>
            <form onSubmit={handleLogTimesheet} className="space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <input type="date" value={tsForm.date} onChange={(e) => setTsForm({ ...tsForm, date: e.target.value })} className="px-3 py-2 text-sm border border-[#E5E5E2] rounded-md" />
                <input type="number" step="0.25" min="0.25" max="24" value={tsForm.hours} onChange={(e) => setTsForm({ ...tsForm, hours: Number(e.target.value) })} className="px-3 py-2 text-sm font-mono border border-[#E5E5E2] rounded-md" />
              </div>
              <label className="flex items-center gap-2 text-xs text-[#0A0A0A]">
                <input type="checkbox" checked={tsForm.isBillable} onChange={(e) => setTsForm({ ...tsForm, isBillable: e.target.checked })} />
                Billable client hours
              </label>
              <input placeholder="Work summary" value={tsForm.notes} onChange={(e) => setTsForm({ ...tsForm, notes: e.target.value })} className="w-full px-3 py-2 text-sm border border-[#E5E5E2] rounded-md" />
              <div className="flex justify-end gap-2">
                <button type="button" onClick={() => setTsModal(false)} className="px-3 py-2 text-xs text-[#525252]">Cancel</button>
                <button type="submit" className="px-4 py-2 text-xs font-semibold bg-[#FECD04] text-[#0A0A0A] rounded-md">Save Entry</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {payModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="bg-white border border-[#E5E5E2] rounded-xl w-full max-w-md p-6">
            <div className="flex justify-between items-center mb-4">
              <h2 className="text-base font-semibold">Generate Payroll / Payout</h2>
              <button type="button" onClick={() => setPayModal(false)}><X className="w-4 h-4" /></button>
            </div>
            <form onSubmit={handleGeneratePayroll} className="space-y-3">
              <select required value={payForm.memberId} onChange={(e) => setPayForm({ ...payForm, memberId: e.target.value })} className="w-full px-3 py-2 text-sm border border-[#E5E5E2] rounded-md bg-white">
                <option value="">Select member or freelancer</option>
                {teamMembers.map((m) => <option key={m.id} value={m.id}>{m.name} ({m.employmentType})</option>)}
              </select>
              <input type="month" value={payForm.month} onChange={(e) => setPayForm({ ...payForm, month: e.target.value })} className="w-full px-3 py-2 text-sm border border-[#E5E5E2] rounded-md" />
              <div className="grid grid-cols-2 gap-3">
                <input type="number" min="0" placeholder="Allowances" value={payForm.allowances} onChange={(e) => setPayForm({ ...payForm, allowances: Number(e.target.value) })} className="px-3 py-2 text-sm font-mono border border-[#E5E5E2] rounded-md" />
                <input type="number" min="0" placeholder="Deductions" value={payForm.deductions} onChange={(e) => setPayForm({ ...payForm, deductions: Number(e.target.value) })} className="px-3 py-2 text-sm font-mono border border-[#E5E5E2] rounded-md" />
              </div>
              <div className="flex justify-end gap-2">
                <button type="button" onClick={() => setPayModal(false)} className="px-3 py-2 text-xs text-[#525252]">Cancel</button>
                <button type="submit" className="px-4 py-2 text-xs font-semibold bg-[#FECD04] text-[#0A0A0A] rounded-md">Generate</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {docModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="bg-white border border-[#E5E5E2] rounded-xl w-full max-w-md p-6">
            <div className="flex justify-between items-center mb-4">
              <h2 className="text-base font-semibold">Add HR / Freelancer Document</h2>
              <button type="button" onClick={() => setDocModal(false)}><X className="w-4 h-4" /></button>
            </div>
            <form onSubmit={handleAddDoc} className="space-y-3">
              <input required placeholder="Document title" value={docForm.title} onChange={(e) => setDocForm({ ...docForm, title: e.target.value })} className="w-full px-3 py-2 text-sm border border-[#E5E5E2] rounded-md" />
              <input placeholder="Team member / freelancer name" value={docForm.memberName} onChange={(e) => setDocForm({ ...docForm, memberName: e.target.value })} className="w-full px-3 py-2 text-sm border border-[#E5E5E2] rounded-md" />
              <select value={docForm.docType} onChange={(e) => setDocForm({ ...docForm, docType: e.target.value as HrDocument['docType'] })} className="w-full px-3 py-2 text-sm border border-[#E5E5E2] rounded-md bg-white">
                <option value="contract">Contract</option>
                <option value="nda">NDA</option>
                <option value="offer_letter">Offer Letter</option>
                <option value="id_proof">ID Proof</option>
                <option value="policy">Policy</option>
              </select>
              <input type="url" placeholder="Document URL" value={docForm.fileUrl} onChange={(e) => setDocForm({ ...docForm, fileUrl: e.target.value })} className="w-full px-3 py-2 text-sm border border-[#E5E5E2] rounded-md" />
              <div className="flex justify-end gap-2">
                <button type="button" onClick={() => setDocModal(false)} className="px-3 py-2 text-xs text-[#525252]">Cancel</button>
                <button type="submit" className="px-4 py-2 text-xs font-semibold bg-[#FECD04] text-[#0A0A0A] rounded-md">Save</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {payslipText && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="akshar-print-area bg-white rounded-xl w-full max-w-lg p-6 border border-[#E5E5E2]">
            <div className="flex items-center justify-between mb-3 no-print">
              <h2 className="text-base font-semibold">Payslip Preview</h2>
              <div className="flex gap-2">
                <button type="button" onClick={() => window.print()} className="px-3 py-1 text-xs font-semibold bg-[#FECD04] rounded">Print</button>
                <button type="button" onClick={() => setPayslipText(null)}><X className="w-4 h-4" /></button>
              </div>
            </div>
            <pre className="text-xs font-mono whitespace-pre-wrap bg-[#F7F7F5] p-4 rounded-md">{payslipText}</pre>
          </div>
        </div>
      )}
    </div>
  );
}
