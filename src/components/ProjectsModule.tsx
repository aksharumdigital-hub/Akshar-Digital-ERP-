import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { Columns3, List, Pencil, Plus, Search, Trash2, X } from 'lucide-react';
import {
  AGENCY_SERVICES,
  BUSINESS_UNITS,
  calculateProjectStats,
  formatCurrency,
  FUNCTIONAL_TEAMS,
  getDefaultTeamForUnit,
  getFunctionalTeamMeta,
  PROJECT_STATUSES,
} from '../lib/domain';
import { projectInputSchema } from '../lib/validation';
import type {
  BusinessUnit,
  Client,
  FunctionalTeam,
  Project,
  ProjectStatus,
  SalesOrder,
  TeamMember,
} from '../types/crm';

export interface ProjectPrefill {
  name: string;
  clientName: string;
  clientId?: string;
  orderId?: string;
  serviceType?: string;
  budget?: number;
  notes?: string;
}

interface ProjectsModuleProps {
  projects: Project[];
  clients: Client[];
  orders: SalesOrder[];
  teamMembers: TeamMember[];
  prefill: ProjectPrefill | null;
  onClearPrefill: () => void;
  onCreateProject: (data: Omit<Project, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>) => Promise<void>;
  onUpdateProject: (
    projectId: string,
    data: Omit<Project, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>
  ) => Promise<void>;
  onUpdateStatus: (project: Project, status: ProjectStatus) => Promise<void>;
  onDeleteProject: (project: Project) => void;
}

const EMPTY_FORM = {
  name: '',
  clientName: '',
  clientId: '',
  orderId: '',
  serviceType: AGENCY_SERVICES[0],
  status: 'planning' as ProjectStatus,
  assigneeName: '',
  dueDate: '',
  budget: '10000',
  hoursBudgeted: '60',
  hoursLogged: '0',
  progress: '0',
  businessUnit: 'ADCA' as BusinessUnit,
  functionalTeam: 'operation' as FunctionalTeam,
  notes: '',
};

export function ProjectsModule({
  projects,
  clients,
  orders,
  teamMembers,
  prefill,
  onClearPrefill,
  onCreateProject,
  onUpdateProject,
  onUpdateStatus,
  onDeleteProject,
}: ProjectsModuleProps) {
  const [viewMode, setViewMode] = useState<'board' | 'list'>('board');
  const [statusFilter, setStatusFilter] = useState<'all' | ProjectStatus>('all');
  const [search, setSearch] = useState('');
  const [showModal, setShowModal] = useState(false);
  const [editingProject, setEditingProject] = useState<Project | null>(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!prefill) return;
    setEditingProject(null);
    setForm({
      ...EMPTY_FORM,
      name: prefill.name,
      clientName: prefill.clientName,
      clientId: prefill.clientId || '',
      orderId: prefill.orderId || '',
      serviceType: prefill.serviceType || AGENCY_SERVICES[0],
      budget: String(prefill.budget ?? 10000),
      notes: prefill.notes || '',
    });
    setFormError(null);
    setShowModal(true);
    onClearPrefill();
  }, [prefill, onClearPrefill]);

  const stats = useMemo(() => calculateProjectStats(projects), [projects]);

  const filteredProjects = useMemo(() => {
    const q = search.trim().toLowerCase();
    return projects.filter((p) => {
      if (statusFilter !== 'all' && p.status !== statusFilter) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.clientName.toLowerCase().includes(q) ||
        p.assigneeName.toLowerCase().includes(q) ||
        p.serviceType.toLowerCase().includes(q)
      );
    });
  }, [projects, statusFilter, search]);

  const activeTeamNames = useMemo(
    () => teamMembers.filter((m) => m.active).map((m) => m.name),
    [teamMembers]
  );

  const openNew = (defaultStatus: ProjectStatus = 'planning') => {
    setEditingProject(null);
    setForm({ ...EMPTY_FORM, status: defaultStatus });
    setFormError(null);
    setShowModal(true);
  };

  const openEdit = (project: Project) => {
    setEditingProject(project);
    setForm({
      name: project.name,
      clientName: project.clientName,
      clientId: project.clientId,
      orderId: project.orderId,
      serviceType: project.serviceType,
      status: project.status,
      assigneeName: project.assigneeName,
      dueDate: project.dueDate,
      budget: String(project.budget),
      hoursBudgeted: String(project.hoursBudgeted),
      hoursLogged: String(project.hoursLogged),
      progress: String(project.progress),
      businessUnit: project.businessUnit ?? 'ADCA',
      functionalTeam: project.functionalTeam ?? getDefaultTeamForUnit(project.businessUnit ?? 'ADCA'),
      notes: project.notes,
    });
    setFormError(null);
    setShowModal(true);
  };

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);
    const parsed = projectInputSchema.safeParse({
      ...form,
      budget: Number(form.budget),
      hoursBudgeted: Number(form.hoursBudgeted),
      hoursLogged: Number(form.hoursLogged),
      progress: Number(form.progress),
    });
    if (!parsed.success) {
      setFormError(parsed.error.issues[0]?.message || 'Please check the project details.');
      return;
    }
    setSaving(true);
    try {
      if (editingProject) {
        await onUpdateProject(editingProject.id, parsed.data);
      } else {
        await onCreateProject(parsed.data);
      }
      setShowModal(false);
      setEditingProject(null);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight text-[#0A0A0A]">
            Projects & Delivery
          </h1>
          <p className="mt-1 text-sm text-[#687080] tabular-nums">
            {stats.activeProjects} active · {stats.totalHoursLogged} / {stats.totalHoursBudgeted} hrs logged · {formatCurrency(stats.totalBudget, 'USD')} total budget
          </p>
        </div>
        <button
          type="button"
          onClick={() => openNew('planning')}
          className="inline-flex items-center justify-center gap-2 px-4 py-2 text-sm font-medium text-white bg-[#0A0A0A] hover:bg-[#222222] rounded-md transition-colors whitespace-nowrap"
        >
          <Plus className="w-4 h-4" />
          New project
        </button>
      </div>

      {/* Controls */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white border border-[#E5E5E2] rounded-lg p-3">
        <div className="flex flex-wrap items-center gap-2 flex-1">
          <div className="relative flex-1 min-w-[200px] max-w-xs">
            <Search className="w-4 h-4 text-[#687080] absolute left-3 top-1/2 -translate-y-1/2" aria-hidden="true" />
            <label htmlFor="projects-search" className="sr-only">
              Search projects
            </label>
            <input
              id="projects-search"
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search project, client, owner..."
              className="w-full pl-9 pr-3 py-1.5 text-sm border border-[#D0D5DD] rounded-md focus:outline-none focus:ring-2 focus:ring-[#FECD04]/45 focus:border-[#0A0A0A]"
            />
          </div>
          <label htmlFor="projects-status-filter" className="sr-only">
            Filter by status
          </label>
          <select
            id="projects-status-filter"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as 'all' | ProjectStatus)}
            className="px-3 py-1.5 text-sm bg-white border border-[#D0D5DD] rounded-md text-[#0A0A0A]"
          >
            <option value="all">All statuses</option>
            {PROJECT_STATUSES.map((s) => (
              <option key={s.id} value={s.id}>
                {s.label}
              </option>
            ))}
          </select>
        </div>

        <div className="inline-flex items-center p-1 bg-[#F2F4F7] rounded-md self-start sm:self-auto">
          <button
            type="button"
            onClick={() => setViewMode('board')}
            className={`inline-flex items-center gap-1.5 px-3 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap ${
              viewMode === 'board' ? 'bg-white text-[#0A0A0A] shadow-sm' : 'text-[#525866] hover:text-[#0A0A0A]'
            }`}
          >
            <Columns3 className="w-3.5 h-3.5" />
            Board
          </button>
          <button
            type="button"
            onClick={() => setViewMode('list')}
            className={`inline-flex items-center gap-1.5 px-3 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap ${
              viewMode === 'list' ? 'bg-white text-[#0A0A0A] shadow-sm' : 'text-[#525866] hover:text-[#0A0A0A]'
            }`}
          >
            <List className="w-3.5 h-3.5" />
            List
          </button>
        </div>
      </div>

      {projects.length === 0 ? (
        <div className="bg-white border border-[#E5E5E2] rounded-lg py-16 px-6 text-center">
          <h2 className="text-base font-semibold text-[#0A0A0A]">No active delivery projects yet</h2>
          <p className="mt-1.5 text-sm text-[#687080] max-w-md mx-auto">
            Track creative sprints, budgeted hours, team assignments, and delivery progress linked to your clients and confirmed sales orders.
          </p>
          <button
            type="button"
            onClick={() => openNew('planning')}
            className="mt-5 inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-[#0A0A0A] hover:bg-[#222222] rounded-md"
          >
            <Plus className="w-4 h-4" />
            Create first project
          </button>
        </div>
      ) : viewMode === 'board' ? (
        <div className="overflow-x-auto pb-2">
          <div className="grid grid-flow-col auto-cols-[276px] gap-4 min-w-max">
            {PROJECT_STATUSES.filter((s) => statusFilter === 'all' || s.id === statusFilter).map((col) => {
              const items = filteredProjects.filter((p) => p.status === col.id);
              return (
                <section
                  key={col.id}
                  aria-label={`${col.label} projects`}
                  className="bg-[#F2F4F7] rounded-lg p-3 flex flex-col min-h-[300px]"
                >
                  <div className="flex items-center justify-between gap-2 px-1 pb-3 border-b border-[#E5E5E2]">
                    <div>
                      <h2 className={`text-sm font-semibold ${col.accentClass}`}>{col.label}</h2>
                      <p className="text-xs font-mono text-[#687080] tabular-nums mt-0.5">
                        {items.length} project{items.length === 1 ? '' : 's'}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => openNew(col.id)}
                      aria-label={`Add project to ${col.label}`}
                      className="p-1 text-[#687080] hover:text-[#0A0A0A] rounded"
                    >
                      <Plus className="w-4 h-4" />
                    </button>
                  </div>

                  <div className="mt-3 space-y-2.5 flex-1">
                    {items.length === 0 ? (
                      <p className="text-xs text-[#687080] px-1 py-4">No projects here.</p>
                    ) : (
                      items.map((project) => (
                        <article
                          key={project.id}
                          className="bg-white border border-[#E5E5E2] rounded-md p-3.5 hover:border-[#D0D5DD] transition-colors"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <h3 className="text-sm font-semibold text-[#0A0A0A] leading-snug">
                                {project.name}
                              </h3>
                              <p className="mt-0.5 text-xs text-[#525866] truncate">
                                <span className="font-mono font-semibold text-[#0A0A0A]">{project.businessUnit ?? 'ADCA'}</span>
                                {project.functionalTeam && ` · ${getFunctionalTeamMeta(project.functionalTeam).shortLabel}`}
                                {' · '}
                                {project.clientName}
                              </p>
                            </div>
                            <button
                              type="button"
                              onClick={() => openEdit(project)}
                              aria-label={`Edit ${project.name}`}
                              className="p-1 text-[#687080] hover:text-[#0A0A0A] shrink-0"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                          </div>

                          <div className="mt-3 space-y-1.5">
                            <div className="flex items-center justify-between text-xs text-[#687080] tabular-nums">
                              <span>{project.assigneeName || 'Unassigned'}</span>
                              <span className="font-mono">{project.progress}%</span>
                            </div>
                            <div className="h-1.5 w-full bg-[#ECEEF1] rounded-full overflow-hidden">
                              <div
                                className="h-full bg-[#FECD04] transition-all"
                                style={{ width: `${Math.min(100, Math.max(0, project.progress))}%` }}
                              />
                            </div>
                            <p className="text-[11px] font-mono text-[#687080] tabular-nums">
                              {project.hoursLogged}/{project.hoursBudgeted} hrs
                              {project.dueDate ? ` · Due ${project.dueDate}` : ''}
                            </p>
                          </div>

                          <div className="mt-3 pt-2.5 border-t border-[#F0F1F4] flex items-center justify-between gap-2">
                            <select
                              aria-label={`Move ${project.name} status`}
                              value={project.status}
                              onChange={(e) => void onUpdateStatus(project, e.target.value as ProjectStatus)}
                              className="text-xs bg-transparent text-[#525866] hover:text-[#0A0A0A] focus:outline-none cursor-pointer"
                            >
                              {PROJECT_STATUSES.map((st) => (
                                <option key={st.id} value={st.id}>
                                  Move to {st.label}
                                </option>
                              ))}
                            </select>
                            <button
                              type="button"
                              onClick={() => onDeleteProject(project)}
                              aria-label={`Delete ${project.name}`}
                              className="p-1 text-[#687080] hover:text-[#DC2626]"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </article>
                      ))
                    )}
                  </div>
                </section>
              );
            })}
          </div>
        </div>
      ) : (
        <div className="bg-white border border-[#E5E5E2] rounded-lg overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[840px]">
            <thead>
              <tr className="border-b border-[#E5E5E2] text-xs font-medium text-[#687080]">
                <th className="py-3 px-4">Project</th>
                <th className="py-3 px-4">Client</th>
                <th className="py-3 px-4">Owner</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Hours</th>
                <th className="py-3 px-4 text-right">Progress</th>
                <th className="py-3 px-4 text-right">Budget</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E5E5E2] text-sm">
              {filteredProjects.map((project) => (
                <tr key={project.id} className="hover:bg-[#F7F7F5] transition-colors">
                  <td className="py-3 px-4">
                    <p className="font-medium text-[#0A0A0A]">{project.name}</p>
                    <p className="text-xs text-[#687080]">{project.serviceType}</p>
                  </td>
                  <td className="py-3 px-4 text-[#525866]">{project.clientName}</td>
                  <td className="py-3 px-4 text-[#525866]">{project.assigneeName || '—'}</td>
                  <td className="py-3 px-4">
                    <select
                      aria-label={`Status for ${project.name}`}
                      value={project.status}
                      onChange={(e) => void onUpdateStatus(project, e.target.value as ProjectStatus)}
                      className="text-xs font-medium text-[#0A0A0A] bg-transparent border border-[#E5E5E2] rounded px-2 py-1"
                    >
                      {PROJECT_STATUSES.map((st) => (
                        <option key={st.id} value={st.id}>
                          {st.label}
                        </option>
                      ))}
                    </select>
                  </td>
                  <td className="py-3 px-4 text-right font-mono text-xs tabular-nums text-[#525866]">
                    {project.hoursLogged} / {project.hoursBudgeted}
                  </td>
                  <td className="py-3 px-4 text-right font-mono text-xs tabular-nums text-[#0A0A0A]">
                    {project.progress}%
                  </td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums text-[#0A0A0A]">
                    {formatCurrency(project.budget, 'USD')}
                  </td>
                  <td className="py-3 px-4 text-right">
                    <div className="inline-flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => openEdit(project)}
                        aria-label={`Edit project ${project.name}`}
                        className="p-1.5 text-[#687080] hover:text-[#0A0A0A] rounded"
                      >
                        <Pencil className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteProject(project)}
                        aria-label={`Delete project ${project.name}`}
                        className="p-1.5 text-[#687080] hover:text-[#DC2626] rounded"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {showModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#14161A]/45 px-4 py-6"
          role="dialog"
          aria-modal="true"
          aria-labelledby="project-modal-title"
        >
          <div className="w-full max-w-xl max-h-full overflow-y-auto bg-white border border-[#E5E5E2] rounded-lg p-6">
            <div className="flex items-center justify-between pb-4 border-b border-[#E5E5E2]">
              <h2 id="project-modal-title" className="text-base font-semibold text-[#0A0A0A]">
                {editingProject ? 'Edit project' : 'New delivery project'}
              </h2>
              <button
                type="button"
                onClick={() => setShowModal(false)}
                aria-label="Close project modal"
                className="p-1 text-[#687080] hover:text-[#0A0A0A]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={(e) => void handleSave(e)} className="mt-5 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="sm:col-span-2">
                  <label htmlFor="proj-name" className="block text-xs font-medium text-[#525866] mb-1">
                    Project name *
                  </label>
                  <input
                    id="proj-name"
                    type="text"
                    required
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    placeholder="Q1 Brand Refresh & Launch Site"
                    className="w-full px-3 py-2 text-sm border border-[#D0D5DD] rounded-md"
                  />
                </div>
                <div>
                  <label htmlFor="proj-client-link" className="block text-xs font-medium text-[#525866] mb-1">
                    Pick saved client (optional)
                  </label>
                  <select
                    id="proj-client-link"
                    value={form.clientId}
                    onChange={(e) => {
                      const nextId = e.target.value;
                      const found = clients.find((c) => c.id === nextId);
                      setForm({
                        ...form,
                        clientId: nextId,
                        clientName: found ? found.name : form.clientName,
                      });
                    }}
                    className="w-full px-3 py-2 text-sm bg-white border border-[#D0D5DD] rounded-md"
                  >
                    <option value="">Manual entry</option>
                    {clients.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="proj-client-name" className="block text-xs font-medium text-[#525866] mb-1">
                    Client name *
                  </label>
                  <input
                    id="proj-client-name"
                    type="text"
                    required
                    value={form.clientName}
                    onChange={(e) => setForm({ ...form, clientName: e.target.value })}
                    placeholder="Client company"
                    className="w-full px-3 py-2 text-sm border border-[#D0D5DD] rounded-md"
                  />
                </div>
                <div>
                  <label htmlFor="proj-order" className="block text-xs font-medium text-[#525866] mb-1">
                    Linked sales order (optional)
                  </label>
                  <select
                    id="proj-order"
                    value={form.orderId}
                    onChange={(e) => setForm({ ...form, orderId: e.target.value })}
                    className="w-full px-3 py-2 text-sm bg-white border border-[#D0D5DD] rounded-md"
                  >
                    <option value="">None</option>
                    {orders.map((o) => (
                      <option key={o.id} value={o.id}>
                        {o.orderNumber} — {o.clientName}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="proj-service" className="block text-xs font-medium text-[#525866] mb-1">
                    Service line
                  </label>
                  <select
                    id="proj-service"
                    value={form.serviceType}
                    onChange={(e) => setForm({ ...form, serviceType: e.target.value })}
                    className="w-full px-3 py-2 text-sm bg-white border border-[#D0D5DD] rounded-md"
                  >
                    {AGENCY_SERVICES.map((svc) => (
                      <option key={svc} value={svc}>
                        {svc}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="proj-owner" className="block text-xs font-medium text-[#525866] mb-1">
                    Project lead / assignee
                  </label>
                  <input
                    id="proj-owner"
                    type="text"
                    list="team-member-options"
                    value={form.assigneeName}
                    onChange={(e) => setForm({ ...form, assigneeName: e.target.value })}
                    placeholder="Select or type team member"
                    className="w-full px-3 py-2 text-sm border border-[#D0D5DD] rounded-md"
                  />
                  <datalist id="team-member-options">
                    {activeTeamNames.map((name) => (
                      <option key={name} value={name} />
                    ))}
                  </datalist>
                </div>
                <div>
                  <label htmlFor="proj-status" className="block text-xs font-medium text-[#525866] mb-1">
                    Status
                  </label>
                  <select
                    id="proj-status"
                    value={form.status}
                    onChange={(e) => setForm({ ...form, status: e.target.value as ProjectStatus })}
                    className="w-full px-3 py-2 text-sm bg-white border border-[#D0D5DD] rounded-md"
                  >
                    {PROJECT_STATUSES.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="proj-due" className="block text-xs font-medium text-[#525866] mb-1">
                    Due date
                  </label>
                  <input
                    id="proj-due"
                    type="date"
                    value={form.dueDate}
                    onChange={(e) => setForm({ ...form, dueDate: e.target.value })}
                    className="w-full px-3 py-2 text-sm tabular-nums border border-[#D0D5DD] rounded-md"
                  />
                </div>
                <div>
                  <label htmlFor="proj-budget" className="block text-xs font-medium text-[#525866] mb-1">
                    Budget (USD)
                  </label>
                  <input
                    id="proj-budget"
                    type="number"
                    min="0"
                    step="any"
                    value={form.budget}
                    onChange={(e) => setForm({ ...form, budget: e.target.value })}
                    className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-[#D0D5DD] rounded-md"
                  />
                </div>
                <div>
                  <label htmlFor="proj-hrs-bud" className="block text-xs font-medium text-[#525866] mb-1">
                    Hours budgeted
                  </label>
                  <input
                    id="proj-hrs-bud"
                    type="number"
                    min="0"
                    step="any"
                    value={form.hoursBudgeted}
                    onChange={(e) => setForm({ ...form, hoursBudgeted: e.target.value })}
                    className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-[#D0D5DD] rounded-md"
                  />
                </div>
                <div>
                  <label htmlFor="proj-hrs-log" className="block text-xs font-medium text-[#525866] mb-1">
                    Hours logged
                  </label>
                  <input
                    id="proj-hrs-log"
                    type="number"
                    min="0"
                    step="any"
                    value={form.hoursLogged}
                    onChange={(e) => setForm({ ...form, hoursLogged: e.target.value })}
                    className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-[#D0D5DD] rounded-md"
                  />
                </div>
                <div>
                  <label htmlFor="proj-progress" className="block text-xs font-medium text-[#525866] mb-1">
                    Progress (%)
                  </label>
                  <input
                    id="proj-progress"
                    type="number"
                    min="0"
                    max="100"
                    value={form.progress}
                    onChange={(e) => setForm({ ...form, progress: e.target.value })}
                    className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-[#D0D5DD] rounded-md"
                  />
                </div>
                <div>
                  <label htmlFor="proj-unit" className="block text-xs font-medium text-[#525866] mb-1">
                    Business unit
                  </label>
                  <select
                    id="proj-unit"
                    value={form.businessUnit}
                    onChange={(e) => {
                      const next = e.target.value as BusinessUnit;
                      setForm({
                        ...form,
                        businessUnit: next,
                        functionalTeam: getDefaultTeamForUnit(next),
                      });
                    }}
                    className="w-full px-3 py-2 text-sm bg-white border border-[#D0D5DD] rounded-md"
                  >
                    {BUSINESS_UNITS.map((u) => (
                      <option key={u.id} value={u.id}>
                        {u.label} — {u.description}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="proj-team" className="block text-xs font-medium text-[#525866] mb-1">
                    Functional team
                  </label>
                  <select
                    id="proj-team"
                    value={form.functionalTeam}
                    onChange={(e) => {
                      const nextTeam = e.target.value as FunctionalTeam;
                      setForm({
                        ...form,
                        functionalTeam: nextTeam,
                        businessUnit: getFunctionalTeamMeta(nextTeam).businessUnit,
                      });
                    }}
                    className="w-full px-3 py-2 text-sm bg-white border border-[#D0D5DD] rounded-md"
                  >
                    {FUNCTIONAL_TEAMS.map((t) => (
                      <option key={t.id} value={t.id}>
                        {String(t.order).padStart(2, '0')}. {t.label} ({t.businessUnit})
                      </option>
                    ))}
                  </select>
                </div>
                <div className="sm:col-span-2">
                  <label htmlFor="proj-notes" className="block text-xs font-medium text-[#525866] mb-1">
                    Deliverables & scope notes
                  </label>
                  <textarea
                    id="proj-notes"
                    rows={3}
                    value={form.notes}
                    onChange={(e) => setForm({ ...form, notes: e.target.value })}
                    placeholder="Key milestones, review dates, Drive brief links..."
                    className="w-full px-3 py-2 text-sm border border-[#D0D5DD] rounded-md"
                  />
                </div>
              </div>

              {formError && <p className="text-xs text-[#DC2626]">{formError}</p>}

              <div className="pt-3 border-t border-[#E5E5E2] flex items-center justify-end gap-3">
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
                  {saving ? 'Saving...' : editingProject ? 'Save changes' : 'Create project'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
