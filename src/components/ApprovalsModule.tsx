import { useMemo, useState, type FormEvent } from 'react';
import { Check, Pencil, Plus, RotateCcw, Search, Trash2, X } from 'lucide-react';
import {
  APPROVAL_CATEGORIES,
  BUSINESS_UNITS,
  formatCurrency,
  FUNCTIONAL_TEAMS,
  getDefaultTeamForUnit,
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
} from '../types/crm';

interface ApprovalsModuleProps {
  approvals: ApprovalItem[];
  defaultUnit?: BusinessUnit;
  onCreateApproval: (
    data: Omit<ApprovalItem, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>
  ) => Promise<void>;
  onUpdateApproval: (
    approvalId: string,
    data: Omit<ApprovalItem, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>
  ) => Promise<void>;
  onUpdateStatus: (approval: ApprovalItem, status: ApprovalStatus) => Promise<void>;
  onDeleteApproval: (approval: ApprovalItem) => void;
}

const STATUS_LABELS: Record<ApprovalStatus, string> = {
  pending: 'Pending',
  revision_requested: 'Revision requested',
  approved: 'Approved',
  rejected: 'Rejected',
};

const STATUS_STYLES: Record<ApprovalStatus, string> = {
  pending: 'text-[#8A6D00]',
  revision_requested: 'text-[#0284C7]',
  approved: 'text-[#15803D]',
  rejected: 'text-[#DC2626]',
};

const EMPTY_FORM = {
  title: '',
  businessUnit: 'ADCA' as BusinessUnit,
  functionalTeam: 'operation' as FunctionalTeam,
  category: 'creative' as ApprovalCategory,
  requestedBy: '',
  approverName: '',
  amount: '0',
  currency: 'USD' as CurrencyCode,
  dueDate: '',
  status: 'pending' as ApprovalStatus,
  notes: '',
};

export function ApprovalsModule({
  approvals,
  defaultUnit = 'ADCA',
  onCreateApproval,
  onUpdateApproval,
  onUpdateStatus,
  onDeleteApproval,
}: ApprovalsModuleProps) {
  const [unitFilter, setUnitFilter] = useState<'ALL' | BusinessUnit>('ALL');
  const [statusFilter, setStatusFilter] = useState<'all' | ApprovalStatus>('all');
  const [search, setSearch] = useState('');
  const [showModal, setShowModal] = useState(false);
  const [editing, setEditing] = useState<ApprovalItem | null>(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return approvals.filter((item) => {
      if (unitFilter !== 'ALL' && item.businessUnit !== unitFilter) return false;
      if (statusFilter !== 'all' && item.status !== statusFilter) return false;
      if (!q) return true;
      return (
        item.title.toLowerCase().includes(q) ||
        item.requestedBy.toLowerCase().includes(q) ||
        item.approverName.toLowerCase().includes(q) ||
        item.businessUnit.toLowerCase().includes(q)
      );
    });
  }, [approvals, unitFilter, statusFilter, search]);

  const pendingCount = approvals.filter(
    (a) => a.status === 'pending' || a.status === 'revision_requested'
  ).length;
  const approvedCount = approvals.filter((a) => a.status === 'approved').length;

  const openNew = () => {
    setEditing(null);
    setForm({
      ...EMPTY_FORM,
      businessUnit: defaultUnit,
      functionalTeam: getDefaultTeamForUnit(defaultUnit),
    });
    setFormError(null);
    setShowModal(true);
  };

  const openEdit = (item: ApprovalItem) => {
    setEditing(item);
    setForm({
      title: item.title,
      businessUnit: item.businessUnit,
      functionalTeam: item.functionalTeam ?? getDefaultTeamForUnit(item.businessUnit),
      category: item.category,
      requestedBy: item.requestedBy,
      approverName: item.approverName,
      amount: String(item.amount),
      currency: item.currency,
      dueDate: item.dueDate,
      status: item.status,
      notes: item.notes,
    });
    setFormError(null);
    setShowModal(true);
  };

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);
    const parsed = approvalInputSchema.safeParse({
      ...form,
      amount: Number(form.amount),
    });
    if (!parsed.success) {
      setFormError(parsed.error.issues[0]?.message || 'Please check approval fields.');
      return;
    }
    setSaving(true);
    try {
      if (editing) {
        await onUpdateApproval(editing.id, parsed.data);
      } else {
        await onCreateApproval(parsed.data);
      }
      setShowModal(false);
      setEditing(null);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight text-[#0A0A0A]">
            Approvals Queue
          </h1>
          <p className="mt-1 text-sm text-[#687080] tabular-nums">
            {pendingCount} pending · {approvedCount} approved · across ADCA, SB &amp; SBS
          </p>
        </div>
        <button
          type="button"
          onClick={openNew}
          className="inline-flex items-center justify-center gap-2 px-4 py-2 text-sm font-medium text-white bg-[#0A0A0A] hover:bg-[#222222] rounded-md transition-colors whitespace-nowrap"
        >
          <Plus className="w-4 h-4" />
          Request approval
        </button>
      </div>

      {/* Filters */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 bg-white border border-[#E5E5E2] rounded-lg p-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center p-1 bg-[#F2F4F7] rounded-md">
            {(['ALL', 'ADCA', 'SB', 'SBS'] as const).map((unit) => (
              <button
                key={unit}
                type="button"
                onClick={() => setUnitFilter(unit)}
                className={`px-2.5 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap ${
                  unitFilter === unit
                    ? 'bg-white text-[#0A0A0A] shadow-sm'
                    : 'text-[#525866] hover:text-[#0A0A0A]'
                }`}
              >
                {unit === 'ALL' ? 'All units' : unit}
              </button>
            ))}
          </div>
          <label htmlFor="approval-status-filter" className="sr-only">
            Filter by status
          </label>
          <select
            id="approval-status-filter"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as 'all' | ApprovalStatus)}
            className="px-3 py-1.5 text-xs bg-white border border-[#D0D5DD] rounded-md text-[#0A0A0A]"
          >
            <option value="all">All statuses</option>
            <option value="pending">Pending</option>
            <option value="revision_requested">Revision requested</option>
            <option value="approved">Approved</option>
            <option value="rejected">Rejected</option>
          </select>
        </div>

        <div className="relative w-full lg:w-64">
          <Search className="w-4 h-4 text-[#687080] absolute left-3 top-1/2 -translate-y-1/2" aria-hidden="true" />
          <label htmlFor="approvals-search" className="sr-only">
            Search approvals
          </label>
          <input
            id="approvals-search"
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search request or owner..."
            className="w-full pl-9 pr-3 py-1.5 text-sm border border-[#D0D5DD] rounded-md focus:outline-none focus:ring-2 focus:ring-[#FECD04]/45 focus:border-[#0A0A0A]"
          />
        </div>
      </div>

      {approvals.length === 0 ? (
        <div className="bg-white border border-[#E5E5E2] rounded-lg py-16 px-6 text-center">
          <h2 className="text-base font-semibold text-[#0A0A0A]">0 pending approvals</h2>
          <p className="mt-1.5 text-sm text-[#687080] max-w-md mx-auto">
            Your master sheet baseline shows zero pending approvals. Log creative sign-offs, budgets, proposals, or expenses here to keep ADCA, SB, and SBS moving smoothly.
          </p>
          <button
            type="button"
            onClick={openNew}
            className="mt-5 inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-[#0A0A0A] hover:bg-[#222222] rounded-md"
          >
            <Plus className="w-4 h-4" />
            Create approval request
          </button>
        </div>
      ) : (
        <div className="bg-white border border-[#E5E5E2] rounded-lg overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[840px]">
            <thead>
              <tr className="border-b border-[#E5E5E2] text-xs font-medium text-[#687080]">
                <th className="py-3 px-4">Request</th>
                <th className="py-3 px-4">Unit</th>
                <th className="py-3 px-4">Category</th>
                <th className="py-3 px-4">Requested by</th>
                <th className="py-3 px-4">Due</th>
                <th className="py-3 px-4 text-right">Amount</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E5E5E2] text-sm">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-10 text-center text-[#687080]">
                    No approvals match your current filter.
                  </td>
                </tr>
              ) : (
                filtered.map((item) => (
                  <tr key={item.id} className="hover:bg-[#F7F7F5] transition-colors">
                    <td className="py-3 px-4">
                      <p className="font-medium text-[#0A0A0A]">{item.title}</p>
                      {item.approverName && (
                        <p className="text-xs text-[#687080]">Approver: {item.approverName}</p>
                      )}
                    </td>
                    <td className="py-3 px-4">
                      <span className="font-mono text-xs font-semibold text-[#0A0A0A]">
                        {item.businessUnit}
                      </span>
                      {item.functionalTeam && (
                        <span className="block text-[10px] text-[#687080]">
                          {getFunctionalTeamMeta(item.functionalTeam).shortLabel}
                        </span>
                      )}
                    </td>
                    <td className="py-3 px-4 text-xs text-[#525866]">
                      {APPROVAL_CATEGORIES.find((c) => c.id === item.category)?.label || item.category}
                    </td>
                    <td className="py-3 px-4 text-xs text-[#525866]">{item.requestedBy}</td>
                    <td className="py-3 px-4 font-mono text-xs text-[#525866] tabular-nums">
                      {item.dueDate || '—'}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-[#0A0A0A]">
                      {item.amount > 0 ? formatCurrency(item.amount, item.currency) : '—'}
                    </td>
                    <td className="py-3 px-4">
                      <span className={`text-xs font-semibold ${STATUS_STYLES[item.status]}`}>
                        {STATUS_LABELS[item.status]}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right">
                      <div className="inline-flex items-center gap-1">
                        {item.status !== 'approved' && (
                          <button
                            type="button"
                            onClick={() => void onUpdateStatus(item, 'approved')}
                            aria-label={`Approve ${item.title}`}
                            title="Approve"
                            className="inline-flex items-center gap-1 px-2 py-1 text-xs font-medium text-[#0A0A0A] bg-[#FFF8D6] hover:bg-[#FECD04]/60 rounded transition-colors whitespace-nowrap"
                          >
                            <Check className="w-3.5 h-3.5" />
                            Approve
                          </button>
                        )}
                        {item.status === 'pending' && (
                          <button
                            type="button"
                            onClick={() => void onUpdateStatus(item, 'revision_requested')}
                            aria-label={`Request changes for ${item.title}`}
                            title="Request revision"
                            className="p-1.5 text-[#687080] hover:text-[#0284C7] rounded"
                          >
                            <RotateCcw className="w-3.5 h-3.5" />
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => openEdit(item)}
                          aria-label={`Edit ${item.title}`}
                          className="p-1.5 text-[#687080] hover:text-[#0A0A0A] rounded"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteApproval(item)}
                          aria-label={`Delete ${item.title}`}
                          className="p-1.5 text-[#687080] hover:text-[#DC2626] rounded"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}

      {showModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#14161A]/45 px-4 py-6"
          role="dialog"
          aria-modal="true"
          aria-labelledby="approval-modal-title"
        >
          <div className="w-full max-w-lg max-h-full overflow-y-auto bg-white border border-[#E5E5E2] rounded-lg p-6">
            <div className="flex items-center justify-between pb-4 border-b border-[#E5E5E2]">
              <h2 id="approval-modal-title" className="text-base font-semibold text-[#0A0A0A]">
                {editing ? 'Edit approval request' : 'New approval request'}
              </h2>
              <button
                type="button"
                onClick={() => setShowModal(false)}
                aria-label="Close approval modal"
                className="p-1 text-[#687080] hover:text-[#0A0A0A]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={(e) => void handleSave(e)} className="mt-5 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="sm:col-span-2">
                  <label htmlFor="ap-title" className="block text-xs font-medium text-[#525866] mb-1">
                    Title *
                  </label>
                  <input
                    id="ap-title"
                    type="text"
                    required
                    value={form.title}
                    onChange={(e) => setForm({ ...form, title: e.target.value })}
                    placeholder="Final key visual sign-off for campaign"
                    className="w-full px-3 py-2 text-sm border border-[#D0D5DD] rounded-md"
                  />
                </div>
                <div>
                  <label htmlFor="ap-unit" className="block text-xs font-medium text-[#525866] mb-1">
                    Business unit
                  </label>
                  <select
                    id="ap-unit"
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
                  <label htmlFor="ap-team" className="block text-xs font-medium text-[#525866] mb-1">
                    Functional team
                  </label>
                  <select
                    id="ap-team"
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
                <div>
                  <label htmlFor="ap-cat" className="block text-xs font-medium text-[#525866] mb-1">
                    Category
                  </label>
                  <select
                    id="ap-cat"
                    value={form.category}
                    onChange={(e) => setForm({ ...form, category: e.target.value as ApprovalCategory })}
                    className="w-full px-3 py-2 text-sm bg-white border border-[#D0D5DD] rounded-md"
                  >
                    {APPROVAL_CATEGORIES.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="ap-req" className="block text-xs font-medium text-[#525866] mb-1">
                    Requested by *
                  </label>
                  <input
                    id="ap-req"
                    type="text"
                    required
                    value={form.requestedBy}
                    onChange={(e) => setForm({ ...form, requestedBy: e.target.value })}
                    placeholder="Team member or lead"
                    className="w-full px-3 py-2 text-sm border border-[#D0D5DD] rounded-md"
                  />
                </div>
                <div>
                  <label htmlFor="ap-approver" className="block text-xs font-medium text-[#525866] mb-1">
                    Approver
                  </label>
                  <input
                    id="ap-approver"
                    type="text"
                    value={form.approverName}
                    onChange={(e) => setForm({ ...form, approverName: e.target.value })}
                    placeholder="Founder / director"
                    className="w-full px-3 py-2 text-sm border border-[#D0D5DD] rounded-md"
                  />
                </div>
                <div>
                  <label htmlFor="ap-amount" className="block text-xs font-medium text-[#525866] mb-1">
                    Amount (optional)
                  </label>
                  <input
                    id="ap-amount"
                    type="number"
                    min="0"
                    step="any"
                    value={form.amount}
                    onChange={(e) => setForm({ ...form, amount: e.target.value })}
                    className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-[#D0D5DD] rounded-md"
                  />
                </div>
                <div>
                  <label htmlFor="ap-currency" className="block text-xs font-medium text-[#525866] mb-1">
                    Currency
                  </label>
                  <select
                    id="ap-currency"
                    value={form.currency}
                    onChange={(e) => setForm({ ...form, currency: e.target.value as CurrencyCode })}
                    className="w-full px-3 py-2 text-sm bg-white border border-[#D0D5DD] rounded-md"
                  >
                    <option value="USD">USD ($)</option>
                    <option value="INR">INR (₹)</option>
                    <option value="EUR">EUR (€)</option>
                    <option value="GBP">GBP (£)</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="ap-due" className="block text-xs font-medium text-[#525866] mb-1">
                    Due date
                  </label>
                  <input
                    id="ap-due"
                    type="date"
                    value={form.dueDate}
                    onChange={(e) => setForm({ ...form, dueDate: e.target.value })}
                    className="w-full px-3 py-2 text-sm tabular-nums border border-[#D0D5DD] rounded-md"
                  />
                </div>
                <div>
                  <label htmlFor="ap-status" className="block text-xs font-medium text-[#525866] mb-1">
                    Status
                  </label>
                  <select
                    id="ap-status"
                    value={form.status}
                    onChange={(e) => setForm({ ...form, status: e.target.value as ApprovalStatus })}
                    className="w-full px-3 py-2 text-sm bg-white border border-[#D0D5DD] rounded-md"
                  >
                    <option value="pending">Pending</option>
                    <option value="revision_requested">Revision requested</option>
                    <option value="approved">Approved</option>
                    <option value="rejected">Rejected</option>
                  </select>
                </div>
                <div className="sm:col-span-2">
                  <label htmlFor="ap-notes" className="block text-xs font-medium text-[#525866] mb-1">
                    Notes / context
                  </label>
                  <textarea
                    id="ap-notes"
                    rows={3}
                    value={form.notes}
                    onChange={(e) => setForm({ ...form, notes: e.target.value })}
                    placeholder="Link to asset, revision summary, or sign-off notes..."
                    className="w-full px-3 py-2 text-sm border border-[#D0D5DD] rounded-md"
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
                  {saving ? 'Saving...' : editing ? 'Save changes' : 'Create request'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
