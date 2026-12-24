import { useMemo, useState, type FormEvent } from 'react';
import {
  Bar,
  BarChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  CalendarClock,
  Check,
  Download,
  Pencil,
  Plus,
  Search,
  Trash2,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import {
  ATTENDANCE_STATUSES,
  buildAttendanceCsv,
  calculateLeaveDays,
  calculateMemberCrmWorkload,
  calculateWorkforceSummary,
  EMPLOYMENT_TYPES,
  formatCurrency,
  FUNCTIONAL_TEAMS,
  getFunctionalTeamMeta,
  LEAVE_STATUSES,
  LEAVE_TYPES,
  normalizeFunctionalTeam,
} from '../lib/domain';
import {
  attendanceInputSchema,
  leaveRequestInputSchema,
  teamMemberInputSchema,
} from '../lib/validation';
import type {
  AttendanceRecord,
  AttendanceStatus,
  BusinessUnit,
  EmploymentType,
  FunctionalTeam,
  Lead,
  LeaveRequest,
  LeaveStatus,
  LeaveType,
  TeamMember,
} from '../types/crm';

type WorkforceTab = 'roster' | 'attendance' | 'leave' | 'capacity';

interface WorkforceModuleProps {
  members: TeamMember[];
  attendance: AttendanceRecord[];
  leaveRequests: LeaveRequest[];
  leads: Lead[];
  selectedUnit: 'ALL' | BusinessUnit;
  onCreateMember: (
    data: Omit<TeamMember, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>
  ) => Promise<void>;
  onUpdateMember: (
    memberId: string,
    data: Omit<TeamMember, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>
  ) => Promise<void>;
  onToggleMemberActive: (member: TeamMember) => Promise<void>;
  onDeleteMember: (member: TeamMember) => void;
  onCreateAttendance: (
    data: Omit<AttendanceRecord, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>
  ) => Promise<void>;
  onUpdateAttendance: (
    recordId: string,
    data: Pick<AttendanceRecord, 'status' | 'checkIn' | 'checkOut' | 'hoursWorked' | 'notes'>
  ) => Promise<void>;
  onDeleteAttendance: (record: AttendanceRecord) => void;
  onCreateLeave: (
    data: Omit<LeaveRequest, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>
  ) => Promise<void>;
  onUpdateLeaveStatus: (request: LeaveRequest, status: LeaveStatus) => Promise<void>;
  onDeleteLeave: (request: LeaveRequest) => void;
}

const EMPTY_MEMBER_FORM = {
  name: '',
  email: '',
  role: '',
  department: 'operation' as FunctionalTeam,
  employmentType: 'full_time' as EmploymentType,
  hourlyRate: '0',
  weeklyCapacityHours: '40',
  active: true,
};

export function WorkforceModule({
  members,
  attendance,
  leaveRequests,
  leads,
  selectedUnit,
  onCreateMember,
  onUpdateMember,
  onToggleMemberActive,
  onDeleteMember,
  onCreateAttendance,
  onUpdateAttendance,
  onDeleteAttendance,
  onCreateLeave,
  onUpdateLeaveStatus,
  onDeleteLeave,
}: WorkforceModuleProps) {
  const todayIso = new Date().toISOString().slice(0, 10);
  const [tab, setTab] = useState<WorkforceTab>('roster');
  const [search, setSearch] = useState('');
  const [teamFilter, setTeamFilter] = useState<'all' | FunctionalTeam>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'inactive'>('all');
  const [attendanceDate, setAttendanceDate] = useState(todayIso);
  const [leaveFilter, setLeaveFilter] = useState<'all' | LeaveStatus>('all');

  // Member modal
  const [showMemberModal, setShowMemberModal] = useState(false);
  const [editingMember, setEditingMember] = useState<TeamMember | null>(null);
  const [memberForm, setMemberForm] = useState(EMPTY_MEMBER_FORM);
  const [memberError, setMemberError] = useState<string | null>(null);
  const [savingMember, setSavingMember] = useState(false);

  // Attendance modal
  const [showAttendanceModal, setShowAttendanceModal] = useState(false);
  const [editingAttendance, setEditingAttendance] = useState<AttendanceRecord | null>(null);
  const [attForm, setAttForm] = useState({
    memberId: '',
    date: todayIso,
    status: 'present' as AttendanceStatus,
    checkIn: '10:00',
    checkOut: '18:30',
    hoursWorked: '8',
    notes: '',
  });
  const [attError, setAttError] = useState<string | null>(null);
  const [savingAtt, setSavingAtt] = useState(false);

  // Leave modal
  const [showLeaveModal, setShowLeaveModal] = useState(false);
  const [leaveForm, setLeaveForm] = useState({
    memberId: '',
    leaveType: 'annual' as LeaveType,
    startDate: todayIso,
    endDate: todayIso,
    reason: '',
  });
  const [leaveError, setLeaveError] = useState<string | null>(null);
  const [savingLeave, setSavingLeave] = useState(false);

  // Filter members by selected business unit
  const unitMembers = useMemo(() => {
    if (selectedUnit === 'ALL') return members;
    return members.filter(
      (m) => getFunctionalTeamMeta(m.department).businessUnit === selectedUnit
    );
  }, [members, selectedUnit]);

  const unitAttendance = useMemo(() => {
    if (selectedUnit === 'ALL') return attendance;
    return attendance.filter((a) => a.businessUnit === selectedUnit);
  }, [attendance, selectedUnit]);

  const unitLeaves = useMemo(() => {
    if (selectedUnit === 'ALL') return leaveRequests;
    return leaveRequests.filter((l) => l.businessUnit === selectedUnit);
  }, [leaveRequests, selectedUnit]);

  const summary = useMemo(
    () =>
      calculateWorkforceSummary({
        members: unitMembers,
        attendance: unitAttendance,
        leaveRequests: unitLeaves,
        todayIso: attendanceDate,
      }),
    [unitMembers, unitAttendance, unitLeaves, attendanceDate]
  );

  const crmWorkload = useMemo(
    () => calculateMemberCrmWorkload(unitMembers, leads),
    [unitMembers, leads]
  );

  const filteredMembers = useMemo(() => {
    const q = search.trim().toLowerCase();
    return unitMembers.filter((m) => {
      const teamId = normalizeFunctionalTeam(m.department);
      if (teamFilter !== 'all' && teamId !== teamFilter) return false;
      if (statusFilter === 'active' && !m.active) return false;
      if (statusFilter === 'inactive' && m.active) return false;
      if (!q) return true;
      return (
        m.name.toLowerCase().includes(q) ||
        m.role.toLowerCase().includes(q) ||
        m.email.toLowerCase().includes(q) ||
        getFunctionalTeamMeta(m.department).label.toLowerCase().includes(q)
      );
    });
  }, [unitMembers, search, teamFilter, statusFilter]);

  const dateAttendance = useMemo(() => {
    const map = new Map<string, AttendanceRecord>();
    for (const r of unitAttendance) {
      if (r.date === attendanceDate) {
        map.set(r.memberId, r);
      }
    }
    return map;
  }, [unitAttendance, attendanceDate]);

  const filteredLeaves = useMemo(() => {
    return unitLeaves
      .filter((lv) => leaveFilter === 'all' || lv.status === leaveFilter)
      .sort((a, b) => b.startDate.localeCompare(a.startDate));
  }, [unitLeaves, leaveFilter]);

  const visibleTeams = useMemo(
    () =>
      summary.capacityByTeam.filter(
        (t) => selectedUnit === 'ALL' || t.businessUnit === selectedUnit
      ),
    [summary.capacityByTeam, selectedUnit]
  );

  const openNewMemberModal = (presetTeam?: FunctionalTeam) => {
    setEditingMember(null);
    setMemberError(null);
    const defaultTeam: FunctionalTeam =
      presetTeam ??
      (selectedUnit === 'SB'
        ? 'surtiebhaiyo'
        : selectedUnit === 'SBS'
        ? 'surtiebhaiyo_studios'
        : 'operation');
    setMemberForm({ ...EMPTY_MEMBER_FORM, department: defaultTeam });
    setShowMemberModal(true);
  };

  const openEditMemberModal = (member: TeamMember) => {
    setEditingMember(member);
    setMemberError(null);
    setMemberForm({
      name: member.name,
      email: member.email,
      role: member.role,
      department: normalizeFunctionalTeam(member.department),
      employmentType: member.employmentType,
      hourlyRate: String(member.hourlyRate),
      weeklyCapacityHours: String(member.weeklyCapacityHours),
      active: member.active,
    });
    setShowMemberModal(true);
  };

  const handleSaveMember = async (e: FormEvent) => {
    e.preventDefault();
    setMemberError(null);
    const parsed = teamMemberInputSchema.safeParse({
      ...memberForm,
      hourlyRate: Number(memberForm.hourlyRate) || 0,
      weeklyCapacityHours: Number(memberForm.weeklyCapacityHours) || 0,
    });
    if (!parsed.success) {
      setMemberError(parsed.error.issues[0]?.message || 'Check the member fields.');
      return;
    }
    setSavingMember(true);
    try {
      if (editingMember) {
        await onUpdateMember(editingMember.id, parsed.data);
      } else {
        await onCreateMember(parsed.data);
      }
      setShowMemberModal(false);
    } finally {
      setSavingMember(false);
    }
  };

  const openAttendanceModal = (member?: TeamMember, existing?: AttendanceRecord) => {
    setAttError(null);
    if (existing) {
      setEditingAttendance(existing);
      setAttForm({
        memberId: existing.memberId,
        date: existing.date,
        status: existing.status,
        checkIn: existing.checkIn,
        checkOut: existing.checkOut,
        hoursWorked: String(existing.hoursWorked),
        notes: existing.notes,
      });
    } else {
      setEditingAttendance(null);
      setAttForm({
        memberId: member?.id || unitMembers.find((m) => m.active)?.id || '',
        date: attendanceDate,
        status: 'present',
        checkIn: '10:00',
        checkOut: '18:30',
        hoursWorked: '8',
        notes: '',
      });
    }
    setShowAttendanceModal(true);
  };

  const handleQuickAttendanceMark = async (member: TeamMember, status: AttendanceStatus) => {
    const existing = dateAttendance.get(member.id);
    const teamMeta = getFunctionalTeamMeta(member.department);
    const hours =
      status === 'absent' || status === 'on_leave'
        ? 0
        : status === 'half_day'
        ? 4
        : 8;

    if (existing) {
      await onUpdateAttendance(existing.id, {
        status,
        checkIn: existing.checkIn || (hours > 0 ? '10:00' : ''),
        checkOut: existing.checkOut || (hours > 0 ? '18:30' : ''),
        hoursWorked: hours,
        notes: existing.notes,
      });
      return;
    }

    await onCreateAttendance({
      memberId: member.id,
      memberName: member.name,
      date: attendanceDate,
      status,
      checkIn: hours > 0 ? '10:00' : '',
      checkOut: hours > 0 ? '18:30' : '',
      hoursWorked: hours,
      businessUnit: teamMeta.businessUnit,
      functionalTeam: teamMeta.id,
      notes: '',
    });
  };

  const handleSaveAttendance = async (e: FormEvent) => {
    e.preventDefault();
    setAttError(null);
    const member = members.find((m) => m.id === attForm.memberId);
    if (!member) {
      setAttError('Please select a team member.');
      return;
    }
    const teamMeta = getFunctionalTeamMeta(member.department);
    const parsed = attendanceInputSchema.safeParse({
      memberId: member.id,
      memberName: member.name,
      date: attForm.date,
      status: attForm.status,
      checkIn: attForm.checkIn,
      checkOut: attForm.checkOut,
      hoursWorked: Number(attForm.hoursWorked) || 0,
      businessUnit: teamMeta.businessUnit,
      functionalTeam: teamMeta.id,
      notes: attForm.notes,
    });
    if (!parsed.success) {
      setAttError(parsed.error.issues[0]?.message || 'Check attendance fields.');
      return;
    }
    setSavingAtt(true);
    try {
      if (editingAttendance) {
        await onUpdateAttendance(editingAttendance.id, {
          status: parsed.data.status,
          checkIn: parsed.data.checkIn,
          checkOut: parsed.data.checkOut,
          hoursWorked: parsed.data.hoursWorked,
          notes: parsed.data.notes,
        });
      } else {
        await onCreateAttendance(parsed.data);
      }
      setShowAttendanceModal(false);
    } finally {
      setSavingAtt(false);
    }
  };

  const handleSaveLeave = async (e: FormEvent) => {
    e.preventDefault();
    setLeaveError(null);
    const member = members.find((m) => m.id === leaveForm.memberId);
    if (!member) {
      setLeaveError('Please select a team member.');
      return;
    }
    if (leaveForm.endDate < leaveForm.startDate) {
      setLeaveError('End date cannot be before start date.');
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
      setLeaveError(parsed.error.issues[0]?.message || 'Check leave request fields.');
      return;
    }
    setSavingLeave(true);
    try {
      await onCreateLeave(parsed.data);
      setShowLeaveModal(false);
      setLeaveForm({
        memberId: member.id,
        leaveType: 'annual',
        startDate: todayIso,
        endDate: todayIso,
        reason: '',
      });
    } finally {
      setSavingLeave(false);
    }
  };

  const handleExportAttendanceCsv = () => {
    if (unitAttendance.length === 0) return;
    const csv = buildAttendanceCsv(unitAttendance);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `akshar-attendance-${attendanceDate}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight text-[#0A0A0A]">
            Workforce Management
          </h1>
          <p className="mt-1 text-sm text-[#687080]">
            Manage team roster across all 12 functional teams, daily attendance, leave requests, and CRM capacity.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {tab === 'attendance' && (
            <button
              type="button"
              onClick={handleExportAttendanceCsv}
              disabled={unitAttendance.length === 0}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-[#0A0A0A] bg-white border border-[#D0D5DD] hover:bg-[#F7F7F5] rounded-md transition-colors disabled:opacity-50"
            >
              <Download className="w-3.5 h-3.5" />
              Export CSV
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              setLeaveError(null);
              setLeaveForm({
                memberId: unitMembers.find((m) => m.active)?.id || '',
                leaveType: 'annual',
                startDate: todayIso,
                endDate: todayIso,
                reason: '',
              });
              setShowLeaveModal(true);
            }}
            disabled={unitMembers.length === 0}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-[#0A0A0A] bg-[#FECD04] hover:bg-[#E5B800] rounded-md transition-colors disabled:opacity-50"
          >
            <CalendarClock className="w-3.5 h-3.5" />
            Log leave
          </button>
          <button
            type="button"
            onClick={() => openNewMemberModal()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#0A0A0A] hover:bg-[#222222] rounded-md transition-colors"
          >
            <Plus className="w-3.5 h-3.5" />
            Add member
          </button>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="bg-white border border-[#E5E5E2] rounded-lg p-5">
          <p className="text-xs font-medium text-[#687080]">Active Workforce</p>
          <p className="mt-2 font-mono text-2xl font-semibold text-[#0A0A0A] tabular-nums">
            {summary.activeMembers}
          </p>
          <p className="mt-1.5 text-xs text-[#687080] tabular-nums">
            {summary.totalMembers} total · {summary.inactiveMembers} inactive
          </p>
        </div>
        <div className="bg-white border border-[#E5E5E2] rounded-lg p-5">
          <p className="text-xs font-medium text-[#687080]">Weekly Capacity</p>
          <p className="mt-2 font-mono text-2xl font-semibold text-[#0A0A0A] tabular-nums">
            {summary.weeklyCapacityHours}h
          </p>
          <p className="mt-1.5 text-xs text-[#687080] tabular-nums">
            Across {visibleTeams.filter((t) => t.activeMembers > 0).length} active team
            {visibleTeams.filter((t) => t.activeMembers > 0).length === 1 ? '' : 's'}
          </p>
        </div>
        <div className="bg-white border border-[#E5E5E2] rounded-lg p-5">
          <p className="text-xs font-medium text-[#687080]">Attendance ({attendanceDate})</p>
          <p className="mt-2 font-mono text-2xl font-semibold text-[#0A0A0A] tabular-nums">
            {summary.presentToday + summary.remoteToday}
            <span className="text-sm font-normal text-[#687080]"> / {summary.activeMembers}</span>
          </p>
          <p className="mt-1.5 text-xs text-[#687080] tabular-nums">
            {summary.remoteToday} remote · {summary.hoursLoggedToday}h logged
          </p>
        </div>
        <div className="bg-white border border-[#E5E5E2] rounded-lg p-5">
          <p className="text-xs font-medium text-[#687080]">Pending Leave Requests</p>
          <p className="mt-2 font-mono text-2xl font-semibold text-[#0A0A0A] tabular-nums">
            {summary.pendingLeaves}
          </p>
          <p className="mt-1.5 text-xs text-[#687080] tabular-nums">
            {summary.approvedLeaves} approved · {summary.onLeaveToday} on leave
          </p>
        </div>
      </div>

      {/* Sub-navigation tabs */}
      <div
        role="tablist"
        aria-label="Workforce sections"
        className="inline-flex flex-wrap items-center gap-1 p-1 bg-[#EAEAE4] rounded-md"
      >
        {(
          [
            { id: 'roster', label: `Roster (${unitMembers.length})` },
            { id: 'attendance', label: 'Attendance' },
            { id: 'leave', label: `Leave (${summary.pendingLeaves} pending)` },
            { id: 'capacity', label: 'Teams & Capacity' },
          ] as { id: WorkforceTab; label: string }[]
        ).map((item) => (
          <button
            key={item.id}
            type="button"
            role="tab"
            aria-selected={tab === item.id}
            onClick={() => setTab(item.id)}
            className={`px-3.5 py-1.5 text-xs font-semibold rounded transition-colors whitespace-nowrap tabular-nums ${
              tab === item.id
                ? 'bg-[#0A0A0A] text-white'
                : 'text-[#525252] hover:text-[#0A0A0A]'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {/* TAB 1: ROSTER */}
      {tab === 'roster' && (
        <div className="space-y-4">
          <div className="bg-white border border-[#E5E5E2] rounded-lg p-3 flex flex-wrap items-center gap-2.5">
            <div className="relative flex-1 min-w-[200px] max-w-xs">
              <Search
                className="w-4 h-4 text-[#687080] absolute left-3 top-1/2 -translate-y-1/2"
                aria-hidden="true"
              />
              <label htmlFor="wf-search" className="sr-only">
                Search workforce
              </label>
              <input
                id="wf-search"
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search name, role, email, team..."
                className="w-full pl-9 pr-3 py-1.5 text-sm border border-[#D0D5DD] rounded-md focus:outline-none focus:ring-2 focus:ring-[#FECD04]/45 focus:border-[#0A0A0A]"
              />
            </div>

            <label htmlFor="wf-team-filter" className="sr-only">
              Filter by functional team
            </label>
            <select
              id="wf-team-filter"
              value={teamFilter}
              onChange={(e) => setTeamFilter(e.target.value as 'all' | FunctionalTeam)}
              className="px-3 py-1.5 text-sm bg-white border border-[#D0D5DD] rounded-md text-[#0A0A0A]"
            >
              <option value="all">All 12 teams</option>
              {FUNCTIONAL_TEAMS.filter(
                (t) => selectedUnit === 'ALL' || t.businessUnit === selectedUnit
              ).map((t) => (
                <option key={t.id} value={t.id}>
                  {t.label}
                </option>
              ))}
            </select>

            <label htmlFor="wf-status-filter" className="sr-only">
              Filter by status
            </label>
            <select
              id="wf-status-filter"
              value={statusFilter}
              onChange={(e) =>
                setStatusFilter(e.target.value as 'all' | 'active' | 'inactive')
              }
              className="px-3 py-1.5 text-sm bg-white border border-[#D0D5DD] rounded-md text-[#0A0A0A]"
            >
              <option value="all">All statuses</option>
              <option value="active">Active</option>
              <option value="inactive">Inactive</option>
            </select>
          </div>

          {unitMembers.length === 0 ? (
            <div className="bg-white border border-[#E5E5E2] rounded-lg py-16 px-6 text-center">
              <div className="w-10 h-10 rounded-full bg-[#FFF8D6] text-[#0A0A0A] mx-auto flex items-center justify-center">
                <Users className="w-5 h-5" />
              </div>
              <h2 className="mt-4 text-base font-semibold text-[#0A0A0A]">
                Add your first team member
              </h2>
              <p className="mt-1.5 text-sm text-[#687080] max-w-md mx-auto">
                Build your roster across all 12 functional teams (Founding, Operation, Marketing, Ads, Sales, Content, Video, Photo, Design, Finance, SurtieBhaiyo, and SurtieBhaiyo Studios) to track attendance, leave, and CRM workload.
              </p>
              <button
                type="button"
                onClick={() => openNewMemberModal()}
                className="mt-5 inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-[#0A0A0A] hover:bg-[#222222] rounded-md"
              >
                <Plus className="w-4 h-4" />
                Add team member
              </button>
            </div>
          ) : (
            <div className="bg-white border border-[#E5E5E2] rounded-lg overflow-x-auto">
              <table className="w-full text-left border-collapse min-w-[900px]">
                <thead>
                  <tr className="border-b border-[#E5E5E2] text-xs font-medium text-[#687080] bg-[#FAF9F7]">
                    <th className="py-3 px-4">Member</th>
                    <th className="py-3 px-4">Functional Team</th>
                    <th className="py-3 px-4">Type</th>
                    <th className="py-3 px-4 text-right">Capacity</th>
                    <th className="py-3 px-4 text-right">CRM Load</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E5E5E2] text-sm">
                  {filteredMembers.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="py-10 text-center text-[#687080]">
                        No team members match your current filters.
                      </td>
                    </tr>
                  ) : (
                    filteredMembers.map((member) => {
                      const team = getFunctionalTeamMeta(member.department);
                      const load = crmWorkload[member.id];
                      const empLabel =
                        EMPLOYMENT_TYPES.find((e) => e.id === member.employmentType)?.label ??
                        member.employmentType;
                      return (
                        <tr key={member.id} className="hover:bg-[#F7F7F5] transition-colors">
                          <td className="py-3 px-4">
                            <p className="font-semibold text-[#0A0A0A]">{member.name}</p>
                            <p className="text-xs text-[#687080]">
                              {member.role}
                              {member.email ? ` · ${member.email}` : ''}
                            </p>
                          </td>
                          <td className="py-3 px-4">
                            <p className="text-xs font-medium text-[#0A0A0A]">{team.label}</p>
                            <p className="font-mono text-[10px] text-[#687080]">
                              {team.businessUnit}
                            </p>
                          </td>
                          <td className="py-3 px-4 text-xs text-[#525866]">{empLabel}</td>
                          <td className="py-3 px-4 text-right font-mono text-xs tabular-nums text-[#0A0A0A]">
                            {member.weeklyCapacityHours}h/wk
                            {member.hourlyRate > 0 && (
                              <span className="block text-[10px] text-[#687080]">
                                {formatCurrency(member.hourlyRate, 'INR')}/h
                              </span>
                            )}
                          </td>
                          <td className="py-3 px-4 text-right text-xs tabular-nums">
                            <span className="font-mono text-[#0A0A0A]">
                              {load?.leadsCount ?? 0}L · {load?.opportunitiesCount ?? 0}O
                            </span>
                            {(load?.pendingActivities ?? 0) > 0 && (
                              <span className="block text-[10px] text-[#8A6D00]">
                                {load.pendingActivities} steps pending
                              </span>
                            )}
                          </td>
                          <td className="py-3 px-4">
                            <button
                              type="button"
                              onClick={() => void onToggleMemberActive(member)}
                              className={`px-2 py-0.5 text-[11px] font-semibold rounded transition-colors ${
                                member.active
                                  ? 'bg-[#DCFCE7] text-[#15803D]'
                                  : 'bg-[#F2F2EE] text-[#687080]'
                              }`}
                            >
                              {member.active ? 'Active' : 'Inactive'}
                            </button>
                          </td>
                          <td className="py-3 px-4 text-right whitespace-nowrap">
                            <div className="inline-flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => openEditMemberModal(member)}
                                aria-label={`Edit ${member.name}`}
                                className="p-1.5 text-[#687080] hover:text-[#0A0A0A] rounded"
                              >
                                <Pencil className="w-4 h-4" />
                              </button>
                              <button
                                type="button"
                                onClick={() => onDeleteMember(member)}
                                aria-label={`Remove ${member.name}`}
                                className="p-1.5 text-[#687080] hover:text-[#DC2626] rounded"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* TAB 2: ATTENDANCE */}
      {tab === 'attendance' && (
        <div className="space-y-4">
          <div className="bg-white border border-[#E5E5E2] rounded-lg p-3 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <label htmlFor="att-date" className="text-xs font-medium text-[#525866]">
                Attendance Date
              </label>
              <input
                id="att-date"
                type="date"
                value={attendanceDate}
                onChange={(e) => setAttendanceDate(e.target.value)}
                className="px-3 py-1.5 text-sm font-mono tabular-nums bg-white border border-[#D0D5DD] rounded-md"
              />
            </div>
            <button
              type="button"
              onClick={() => openAttendanceModal()}
              disabled={unitMembers.length === 0}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-[#0A0A0A] hover:bg-[#222222] rounded-md disabled:opacity-50"
            >
              <UserCheck className="w-3.5 h-3.5" />
              Log check-in
            </button>
          </div>

          {unitMembers.length === 0 ? (
            <div className="bg-white border border-[#E5E5E2] rounded-lg py-14 px-6 text-center text-sm text-[#687080]">
              Add team members in the Roster tab to start recording daily attendance.
            </div>
          ) : (
            <div className="bg-white border border-[#E5E5E2] rounded-lg overflow-x-auto">
              <table className="w-full text-left border-collapse min-w-[900px]">
                <thead>
                  <tr className="border-b border-[#E5E5E2] text-xs font-medium text-[#687080] bg-[#FAF9F7]">
                    <th className="py-3 px-4">Member</th>
                    <th className="py-3 px-4">Team</th>
                    <th className="py-3 px-4">Quick Mark</th>
                    <th className="py-3 px-4">Check In / Out</th>
                    <th className="py-3 px-4 text-right">Hours</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E5E5E2] text-sm">
                  {unitMembers
                    .filter((m) => m.active)
                    .map((member) => {
                      const rec = dateAttendance.get(member.id);
                      const team = getFunctionalTeamMeta(member.department);
                      return (
                        <tr key={member.id} className="hover:bg-[#F7F7F5] transition-colors">
                          <td className="py-3 px-4">
                            <p className="font-semibold text-[#0A0A0A]">{member.name}</p>
                            <p className="text-xs text-[#687080]">{member.role}</p>
                          </td>
                          <td className="py-3 px-4 text-xs text-[#525866]">
                            {team.shortLabel}
                            <span className="block font-mono text-[10px] text-[#687080]">
                              {team.businessUnit}
                            </span>
                          </td>
                          <td className="py-3 px-4">
                            <div className="flex flex-wrap gap-1">
                              {ATTENDANCE_STATUSES.map((st) => {
                                const active = rec?.status === st.id;
                                return (
                                  <button
                                    key={st.id}
                                    type="button"
                                    onClick={() => void handleQuickAttendanceMark(member, st.id)}
                                    className={`px-2 py-1 text-[10px] font-semibold rounded transition-colors ${
                                      active
                                        ? `${st.bgClass} ${st.textClass} ring-1 ring-current`
                                        : 'bg-[#F7F7F5] text-[#525866] hover:bg-[#EAEAE4]'
                                    }`}
                                  >
                                    {st.label}
                                  </button>
                                );
                              })}
                            </div>
                          </td>
                          <td className="py-3 px-4 font-mono text-xs text-[#525866] tabular-nums">
                            {rec && (rec.checkIn || rec.checkOut)
                              ? `${rec.checkIn || '—'} – ${rec.checkOut || '—'}`
                              : '—'}
                          </td>
                          <td className="py-3 px-4 text-right font-mono text-xs tabular-nums text-[#0A0A0A]">
                            {rec ? `${rec.hoursWorked}h` : '—'}
                          </td>
                          <td className="py-3 px-4 text-right whitespace-nowrap">
                            <div className="inline-flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => openAttendanceModal(member, rec)}
                                aria-label={`Edit attendance for ${member.name}`}
                                className="p-1.5 text-[#687080] hover:text-[#0A0A0A] rounded"
                              >
                                <Pencil className="w-4 h-4" />
                              </button>
                              {rec && (
                                <button
                                  type="button"
                                  onClick={() => onDeleteAttendance(rec)}
                                  aria-label={`Delete attendance for ${member.name}`}
                                  className="p-1.5 text-[#687080] hover:text-[#DC2626] rounded"
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* TAB 3: LEAVE REQUESTS */}
      {tab === 'leave' && (
        <div className="space-y-4">
          <div className="bg-white border border-[#E5E5E2] rounded-lg p-3 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              {(['all', 'pending', 'approved', 'rejected'] as const).map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setLeaveFilter(st)}
                  className={`px-3 py-1 text-xs font-semibold rounded capitalize transition-colors ${
                    leaveFilter === st
                      ? 'bg-[#0A0A0A] text-white'
                      : 'text-[#525866] hover:bg-[#F2F2EE]'
                  }`}
                >
                  {st}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => {
                setLeaveError(null);
                setLeaveForm({
                  memberId: unitMembers.find((m) => m.active)?.id || '',
                  leaveType: 'annual',
                  startDate: todayIso,
                  endDate: todayIso,
                  reason: '',
                });
                setShowLeaveModal(true);
              }}
              disabled={unitMembers.length === 0}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-[#0A0A0A] hover:bg-[#222222] rounded-md disabled:opacity-50"
            >
              <Plus className="w-3.5 h-3.5" />
              New request
            </button>
          </div>

          {filteredLeaves.length === 0 ? (
            <div className="bg-white border border-[#E5E5E2] rounded-lg py-14 px-6 text-center text-sm text-[#687080]">
              {unitLeaves.length === 0
                ? 'No leave or WFH requests logged yet.'
                : 'No leave requests match this status filter.'}
            </div>
          ) : (
            <div className="bg-white border border-[#E5E5E2] rounded-lg overflow-x-auto">
              <table className="w-full text-left border-collapse min-w-[820px]">
                <thead>
                  <tr className="border-b border-[#E5E5E2] text-xs font-medium text-[#687080] bg-[#FAF9F7]">
                    <th className="py-3 px-4">Member</th>
                    <th className="py-3 px-4">Type</th>
                    <th className="py-3 px-4">Dates</th>
                    <th className="py-3 px-4 text-right">Days</th>
                    <th className="py-3 px-4">Reason</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E5E5E2] text-sm">
                  {filteredLeaves.map((lv) => {
                    const typeLabel =
                      LEAVE_TYPES.find((t) => t.id === lv.leaveType)?.label ?? lv.leaveType;
                    const stMeta =
                      LEAVE_STATUSES.find((s) => s.id === lv.status) ?? LEAVE_STATUSES[0];
                    return (
                      <tr key={lv.id} className="hover:bg-[#F7F7F5] transition-colors">
                        <td className="py-3 px-4">
                          <p className="font-semibold text-[#0A0A0A]">{lv.memberName}</p>
                          <p className="text-[11px] text-[#687080]">
                            {getFunctionalTeamMeta(lv.functionalTeam).shortLabel} ·{' '}
                            {lv.businessUnit}
                          </p>
                        </td>
                        <td className="py-3 px-4 text-xs text-[#525866]">{typeLabel}</td>
                        <td className="py-3 px-4 font-mono text-xs text-[#0A0A0A] tabular-nums">
                          {lv.startDate}
                          {lv.endDate !== lv.startDate ? ` → ${lv.endDate}` : ''}
                        </td>
                        <td className="py-3 px-4 text-right font-mono text-xs tabular-nums text-[#0A0A0A]">
                          {lv.days}
                        </td>
                        <td className="py-3 px-4 text-xs text-[#525866] max-w-[220px] truncate">
                          {lv.reason || '—'}
                        </td>
                        <td className="py-3 px-4">
                          <span
                            className={`px-2 py-0.5 text-[11px] font-semibold rounded ${stMeta.bgClass} ${stMeta.textClass}`}
                          >
                            {stMeta.label}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1">
                            {lv.status !== 'approved' && (
                              <button
                                type="button"
                                onClick={() => void onUpdateLeaveStatus(lv, 'approved')}
                                aria-label={`Approve leave for ${lv.memberName}`}
                                className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-semibold bg-[#DCFCE7] text-[#15803D] hover:bg-[#BBF7D0] rounded"
                              >
                                <Check className="w-3 h-3" />
                                Approve
                              </button>
                            )}
                            {lv.status !== 'rejected' && (
                              <button
                                type="button"
                                onClick={() => void onUpdateLeaveStatus(lv, 'rejected')}
                                aria-label={`Reject leave for ${lv.memberName}`}
                                className="px-2 py-1 text-[11px] font-semibold text-[#DC2626] hover:bg-[#FEE2E2] rounded"
                              >
                                Reject
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => onDeleteLeave(lv)}
                              aria-label={`Delete leave request for ${lv.memberName}`}
                              className="p-1.5 text-[#687080] hover:text-[#DC2626] rounded"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* TAB 4: TEAMS & CAPACITY */}
      {tab === 'capacity' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <section className="lg:col-span-7 bg-white border border-[#E5E5E2] rounded-lg p-6">
            <h2 className="text-sm font-semibold text-[#0A0A0A]">
              Weekly Capacity by Functional Team
            </h2>
            <p className="text-xs text-[#687080] mt-0.5">
              Active hours available per week across Akshar&apos;s functional teams
            </p>
            <div className="mt-5 h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={visibleTeams}
                  margin={{ top: 8, right: 12, left: 0, bottom: 32 }}
                >
                  <XAxis
                    dataKey="shortLabel"
                    tick={{ fill: '#525866', fontSize: 10 }}
                    angle={-30}
                    textAnchor="end"
                    axisLine={{ stroke: '#E4E6EB' }}
                    tickLine={false}
                    interval={0}
                  />
                  <YAxis
                    tick={{ fill: '#687080', fontSize: 11 }}
                    axisLine={false}
                    tickLine={false}
                    width={42}
                  />
                  <Tooltip
                    formatter={(val) => [`${val}h/wk`, 'Capacity']}
                    contentStyle={{ borderColor: '#E4E6EB', borderRadius: 6, fontSize: 12 }}
                  />
                  <Bar dataKey="weeklyCapacityHours" fill="#FECD04" radius={[4, 4, 0, 0]} maxBarSize={36} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </section>

          <section className="lg:col-span-5 bg-white border border-[#E5E5E2] rounded-lg overflow-hidden">
            <div className="px-5 py-4 border-b border-[#E5E5E2]">
              <h2 className="text-sm font-semibold text-[#0A0A0A]">12 Functional Teams</h2>
              <p className="text-xs text-[#687080] mt-0.5">Active headcount and capacity</p>
            </div>
            <div className="divide-y divide-[#F0F1F4] max-h-[340px] overflow-y-auto">
              {visibleTeams.map((t) => (
                <div
                  key={t.teamId}
                  className="px-5 py-3 flex items-center justify-between gap-3 hover:bg-[#F7F7F5]"
                >
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-[#0A0A0A] truncate">{t.label}</p>
                    <p className="font-mono text-[10px] text-[#687080]">{t.businessUnit}</p>
                  </div>
                  <div className="text-right shrink-0 flex items-center gap-3">
                    <span className="font-mono text-xs text-[#525866] tabular-nums">
                      {t.activeMembers} · {t.weeklyCapacityHours}h
                    </span>
                    <button
                      type="button"
                      onClick={() => openNewMemberModal(t.teamId)}
                      aria-label={`Add member to ${t.label}`}
                      className="p-1 text-[#687080] hover:text-[#0A0A0A] rounded hover:bg-[#EAEAE4]"
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* CRM Ownership Table */}
          {unitMembers.length > 0 && (
            <section className="lg:col-span-12 bg-white border border-[#E5E5E2] rounded-lg overflow-hidden">
              <div className="px-6 py-4 border-b border-[#E5E5E2]">
                <h2 className="text-sm font-semibold text-[#0A0A0A]">
                  CRM Pipeline Ownership by Member
                </h2>
                <p className="text-xs text-[#687080] mt-0.5">
                  Automatically linked by matching Lead Owner name in CRM
                </p>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse min-w-[640px]">
                  <thead>
                    <tr className="border-b border-[#E5E5E2] text-xs font-medium text-[#687080] bg-[#FAF9F7]">
                      <th className="py-3 px-6">Member</th>
                      <th className="py-3 px-4">Team</th>
                      <th className="py-3 px-4 text-right">Leads</th>
                      <th className="py-3 px-4 text-right">Opportunities</th>
                      <th className="py-3 px-4 text-right">Open Pipeline</th>
                      <th className="py-3 px-6 text-right">Pending Steps</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E5E5E2] text-sm">
                    {unitMembers.map((m) => {
                      const load = crmWorkload[m.id];
                      return (
                        <tr key={m.id} className="hover:bg-[#F7F7F5]">
                          <td className="py-3 px-6 font-medium text-[#0A0A0A]">{m.name}</td>
                          <td className="py-3 px-4 text-xs text-[#525866]">
                            {getFunctionalTeamMeta(m.department).label}
                          </td>
                          <td className="py-3 px-4 text-right font-mono tabular-nums">
                            {load?.leadsCount ?? 0}
                          </td>
                          <td className="py-3 px-4 text-right font-mono tabular-nums">
                            {load?.opportunitiesCount ?? 0}
                          </td>
                          <td className="py-3 px-4 text-right font-mono tabular-nums">
                            {formatCurrency(load?.openPipelineValue ?? 0, 'INR')}
                          </td>
                          <td className="py-3 px-6 text-right font-mono tabular-nums text-[#8A6D00]">
                            {load?.pendingActivities ?? 0}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </section>
          )}
        </div>
      )}

      {/* ADD / EDIT TEAM MEMBER MODAL */}
      {showMemberModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#14161A]/45 px-4 py-6"
          role="dialog"
          aria-modal="true"
          aria-labelledby="wf-member-modal-title"
        >
          <div className="w-full max-w-lg max-h-full overflow-y-auto bg-white border border-[#E5E5E2] rounded-lg p-6">
            <div className="flex items-center justify-between pb-4 border-b border-[#E5E5E2]">
              <h2 id="wf-member-modal-title" className="text-base font-semibold text-[#0A0A0A]">
                {editingMember ? 'Edit team member' : 'Add team member'}
              </h2>
              <button
                type="button"
                onClick={() => setShowMemberModal(false)}
                aria-label="Close modal"
                className="p-1 text-[#687080] hover:text-[#0A0A0A]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={(e) => void handleSaveMember(e)} className="mt-4 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="sm:col-span-2">
                  <label htmlFor="wf-m-name" className="block text-xs font-medium text-[#525866] mb-1">
                    Full name *
                  </label>
                  <input
                    id="wf-m-name"
                    type="text"
                    required
                    value={memberForm.name}
                    onChange={(e) => setMemberForm({ ...memberForm, name: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-[#D0D5DD] rounded-md"
                  />
                </div>
                <div>
                  <label htmlFor="wf-m-email" className="block text-xs font-medium text-[#525866] mb-1">
                    Email
                  </label>
                  <input
                    id="wf-m-email"
                    type="email"
                    value={memberForm.email}
                    onChange={(e) => setMemberForm({ ...memberForm, email: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-[#D0D5DD] rounded-md"
                  />
                </div>
                <div>
                  <label htmlFor="wf-m-role" className="block text-xs font-medium text-[#525866] mb-1">
                    Role / Title *
                  </label>
                  <input
                    id="wf-m-role"
                    type="text"
                    required
                    value={memberForm.role}
                    onChange={(e) => setMemberForm({ ...memberForm, role: e.target.value })}
                    placeholder="e.g. Sales Executive"
                    className="w-full px-3 py-2 text-sm border border-[#D0D5DD] rounded-md"
                  />
                </div>
                <div>
                  <label htmlFor="wf-m-team" className="block text-xs font-medium text-[#525866] mb-1">
                    Functional Team
                  </label>
                  <select
                    id="wf-m-team"
                    value={memberForm.department}
                    onChange={(e) =>
                      setMemberForm({ ...memberForm, department: e.target.value as FunctionalTeam })
                    }
                    className="w-full px-3 py-2 text-sm bg-white border border-[#D0D5DD] rounded-md"
                  >
                    {FUNCTIONAL_TEAMS.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.label} ({t.businessUnit})
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="wf-m-emp" className="block text-xs font-medium text-[#525866] mb-1">
                    Employment Type
                  </label>
                  <select
                    id="wf-m-emp"
                    value={memberForm.employmentType}
                    onChange={(e) =>
                      setMemberForm({
                        ...memberForm,
                        employmentType: e.target.value as EmploymentType,
                      })
                    }
                    className="w-full px-3 py-2 text-sm bg-white border border-[#D0D5DD] rounded-md"
                  >
                    {EMPLOYMENT_TYPES.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="wf-m-cap" className="block text-xs font-medium text-[#525866] mb-1">
                    Weekly Capacity (hrs)
                  </label>
                  <input
                    id="wf-m-cap"
                    type="number"
                    min="0"
                    max="168"
                    value={memberForm.weeklyCapacityHours}
                    onChange={(e) =>
                      setMemberForm({ ...memberForm, weeklyCapacityHours: e.target.value })
                    }
                    className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-[#D0D5DD] rounded-md"
                  />
                </div>
                <div>
                  <label htmlFor="wf-m-rate" className="block text-xs font-medium text-[#525866] mb-1">
                    Hourly Rate (₹ INR)
                  </label>
                  <input
                    id="wf-m-rate"
                    type="number"
                    min="0"
                    step="any"
                    value={memberForm.hourlyRate}
                    onChange={(e) => setMemberForm({ ...memberForm, hourlyRate: e.target.value })}
                    className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-[#D0D5DD] rounded-md"
                  />
                </div>
              </div>
              {memberError && <p className="text-xs text-[#DC2626]">{memberError}</p>}
              <div className="pt-3 border-t border-[#E5E5E2] flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowMemberModal(false)}
                  className="px-4 py-2 text-sm font-medium border border-[#D0D5DD] rounded-md"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingMember}
                  className="px-4 py-2 text-sm font-semibold text-white bg-[#0A0A0A] hover:bg-[#222222] rounded-md disabled:opacity-60"
                >
                  {savingMember ? 'Saving...' : editingMember ? 'Save changes' : 'Add member'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* LOG / EDIT ATTENDANCE MODAL */}
      {showAttendanceModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#14161A]/45 px-4 py-6"
          role="dialog"
          aria-modal="true"
          aria-labelledby="wf-att-modal-title"
        >
          <div className="w-full max-w-md bg-white border border-[#E5E5E2] rounded-lg p-6">
            <div className="flex items-center justify-between pb-4 border-b border-[#E5E5E2]">
              <h2 id="wf-att-modal-title" className="text-base font-semibold text-[#0A0A0A]">
                {editingAttendance ? 'Edit attendance' : 'Log attendance'}
              </h2>
              <button
                type="button"
                onClick={() => setShowAttendanceModal(false)}
                aria-label="Close modal"
                className="p-1 text-[#687080] hover:text-[#0A0A0A]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={(e) => void handleSaveAttendance(e)} className="mt-4 space-y-4">
              <div>
                <label htmlFor="wf-a-member" className="block text-xs font-medium text-[#525866] mb-1">
                  Team Member
                </label>
                <select
                  id="wf-a-member"
                  disabled={Boolean(editingAttendance)}
                  value={attForm.memberId}
                  onChange={(e) => setAttForm({ ...attForm, memberId: e.target.value })}
                  className="w-full px-3 py-2 text-sm bg-white border border-[#D0D5DD] rounded-md disabled:bg-[#F7F7F5]"
                >
                  {members.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.name} ({getFunctionalTeamMeta(m.department).shortLabel})
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="wf-a-date" className="block text-xs font-medium text-[#525866] mb-1">
                    Date
                  </label>
                  <input
                    id="wf-a-date"
                    type="date"
                    disabled={Boolean(editingAttendance)}
                    value={attForm.date}
                    onChange={(e) => setAttForm({ ...attForm, date: e.target.value })}
                    className="w-full px-3 py-2 text-sm font-mono border border-[#D0D5DD] rounded-md disabled:bg-[#F7F7F5]"
                  />
                </div>
                <div>
                  <label htmlFor="wf-a-status" className="block text-xs font-medium text-[#525866] mb-1">
                    Status
                  </label>
                  <select
                    id="wf-a-status"
                    value={attForm.status}
                    onChange={(e) =>
                      setAttForm({ ...attForm, status: e.target.value as AttendanceStatus })
                    }
                    className="w-full px-3 py-2 text-sm bg-white border border-[#D0D5DD] rounded-md"
                  >
                    {ATTENDANCE_STATUSES.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="wf-a-in" className="block text-xs font-medium text-[#525866] mb-1">
                    Check In
                  </label>
                  <input
                    id="wf-a-in"
                    type="time"
                    value={attForm.checkIn}
                    onChange={(e) => setAttForm({ ...attForm, checkIn: e.target.value })}
                    className="w-full px-3 py-2 text-sm font-mono border border-[#D0D5DD] rounded-md"
                  />
                </div>
                <div>
                  <label htmlFor="wf-a-out" className="block text-xs font-medium text-[#525866] mb-1">
                    Check Out
                  </label>
                  <input
                    id="wf-a-out"
                    type="time"
                    value={attForm.checkOut}
                    onChange={(e) => setAttForm({ ...attForm, checkOut: e.target.value })}
                    className="w-full px-3 py-2 text-sm font-mono border border-[#D0D5DD] rounded-md"
                  />
                </div>
              </div>
              <div>
                <label htmlFor="wf-a-hours" className="block text-xs font-medium text-[#525866] mb-1">
                  Hours Worked
                </label>
                <input
                  id="wf-a-hours"
                  type="number"
                  min="0"
                  max="24"
                  step="0.5"
                  value={attForm.hoursWorked}
                  onChange={(e) => setAttForm({ ...attForm, hoursWorked: e.target.value })}
                  className="w-full px-3 py-2 text-sm font-mono border border-[#D0D5DD] rounded-md"
                />
              </div>
              <div>
                <label htmlFor="wf-a-notes" className="block text-xs font-medium text-[#525866] mb-1">
                  Notes
                </label>
                <input
                  id="wf-a-notes"
                  type="text"
                  value={attForm.notes}
                  onChange={(e) => setAttForm({ ...attForm, notes: e.target.value })}
                  placeholder="Optional note"
                  className="w-full px-3 py-2 text-sm border border-[#D0D5DD] rounded-md"
                />
              </div>
              {attError && <p className="text-xs text-[#DC2626]">{attError}</p>}
              <div className="pt-3 border-t border-[#E5E5E2] flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowAttendanceModal(false)}
                  className="px-4 py-2 text-sm font-medium border border-[#D0D5DD] rounded-md"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingAtt}
                  className="px-4 py-2 text-sm font-semibold text-white bg-[#0A0A0A] hover:bg-[#222222] rounded-md disabled:opacity-60"
                >
                  {savingAtt ? 'Saving...' : 'Save attendance'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* LOG LEAVE REQUEST MODAL */}
      {showLeaveModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#14161A]/45 px-4 py-6"
          role="dialog"
          aria-modal="true"
          aria-labelledby="wf-leave-modal-title"
        >
          <div className="w-full max-w-md bg-white border border-[#E5E5E2] rounded-lg p-6">
            <div className="flex items-center justify-between pb-4 border-b border-[#E5E5E2]">
              <h2 id="wf-leave-modal-title" className="text-base font-semibold text-[#0A0A0A]">
                New leave request
              </h2>
              <button
                type="button"
                onClick={() => setShowLeaveModal(false)}
                aria-label="Close modal"
                className="p-1 text-[#687080] hover:text-[#0A0A0A]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={(e) => void handleSaveLeave(e)} className="mt-4 space-y-4">
              <div>
                <label htmlFor="wf-l-member" className="block text-xs font-medium text-[#525866] mb-1">
                  Team Member
                </label>
                <select
                  id="wf-l-member"
                  value={leaveForm.memberId}
                  onChange={(e) => setLeaveForm({ ...leaveForm, memberId: e.target.value })}
                  className="w-full px-3 py-2 text-sm bg-white border border-[#D0D5DD] rounded-md"
                >
                  {members.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.name} ({getFunctionalTeamMeta(m.department).shortLabel})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="wf-l-type" className="block text-xs font-medium text-[#525866] mb-1">
                  Leave Type
                </label>
                <select
                  id="wf-l-type"
                  value={leaveForm.leaveType}
                  onChange={(e) =>
                    setLeaveForm({ ...leaveForm, leaveType: e.target.value as LeaveType })
                  }
                  className="w-full px-3 py-2 text-sm bg-white border border-[#D0D5DD] rounded-md"
                >
                  {LEAVE_TYPES.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.label}
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="wf-l-start" className="block text-xs font-medium text-[#525866] mb-1">
                    Start Date
                  </label>
                  <input
                    id="wf-l-start"
                    type="date"
                    value={leaveForm.startDate}
                    onChange={(e) => setLeaveForm({ ...leaveForm, startDate: e.target.value })}
                    className="w-full px-3 py-2 text-sm font-mono border border-[#D0D5DD] rounded-md"
                  />
                </div>
                <div>
                  <label htmlFor="wf-l-end" className="block text-xs font-medium text-[#525866] mb-1">
                    End Date
                  </label>
                  <input
                    id="wf-l-end"
                    type="date"
                    value={leaveForm.endDate}
                    onChange={(e) => setLeaveForm({ ...leaveForm, endDate: e.target.value })}
                    className="w-full px-3 py-2 text-sm font-mono border border-[#D0D5DD] rounded-md"
                  />
                </div>
              </div>
              <p className="text-xs text-[#687080] tabular-nums">
                Duration:{' '}
                <span className="font-mono font-semibold text-[#0A0A0A]">
                  {calculateLeaveDays(leaveForm.startDate, leaveForm.endDate)} day(s)
                </span>
              </p>
              <div>
                <label htmlFor="wf-l-reason" className="block text-xs font-medium text-[#525866] mb-1">
                  Reason
                </label>
                <textarea
                  id="wf-l-reason"
                  rows={3}
                  value={leaveForm.reason}
                  onChange={(e) => setLeaveForm({ ...leaveForm, reason: e.target.value })}
                  placeholder="Optional reason or handover note"
                  className="w-full px-3 py-2 text-sm border border-[#D0D5DD] rounded-md"
                />
              </div>
              {leaveError && <p className="text-xs text-[#DC2626]">{leaveError}</p>}
              <div className="pt-3 border-t border-[#E5E5E2] flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowLeaveModal(false)}
                  className="px-4 py-2 text-sm font-medium border border-[#D0D5DD] rounded-md"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingLeave}
                  className="px-4 py-2 text-sm font-semibold text-white bg-[#0A0A0A] hover:bg-[#222222] rounded-md disabled:opacity-60"
                >
                  {savingLeave ? 'Submitting...' : 'Submit request'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
