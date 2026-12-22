import { useMemo, useState, type FormEvent } from 'react';
import { Pencil, Plus, Trash2, X } from 'lucide-react';
import {
  BUSINESS_UNITS,
  calculateTeamStructureSummary,
  calculateTeamWorkload,
  EMPLOYMENT_TYPES,
  formatCurrency,
  FUNCTIONAL_TEAMS,
  getFunctionalTeamMeta,
  normalizeFunctionalTeam,
} from '../lib/domain';
import { teamMemberInputSchema } from '../lib/validation';
import type {
  AgencyTask,
  ApprovalItem,
  BusinessUnit,
  EmploymentType,
  FunctionalTeam,
  Project,
  TeamMember,
} from '../types/crm';

interface TeamModuleProps {
  members: TeamMember[];
  projects: Project[];
  tasks: AgencyTask[];
  approvals: ApprovalItem[];
  onCreateMember: (data: Omit<TeamMember, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>) => Promise<void>;
  onUpdateMember: (
    memberId: string,
    data: Omit<TeamMember, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>
  ) => Promise<void>;
  onToggleActive: (member: TeamMember) => Promise<void>;
  onDeleteMember: (member: TeamMember) => void;
}

const EMPTY_FORM = {
  name: '',
  email: '',
  role: '',
  department: 'founding' as FunctionalTeam,
  employmentType: 'full_time' as EmploymentType,
  hourlyRate: '75',
  weeklyCapacityHours: '40',
  active: true,
};

export function TeamModule({
  members,
  projects,
  tasks,
  approvals,
  onCreateMember,
  onUpdateMember,
  onToggleActive,
  onDeleteMember,
}: TeamModuleProps) {
  const [unitFilter, setUnitFilter] = useState<'ALL' | BusinessUnit>('ALL');
  const [teamFilter, setTeamFilter] = useState<'all' | FunctionalTeam>('all');
  const [showModal, setShowModal] = useState(false);
  const [editingMember, setEditingMember] = useState<TeamMember | null>(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const todayIso = new Date().toISOString().slice(0, 10);

  const workloadByMember = useMemo(
    () => calculateTeamWorkload(members, projects),
    [members, projects]
  );

  const teamSummary = useMemo(
    () =>
      calculateTeamStructureSummary({
        members,
        tasks,
        projects,
        approvals,
        todayIso,
      }),
    [members, tasks, projects, approvals, todayIso]
  );

  const visibleTeams = useMemo(
    () =>
      unitFilter === 'ALL'
        ? FUNCTIONAL_TEAMS
        : FUNCTIONAL_TEAMS.filter((t) => t.businessUnit === unitFilter),
    [unitFilter]
  );

  const filteredMembers = useMemo(
    () =>
      members.filter((m) => {
        const normalized = normalizeFunctionalTeam(m.department);
        const meta = getFunctionalTeamMeta(normalized);
        if (unitFilter !== 'ALL' && meta.businessUnit !== unitFilter) return false;
        if (teamFilter !== 'all' && normalized !== teamFilter) return false;
        return true;
      }),
    [members, unitFilter, teamFilter]
  );

  const activeCount = members.filter((m) => m.active).length;
  const totalWeeklyCapacity = members
    .filter((m) => m.active)
    .reduce((sum, m) => sum + m.weeklyCapacityHours, 0);

  const openNew = (defaultTeam?: FunctionalTeam) => {
    setEditingMember(null);
    const chosenTeam = defaultTeam ?? (teamFilter === 'all' ? 'founding' : teamFilter);
    setForm({ ...EMPTY_FORM, department: chosenTeam });
    setFormError(null);
    setShowModal(true);
  };

  const openEdit = (member: TeamMember) => {
    setEditingMember(member);
    setForm({
      name: member.name,
      email: member.email,
      role: member.role,
      department: normalizeFunctionalTeam(member.department),
      employmentType: member.employmentType,
      hourlyRate: String(member.hourlyRate),
      weeklyCapacityHours: String(member.weeklyCapacityHours),
      active: member.active,
    });
    setFormError(null);
    setShowModal(true);
  };

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);
    const parsed = teamMemberInputSchema.safeParse({
      ...form,
      hourlyRate: Number(form.hourlyRate),
      weeklyCapacityHours: Number(form.weeklyCapacityHours),
    });
    if (!parsed.success) {
      setFormError(parsed.error.issues[0]?.message || 'Please check team member details.');
      return;
    }
    setSaving(true);
    try {
      if (editingMember) {
        await onUpdateMember(editingMember.id, parsed.data);
      } else {
        await onCreateMember(parsed.data);
      }
      setShowModal(false);
      setEditingMember(null);
    } finally {
      setSaving(false);
    }
  };

  const selectUnitFilter = (next: 'ALL' | BusinessUnit) => {
    setUnitFilter(next);
    if (next !== 'ALL' && teamFilter !== 'all') {
      const meta = getFunctionalTeamMeta(teamFilter);
      if (meta.businessUnit !== next) {
        setTeamFilter('all');
      }
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight text-[#0A0A0A]">
            Organization &amp; Teams
          </h1>
          <p className="mt-1 text-sm text-[#687080] tabular-nums">
            12 functional teams · {activeCount} active member{activeCount === 1 ? '' : 's'} · {totalWeeklyCapacity} hrs/week capacity
          </p>
        </div>
        <button
          type="button"
          onClick={() => openNew()}
          className="inline-flex items-center justify-center gap-2 px-4 py-2 text-sm font-medium text-white bg-[#0A0A0A] hover:bg-[#222222] rounded-md transition-colors whitespace-nowrap"
        >
          <Plus className="w-4 h-4" />
          Add member
        </button>
      </div>

      {/* Business Unit Scope Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex items-center p-1 bg-[#F2F4F7] rounded-md">
          <button
            type="button"
            onClick={() => selectUnitFilter('ALL')}
            className={`px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap ${
              unitFilter === 'ALL'
                ? 'bg-white text-[#0A0A0A] shadow-sm'
                : 'text-[#525866] hover:text-[#0A0A0A]'
            }`}
          >
            All Units (12)
          </button>
          {BUSINESS_UNITS.map((unit) => {
            const count = FUNCTIONAL_TEAMS.filter((t) => t.businessUnit === unit.id).length;
            return (
              <button
                key={unit.id}
                type="button"
                onClick={() => selectUnitFilter(unit.id)}
                className={`px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap ${
                  unitFilter === unit.id
                    ? 'bg-white text-[#0A0A0A] shadow-sm'
                    : 'text-[#525866] hover:text-[#0A0A0A]'
                }`}
              >
                {unit.label} ({count})
              </button>
            );
          })}
        </div>
        {teamFilter !== 'all' && (
          <button
            type="button"
            onClick={() => setTeamFilter('all')}
            className="text-xs font-medium text-[#525866] hover:text-[#0A0A0A] underline underline-offset-2"
          >
            Clear team filter ({getFunctionalTeamMeta(teamFilter).label})
          </button>
        )}
      </div>

      {/* 12 Functional Teams Matrix */}
      <section aria-label="12 Functional Teams">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
          {visibleTeams.map((team) => {
            const stats = teamSummary[team.id];
            const isSelected = teamFilter === team.id;
            return (
              <button
                key={team.id}
                type="button"
                onClick={() => setTeamFilter(isSelected ? 'all' : team.id)}
                className={`text-left p-4 rounded-lg border transition-colors ${
                  isSelected
                    ? 'bg-[#FFF8D6]/55 border-[#0A0A0A]'
                    : 'bg-white border-[#E5E5E2] hover:border-[#0A0A0A]/40'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <span className="font-mono text-[11px] font-medium text-[#687080] tabular-nums">
                    {String(team.order).padStart(2, '0')}
                  </span>
                  <span className="font-mono text-[10px] font-semibold text-[#0A0A0A] bg-[#F2F2EE] px-1.5 py-0.5 rounded">
                    {team.businessUnit}
                  </span>
                </div>
                <h2 className="mt-2 text-sm font-semibold text-[#0A0A0A] leading-snug">
                  {team.label}
                </h2>
                <div className="mt-3 pt-2.5 border-t border-[#ECECE8] grid grid-cols-2 gap-y-1 text-[11px] text-[#525866] tabular-nums">
                  <span>
                    <strong className="font-mono text-[#0A0A0A]">{stats.activeMemberCount}</strong> members
                  </span>
                  <span className="text-right">
                    <strong className="font-mono text-[#0A0A0A]">{stats.activeProjectCount}</strong> projects
                  </span>
                  <span>
                    <strong className={`font-mono ${stats.overdueTaskCount > 0 ? 'text-[#DC2626]' : 'text-[#0A0A0A]'}`}>
                      {stats.openTaskCount}
                    </strong>{' '}
                    tasks
                  </span>
                  <span className="text-right">
                    <strong className={`font-mono ${stats.pendingApprovalCount > 0 ? 'text-[#8A6D00]' : 'text-[#0A0A0A]'}`}>
                      {stats.pendingApprovalCount}
                    </strong>{' '}
                    approvals
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Roster Table */}
      <section className="space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <h2 className="text-base font-semibold text-[#0A0A0A]">
            {teamFilter === 'all' ? 'Team Roster' : `${getFunctionalTeamMeta(teamFilter).label} Roster`}
          </h2>
          <p className="text-xs text-[#687080] tabular-nums">
            Showing {filteredMembers.length} of {members.length} member{members.length === 1 ? '' : 's'}
          </p>
        </div>

        {members.length === 0 ? (
          <div className="bg-white border border-[#E5E5E2] rounded-lg py-14 px-6 text-center">
            <h3 className="text-base font-semibold text-[#0A0A0A]">Build your agency roster</h3>
            <p className="mt-1.5 text-sm text-[#687080] max-w-md mx-auto">
              Assign leads, specialists, and contractors across all 12 functional teams covering Akshar Digital, SurtieBhaiyo, and SurtieBhaiyo Studios.
            </p>
            <button
              type="button"
              onClick={() => openNew()}
              className="mt-5 inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-[#0A0A0A] hover:bg-[#222222] rounded-md"
            >
              <Plus className="w-4 h-4" />
              Add first team member
            </button>
          </div>
        ) : (
          <div className="bg-white border border-[#E5E5E2] rounded-lg overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[840px]">
              <thead>
                <tr className="border-b border-[#E5E5E2] text-xs font-medium text-[#687080]">
                  <th className="py-3 px-4">Member</th>
                  <th className="py-3 px-4">Functional Team</th>
                  <th className="py-3 px-4">Unit</th>
                  <th className="py-3 px-4">Type</th>
                  <th className="py-3 px-4 text-right">Rate / hr</th>
                  <th className="py-3 px-4 text-right">Capacity</th>
                  <th className="py-3 px-4 text-right">Active Projects</th>
                  <th className="py-3 px-4 text-right">Remaining Hrs</th>
                  <th className="py-3 px-4 text-center">Active</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5E5E2] text-sm">
                {filteredMembers.length === 0 ? (
                  <tr>
                    <td colSpan={10} className="py-10 text-center text-[#687080]">
                      No members assigned to this team yet.{' '}
                      <button
                        type="button"
                        onClick={() => openNew(teamFilter === 'all' ? undefined : teamFilter)}
                        className="font-medium text-[#0A0A0A] underline underline-offset-2"
                      >
                        Add member
                      </button>
                    </td>
                  </tr>
                ) : (
                  filteredMembers.map((member) => {
                    const wl = workloadByMember[member.id];
                    const teamMeta = getFunctionalTeamMeta(member.department);
                    return (
                      <tr key={member.id} className="hover:bg-[#F7F7F5] transition-colors">
                        <td className="py-3 px-4">
                          <p className="font-medium text-[#0A0A0A]">{member.name}</p>
                          <p className="text-xs text-[#687080]">
                            {member.role}
                            {member.email ? ` · ${member.email}` : ''}
                          </p>
                        </td>
                        <td className="py-3 px-4 text-xs font-medium text-[#0A0A0A]">
                          {teamMeta.label}
                        </td>
                        <td className="py-3 px-4 font-mono text-xs font-semibold text-[#525866]">
                          {teamMeta.businessUnit}
                        </td>
                        <td className="py-3 px-4 text-xs text-[#525866]">
                          {EMPLOYMENT_TYPES.find((t) => t.id === member.employmentType)?.label || member.employmentType}
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums text-[#0A0A0A]">
                          {formatCurrency(member.hourlyRate, 'USD')}
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums text-[#525866]">
                          {member.weeklyCapacityHours}h/wk
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums text-[#0A0A0A]">
                          {wl?.activeProjectCount ?? 0}
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums text-[#525866]">
                          {wl?.remainingHours ?? 0}h
                        </td>
                        <td className="py-3 px-4 text-center">
                          <button
                            type="button"
                            role="switch"
                            aria-checked={member.active}
                            aria-label={`Toggle ${member.name} active status`}
                            onClick={() => void onToggleActive(member)}
                            className={`w-9 h-5 rounded-full transition-colors p-0.5 ${
                              member.active ? 'bg-[#0A0A0A]' : 'bg-[#D0D5DD]'
                            }`}
                          >
                            <span
                              className={`block w-4 h-4 rounded-full bg-white transition-transform ${
                                member.active ? 'translate-x-4' : 'translate-x-0'
                              }`}
                            />
                          </button>
                        </td>
                        <td className="py-3 px-4 text-right">
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => openEdit(member)}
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
      </section>

      {showModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#14161A]/45 px-4 py-6"
          role="dialog"
          aria-modal="true"
          aria-labelledby="team-modal-title"
        >
          <div className="w-full max-w-lg max-h-full overflow-y-auto bg-white border border-[#E5E5E2] rounded-lg p-6">
            <div className="flex items-center justify-between pb-4 border-b border-[#E5E5E2]">
              <h2 id="team-modal-title" className="text-base font-semibold text-[#0A0A0A]">
                {editingMember ? 'Edit team member' : 'Add team member'}
              </h2>
              <button
                type="button"
                onClick={() => setShowModal(false)}
                aria-label="Close team modal"
                className="p-1 text-[#687080] hover:text-[#0A0A0A]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={(e) => void handleSave(e)} className="mt-5 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="tm-name" className="block text-xs font-medium text-[#525866] mb-1">
                    Full name *
                  </label>
                  <input
                    id="tm-name"
                    type="text"
                    required
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    placeholder="Aarav Shah"
                    className="w-full px-3 py-2 text-sm border border-[#D0D5DD] rounded-md"
                  />
                </div>
                <div>
                  <label htmlFor="tm-role" className="block text-xs font-medium text-[#525866] mb-1">
                    Role / title *
                  </label>
                  <input
                    id="tm-role"
                    type="text"
                    required
                    value={form.role}
                    onChange={(e) => setForm({ ...form, role: e.target.value })}
                    placeholder="Creative Director"
                    className="w-full px-3 py-2 text-sm border border-[#D0D5DD] rounded-md"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label htmlFor="tm-email" className="block text-xs font-medium text-[#525866] mb-1">
                    Email
                  </label>
                  <input
                    id="tm-email"
                    type="email"
                    value={form.email}
                    onChange={(e) => setForm({ ...form, email: e.target.value })}
                    placeholder="aarav@akshardigital.com"
                    className="w-full px-3 py-2 text-sm border border-[#D0D5DD] rounded-md"
                  />
                </div>
                <div>
                  <label htmlFor="tm-dept" className="block text-xs font-medium text-[#525866] mb-1">
                    Functional team
                  </label>
                  <select
                    id="tm-dept"
                    value={form.department}
                    onChange={(e) => setForm({ ...form, department: e.target.value as FunctionalTeam })}
                    className="w-full px-3 py-2 text-sm bg-white border border-[#D0D5DD] rounded-md"
                  >
                    {FUNCTIONAL_TEAMS.map((t) => (
                      <option key={t.id} value={t.id}>
                        {String(t.order).padStart(2, '0')}. {t.label} ({t.businessUnit})
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="tm-type" className="block text-xs font-medium text-[#525866] mb-1">
                    Employment type
                  </label>
                  <select
                    id="tm-type"
                    value={form.employmentType}
                    onChange={(e) => setForm({ ...form, employmentType: e.target.value as EmploymentType })}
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
                  <label htmlFor="tm-rate" className="block text-xs font-medium text-[#525866] mb-1">
                    Hourly rate (USD)
                  </label>
                  <input
                    id="tm-rate"
                    type="number"
                    min="0"
                    step="any"
                    value={form.hourlyRate}
                    onChange={(e) => setForm({ ...form, hourlyRate: e.target.value })}
                    className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-[#D0D5DD] rounded-md"
                  />
                </div>
                <div>
                  <label htmlFor="tm-cap" className="block text-xs font-medium text-[#525866] mb-1">
                    Weekly capacity (hrs)
                  </label>
                  <input
                    id="tm-cap"
                    type="number"
                    min="0"
                    max="168"
                    step="any"
                    value={form.weeklyCapacityHours}
                    onChange={(e) => setForm({ ...form, weeklyCapacityHours: e.target.value })}
                    className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-[#D0D5DD] rounded-md"
                  />
                </div>
              </div>
              {formError && <p className="text-xs text-[#DC2626]">{formError}</p>}
              <div className="pt-3 border-t border-[#E5E5E2] flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="px-4 py-2 text-sm font-medium text-[#0A0A0A] border border-[#D0D5DD] rounded-md hover:bg-[#F7F7F5]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-4 py-2 text-sm font-medium text-white bg-[#0A0A0A] hover:bg-[#222222] rounded-md disabled:opacity-60"
                >
                  {saving ? 'Saving...' : editingMember ? 'Save changes' : 'Add member'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
