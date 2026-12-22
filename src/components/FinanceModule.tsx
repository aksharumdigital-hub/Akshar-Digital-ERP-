import { useMemo, useState, type FormEvent } from 'react';
import { Download, Plus, Trash2, X } from 'lucide-react';
import {
  buildInvoiceDocumentText,
  BUSINESS_UNITS,
  calculateFinanceSummary,
  EXPENSE_CATEGORIES,
  formatCurrency,
  generateNextInvoiceNumber,
  isTerminalInvoiceStatus,
} from '../lib/domain';
import { expenseInputSchema, invoiceInputSchema } from '../lib/validation';
import type {
  BusinessUnit,
  Client,
  CurrencyCode,
  Expense,
  ExpenseCategory,
  ExpenseStatus,
  Invoice,
  InvoiceStatus,
  PermissionLevel,
} from '../types/crm';

interface FinanceModuleProps {
  invoices: Invoice[];
  expenses: Expense[];
  clients: Client[];
  currentUserUid: string;
  selectedUnit: 'ALL' | BusinessUnit;
  accessLevel: PermissionLevel;
  onCreateInvoice: (
    data: Omit<Invoice, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>
  ) => Promise<void>;
  onUpdateInvoiceStatus: (invoice: Invoice, status: InvoiceStatus, amountPaid?: number) => Promise<void>;
  onDeleteInvoice: (invoice: Invoice) => void;
  onCreateExpense: (
    data: Omit<Expense, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>
  ) => Promise<void>;
  onUpdateExpenseStatus: (expense: Expense, status: ExpenseStatus) => Promise<void>;
  onDeleteExpense: (expense: Expense) => void;
}

const INVOICE_BADGE: Record<InvoiceStatus, string> = {
  draft: 'bg-[#F2F2EE] text-[#525866]',
  sent: 'bg-[#E0F2FE] text-[#0369A1]',
  partial: 'bg-[#FFF8D6] text-[#8A6D00]',
  paid: 'bg-[#DCFCE7] text-[#15803D]',
  overdue: 'bg-[#FEE2E2] text-[#DC2626]',
  void: 'bg-[#F2F2EE] text-[#8C8C8C] line-through',
};

const EXPENSE_BADGE: Record<ExpenseStatus, string> = {
  pending: 'bg-[#FFF8D6] text-[#8A6D00]',
  approved: 'bg-[#E0F2FE] text-[#0369A1]',
  reimbursed: 'bg-[#DCFCE7] text-[#15803D]',
};

export function FinanceModule({
  invoices,
  expenses,
  clients,
  currentUserUid,
  selectedUnit,
  accessLevel,
  onCreateInvoice,
  onUpdateInvoiceStatus,
  onDeleteInvoice,
  onCreateExpense,
  onUpdateExpenseStatus,
  onDeleteExpense,
}: FinanceModuleProps) {
  const canEdit = accessLevel === 'edit' || accessLevel === 'admin';
  const canAdmin = accessLevel === 'admin';

  const [tab, setTab] = useState<'invoices' | 'expenses'>('invoices');
  const [invModal, setInvModal] = useState(false);
  const [expModal, setExpModal] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const todayIso = new Date().toISOString().slice(0, 10);

  const [invForm, setInvForm] = useState({
    clientName: '',
    clientEmail: '',
    status: 'draft' as InvoiceStatus,
    currency: 'INR' as CurrencyCode,
    amount: '0',
    amountPaid: '0',
    issueDate: todayIso,
    dueDate: todayIso,
    businessUnit: (selectedUnit === 'ALL' ? 'ADCA' : selectedUnit) as BusinessUnit,
    notes: '',
  });

  const [expForm, setExpForm] = useState({
    title: '',
    vendor: '',
    category: 'software' as ExpenseCategory,
    currency: 'INR' as CurrencyCode,
    amount: '0',
    date: todayIso,
    status: 'pending' as ExpenseStatus,
    billable: false,
    clientName: '',
    businessUnit: (selectedUnit === 'ALL' ? 'ADCA' : selectedUnit) as BusinessUnit,
    notes: '',
  });

  const scopedInvoices = useMemo(
    () =>
      invoices.filter((i) => selectedUnit === 'ALL' || (i.businessUnit ?? 'ADCA') === selectedUnit),
    [invoices, selectedUnit]
  );

  const scopedExpenses = useMemo(
    () =>
      expenses.filter((e) => selectedUnit === 'ALL' || (e.businessUnit ?? 'ADCA') === selectedUnit),
    [expenses, selectedUnit]
  );

  const summary = useMemo(
    () => calculateFinanceSummary(scopedInvoices, scopedExpenses),
    [scopedInvoices, scopedExpenses]
  );

  const handleSaveInvoice = async (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);
    const parsed = invoiceInputSchema.safeParse({
      orderId: '',
      clientName: invForm.clientName,
      clientEmail: invForm.clientEmail,
      status: invForm.status,
      currency: invForm.currency,
      amount: Number(invForm.amount) || 0,
      amountPaid: Number(invForm.amountPaid) || 0,
      issueDate: invForm.issueDate,
      dueDate: invForm.dueDate,
      businessUnit: invForm.businessUnit,
      notes: invForm.notes,
    });
    if (!parsed.success) {
      setFormError(parsed.error.issues[0]?.message || 'Check invoice details.');
      return;
    }
    setSaving(true);
    try {
      const invoiceNumber = generateNextInvoiceNumber(invoices);
      await onCreateInvoice({
        ...parsed.data,
        invoiceNumber,
        driveFileId: '',
      });
      setInvModal(false);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Unable to save invoice.');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveExpense = async (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);
    const parsed = expenseInputSchema.safeParse({
      ...expForm,
      amount: Number(expForm.amount) || 0,
    });
    if (!parsed.success) {
      setFormError(parsed.error.issues[0]?.message || 'Check expense details.');
      return;
    }
    setSaving(true);
    try {
      await onCreateExpense(parsed.data);
      setExpModal(false);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Unable to save expense.');
    } finally {
      setSaving(false);
    }
  };

  const downloadInvoiceText = (inv: Invoice) => {
    const content = buildInvoiceDocumentText(inv);
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${inv.invoiceNumber}.txt`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight text-[#0A0A0A]">
            Finance — Invoices &amp; Expenses
          </h1>
          <p className="mt-1 text-sm text-[#687080]">
            Track client invoicing, collections, production expenses, billables, and net agency profit margin.
          </p>
        </div>
        {canEdit && (
          <div className="flex items-center gap-2 self-start md:self-auto">
            <button
              type="button"
              onClick={() => {
                setFormError(null);
                setExpModal(true);
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-sm font-semibold text-white bg-[#0A0A0A] hover:bg-[#222222] rounded-md"
            >
              <Plus className="w-4 h-4" />
              Expense
            </button>
            <button
              type="button"
              onClick={() => {
                setFormError(null);
                setInvModal(true);
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-sm font-semibold text-[#0A0A0A] bg-[#FECD04] hover:bg-[#E5B800] rounded-md"
            >
              <Plus className="w-4 h-4" />
              Invoice
            </button>
          </div>
        )}
      </div>

      {!canEdit && (
        <div className="px-4 py-2.5 text-xs font-medium text-[#8A6D00] bg-[#FFF8D6] border border-[#FECD04]/60 rounded-md">
          View-only access enabled for Finance.
        </div>
      )}

      {/* P&L KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-[#E5E5E2] rounded-lg p-4">
          <p className="text-xs text-[#687080]">Total collected</p>
          <p className="mt-1 font-mono text-2xl font-semibold text-[#15803D] tabular-nums">
            {formatCurrency(summary.totalCollected, 'INR')}
          </p>
          <p className="text-[11px] text-[#687080] mt-0.5">
            of {formatCurrency(summary.totalInvoiced, 'INR')} invoiced
          </p>
        </div>
        <div className="bg-white border border-[#E5E5E2] rounded-lg p-4">
          <p className="text-xs text-[#687080]">Receivables due</p>
          <p className="mt-1 font-mono text-2xl font-semibold text-[#8A6D00] tabular-nums">
            {formatCurrency(summary.outstandingReceivables, 'INR')}
          </p>
          <p className="text-[11px] text-[#DC2626] mt-0.5">
            {summary.overdueCount} overdue
          </p>
        </div>
        <div className="bg-white border border-[#E5E5E2] rounded-lg p-4">
          <p className="text-xs text-[#687080]">Total expenses</p>
          <p className="mt-1 font-mono text-2xl font-semibold text-[#0A0A0A] tabular-nums">
            {formatCurrency(summary.totalExpenses, 'INR')}
          </p>
          <p className="text-[11px] text-[#687080] mt-0.5">
            {formatCurrency(summary.billableExpenses, 'INR')} billable
          </p>
        </div>
        <div className="bg-white border border-[#E5E5E2] rounded-lg p-4">
          <p className="text-xs text-[#687080]">Net profit</p>
          <p
            className={`mt-1 font-mono text-2xl font-semibold tabular-nums ${
              summary.netProfit >= 0 ? 'text-[#15803D]' : 'text-[#DC2626]'
            }`}
          >
            {formatCurrency(summary.netProfit, 'INR')}
          </p>
          <p className="text-[11px] text-[#687080] mt-0.5">
            {summary.profitMarginPercent}% margin
          </p>
        </div>
      </div>

      {/* Tabs */}
      <div className="inline-flex bg-[#F2F2EE] p-1 rounded-md">
        <button
          type="button"
          onClick={() => setTab('invoices')}
          className={`px-3.5 py-1.5 text-xs font-semibold rounded transition-colors ${
            tab === 'invoices' ? 'bg-[#0A0A0A] text-white' : 'text-[#525866]'
          }`}
        >
          Invoices ({scopedInvoices.length})
        </button>
        <button
          type="button"
          onClick={() => setTab('expenses')}
          className={`px-3.5 py-1.5 text-xs font-semibold rounded transition-colors ${
            tab === 'expenses' ? 'bg-[#0A0A0A] text-white' : 'text-[#525866]'
          }`}
        >
          Expenses ({scopedExpenses.length})
        </button>
      </div>

      {tab === 'invoices' ? (
        <div className="bg-white border border-[#E5E5E2] rounded-lg overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[740px]">
            <thead>
              <tr className="bg-[#F7F7F5] border-b border-[#E5E5E2] text-[11px] uppercase tracking-wider text-[#687080]">
                <th className="py-3 px-4 font-semibold">Invoice #</th>
                <th className="py-3 px-4 font-semibold">Client</th>
                <th className="py-3 px-4 font-semibold">Due Date</th>
                <th className="py-3 px-4 font-semibold">Status</th>
                <th className="py-3 px-4 font-semibold text-right">Amount</th>
                <th className="py-3 px-4 font-semibold text-right">Balance</th>
                <th className="py-3 px-4 font-semibold text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F2F2EE] text-sm">
              {scopedInvoices.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-sm text-[#687080]">
                    No invoices created yet.
                  </td>
                </tr>
              ) : (
                scopedInvoices.map((inv) => {
                  const locked = isTerminalInvoiceStatus(inv.status);
                  const balance = Math.max(0, inv.amount - inv.amountPaid);
                  return (
                    <tr key={inv.id} className="hover:bg-[#FAF9F6]">
                      <td className="py-3 px-4 font-mono text-xs font-semibold text-[#0A0A0A]">
                        {inv.invoiceNumber}
                      </td>
                      <td className="py-3 px-4">
                        <p className="font-medium text-[#0A0A0A]">{inv.clientName}</p>
                        <p className="text-xs text-[#687080]">{inv.businessUnit || 'ADCA'}</p>
                      </td>
                      <td className="py-3 px-4 font-mono text-xs text-[#525866]">{inv.dueDate}</td>
                      <td className="py-3 px-4">
                        {canEdit && !locked && inv.ownerId === currentUserUid ? (
                          <select
                            aria-label={`Status for ${inv.invoiceNumber}`}
                            value={inv.status}
                            onChange={(e) => {
                              const next = e.target.value as InvoiceStatus;
                              void onUpdateInvoiceStatus(
                                inv,
                                next,
                                next === 'paid' ? inv.amount : undefined
                              );
                            }}
                            className={`text-[11px] font-semibold px-2 py-0.5 rounded border border-transparent ${INVOICE_BADGE[inv.status]}`}
                          >
                            <option value="draft">draft</option>
                            <option value="sent">sent</option>
                            <option value="partial">partial</option>
                            <option value="paid">paid</option>
                            <option value="overdue">overdue</option>
                            <option value="void">void</option>
                          </select>
                        ) : (
                          <span
                            className={`text-[11px] font-semibold px-2 py-0.5 rounded ${INVOICE_BADGE[inv.status]}`}
                          >
                            {inv.status}
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-4 font-mono text-xs text-right tabular-nums">
                        {formatCurrency(inv.amount, inv.currency)}
                      </td>
                      <td className="py-3 px-4 font-mono text-xs text-right tabular-nums">
                        {formatCurrency(balance, inv.currency)}
                      </td>
                      <td className="py-3 px-4 text-right">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => downloadInvoiceText(inv)}
                            aria-label={`Download ${inv.invoiceNumber}`}
                            className="p-1.5 text-[#525866] hover:text-[#0A0A0A]"
                          >
                            <Download className="w-4 h-4" />
                          </button>
                          {canAdmin && inv.ownerId === currentUserUid && (
                            <button
                              type="button"
                              onClick={() => onDeleteInvoice(inv)}
                              aria-label={`Delete ${inv.invoiceNumber}`}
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
      ) : (
        <div className="bg-white border border-[#E5E5E2] rounded-lg overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[700px]">
            <thead>
              <tr className="bg-[#F7F7F5] border-b border-[#E5E5E2] text-[11px] uppercase tracking-wider text-[#687080]">
                <th className="py-3 px-4 font-semibold">Expense</th>
                <th className="py-3 px-4 font-semibold">Category</th>
                <th className="py-3 px-4 font-semibold">Date</th>
                <th className="py-3 px-4 font-semibold">Status</th>
                <th className="py-3 px-4 font-semibold text-right">Amount</th>
                <th className="py-3 px-4 font-semibold text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F2F2EE] text-sm">
              {scopedExpenses.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-sm text-[#687080]">
                    No expenses recorded yet.
                  </td>
                </tr>
              ) : (
                scopedExpenses.map((exp) => (
                  <tr key={exp.id} className="hover:bg-[#FAF9F6]">
                    <td className="py-3 px-4">
                      <p className="font-medium text-[#0A0A0A]">{exp.title}</p>
                      <p className="text-xs text-[#687080]">
                        {exp.vendor}
                        {exp.billable ? ' · Billable' : ''}
                      </p>
                    </td>
                    <td className="py-3 px-4 text-xs text-[#525866]">
                      {EXPENSE_CATEGORIES.find((c) => c.id === exp.category)?.label ?? exp.category}
                    </td>
                    <td className="py-3 px-4 font-mono text-xs text-[#525866]">{exp.date}</td>
                    <td className="py-3 px-4">
                      {canEdit && exp.ownerId === currentUserUid ? (
                        <select
                          aria-label={`Status for ${exp.title}`}
                          value={exp.status}
                          onChange={(e) =>
                            void onUpdateExpenseStatus(exp, e.target.value as ExpenseStatus)
                          }
                          className={`text-[11px] font-semibold px-2 py-0.5 rounded ${EXPENSE_BADGE[exp.status]}`}
                        >
                          <option value="pending">pending</option>
                          <option value="approved">approved</option>
                          <option value="reimbursed">reimbursed</option>
                        </select>
                      ) : (
                        <span
                          className={`text-[11px] font-semibold px-2 py-0.5 rounded ${EXPENSE_BADGE[exp.status]}`}
                        >
                          {exp.status}
                        </span>
                      )}
                    </td>
                    <td className="py-3 px-4 font-mono text-xs text-right tabular-nums">
                      {formatCurrency(exp.amount, exp.currency)}
                    </td>
                    <td className="py-3 px-4 text-right">
                      {canAdmin && exp.ownerId === currentUserUid && (
                        <button
                          type="button"
                          onClick={() => onDeleteExpense(exp)}
                          aria-label={`Delete ${exp.title}`}
                          className="p-1.5 text-[#DC2626] hover:text-[#991B1B]"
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
      )}

      {/* Invoice Modal */}
      {invModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0A0A0A]/55 p-4">
          <div className="bg-white rounded-xl border border-[#E5E5E2] w-full max-w-lg max-h-[90vh] overflow-y-auto">
            <div className="px-5 py-4 border-b border-[#E5E5E2] flex items-center justify-between">
              <h2 className="font-display text-lg font-semibold text-[#0A0A0A]">New Invoice</h2>
              <button
                type="button"
                onClick={() => setInvModal(false)}
                aria-label="Close modal"
                className="p-1 text-[#687080]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={(e) => void handleSaveInvoice(e)} className="p-5 space-y-3">
              {formError && (
                <p className="text-xs text-[#B91C1C] bg-[#FEF2F2] border border-[#FECACA] px-3 py-2 rounded">
                  {formError}
                </p>
              )}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[#525866] mb-1">Client *</label>
                  <input
                    type="text"
                    required
                    list="fin-client-list"
                    value={invForm.clientName}
                    onChange={(e) => setInvForm((f) => ({ ...f, clientName: e.target.value }))}
                    className="w-full px-3 py-2 text-sm border border-[#E5E5E2] rounded-md"
                  />
                  <datalist id="fin-client-list">
                    {clients.map((c) => (
                      <option key={c.id} value={c.name} />
                    ))}
                  </datalist>
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#525866] mb-1">Email</label>
                  <input
                    type="email"
                    value={invForm.clientEmail}
                    onChange={(e) => setInvForm((f) => ({ ...f, clientEmail: e.target.value }))}
                    className="w-full px-3 py-2 text-sm border border-[#E5E5E2] rounded-md"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#525866] mb-1">Amount *</label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={invForm.amount}
                    onChange={(e) => setInvForm((f) => ({ ...f, amount: e.target.value }))}
                    className="w-full px-3 py-2 text-sm border border-[#E5E5E2] rounded-md"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#525866] mb-1">
                    Amount paid
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={invForm.amountPaid}
                    onChange={(e) => setInvForm((f) => ({ ...f, amountPaid: e.target.value }))}
                    className="w-full px-3 py-2 text-sm border border-[#E5E5E2] rounded-md"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#525866] mb-1">Currency</label>
                  <select
                    value={invForm.currency}
                    onChange={(e) =>
                      setInvForm((f) => ({ ...f, currency: e.target.value as CurrencyCode }))
                    }
                    className="w-full px-3 py-2 text-sm border border-[#E5E5E2] rounded-md"
                  >
                    <option value="INR">INR</option>
                    <option value="USD">USD</option>
                    <option value="EUR">EUR</option>
                    <option value="GBP">GBP</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#525866] mb-1">Unit</label>
                  <select
                    value={invForm.businessUnit}
                    onChange={(e) =>
                      setInvForm((f) => ({ ...f, businessUnit: e.target.value as BusinessUnit }))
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
                  <label className="block text-xs font-medium text-[#525866] mb-1">
                    Issue date
                  </label>
                  <input
                    type="date"
                    value={invForm.issueDate}
                    onChange={(e) => setInvForm((f) => ({ ...f, issueDate: e.target.value }))}
                    className="w-full px-3 py-2 text-sm border border-[#E5E5E2] rounded-md"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#525866] mb-1">Due date</label>
                  <input
                    type="date"
                    value={invForm.dueDate}
                    onChange={(e) => setInvForm((f) => ({ ...f, dueDate: e.target.value }))}
                    className="w-full px-3 py-2 text-sm border border-[#E5E5E2] rounded-md"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-[#525866] mb-1">Notes</label>
                  <textarea
                    rows={2}
                    value={invForm.notes}
                    onChange={(e) => setInvForm((f) => ({ ...f, notes: e.target.value }))}
                    className="w-full px-3 py-2 text-sm border border-[#E5E5E2] rounded-md"
                  />
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setInvModal(false)}
                  className="px-4 py-2 text-sm bg-[#F2F2EE] rounded-md"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-4 py-2 text-sm font-semibold text-[#0A0A0A] bg-[#FECD04] hover:bg-[#E5B800] rounded-md"
                >
                  {saving ? 'Saving...' : 'Create invoice'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Expense Modal */}
      {expModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0A0A0A]/55 p-4">
          <div className="bg-white rounded-xl border border-[#E5E5E2] w-full max-w-lg max-h-[90vh] overflow-y-auto">
            <div className="px-5 py-4 border-b border-[#E5E5E2] flex items-center justify-between">
              <h2 className="font-display text-lg font-semibold text-[#0A0A0A]">Record Expense</h2>
              <button
                type="button"
                onClick={() => setExpModal(false)}
                aria-label="Close modal"
                className="p-1 text-[#687080]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={(e) => void handleSaveExpense(e)} className="p-5 space-y-3">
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
                    value={expForm.title}
                    onChange={(e) => setExpForm((f) => ({ ...f, title: e.target.value }))}
                    placeholder="e.g., Studio lighting rental"
                    className="w-full px-3 py-2 text-sm border border-[#E5E5E2] rounded-md"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#525866] mb-1">Vendor *</label>
                  <input
                    type="text"
                    required
                    value={expForm.vendor}
                    onChange={(e) => setExpForm((f) => ({ ...f, vendor: e.target.value }))}
                    className="w-full px-3 py-2 text-sm border border-[#E5E5E2] rounded-md"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#525866] mb-1">Category</label>
                  <select
                    value={expForm.category}
                    onChange={(e) =>
                      setExpForm((f) => ({ ...f, category: e.target.value as ExpenseCategory }))
                    }
                    className="w-full px-3 py-2 text-sm border border-[#E5E5E2] rounded-md"
                  >
                    {EXPENSE_CATEGORIES.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#525866] mb-1">Amount *</label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={expForm.amount}
                    onChange={(e) => setExpForm((f) => ({ ...f, amount: e.target.value }))}
                    className="w-full px-3 py-2 text-sm border border-[#E5E5E2] rounded-md"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#525866] mb-1">Date</label>
                  <input
                    type="date"
                    value={expForm.date}
                    onChange={(e) => setExpForm((f) => ({ ...f, date: e.target.value }))}
                    className="w-full px-3 py-2 text-sm border border-[#E5E5E2] rounded-md"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#525866] mb-1">Unit</label>
                  <select
                    value={expForm.businessUnit}
                    onChange={(e) =>
                      setExpForm((f) => ({ ...f, businessUnit: e.target.value as BusinessUnit }))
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
                <label className="flex items-center gap-2 text-xs font-medium text-[#0A0A0A] pt-5">
                  <input
                    type="checkbox"
                    checked={expForm.billable}
                    onChange={(e) => setExpForm((f) => ({ ...f, billable: e.target.checked }))}
                    className="rounded border-[#D0D5DD]"
                  />
                  Billable to client
                </label>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setExpModal(false)}
                  className="px-4 py-2 text-sm bg-[#F2F2EE] rounded-md"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-4 py-2 text-sm font-semibold text-white bg-[#0A0A0A] hover:bg-[#222222] rounded-md"
                >
                  {saving ? 'Saving...' : 'Save expense'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
