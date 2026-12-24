import { useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  Bar,
  BarChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  CalendarDays,
  Check,
  Clock,
  Download,
  ExternalLink,
  FileText,
  LogIn,
  LogOut,
  Mail,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  ShieldCheck,
  Trash2,
  UserCheck,
  Wallet,
  X,
} from 'lucide-react';
import {
  ATTENDANCE_STATUSES,
  buildAttendanceCsv,
  buildDailyTeamAttendanceRoster,
  buildPayslipText,
  buildSafeMailtoUrl,
  buildTimesheetsCsv,
  calculateAttendanceFromCheckInOut,
  calculateLeaveBalances,
  calculateLeaveDays,
  calculateMemberCrmWorkload,
  calculatePayrollBreakdown,
  calculateWorkforceSummary,
  countAccessibleModules,
  EMPLOYMENT_TYPES,
  ERP_PERMISSION_MODULES,
  formatCurrency,
  formatDurationSeconds,
  formatHoursCompact,
  FUNCTIONAL_TEAMS,
  getActivityElapsedSeconds,
  getDailyTargetHours,
  getFunctionalTeamMeta,
  getMemberTeams,
  getPermissionPreset,
  getSafeHttpUrl,
  LEAVE_STATUSES,
  LEAVE_TYPES,
  memberBelongsToTeam,
  normalizeFunctionalTeam,
  PERMISSION_LEVELS,
  resolveUserPermissions,
  sanitizeTeamMemberWritePayload,
  toggleMemberTeam,
  type DailyRosterStatus,
  type ResolvedPermissions,
} from '../lib/domain';
import {
  attendanceInputSchema,
  holidayInputSchema,
  hrDocumentInputSchema,
  leaveRequestInputSchema,
  payrollInputSchema,
  teamMemberInputSchema,
  timesheetInputSchema,
} from '../lib/validation';
import { EmployeeScreenshotsPanel } from './EmployeeScreenshotsPanel';
import type { ScreenCaptureStatus } from '../hooks/useWorkActivityMonitor';
import type {
  AttendanceRecord,
  AttendanceStatus,
  BusinessUnit,
  CurrencyCode,
  EmployeeScreenshot,
  EmploymentType,
  FunctionalTeam,
  HrDocument,
  HrDocumentType,
  HrHoliday,
  Lead,
  LeadActivityItem,
  LeaveRequest,
  LeaveStatus,
  LeaveType,
  PayrollRecord,
  PayrollStatus,
  PermissionLevel,
  TeamMember,
  TimesheetEntry,
  TimesheetStatus,
  WorkMode,
  WorkspaceUser,
} from '../types/crm';

type HrmsTab =
  | 'overview'
  | 'employees'
  | 'attendance'
  | 'timesheets'
  | 'screenshots'
  | 'leave'
  | 'payroll'
  | 'holidays'
  | 'capacity';

interface HrmsModuleProps {
  currentUserUid: string;
  currentUserName: string;
  currentUserEmail: string;
  isPrimaryAdmin?: boolean;
  isCrmAdmin?: boolean;
  hasUnsyncedSelfAdmin?: boolean;
  linkedMember: TeamMember | null;
  users: WorkspaceUser[];
  members: TeamMember[];
  attendance: AttendanceRecord[];
  timesheets: TimesheetEntry[];
  openShift: TimesheetEntry | null;
  leaveRequests: LeaveRequest[];
  payrollRecords: PayrollRecord[];
  holidays: HrHoliday[];
  documents: HrDocument[];
  leads: Lead[];
  leadActivities: LeadActivityItem[];
  selectedUnit: 'ALL' | BusinessUnit;
  onCheckIn: (workMode: WorkMode) => Promise<void>;
  onCheckOut: (shift: TimesheetEntry) => Promise<void>;
  onCreateMember: (
    data: Omit<TeamMember, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>
  ) => Promise<void>;
  onUpdateMember: (
    memberId: string,
    data: Omit<TeamMember, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>
  ) => Promise<void>;
  onGrantCrmAdmin?: (member: TeamMember, matchedUid?: string) => Promise<void>;
  onSyncAllLinks?: () => Promise<void>;
  onSyncMyLink?: () => Promise<void>;
  onToggleMemberActive: (member: TeamMember) => Promise<void>;
  onDeleteMember: (member: TeamMember) => void;
  onCreateAttendance: (
    data: Omit<AttendanceRecord, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>
  ) => Promise<void>;
  onUpdateAttendance: (
    recordId: string,
    data: Partial<
      Pick<
        AttendanceRecord,
        'status' | 'checkIn' | 'checkOut' | 'hoursWorked' | 'workMode' | 'calculatedFromShift' | 'notes'
      >
    >
  ) => Promise<void>;
  onDeleteAttendance: (record: AttendanceRecord) => void;
  onCreateTimesheet: (
    data: Omit<TimesheetEntry, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>
  ) => Promise<void>;
  onUpdateTimesheetStatus: (entry: TimesheetEntry, status: TimesheetStatus) => Promise<void>;
  onDeleteTimesheet: (entry: TimesheetEntry) => void;
  onCreateLeave: (
    data: Omit<LeaveRequest, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>
  ) => Promise<void>;
  onUpdateLeaveStatus: (request: LeaveRequest, status: LeaveStatus) => Promise<void>;
  onDeleteLeave: (request: LeaveRequest) => void;
  onCreatePayroll: (
    data: Omit<PayrollRecord, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>
  ) => Promise<void>;
  onUpdatePayrollStatus: (record: PayrollRecord, status: PayrollStatus) => Promise<void>;
  onDeletePayroll: (record: PayrollRecord) => void;
  onCreateHoliday: (
    data: Omit<HrHoliday, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>
  ) => Promise<void>;
  onDeleteHoliday: (holiday: HrHoliday) => void;
  onCreateDocument: (
    data: Omit<HrDocument, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>
  ) => Promise<void>;
  onDeleteDocument: (doc: HrDocument) => void;
  screenshots?: EmployeeScreenshot[];
  screenStatus?: ScreenCaptureStatus;
  screenError?: string | null;
  activityPercent?: number;
  idleSeconds?: number;
  nextCaptureInSec?: number;
  capturingNow?: boolean;
  onStartScreenCapture?: () => Promise<boolean>;
  onStopScreenCapture?: () => void;
  onCaptureNow?: () => Promise<boolean>;
  onUploadScreenshotFile?: (file: File, source?: 'check_in' | 'auto_5m' | 'manual') => Promise<boolean>;
  onDeleteScreenshot?: (shot: EmployeeScreenshot) => void;
  isMobileDevice?: boolean;
  supportsDisplayMedia?: boolean;
  tabSwitchCount?: number;
  tabAwaySeconds?: number;
}

const DOC_TYPES: { id: HrDocumentType; label: string }[] = [
  { id: 'offer_letter', label: 'Offer Letter' },
  { id: 'contract', label: 'Employment Contract' },
  { id: 'nda', label: 'NDA' },
  { id: 'id_proof', label: 'ID Proof' },
  { id: 'policy', label: 'HR Policy' },
  { id: 'other', label: 'Other' },
];

export function HrmsModule(props: HrmsModuleProps) {
  const {
    currentUserUid,
    currentUserEmail,
    isPrimaryAdmin = false,
    isCrmAdmin = false,
    hasUnsyncedSelfAdmin = false,
    linkedMember,
    users,
    members,
    attendance,
    timesheets,
    openShift,
    leaveRequests,
    payrollRecords,
    holidays,
    documents,
    leads,
    leadActivities,
    selectedUnit,
    onCheckIn,
    onCheckOut,
    screenshots = [],
    screenStatus = 'idle',
    screenError = null,
    activityPercent = 100,
    idleSeconds = 0,
    nextCaptureInSec = 0,
    capturingNow = false,
    onStartScreenCapture,
    onStopScreenCapture,
    onCaptureNow,
    onUploadScreenshotFile,
    onDeleteScreenshot,
    isMobileDevice = false,
    supportsDisplayMedia = true,
    tabSwitchCount = 0,
    tabAwaySeconds = 0,
  } = props;

  const todayIso = new Date().toISOString().slice(0, 10);
  const currentMonth = todayIso.slice(0, 7);

  const [tab, setTab] = useState<HrmsTab>('overview');
  const [search, setSearch] = useState('');
  const [teamFilter, setTeamFilter] = useState<'all' | FunctionalTeam>('all');
  const [attendanceDate, setAttendanceDate] = useState(todayIso);
  const [timesheetFilter, setTimesheetFilter] = useState<'all' | TimesheetEntry['source']>('all');
  const [leaveFilter, setLeaveFilter] = useState<'all' | LeaveStatus>('all');
  const [payrollMonth, setPayrollMonth] = useState(currentMonth);
  const [balanceMemberId, setBalanceMemberId] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [syncingLinks, setSyncingLinks] = useState(false);
  const [shiftWorkMode, setShiftWorkMode] = useState<WorkMode>(linkedMember?.workMode || 'office');
  const [shiftBusy, setShiftBusy] = useState(false);
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    if (!openShift) return;
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [openShift]);

  const shiftElapsedSec = useMemo(() => {
    if (!openShift?.checkInIso) return 0;
    const startedMs = new Date(openShift.checkInIso).getTime();
    if (Number.isNaN(startedMs)) return 0;
    return Math.max(0, Math.floor((nowMs - startedMs) / 1000));
  }, [openShift?.checkInIso, nowMs]);

  const myTodayShiftCount = useMemo(
    () =>
      timesheets.filter(
        (t) =>
          t.date === todayIso &&
          t.source === 'shift' &&
          (t.userId === currentUserUid ||
            (Boolean(linkedMember?.id) && t.memberId === linkedMember?.id))
      ).length,
    [timesheets, todayIso, currentUserUid, linkedMember?.id]
  );

  // Modals
  const [memberModal, setMemberModal] = useState<{ open: boolean; editing: TeamMember | null }>({
    open: false,
    editing: null,
  });
  const [memberForm, setMemberForm] = useState({
    name: '',
    email: '',
    role: '',
    department: 'operation' as FunctionalTeam,
    departments: ['operation'] as FunctionalTeam[],
    employmentType: 'full_time' as EmploymentType,
    hourlyRate: '0',
    monthlySalary: '0',
    weeklyCapacityHours: '40',
    employeeCode: '',
    managerName: '',
    joiningDate: todayIso,
    workMode: 'office' as WorkMode,
    phone: '',
    linkedUserId: '',
    notes: '',
    active: true,
    permissions: resolveUserPermissions(null) as ResolvedPermissions,
  });

  const [attendanceModal, setAttendanceModal] = useState(false);
  const [attForm, setAttForm] = useState({
    memberId: '',
    date: todayIso,
    workMode: 'office' as WorkMode,
    checkIn: '09:30',
    checkOut: '18:00',
    status: 'present' as AttendanceStatus,
    autoCalculate: true,
    notes: '',
  });

  const [tsModal, setTsModal] = useState(false);
  const [tsForm, setTsForm] = useState({
    memberId: '',
    date: todayIso,
    workMode: 'office' as WorkMode,
    checkInTime: '09:30',
    checkOutTime: '17:30',
    hours: '8',
    notes: '',
  });

  const [leaveModal, setLeaveModal] = useState(false);
  const [leaveForm, setLeaveForm] = useState({
    memberId: '',
    leaveType: 'casual' as LeaveType,
    startDate: todayIso,
    endDate: todayIso,
    reason: '',
  });

  const [payrollModal, setPayrollModal] = useState(false);
  const [payForm, setPayForm] = useState({
    memberId: '',
    month: currentMonth,
    currency: 'INR' as CurrencyCode,
    baseSalary: '0',
    workingDays: '22',
    presentDays: '22',
    paidLeaveDays: '0',
    unpaidLeaveDays: '0',
    absentDays: '0',
    overtimeHours: '0',
    allowances: '0',
    deductions: '0',
    notes: '',
  });

  const [holidayModal, setHolidayModal] = useState(false);
  const [holidayForm, setHolidayForm] = useState({
    name: '',
    date: todayIso,
    type: 'public' as 'public' | 'company' | 'optional',
    notes: '',
  });

  const [docModal, setDocModal] = useState(false);
  const [docForm, setDocForm] = useState({
    memberId: '',
    title: '',
    docType: 'contract' as HrDocumentType,
    fileUrl: '',
    issuedDate: todayIso,
    notes: '',
  });

  const scopedMembers = useMemo(
    () =>
      members.filter((m) => {
        if (selectedUnit === 'ALL') return true;
        return getFunctionalTeamMeta(m.department).businessUnit === selectedUnit;
      }),
    [members, selectedUnit]
  );

  const summary = useMemo(
    () =>
      calculateWorkforceSummary({
        members: scopedMembers,
        attendance,
        leaveRequests,
        todayIso,
      }),
    [scopedMembers, attendance, leaveRequests, todayIso]
  );

  const crmWorkload = useMemo(
    () => calculateMemberCrmWorkload(scopedMembers, leads),
    [scopedMembers, leads]
  );

  const activityHoursByUid = useMemo(() => {
    const map = new Map<string, number>();
    for (const a of leadActivities) {
      if (!a.assignedToUid) continue;
      map.set(a.assignedToUid, (map.get(a.assignedToUid) ?? 0) + getActivityElapsedSeconds(a));
    }
    return map;
  }, [leadActivities]);

  const filteredMembers = useMemo(() => {
    const q = search.trim().toLowerCase();
    return scopedMembers.filter((m) => {
      if (teamFilter !== 'all' && !memberBelongsToTeam(m, teamFilter)) return false;
      if (!q) return true;
      return (
        m.name.toLowerCase().includes(q) ||
        m.email.toLowerCase().includes(q) ||
        m.role.toLowerCase().includes(q) ||
        (m.employeeCode || '').toLowerCase().includes(q)
      );
    });
  }, [scopedMembers, teamFilter, search]);

  const dateAttendance = useMemo(
    () =>
      attendance.filter(
        (r) => r.date === attendanceDate && (selectedUnit === 'ALL' || r.businessUnit === selectedUnit)
      ),
    [attendance, attendanceDate, selectedUnit]
  );

  const dailyRoster = useMemo(() => {
    const unitMembers =
      selectedUnit === 'ALL'
        ? members
        : members.filter((m) => getFunctionalTeamMeta(m.department).businessUnit === selectedUnit);
    return buildDailyTeamAttendanceRoster({
      members: unitMembers,
      attendance,
      timesheets,
      leaveRequests,
      dateIso: attendanceDate,
    });
  }, [members, attendance, timesheets, leaveRequests, attendanceDate, selectedUnit]);

  const rosterSummary = useMemo(() => {
    let checkedIn = 0;
    let presentOrRemote = 0;
    let onLeave = 0;
    let missing = 0;
    for (const row of dailyRoster) {
      if (row.status === 'checked_in') checkedIn += 1;
      else if (row.status === 'present' || row.status === 'remote' || row.status === 'half_day' || row.status === 'late') presentOrRemote += 1;
      else if (row.status === 'on_leave') onLeave += 1;
      else if (row.status === 'not_checked_in' || row.status === 'absent') missing += 1;
    }
    return { checkedIn, presentOrRemote, onLeave, missing, total: dailyRoster.length };
  }, [dailyRoster]);

  const filteredTimesheets = useMemo(
    () =>
      timesheets
        .filter((t) => {
          if (selectedUnit !== 'ALL' && t.businessUnit !== selectedUnit) return false;
          if (timesheetFilter !== 'all' && t.source !== timesheetFilter) return false;
          return true;
        })
        .sort((a, b) => b.date.localeCompare(a.date)),
    [timesheets, selectedUnit, timesheetFilter]
  );

  const filteredLeaves = useMemo(
    () =>
      leaveRequests.filter((lv) => {
        if (selectedUnit !== 'ALL' && lv.businessUnit !== selectedUnit) return false;
        if (leaveFilter !== 'all' && lv.status !== leaveFilter) return false;
        return true;
      }),
    [leaveRequests, selectedUnit, leaveFilter]
  );

  const monthPayroll = useMemo(
    () =>
      payrollRecords.filter(
        (p) => p.month === payrollMonth && (selectedUnit === 'ALL' || p.businessUnit === selectedUnit)
      ),
    [payrollRecords, payrollMonth, selectedUnit]
  );

  const activeBalanceMemberId = balanceMemberId || linkedMember?.id || scopedMembers[0]?.id || '';
  const activeBalances = useMemo(
    () => (activeBalanceMemberId ? calculateLeaveBalances(activeBalanceMemberId, leaveRequests) : null),
    [activeBalanceMemberId, leaveRequests]
  );

  const myDailyTargetHours = getDailyTargetHours(linkedMember?.weeklyCapacityHours);
  const myWeeklyTargetHours =
    linkedMember && linkedMember.weeklyCapacityHours > 0 ? linkedMember.weeklyCapacityHours : 40;
  const myHoursLoggedToday = useMemo(() => {
    const att = attendance.find(
      (a) =>
        a.date === todayIso &&
        (a.memberUserId === currentUserUid ||
          (Boolean(linkedMember?.id) && a.memberId === linkedMember?.id))
    );
    const tsRows = timesheets.filter(
      (t) =>
        t.date === todayIso &&
        (t.userId === currentUserUid ||
          (Boolean(linkedMember?.id) && t.memberId === linkedMember?.id))
    );
    const shiftH = tsRows
      .filter((t) => t.source === 'shift')
      .reduce((sum, t) => sum + (Number.isFinite(t.hours) ? t.hours : 0), 0);
    const otherH = tsRows
      .filter((t) => t.source !== 'shift')
      .reduce((sum, t) => sum + (Number.isFinite(t.hours) ? t.hours : 0), 0);
    const attH = att && Number.isFinite(att.hoursWorked) ? Math.max(0, att.hoursWorked) : 0;
    return Math.round((Math.max(attH, shiftH) + otherH) * 100) / 100;
  }, [attendance, timesheets, todayIso, currentUserUid, linkedMember?.id]);

  const downloadCsv = (filename: string, content: string) => {
    const blob = new Blob([content], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const downloadText = (filename: string, content: string) => {
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const canManagePermissions = isPrimaryAdmin || isCrmAdmin;

  const openNewMember = () => {
    setFormError(null);
    setMemberForm({
      name: '',
      email: '',
      role: '',
      department: 'operation',
      departments: ['operation'],
      employmentType: 'full_time',
      hourlyRate: '0',
      monthlySalary: '0',
      weeklyCapacityHours: '40',
      employeeCode: `EMP-${String(members.length + 1).padStart(3, '0')}`,
      managerName: '',
      joiningDate: todayIso,
      workMode: 'office',
      phone: '',
      linkedUserId: '',
      notes: '',
      active: true,
      permissions: canManagePermissions
        ? resolveUserPermissions(null)
        : getPermissionPreset('standard'),
    });
    setMemberModal({ open: true, editing: null });
  };

  const openEditMember = (m: TeamMember) => {
    setFormError(null);
    const primaryDept = normalizeFunctionalTeam(m.department);
    setMemberForm({
      name: m.name,
      email: m.email,
      role: m.role,
      department: primaryDept,
      departments: getMemberTeams(m),
      employmentType: m.employmentType,
      hourlyRate: String(m.hourlyRate ?? 0),
      monthlySalary: String(m.monthlySalary ?? 0),
      weeklyCapacityHours: String(m.weeklyCapacityHours ?? 40),
      employeeCode: m.employeeCode || '',
      managerName: m.managerName || '',
      joiningDate: m.joiningDate || todayIso,
      workMode: m.workMode || 'office',
      phone: m.phone || '',
      linkedUserId: m.linkedUserId || '',
      notes: m.notes || '',
      active: m.active,
      permissions: resolveUserPermissions(m),
    });
    setMemberModal({ open: true, editing: m });
  };

  const handleSaveMember = async (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);
    const normalizedTeams = getMemberTeams({
      department: memberForm.department,
      departments: memberForm.departments,
    });
    const parsed = teamMemberInputSchema.safeParse({
      ...memberForm,
      departments: normalizedTeams,
      hourlyRate: Number(memberForm.hourlyRate) || 0,
      monthlySalary: Number(memberForm.monthlySalary) || 0,
      weeklyCapacityHours: Number(memberForm.weeklyCapacityHours) || 0,
    });
    if (!parsed.success) {
      setFormError(parsed.error.issues[0]?.message || 'Check employee details.');
      return;
    }
    setSaving(true);
    try {
      const payload = sanitizeTeamMemberWritePayload(parsed.data, {
        isEditing: Boolean(memberModal.editing),
        canManagePermissions,
      });
      if (memberModal.editing) {
        await props.onUpdateMember(memberModal.editing.id, payload);
      } else {
        await props.onCreateMember(payload);
      }
      setMemberModal({ open: false, editing: null });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to save employee.';
      setFormError(
        msg.includes('Missing or insufficient permissions')
          ? 'You can only edit employee profiles you created or that are linked to your email.'
          : msg
      );
    } finally {
      setSaving(false);
    }
  };

  const handleSaveAttendance = async (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);
    const member = members.find((m) => m.id === attForm.memberId);
    if (!member) {
      setFormError('Select an employee.');
      return;
    }
    const calc = calculateAttendanceFromCheckInOut({
      checkInTime: attForm.checkIn,
      checkOutTime: attForm.checkOut,
      workMode: attForm.workMode,
    });
    const finalStatus = attForm.autoCalculate ? calc.status : attForm.status;
    const teamMeta = getFunctionalTeamMeta(member.department);

    const parsed = attendanceInputSchema.safeParse({
      memberId: member.id,
      memberName: member.name,
      date: attForm.date,
      status: finalStatus,
      checkIn: attForm.checkIn,
      checkOut: attForm.checkOut,
      hoursWorked: calc.hoursWorked,
      businessUnit: teamMeta.businessUnit,
      functionalTeam: teamMeta.id,
      notes: attForm.notes,
    });
    if (!parsed.success) {
      setFormError(parsed.error.issues[0]?.message || 'Check attendance entry.');
      return;
    }
    setSaving(true);
    try {
      await props.onCreateAttendance({
        ...parsed.data,
        memberUserId: member.linkedUserId || '',
        workMode: attForm.workMode,
        calculatedFromShift: attForm.autoCalculate,
      });
      setAttendanceModal(false);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Unable to save attendance.');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveTimesheet = async (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);
    const member = members.find((m) => m.id === tsForm.memberId);
    if (!member) {
      setFormError('Select an employee.');
      return;
    }
    const calc = calculateAttendanceFromCheckInOut({
      checkInTime: tsForm.checkInTime,
      checkOutTime: tsForm.checkOutTime,
      workMode: tsForm.workMode,
    });
    const hours = Number(tsForm.hours) || calc.hoursWorked;
    const teamMeta = getFunctionalTeamMeta(member.department);
    const parsed = timesheetInputSchema.safeParse({
      userId: member.linkedUserId || currentUserUid,
      memberId: member.id,
      memberName: member.name,
      date: tsForm.date,
      source: 'manual',
      workMode: tsForm.workMode,
      checkInTime: tsForm.checkInTime,
      checkOutTime: tsForm.checkOutTime,
      hours,
      businessUnit: teamMeta.businessUnit,
      functionalTeam: teamMeta.id,
      notes: tsForm.notes,
    });
    if (!parsed.success) {
      setFormError(parsed.error.issues[0]?.message || 'Check timesheet details.');
      return;
    }
    setSaving(true);
    try {
      await props.onCreateTimesheet({
        ...parsed.data,
        checkInIso: '',
        checkOutIso: '',
        durationSeconds: Math.round(hours * 3600),
        status: 'submitted',
        linkedLeadId: '',
        linkedActivityId: '',
        activityTitle: 'Manual Timesheet',
      });
      setTsModal(false);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Unable to save timesheet.');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveLeave = async (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);
    const member = members.find((m) => m.id === leaveForm.memberId);
    if (!member) {
      setFormError('Select an employee.');
      return;
    }
    const teamMeta = getFunctionalTeamMeta(member.department);
    const days = calculateLeaveDays(leaveForm.startDate, leaveForm.endDate);
    const parsed = leaveRequestInputSchema.safeParse({
      memberId: member.id,
      memberName: member.name,
      leaveType: leaveForm.leaveType,
      startDate: leaveForm.startDate,
      endDate: leaveForm.endDate,
      days,
      status: 'pending',
      businessUnit: teamMeta.businessUnit,
      functionalTeam: teamMeta.id,
      reason: leaveForm.reason,
    });
    if (!parsed.success) {
      setFormError(parsed.error.issues[0]?.message || 'Check leave details.');
      return;
    }
    setSaving(true);
    try {
      await props.onCreateLeave({
        ...parsed.data,
        memberUserId: member.linkedUserId || '',
      });
      setLeaveModal(false);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Unable to submit leave request.');
    } finally {
      setSaving(false);
    }
  };

  const prefillPayrollForMember = (memberId: string, month: string) => {
    const member = members.find((m) => m.id === memberId);
    if (!member) return;
    const monthAtt = attendance.filter((a) => a.memberId === memberId && a.date.startsWith(month));
    let presentDays = 0;
    let absentDays = 0;
    for (const r of monthAtt) {
      if (r.status === 'present' || r.status === 'remote' || r.status === 'late') presentDays += 1;
      else if (r.status === 'half_day') presentDays += 0.5;
      else if (r.status === 'absent') absentDays += 1;
    }
    const monthLeaves = leaveRequests.filter(
      (lv) => lv.memberId === memberId && lv.status === 'approved' && lv.startDate.startsWith(month)
    );
    const paidLeaveDays = monthLeaves
      .filter((l) => l.leaveType !== 'unpaid')
      .reduce((sum, l) => sum + l.days, 0);
    const unpaidLeaveDays = monthLeaves
      .filter((l) => l.leaveType === 'unpaid')
      .reduce((sum, l) => sum + l.days, 0);

    setPayForm((prev) => ({
      ...prev,
      memberId,
      month,
      baseSalary: String(member.monthlySalary || member.hourlyRate * 160 || 0),
      presentDays: String(presentDays || 22),
      paidLeaveDays: String(paidLeaveDays),
      unpaidLeaveDays: String(unpaidLeaveDays),
      absentDays: String(absentDays),
    }));
  };

  const handleSavePayroll = async (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);
    const member = members.find((m) => m.id === payForm.memberId);
    if (!member) {
      setFormError('Select an employee.');
      return;
    }
    const teamMeta = getFunctionalTeamMeta(member.department);
    const parsed = payrollInputSchema.safeParse({
      memberId: member.id,
      memberName: member.name,
      employeeUid: member.linkedUserId || '',
      month: payForm.month,
      currency: payForm.currency,
      baseSalary: Number(payForm.baseSalary) || 0,
      workingDays: Number(payForm.workingDays) || 22,
      presentDays: Number(payForm.presentDays) || 0,
      paidLeaveDays: Number(payForm.paidLeaveDays) || 0,
      unpaidLeaveDays: Number(payForm.unpaidLeaveDays) || 0,
      absentDays: Number(payForm.absentDays) || 0,
      overtimeHours: Number(payForm.overtimeHours) || 0,
      allowances: Number(payForm.allowances) || 0,
      deductions: Number(payForm.deductions) || 0,
      status: 'draft',
      businessUnit: teamMeta.businessUnit,
      functionalTeam: teamMeta.id,
      notes: payForm.notes,
    });
    if (!parsed.success) {
      setFormError(parsed.error.issues[0]?.message || 'Check payroll fields.');
      return;
    }
    const breakdown = calculatePayrollBreakdown({
      baseSalary: parsed.data.baseSalary,
      workingDays: parsed.data.workingDays,
      unpaidLeaveDays: parsed.data.unpaidLeaveDays,
      absentDays: parsed.data.absentDays,
      overtimeHours: parsed.data.overtimeHours,
      hourlyRate: member.hourlyRate || 0,
      allowances: parsed.data.allowances,
      deductions: parsed.data.deductions,
    });
    setSaving(true);
    try {
      await props.onCreatePayroll({
        ...parsed.data,
        deductions: Math.round((parsed.data.deductions + breakdown.proratedDeduction) * 100) / 100,
        netPay: breakdown.netPay,
      });
      setPayrollModal(false);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Unable to save payroll record.');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveHoliday = async (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);
    const parsed = holidayInputSchema.safeParse({
      ...holidayForm,
      businessUnit: selectedUnit === 'ALL' ? 'ADCA' : selectedUnit,
    });
    if (!parsed.success) {
      setFormError(parsed.error.issues[0]?.message || 'Check holiday details.');
      return;
    }
    setSaving(true);
    try {
      await props.onCreateHoliday(parsed.data);
      setHolidayModal(false);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Unable to save holiday.');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveDoc = async (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);
    const member = members.find((m) => m.id === docForm.memberId);
    if (!member) {
      setFormError('Select an employee.');
      return;
    }
    const parsed = hrDocumentInputSchema.safeParse({
      memberId: member.id,
      memberName: member.name,
      employeeUid: member.linkedUserId || '',
      title: docForm.title,
      docType: docForm.docType,
      fileUrl: docForm.fileUrl,
      issuedDate: docForm.issuedDate,
      notes: docForm.notes,
    });
    if (!parsed.success) {
      setFormError(parsed.error.issues[0]?.message || 'Check document details.');
      return;
    }
    setSaving(true);
    try {
      await props.onCreateDocument(parsed.data);
      setDocModal(false);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Unable to save document.');
    } finally {
      setSaving(false);
    }
  };

  const tabs: { id: HrmsTab; label: string; count?: number }[] = [
    { id: 'overview', label: 'Overview & Shift' },
    { id: 'employees', label: 'Employees', count: scopedMembers.length },
    { id: 'attendance', label: 'Attendance' },
    { id: 'timesheets', label: 'Timesheets', count: filteredTimesheets.length },
    { id: 'screenshots', label: 'Screenshots', count: screenshots.length },
    { id: 'leave', label: 'Leave', count: summary.pendingLeaves },
    { id: 'payroll', label: 'Payroll', count: monthPayroll.length },
    { id: 'holidays', label: 'Holidays & Docs' },
    { id: 'capacity', label: 'Teams & Capacity' },
  ];

  const totalHoursTimesheets = useMemo(
    () =>
      Math.round(filteredTimesheets.reduce((sum, t) => sum + (t.hours || 0), 0) * 100) / 100,
    [filteredTimesheets]
  );

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight text-[#0A0A0A]">
            Workforce &amp; HRMS
          </h1>
          <p className="mt-1 text-sm text-[#687080]">
            Connected user accounts, check-in/out auto-calculated attendance, timesheets, leave, payroll, holidays &amp; all 12 functional teams.
          </p>
        </div>
        <button
          type="button"
          onClick={openNewMember}
          className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-[#0A0A0A] hover:bg-[#222222] rounded-md self-start md:self-auto"
        >
          <Plus className="w-4 h-4" />
          Add employee
        </button>
      </div>

      {/* Tab Strip */}
      <div className="overflow-x-auto pb-1">
        <div className="inline-flex items-center gap-1 p-1 bg-[#F2F2EE] rounded-md min-w-max">
          {tabs.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`px-3 py-1.5 text-xs font-semibold rounded transition-colors whitespace-nowrap tabular-nums ${
                tab === t.id ? 'bg-[#0A0A0A] text-white' : 'text-[#525866] hover:text-[#0A0A0A]'
              }`}
            >
              {t.label}
              {typeof t.count === 'number' && t.count > 0 && (
                <span
                  className={`ml-1.5 font-mono text-[10px] px-1.5 py-0.5 rounded ${
                    tab === t.id ? 'bg-[#FECD04] text-[#0A0A0A]' : 'bg-white text-[#0A0A0A]'
                  }`}
                >
                  {t.count}
                </span>
              )}
            </button>
          ))}
        </div>
      </div>

      {/* 1. OVERVIEW & SHIFT */}
      {tab === 'overview' && (
        <div className="space-y-6">
          {/* Daily Working Hours & Multi Check-In/Out Card */}
          <div className="bg-[#0A0A0A] text-white rounded-xl p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-5">
            <div>
              <p className="text-xs font-mono font-medium uppercase tracking-wider text-[#FECD04]">
                Daily Working Hours ·{' '}
                {openShift ? (
                  <span className="text-[#86EFAC] tabular-nums">
                    Session #{Math.max(1, myTodayShiftCount)} live · {formatDurationSeconds(shiftElapsedSec)}
                  </span>
                ) : (
                  <span className="text-[#C4C4C4]">
                    {myTodayShiftCount > 0
                      ? `${myTodayShiftCount} session${myTodayShiftCount === 1 ? '' : 's'} today`
                      : 'Not checked in'}
                  </span>
                )}
              </p>
              <h2 className="mt-1.5 font-display text-xl font-semibold">
                {formatHoursCompact(
                  Math.round((myHoursLoggedToday + (openShift ? shiftElapsedSec / 3600 : 0)) * 100) / 100
                )}{' '}
                worked today of {formatHoursCompact(myDailyTargetHours)} required
              </h2>
              <p className="mt-1 text-xs text-[#B3B3B3]">
                Weekly target: {formatHoursCompact(myWeeklyTargetHours)}/week ({formatHoursCompact(myDailyTargetHours)}/day across 5 working days). Check in and out multiple times per day or log manually.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2.5">
              {!openShift && (
                <select
                  value={shiftWorkMode}
                  onChange={(e) => setShiftWorkMode(e.target.value as WorkMode)}
                  aria-label="Work mode for check-in"
                  className="px-3 py-2.5 text-xs font-semibold text-white bg-[#1A1A1A] border border-[#333333] rounded-md focus:outline-none focus:border-[#FECD04]"
                >
                  <option value="office">Office</option>
                  <option value="remote">Remote</option>
                  <option value="hybrid">Hybrid</option>
                </select>
              )}
              <button
                type="button"
                disabled={shiftBusy}
                onClick={() => {
                  setShiftBusy(true);
                  void (openShift ? onCheckOut(openShift) : onCheckIn(shiftWorkMode)).finally(() =>
                    setShiftBusy(false)
                  );
                }}
                className={`inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold rounded-md disabled:opacity-60 ${
                  openShift
                    ? 'bg-[#DC2626] text-white hover:bg-[#B91C1C]'
                    : 'bg-[#FECD04] text-[#0A0A0A] hover:bg-[#E5B800]'
                }`}
              >
                {openShift ? <LogOut className="w-4 h-4" /> : <LogIn className="w-4 h-4" />}
                {shiftBusy
                  ? 'Saving...'
                  : openShift
                    ? 'Check Out'
                    : myTodayShiftCount > 0
                      ? 'Check In Again'
                      : 'Check In'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setTab('attendance');
                  setAttForm((f) => ({
                    ...f,
                    memberId: linkedMember?.id || scopedMembers[0]?.id || '',
                    date: todayIso,
                  }));
                  setAttendanceModal(true);
                }}
                className="inline-flex items-center gap-2 px-3.5 py-2.5 text-xs font-medium text-white border border-[#333333] hover:border-[#FECD04] rounded-md"
              >
                <CalendarDays className="w-4 h-4" />
                Log Attendance
              </button>
              <button
                type="button"
                onClick={() => {
                  setTab('timesheets');
                  setTsForm((f) => ({
                    ...f,
                    memberId: linkedMember?.id || scopedMembers[0]?.id || '',
                    date: todayIso,
                  }));
                  setTsModal(true);
                }}
                className="inline-flex items-center gap-2 px-3.5 py-2.5 text-xs font-medium text-white border border-[#333333] hover:border-[#FECD04] rounded-md"
              >
                <Clock className="w-4 h-4" />
                Log Timesheet
              </button>
            </div>
          </div>

          {/* KPI Grid */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white border border-[#E5E5E2] rounded-lg p-4">
              <p className="text-xs text-[#687080]">Active employees</p>
              <p className="mt-1 font-mono text-2xl font-semibold text-[#0A0A0A] tabular-nums">
                {summary.activeMembers}
              </p>
              <p className="text-[11px] text-[#687080] mt-0.5">
                {users.length} connected user account{users.length === 1 ? '' : 's'}
              </p>
            </div>
            <div className="bg-white border border-[#E5E5E2] rounded-lg p-4">
              <p className="text-xs text-[#687080]">Present / Remote today</p>
              <p className="mt-1 font-mono text-2xl font-semibold text-[#15803D] tabular-nums">
                {summary.presentToday + summary.remoteToday}
              </p>
              <p className="text-[11px] text-[#687080] mt-0.5">
                {formatHoursCompact(summary.hoursLoggedToday)} logged today
              </p>
            </div>
            <div className="bg-white border border-[#E5E5E2] rounded-lg p-4">
              <p className="text-xs text-[#687080]">Pending leave requests</p>
              <p className="mt-1 font-mono text-2xl font-semibold text-[#8A6D00] tabular-nums">
                {summary.pendingLeaves}
              </p>
            </div>
            <div className="bg-white border border-[#E5E5E2] rounded-lg p-4">
              <p className="text-xs text-[#687080]">Timesheet hours</p>
              <p className="mt-1 font-mono text-2xl font-semibold text-[#0A0A0A] tabular-nums">
                {formatHoursCompact(totalHoursTimesheets)}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="bg-white border border-[#E5E5E2] rounded-lg p-5">
              <div className="flex items-center justify-between mb-3">
                <h3 className="text-sm font-semibold text-[#0A0A0A]">Upcoming Holidays</h3>
                <button
                  type="button"
                  onClick={() => setTab('holidays')}
                  className="text-xs font-medium text-[#8A6D00] hover:underline"
                >
                  Manage
                </button>
              </div>
              {holidays.length === 0 ? (
                <p className="text-xs text-[#687080]">No holidays added yet.</p>
              ) : (
                <ul className="divide-y divide-[#F0F1F4] text-sm">
                  {[...holidays]
                    .sort((a, b) => a.date.localeCompare(b.date))
                    .slice(0, 5)
                    .map((h) => (
                      <li key={h.id} className="py-2 flex items-center justify-between gap-2">
                        <span className="font-medium text-[#0A0A0A]">{h.name}</span>
                        <span className="font-mono text-xs text-[#687080] tabular-nums">
                          {h.date}
                        </span>
                      </li>
                    ))}
                </ul>
              )}
            </div>

            <div className="bg-white border border-[#E5E5E2] rounded-lg p-5">
              <div className="flex items-center justify-between mb-3">
                <h3 className="text-sm font-semibold text-[#0A0A0A]">Recent Timesheets</h3>
                <button
                  type="button"
                  onClick={() => setTab('timesheets')}
                  className="text-xs font-medium text-[#8A6D00] hover:underline"
                >
                  View all
                </button>
              </div>
              {filteredTimesheets.length === 0 ? (
                <p className="text-xs text-[#687080]">Check in or stop an activity timer to record timesheets.</p>
              ) : (
                <ul className="divide-y divide-[#F0F1F4] text-sm">
                  {filteredTimesheets.slice(0, 5).map((t) => (
                    <li key={t.id} className="py-2 flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <p className="font-medium text-[#0A0A0A] truncate">
                          {t.memberName} ·{' '}
                          {t.source === 'activity_timer' || t.source === 'task_timer'
                            ? t.activityTitle
                            : 'Shift'}
                        </p>
                        <p className="text-[11px] text-[#687080] font-mono tabular-nums">{t.date}</p>
                      </div>
                      <span className="font-mono text-xs font-semibold text-[#0A0A0A] tabular-nums">
                        {formatHoursCompact(t.hours)}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </div>
      )}

      {/* 2. EMPLOYEES & CONNECTED USERS */}
      {tab === 'employees' && (
        <div className="space-y-4">
          <div className="bg-white border border-[#E5E5E2] rounded-lg p-3 flex flex-wrap items-center gap-2.5">
            <div className="relative flex-1 min-w-[200px] max-w-xs">
              <Search className="w-4 h-4 text-[#687080] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search employee, ID, email..."
                className="w-full pl-9 pr-3 py-1.5 text-sm border border-[#D0D5DD] rounded-md"
              />
            </div>
            <select
              value={teamFilter}
              onChange={(e) => setTeamFilter(e.target.value as 'all' | FunctionalTeam)}
              className="px-3 py-1.5 text-sm bg-white border border-[#D0D5DD] rounded-md"
            >
              <option value="all">All 12 functional teams</option>
              {FUNCTIONAL_TEAMS.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.label}
                </option>
              ))}
            </select>
            {isPrimaryAdmin && props.onSyncAllLinks && (
              <button
                type="button"
                disabled={syncingLinks}
                onClick={async () => {
                  setSyncingLinks(true);
                  try {
                    await props.onSyncAllLinks?.();
                  } finally {
                    setSyncingLinks(false);
                  }
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-[#0A0A0A] text-[#FECD04] rounded-md hover:bg-[#222222] disabled:opacity-60 ml-auto"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${syncingLinks ? 'animate-spin' : ''}`} />
                {syncingLinks ? 'Syncing links...' : 'Sync user links'}
              </button>
            )}
          </div>

          {hasUnsyncedSelfAdmin && (
            <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 bg-[#FFF8D6] border border-[#FECD04] rounded-lg text-xs text-[#0A0A0A]">
              <p>
                Your <strong>CRM Admin</strong> employee profile isn&apos;t synced to your user
                account link yet (often caused by duplicate profiles). Until synced, editing other
                employees is locked to prevent permission errors.
              </p>
              {props.linkedMember?.linkedUserId === currentUserUid &&
              props.linkedMember?.active &&
              props.onSyncMyLink ? (
                <button
                  type="button"
                  disabled={syncingLinks}
                  onClick={async () => {
                    setSyncingLinks(true);
                    try {
                      await props.onSyncMyLink?.();
                    } finally {
                      setSyncingLinks(false);
                    }
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-[#0A0A0A] text-[#FECD04] rounded-md hover:bg-[#222222] disabled:opacity-60"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${syncingLinks ? 'animate-spin' : ''}`} />
                  {syncingLinks ? 'Syncing...' : 'Sync my admin link'}
                </button>
              ) : (
                <span className="font-medium text-[#8A6D00]">
                  Ask the primary admin to click Sync user links.
                </span>
              )}
            </div>
          )}

          <div className="bg-white border border-[#E5E5E2] rounded-lg overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[1000px]">
              <thead>
                <tr className="border-b border-[#E5E5E2] text-xs font-medium text-[#687080]">
                  <th className="py-3 px-4">Employee</th>
                  <th className="py-3 px-4">Account Link</th>
                  <th className="py-3 px-4">Team &amp; Role</th>
                  <th className="py-3 px-4">Work Mode</th>
                  <th className="py-3 px-4">CRM Load</th>
                  <th className="py-3 px-4 text-right">Monthly Salary</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5E5E2] text-sm">
                {filteredMembers.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-12 text-center text-[#687080]">
                      No employees match your filters.
                    </td>
                  </tr>
                ) : (
                  filteredMembers.map((m) => {
                    const meta = getFunctionalTeamMeta(m.department);
                    const load = crmWorkload[m.id] ?? {
                      leadsCount: 0,
                      opportunitiesCount: 0,
                      openPipelineValue: 0,
                      pendingActivities: 0,
                    };
                    const actSec = m.linkedUserId ? activityHoursByUid.get(m.linkedUserId) ?? 0 : 0;
                    const mEmailLower = m.email.trim().toLowerCase();
                    const matchedUser =
                      (m.linkedUserId ? users.find((u) => u.uid === m.linkedUserId) : undefined) ||
                      (mEmailLower
                        ? users.find((u) => (u.email || '').trim().toLowerCase() === mEmailLower)
                        : undefined);
                    const isLinked = Boolean(m.linkedUserId);
                    const userDocSynced = Boolean(
                      matchedUser && m.linkedUserId === matchedUser.uid && matchedUser.memberId === m.id
                    );
                    const hasPersistedCrmAdmin = Boolean(m.active && m.permissions?.crm === 'admin');
                    const isCrmAdminSynced = hasPersistedCrmAdmin && userDocSynced;
                    const isOwner = m.ownerId === currentUserUid;
                    const emailMatch =
                      Boolean(currentUserEmail) &&
                      mEmailLower === currentUserEmail.trim().toLowerCase();
                    const canEdit =
                      isPrimaryAdmin ||
                      isCrmAdmin ||
                      isOwner ||
                      m.linkedUserId === currentUserUid ||
                      (!m.linkedUserId && emailMatch);
                    const canDelete = isOwner || isPrimaryAdmin;
                    const mailto = m.email
                      ? buildSafeMailtoUrl({
                          to: m.email,
                          subject: `Message from Akshar Digital HRMS`,
                          body: `Hi ${m.name},\n`,
                        })
                      : null;

                    return (
                      <tr key={m.id} className="hover:bg-[#F7F7F5]">
                        <td className="py-3 px-4">
                          <p className="font-semibold text-[#0A0A0A]">
                            {m.name}
                            {m.linkedUserId === currentUserUid && (
                              <span className="ml-1.5 text-[10px] font-semibold px-1.5 py-0.5 rounded bg-[#FECD04] text-[#0A0A0A]">
                                You
                              </span>
                            )}
                          </p>
                          <p className="text-[11px] text-[#687080] font-mono">
                            {m.employeeCode || '—'} {m.email ? `· ${m.email}` : ''}
                          </p>
                        </td>
                        <td className="py-3 px-4 space-y-1">
                          <span
                            className={`inline-flex items-center gap-1 px-2 py-0.5 text-[10px] font-semibold rounded ${
                              userDocSynced
                                ? 'bg-[#DCFCE7] text-[#15803D]'
                                : isLinked || matchedUser
                                  ? 'bg-[#FFF8D6] text-[#8A6D00]'
                                  : 'bg-[#F2F2EE] text-[#525866]'
                            }`}
                          >
                            <UserCheck className="w-3 h-3" />
                            {userDocSynced
                              ? 'Connected & Synced'
                              : isLinked
                                ? 'Linked · Needs Sync'
                                : matchedUser
                                  ? 'Email Match · Unlinked'
                                  : 'Profile Only'}
                          </span>
                          {hasPersistedCrmAdmin && (
                            <span
                              className={`block w-fit text-[10px] font-semibold px-1.5 py-0.5 rounded ${
                                isCrmAdminSynced
                                  ? 'bg-[#0A0A0A] text-[#FECD04]'
                                  : 'bg-[#FEE2E2] text-[#B91C1C]'
                              }`}
                            >
                              {isCrmAdminSynced ? 'CRM Admin · Synced' : 'CRM Admin · Needs Link'}
                            </span>
                          )}
                        </td>
                        <td className="py-3 px-4">
                          <p className="text-[#0A0A0A] font-medium">{meta.label}</p>
                          <p className="text-[11px] text-[#687080]">
                            {m.role} · {meta.businessUnit}
                          </p>
                          {(() => {
                            const extraTeams = getMemberTeams(m).filter(
                              (tid) => tid !== normalizeFunctionalTeam(m.department)
                            );
                            if (extraTeams.length === 0) return null;
                            return (
                              <div className="mt-1 flex flex-wrap gap-1">
                                {extraTeams.map((tid) => (
                                  <span
                                    key={tid}
                                    className="inline-flex items-center px-1.5 py-0.5 text-[10px] font-medium rounded bg-[#F7F7F5] border border-[#E5E5E2] text-[#525866]"
                                  >
                                    +{getFunctionalTeamMeta(tid).label}
                                  </span>
                                ))}
                              </div>
                            );
                          })()}
                        </td>
                        <td className="py-3 px-4 text-xs capitalize text-[#525866]">
                          <p>
                            {m.workMode || 'office'} ·{' '}
                            {formatHoursCompact(getDailyTargetHours(m.weeklyCapacityHours))}/day (
                            {m.weeklyCapacityHours}h/wk)
                          </p>
                          {(() => {
                            const hasSavedPerms = Boolean(m.permissions?.crm);
                            if (!hasSavedPerms) {
                              return (
                                <span className="inline-block mt-1 font-mono text-[10px] font-semibold px-1.5 py-0.5 rounded normal-case bg-[#FFF8D6] text-[#8A6D00]">
                                  CRM access not saved yet
                                </span>
                              );
                            }
                            const resolved = resolveUserPermissions(m);
                            const count = countAccessibleModules(resolved);
                            const total = ERP_PERMISSION_MODULES.length;
                            return (
                              <span
                                className={`inline-block mt-1 font-mono text-[10px] font-semibold px-1.5 py-0.5 rounded normal-case ${
                                  count < total
                                    ? 'bg-[#FFF8D6] text-[#8A6D00]'
                                    : 'bg-[#F2F2EE] text-[#525866]'
                                }`}
                              >
                                CRM: {resolved.crm} · {count}/{total} modules
                              </span>
                            );
                          })()}
                        </td>
                        <td className="py-3 px-4 font-mono text-xs text-[#525866] tabular-nums">
                          {load.leadsCount}L / {load.opportunitiesCount}O
                          {actSec > 0 && (
                            <span className="block text-[10px] text-[#8A6D00]">
                              {formatDurationSeconds(actSec)} logged
                            </span>
                          )}
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums text-[#0A0A0A]">
                          {m.monthlySalary ? formatCurrency(m.monthlySalary, 'INR') : '—'}
                        </td>
                        <td className="py-3 px-4 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1">
                            {isPrimaryAdmin && props.onGrantCrmAdmin && !isCrmAdminSynced && (
                              <button
                                type="button"
                                onClick={() => void props.onGrantCrmAdmin?.(m, matchedUser?.uid)}
                                className="inline-flex items-center gap-1 px-2 py-1 text-[10px] font-semibold bg-[#FECD04] text-[#0A0A0A] hover:bg-[#E5B800] rounded"
                                title="Sync account link and save CRM = Admin in Firestore"
                              >
                                <ShieldCheck className="w-3 h-3" />
                                {hasPersistedCrmAdmin ? 'Sync Admin' : 'Make CRM Admin'}
                              </button>
                            )}
                            {mailto && (
                              <a
                                href={mailto}
                                className="p-1.5 text-[#687080] hover:text-[#0A0A0A] rounded"
                                title={`Email ${m.name}`}
                              >
                                <Mail className="w-4 h-4" />
                              </a>
                            )}
                            {canEdit ? (
                              <>
                                <button
                                  type="button"
                                  onClick={() => openEditMember(m)}
                                  className="p-1.5 text-[#687080] hover:text-[#0A0A0A] rounded"
                                  aria-label={`Edit ${m.name}`}
                                >
                                  <Pencil className="w-4 h-4" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => void props.onToggleMemberActive(m)}
                                  className={`px-2 py-1 text-[10px] font-semibold rounded ${
                                    m.active
                                      ? 'bg-[#DCFCE7] text-[#15803D]'
                                      : 'bg-[#FEE2E2] text-[#DC2626]'
                                  }`}
                                >
                                  {m.active ? 'Active' : 'Inactive'}
                                </button>
                              </>
                            ) : (
                              <span
                                className={`px-2 py-1 text-[10px] font-semibold rounded ${
                                  m.active
                                    ? 'bg-[#F2F2EE] text-[#525866]'
                                    : 'bg-[#FEE2E2] text-[#DC2626]'
                                }`}
                                title="Managed by profile owner or primary admin"
                              >
                                {m.active ? 'View only' : 'Inactive'}
                              </span>
                            )}
                            {canDelete && (
                              <button
                                type="button"
                                onClick={() => props.onDeleteMember(m)}
                                className="p-1.5 text-[#687080] hover:text-[#DC2626] rounded"
                                aria-label={`Delete ${m.name}`}
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* 3. ATTENDANCE (AUTO-CALCULATED) */}
      {tab === 'attendance' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 bg-white border border-[#E5E5E2] rounded-lg p-3">
            <div className="flex items-center gap-2.5">
              <label htmlFor="att-date" className="text-xs font-medium text-[#525866]">
                Date
              </label>
              <input
                id="att-date"
                type="date"
                value={attendanceDate}
                onChange={(e) => setAttendanceDate(e.target.value)}
                className="px-3 py-1.5 text-sm border border-[#D0D5DD] rounded-md"
              />
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={attendance.length === 0}
                onClick={() =>
                  downloadCsv(`akshar-attendance-${todayIso}.csv`, buildAttendanceCsv(attendance))
                }
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border border-[#D0D5DD] rounded-md hover:bg-[#F7F7F5] disabled:opacity-50"
              >
                <Download className="w-3.5 h-3.5" />
                Export CSV
              </button>
              <button
                type="button"
                onClick={() => {
                  setFormError(null);
                  setAttForm({
                    memberId: linkedMember?.id || members[0]?.id || '',
                    date: attendanceDate,
                    workMode: 'office',
                    checkIn: '09:30',
                    checkOut: '18:00',
                    status: 'present',
                    autoCalculate: true,
                    notes: '',
                  });
                  setAttendanceModal(true);
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#0A0A0A] bg-[#FECD04] hover:bg-[#E5B800] rounded-md"
              >
                <Plus className="w-3.5 h-3.5" />
                Log / calculate
              </button>
            </div>
          </div>

          {isCrmAdmin && (
            <div className="space-y-3">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 sm:gap-3">
                <div className="bg-white border border-[#E5E5E2] rounded-lg p-3.5">
                  <p className="text-[11px] font-medium text-[#687080]">Checked In Now</p>
                  <p className="mt-1 font-mono text-xl font-semibold text-[#15803D] tabular-nums">
                    {rosterSummary.checkedIn}
                  </p>
                </div>
                <div className="bg-white border border-[#E5E5E2] rounded-lg p-3.5">
                  <p className="text-[11px] font-medium text-[#687080]">Completed / Present</p>
                  <p className="mt-1 font-mono text-xl font-semibold text-[#0A0A0A] tabular-nums">
                    {rosterSummary.presentOrRemote}
                  </p>
                </div>
                <div className="bg-white border border-[#E5E5E2] rounded-lg p-3.5">
                  <p className="text-[11px] font-medium text-[#687080]">On Approved Leave</p>
                  <p className="mt-1 font-mono text-xl font-semibold text-[#1D4ED8] tabular-nums">
                    {rosterSummary.onLeave}
                  </p>
                </div>
                <div className="bg-white border border-[#E5E5E2] rounded-lg p-3.5">
                  <p className="text-[11px] font-medium text-[#687080]">Not Checked In</p>
                  <p
                    className={`mt-1 font-mono text-xl font-semibold tabular-nums ${
                      rosterSummary.missing > 0 ? 'text-[#DC2626]' : 'text-[#0A0A0A]'
                    }`}
                  >
                    {rosterSummary.missing}
                  </p>
                </div>
              </div>

              <div className="bg-white border border-[#E5E5E2] rounded-lg overflow-hidden">
                <div className="px-4 py-3 border-b border-[#E5E5E2] bg-[#FAF9F6] flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-semibold text-[#0A0A0A]">
                      All Employees Attendance ({attendanceDate})
                    </h3>
                    <p className="text-xs text-[#687080]">
                      Live admin roster combining check-in/out shifts, manual logs, and approved leave for all {rosterSummary.total} active employees.
                    </p>
                  </div>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse min-w-[760px]">
                    <thead>
                      <tr className="border-b border-[#E5E5E2] text-xs font-medium text-[#687080]">
                        <th className="py-2.5 px-4">Employee</th>
                        <th className="py-2.5 px-4">Teams</th>
                        <th className="py-2.5 px-4">Check In / Out</th>
                        <th className="py-2.5 px-4">Sessions</th>
                        <th className="py-2.5 px-4">Hours vs Target</th>
                        <th className="py-2.5 px-4">Status</th>
                        <th className="py-2.5 px-4 text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E5E5E2] text-sm">
                      {dailyRoster.length === 0 ? (
                        <tr>
                          <td colSpan={7} className="py-10 text-center text-[#687080] text-xs">
                            No active employees match this business unit filter.
                          </td>
                        </tr>
                      ) : (
                        dailyRoster.map((row) => {
                          const badgeMap: Record<DailyRosterStatus, { label: string; cls: string }> = {
                            checked_in: { label: 'Checked In', cls: 'bg-[#DCFCE7] text-[#15803D]' },
                            present: { label: 'Present', cls: 'bg-[#F0FDF4] text-[#166534]' },
                            remote: { label: 'Remote', cls: 'bg-[#EFF6FF] text-[#1D4ED8]' },
                            half_day: { label: 'Half Day', cls: 'bg-[#FFF8D6] text-[#8A6D00]' },
                            late: { label: 'Late', cls: 'bg-[#FEF3C7] text-[#92400E]' },
                            on_leave: { label: 'On Leave', cls: 'bg-[#E0E7FF] text-[#3730A3]' },
                            absent: { label: 'Absent', cls: 'bg-[#FEE2E2] text-[#B91C1C]' },
                            not_checked_in: { label: 'Not Checked In', cls: 'bg-[#FEF2F2] text-[#DC2626]' },
                          };
                          const badge = badgeMap[row.status];
                          const pct =
                            row.dailyTargetHours > 0
                              ? Math.min(100, Math.round((row.hoursWorked / row.dailyTargetHours) * 100))
                              : 0;
                          const teamsLabel = getMemberTeams(row.member)
                            .map((t) => getFunctionalTeamMeta(t).shortLabel)
                            .join(', ');
                          return (
                            <tr key={row.member.id} className="hover:bg-[#F7F7F5]">
                              <td className="py-2.5 px-4">
                                <p className="font-medium text-[#0A0A0A]">{row.member.name}</p>
                                <p className="text-[11px] text-[#687080] truncate">{row.member.role}</p>
                              </td>
                              <td className="py-2.5 px-4 text-xs text-[#525866] max-w-[160px] truncate" title={teamsLabel}>
                                {teamsLabel}
                              </td>
                              <td className="py-2.5 px-4 font-mono text-xs tabular-nums text-[#0A0A0A]">
                                {row.checkIn
                                  ? `${row.checkIn} → ${row.isOpenShift ? 'Active' : row.checkOut || '—'}`
                                  : '—'}
                              </td>
                              <td className="py-2.5 px-4 font-mono text-xs tabular-nums text-[#525866]">
                                {row.sessionCount}
                              </td>
                              <td className="py-2.5 px-4">
                                <div className="flex items-center gap-2">
                                  <span className="font-mono text-xs tabular-nums text-[#0A0A0A] whitespace-nowrap">
                                    {formatHoursCompact(row.hoursWorked)} / {formatHoursCompact(row.dailyTargetHours)}
                                  </span>
                                  <div className="w-16 h-1.5 bg-[#E5E5E2] rounded-full overflow-hidden shrink-0">
                                    <div
                                      className={`h-full rounded-full ${
                                        pct >= 100 ? 'bg-[#15803D]' : 'bg-[#FECD04]'
                                      }`}
                                      style={{ width: `${pct}%` }}
                                    />
                                  </div>
                                </div>
                              </td>
                              <td className="py-2.5 px-4">
                                <span className={`px-2 py-0.5 text-[11px] font-semibold rounded whitespace-nowrap ${badge.cls}`}>
                                  {badge.label}
                                </span>
                              </td>
                              <td className="py-2.5 px-4 text-right">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setFormError(null);
                                    setAttForm({
                                      memberId: row.member.id,
                                      date: attendanceDate,
                                      workMode: row.member.workMode || 'office',
                                      checkIn: row.checkIn || '09:30',
                                      checkOut: row.checkOut || '18:00',
                                      status:
                                        row.attendanceRecord?.status ||
                                        (row.member.workMode === 'remote' ? 'remote' : 'present'),
                                      autoCalculate: true,
                                      notes: '',
                                    });
                                    setAttendanceModal(true);
                                  }}
                                  className="px-2.5 py-1 text-xs font-semibold text-[#0A0A0A] bg-white border border-[#D0D5DD] hover:bg-[#FFF8D6] rounded-md"
                                >
                                  {row.attendanceRecord ? 'Adjust' : 'Log'}
                                </button>
                              </td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          <div className="bg-white border border-[#E5E5E2] rounded-lg overflow-x-auto">
            <div className="px-4 py-2.5 border-b border-[#E5E5E2] bg-[#FAF9F6]">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-[#687080]">
                Attendance Log Entries ({dateAttendance.length})
              </h3>
            </div>
            <table className="w-full text-left border-collapse min-w-[780px]">
              <thead>
                <tr className="border-b border-[#E5E5E2] text-xs font-medium text-[#687080]">
                  <th className="py-3 px-4">Employee</th>
                  <th className="py-3 px-4">Team</th>
                  <th className="py-3 px-4">Check In / Out</th>
                  <th className="py-3 px-4">Hours</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4">Source</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5E5E2] text-sm">
                {dateAttendance.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-10 text-center text-[#687080]">
                      No attendance logged for {attendanceDate}. Use Check-In/Out or click &quot;Log / calculate&quot;.
                    </td>
                  </tr>
                ) : (
                  dateAttendance.map((r) => {
                    const st =
                      ATTENDANCE_STATUSES.find((s) => s.id === r.status) ?? ATTENDANCE_STATUSES[0];
                    return (
                      <tr key={r.id} className="hover:bg-[#F7F7F5]">
                        <td className="py-3 px-4 font-medium text-[#0A0A0A]">{r.memberName}</td>
                        <td className="py-3 px-4 text-xs text-[#525866]">
                          {getFunctionalTeamMeta(r.functionalTeam).shortLabel}
                        </td>
                        <td className="py-3 px-4 font-mono text-xs tabular-nums text-[#0A0A0A]">
                          {r.checkIn || '—'} → {r.checkOut || 'Active'}
                        </td>
                        <td className="py-3 px-4 font-mono text-xs tabular-nums text-[#0A0A0A]">
                          {formatHoursCompact(r.hoursWorked)}
                        </td>
                        <td className="py-3 px-4">
                          <span
                            className={`px-2 py-0.5 text-[11px] font-semibold rounded ${st.bgClass} ${st.textClass}`}
                          >
                            {st.label}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-xs text-[#687080]">
                          {r.calculatedFromShift ? 'Auto (Check-In/Out)' : 'Manual'}
                        </td>
                        <td className="py-3 px-4 text-right">
                          {(r.ownerId === currentUserUid || isCrmAdmin) && (
                            <button
                              type="button"
                              onClick={() => props.onDeleteAttendance(r)}
                              aria-label={`Delete attendance for ${r.memberName}`}
                              className="p-1.5 text-[#687080] hover:text-[#DC2626] rounded"
                            >
                              <Trash2 className="w-4 h-4" />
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
        </div>
      )}

      {/* 4. TIMESHEETS */}
      {tab === 'timesheets' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 bg-white border border-[#E5E5E2] rounded-lg p-3">
            <div className="inline-flex items-center p-1 bg-[#F2F2EE] rounded-md">
              {(
                [
                  ['all', 'All'],
                  ['shift', 'Check-In Shifts'],
                  ['task_timer', 'Task Check-Ins'],
                  ['activity_timer', 'Activity Timers'],
                  ['manual', 'Manual'],
                ] as const
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setTimesheetFilter(id)}
                  className={`px-2.5 py-1 text-xs font-semibold rounded ${
                    timesheetFilter === id ? 'bg-[#0A0A0A] text-white' : 'text-[#525866]'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
            <div className="flex items-center gap-2">
              <span className="font-mono text-xs font-semibold text-[#0A0A0A] tabular-nums">
                Total: {formatHoursCompact(totalHoursTimesheets)}
              </span>
              <button
                type="button"
                disabled={filteredTimesheets.length === 0}
                onClick={() =>
                  downloadCsv(
                    `akshar-timesheets-${todayIso}.csv`,
                    buildTimesheetsCsv(filteredTimesheets)
                  )
                }
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border border-[#D0D5DD] rounded-md disabled:opacity-50"
              >
                <Download className="w-3.5 h-3.5" />
                Export CSV
              </button>
              <button
                type="button"
                onClick={() => {
                  setFormError(null);
                  setTsForm({
                    memberId: linkedMember?.id || members[0]?.id || '',
                    date: todayIso,
                    workMode: 'office',
                    checkInTime: '09:30',
                    checkOutTime: '17:30',
                    hours: '8',
                    notes: '',
                  });
                  setTsModal(true);
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#0A0A0A] bg-[#FECD04] rounded-md"
              >
                <Plus className="w-3.5 h-3.5" />
                Add entry
              </button>
            </div>
          </div>

          <div className="bg-white border border-[#E5E5E2] rounded-lg overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[900px]">
              <thead>
                <tr className="border-b border-[#E5E5E2] text-xs font-medium text-[#687080]">
                  <th className="py-3 px-4">Date</th>
                  <th className="py-3 px-4">Employee</th>
                  <th className="py-3 px-4">Source / Activity</th>
                  <th className="py-3 px-4">Window</th>
                  <th className="py-3 px-4 text-right">Hours</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5E5E2] text-sm">
                {filteredTimesheets.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-12 text-center text-[#687080]">
                      No timesheets yet. Check in above or stop a Lead Activity timer to log automatically.
                    </td>
                  </tr>
                ) : (
                  filteredTimesheets.map((t) => (
                    <tr key={t.id} className="hover:bg-[#F7F7F5]">
                      <td className="py-3 px-4 font-mono text-xs tabular-nums">{t.date}</td>
                      <td className="py-3 px-4 font-medium text-[#0A0A0A]">{t.memberName}</td>
                      <td className="py-3 px-4">
                        <span className="text-xs font-medium text-[#0A0A0A]">
                          {t.activityTitle || (t.source === 'shift' ? 'Daily Shift' : 'Manual Log')}
                        </span>
                        <span className="block text-[10px] text-[#687080] uppercase">
                          {t.source.replace('_', ' ')} · {t.workMode}
                        </span>
                      </td>
                      <td className="py-3 px-4 font-mono text-xs tabular-nums text-[#525866]">
                        {t.checkInTime || '—'} → {t.checkOutTime || (t.status === 'open' ? 'Open' : '—')}
                      </td>
                      <td className="py-3 px-4 text-right font-mono text-xs font-semibold tabular-nums">
                        {formatHoursCompact(t.hours)}
                      </td>
                      <td className="py-3 px-4">
                        <span
                          className={`px-2 py-0.5 text-[10px] font-semibold uppercase rounded ${
                            t.status === 'approved'
                              ? 'bg-[#DCFCE7] text-[#15803D]'
                              : t.status === 'rejected'
                              ? 'bg-[#FEE2E2] text-[#DC2626]'
                              : t.status === 'open'
                              ? 'bg-[#FFF8D6] text-[#8A6D00]'
                              : 'bg-[#F2F2EE] text-[#525866]'
                          }`}
                        >
                          {t.status}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          {t.status === 'submitted' && (
                            <>
                              <button
                                type="button"
                                onClick={() => void props.onUpdateTimesheetStatus(t, 'approved')}
                                className="p-1 text-[#15803D] hover:bg-[#DCFCE7] rounded"
                                title="Approve"
                              >
                                <Check className="w-4 h-4" />
                              </button>
                              <button
                                type="button"
                                onClick={() => void props.onUpdateTimesheetStatus(t, 'rejected')}
                                className="p-1 text-[#DC2626] hover:bg-[#FEE2E2] rounded"
                                title="Reject"
                              >
                                <X className="w-4 h-4" />
                              </button>
                            </>
                          )}
                          {t.ownerId === currentUserUid && (
                            <button
                              type="button"
                              onClick={() => props.onDeleteTimesheet(t)}
                              className="p-1.5 text-[#687080] hover:text-[#DC2626] rounded"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* 5. LEAVE MANAGEMENT */}
      {tab === 'leave' && (
        <div className="space-y-4">
          {/* Leave Balances Strip */}
          {scopedMembers.length > 0 && activeBalances && (
            <div className="bg-white border border-[#E5E5E2] rounded-lg p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-[#525866]">
                  Leave Balances
                </h3>
                <select
                  value={activeBalanceMemberId}
                  onChange={(e) => setBalanceMemberId(e.target.value)}
                  className="px-2.5 py-1 text-xs bg-[#F7F7F5] border border-[#E5E5E2] rounded"
                >
                  {scopedMembers.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {(
                  [
                    ['annual', 'Annual Leave'],
                    ['sick', 'Sick Leave'],
                    ['casual', 'Casual Leave'],
                    ['wfh', 'Work From Home'],
                  ] as const
                ).map(([k, lbl]) => (
                  <div key={k} className="bg-[#FAF9F7] border border-[#E5E5E2] rounded-md p-3">
                    <p className="text-[11px] text-[#687080]">{lbl}</p>
                    <p className="mt-0.5 font-mono text-lg font-semibold text-[#0A0A0A] tabular-nums">
                      {activeBalances[k].remaining}{' '}
                      <span className="text-xs font-normal text-[#687080]">
                        / {activeBalances[k].allowance} left
                      </span>
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="inline-flex p-1 bg-[#F2F2EE] rounded-md">
              {(['all', 'pending', 'approved', 'rejected'] as const).map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => setLeaveFilter(s)}
                  className={`px-3 py-1 text-xs font-semibold capitalize rounded ${
                    leaveFilter === s ? 'bg-[#0A0A0A] text-white' : 'text-[#525866]'
                  }`}
                >
                  {s}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => {
                setFormError(null);
                setLeaveForm({
                  memberId: linkedMember?.id || members[0]?.id || '',
                  leaveType: 'casual',
                  startDate: todayIso,
                  endDate: todayIso,
                  reason: '',
                });
                setLeaveModal(true);
              }}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-[#0A0A0A] bg-[#FECD04] rounded-md"
            >
              <Plus className="w-3.5 h-3.5" />
              New leave request
            </button>
          </div>

          <div className="bg-white border border-[#E5E5E2] rounded-lg overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[780px]">
              <thead>
                <tr className="border-b border-[#E5E5E2] text-xs font-medium text-[#687080]">
                  <th className="py-3 px-4">Employee</th>
                  <th className="py-3 px-4">Type</th>
                  <th className="py-3 px-4">Dates</th>
                  <th className="py-3 px-4">Days</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5E5E2] text-sm">
                {filteredLeaves.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-12 text-center text-[#687080]">
                      No leave requests found.
                    </td>
                  </tr>
                ) : (
                  filteredLeaves.map((lv) => {
                    const st = LEAVE_STATUSES.find((s) => s.id === lv.status) ?? LEAVE_STATUSES[0];
                    return (
                      <tr key={lv.id} className="hover:bg-[#F7F7F5]">
                        <td className="py-3 px-4">
                          <p className="font-medium text-[#0A0A0A]">{lv.memberName}</p>
                          <p className="text-[11px] text-[#687080]">{lv.reason || '—'}</p>
                        </td>
                        <td className="py-3 px-4 text-xs text-[#525866]">
                          {LEAVE_TYPES.find((t) => t.id === lv.leaveType)?.label}
                        </td>
                        <td className="py-3 px-4 font-mono text-xs tabular-nums">
                          {lv.startDate} → {lv.endDate}
                        </td>
                        <td className="py-3 px-4 font-mono text-xs tabular-nums">{lv.days}d</td>
                        <td className="py-3 px-4">
                          <span className={`px-2 py-0.5 text-[11px] font-semibold rounded ${st.bgClass} ${st.textClass}`}>
                            {st.label}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1">
                            {lv.status === 'pending' && (
                              <>
                                <button
                                  type="button"
                                  onClick={() => void props.onUpdateLeaveStatus(lv, 'approved')}
                                  className="px-2 py-1 text-[11px] font-semibold bg-[#DCFCE7] text-[#15803D] rounded"
                                >
                                  Approve
                                </button>
                                <button
                                  type="button"
                                  onClick={() => void props.onUpdateLeaveStatus(lv, 'rejected')}
                                  className="px-2 py-1 text-[11px] font-semibold bg-[#FEE2E2] text-[#DC2626] rounded"
                                >
                                  Reject
                                </button>
                              </>
                            )}
                            {lv.ownerId === currentUserUid && (
                              <button
                                type="button"
                                onClick={() => props.onDeleteLeave(lv)}
                                className="p-1.5 text-[#687080] hover:text-[#DC2626] rounded"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* 6. PAYROLL & PAYSLIPS */}
      {tab === 'payroll' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 bg-white border border-[#E5E5E2] rounded-lg p-3">
            <div className="flex items-center gap-2.5">
              <Wallet className="w-4 h-4 text-[#0A0A0A]" />
              <input
                type="month"
                value={payrollMonth}
                onChange={(e) => setPayrollMonth(e.target.value)}
                className="px-3 py-1.5 text-sm border border-[#D0D5DD] rounded-md"
              />
            </div>
            <button
              type="button"
              onClick={() => {
                setFormError(null);
                const firstId = linkedMember?.id || members[0]?.id || '';
                if (firstId) prefillPayrollForMember(firstId, payrollMonth);
                setPayrollModal(true);
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#0A0A0A] bg-[#FECD04] rounded-md"
            >
              <Plus className="w-3.5 h-3.5" />
              Generate payslip
            </button>
          </div>

          <div className="bg-white border border-[#E5E5E2] rounded-lg overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[820px]">
              <thead>
                <tr className="border-b border-[#E5E5E2] text-xs font-medium text-[#687080]">
                  <th className="py-3 px-4">Employee</th>
                  <th className="py-3 px-4">Attendance</th>
                  <th className="py-3 px-4 text-right">Base</th>
                  <th className="py-3 px-4 text-right">Allowances / Ded.</th>
                  <th className="py-3 px-4 text-right">Net Pay</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5E5E2] text-sm">
                {monthPayroll.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-12 text-center text-[#687080]">
                      No payroll records generated for {payrollMonth}.
                    </td>
                  </tr>
                ) : (
                  monthPayroll.map((p) => (
                    <tr key={p.id} className="hover:bg-[#F7F7F5]">
                      <td className="py-3 px-4">
                        <p className="font-medium text-[#0A0A0A]">{p.memberName}</p>
                        <p className="text-[11px] text-[#687080]">
                          {getFunctionalTeamMeta(p.functionalTeam).shortLabel}
                        </p>
                      </td>
                      <td className="py-3 px-4 font-mono text-xs tabular-nums text-[#525866]">
                        {p.presentDays}P / {p.paidLeaveDays}PL / {p.unpaidLeaveDays + p.absentDays}U
                      </td>
                      <td className="py-3 px-4 text-right font-mono text-xs tabular-nums">
                        {formatCurrency(p.baseSalary, p.currency)}
                      </td>
                      <td className="py-3 px-4 text-right font-mono text-xs tabular-nums text-[#525866]">
                        +{formatCurrency(p.allowances, p.currency)} / -{formatCurrency(p.deductions, p.currency)}
                      </td>
                      <td className="py-3 px-4 text-right font-mono font-semibold text-[#0A0A0A] tabular-nums">
                        {formatCurrency(p.netPay, p.currency)}
                      </td>
                      <td className="py-3 px-4">
                        <select
                          aria-label={`Payroll status for ${p.memberName}`}
                          value={p.status}
                          onChange={(e) =>
                            void props.onUpdatePayrollStatus(p, e.target.value as PayrollStatus)
                          }
                          className="text-xs font-semibold bg-white border border-[#D0D5DD] rounded px-2 py-1"
                        >
                          <option value="draft">Draft</option>
                          <option value="processed">Processed</option>
                          <option value="paid">Paid</option>
                        </select>
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() =>
                            downloadText(
                              `payslip-${p.memberName.toLowerCase().replace(/\s+/g, '-')}-${p.month}.txt`,
                              buildPayslipText(p)
                            )
                          }
                          className="inline-flex items-center gap-1 px-2 py-1 text-xs font-medium border border-[#D0D5DD] rounded mr-1 hover:bg-[#F7F7F5]"
                        >
                          <Download className="w-3 h-3" />
                          Payslip
                        </button>
                        {p.ownerId === currentUserUid && (
                          <button
                            type="button"
                            onClick={() => props.onDeletePayroll(p)}
                            className="p-1.5 text-[#687080] hover:text-[#DC2626] rounded"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* 7. HOLIDAYS & DOCUMENTS */}
      {tab === 'holidays' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="bg-white border border-[#E5E5E2] rounded-lg p-5 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <CalendarDays className="w-4 h-4 text-[#0A0A0A]" />
                <h2 className="text-sm font-semibold text-[#0A0A0A]">Agency Holiday Calendar</h2>
              </div>
              <button
                type="button"
                onClick={() => {
                  setFormError(null);
                  setHolidayForm({ name: '', date: todayIso, type: 'public', notes: '' });
                  setHolidayModal(true);
                }}
                className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-[#0A0A0A] bg-[#FECD04] rounded"
              >
                <Plus className="w-3.5 h-3.5" />
                Add holiday
              </button>
            </div>
            {holidays.length === 0 ? (
              <p className="text-xs text-[#687080] py-6 text-center">No holidays added yet.</p>
            ) : (
              <ul className="divide-y divide-[#F0F1F4]">
                {[...holidays]
                  .sort((a, b) => a.date.localeCompare(b.date))
                  .map((h) => (
                    <li key={h.id} className="py-2.5 flex items-center justify-between gap-2">
                      <div>
                        <p className="text-sm font-medium text-[#0A0A0A]">{h.name}</p>
                        <p className="text-[11px] text-[#687080] font-mono tabular-nums">
                          {h.date} · {h.type} · {h.businessUnit}
                        </p>
                      </div>
                      {h.ownerId === currentUserUid && (
                        <button
                          type="button"
                          onClick={() => props.onDeleteHoliday(h)}
                          className="p-1.5 text-[#687080] hover:text-[#DC2626] rounded"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </li>
                  ))}
              </ul>
            )}
          </div>

          <div className="bg-white border border-[#E5E5E2] rounded-lg p-5 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <FileText className="w-4 h-4 text-[#0A0A0A]" />
                <h2 className="text-sm font-semibold text-[#0A0A0A]">HR Documents &amp; Policies</h2>
              </div>
              <button
                type="button"
                onClick={() => {
                  setFormError(null);
                  setDocForm({
                    memberId: linkedMember?.id || members[0]?.id || '',
                    title: '',
                    docType: 'contract',
                    fileUrl: '',
                    issuedDate: todayIso,
                    notes: '',
                  });
                  setDocModal(true);
                }}
                className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-[#0A0A0A] bg-[#FECD04] rounded"
              >
                <Plus className="w-3.5 h-3.5" />
                Add document
              </button>
            </div>
            {documents.length === 0 ? (
              <p className="text-xs text-[#687080] py-6 text-center">No HR documents added yet.</p>
            ) : (
              <ul className="divide-y divide-[#F0F1F4]">
                {documents.map((d) => {
                  const safeUrl = getSafeHttpUrl(d.fileUrl);
                  return (
                    <li key={d.id} className="py-2.5 flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-[#0A0A0A] truncate">{d.title}</p>
                        <p className="text-[11px] text-[#687080]">
                          {d.memberName} · {DOC_TYPES.find((t) => t.id === d.docType)?.label} · {d.issuedDate}
                        </p>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        {safeUrl && (
                          <a
                            href={safeUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="p-1.5 text-[#0A0A0A] hover:bg-[#F7F7F5] rounded"
                            title="Open document link"
                          >
                            <ExternalLink className="w-4 h-4" />
                          </a>
                        )}
                        {d.ownerId === currentUserUid && (
                          <button
                            type="button"
                            onClick={() => props.onDeleteDocument(d)}
                            className="p-1.5 text-[#687080] hover:text-[#DC2626] rounded"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </div>
      )}

      {/* 7.5 EMPLOYEE SCREENSHOTS */}
      {tab === 'screenshots' && (
        <EmployeeScreenshotsPanel
          screenshots={screenshots}
          members={members}
          currentUserUid={currentUserUid}
          isAdmin={isPrimaryAdmin || isCrmAdmin || linkedMember?.permissions?.workforce === 'admin'}
          isCheckedIn={Boolean(openShift)}
          screenStatus={screenStatus}
          screenError={screenError}
          activePercent={activityPercent}
          idleSeconds={idleSeconds}
          nextCaptureInSec={nextCaptureInSec}
          capturingNow={capturingNow}
          onStartScreenCapture={onStartScreenCapture ?? (async () => false)}
          onStopScreenCapture={onStopScreenCapture ?? (() => {})}
          onCaptureNow={onCaptureNow ?? (async () => false)}
          onUploadScreenshotFile={onUploadScreenshotFile}
          onDeleteScreenshot={onDeleteScreenshot ?? (() => {})}
          isMobileDevice={isMobileDevice}
          supportsDisplayMedia={supportsDisplayMedia}
          tabSwitchCount={tabSwitchCount}
          tabAwaySeconds={tabAwaySeconds}
        />
      )}

      {/* 8. TEAMS & CAPACITY */}
      {tab === 'capacity' && (
        <div className="space-y-6">
          <div className="bg-white border border-[#E5E5E2] rounded-lg p-6">
            <h2 className="text-sm font-semibold text-[#0A0A0A]">Weekly Capacity Across All 12 Functional Teams</h2>
            <p className="text-xs text-[#687080] mt-0.5">Active weekly hours per team</p>
            <div className="mt-4 h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={summary.capacityByTeam} margin={{ top: 8, right: 12, left: 0, bottom: 20 }}>
                  <XAxis
                    dataKey="shortLabel"
                    tick={{ fill: '#525866', fontSize: 11 }}
                    angle={-25}
                    textAnchor="end"
                    height={55}
                    axisLine={{ stroke: '#E4E6EB' }}
                    tickLine={false}
                  />
                  <YAxis tick={{ fill: '#687080', fontSize: 11 }} axisLine={false} tickLine={false} width={40} />
                  <Tooltip
                    formatter={(val) => [`${val} hrs/wk`, 'Capacity']}
                    contentStyle={{ borderColor: '#E4E6EB', borderRadius: 6, fontSize: 12 }}
                  />
                  <Bar dataKey="weeklyCapacityHours" fill="#FECD04" radius={[4, 4, 0, 0]} maxBarSize={40} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="bg-white border border-[#E5E5E2] rounded-lg overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[680px]">
              <thead>
                <tr className="border-b border-[#E5E5E2] text-xs font-medium text-[#687080]">
                  <th className="py-3 px-4">#</th>
                  <th className="py-3 px-4">Functional Team</th>
                  <th className="py-3 px-4">Unit</th>
                  <th className="py-3 px-4 text-right">Active Headcount</th>
                  <th className="py-3 px-4 text-right">Weekly Capacity</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5E5E2] text-sm">
                {FUNCTIONAL_TEAMS.map((t) => {
                  const row = summary.capacityByTeam.find((c) => c.teamId === t.id);
                  return (
                    <tr key={t.id} className="hover:bg-[#F7F7F5]">
                      <td className="py-2.5 px-4 font-mono text-xs text-[#687080]">{t.order}</td>
                      <td className="py-2.5 px-4 font-medium text-[#0A0A0A]">{t.label}</td>
                      <td className="py-2.5 px-4 font-mono text-xs text-[#525866]">{t.businessUnit}</td>
                      <td className="py-2.5 px-4 text-right font-mono text-xs tabular-nums">
                        {row?.activeMembers ?? 0}
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono text-xs font-semibold tabular-nums">
                        {row?.weeklyCapacityHours ?? 0}h
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* --- MODALS --- */}

      {memberModal.open && (
        <div role="dialog" aria-modal="true" className="fixed inset-0 z-50 flex items-center justify-center bg-[#0A0A0A]/45 px-4 py-6">
          <div className="w-full max-w-2xl max-h-full overflow-y-auto bg-white border border-[#E5E5E2] rounded-lg p-6">
            <div className="flex items-center justify-between pb-3 border-b border-[#E5E5E2]">
              <h2 className="text-base font-semibold text-[#0A0A0A]">
                {memberModal.editing ? 'Edit employee profile' : 'Add employee'}
              </h2>
              <button type="button" onClick={() => setMemberModal({ open: false, editing: null })}>
                <X className="w-4 h-4 text-[#687080]" />
              </button>
            </div>
            <form onSubmit={(e) => void handleSaveMember(e)} className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label className="block text-xs font-medium text-[#525866] mb-1">Full name *</label>
                <input required value={memberForm.name} onChange={(e) => setMemberForm({ ...memberForm, name: e.target.value })} className="w-full px-3 py-2 text-sm border border-[#D0D5DD] rounded-md" />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#525866] mb-1">Email</label>
                <input type="email" value={memberForm.email} onChange={(e) => setMemberForm({ ...memberForm, email: e.target.value })} className="w-full px-3 py-2 text-sm border border-[#D0D5DD] rounded-md" />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#525866] mb-1">Employee Code</label>
                <input value={memberForm.employeeCode} onChange={(e) => setMemberForm({ ...memberForm, employeeCode: e.target.value })} className="w-full px-3 py-2 text-sm font-mono border border-[#D0D5DD] rounded-md" />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#525866] mb-1">Role / Designation *</label>
                <input required value={memberForm.role} onChange={(e) => setMemberForm({ ...memberForm, role: e.target.value })} className="w-full px-3 py-2 text-sm border border-[#D0D5DD] rounded-md" />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#525866] mb-1">Primary Team</label>
                <select
                  value={memberForm.department}
                  onChange={(e) => {
                    const nextPrimary = e.target.value as FunctionalTeam;
                    setMemberForm({
                      ...memberForm,
                      department: nextPrimary,
                      departments: getMemberTeams({
                        department: nextPrimary,
                        departments: memberForm.departments,
                      }),
                    });
                  }}
                  className="w-full px-3 py-2 text-sm bg-white border border-[#D0D5DD] rounded-md"
                >
                  {FUNCTIONAL_TEAMS.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}
                </select>
              </div>
              <div className="sm:col-span-2">
                <div className="flex items-center justify-between gap-2 mb-1.5">
                  <label className="block text-xs font-medium text-[#525866]">
                    Assigned Teams &amp; Discussion Groups
                  </label>
                  <span className="text-[11px] text-[#687080]">
                    {memberForm.departments.length} selected · Primary team stays included
                  </span>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5 p-2.5 bg-[#F7F7F5] border border-[#E5E5E2] rounded-lg">
                  {FUNCTIONAL_TEAMS.map((t) => {
                    const isPrimary = memberForm.department === t.id;
                    const checked = isPrimary || memberForm.departments.includes(t.id);
                    return (
                      <button
                        key={t.id}
                        type="button"
                        disabled={isPrimary}
                        onClick={() =>
                          setMemberForm({
                            ...memberForm,
                            departments: toggleMemberTeam(
                              memberForm.departments,
                              t.id,
                              memberForm.department
                            ),
                          })
                        }
                        className={`flex items-center gap-2 px-2.5 py-1.5 text-xs rounded-md border text-left transition-colors ${
                          isPrimary
                            ? 'bg-[#0A0A0A] border-[#0A0A0A] text-[#FECD04] font-semibold cursor-default'
                            : checked
                            ? 'bg-[#FFF8D6] border-[#FECD04] text-[#0A0A0A] font-semibold'
                            : 'bg-white border-[#E5E5E2] text-[#525866] hover:border-[#0A0A0A]/40'
                        }`}
                      >
                        <span
                          className={`w-3.5 h-3.5 rounded-[4px] border flex items-center justify-center shrink-0 ${
                            isPrimary
                              ? 'bg-[#FECD04] border-[#FECD04] text-[#0A0A0A]'
                              : checked
                              ? 'bg-[#0A0A0A] border-[#0A0A0A] text-[#FECD04]'
                              : 'border-[#D0D5DD] bg-white'
                          }`}
                        >
                          {checked && <Check className="w-2.5 h-2.5" />}
                        </span>
                        <span className="truncate">{t.label}</span>
                      </button>
                    );
                  })}
                </div>
                <p className="mt-1 text-[11px] text-[#687080]">
                  Secondary teams automatically add this employee to those department WhatsApp groups without double-counting capacity hours.
                </p>
              </div>
              <div>
                <label className="block text-xs font-medium text-[#525866] mb-1">Link to User Account</label>
                <select value={memberForm.linkedUserId} onChange={(e) => setMemberForm({ ...memberForm, linkedUserId: e.target.value })} className="w-full px-3 py-2 text-sm bg-white border border-[#D0D5DD] rounded-md">
                  <option value="">Not linked yet</option>
                  {users.map((u) => <option key={u.id || u.uid} value={u.uid}>{u.displayName} ({u.email})</option>)}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-[#525866] mb-1">Employment Type</label>
                <select value={memberForm.employmentType} onChange={(e) => setMemberForm({ ...memberForm, employmentType: e.target.value as EmploymentType })} className="w-full px-3 py-2 text-sm bg-white border border-[#D0D5DD] rounded-md">
                  {EMPLOYMENT_TYPES.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-[#525866] mb-1">Work Mode</label>
                <select value={memberForm.workMode} onChange={(e) => setMemberForm({ ...memberForm, workMode: e.target.value as WorkMode })} className="w-full px-3 py-2 text-sm bg-white border border-[#D0D5DD] rounded-md">
                  <option value="office">Office</option>
                  <option value="remote">Remote</option>
                  <option value="hybrid">Hybrid</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-[#525866] mb-1">Monthly Salary (INR)</label>
                <input type="number" min="0" value={memberForm.monthlySalary} onChange={(e) => setMemberForm({ ...memberForm, monthlySalary: e.target.value })} className="w-full px-3 py-2 text-sm font-mono border border-[#D0D5DD] rounded-md" />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#525866] mb-1">Hourly Rate (Overtime)</label>
                <input type="number" min="0" value={memberForm.hourlyRate} onChange={(e) => setMemberForm({ ...memberForm, hourlyRate: e.target.value })} className="w-full px-3 py-2 text-sm font-mono border border-[#D0D5DD] rounded-md" />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#525866] mb-1">Weekly Capacity (hrs)</label>
                <input type="number" min="0" max="168" value={memberForm.weeklyCapacityHours} onChange={(e) => setMemberForm({ ...memberForm, weeklyCapacityHours: e.target.value })} className="w-full px-3 py-2 text-sm font-mono border border-[#D0D5DD] rounded-md" />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#525866] mb-1">Joining Date</label>
                <input type="date" value={memberForm.joiningDate} onChange={(e) => setMemberForm({ ...memberForm, joiningDate: e.target.value })} className="w-full px-3 py-2 text-sm border border-[#D0D5DD] rounded-md" />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#525866] mb-1">Manager</label>
                <input value={memberForm.managerName} onChange={(e) => setMemberForm({ ...memberForm, managerName: e.target.value })} className="w-full px-3 py-2 text-sm border border-[#D0D5DD] rounded-md" />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#525866] mb-1">Phone</label>
                <input value={memberForm.phone} onChange={(e) => setMemberForm({ ...memberForm, phone: e.target.value })} className="w-full px-3 py-2 text-sm font-mono border border-[#D0D5DD] rounded-md" />
              </div>

              {/* Module Access & Permission Levels */}
              <div className="sm:col-span-2 mt-2 border border-[#E5E5E2] rounded-lg p-3.5 bg-[#FAF9F6] space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="text-xs font-semibold text-[#0A0A0A]">
                      Module Access &amp; Permission Levels
                    </p>
                    <p className="text-[11px] text-[#687080]">
                      Controls which ERP modules appear and whether this employee can View, Edit, or Administer them. CRM = Admin sees all employee-created leads &amp; activities; Edit / View only sees leads they created or were assigned.
                    </p>
                    {!canManagePermissions ? (
                      <p className="mt-1 text-[11px] font-medium text-[#8A6D00]">
                        Only CRM Admins can modify module access permissions. Saving this form will keep your existing permissions unchanged.
                      </p>
                    ) : (
                      memberModal.editing && !memberModal.editing.permissions?.crm && (
                        <p className="mt-1 text-[11px] font-medium text-[#8A6D00]">
                          Not saved in Firestore yet — click &ldquo;Save employee&rdquo; to apply these permissions.
                        </p>
                      )
                    )}
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      disabled={!canManagePermissions}
                      onClick={() =>
                        setMemberForm((f) => ({ ...f, permissions: getPermissionPreset('admin') }))
                      }
                      className="px-2 py-1 text-[10px] font-semibold bg-[#0A0A0A] text-[#FECD04] rounded disabled:opacity-40"
                    >
                      Full Admin
                    </button>
                    <button
                      type="button"
                      disabled={!canManagePermissions}
                      onClick={() =>
                        setMemberForm((f) => ({ ...f, permissions: getPermissionPreset('standard') }))
                      }
                      className="px-2 py-1 text-[10px] font-semibold bg-[#FECD04] text-[#0A0A0A] rounded disabled:opacity-40"
                    >
                      Staff Standard
                    </button>
                    <button
                      type="button"
                      disabled={!canManagePermissions}
                      onClick={() =>
                        setMemberForm((f) => ({ ...f, permissions: getPermissionPreset('viewer') }))
                      }
                      className="px-2 py-1 text-[10px] font-semibold bg-white border border-[#D0D5DD] text-[#525866] rounded disabled:opacity-40"
                    >
                      View Only
                    </button>
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {ERP_PERMISSION_MODULES.map((mod) => (
                    <div
                      key={mod.id}
                      className="flex items-center justify-between gap-2 bg-white border border-[#E5E5E2] rounded px-2.5 py-1.5"
                    >
                      <span className="text-xs text-[#0A0A0A] truncate" title={mod.label}>
                        {mod.label}
                      </span>
                      <select
                        aria-label={`Permission level for ${mod.label}`}
                        disabled={!canManagePermissions}
                        value={memberForm.permissions[mod.id] ?? 'admin'}
                        onChange={(e) =>
                          setMemberForm((f) => ({
                            ...f,
                            permissions: {
                              ...f.permissions,
                              [mod.id]: e.target.value as PermissionLevel,
                            },
                          }))
                        }
                        className="text-[11px] font-semibold bg-[#F7F7F5] border border-[#D0D5DD] rounded px-1.5 py-1 shrink-0 disabled:opacity-50"
                      >
                        {PERMISSION_LEVELS.map((lvl) => (
                          <option key={lvl.id} value={lvl.id}>
                            {lvl.shortLabel}
                          </option>
                        ))}
                      </select>
                    </div>
                  ))}
                </div>
              </div>

              {formError && <p className="sm:col-span-2 text-xs text-[#DC2626]">{formError}</p>}
              <div className="sm:col-span-2 flex justify-end gap-2 pt-3 border-t border-[#E5E5E2]">
                <button type="button" onClick={() => setMemberModal({ open: false, editing: null })} className="px-4 py-2 text-sm border border-[#D0D5DD] rounded-md">Cancel</button>
                <button type="submit" disabled={saving} className="px-4 py-2 text-sm font-semibold text-white bg-[#0A0A0A] rounded-md disabled:opacity-60">{saving ? 'Saving...' : 'Save employee'}</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {attendanceModal && (
        <div role="dialog" aria-modal="true" className="fixed inset-0 z-50 flex items-center justify-center bg-[#0A0A0A]/45 px-4 py-6">
          <div className="w-full max-w-md bg-white border border-[#E5E5E2] rounded-lg p-6">
            <div className="flex items-center justify-between pb-3 border-b border-[#E5E5E2]">
              <h2 className="text-base font-semibold text-[#0A0A0A]">Log Attendance</h2>
              <button type="button" onClick={() => setAttendanceModal(false)}><X className="w-4 h-4 text-[#687080]" /></button>
            </div>
            <form onSubmit={(e) => void handleSaveAttendance(e)} className="mt-4 space-y-3">
              <div>
                <label className="block text-xs font-medium text-[#525866] mb-1">Employee *</label>
                <select value={attForm.memberId} onChange={(e) => setAttForm({ ...attForm, memberId: e.target.value })} className="w-full px-3 py-2 text-sm bg-white border border-[#D0D5DD] rounded-md">
                  {members.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[#525866] mb-1">Date</label>
                  <input type="date" value={attForm.date} onChange={(e) => setAttForm({ ...attForm, date: e.target.value })} className="w-full px-3 py-2 text-sm border border-[#D0D5DD] rounded-md" />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#525866] mb-1">Work Mode</label>
                  <select value={attForm.workMode} onChange={(e) => setAttForm({ ...attForm, workMode: e.target.value as WorkMode })} className="w-full px-3 py-2 text-sm bg-white border border-[#D0D5DD] rounded-md">
                    <option value="office">Office</option>
                    <option value="remote">Remote</option>
                    <option value="hybrid">Hybrid</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#525866] mb-1">Check In</label>
                  <input type="time" value={attForm.checkIn} onChange={(e) => setAttForm({ ...attForm, checkIn: e.target.value })} className="w-full px-3 py-2 text-sm border border-[#D0D5DD] rounded-md" />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#525866] mb-1">Check Out</label>
                  <input type="time" value={attForm.checkOut} onChange={(e) => setAttForm({ ...attForm, checkOut: e.target.value })} className="w-full px-3 py-2 text-sm border border-[#D0D5DD] rounded-md" />
                </div>
              </div>
              <label className="flex items-center gap-2 text-xs text-[#525866]">
                <input type="checkbox" checked={attForm.autoCalculate} onChange={(e) => setAttForm({ ...attForm, autoCalculate: e.target.checked })} />
                Auto-calculate status &amp; hours from Check-In / Check-Out
              </label>
              {!attForm.autoCalculate && (
                <select value={attForm.status} onChange={(e) => setAttForm({ ...attForm, status: e.target.value as AttendanceStatus })} className="w-full px-3 py-2 text-sm bg-white border border-[#D0D5DD] rounded-md">
                  {ATTENDANCE_STATUSES.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
                </select>
              )}
              {formError && <p className="text-xs text-[#DC2626]">{formError}</p>}
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setAttendanceModal(false)} className="px-4 py-2 text-sm border border-[#D0D5DD] rounded-md">Cancel</button>
                <button type="submit" disabled={saving} className="px-4 py-2 text-sm font-semibold text-white bg-[#0A0A0A] rounded-md">{saving ? 'Saving...' : 'Save'}</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {tsModal && (
        <div role="dialog" aria-modal="true" className="fixed inset-0 z-50 flex items-center justify-center bg-[#0A0A0A]/45 px-4 py-6">
          <div className="w-full max-w-md bg-white border border-[#E5E5E2] rounded-lg p-6">
            <div className="flex items-center justify-between pb-3 border-b border-[#E5E5E2]">
              <h2 className="text-base font-semibold text-[#0A0A0A]">Add Manual Timesheet</h2>
              <button type="button" onClick={() => setTsModal(false)}><X className="w-4 h-4 text-[#687080]" /></button>
            </div>
            <form onSubmit={(e) => void handleSaveTimesheet(e)} className="mt-4 space-y-3">
              <select value={tsForm.memberId} onChange={(e) => setTsForm({ ...tsForm, memberId: e.target.value })} className="w-full px-3 py-2 text-sm bg-white border border-[#D0D5DD] rounded-md">
                {members.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
              </select>
              <div className="grid grid-cols-2 gap-3">
                <input type="date" value={tsForm.date} onChange={(e) => setTsForm({ ...tsForm, date: e.target.value })} className="w-full px-3 py-2 text-sm border border-[#D0D5DD] rounded-md" />
                <input type="number" step="0.25" min="0" max="24" value={tsForm.hours} onChange={(e) => setTsForm({ ...tsForm, hours: e.target.value })} placeholder="Hours" className="w-full px-3 py-2 text-sm font-mono border border-[#D0D5DD] rounded-md" />
                <input type="time" value={tsForm.checkInTime} onChange={(e) => setTsForm({ ...tsForm, checkInTime: e.target.value })} className="w-full px-3 py-2 text-sm border border-[#D0D5DD] rounded-md" />
                <input type="time" value={tsForm.checkOutTime} onChange={(e) => setTsForm({ ...tsForm, checkOutTime: e.target.value })} className="w-full px-3 py-2 text-sm border border-[#D0D5DD] rounded-md" />
              </div>
              <textarea rows={2} value={tsForm.notes} onChange={(e) => setTsForm({ ...tsForm, notes: e.target.value })} placeholder="Work summary..." className="w-full px-3 py-2 text-sm border border-[#D0D5DD] rounded-md" />
              {formError && <p className="text-xs text-[#DC2626]">{formError}</p>}
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setTsModal(false)} className="px-4 py-2 text-sm border border-[#D0D5DD] rounded-md">Cancel</button>
                <button type="submit" disabled={saving} className="px-4 py-2 text-sm font-semibold text-white bg-[#0A0A0A] rounded-md">{saving ? 'Saving...' : 'Submit'}</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {leaveModal && (
        <div role="dialog" aria-modal="true" className="fixed inset-0 z-50 flex items-center justify-center bg-[#0A0A0A]/45 px-4 py-6">
          <div className="w-full max-w-md bg-white border border-[#E5E5E2] rounded-lg p-6">
            <div className="flex items-center justify-between pb-3 border-b border-[#E5E5E2]">
              <h2 className="text-base font-semibold text-[#0A0A0A]">New Leave Request</h2>
              <button type="button" onClick={() => setLeaveModal(false)}><X className="w-4 h-4 text-[#687080]" /></button>
            </div>
            <form onSubmit={(e) => void handleSaveLeave(e)} className="mt-4 space-y-3">
              <select value={leaveForm.memberId} onChange={(e) => setLeaveForm({ ...leaveForm, memberId: e.target.value })} className="w-full px-3 py-2 text-sm bg-white border border-[#D0D5DD] rounded-md">
                {members.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
              </select>
              <select value={leaveForm.leaveType} onChange={(e) => setLeaveForm({ ...leaveForm, leaveType: e.target.value as LeaveType })} className="w-full px-3 py-2 text-sm bg-white border border-[#D0D5DD] rounded-md">
                {LEAVE_TYPES.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}
              </select>
              <div className="grid grid-cols-2 gap-3">
                <input type="date" value={leaveForm.startDate} onChange={(e) => setLeaveForm({ ...leaveForm, startDate: e.target.value })} className="w-full px-3 py-2 text-sm border border-[#D0D5DD] rounded-md" />
                <input type="date" value={leaveForm.endDate} onChange={(e) => setLeaveForm({ ...leaveForm, endDate: e.target.value })} className="w-full px-3 py-2 text-sm border border-[#D0D5DD] rounded-md" />
              </div>
              <textarea rows={2} value={leaveForm.reason} onChange={(e) => setLeaveForm({ ...leaveForm, reason: e.target.value })} placeholder="Reason..." className="w-full px-3 py-2 text-sm border border-[#D0D5DD] rounded-md" />
              {formError && <p className="text-xs text-[#DC2626]">{formError}</p>}
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setLeaveModal(false)} className="px-4 py-2 text-sm border border-[#D0D5DD] rounded-md">Cancel</button>
                <button type="submit" disabled={saving} className="px-4 py-2 text-sm font-semibold text-white bg-[#0A0A0A] rounded-md">{saving ? 'Submitting...' : 'Submit'}</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {payrollModal && (
        <div role="dialog" aria-modal="true" className="fixed inset-0 z-50 flex items-center justify-center bg-[#0A0A0A]/45 px-4 py-6">
          <div className="w-full max-w-lg max-h-full overflow-y-auto bg-white border border-[#E5E5E2] rounded-lg p-6">
            <div className="flex items-center justify-between pb-3 border-b border-[#E5E5E2]">
              <h2 className="text-base font-semibold text-[#0A0A0A]">Generate Monthly Payslip</h2>
              <button type="button" onClick={() => setPayrollModal(false)}><X className="w-4 h-4 text-[#687080]" /></button>
            </div>
            <form onSubmit={(e) => void handleSavePayroll(e)} className="mt-4 grid grid-cols-2 gap-3">
              <div className="col-span-2">
                <label className="block text-xs font-medium text-[#525866] mb-1">Employee *</label>
                <select value={payForm.memberId} onChange={(e) => prefillPayrollForMember(e.target.value, payForm.month)} className="w-full px-3 py-2 text-sm bg-white border border-[#D0D5DD] rounded-md">
                  {members.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-[#525866] mb-1">Month</label>
                <input type="month" value={payForm.month} onChange={(e) => prefillPayrollForMember(payForm.memberId, e.target.value)} className="w-full px-3 py-2 text-sm border border-[#D0D5DD] rounded-md" />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#525866] mb-1">Currency</label>
                <select value={payForm.currency} onChange={(e) => setPayForm({ ...payForm, currency: e.target.value as CurrencyCode })} className="w-full px-3 py-2 text-sm bg-white border border-[#D0D5DD] rounded-md">
                  <option value="INR">INR (₹)</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-[#525866] mb-1">Base Salary</label>
                <input type="number" min="0" value={payForm.baseSalary} onChange={(e) => setPayForm({ ...payForm, baseSalary: e.target.value })} className="w-full px-3 py-2 text-sm font-mono border border-[#D0D5DD] rounded-md" />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#525866] mb-1">Working Days</label>
                <input type="number" min="1" max="31" value={payForm.workingDays} onChange={(e) => setPayForm({ ...payForm, workingDays: e.target.value })} className="w-full px-3 py-2 text-sm font-mono border border-[#D0D5DD] rounded-md" />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#525866] mb-1">Unpaid Leave Days</label>
                <input type="number" min="0" step="0.5" value={payForm.unpaidLeaveDays} onChange={(e) => setPayForm({ ...payForm, unpaidLeaveDays: e.target.value })} className="w-full px-3 py-2 text-sm font-mono border border-[#D0D5DD] rounded-md" />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#525866] mb-1">Absent Days</label>
                <input type="number" min="0" step="0.5" value={payForm.absentDays} onChange={(e) => setPayForm({ ...payForm, absentDays: e.target.value })} className="w-full px-3 py-2 text-sm font-mono border border-[#D0D5DD] rounded-md" />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#525866] mb-1">Allowances / Bonus</label>
                <input type="number" min="0" value={payForm.allowances} onChange={(e) => setPayForm({ ...payForm, allowances: e.target.value })} className="w-full px-3 py-2 text-sm font-mono border border-[#D0D5DD] rounded-md" />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#525866] mb-1">Deductions</label>
                <input type="number" min="0" value={payForm.deductions} onChange={(e) => setPayForm({ ...payForm, deductions: e.target.value })} className="w-full px-3 py-2 text-sm font-mono border border-[#D0D5DD] rounded-md" />
              </div>
              {formError && <p className="col-span-2 text-xs text-[#DC2626]">{formError}</p>}
              <div className="col-span-2 flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setPayrollModal(false)} className="px-4 py-2 text-sm border border-[#D0D5DD] rounded-md">Cancel</button>
                <button type="submit" disabled={saving} className="px-4 py-2 text-sm font-semibold text-white bg-[#0A0A0A] rounded-md">{saving ? 'Generating...' : 'Generate'}</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {holidayModal && (
        <div role="dialog" aria-modal="true" className="fixed inset-0 z-50 flex items-center justify-center bg-[#0A0A0A]/45 px-4 py-6">
          <div className="w-full max-w-md bg-white border border-[#E5E5E2] rounded-lg p-6">
            <div className="flex items-center justify-between pb-3 border-b border-[#E5E5E2]">
              <h2 className="text-base font-semibold text-[#0A0A0A]">Add Holiday</h2>
              <button type="button" onClick={() => setHolidayModal(false)}><X className="w-4 h-4 text-[#687080]" /></button>
            </div>
            <form onSubmit={(e) => void handleSaveHoliday(e)} className="mt-4 space-y-3">
              <input required placeholder="Holiday name (e.g., Diwali)" value={holidayForm.name} onChange={(e) => setHolidayForm({ ...holidayForm, name: e.target.value })} className="w-full px-3 py-2 text-sm border border-[#D0D5DD] rounded-md" />
              <div className="grid grid-cols-2 gap-3">
                <input type="date" value={holidayForm.date} onChange={(e) => setHolidayForm({ ...holidayForm, date: e.target.value })} className="w-full px-3 py-2 text-sm border border-[#D0D5DD] rounded-md" />
                <select value={holidayForm.type} onChange={(e) => setHolidayForm({ ...holidayForm, type: e.target.value as 'public' | 'company' | 'optional' })} className="w-full px-3 py-2 text-sm bg-white border border-[#D0D5DD] rounded-md">
                  <option value="public">Public</option>
                  <option value="company">Company</option>
                  <option value="optional">Optional</option>
                </select>
              </div>
              {formError && <p className="text-xs text-[#DC2626]">{formError}</p>}
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setHolidayModal(false)} className="px-4 py-2 text-sm border border-[#D0D5DD] rounded-md">Cancel</button>
                <button type="submit" disabled={saving} className="px-4 py-2 text-sm font-semibold text-white bg-[#0A0A0A] rounded-md">Save</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {docModal && (
        <div role="dialog" aria-modal="true" className="fixed inset-0 z-50 flex items-center justify-center bg-[#0A0A0A]/45 px-4 py-6">
          <div className="w-full max-w-md bg-white border border-[#E5E5E2] rounded-lg p-6">
            <div className="flex items-center justify-between pb-3 border-b border-[#E5E5E2]">
              <h2 className="text-base font-semibold text-[#0A0A0A]">Add HR Document</h2>
              <button type="button" onClick={() => setDocModal(false)}><X className="w-4 h-4 text-[#687080]" /></button>
            </div>
            <form onSubmit={(e) => void handleSaveDoc(e)} className="mt-4 space-y-3">
              <select value={docForm.memberId} onChange={(e) => setDocForm({ ...docForm, memberId: e.target.value })} className="w-full px-3 py-2 text-sm bg-white border border-[#D0D5DD] rounded-md">
                {members.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
              </select>
              <input required placeholder="Document title" value={docForm.title} onChange={(e) => setDocForm({ ...docForm, title: e.target.value })} className="w-full px-3 py-2 text-sm border border-[#D0D5DD] rounded-md" />
              <div className="grid grid-cols-2 gap-3">
                <select value={docForm.docType} onChange={(e) => setDocForm({ ...docForm, docType: e.target.value as HrDocumentType })} className="w-full px-3 py-2 text-sm bg-white border border-[#D0D5DD] rounded-md">
                  {DOC_TYPES.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}
                </select>
                <input type="date" value={docForm.issuedDate} onChange={(e) => setDocForm({ ...docForm, issuedDate: e.target.value })} className="w-full px-3 py-2 text-sm border border-[#D0D5DD] rounded-md" />
              </div>
              <input placeholder="Document URL (https://...)" value={docForm.fileUrl} onChange={(e) => setDocForm({ ...docForm, fileUrl: e.target.value })} className="w-full px-3 py-2 text-sm border border-[#D0D5DD] rounded-md" />
              {formError && <p className="text-xs text-[#DC2626]">{formError}</p>}
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setDocModal(false)} className="px-4 py-2 text-sm border border-[#D0D5DD] rounded-md">Cancel</button>
                <button type="submit" disabled={saving} className="px-4 py-2 text-sm font-semibold text-white bg-[#0A0A0A] rounded-md">Save</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
