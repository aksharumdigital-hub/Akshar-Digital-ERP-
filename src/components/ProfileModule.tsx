import { useEffect, useState, type FormEvent } from 'react';
import {
  Briefcase,
  CheckCircle2,
  Clock,
  Globe,
  IndianRupee,
  Link2,
  Mail,
  Pencil,
  Phone,
  Plus,
  Shield,
  Trash2,
  UserCheck,
  UserCircle2,
  X,
} from 'lucide-react';
import {
  EMPLOYMENT_TYPES,
  formatCurrency,
  formatHoursCompact,
  FUNCTIONAL_TEAMS,
  getDailyTargetHours,
  getFunctionalTeamMeta,
  getMemberTeams,
  normalizeFunctionalTeam,
  sanitizeTeamMemberWritePayload,
  toggleMemberTeam,
  WORK_MODES,
} from '../lib/domain';
import { LanguageSelector, useLanguage } from '../lib/i18n';
import type {
  EmploymentType,
  ErpPermissionModule,
  FunctionalTeam,
  PermissionLevel,
  TeamMember,
  WorkMode,
} from '../types/crm';

interface ProfileModuleProps {
  currentUserUid: string;
  currentUserName: string;
  currentUserEmail: string;
  linkedMember: TeamMember | null;
  isPrimaryAdmin: boolean;
  isCrmAdmin: boolean;
  userPermissions: Record<ErpPermissionModule, PermissionLevel>;
  onCreateMember: (
    data: Omit<TeamMember, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>
  ) => Promise<void>;
  onUpdateMember: (
    memberId: string,
    data: Omit<TeamMember, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>
  ) => Promise<void>;
  onDeleteMember: (member: TeamMember) => void;
  onSyncMyLink?: () => Promise<void>;
}

const PERMISSION_LABELS: Record<ErpPermissionModule, string> = {
  my_day: 'My Day',
  bi: 'BI Dashboards',
  crm: 'CRM & Leads',
  tasks: 'Tasks',
  projects: 'Projects',
  discussions: 'Discussions',
  clients: 'Clients',
  finance: 'Finance',
  approvals: 'Approvals',
  rewards: 'Rewards & XP',
  notifications: 'Alerts',
  workforce: 'Workforce & HRMS',
};

const LEVEL_BADGE: Record<PermissionLevel, string> = {
  admin: 'bg-[#0A0A0A] text-[#FECD04]',
  edit: 'bg-[#DCFCE7] text-[#15803D]',
  view: 'bg-[#E0F2FE] text-[#0369A1]',
  none: 'bg-[#F2F2EE] text-[#687080]',
};

interface ProfileFormState {
  name: string;
  email: string;
  phone: string;
  role: string;
  department: FunctionalTeam;
  departments: FunctionalTeam[];
  employmentType: EmploymentType;
  workMode: WorkMode;
  employeeCode: string;
  managerName: string;
  joiningDate: string;
  weeklyCapacityHours: string;
  hourlyRate: string;
  monthlySalary: string;
  notes: string;
}

function buildFormState(
  member: TeamMember | null,
  fallbackName: string,
  fallbackEmail: string
): ProfileFormState {
  const primaryDept = normalizeFunctionalTeam(member?.department || 'operation');
  const teams = member ? getMemberTeams(member) : [primaryDept];
  return {
    name: member?.name || fallbackName || '',
    email: member?.email || fallbackEmail || '',
    phone: member?.phone || '',
    role: member?.role || 'Team Member',
    department: primaryDept,
    departments: teams,
    employmentType: member?.employmentType || 'full_time',
    workMode: member?.workMode || 'office',
    employeeCode: member?.employeeCode || '',
    managerName: member?.managerName || '',
    joiningDate: member?.joiningDate || '',
    weeklyCapacityHours: String(member?.weeklyCapacityHours ?? 40),
    hourlyRate: String(member?.hourlyRate ?? 0),
    monthlySalary: String(member?.monthlySalary ?? 0),
    notes: member?.notes || '',
  };
}

export function ProfileModule({
  currentUserUid,
  currentUserName,
  currentUserEmail,
  linkedMember,
  isPrimaryAdmin,
  isCrmAdmin,
  userPermissions,
  onCreateMember,
  onUpdateMember,
  onDeleteMember,
  onSyncMyLink,
}: ProfileModuleProps) {
  const { t } = useLanguage();
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [form, setForm] = useState<ProfileFormState>(() =>
    buildFormState(linkedMember, currentUserName, currentUserEmail)
  );

  useEffect(() => {
    if (!editing) {
      setForm(buildFormState(linkedMember, currentUserName, currentUserEmail));
    }
  }, [linkedMember, currentUserName, currentUserEmail, editing]);

  const canDelete = Boolean(
    linkedMember && (isPrimaryAdmin || linkedMember.ownerId === currentUserUid)
  );

  const memberTeams = linkedMember ? getMemberTeams(linkedMember) : [];
  const dailyTarget = getDailyTargetHours(linkedMember?.weeklyCapacityHours);

  const startEdit = () => {
    setError(null);
    setForm(buildFormState(linkedMember, currentUserName, currentUserEmail));
    setEditing(true);
  };

  const handleToggleTeam = (teamId: FunctionalTeam) => {
    setForm((prev) => {
      const next = toggleMemberTeam(prev.departments, teamId, prev.department);
      return { ...prev, departments: next };
    });
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    const cleanName = form.name.trim();
    const cleanEmail = (form.email.trim() || currentUserEmail).toLowerCase();
    const cleanRole = form.role.trim();

    if (!cleanName) {
      setError('Full name is required.');
      return;
    }
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setError('A valid email address is required.');
      return;
    }
    if (!cleanRole) {
      setError('Role / job title is required.');
      return;
    }

    const weeklyCapacityHours = Math.min(
      168,
      Math.max(0, Number(form.weeklyCapacityHours) || 0)
    );
    const hourlyRate = Math.max(0, Number(form.hourlyRate) || 0);
    const monthlySalary = Math.max(0, Number(form.monthlySalary) || 0);
    const primaryDept = normalizeFunctionalTeam(form.department);
    const nextTeams = Array.from(new Set([primaryDept, ...form.departments]));

    const rawPayload: Omit<TeamMember, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'> = {
      name: cleanName.slice(0, 100),
      email: cleanEmail.slice(0, 160),
      role: cleanRole.slice(0, 80),
      department: primaryDept,
      departments: nextTeams,
      employmentType: form.employmentType,
      workMode: form.workMode,
      weeklyCapacityHours,
      hourlyRate,
      monthlySalary,
      employeeCode: form.employeeCode.trim().slice(0, 40),
      managerName: form.managerName.trim().slice(0, 100),
      joiningDate: form.joiningDate.trim().slice(0, 32),
      phone: form.phone.trim().slice(0, 40),
      notes: form.notes.trim().slice(0, 1000),
      active: linkedMember ? linkedMember.active : true,
      linkedUserId: currentUserUid,
      ...(linkedMember?.permissions ? { permissions: linkedMember.permissions } : {}),
    };

    const safePayload = sanitizeTeamMemberWritePayload(rawPayload, {
      isEditing: Boolean(linkedMember),
      canManagePermissions: isCrmAdmin || isPrimaryAdmin,
    });

    setSaving(true);
    try {
      if (linkedMember) {
        await onUpdateMember(linkedMember.id, safePayload);
      } else {
        await onCreateMember(safePayload);
      }
      setEditing(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save employee profile.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight text-[#0A0A0A]">
            {t('profile.title')}
          </h1>
          <p className="mt-1 text-sm text-[#687080]">{t('profile.subtitle')}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {!linkedMember && onSyncMyLink && (
            <button
              type="button"
              disabled={syncing}
              onClick={() => {
                setSyncing(true);
                void onSyncMyLink().finally(() => setSyncing(false));
              }}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-[#0A0A0A] bg-white border border-[#D0D5DD] hover:bg-[#F7F7F5] rounded-md disabled:opacity-60"
            >
              <Link2 className="w-3.5 h-3.5" />
              {syncing ? 'Syncing...' : 'Sync link'}
            </button>
          )}
          {!editing && (
            <button
              type="button"
              onClick={startEdit}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-[#0A0A0A] bg-[#FECD04] hover:bg-[#E5B800] rounded-md"
            >
              {linkedMember ? (
                <>
                  <Pencil className="w-3.5 h-3.5" />
                  {t('profile.editProfile')}
                </>
              ) : (
                <>
                  <Plus className="w-3.5 h-3.5" />
                  {t('profile.createProfile')}
                </>
              )}
            </button>
          )}
          {linkedMember && canDelete && !editing && (
            <button
              type="button"
              onClick={() => onDeleteMember(linkedMember)}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-[#B91C1C] bg-[#FEF2F2] border border-[#FECACA] hover:bg-[#FEE2E2] rounded-md"
            >
              <Trash2 className="w-3.5 h-3.5" />
              {t('profile.deleteProfile')}
            </button>
          )}
        </div>
      </div>

      {/* Hero Account Card */}
      <section className="bg-[#0A0A0A] text-white border border-[#262626] rounded-xl p-6 flex flex-col md:flex-row md:items-center justify-between gap-5">
        <div className="flex items-center gap-4 min-w-0">
          <div className="w-16 h-16 rounded-full bg-[#FECD04] text-[#0A0A0A] text-2xl font-bold flex items-center justify-center shrink-0">
            {(linkedMember?.name || currentUserName || 'A').slice(0, 1).toUpperCase()}
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-xl font-semibold truncate">
                {linkedMember?.name || currentUserName}
              </h2>
              {linkedMember?.employeeCode && (
                <span className="font-mono text-[11px] px-2 py-0.5 rounded bg-[#1F1F1F] text-[#FECD04] border border-[#333333]">
                  {linkedMember.employeeCode}
                </span>
              )}
            </div>
            <p className="text-sm text-[#D4D4D4] mt-0.5 truncate">
              {linkedMember?.role || 'Unlinked Account'} · {currentUserEmail}
            </p>
            <div className="flex flex-wrap items-center gap-2 mt-2.5">
              {linkedMember ? (
                <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded bg-[#15803D]/25 text-[#86EFAC]">
                  <CheckCircle2 className="w-3 h-3" />
                  {t('profile.linked')}
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded bg-[#FECD04]/20 text-[#FECD04]">
                  <UserCircle2 className="w-3 h-3" />
                  {t('profile.unlinked')}
                </span>
              )}
              {linkedMember && (
                <span
                  className={`text-[11px] font-semibold px-2 py-0.5 rounded ${
                    linkedMember.active
                      ? 'bg-[#1F1F1F] text-white'
                      : 'bg-[#7F1D1D]/40 text-[#FCA5A5]'
                  }`}
                >
                  {linkedMember.active ? 'Active' : 'Inactive'}
                </span>
              )}
              {isPrimaryAdmin && (
                <span className="text-[11px] font-semibold px-2 py-0.5 rounded bg-[#FECD04] text-[#0A0A0A]">
                  Primary Admin
                </span>
              )}
            </div>
          </div>
        </div>

        <div className="flex flex-col sm:items-end gap-2 shrink-0">
          <span className="text-[11px] font-medium uppercase tracking-wider text-[#9A9A9A] inline-flex items-center gap-1.5">
            <Globe className="w-3.5 h-3.5 text-[#FECD04]" />
            {t('profile.languagePref')}
          </span>
          <LanguageSelector />
        </div>
      </section>

      {/* Edit / Create Form OR Read View */}
      {editing ? (
        <section className="bg-white border border-[#E5E5E2] rounded-xl p-6">
          <div className="flex items-center justify-between pb-4 border-b border-[#E5E5E2]">
            <div>
              <h2 className="text-base font-semibold text-[#0A0A0A]">
                {linkedMember ? t('profile.editProfile') : t('profile.createProfile')}
              </h2>
              <p className="text-xs text-[#687080] mt-0.5">
                Changes save directly to your linked Workforce &amp; HRMS employee record.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setEditing(false)}
              aria-label="Cancel editing"
              className="p-1.5 text-[#687080] hover:text-[#0A0A0A] rounded"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <form onSubmit={(e) => void handleSubmit(e)} className="mt-5 space-y-5">
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-medium text-[#525866] mb-1">
                  Full Name *
                </label>
                <input
                  required
                  value={form.name}
                  onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                  className="w-full px-3 py-2 text-sm border border-[#D0D5DD] rounded-md"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#525866] mb-1">
                  Work Email *
                </label>
                <input
                  required
                  type="email"
                  value={form.email}
                  onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
                  className="w-full px-3 py-2 text-sm border border-[#D0D5DD] rounded-md"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#525866] mb-1">
                  Phone Number
                </label>
                <input
                  value={form.phone}
                  onChange={(e) => setForm((f) => ({ ...f, phone: e.target.value }))}
                  placeholder="+91 98765 43210"
                  className="w-full px-3 py-2 text-sm border border-[#D0D5DD] rounded-md"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#525866] mb-1">
                  Role / Designation *
                </label>
                <input
                  required
                  value={form.role}
                  onChange={(e) => setForm((f) => ({ ...f, role: e.target.value }))}
                  placeholder="e.g., Senior Designer"
                  className="w-full px-3 py-2 text-sm border border-[#D0D5DD] rounded-md"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#525866] mb-1">
                  Primary Team / Department
                </label>
                <select
                  value={form.department}
                  onChange={(e) => {
                    const nextPrimary = e.target.value as FunctionalTeam;
                    setForm((f) => ({
                      ...f,
                      department: nextPrimary,
                      departments: Array.from(new Set([nextPrimary, ...f.departments])),
                    }));
                  }}
                  className="w-full px-3 py-2 text-sm bg-white border border-[#D0D5DD] rounded-md"
                >
                  {FUNCTIONAL_TEAMS.map((team) => (
                    <option key={team.id} value={team.id}>
                      {team.label} ({team.businessUnit})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-[#525866] mb-1">
                  Employee Code
                </label>
                <input
                  value={form.employeeCode}
                  onChange={(e) => setForm((f) => ({ ...f, employeeCode: e.target.value }))}
                  placeholder="e.g., ADCA-014"
                  className="w-full px-3 py-2 text-sm font-mono border border-[#D0D5DD] rounded-md"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#525866] mb-1">
                  Employment Type
                </label>
                <select
                  value={form.employmentType}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, employmentType: e.target.value as EmploymentType }))
                  }
                  className="w-full px-3 py-2 text-sm bg-white border border-[#D0D5DD] rounded-md"
                >
                  {EMPLOYMENT_TYPES.map((type) => (
                    <option key={type.id} value={type.id}>
                      {type.label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-[#525866] mb-1">
                  Work Mode
                </label>
                <select
                  value={form.workMode}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, workMode: e.target.value as WorkMode }))
                  }
                  className="w-full px-3 py-2 text-sm bg-white border border-[#D0D5DD] rounded-md"
                >
                  {WORK_MODES.map((mode) => (
                    <option key={mode.id} value={mode.id}>
                      {mode.label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-[#525866] mb-1">
                  Reporting Manager
                </label>
                <input
                  value={form.managerName}
                  onChange={(e) => setForm((f) => ({ ...f, managerName: e.target.value }))}
                  placeholder="Manager name"
                  className="w-full px-3 py-2 text-sm border border-[#D0D5DD] rounded-md"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#525866] mb-1">
                  Joining Date
                </label>
                <input
                  type="date"
                  value={form.joiningDate}
                  onChange={(e) => setForm((f) => ({ ...f, joiningDate: e.target.value }))}
                  className="w-full px-3 py-2 text-sm border border-[#D0D5DD] rounded-md"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#525866] mb-1">
                  Weekly Capacity (Hours)
                </label>
                <input
                  type="number"
                  min="0"
                  max="168"
                  step="0.5"
                  value={form.weeklyCapacityHours}
                  onChange={(e) => setForm((f) => ({ ...f, weeklyCapacityHours: e.target.value }))}
                  className="w-full px-3 py-2 text-sm font-mono border border-[#D0D5DD] rounded-md"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#525866] mb-1">
                  Hourly Rate (₹ INR)
                </label>
                <input
                  type="number"
                  min="0"
                  step="any"
                  value={form.hourlyRate}
                  onChange={(e) => setForm((f) => ({ ...f, hourlyRate: e.target.value }))}
                  className="w-full px-3 py-2 text-sm font-mono border border-[#D0D5DD] rounded-md"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#525866] mb-1">
                  Monthly Salary (₹ INR)
                </label>
                <input
                  type="number"
                  min="0"
                  step="any"
                  value={form.monthlySalary}
                  onChange={(e) => setForm((f) => ({ ...f, monthlySalary: e.target.value }))}
                  className="w-full px-3 py-2 text-sm font-mono border border-[#D0D5DD] rounded-md"
                />
              </div>
            </div>

            {/* Multi-Team Membership */}
            <div>
              <p className="text-xs font-medium text-[#525866] mb-2">
                Assigned Teams (synced with Discussions &amp; Workforce)
              </p>
              <div className="flex flex-wrap gap-2">
                {FUNCTIONAL_TEAMS.map((team) => {
                  const selected = form.departments.includes(team.id);
                  const isPrimary = form.department === team.id;
                  return (
                    <button
                      key={team.id}
                      type="button"
                      onClick={() => handleToggleTeam(team.id)}
                      className={`px-2.5 py-1.5 text-xs font-medium rounded-md border transition-colors ${
                        isPrimary
                          ? 'bg-[#0A0A0A] text-[#FECD04] border-[#0A0A0A]'
                          : selected
                            ? 'bg-[#FFF8D6] text-[#0A0A0A] border-[#FECD04]'
                            : 'bg-white text-[#525866] border-[#E5E5E2] hover:bg-[#F7F7F5]'
                      }`}
                    >
                      {team.shortLabel}
                      {isPrimary ? ' ★' : ''}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#525866] mb-1">
                Bio / Notes
              </label>
              <textarea
                rows={3}
                value={form.notes}
                onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))}
                placeholder="Skills, responsibilities, emergency contact, or notes..."
                className="w-full px-3 py-2 text-sm border border-[#D0D5DD] rounded-md"
              />
            </div>

            {error && <p className="text-xs text-[#DC2626] font-medium">{error}</p>}

            <div className="flex items-center justify-end gap-2 pt-3 border-t border-[#E5E5E2]">
              <button
                type="button"
                onClick={() => setEditing(false)}
                className="px-4 py-2 text-xs font-medium text-[#525866] border border-[#D0D5DD] rounded-md hover:bg-[#F7F7F5]"
              >
                {t('action.cancel')}
              </button>
              <button
                type="submit"
                disabled={saving}
                className="px-4 py-2 text-xs font-semibold bg-[#0A0A0A] text-[#FECD04] rounded-md hover:bg-[#222222] disabled:opacity-60"
              >
                {saving ? t('action.saving') : t('profile.saveChanges')}
              </button>
            </div>
          </form>
        </section>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Employee Details */}
          <section className="lg:col-span-2 bg-white border border-[#E5E5E2] rounded-xl p-6 space-y-5">
            <div className="flex items-center justify-between border-b border-[#E5E5E2] pb-3">
              <h2 className="text-sm font-semibold text-[#0A0A0A]">
                Employee Details (Workforce &amp; HRMS)
              </h2>
              {linkedMember && (
                <button
                  type="button"
                  onClick={startEdit}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-[#0A0A0A] hover:underline"
                >
                  <Pencil className="w-3 h-3" />
                  {t('action.edit')}
                </button>
              )}
            </div>

            {!linkedMember ? (
              <div className="py-10 text-center space-y-3">
                <UserCircle2 className="w-10 h-10 text-[#8A92A0] mx-auto" />
                <p className="text-sm font-semibold text-[#0A0A0A]">
                  {t('profile.unlinked')}
                </p>
                <p className="text-xs text-[#687080] max-w-md mx-auto">
                  Create your employee profile to link your account with Workforce &amp; HRMS, attendance tracking, payroll, and team discussion groups.
                </p>
                <button
                  type="button"
                  onClick={startEdit}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-[#FECD04] text-[#0A0A0A] hover:bg-[#E5B800] rounded-md"
                >
                  <Plus className="w-3.5 h-3.5" />
                  {t('profile.createProfile')}
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
                <div className="p-3.5 bg-[#FAF9F7] border border-[#E5E5E2] rounded-lg">
                  <p className="text-[11px] text-[#687080] flex items-center gap-1">
                    <Mail className="w-3 h-3" /> Email
                  </p>
                  <p className="mt-1 font-medium text-[#0A0A0A] truncate">{linkedMember.email}</p>
                </div>
                <div className="p-3.5 bg-[#FAF9F7] border border-[#E5E5E2] rounded-lg">
                  <p className="text-[11px] text-[#687080] flex items-center gap-1">
                    <Phone className="w-3 h-3" /> Phone
                  </p>
                  <p className="mt-1 font-medium text-[#0A0A0A]">
                    {linkedMember.phone || 'Not added'}
                  </p>
                </div>
                <div className="p-3.5 bg-[#FAF9F7] border border-[#E5E5E2] rounded-lg">
                  <p className="text-[11px] text-[#687080] flex items-center gap-1">
                    <Briefcase className="w-3 h-3" /> Role &amp; Type
                  </p>
                  <p className="mt-1 font-medium text-[#0A0A0A]">
                    {linkedMember.role} ·{' '}
                    {EMPLOYMENT_TYPES.find((e) => e.id === linkedMember.employmentType)?.label ||
                      linkedMember.employmentType}
                  </p>
                </div>
                <div className="p-3.5 bg-[#FAF9F7] border border-[#E5E5E2] rounded-lg">
                  <p className="text-[11px] text-[#687080] flex items-center gap-1">
                    <UserCheck className="w-3 h-3" /> Work Mode &amp; Manager
                  </p>
                  <p className="mt-1 font-medium text-[#0A0A0A] capitalize">
                    {linkedMember.workMode || 'office'}
                    {linkedMember.managerName ? ` · Reports to ${linkedMember.managerName}` : ''}
                  </p>
                </div>
                <div className="p-3.5 bg-[#FAF9F7] border border-[#E5E5E2] rounded-lg">
                  <p className="text-[11px] text-[#687080] flex items-center gap-1">
                    <Clock className="w-3 h-3" /> Working Target
                  </p>
                  <p className="mt-1 font-mono font-semibold text-[#0A0A0A] tabular-nums">
                    {formatHoursCompact(dailyTarget)}/day · {linkedMember.weeklyCapacityHours}h/week
                  </p>
                </div>
                <div className="p-3.5 bg-[#FAF9F7] border border-[#E5E5E2] rounded-lg">
                  <p className="text-[11px] text-[#687080] flex items-center gap-1">
                    <IndianRupee className="w-3 h-3" /> Compensation (INR)
                  </p>
                  <p className="mt-1 font-mono font-semibold text-[#0A0A0A] tabular-nums">
                    {formatCurrency(linkedMember.monthlySalary || 0, 'INR')}/mo ·{' '}
                    {formatCurrency(linkedMember.hourlyRate || 0, 'INR')}/hr
                  </p>
                </div>
                <div className="sm:col-span-2 p-3.5 bg-[#FAF9F7] border border-[#E5E5E2] rounded-lg">
                  <p className="text-[11px] text-[#687080] mb-2">Assigned Teams</p>
                  <div className="flex flex-wrap gap-1.5">
                    {memberTeams.map((teamId) => {
                      const meta = getFunctionalTeamMeta(teamId);
                      const isPrimary = normalizeFunctionalTeam(linkedMember.department) === teamId;
                      return (
                        <span
                          key={teamId}
                          className={`text-xs font-medium px-2.5 py-1 rounded-md ${
                            isPrimary
                              ? 'bg-[#0A0A0A] text-[#FECD04]'
                              : 'bg-white text-[#0A0A0A] border border-[#E5E5E2]'
                          }`}
                        >
                          {meta.label}
                          {isPrimary ? ' (Primary)' : ''}
                        </span>
                      );
                    })}
                  </div>
                </div>
                {linkedMember.notes && (
                  <div className="sm:col-span-2 p-3.5 bg-[#FAF9F7] border border-[#E5E5E2] rounded-lg">
                    <p className="text-[11px] text-[#687080] mb-1">Bio / Notes</p>
                    <p className="text-xs text-[#0A0A0A] whitespace-pre-wrap leading-relaxed">
                      {linkedMember.notes}
                    </p>
                  </div>
                )}
              </div>
            )}
          </section>

          {/* Right Column: Permissions Summary */}
          <section className="bg-white border border-[#E5E5E2] rounded-xl p-6 space-y-4">
            <div className="border-b border-[#E5E5E2] pb-3">
              <h2 className="text-sm font-semibold text-[#0A0A0A] flex items-center gap-1.5">
                <Shield className="w-4 h-4 text-[#0A0A0A]" />
                {t('profile.permissionsTitle')}
              </h2>
              <p className="text-xs text-[#687080] mt-0.5">{t('profile.permissionsSub')}</p>
            </div>
            <ul className="space-y-2">
              {(Object.keys(PERMISSION_LABELS) as ErpPermissionModule[]).map((modId) => {
                const level = userPermissions[modId] || 'none';
                return (
                  <li key={modId} className="flex items-center justify-between text-xs">
                    <span className="text-[#525866] font-medium">{PERMISSION_LABELS[modId]}</span>
                    <span
                      className={`px-2 py-0.5 rounded font-mono text-[10px] font-semibold uppercase ${LEVEL_BADGE[level]}`}
                    >
                      {level}
                    </span>
                  </li>
                );
              })}
            </ul>
            <p className="text-[11px] text-[#687080] pt-2 border-t border-[#E5E5E2]">
              {t('profile.languagePrefSub')}
            </p>
          </section>
        </div>
      )}
    </div>
  );
}
