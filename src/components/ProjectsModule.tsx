import { useMemo, useState, type FormEvent } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  ExternalLink,
  Plus,
  RotateCcw,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { formatCurrency, getSafeHttpUrl } from '../lib/domain';
import type { CreativeProof, ProofVersion } from '../lib/erpCore';
import type {
  AgencyTask,
  ApprovalCategory,
  ApprovalItem,
  ApprovalStatus,
  BusinessUnit,
  Client,
  Project,
  ProjectStatus,
} from '../types/crm';

interface ProjectsModuleProps {
  projects: Project[];
  tasks?: AgencyTask[];
  clients: Client[];
  proofs: CreativeProof[];
  approvals: ApprovalItem[];
  defaultUnit: BusinessUnit;
  currentUserName: string;
  canEdit: boolean;
  onOpenProjectTasks?: (projectId: string) => void;
  onCreateProject: (data: Omit<Project, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>) => Promise<void>;
  onUpdateProject: (id: string, data: Partial<Omit<Project, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>>) => Promise<void>;
  onDeleteProject: (project: Project) => void;
  onSaveProofs: (next: CreativeProof[]) => Promise<void>;
  onApproveProof: (proof: CreativeProof) => Promise<void>;
  onRequestProofRevision: (proof: CreativeProof, feedback: string) => Promise<void>;
  onCreateApproval: (data: Omit<ApprovalItem, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>) => Promise<void>;
  onUpdateApprovalStatus: (item: ApprovalItem, status: ApprovalStatus) => Promise<void>;
  onDeleteApproval: (item: ApprovalItem) => void;
}

export function ProjectsModule({
  projects,
  tasks = [],
  clients,
  proofs,
  approvals,
  defaultUnit,
  currentUserName,
  canEdit,
  onOpenProjectTasks,
  onCreateProject,
  onUpdateProject,
  onDeleteProject,
  onSaveProofs,
  onApproveProof,
  onRequestProofRevision,
  onCreateApproval,
  onUpdateApprovalStatus,
  onDeleteApproval,
}: ProjectsModuleProps) {
  const [subTab, setSubTab] = useState<'projects' | 'proofing' | 'approvals'>('projects');
  const [errorBanner, setErrorBanner] = useState<string | null>(null);

  const [projModal, setProjModal] = useState(false);
  const [proofModal, setProofModal] = useState(false);
  const [versionModalProof, setVersionModalProof] = useState<CreativeProof | null>(null);
  const [approvalModal, setApprovalModal] = useState(false);

  const taskCountsByProject = useMemo(() => {
    const counts = new Map<string, { total: number; open: number }>();
    for (const t of tasks) {
      if (!t.linkedProjectId) continue;
      const cur = counts.get(t.linkedProjectId) ?? { total: 0, open: 0 };
      cur.total += 1;
      if (t.status !== 'done') cur.open += 1;
      counts.set(t.linkedProjectId, cur);
    }
    return counts;
  }, [tasks]);

  const [pForm, setPForm] = useState({
    name: '',
    clientName: '',
    serviceType: 'Campaign Production',
    assigneeName: currentUserName,
    dueDate: '',
    budget: 80000,
    hoursBudgeted: 40,
    businessUnit: defaultUnit,
    notes: '',
  });

  const [prForm, setPrForm] = useState({
    title: '',
    projectId: '',
    clientName: '',
    assetType: 'design' as CreativeProof['assetType'],
    maxRevisions: 3,
    assetUrl: '',
    dueDate: '',
    notes: '',
  });

  const [vForm, setVForm] = useState({ assetUrl: '', notes: '' });

  const [aForm, setAForm] = useState({
    title: '',
    category: 'creative' as ApprovalCategory,
    approverName: '',
    amount: 0,
    dueDate: '',
    notes: '',
  });

  const handleCreateProj = async (e: FormEvent) => {
    e.preventDefault();
    if (!pForm.name.trim() || !pForm.clientName.trim()) return;
    const client = clients.find((c) => c.name === pForm.clientName);
    await onCreateProject({
      name: pForm.name.trim(),
      clientName: pForm.clientName.trim(),
      clientId: client?.id || '',
      orderId: '',
      serviceType: pForm.serviceType.trim() || 'Creative Campaign',
      status: 'planning',
      assigneeName: pForm.assigneeName.trim(),
      dueDate: pForm.dueDate,
      budget: Math.max(0, Number(pForm.budget) || 0),
      hoursBudgeted: Math.max(0, Number(pForm.hoursBudgeted) || 0),
      hoursLogged: 0,
      progress: 0,
      businessUnit: pForm.businessUnit,
      notes: pForm.notes.trim(),
    });
    setProjModal(false);
    setPForm({
      name: '',
      clientName: '',
      serviceType: 'Campaign Production',
      assigneeName: currentUserName,
      dueDate: '',
      budget: 80000,
      hoursBudgeted: 40,
      businessUnit: defaultUnit,
      notes: '',
    });
  };

  const handleCreateProofSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!prForm.title.trim()) return;
    const proj = projects.find((p) => p.id === prForm.projectId);
    const today = new Date().toISOString().slice(0, 10);
    const next: CreativeProof = {
      id: `proof_${Date.now()}`,
      title: prForm.title.trim(),
      projectId: proj?.id || '',
      projectName: proj?.name || '',
      clientName: prForm.clientName.trim() || proj?.clientName || 'Internal',
      assetType: prForm.assetType,
      status: 'in_review',
      maxRevisions: Math.max(1, Math.min(20, Number(prForm.maxRevisions) || 3)),
      revisionsUsed: 0,
      currentVersion: 1,
      versions: [
        {
          versionNumber: 1,
          label: 'v1',
          assetUrl: prForm.assetUrl.trim(),
          submittedBy: currentUserName,
          submittedAt: today,
          notes: prForm.notes.trim(),
        },
      ],
      clientFeedback: '',
      dueDate: prForm.dueDate,
      updatedAt: today,
    };
    await onSaveProofs([next, ...proofs]);
    setProofModal(false);
    setPrForm({
      title: '',
      projectId: '',
      clientName: '',
      assetType: 'design',
      maxRevisions: 3,
      assetUrl: '',
      dueDate: '',
      notes: '',
    });
  };

  const handleAddVersionSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!versionModalProof) return;
    const nextVer = versionModalProof.currentVersion + 1;
    const today = new Date().toISOString().slice(0, 10);
    const newVersion: ProofVersion = {
      versionNumber: nextVer,
      label: `v${nextVer}`,
      assetUrl: vForm.assetUrl.trim(),
      submittedBy: currentUserName,
      submittedAt: today,
      notes: vForm.notes.trim(),
    };
    const updatedList = proofs.map((p) =>
      p.id === versionModalProof.id
        ? {
            ...p,
            currentVersion: nextVer,
            status: 'in_review' as const,
            versions: [...p.versions, newVersion],
            updatedAt: today,
          }
        : p
    );
    await onSaveProofs(updatedList);
    setVersionModalProof(null);
    setVForm({ assetUrl: '', notes: '' });
  };

  const handleCreateApprovalSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!aForm.title.trim()) return;
    await onCreateApproval({
      title: aForm.title.trim(),
      businessUnit: defaultUnit,
      category: aForm.category,
      requestedBy: currentUserName,
      approverName: aForm.approverName.trim() || 'Creative Director',
      amount: Math.max(0, Number(aForm.amount) || 0),
      currency: 'INR',
      dueDate: aForm.dueDate,
      status: 'pending',
      notes: aForm.notes.trim(),
    });
    setApprovalModal(false);
    setAForm({ title: '', category: 'creative', approverName: '', amount: 0, dueDate: '', notes: '' });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-[#0A0A0A]">Projects</h1>
          <p className="mt-1 text-sm text-[#525252]">
            Manage campaign briefs, milestone budgets, versioned asset proofing, and approval queues.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {subTab === 'projects' && canEdit && (
            <button
              type="button"
              onClick={() => setProjModal(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-[#FECD04] hover:bg-[#E5B800] text-[#0A0A0A] rounded-md"
            >
              <Plus className="w-3.5 h-3.5" /> New Project
            </button>
          )}
          {subTab === 'proofing' && canEdit && (
            <button
              type="button"
              onClick={() => setProofModal(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-[#FECD04] hover:bg-[#E5B800] text-[#0A0A0A] rounded-md"
            >
              <Plus className="w-3.5 h-3.5" /> New Proof
            </button>
          )}
          {subTab === 'approvals' && canEdit && (
            <button
              type="button"
              onClick={() => setApprovalModal(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-[#FECD04] hover:bg-[#E5B800] text-[#0A0A0A] rounded-md"
            >
              <Plus className="w-3.5 h-3.5" /> New Request
            </button>
          )}
        </div>
      </div>

      {/* Sub-navigation */}
      <div className="flex items-center gap-1 p-1 bg-[#EFEFEA] rounded-lg w-fit max-w-full overflow-x-auto">
        {(
          [
            ['projects', `Projects (${projects.length})`],
            ['proofing', `Asset Proofing (${proofs.length})`],
            ['approvals', `Approvals (${approvals.length})`],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => setSubTab(id)}
            className={`px-3 py-1.5 text-xs font-semibold rounded-md whitespace-nowrap transition-colors ${
              subTab === id
                ? 'bg-white text-[#0A0A0A] shadow-sm'
                : 'text-[#525252] hover:text-[#0A0A0A]'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {errorBanner && (
        <div className="text-xs text-[#B91C1C] bg-[#FEF2F2] border border-[#FECACA] rounded-md px-4 py-2.5 flex items-center justify-between gap-2">
          <span>{errorBanner}</span>
          <button type="button" onClick={() => setErrorBanner(null)} className="underline font-semibold">
            Dismiss
          </button>
        </div>
      )}

      {/* PROJECTS & BRIEFS */}
      {subTab === 'projects' && (
        projects.length === 0 ? (
          <div className="bg-white border border-[#E5E5E2] rounded-lg py-14 px-6 text-center">
            <h2 className="text-base font-semibold text-[#0A0A0A]">No projects yet</h2>
            <p className="mt-1 text-sm text-[#666666]">
              Create a campaign brief to track hours, milestones, budgets, and profitability.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {projects.map((p) => (
              <article key={p.id} className="bg-white border border-[#E5E5E2] rounded-lg p-5 flex flex-col">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-xs font-mono text-[#666666]">
                      {p.businessUnit || 'ADCA'} · {p.serviceType}
                    </p>
                    <h3 className="mt-1 text-base font-semibold text-[#0A0A0A] leading-snug">
                      {p.name}
                    </h3>
                    <p className="text-xs text-[#525252] mt-0.5">{p.clientName}</p>
                  </div>
                  {canEdit && (
                    <button
                      type="button"
                      onClick={() => onDeleteProject(p)}
                      aria-label={`Delete project ${p.name}`}
                      className="p-1 text-[#666666] hover:text-[#DC2626]"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>

                {p.notes && (
                  <p className="mt-2.5 text-xs text-[#525252] line-clamp-2">{p.notes}</p>
                )}

                <div className="mt-4 space-y-2 text-xs">
                  <div className="flex justify-between font-mono tabular-nums">
                    <span className="text-[#666666]">Budget</span>
                    <span className="text-[#0A0A0A] font-semibold">
                      {formatCurrency(p.budget, 'INR')}
                    </span>
                  </div>
                  <div className="flex justify-between font-mono tabular-nums">
                    <span className="text-[#666666]">Hours Logged</span>
                    <span className="text-[#0A0A0A]">
                      {p.hoursLogged}h / {p.hoursBudgeted}h
                    </span>
                  </div>
                  <div>
                    <div className="flex justify-between text-[11px] mb-1">
                      <span className="text-[#666666]">Milestone Progress</span>
                      <span className="font-mono text-[#0A0A0A] tabular-nums">{p.progress}%</span>
                    </div>
                    <div className="h-1.5 bg-[#EFEFEA] rounded-full overflow-hidden">
                      <div
                        className="h-full bg-[#FECD04]"
                        style={{ width: `${Math.min(100, p.progress)}%` }}
                      />
                    </div>
                  </div>
                </div>

                <div className="mt-4 pt-3 border-t border-[#EFEFEA] flex items-center justify-between gap-2">
                  <select
                    aria-label={`Status for ${p.name}`}
                    value={p.status}
                    disabled={!canEdit}
                    onChange={(e) =>
                      void onUpdateProject(p.id, { status: e.target.value as ProjectStatus })
                    }
                    className="text-xs font-medium bg-transparent border border-[#E5E5E2] rounded px-2 py-1"
                  >
                    <option value="planning">Planning</option>
                    <option value="in_progress">In Progress</option>
                    <option value="review">In Review</option>
                    <option value="on_hold">On Hold</option>
                    <option value="completed">Completed</option>
                  </select>
                  {canEdit && (
                    <button
                      type="button"
                      onClick={() =>
                        void onUpdateProject(p.id, {
                          progress: Math.min(100, (p.progress || 0) + 10),
                        })
                      }
                      className="text-xs font-medium text-[#0A0A0A] hover:underline"
                    >
                      +10%
                    </button>
                  )}
                  {onOpenProjectTasks && (() => {
                    const stats = taskCountsByProject.get(p.id) ?? { total: 0, open: 0 };
                    return (
                      <button
                        type="button"
                        onClick={() => onOpenProjectTasks(p.id)}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-[#0A0A0A] hover:underline whitespace-nowrap"
                      >
                        Tasks ({stats.total}) <ArrowRight className="w-3 h-3" />
                      </button>
                    );
                  })()}
                </div>
              </article>
            ))}
          </div>
        )
      )}

      {/* CREATIVE ASSET PROOFING */}
      {subTab === 'proofing' && (
        proofs.length === 0 ? (
          <div className="bg-white border border-[#E5E5E2] rounded-lg py-14 px-6 text-center">
            <h2 className="text-base font-semibold text-[#0A0A0A]">No creative proofs yet</h2>
            <p className="mt-1 text-sm text-[#666666]">
              Track deliverable versions (v1, v2, v3) and enforce client revision limits before sign-off.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {proofs.map((proof) => {
              const latest = proof.versions[proof.versions.length - 1];
              const safeUrl = latest?.assetUrl ? getSafeHttpUrl(latest.assetUrl) : null;
              const atLimit = proof.revisionsUsed >= proof.maxRevisions;
              return (
                <article key={proof.id} className="bg-white border border-[#E5E5E2] rounded-lg p-5 space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="text-xs text-[#666666] capitalize">
                        {proof.assetType} · {proof.clientName} · {proof.projectName || 'Campaign'}
                      </p>
                      <h3 className="text-base font-semibold text-[#0A0A0A]">{proof.title}</h3>
                    </div>
                    <span
                      className={`text-xs font-semibold capitalize ${
                        proof.status === 'approved'
                          ? 'text-[#15803D]'
                          : proof.status === 'revision_requested'
                            ? 'text-[#D97706]'
                            : 'text-[#1D4ED8]'
                      }`}
                    >
                      {proof.status.replace('_', ' ')}
                    </span>
                  </div>

                  <div className="flex items-center justify-between text-xs font-mono bg-[#F7F7F5] rounded px-3 py-2">
                    <span>Current: v{proof.currentVersion}</span>
                    <span className={atLimit ? 'text-[#DC2626] font-semibold' : 'text-[#525252]'}>
                      Revisions: {proof.revisionsUsed} / {proof.maxRevisions}
                    </span>
                  </div>

                  {safeUrl && (
                    <a
                      href={safeUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 text-xs font-medium text-[#0A0A0A] underline"
                    >
                      Preview latest version (v{proof.currentVersion}) <ExternalLink className="w-3 h-3" />
                    </a>
                  )}

                  {proof.clientFeedback && (
                    <p className="text-xs text-[#525252] border-t border-[#EFEFEA] pt-2">
                      Latest feedback: {proof.clientFeedback}
                    </p>
                  )}

                  <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[#EFEFEA]">
                    {canEdit && (
                      <button
                        type="button"
                        onClick={() => {
                          setVersionModalProof(proof);
                          setVForm({ assetUrl: '', notes: '' });
                        }}
                        className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium bg-white border border-[#E5E5E2] hover:border-[#0A0A0A] rounded"
                      >
                        <Upload className="w-3 h-3" /> Upload v{proof.currentVersion + 1}
                      </button>
                    )}
                    {proof.status !== 'approved' && (
                      <>
                        <button
                          type="button"
                          disabled={atLimit}
                          onClick={async () => {
                            try {
                              await onRequestProofRevision(proof, 'Internal revision logged.');
                            } catch (err) {
                              setErrorBanner(err instanceof Error ? err.message : 'Revision limit reached.');
                            }
                          }}
                          className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-[#D97706] border border-[#FDE68A] rounded disabled:opacity-45"
                        >
                          <RotateCcw className="w-3 h-3" /> {atLimit ? 'Cap Hit' : 'Revise'}
                        </button>
                        <button
                          type="button"
                          onClick={() => void onApproveProof(proof)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-white bg-[#15803D] rounded"
                        >
                          <CheckCircle2 className="w-3 h-3" /> Approve
                        </button>
                      </>
                    )}
                    {canEdit && (
                      <button
                        type="button"
                        onClick={() => void onSaveProofs(proofs.filter((x) => x.id !== proof.id))}
                        className="ml-auto p-1 text-[#666666] hover:text-[#DC2626]"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        )
      )}

      {/* APPROVALS QUEUE */}
      {subTab === 'approvals' && (
        <div className="bg-white border border-[#E5E5E2] rounded-lg overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[700px] text-sm">
            <thead>
              <tr className="border-b border-[#E5E5E2] text-xs font-medium text-[#666666]">
                <th className="py-3 px-4">Item</th>
                <th className="py-3 px-4">Category</th>
                <th className="py-3 px-4">Requested By</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E5E5E2]">
              {approvals.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-10 text-center text-xs text-[#666666]">
                    No approval requests yet.
                  </td>
                </tr>
              ) : (
                approvals.map((a) => (
                  <tr key={a.id} className="hover:bg-[#F7F7F5]">
                    <td className="py-3 px-4 font-medium text-[#0A0A0A]">{a.title}</td>
                    <td className="py-3 px-4 text-xs text-[#525252] capitalize">{a.category.replace('_', ' ')}</td>
                    <td className="py-3 px-4 text-xs text-[#525252]">{a.requestedBy}</td>
                    <td className="py-3 px-4">
                      <select
                        value={a.status}
                        onChange={(e) => void onUpdateApprovalStatus(a, e.target.value as ApprovalStatus)}
                        className="text-xs border border-[#E5E5E2] rounded px-2 py-1 bg-white"
                      >
                        <option value="pending">Pending</option>
                        <option value="approved">Approved</option>
                        <option value="revision_requested">Revision Requested</option>
                        <option value="rejected">Rejected</option>
                      </select>
                    </td>
                    <td className="py-3 px-4 text-right">
                      {canEdit && (
                        <button
                          type="button"
                          onClick={() => onDeleteApproval(a)}
                          className="p-1 text-[#666666] hover:text-[#DC2626]"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}

      {/* Modals */}
      {projModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="bg-white border border-[#E5E5E2] rounded-xl w-full max-w-lg p-6">
            <div className="flex justify-between items-center mb-4">
              <h2 className="text-base font-semibold">New Project / Campaign Brief</h2>
              <button type="button" onClick={() => setProjModal(false)}><X className="w-4 h-4" /></button>
            </div>
            <form onSubmit={handleCreateProj} className="space-y-3">
              <input required placeholder="Project name" value={pForm.name} onChange={(e) => setPForm({ ...pForm, name: e.target.value })} className="w-full px-3 py-2 text-sm border border-[#E5E5E2] rounded-md" />
              <div className="grid grid-cols-2 gap-3">
                <input required list="proj-clients" placeholder="Client name" value={pForm.clientName} onChange={(e) => setPForm({ ...pForm, clientName: e.target.value })} className="px-3 py-2 text-sm border border-[#E5E5E2] rounded-md" />
                <datalist id="proj-clients">{clients.map((c) => <option key={c.id} value={c.name} />)}</datalist>
                <input placeholder="Service / type" value={pForm.serviceType} onChange={(e) => setPForm({ ...pForm, serviceType: e.target.value })} className="px-3 py-2 text-sm border border-[#E5E5E2] rounded-md" />
                <input type="number" min="0" placeholder="Budget (INR)" value={pForm.budget} onChange={(e) => setPForm({ ...pForm, budget: Number(e.target.value) })} className="px-3 py-2 text-sm font-mono border border-[#E5E5E2] rounded-md" />
                <input type="number" min="0" placeholder="Hours budgeted" value={pForm.hoursBudgeted} onChange={(e) => setPForm({ ...pForm, hoursBudgeted: Number(e.target.value) })} className="px-3 py-2 text-sm font-mono border border-[#E5E5E2] rounded-md" />
                <input type="date" value={pForm.dueDate} onChange={(e) => setPForm({ ...pForm, dueDate: e.target.value })} className="px-3 py-2 text-sm border border-[#E5E5E2] rounded-md" />
                <select value={pForm.businessUnit} onChange={(e) => setPForm({ ...pForm, businessUnit: e.target.value as BusinessUnit })} className="px-3 py-2 text-sm border border-[#E5E5E2] rounded-md bg-white">
                  <option value="ADCA">ADCA</option>
                  <option value="SB">SB</option>
                  <option value="SBS">SBS</option>
                </select>
              </div>
              <textarea rows={2} placeholder="Creative brief, deliverables & milestones..." value={pForm.notes} onChange={(e) => setPForm({ ...pForm, notes: e.target.value })} className="w-full px-3 py-2 text-sm border border-[#E5E5E2] rounded-md" />
              <div className="flex justify-end gap-2">
                <button type="button" onClick={() => setProjModal(false)} className="px-3 py-2 text-xs text-[#525252]">Cancel</button>
                <button type="submit" className="px-4 py-2 text-xs font-semibold bg-[#FECD04] text-[#0A0A0A] rounded-md">Create Project</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {proofModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="bg-white border border-[#E5E5E2] rounded-xl w-full max-w-lg p-6">
            <div className="flex justify-between items-center mb-4">
              <h2 className="text-base font-semibold">New Creative Asset Proof</h2>
              <button type="button" onClick={() => setProofModal(false)}><X className="w-4 h-4" /></button>
            </div>
            <form onSubmit={handleCreateProofSubmit} className="space-y-3">
              <input required placeholder="Deliverable title (e.g. Hero Carousel Banner)" value={prForm.title} onChange={(e) => setPrForm({ ...prForm, title: e.target.value })} className="w-full px-3 py-2 text-sm border border-[#E5E5E2] rounded-md" />
              <div className="grid grid-cols-2 gap-3">
                <select value={prForm.projectId} onChange={(e) => setPrForm({ ...prForm, projectId: e.target.value })} className="px-3 py-2 text-sm border border-[#E5E5E2] rounded-md bg-white">
                  <option value="">Select project</option>
                  {projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
                </select>
                <input placeholder="Client name" value={prForm.clientName} onChange={(e) => setPrForm({ ...prForm, clientName: e.target.value })} className="px-3 py-2 text-sm border border-[#E5E5E2] rounded-md" />
                <select value={prForm.assetType} onChange={(e) => setPrForm({ ...prForm, assetType: e.target.value as CreativeProof['assetType'] })} className="px-3 py-2 text-sm border border-[#E5E5E2] rounded-md bg-white">
                  <option value="design">Design</option>
                  <option value="video">Video</option>
                  <option value="social">Social Creative</option>
                  <option value="copy">Copywriting</option>
                  <option value="deck">Pitch Deck</option>
                  <option value="web">Web / UI</option>
                </select>
                <input type="number" min="1" max="20" placeholder="Revision limit" value={prForm.maxRevisions} onChange={(e) => setPrForm({ ...prForm, maxRevisions: Number(e.target.value) })} className="px-3 py-2 text-sm font-mono border border-[#E5E5E2] rounded-md" />
              </div>
              <input type="url" placeholder="Preview link (Figma / Drive / Frame.io URL)" value={prForm.assetUrl} onChange={(e) => setPrForm({ ...prForm, assetUrl: e.target.value })} className="w-full px-3 py-2 text-sm border border-[#E5E5E2] rounded-md" />
              <div className="flex justify-end gap-2">
                <button type="button" onClick={() => setProofModal(false)} className="px-3 py-2 text-xs text-[#525252]">Cancel</button>
                <button type="submit" className="px-4 py-2 text-xs font-semibold bg-[#FECD04] text-[#0A0A0A] rounded-md">Publish v1</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {versionModalProof && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="bg-white border border-[#E5E5E2] rounded-xl w-full max-w-md p-6">
            <div className="flex justify-between items-center mb-4">
              <h2 className="text-base font-semibold">
                Upload v{versionModalProof.currentVersion + 1} · {versionModalProof.title}
              </h2>
              <button type="button" onClick={() => setVersionModalProof(null)}><X className="w-4 h-4" /></button>
            </div>
            <form onSubmit={handleAddVersionSubmit} className="space-y-3">
              <input type="url" required placeholder="Updated asset URL" value={vForm.assetUrl} onChange={(e) => setVForm({ ...vForm, assetUrl: e.target.value })} className="w-full px-3 py-2 text-sm border border-[#E5E5E2] rounded-md" />
              <textarea rows={2} placeholder="What changed in this version?" value={vForm.notes} onChange={(e) => setVForm({ ...vForm, notes: e.target.value })} className="w-full px-3 py-2 text-sm border border-[#E5E5E2] rounded-md" />
              <div className="flex justify-end gap-2">
                <button type="button" onClick={() => setVersionModalProof(null)} className="px-3 py-2 text-xs text-[#525252]">Cancel</button>
                <button type="submit" className="px-4 py-2 text-xs font-semibold bg-[#FECD04] text-[#0A0A0A] rounded-md">Publish Version</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {approvalModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="bg-white border border-[#E5E5E2] rounded-xl w-full max-w-md p-6">
            <div className="flex justify-between items-center mb-4">
              <h2 className="text-base font-semibold">New Approval Request</h2>
              <button type="button" onClick={() => setApprovalModal(false)}><X className="w-4 h-4" /></button>
            </div>
            <form onSubmit={handleCreateApprovalSubmit} className="space-y-3">
              <input required placeholder="Approval title" value={aForm.title} onChange={(e) => setAForm({ ...aForm, title: e.target.value })} className="w-full px-3 py-2 text-sm border border-[#E5E5E2] rounded-md" />
              <select value={aForm.category} onChange={(e) => setAForm({ ...aForm, category: e.target.value as ApprovalCategory })} className="w-full px-3 py-2 text-sm border border-[#E5E5E2] rounded-md bg-white">
                <option value="creative">Creative</option>
                <option value="client_asset">Client Asset</option>
                <option value="proposal">Proposal</option>
                <option value="budget">Budget</option>
                <option value="expense">Expense</option>
                <option value="hiring">Hiring</option>
              </select>
              <input placeholder="Approver name" value={aForm.approverName} onChange={(e) => setAForm({ ...aForm, approverName: e.target.value })} className="w-full px-3 py-2 text-sm border border-[#E5E5E2] rounded-md" />
              <div className="flex justify-end gap-2">
                <button type="button" onClick={() => setApprovalModal(false)} className="px-3 py-2 text-xs text-[#525252]">Cancel</button>
                <button type="submit" className="px-4 py-2 text-xs font-semibold bg-[#FECD04] text-[#0A0A0A] rounded-md">Submit Request</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
