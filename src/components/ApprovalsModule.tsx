import { useMemo, useState, type FormEvent } from 'react';
import { Check, ClipboardCheck, Plus, RotateCcw, Trash2, X } from 'lucide-react';
import {
  APPROVAL_CATEGORIES,
  BUSINESS_UNITS,
  formatCurrency,
  FUNCTIONAL_TEAMS,
  getFunctionalTeamMeta,
} from '../lib/domain';
import { approvalInputSchema } from '../lib/validation';
import type {
  ApprovalCategory,
  ApprovalItem,
  ApprovalStatus,
  BusinessUnit,
  CurrencyCode,
  FunctionalTeam,
  PermissionLevel,
} from '../types/crm';

interface ApprovalsModuleProps {
  approvals: ApprovalItem[];
  currentUserUid: string;
  currentUserName: string;
  selectedUnit: 'ALL' | BusinessUnit;
  accessLevel: PermissionLevel;
  onCreateApproval: (
    data: Omit<ApprovalItem, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>
  ) => Promise<void>;
  onUpdateStatus: (approvalId: string, status: ApprovalStatus) => Promise<void>;
  onDeleteApproval: (approval: ApprovalItem) => void;
}

const STATUS_STYLE: Record<ApprovalStatus, string> = {
  pending: 'bg-[#FFF8D6] text-[#8A6D00]',
  approved: 'bg-[#DCFCE7] text-[#15803D]',
  revision_requested: 'bg-[#E0F2FE] text-[#0369A1]',
  rejected: 'bg-[#FEE2E2] text-[#DC2626]',
};

export function ApprovalsModule({
  approvals,
  currentUserUid,
  currentUserName,
  selectedUnit,
  accessLevel,
  onCreateApproval,
  onUpdateStatus,
  onDeleteApproval,
}: ApprovalsModuleProps) {
  const canEdit = accessLevel === 'edit' || accessLevel === 'admin';
  const canAdmin = accessLevel === 'admin';

  const [filterStatus, setFilterStatus] = useState<'all' | ApprovalStatus>('all');
  const [modalOpen, setModalOpen] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const [form, setForm] = useState({
    title: '',
    businessUnit: (selectedUnit === 'ALL' ? 'ADCA' : selectedUnit) as BusinessUnit,
    functionalTeam: 'design' as FunctionalTeam,
    category: 'creative' as ApprovalCategory,
    requestedBy: currentUserName,
    approverName: '',
    amount: '0',
    currency: 'INR' as CurrencyCode,
    dueDate: new Date().toISOString().slice(0, 10),
    notes: '',
  });

  const filtered = useMemo(
    () =>
      approvals.filter((a) => {
        if (selectedUnit !== 'ALL' && a.businessUnit !== selectedUnit) return false;
        if (filterStatus !== 'all' && a.status !== filterStatus) return false;
        return true;
      }),
    [approvals, selectedUnit, filterStatus]
  );

  const pendingCount = approvals.filter((a) => a.status === 'pending').length;
  const approvedCount = approvals.filter((a) => a.status === 'approved').length;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);
    const parsed = approvalInputSchema.safeParse({
      ...form,
      amount: Number(form.amount) || 0,
      status: 'pending',
    });
    if (!parsed.success) {
      setFormError(parsed.error.issues[0]?.message || 'Check approval details.');
      return;
    }
    setSaving(true);
    try {
      await onCreateApproval(parsed.data);
      setModalOpen(false);
      setForm((f) => ({ ...f, title: '', amount: '0', notes: '' }));
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Unable to submit approval.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight text-[#0A0A0A]">
            Creative &amp; Budget Approvals
          </h1>
          <p className="mt-1 text-sm text-[#687080]">
            Structured sign-offs for ad creatives, brand assets, client proposals, budgets, and production spends (+35 XP when approved).
          </p>
        </div>
        {canEdit && (
          <button
            type="button"
            onClick={() => {
              setFormError(null);
              setModalOpen(true);
            }}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-[#0A0A0A] bg-[#FECD04] hover:bg-[#E5B800] rounded-md self-start md:self-auto"
          >
            <Plus className="w-4 h-4" />
            Request approval
          </button>
        )}
      </div>

      {!canEdit && (
        <div className="px-4 py-2.5 text-xs font-medium text-[#8A6D00] bg-[#FFF8D6] border border-[#FECD04]/60 rounded-md">
          View-only access enabled for Approvals.
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5">
          {(['all', 'pending', 'revision_requested', 'approved', 'rejected'] as const).map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => setFilterStatus(s)}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors capitalize ${
                filterStatus === s
                  ? 'bg-[#0A0A0A] text-white'
                  : 'bg-white border border-[#E5E5E2] text-[#525866] hover:text-[#0A0A0A]'
              }`}
            >
              {s.replace('_', ' ')}
            </button>
          ))}
        </div>
        <p className="text-xs text-[#687080] font-mono">
          {pendingCount} pending · {approvedCount} approved
        </p>
      </div>

      {filtered.length === 0 ? (
        <div className="bg-white border border-[#E5E5E2] rounded-xl py-14 text-center">
          <ClipboardCheck className="w-8 h-8 text-[#A3A3A3] mx-auto mb-2" />
          <p className="text-sm font-medium text-[#0A0A0A]">No approval requests</p>
          <p className="text-xs text-[#687080] mt-1">
            Submit creative drafts, proposals, or budget requests for team sign-off.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filtered.map((item) => {
            const isOwner = item.ownerId === currentUserUid;
            return (
              <div
                key={item.id}
                className="bg-white border border-[#E5E5E2] rounded-lg p-5 flex flex-col gap-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-[11px] font-semibold uppercase tracking-wide text-[#8A6D00]">
                      {APPROVAL_CATEGORIES.find((c) => c.id === item.category)?.label ??
                        item.category}
                    </p>
                    <h3 className="text-base font-semibold text-[#0A0A0A] leading-snug">
                      {item.title}
                    </h3>
                  </div>
                  <span
                    className={`text-[10px] font-semibold uppercase px-2 py-0.5 rounded shrink-0 ${STATUS_STYLE[item.status]}`}
                  >
                    {item.status.replace('_', ' ')}
                  </span>
                </div>

                <div className="text-xs text-[#525866] space-y-1">
                  <p>
                    {getFunctionalTeamMeta(item.functionalTeam).shortLabel} · {item.businessUnit}
                  </p>
                  <p>
                    Requested by <span className="font-medium text-[#0A0A0A]">{item.requestedBy}</span>
                    {item.approverName ? ` → ${item.approverName}` : ''}
                  </p>
                  {item.amount > 0 && (
                    <p className="font-mono font-semibold text-[#0A0A0A]">
                      {formatCurrency(item.amount, item.currency)}
                    </p>
                  )}
                  {item.dueDate && <p>Due: {item.dueDate}</p>}
                  {item.notes && <p className="text-[#687080] line-clamp-2">{item.notes}</p>}
                </div>

                {isOwner && (canEdit || canAdmin) && (
                  <div className="mt-auto pt-3 border-t border-[#F2F2EE] flex items-center justify-between gap-2">
                    {canEdit && (
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => void onUpdateStatus(item.id, 'approved')}
                          title="Approve"
                          className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-semibold bg-[#DCFCE7] text-[#15803D] rounded hover:bg-[#BBF7D0]"
                        >
                          <Check className="w-3 h-3" />
                          Approve
                        </button>
                        <button
                          type="button"
                          onClick={() => void onUpdateStatus(item.id, 'revision_requested')}
                          title="Request revision"
                          className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-semibold bg-[#E0F2FE] text-[#0369A1] rounded hover:bg-[#BAE6FD]"
                        >
                          <RotateCcw className="w-3 h-3" />
                          Revise
                        </button>
                      </div>
                    )}
                    {canAdmin && (
                      <button
                        type="button"
                        onClick={() => onDeleteApproval(item)}
                        aria-label={`Delete ${item.title}`}
                        className="p-1 text-[#DC2626] hover:text-[#991B1B]"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0A0A0A]/55 p-4">
          <div className="bg-white rounded-xl border border-[#E5E5E2] w-full max-w-lg max-h-[90vh] overflow-y-auto">
            <div className="px-5 py-4 border-b border-[#E5E5E2] flex items-center justify-between">
              <h2 className="font-display text-lg font-semibold text-[#0A0A0A]">
                New Approval Request
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                aria-label="Close modal"
                className="p-1 text-[#687080]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={(e) => void handleSubmit(e)} className="p-5 space-y-3">
              {formError && (
                <p className="text-xs text-[#B91C1C] bg-[#FEF2F2] border border-[#FECACA] px-3 py-2 rounded">
                  {formError}
                </p>
              )}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-[#525866] mb-1">Title *</label>
                  <input
                    type="text"
                    required
                    value={form.title}
                    onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
                    placeholder="e.g., Diwali Reel Final Cut Sign-Off"
                    className="w-full px-3 py-2 text-sm border border-[#E5E5E2] rounded-md"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#525866] mb-1">Category</label>
                  <select
                    value={form.category}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, category: e.target.value as ApprovalCategory }))
                    }
                    className="w-full px-3 py-2 text-sm border border-[#E5E5E2] rounded-md"
                  >
                    {APPROVAL_CATEGORIES.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#525866] mb-1">Unit</label>
                  <select
                    value={form.businessUnit}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, businessUnit: e.target.value as BusinessUnit }))
                    }
                    className="w-full px-3 py-2 text-sm border border-[#E5E5E2] rounded-md"
                  >
                    {BUSINESS_UNITS.map((u) => (
                      <option key={u.id} value={u.id}>
                        {u.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#525866] mb-1">Team</label>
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
                  <label className="block text-xs font-medium text-[#525866] mb-1">Approver</label>
                  <input
                    type="text"
                    value={form.approverName}
                    onChange={(e) => setForm((f) => ({ ...f, approverName: e.target.value }))}
                    placeholder="Reviewer name"
                    className="w-full px-3 py-2 text-sm border border-[#E5E5E2] rounded-md"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#525866] mb-1">
                    Amount (optional)
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={form.amount}
                    onChange={(e) => setForm((f) => ({ ...f, amount: e.target.value }))}
                    className="w-full px-3 py-2 text-sm border border-[#E5E5E2] rounded-md"
                  />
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
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-[#525866] mb-1">Notes</label>
                  <textarea
                    rows={3}
                    value={form.notes}
                    onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))}
                    className="w-full px-3 py-2 text-sm border border-[#E5E5E2] rounded-md"
                  />
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 text-sm bg-[#F2F2EE] rounded-md"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-4 py-2 text-sm font-semibold text-[#0A0A0A] bg-[#FECD04] hover:bg-[#E5B800] rounded-md"
                >
                  {saving ? 'Submitting...' : 'Submit request'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
