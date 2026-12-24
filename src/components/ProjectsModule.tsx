import { useMemo, useState, type FormEvent } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Calendar,
  Clock,
  Kanban,
  List,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import {
  AGENCY_SERVICES,
  BUSINESS_UNITS,
  calculateProjectStats,
  collectUniqueSortedOptions,
  DUE_DATE_BUCKET_OPTIONS,
  formatCurrency,
  formatHoursCompact,
  FUNCTIONAL_TEAMS,
  getFunctionalTeamMeta,
  matchesDueDateBucket,
  PROJECT_SORT_OPTIONS,
  PROJECT_STATUSES,
  sortProjects,
  type DueDateBucketFilter,
  type ProjectSortField,
  type SortDirection,
} from '../lib/domain';
import { projectInputSchema } from '../lib/validation';
import type {
  BusinessUnit,
  Client,
  FunctionalTeam,
  PermissionLevel,
  Project,
  ProjectStatus,
} from '../types/crm';
import type { AssignableUserOption } from './CrmModule';

interface ProjectsModuleProps {
  projects: Project[];
  clients: Client[];
  assignableUsers: AssignableUserOption[];
  currentUserUid: string;
  currentUserName: string;
  selectedUnit: 'ALL' | BusinessUnit;
  accessLevel: PermissionLevel;
  onCreateProject: (
    data: Omit<Project, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>
  ) => Promise<void>;
  onUpdateProject: (
    projectId: string,
    data: Partial<Omit<Project, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>>
  ) => Promise<void>;
  onUpdateStatus: (projectId: string, status: ProjectStatus) => Promise<void>;
  onDeleteProject: (project: Project) => void;
}

const STATUS_BADGE: Record<ProjectStatus, string> = {
  planning: 'bg-[#F2F2EE] text-[#525866]',
  in_progress: 'bg-[#E0F2FE] text-[#0369A1]',
  review: 'bg-[#FFF8D6] text-[#8A6D00]',
  completed: 'bg-[#DCFCE7] text-[#15803D]',
  on_hold: 'bg-[#FEE2E2] text-[#DC2626]',
};

export function ProjectsModule({
  projects,
  clients,
  assignableUsers,
  currentUserUid,
  currentUserName,
  selectedUnit,
  accessLevel,
  onCreateProject,
  onUpdateProject,
  onUpdateStatus,
  onDeleteProject,
}: ProjectsModuleProps) {
  const canEdit = accessLevel === 'edit' || accessLevel === 'admin';
  const canAdmin = accessLevel === 'admin';

  const todayIso = new Date().toISOString().slice(0, 10);
  const [viewMode, setViewMode] = useState<'board' | 'list'>('board');
  const [search, setSearch] = useState('');
  const [teamFilter, setTeamFilter] = useState<'all' | FunctionalTeam>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | ProjectStatus>('all');
  const [assigneeFilter, setAssigneeFilter] = useState<string>('all');
  const [clientFilter, setClientFilter] = useState<string>('all');
  const [serviceFilter, setServiceFilter] = useState<string>('all');
  const [dueFilter, setDueFilter] = useState<DueDateBucketFilter>('all');
  const [sortBy, setSortBy] = useState<ProjectSortField>('dueDate');
  const [sortDir, setSortDir] = useState<SortDirection>('asc');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Project | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const [form, setForm] = useState({
    name: '',
    clientName: '',
    clientId: '',
    serviceType: AGENCY_SERVICES[0],
    status: 'planning' as ProjectStatus,
    assignedToUid: currentUserUid,
    assigneeName: currentUserName,
    dueDate: todayIso,
    budget: '0',
    hoursBudgeted: '20',
    hoursLogged: '0',
    progress: '0',
    businessUnit: (selectedUnit === 'ALL' ? 'ADCA' : selectedUnit) as BusinessUnit,
    functionalTeam: 'design' as FunctionalTeam,
    notes: '',
  });

  const unitProjects = useMemo(
    () => projects.filter((p) => selectedUnit === 'ALL' || (p.businessUnit ?? 'ADCA') === selectedUnit),
    [projects, selectedUnit]
  );

  const assigneeOptions = useMemo(
    () => collectUniqueSortedOptions(unitProjects.map((p) => p.assigneeName)),
    [unitProjects]
  );

  const clientOptions = useMemo(
    () => collectUniqueSortedOptions(unitProjects.map((p) => p.clientName)),
    [unitProjects]
  );

  const serviceOptions = useMemo(
    () => collectUniqueSortedOptions(unitProjects.map((p) => p.serviceType)),
    [unitProjects]
  );

  const filteredProjects = useMemo(() => {
    const q = search.trim().toLowerCase();
    const matched = unitProjects.filter((p) => {
      if (teamFilter !== 'all' && p.functionalTeam !== teamFilter) return false;
      if (statusFilter !== 'all' && p.status !== statusFilter) return false;
      if (
        assigneeFilter !== 'all' &&
        (p.assigneeName || '').trim().toLowerCase() !== assigneeFilter.toLowerCase()
      ) {
        return false;
      }
      if (
        clientFilter !== 'all' &&
        (p.clientName || '').trim().toLowerCase() !== clientFilter.toLowerCase()
      ) {
        return false;
      }
      if (
        serviceFilter !== 'all' &&
        (p.serviceType || '').trim().toLowerCase() !== serviceFilter.toLowerCase()
      ) {
        return false;
      }
      if (!matchesDueDateBucket(p.dueDate, dueFilter, todayIso, p.status === 'completed')) {
        return false;
      }
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.clientName.toLowerCase().includes(q) ||
        p.assigneeName.toLowerCase().includes(q) ||
        p.serviceType.toLowerCase().includes(q)
      );
    });
    return sortProjects(matched, sortBy, sortDir);
  }, [
    unitProjects,
    teamFilter,
    statusFilter,
    assigneeFilter,
    clientFilter,
    serviceFilter,
    dueFilter,
    todayIso,
    search,
    sortBy,
    sortDir,
  ]);

  const hasActiveFilterOrSort =
    search.trim() !== '' ||
    teamFilter !== 'all' ||
    statusFilter !== 'all' ||
    assigneeFilter !== 'all' ||
    clientFilter !== 'all' ||
    serviceFilter !== 'all' ||
    dueFilter !== 'all' ||
    sortBy !== 'dueDate' ||
    sortDir !== 'asc';

  const resetFilters = () => {
    setSearch('');
    setTeamFilter('all');
    setStatusFilter('all');
    setAssigneeFilter('all');
    setClientFilter('all');
    setServiceFilter('all');
    setDueFilter('all');
    setSortBy('dueDate');
    setSortDir('asc');
  };

  const visibleBoardColumns = useMemo(
    () =>
      statusFilter === 'all'
        ? PROJECT_STATUSES
        : PROJECT_STATUSES.filter((col) => col.id === statusFilter),
    [statusFilter]
  );

  const stats = useMemo(() => calculateProjectStats(filteredProjects), [filteredProjects]);

  const openCreate = () => {
    setEditing(null);
    setFormError(null);
    setForm({
      name: '',
      clientName: clients[0]?.name || '',
      clientId: clients[0]?.id || '',
      serviceType: AGENCY_SERVICES[0],
      status: 'planning',
      assignedToUid: currentUserUid,
      assigneeName: currentUserName,
      dueDate: new Date().toISOString().slice(0, 10),
      budget: '0',
      hoursBudgeted: '20',
      hoursLogged: '0',
      progress: '0',
      businessUnit: selectedUnit === 'ALL' ? 'ADCA' : selectedUnit,
      functionalTeam: 'design',
      notes: '',
    });
    setModalOpen(true);
  };

  const openEdit = (p: Project) => {
    setEditing(p);
    setFormError(null);
    setForm({
      name: p.name,
      clientName: p.clientName,
      clientId: p.clientId || '',
      serviceType: p.serviceType || AGENCY_SERVICES[0],
      status: p.status,
      assignedToUid: p.assignedToUid || '',
      assigneeName: p.assigneeName || '',
      dueDate: p.dueDate || '',
      budget: String(p.budget ?? 0),
      hoursBudgeted: String(p.hoursBudgeted ?? 0),
      hoursLogged: String(p.hoursLogged ?? 0),
      progress: String(p.progress ?? 0),
      businessUnit: p.businessUnit ?? 'ADCA',
      functionalTeam: p.functionalTeam ?? 'design',
      notes: p.notes || '',
    });
    setModalOpen(true);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);

    const parsed = projectInputSchema.safeParse({
      name: form.name,
      clientName: form.clientName,
      clientId: form.clientId,
      orderId: editing?.orderId || '',
      serviceType: form.serviceType,
      status: form.status,
      assigneeName: form.assigneeName,
      assignedToUid: form.assignedToUid,
      dueDate: form.dueDate,
      budget: Number(form.budget) || 0,
      hoursBudgeted: Number(form.hoursBudgeted) || 0,
      hoursLogged: Number(form.hoursLogged) || 0,
      progress: Math.min(100, Math.max(0, Number(form.progress) || 0)),
      businessUnit: form.businessUnit,
      functionalTeam: form.functionalTeam,
      notes: form.notes,
    });

    if (!parsed.success) {
      setFormError(parsed.error.issues[0]?.message || 'Check project details.');
      return;
    }

    setSaving(true);
    try {
      if (editing) {
        await onUpdateProject(editing.id, parsed.data);
      } else {
        await onCreateProject(parsed.data);
      }
      setModalOpen(false);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Unable to save project.');
    } finally {
      setSaving(false);
    }
  };

  const canModifyProject = (p: Project) =>
    canEdit && (p.ownerId === currentUserUid || p.assignedToUid === currentUserUid);

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight text-[#0A0A0A]">
            Project Management
          </h1>
          <p className="mt-1 text-sm text-[#687080]">
            Track creative campaigns, production deliverables, budgets, hours logged, and team ownership.
          </p>
        </div>
        <div className="flex items-center gap-2 self-start md:self-auto">
          <div className="inline-flex bg-[#F2F2EE] p-1 rounded-md">
            <button
              type="button"
              onClick={() => setViewMode('board')}
              aria-label="Board view"
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold rounded transition-colors ${
                viewMode === 'board' ? 'bg-[#0A0A0A] text-white' : 'text-[#525866]'
              }`}
            >
              <Kanban className="w-3.5 h-3.5" />
              Board
            </button>
            <button
              type="button"
              onClick={() => setViewMode('list')}
              aria-label="List view"
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold rounded transition-colors ${
                viewMode === 'list' ? 'bg-[#0A0A0A] text-white' : 'text-[#525866]'
              }`}
            >
              <List className="w-3.5 h-3.5" />
              List
            </button>
          </div>
          {canEdit && (
            <button
              type="button"
              onClick={openCreate}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-[#0A0A0A] bg-[#FECD04] hover:bg-[#E5B800] rounded-md transition-colors"
            >
              <Plus className="w-4 h-4" />
              New project
            </button>
          )}
        </div>
      </div>

      {!canEdit && (
        <div className="px-4 py-2.5 text-xs font-medium text-[#8A6D00] bg-[#FFF8D6] border border-[#FECD04]/60 rounded-md">
          View-only access enabled for Project Management. Contact an admin to create or update projects.
        </div>
      )}

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-[#E5E5E2] rounded-lg p-4">
          <p className="text-xs text-[#687080]">Active projects</p>
          <p className="mt-1 font-mono text-2xl font-semibold text-[#0A0A0A] tabular-nums">
            {stats.activeProjects}
          </p>
          <p className="text-[11px] text-[#687080] mt-0.5">{stats.completedProjects} completed</p>
        </div>
        <div className="bg-white border border-[#E5E5E2] rounded-lg p-4">
          <p className="text-xs text-[#687080]">Total budget</p>
          <p className="mt-1 font-mono text-2xl font-semibold text-[#0A0A0A] tabular-nums">
            {formatCurrency(stats.totalBudget, 'INR')}
          </p>
          <p className="text-[11px] text-[#687080] mt-0.5">{stats.totalProjects} total projects</p>
        </div>
        <div className="bg-white border border-[#E5E5E2] rounded-lg p-4">
          <p className="text-xs text-[#687080]">Hours logged</p>
          <p className="mt-1 font-mono text-2xl font-semibold text-[#0A0A0A] tabular-nums">
            {formatHoursCompact(stats.totalHoursLogged)}
          </p>
          <p className="text-[11px] text-[#687080] mt-0.5">
            of {formatHoursCompact(stats.totalHoursBudgeted)} budgeted
          </p>
        </div>
        <div className="bg-white border border-[#E5E5E2] rounded-lg p-4">
          <p className="text-xs text-[#687080]">Average progress</p>
          <p className="mt-1 font-mono text-2xl font-semibold text-[#15803D] tabular-nums">
            {stats.averageProgressPercent}%
          </p>
          <div className="mt-2 h-1.5 bg-[#F2F2EE] rounded-full overflow-hidden">
            <div
              className="h-full bg-[#FECD04] rounded-full transition-all"
              style={{ width: `${stats.averageProgressPercent}%` }}
            />
          </div>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white border border-[#E5E5E2] rounded-lg p-3 flex flex-wrap items-center gap-2.5">
        <div className="relative flex-1 min-w-[200px] max-w-xs">
          <Search className="w-4 h-4 text-[#8C8C8C] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search projects, clients, assignees..."
            className="w-full pl-9 pr-3 py-1.5 text-sm bg-white border border-[#D0D5DD] rounded-md focus:outline-none focus:ring-2 focus:ring-[#FECD04]/45"
          />
        </div>
        <select
          aria-label="Filter by status"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as 'all' | ProjectStatus)}
          className="px-3 py-1.5 text-sm bg-white border border-[#D0D5DD] rounded-md"
        >
          <option value="all">All statuses</option>
          {PROJECT_STATUSES.map((s) => (
            <option key={s.id} value={s.id}>
              {s.label}
            </option>
          ))}
        </select>
        <select
          aria-label="Filter by functional team"
          value={teamFilter}
          onChange={(e) => setTeamFilter(e.target.value as 'all' | FunctionalTeam)}
          className="px-3 py-1.5 text-sm bg-white border border-[#D0D5DD] rounded-md"
        >
          <option value="all">All 12 Teams</option>
          {FUNCTIONAL_TEAMS.map((t) => (
            <option key={t.id} value={t.id}>
              {t.label}
            </option>
          ))}
        </select>
        <select
          aria-label="Filter by assignee"
          value={assigneeFilter}
          onChange={(e) => setAssigneeFilter(e.target.value)}
          className="px-3 py-1.5 text-sm bg-white border border-[#D0D5DD] rounded-md"
        >
          <option value="all">All assignees</option>
          {assigneeOptions.map((name) => (
            <option key={name} value={name}>
              {name}
            </option>
          ))}
        </select>
        <select
          aria-label="Filter by client"
          value={clientFilter}
          onChange={(e) => setClientFilter(e.target.value)}
          className="px-3 py-1.5 text-sm bg-white border border-[#D0D5DD] rounded-md max-w-[190px]"
        >
          <option value="all">All clients</option>
          {clientOptions.map((client) => (
            <option key={client} value={client}>
              {client}
            </option>
          ))}
        </select>
        <select
          aria-label="Filter by service"
          value={serviceFilter}
          onChange={(e) => setServiceFilter(e.target.value)}
          className="px-3 py-1.5 text-sm bg-white border border-[#D0D5DD] rounded-md max-w-[190px]"
        >
          <option value="all">All services</option>
          {serviceOptions.map((svc) => (
            <option key={svc} value={svc}>
              {svc}
            </option>
          ))}
        </select>
        <select
          aria-label="Filter by due date"
          value={dueFilter}
          onChange={(e) => setDueFilter(e.target.value as DueDateBucketFilter)}
          className="px-3 py-1.5 text-sm bg-white border border-[#D0D5DD] rounded-md"
        >
          {DUE_DATE_BUCKET_OPTIONS.map((opt) => (
            <option key={opt.id} value={opt.id}>
              {opt.label}
            </option>
          ))}
        </select>
        <div className="inline-flex items-center rounded-md border border-[#D0D5DD] bg-white overflow-hidden">
          <select
            aria-label="Sort projects"
            value={sortBy}
            onChange={(e) => {
              const next = e.target.value as ProjectSortField;
              setSortBy(next);
              const meta = PROJECT_SORT_OPTIONS.find((o) => o.id === next);
              if (meta) setSortDir(meta.defaultDir);
            }}
            className="px-2.5 py-1.5 text-sm bg-white text-[#0A0A0A] focus:outline-none"
          >
            {PROJECT_SORT_OPTIONS.map((opt) => (
              <option key={opt.id} value={opt.id}>
                Sort: {opt.label}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={() => setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'))}
            aria-label={sortDir === 'asc' ? 'Sort ascending (switch to descending)' : 'Sort descending (switch to ascending)'}
            title={sortDir === 'asc' ? 'Ascending' : 'Descending'}
            className="px-2 py-1.5 border-l border-[#D0D5DD] text-[#0A0A0A] hover:bg-[#F7F7F5] transition-colors"
          >
            {sortDir === 'asc' ? <ArrowUp className="w-4 h-4" /> : <ArrowDown className="w-4 h-4" />}
          </button>
        </div>
        {hasActiveFilterOrSort && (
          <button
            type="button"
            onClick={resetFilters}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-[#525866] hover:text-[#0A0A0A] bg-[#F7F7F5] hover:bg-[#EFEFEB] border border-[#E5E5E2] rounded-md transition-colors whitespace-nowrap"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset
          </button>
        )}
        <span className="text-xs font-medium text-[#687080] tabular-nums whitespace-nowrap ml-auto">
          Showing {filteredProjects.length} of {unitProjects.length}
        </span>
      </div>

      {/* Board View */}
      {viewMode === 'board' ? (
        <div
          className={`grid grid-cols-1 gap-4 ${
            visibleBoardColumns.length === 1
              ? 'max-w-xl'
              : 'md:grid-cols-2 xl:grid-cols-5'
          }`}
        >
          {visibleBoardColumns.map((col) => {
            const colItems = filteredProjects.filter((p) => p.status === col.id);
            return (
              <div
                key={col.id}
                className="bg-[#EFEFEB] border border-[#E5E5E2] rounded-lg p-3 flex flex-col gap-3 min-h-[220px]"
              >
                <div className="flex items-center justify-between px-1">
                  <span className={`text-xs font-semibold uppercase tracking-wide ${col.accentClass}`}>
                    {col.label}
                  </span>
                  <span className="font-mono text-[11px] font-semibold text-[#525866] tabular-nums">
                    {colItems.length}
                  </span>
                </div>
                {colItems.length === 0 ? (
                  <div className="flex-1 flex items-center justify-center text-xs text-[#8C8C8C] py-6">
                    No projects
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    {colItems.map((p) => {
                      const modifiable = canModifyProject(p);
                      const team = getFunctionalTeamMeta(p.functionalTeam);
                      return (
                        <div
                          key={p.id}
                          className="bg-white border border-[#E5E5E2] rounded-md p-3 space-y-2.5"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <p className="text-sm font-semibold text-[#0A0A0A] leading-snug">
                                {p.name}
                              </p>
                              <p className="text-xs text-[#687080] truncate">{p.clientName}</p>
                            </div>
                            <span className="font-mono text-[10px] font-semibold text-[#525866] bg-[#F2F2EE] px-1.5 py-0.5 rounded shrink-0">
                              {p.businessUnit || 'ADCA'}
                            </span>
                          </div>

                          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-[#525866]">
                            <span>{team.shortLabel}</span>
                            {p.dueDate && (
                              <span className="inline-flex items-center gap-1">
                                <Calendar className="w-3 h-3" />
                                {p.dueDate}
                              </span>
                            )}
                          </div>

                          <div className="space-y-1">
                            <div className="flex items-center justify-between text-[11px]">
                              <span className="text-[#687080]">{p.assigneeName || 'Unassigned'}</span>
                              <span className="font-mono font-semibold text-[#0A0A0A] tabular-nums">
                                {p.progress}%
                              </span>
                            </div>
                            <div className="h-1.5 bg-[#F2F2EE] rounded-full overflow-hidden">
                              <div
                                className="h-full bg-[#FECD04] rounded-full"
                                style={{ width: `${Math.min(100, Math.max(0, p.progress))}%` }}
                              />
                            </div>
                          </div>

                          <div className="flex items-center justify-between pt-1 border-t border-[#F2F2EE] text-[11px]">
                            <span className="inline-flex items-center gap-1 font-mono text-[#525866]">
                              <Clock className="w-3 h-3" />
                              {p.hoursLogged}/{p.hoursBudgeted}h
                            </span>
                            <div className="flex items-center gap-1">
                              {modifiable && (
                                <select
                                  aria-label={`Change status for ${p.name}`}
                                  value={p.status}
                                  onChange={(e) =>
                                    void onUpdateStatus(p.id, e.target.value as ProjectStatus)
                                  }
                                  className="text-[10px] border border-[#E5E5E2] rounded px-1 py-0.5 bg-[#F7F7F5]"
                                >
                                  {PROJECT_STATUSES.map((s) => (
                                    <option key={s.id} value={s.id}>
                                      {s.label}
                                    </option>
                                  ))}
                                </select>
                              )}
                              {modifiable && (
                                <button
                                  type="button"
                                  onClick={() => openEdit(p)}
                                  aria-label={`Edit ${p.name}`}
                                  className="p-1 text-[#525866] hover:text-[#0A0A0A]"
                                >
                                  <Pencil className="w-3.5 h-3.5" />
                                </button>
                              )}
                              {canAdmin && p.ownerId === currentUserUid && (
                                <button
                                  type="button"
                                  onClick={() => onDeleteProject(p)}
                                  aria-label={`Delete ${p.name}`}
                                  className="p-1 text-[#DC2626] hover:text-[#991B1B]"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      ) : (
        <div className="bg-white border border-[#E5E5E2] rounded-lg overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[760px]">
            <thead>
              <tr className="border-b border-[#E5E5E2] bg-[#F7F7F5] text-[11px] uppercase tracking-wider text-[#687080]">
                <th className="py-3 px-4 font-semibold">Project</th>
                <th className="py-3 px-4 font-semibold">Team / Unit</th>
                <th className="py-3 px-4 font-semibold">Assignee</th>
                <th className="py-3 px-4 font-semibold">Status</th>
                <th className="py-3 px-4 font-semibold">Progress</th>
                <th className="py-3 px-4 font-semibold">Hours</th>
                <th className="py-3 px-4 font-semibold text-right">Budget</th>
                <th className="py-3 px-4 font-semibold text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F2F2EE] text-sm">
              {filteredProjects.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-10 text-center text-sm text-[#687080]">
                    No projects found. Create your first campaign project to begin tracking delivery.
                  </td>
                </tr>
              ) : (
                filteredProjects.map((p) => {
                  const modifiable = canModifyProject(p);
                  return (
                    <tr key={p.id} className="hover:bg-[#FAF9F6]">
                      <td className="py-3 px-4">
                        <p className="font-semibold text-[#0A0A0A]">{p.name}</p>
                        <p className="text-xs text-[#687080]">
                          {p.clientName} · {p.serviceType}
                        </p>
                      </td>
                      <td className="py-3 px-4 text-xs text-[#525866]">
                        {getFunctionalTeamMeta(p.functionalTeam).shortLabel} · {p.businessUnit || 'ADCA'}
                      </td>
                      <td className="py-3 px-4 text-xs text-[#0A0A0A]">
                        {p.assigneeName || 'Unassigned'}
                      </td>
                      <td className="py-3 px-4">
                        <span
                          className={`inline-block text-[11px] font-semibold px-2 py-0.5 rounded ${STATUS_BADGE[p.status]}`}
                        >
                          {PROJECT_STATUSES.find((s) => s.id === p.status)?.label ?? p.status}
                        </span>
                      </td>
                      <td className="py-3 px-4 font-mono text-xs tabular-nums">{p.progress}%</td>
                      <td className="py-3 px-4 font-mono text-xs tabular-nums">
                        {p.hoursLogged}/{p.hoursBudgeted}h
                      </td>
                      <td className="py-3 px-4 font-mono text-xs tabular-nums text-right">
                        {formatCurrency(p.budget, 'INR')}
                      </td>
                      <td className="py-3 px-4 text-right">
                        <div className="inline-flex items-center gap-1">
                          {modifiable && (
                            <button
                              type="button"
                              onClick={() => openEdit(p)}
                              aria-label={`Edit ${p.name}`}
                              className="p-1.5 text-[#525866] hover:text-[#0A0A0A]"
                            >
                              <Pencil className="w-4 h-4" />
                            </button>
                          )}
                          {canAdmin && p.ownerId === currentUserUid && (
                            <button
                              type="button"
                              onClick={() => onDeleteProject(p)}
                              aria-label={`Delete ${p.name}`}
                              className="p-1.5 text-[#DC2626] hover:text-[#991B1B]"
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
      )}

      {/* Create / Edit Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0A0A0A]/55 p-4">
          <div className="bg-white rounded-xl border border-[#E5E5E2] w-full max-w-xl max-h-[90vh] overflow-y-auto">
            <div className="px-5 py-4 border-b border-[#E5E5E2] flex items-center justify-between">
              <h2 className="font-display text-lg font-semibold text-[#0A0A0A]">
                {editing ? 'Edit Project' : 'New Agency Project'}
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                aria-label="Close modal"
                className="p-1 text-[#687080] hover:text-[#0A0A0A]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={(e) => void handleSubmit(e)} className="p-5 space-y-4">
              {formError && (
                <p className="text-xs text-[#B91C1C] bg-[#FEF2F2] border border-[#FECACA] px-3 py-2 rounded-md">
                  {formError}
                </p>
              )}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-[#525866] mb-1">
                    Project name *
                  </label>
                  <input
                    type="text"
                    required
                    value={form.name}
                    onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                    placeholder="e.g., Festive Campaign Launch 2026"
                    className="w-full px-3 py-2 text-sm border border-[#E5E5E2] rounded-md"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#525866] mb-1">Client *</label>
                  <input
                    type="text"
                    required
                    list="erp-client-list"
                    value={form.clientName}
                    onChange={(e) => {
                      const val = e.target.value;
                      const match = clients.find((c) => c.name.toLowerCase() === val.toLowerCase());
                      setForm((f) => ({ ...f, clientName: val, clientId: match?.id || '' }));
                    }}
                    placeholder="Client name"
                    className="w-full px-3 py-2 text-sm border border-[#E5E5E2] rounded-md"
                  />
                  <datalist id="erp-client-list">
                    {clients.map((c) => (
                      <option key={c.id} value={c.name} />
                    ))}
                  </datalist>
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#525866] mb-1">Service</label>
                  <select
                    value={form.serviceType}
                    onChange={(e) => setForm((f) => ({ ...f, serviceType: e.target.value }))}
                    className="w-full px-3 py-2 text-sm border border-[#E5E5E2] rounded-md"
                  >
                    {AGENCY_SERVICES.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#525866] mb-1">
                    Business unit
                  </label>
                  <select
                    value={form.businessUnit}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, businessUnit: e.target.value as BusinessUnit }))
                    }
                    className="w-full px-3 py-2 text-sm border border-[#E5E5E2] rounded-md"
                  >
                    {BUSINESS_UNITS.map((u) => (
                      <option key={u.id} value={u.id}>
                        {u.label} — {u.description}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#525866] mb-1">
                    Functional team
                  </label>
                  <select
                    value={form.functionalTeam}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, functionalTeam: e.target.value as FunctionalTeam }))
                    }
                    className="w-full px-3 py-2 text-sm border border-[#E5E5E2] rounded-md"
                  >
                    {FUNCTIONAL_TEAMS.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#525866] mb-1">Assignee</label>
                  <select
                    value={form.assignedToUid}
                    onChange={(e) => {
                      const u = assignableUsers.find((opt) => opt.uid === e.target.value);
                      setForm((f) => ({
                        ...f,
                        assignedToUid: e.target.value,
                        assigneeName: u?.name || '',
                      }));
                    }}
                    className="w-full px-3 py-2 text-sm border border-[#E5E5E2] rounded-md"
                  >
                    <option value="">Unassigned</option>
                    {assignableUsers.map((u) => (
                      <option key={u.uid} value={u.uid}>
                        {u.name} ({u.role})
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#525866] mb-1">Status</label>
                  <select
                    value={form.status}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, status: e.target.value as ProjectStatus }))
                    }
                    className="w-full px-3 py-2 text-sm border border-[#E5E5E2] rounded-md"
                  >
                    {PROJECT_STATUSES.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#525866] mb-1">Due date</label>
                  <input
                    type="date"
                    value={form.dueDate}
                    onChange={(e) => setForm((f) => ({ ...f, dueDate: e.target.value }))}
                    className="w-full px-3 py-2 text-sm border border-[#E5E5E2] rounded-md"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#525866] mb-1">
                    Budget (INR)
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="1"
                    value={form.budget}
                    onChange={(e) => setForm((f) => ({ ...f, budget: e.target.value }))}
                    className="w-full px-3 py-2 text-sm border border-[#E5E5E2] rounded-md"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#525866] mb-1">
                    Hours budgeted
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="0.5"
                    value={form.hoursBudgeted}
                    onChange={(e) => setForm((f) => ({ ...f, hoursBudgeted: e.target.value }))}
                    className="w-full px-3 py-2 text-sm border border-[#E5E5E2] rounded-md"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#525866] mb-1">
                    Hours logged
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="0.5"
                    value={form.hoursLogged}
                    onChange={(e) => setForm((f) => ({ ...f, hoursLogged: e.target.value }))}
                    className="w-full px-3 py-2 text-sm border border-[#E5E5E2] rounded-md"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-[#525866] mb-1">
                    Progress ({form.progress}%)
                  </label>
                  <input
                    type="range"
                    min="0"
                    max="100"
                    step="5"
                    value={form.progress}
                    onChange={(e) => setForm((f) => ({ ...f, progress: e.target.value }))}
                    className="w-full accent-[#FECD04]"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-[#525866] mb-1">
                    Deliverables &amp; brief notes
                  </label>
                  <textarea
                    rows={3}
                    value={form.notes}
                    onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))}
                    placeholder="Key milestones, shoot dates, client feedback..."
                    className="w-full px-3 py-2 text-sm border border-[#E5E5E2] rounded-md"
                  />
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 text-sm font-medium text-[#525866] bg-[#F2F2EE] hover:bg-[#E5E5E2] rounded-md"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-4 py-2 text-sm font-semibold text-[#0A0A0A] bg-[#FECD04] hover:bg-[#E5B800] rounded-md disabled:opacity-50"
                >
                  {saving ? 'Saving...' : editing ? 'Save changes' : 'Create project'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
