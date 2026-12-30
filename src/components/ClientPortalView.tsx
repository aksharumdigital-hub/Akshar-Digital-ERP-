import { useMemo, useState, type FormEvent } from 'react';
import {
  CheckCircle2,
  ExternalLink,
  FileSignature,
  Plus,
  Receipt,
  RotateCcw,
  Trash2,
  X,
} from 'lucide-react';
import { formatCurrency, getSafeHttpUrl } from '../lib/domain';
import type {
  ClientContract,
  ContractStatus,
  CreativeProof,
  ErpRoleId,
} from '../lib/erpCore';
import type {
  Client,
  CurrencyCode,
  Invoice,
  Project,
} from '../types/crm';

interface ClientPortalViewProps {
  clients: Client[];
  projects: Project[];
  invoices: Invoice[];
  proofs: CreativeProof[];
  contracts: ClientContract[];
  activeRole: ErpRoleId;
  onApproveProof: (proof: CreativeProof) => Promise<void>;
  onRequestProofRevision: (proof: CreativeProof, feedback: string) => Promise<void>;
  onPayInvoice: (invoice: Invoice) => Promise<void>;
  onSaveContracts: (next: ClientContract[]) => Promise<void>;
}

export function ClientPortalView({
  clients,
  projects,
  invoices,
  proofs,
  contracts,
  activeRole,
  onApproveProof,
  onRequestProofRevision,
  onPayInvoice,
  onSaveContracts,
}: ClientPortalViewProps) {
  const [selectedClient, setSelectedClient] = useState<string>('ALL');
  const [feedbackDrafts, setFeedbackDrafts] = useState<Record<string, string>>({});
  const [contractModal, setContractModal] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [portalError, setPortalError] = useState<string | null>(null);

  const [cForm, setCForm] = useState({
    title: '',
    clientName: '',
    contractType: 'retainer' as ClientContract['contractType'],
    value: 60000,
    currency: 'INR' as CurrencyCode,
    startDate: new Date().toISOString().slice(0, 10),
    endDate: '',
    documentUrl: '',
    signedBy: '',
    notes: '',
  });

  const canManageContracts =
    activeRole === 'super_admin' || activeRole === 'account_manager' || activeRole === 'finance';

  const scopedProjects = useMemo(
    () =>
      selectedClient === 'ALL'
        ? projects
        : projects.filter((p) => p.clientName === selectedClient),
    [projects, selectedClient]
  );

  const scopedInvoices = useMemo(
    () =>
      selectedClient === 'ALL'
        ? invoices.filter((i) => i.status !== 'void')
        : invoices.filter((i) => i.clientName === selectedClient && i.status !== 'void'),
    [invoices, selectedClient]
  );

  const scopedProofs = useMemo(
    () =>
      selectedClient === 'ALL'
        ? proofs
        : proofs.filter((p) => p.clientName === selectedClient),
    [proofs, selectedClient]
  );

  const scopedContracts = useMemo(
    () =>
      selectedClient === 'ALL'
        ? contracts
        : contracts.filter((c) => c.clientName === selectedClient),
    [contracts, selectedClient]
  );

  const handleAddContract = async (e: FormEvent) => {
    e.preventDefault();
    if (!cForm.title.trim() || !cForm.clientName.trim()) return;
    const item: ClientContract = {
      id: `ctr_${Date.now()}`,
      title: cForm.title.trim(),
      clientId: clients.find((c) => c.name === cForm.clientName)?.id || '',
      clientName: cForm.clientName.trim(),
      contractType: cForm.contractType,
      value: Math.max(0, Number(cForm.value) || 0),
      currency: cForm.currency,
      startDate: cForm.startDate,
      endDate: cForm.endDate,
      status: 'active' as ContractStatus,
      documentUrl: cForm.documentUrl.trim(),
      signedBy: cForm.signedBy.trim(),
      notes: cForm.notes.trim(),
    };
    await onSaveContracts([item, ...contracts]);
    setContractModal(false);
    setCForm({
      title: '',
      clientName: '',
      contractType: 'retainer',
      value: 60000,
      currency: 'INR',
      startDate: new Date().toISOString().slice(0, 10),
      endDate: '',
      documentUrl: '',
      signedBy: '',
      notes: '',
    });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-[#666666]">
            {activeRole === 'client' ? 'Client Workspace' : 'External Portal Preview'}
          </p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-[#0A0A0A]">
            Client Portal &amp; Contracts
          </h1>
          <p className="mt-1 text-sm text-[#525252]">
            Track project delivery status, approve creative deliverables, manage SOW contracts, and settle invoices.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Filter client portal account"
            value={selectedClient}
            onChange={(e) => setSelectedClient(e.target.value)}
            className="px-3 py-2 text-xs font-medium bg-white border border-[#E5E5E2] rounded-md"
          >
            <option value="ALL">All Client Accounts</option>
            {clients.map((c) => (
              <option key={c.id} value={c.name}>
                {c.name}
              </option>
            ))}
          </select>
          {canManageContracts && (
            <button
              type="button"
              onClick={() => setContractModal(true)}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-[#0A0A0A] bg-[#FECD04] hover:bg-[#E5B800] rounded-md whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              Add Contract
            </button>
          )}
        </div>
      </div>

      {portalError && (
        <div className="text-xs text-[#B91C1C] bg-[#FEF2F2] border border-[#FECACA] rounded-md px-4 py-2.5 flex items-center justify-between gap-3">
          <span>{portalError}</span>
          <button type="button" onClick={() => setPortalError(null)} className="font-semibold underline">
            Dismiss
          </button>
        </div>
      )}

      {/* Deliverable Approvals */}
      <section className="bg-white border border-[#E5E5E2] rounded-lg p-5 sm:p-6">
        <h2 className="text-base font-semibold text-[#0A0A0A]">Deliverables Awaiting Approval</h2>
        <p className="text-xs text-[#666666] mb-4">
          Review active creative proofs and approve or request revisions within the agreed cap.
        </p>
        {scopedProofs.length === 0 ? (
          <p className="text-sm text-[#666666] py-6 border border-dashed border-[#E5E5E2] rounded-md text-center">
            No deliverables shared for review yet. Upload a proof in Projects &amp; Creative Production.
          </p>
        ) : (
          <div className="divide-y divide-[#E5E5E2]">
            {scopedProofs.map((proof) => {
              const latest = proof.versions[proof.versions.length - 1];
              const safeUrl = latest?.assetUrl ? getSafeHttpUrl(latest.assetUrl) : null;
              const atLimit = proof.revisionsUsed >= proof.maxRevisions;
              return (
                <div key={proof.id} className="py-4 first:pt-0 last:pb-0 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-semibold text-[#0A0A0A]">{proof.title}</span>
                      <span className="text-xs font-mono text-[#666666]">
                        v{proof.currentVersion} · {proof.revisionsUsed}/{proof.maxRevisions} rev.
                      </span>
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
                    <p className="mt-0.5 text-xs text-[#666666]">
                      {proof.clientName} · {proof.projectName || 'General Campaign'}
                      {proof.dueDate ? ` · Due ${proof.dueDate}` : ''}
                    </p>
                    {proof.clientFeedback && (
                      <p className="mt-1 text-xs text-[#525252] italic">
                        Feedback: &ldquo;{proof.clientFeedback}&rdquo;
                      </p>
                    )}
                    {safeUrl && (
                      <a
                        href={safeUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="mt-1.5 inline-flex items-center gap-1 text-xs font-medium text-[#0A0A0A] underline"
                      >
                        Open deliverable v{proof.currentVersion} <ExternalLink className="w-3 h-3" />
                      </a>
                    )}
                  </div>
                  {proof.status !== 'approved' && (
                    <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 shrink-0">
                      <input
                        type="text"
                        placeholder="Revision note..."
                        value={feedbackDrafts[proof.id] ?? ''}
                        onChange={(e) =>
                          setFeedbackDrafts((prev) => ({ ...prev, [proof.id]: e.target.value }))
                        }
                        className="px-2.5 py-1.5 text-xs border border-[#E5E5E2] rounded-md w-full sm:w-44"
                      />
                      <button
                        type="button"
                        disabled={busyId === proof.id || atLimit}
                        onClick={async () => {
                          setBusyId(proof.id);
                          setPortalError(null);
                          try {
                            await onRequestProofRevision(
                              proof,
                              feedbackDrafts[proof.id] || 'Please refine this version.'
                            );
                            setFeedbackDrafts((prev) => ({ ...prev, [proof.id]: '' }));
                          } catch (err) {
                            setPortalError(err instanceof Error ? err.message : 'Revision limit reached.');
                          } finally {
                            setBusyId(null);
                          }
                        }}
                        className="inline-flex items-center justify-center gap-1 px-3 py-1.5 text-xs font-medium text-[#D97706] bg-white border border-[#FDE68A] hover:bg-[#FFFBEB] rounded-md disabled:opacity-45"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        {atLimit ? 'Limit Reached' : 'Request Revision'}
                      </button>
                      <button
                        type="button"
                        disabled={busyId === proof.id}
                        onClick={async () => {
                          setBusyId(proof.id);
                          try {
                            await onApproveProof(proof);
                          } finally {
                            setBusyId(null);
                          }
                        }}
                        className="inline-flex items-center justify-center gap-1 px-3 py-1.5 text-xs font-semibold text-white bg-[#15803D] hover:bg-[#166534] rounded-md disabled:opacity-60"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        Approve
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Project Status */}
        <section className="bg-white border border-[#E5E5E2] rounded-lg p-5 sm:p-6">
          <h2 className="text-base font-semibold text-[#0A0A0A] mb-3">Project Status</h2>
          {scopedProjects.length === 0 ? (
            <p className="text-xs text-[#666666] py-6">No active projects found for this selection.</p>
          ) : (
            <ul className="space-y-4">
              {scopedProjects.map((p) => (
                <li key={p.id} className="border-b border-[#EFEFEA] pb-3 last:border-b-0 last:pb-0">
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="text-sm font-medium text-[#0A0A0A]">{p.name}</span>
                    <span className="text-xs font-mono text-[#525252] capitalize">
                      {p.status.replace('_', ' ')} · {p.progress}%
                    </span>
                  </div>
                  <p className="text-xs text-[#666666]">
                    {p.clientName} · {p.serviceType}
                    {p.dueDate ? ` · Due ${p.dueDate}` : ''}
                  </p>
                  <div className="mt-2 h-1.5 bg-[#EFEFEA] rounded-full overflow-hidden">
                    <div className="h-full bg-[#FECD04]" style={{ width: `${Math.min(100, p.progress)}%` }} />
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* Invoices & Payments */}
        <section className="bg-white border border-[#E5E5E2] rounded-lg p-5 sm:p-6">
          <h2 className="text-base font-semibold text-[#0A0A0A] mb-3 flex items-center gap-2">
            <Receipt className="w-4 h-4 text-[#525252]" /> Invoices &amp; Payments
          </h2>
          {scopedInvoices.length === 0 ? (
            <p className="text-xs text-[#666666] py-6">No invoices issued yet.</p>
          ) : (
            <ul className="divide-y divide-[#EFEFEA]">
              {scopedInvoices.map((inv) => {
                const balance = Math.max(0, (inv.amount || 0) - (inv.amountPaid || 0));
                const isPaid = inv.status === 'paid' || balance <= 0;
                return (
                  <li key={inv.id} className="py-3 first:pt-0 last:pb-0 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="font-mono text-xs font-semibold text-[#0A0A0A]">
                        {inv.invoiceNumber} · {inv.clientName}
                      </p>
                      <p className="text-xs text-[#666666] tabular-nums">
                        Due {inv.dueDate || '—'} ·{' '}
                        <span className={inv.status === 'overdue' ? 'text-[#DC2626] font-semibold' : ''}>
                          {inv.status}
                        </span>
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="font-mono text-xs font-semibold text-[#0A0A0A] tabular-nums">
                        {formatCurrency(inv.amount, inv.currency)}
                      </span>
                      {!isPaid && (
                        <button
                          type="button"
                          disabled={busyId === inv.id}
                          onClick={async () => {
                            setBusyId(inv.id);
                            try {
                              await onPayInvoice(inv);
                            } finally {
                              setBusyId(null);
                            }
                          }}
                          className="px-2.5 py-1 text-xs font-semibold bg-[#0A0A0A] text-[#FECD04] hover:bg-[#222222] rounded disabled:opacity-60"
                        >
                          Pay Invoice
                        </button>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>

      {/* Contracts & SOW Vault */}
      <section className="bg-white border border-[#E5E5E2] rounded-lg p-5 sm:p-6">
        <div className="flex items-center justify-between gap-2 mb-4">
          <div className="flex items-center gap-2">
            <FileSignature className="w-4 h-4 text-[#525252]" />
            <h2 className="text-base font-semibold text-[#0A0A0A]">Contracts &amp; SOW Vault</h2>
          </div>
          <span className="text-xs text-[#666666] tabular-nums">{scopedContracts.length} documents</span>
        </div>
        {scopedContracts.length === 0 ? (
          <p className="text-xs text-[#666666] py-6 border border-dashed border-[#E5E5E2] rounded-md text-center">
            Store signed MSAs, retainers, NDAs, and project SOWs with renewal tracking.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[700px] text-sm">
              <thead>
                <tr className="border-b border-[#E5E5E2] text-xs font-medium text-[#666666]">
                  <th className="py-2.5 pr-3">Contract</th>
                  <th className="py-2.5 px-3">Client</th>
                  <th className="py-2.5 px-3">Type</th>
                  <th className="py-2.5 px-3">Term</th>
                  <th className="py-2.5 px-3 text-right">Value</th>
                  <th className="py-2.5 pl-3 text-right">Link</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EFEFEA]">
                {scopedContracts.map((c) => {
                  const safeUrl = c.documentUrl ? getSafeHttpUrl(c.documentUrl) : null;
                  return (
                    <tr key={c.id} className="hover:bg-[#F7F7F5]">
                      <td className="py-2.5 pr-3 font-medium text-[#0A0A0A]">{c.title}</td>
                      <td className="py-2.5 px-3 text-xs text-[#525252]">{c.clientName}</td>
                      <td className="py-2.5 px-3 text-xs text-[#525252] capitalize">
                        {c.contractType.replace('_', ' ')}
                      </td>
                      <td className="py-2.5 px-3 font-mono text-xs text-[#525252] tabular-nums">
                        {c.startDate || '—'} → {c.endDate || 'Open'}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono text-xs tabular-nums text-[#0A0A0A]">
                        {formatCurrency(c.value, c.currency)}
                      </td>
                      <td className="py-2.5 pl-3 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-2">
                          {safeUrl && (
                            <a
                              href={safeUrl}
                              target="_blank"
                              rel="noreferrer"
                              className="text-xs font-medium text-[#0A0A0A] underline"
                            >
                              View
                            </a>
                          )}
                          {canManageContracts && (
                            <button
                              type="button"
                              onClick={() => void onSaveContracts(contracts.filter((x) => x.id !== c.id))}
                              className="p-1 text-[#666666] hover:text-[#DC2626]"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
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
      </section>

      {contractModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="bg-white border border-[#E5E5E2] rounded-xl w-full max-w-lg p-6">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-base font-semibold text-[#0A0A0A]">Add Client Contract</h2>
              <button type="button" onClick={() => setContractModal(false)} className="p-1 text-[#525252]">
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleAddContract} className="space-y-3">
              <input
                required
                placeholder="Contract title (e.g. 2027 Annual Retainer MSA)"
                value={cForm.title}
                onChange={(e) => setCForm({ ...cForm, title: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-[#E5E5E2] rounded-md"
              />
              <div className="grid grid-cols-2 gap-3">
                <input
                  required
                  list="portal-clients-dl"
                  placeholder="Client name"
                  value={cForm.clientName}
                  onChange={(e) => setCForm({ ...cForm, clientName: e.target.value })}
                  className="px-3 py-2 text-sm border border-[#E5E5E2] rounded-md"
                />
                <datalist id="portal-clients-dl">
                  {clients.map((c) => (
                    <option key={c.id} value={c.name} />
                  ))}
                </datalist>
                <select
                  value={cForm.contractType}
                  onChange={(e) =>
                    setCForm({ ...cForm, contractType: e.target.value as ClientContract['contractType'] })
                  }
                  className="px-3 py-2 text-sm border border-[#E5E5E2] rounded-md bg-white"
                >
                  <option value="retainer">Retainer Agreement</option>
                  <option value="project_sow">Project SOW</option>
                  <option value="msa">Master Services (MSA)</option>
                  <option value="nda">NDA</option>
                </select>
                <input
                  type="number"
                  min="0"
                  placeholder="Contract value"
                  value={cForm.value}
                  onChange={(e) => setCForm({ ...cForm, value: Number(e.target.value) })}
                  className="px-3 py-2 text-sm font-mono border border-[#E5E5E2] rounded-md"
                />
                <select
                  value={cForm.currency}
                  onChange={(e) => setCForm({ ...cForm, currency: e.target.value as CurrencyCode })}
                  className="px-3 py-2 text-sm border border-[#E5E5E2] rounded-md bg-white"
                >
                  <option value="INR">INR</option>
                  <option value="USD">USD</option>
                  <option value="EUR">EUR</option>
                  <option value="GBP">GBP</option>
                </select>
                <input
                  type="date"
                  value={cForm.startDate}
                  onChange={(e) => setCForm({ ...cForm, startDate: e.target.value })}
                  className="px-3 py-2 text-sm border border-[#E5E5E2] rounded-md"
                />
                <input
                  type="date"
                  value={cForm.endDate}
                  onChange={(e) => setCForm({ ...cForm, endDate: e.target.value })}
                  className="px-3 py-2 text-sm border border-[#E5E5E2] rounded-md"
                />
              </div>
              <input
                type="url"
                placeholder="Cloud document URL (https://drive.google.com/...)"
                value={cForm.documentUrl}
                onChange={(e) => setCForm({ ...cForm, documentUrl: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-[#E5E5E2] rounded-md"
              />
              <input
                placeholder="Signed by"
                value={cForm.signedBy}
                onChange={(e) => setCForm({ ...cForm, signedBy: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-[#E5E5E2] rounded-md"
              />
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setContractModal(false)} className="px-3 py-2 text-xs text-[#525252]">
                  Cancel
                </button>
                <button type="submit" className="px-4 py-2 text-xs font-semibold bg-[#FECD04] text-[#0A0A0A] rounded-md">
                  Save Contract
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
