import { useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  Bar,
  BarChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { DollarSign, FolderPlus, Plus, Trash2, X } from 'lucide-react';
import {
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
  CurrencyCode,
  Expense,
  ExpenseCategory,
  ExpenseStatus,
  Invoice,
  InvoiceStatus,
  SalesOrder,
} from '../types/crm';

interface FinanceModuleProps {
  invoices: Invoice[];
  expenses: Expense[];
  orders: SalesOrder[];
  prefillOrder: SalesOrder | null;
  onClearPrefill: () => void;
  onCreateInvoice: (
    data: Omit<Invoice, 'id' | 'ownerId' | 'driveFileId' | 'createdAt' | 'updatedAt'>
  ) => Promise<void>;
  onUpdateInvoiceStatus: (invoice: Invoice, status: InvoiceStatus) => Promise<void>;
  onRecordPayment: (invoice: Invoice, nextPaid: number, nextStatus: InvoiceStatus) => Promise<void>;
  onExportInvoiceToDrive: (invoice: Invoice) => void;
  onDeleteInvoice: (invoice: Invoice) => void;
  onCreateExpense: (data: Omit<Expense, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>) => Promise<void>;
  onUpdateExpenseStatus: (expense: Expense, status: ExpenseStatus) => Promise<void>;
  onDeleteExpense: (expense: Expense) => void;
}

const INV_STATUS_STYLES: Record<InvoiceStatus, string> = {
  draft: 'text-[#525866]',
  sent: 'text-[#0284C7]',
  partial: 'text-[#8A6D00]',
  paid: 'text-[#15803D]',
  overdue: 'text-[#DC2626]',
  void: 'text-[#687080]',
};

const EXP_STATUS_STYLES: Record<ExpenseStatus, string> = {
  pending: 'text-[#8A6D00]',
  approved: 'text-[#0284C7]',
  reimbursed: 'text-[#15803D]',
};

export function FinanceModule({
  invoices,
  expenses,
  orders,
  prefillOrder,
  onClearPrefill,
  onCreateInvoice,
  onUpdateInvoiceStatus,
  onRecordPayment,
  onExportInvoiceToDrive,
  onDeleteInvoice,
  onCreateExpense,
  onUpdateExpenseStatus,
  onDeleteExpense,
}: FinanceModuleProps) {
  const [activeTab, setActiveTab] = useState<'invoices' | 'expenses' | 'pnl'>('invoices');
  const [invFilter, setInvFilter] = useState<'all' | InvoiceStatus>('all');
  const [expFilter, setExpFilter] = useState<'all' | ExpenseCategory>('all');

  const todayIso = new Date().toISOString().slice(0, 10);
  const defaultDueIso = new Date(Date.now() + 14 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);

  // Invoice creation modal
  const [showInvModal, setShowInvModal] = useState(false);
  const [invForm, setInvForm] = useState({
    orderId: '',
    clientName: '',
    clientEmail: '',
    status: 'draft' as InvoiceStatus,
    currency: 'USD' as CurrencyCode,
    amount: '5000',
    amountPaid: '0',
    issueDate: todayIso,
    dueDate: defaultDueIso,
    businessUnit: 'ADCA' as BusinessUnit,
    notes: '',
  });
  const [invError, setInvError] = useState<string | null>(null);
  const [invSaving, setInvSaving] = useState(false);

  // Payment modal
  const [paymentTarget, setPaymentTarget] = useState<Invoice | null>(null);
  const [paymentAmount, setPaymentAmount] = useState('');
  const [paymentSaving, setPaymentSaving] = useState(false);

  // Expense modal
  const [showExpModal, setShowExpModal] = useState(false);
  const [expForm, setExpForm] = useState({
    title: '',
    vendor: '',
    category: 'software' as ExpenseCategory,
    currency: 'USD' as CurrencyCode,
    amount: '500',
    date: todayIso,
    status: 'pending' as ExpenseStatus,
    billable: false,
    clientName: '',
    businessUnit: 'ADCA' as BusinessUnit,
    notes: '',
  });
  const [expError, setExpError] = useState<string | null>(null);
  const [expSaving, setExpSaving] = useState(false);

  useEffect(() => {
    if (!prefillOrder) return;
    setActiveTab('invoices');
    setInvForm({
      orderId: prefillOrder.id,
      clientName: prefillOrder.clientName,
      clientEmail: prefillOrder.clientEmail,
      status: 'draft',
      currency: prefillOrder.currency,
      amount: String(prefillOrder.total),
      amountPaid: '0',
      issueDate: todayIso,
      dueDate: defaultDueIso,
      businessUnit: 'ADCA',
      notes: `Generated from ${prefillOrder.orderNumber}.`,
    });
    setInvError(null);
    setShowInvModal(true);
    onClearPrefill();
  }, [prefillOrder, onClearPrefill, todayIso, defaultDueIso]);

  const summary = useMemo(() => calculateFinanceSummary(invoices, expenses), [invoices, expenses]);

  const filteredInvoices = useMemo(
    () => invoices.filter((inv) => invFilter === 'all' || inv.status === invFilter),
    [invoices, invFilter]
  );

  const filteredExpenses = useMemo(
    () => expenses.filter((exp) => expFilter === 'all' || exp.category === expFilter),
    [expenses, expFilter]
  );

  const categoryChartData = useMemo(
    () =>
      EXPENSE_CATEGORIES.map((cat) => ({
        category: cat.label.split(' ')[0],
        total: expenses
          .filter((e) => e.category === cat.id)
          .reduce((sum, e) => sum + e.amount, 0),
      })).filter((row) => row.total > 0),
    [expenses]
  );

  const pnlChartData = [
    { label: 'Invoiced', value: summary.totalInvoiced },
    { label: 'Collected', value: summary.totalCollected },
    { label: 'Expenses', value: summary.totalExpenses },
    { label: 'Net Profit', value: Math.max(0, summary.netProfit) },
  ];

  const handleSaveInvoice = async (e: FormEvent) => {
    e.preventDefault();
    setInvError(null);
    const parsed = invoiceInputSchema.safeParse({
      ...invForm,
      amount: Number(invForm.amount),
      amountPaid: Number(invForm.amountPaid),
    });
    if (!parsed.success) {
      setInvError(parsed.error.issues[0]?.message || 'Please check invoice fields.');
      return;
    }
    setInvSaving(true);
    try {
      const invoiceNumber = generateNextInvoiceNumber(invoices);
      await onCreateInvoice({
        invoiceNumber,
        ...parsed.data,
      });
      setShowInvModal(false);
    } finally {
      setInvSaving(false);
    }
  };

  const handleConfirmPayment = async (e: FormEvent) => {
    e.preventDefault();
    if (!paymentTarget) return;
    const addAmt = Number(paymentAmount);
    if (!Number.isFinite(addAmt) || addAmt <= 0) return;
    const nextPaid = Math.min(paymentTarget.amount, paymentTarget.amountPaid + addAmt);
    const nextStatus: InvoiceStatus = nextPaid >= paymentTarget.amount ? 'paid' : 'partial';
    setPaymentSaving(true);
    try {
      await onRecordPayment(paymentTarget, nextPaid, nextStatus);
      setPaymentTarget(null);
      setPaymentAmount('');
    } finally {
      setPaymentSaving(false);
    }
  };

  const handleSaveExpense = async (e: FormEvent) => {
    e.preventDefault();
    setExpError(null);
    const parsed = expenseInputSchema.safeParse({
      ...expForm,
      amount: Number(expForm.amount),
    });
    if (!parsed.success) {
      setExpError(parsed.error.issues[0]?.message || 'Please check expense fields.');
      return;
    }
    setExpSaving(true);
    try {
      await onCreateExpense(parsed.data);
      setShowExpModal(false);
      setExpForm({
        title: '',
        vendor: '',
        category: 'software',
        currency: 'USD',
        amount: '500',
        date: todayIso,
        status: 'pending',
        billable: false,
        clientName: '',
        businessUnit: 'ADCA',
        notes: '',
      });
    } finally {
      setExpSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight text-[#0A0A0A]">
            Accounting & Finance
          </h1>
          <p className="mt-1 text-sm text-[#687080] tabular-nums">
            {formatCurrency(summary.totalCollected, 'USD')} collected · {formatCurrency(summary.outstandingReceivables, 'USD')} receivable · {formatCurrency(summary.totalExpenses, 'USD')} expenses
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => {
              setExpError(null);
              setShowExpModal(true);
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-sm font-medium text-[#0A0A0A] bg-white border border-[#D0D5DD] hover:bg-[#F7F7F5] rounded-md transition-colors whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            Log expense
          </button>
          <button
            type="button"
            onClick={() => {
              setInvError(null);
              setInvForm({
                orderId: '',
                clientName: '',
                clientEmail: '',
                status: 'draft',
                currency: 'USD',
                amount: '5000',
                amountPaid: '0',
                issueDate: todayIso,
                dueDate: defaultDueIso,
                businessUnit: 'ADCA',
                notes: '',
              });
              setShowInvModal(true);
            }}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-white bg-[#0A0A0A] hover:bg-[#222222] rounded-md transition-colors whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            New invoice
          </button>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-1 bg-white border border-[#E5E5E2] rounded-lg p-1.5 w-fit">
        {(
          [
            { id: 'invoices', label: `Invoices (${invoices.length})` },
            { id: 'expenses', label: `Expenses (${expenses.length})` },
            { id: 'pnl', label: 'P&L Overview' },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActiveTab(tab.id)}
            className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
              activeTab === tab.id
                ? 'bg-[#FFF8D6] text-[#0A0A0A]'
                : 'text-[#525866] hover:text-[#0A0A0A] hover:bg-[#F7F7F5]'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* INVOICES TAB */}
      {activeTab === 'invoices' && (
        <div className="space-y-4">
          <div className="flex items-center gap-1 overflow-x-auto pb-1">
            {(['all', 'draft', 'sent', 'partial', 'paid', 'overdue', 'void'] as const).map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setInvFilter(st)}
                className={`px-3 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  invFilter === st
                    ? 'bg-[#0A0A0A] text-white'
                    : 'bg-white border border-[#E5E5E2] text-[#525866] hover:text-[#0A0A0A]'
                }`}
              >
                {st === 'all' ? 'All' : st.charAt(0).toUpperCase() + st.slice(1)}
              </button>
            ))}
          </div>

          {invoices.length === 0 ? (
            <div className="bg-white border border-[#E5E5E2] rounded-lg py-16 px-6 text-center">
              <h2 className="text-base font-semibold text-[#0A0A0A]">No invoices issued yet</h2>
              <p className="mt-1.5 text-sm text-[#687080] max-w-md mx-auto">
                Issue invoices from confirmed Sales Orders or standalone retainers, record payments, and save formatted copies to Google Drive.
              </p>
            </div>
          ) : (
            <div className="bg-white border border-[#E5E5E2] rounded-lg overflow-x-auto">
              <table className="w-full text-left border-collapse min-w-[880px]">
                <thead>
                  <tr className="border-b border-[#E5E5E2] text-xs font-medium text-[#687080]">
                    <th className="py-3 px-4">Invoice</th>
                    <th className="py-3 px-4">Client</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4">Due Date</th>
                    <th className="py-3 px-4 text-right">Amount</th>
                    <th className="py-3 px-4 text-right">Balance</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E5E5E2] text-sm">
                  {filteredInvoices.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="py-10 text-center text-[#687080]">
                        No invoices match this status filter.
                      </td>
                    </tr>
                  ) : (
                    filteredInvoices.map((inv) => {
                      const locked = isTerminalInvoiceStatus(inv.status);
                      const balance = Math.max(0, inv.amount - inv.amountPaid);
                      return (
                        <tr key={inv.id} className="hover:bg-[#F7F7F5] transition-colors">
                          <td className="py-3 px-4 font-mono text-xs font-medium text-[#0A0A0A] tabular-nums">
                            {inv.invoiceNumber}
                            <span className="block text-[10px] text-[#687080]">{inv.businessUnit ?? 'ADCA'}</span>
                          </td>
                          <td className="py-3 px-4">
                            <p className="font-medium text-[#0A0A0A]">{inv.clientName}</p>
                            {inv.clientEmail && <p className="text-xs text-[#687080]">{inv.clientEmail}</p>}
                          </td>
                          <td className="py-3 px-4">
                            {locked ? (
                              <span className={`text-xs font-semibold ${INV_STATUS_STYLES[inv.status]}`}>
                                {inv.status.charAt(0).toUpperCase() + inv.status.slice(1)} (locked)
                              </span>
                            ) : (
                              <select
                                aria-label={`Status for ${inv.invoiceNumber}`}
                                value={inv.status}
                                onChange={(e) => void onUpdateInvoiceStatus(inv, e.target.value as InvoiceStatus)}
                                className={`text-xs font-semibold bg-transparent border border-[#E5E5E2] rounded px-2 py-1 ${INV_STATUS_STYLES[inv.status]}`}
                              >
                                <option value="draft">Draft</option>
                                <option value="sent">Sent</option>
                                <option value="partial">Partial</option>
                                <option value="paid">Paid</option>
                                <option value="overdue">Overdue</option>
                                <option value="void">Void</option>
                              </select>
                            )}
                          </td>
                          <td className="py-3 px-4 font-mono text-xs text-[#525866] tabular-nums">
                            {inv.dueDate || '—'}
                          </td>
                          <td className="py-3 px-4 text-right font-mono tabular-nums text-[#0A0A0A]">
                            {formatCurrency(inv.amount, inv.currency)}
                          </td>
                          <td className="py-3 px-4 text-right font-mono font-semibold tabular-nums text-[#0A0A0A]">
                            {formatCurrency(inv.status === 'void' ? 0 : balance, inv.currency)}
                          </td>
                          <td className="py-3 px-4 text-right">
                            <div className="inline-flex items-center gap-1">
                              {!locked && balance > 0 && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setPaymentTarget(inv);
                                    setPaymentAmount(String(balance));
                                  }}
                                  className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-[#0A0A0A] bg-[#FFF8D6] hover:bg-[#FECD04]/60 rounded transition-colors whitespace-nowrap"
                                >
                                  <DollarSign className="w-3.5 h-3.5" />
                                  Pay
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => onExportInvoiceToDrive(inv)}
                                aria-label={`Save ${inv.invoiceNumber} to Google Drive`}
                                className="inline-flex items-center gap-1 px-2 py-1.5 text-xs font-medium text-[#525866] hover:text-[#0A0A0A] hover:bg-[#F2F4F7] rounded transition-colors whitespace-nowrap"
                              >
                                <FolderPlus className="w-3.5 h-3.5" />
                                Drive
                              </button>
                              <button
                                type="button"
                                onClick={() => onDeleteInvoice(inv)}
                                aria-label={`Delete invoice ${inv.invoiceNumber}`}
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

      {/* EXPENSES TAB */}
      {activeTab === 'expenses' && (
        <div className="space-y-4">
          <div className="flex items-center gap-2">
            <label htmlFor="exp-cat-filter" className="text-xs font-medium text-[#525866]">
              Category:
            </label>
            <select
              id="exp-cat-filter"
              value={expFilter}
              onChange={(e) => setExpFilter(e.target.value as 'all' | ExpenseCategory)}
              className="px-3 py-1.5 text-xs bg-white border border-[#D0D5DD] rounded-md text-[#0A0A0A]"
            >
              <option value="all">All categories</option>
              {EXPENSE_CATEGORIES.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.label}
                </option>
              ))}
            </select>
          </div>

          {expenses.length === 0 ? (
            <div className="bg-white border border-[#E5E5E2] rounded-lg py-16 px-6 text-center">
              <h2 className="text-base font-semibold text-[#0A0A0A]">No expenses logged yet</h2>
              <p className="mt-1.5 text-sm text-[#687080] max-w-md mx-auto">
                Track agency software subscriptions, contractor payouts, production shoots, and billable ad spend.
              </p>
            </div>
          ) : (
            <div className="bg-white border border-[#E5E5E2] rounded-lg overflow-x-auto">
              <table className="w-full text-left border-collapse min-w-[800px]">
                <thead>
                  <tr className="border-b border-[#E5E5E2] text-xs font-medium text-[#687080]">
                    <th className="py-3 px-4">Expense</th>
                    <th className="py-3 px-4">Vendor</th>
                    <th className="py-3 px-4">Category</th>
                    <th className="py-3 px-4">Date</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4 text-right">Amount</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E5E5E2] text-sm">
                  {filteredExpenses.map((exp) => (
                    <tr key={exp.id} className="hover:bg-[#F7F7F5] transition-colors">
                      <td className="py-3 px-4">
                        <p className="font-medium text-[#0A0A0A]">{exp.title}</p>
                        <p className="text-xs text-[#687080]">
                          {exp.billable ? `Billable${exp.clientName ? ` · ${exp.clientName}` : ''}` : 'Overhead'}
                        </p>
                      </td>
                      <td className="py-3 px-4 text-[#525866]">{exp.vendor}</td>
                      <td className="py-3 px-4 text-xs text-[#525866]">
                        {EXPENSE_CATEGORIES.find((c) => c.id === exp.category)?.label || exp.category}
                      </td>
                      <td className="py-3 px-4 font-mono text-xs text-[#525866] tabular-nums">
                        {exp.date || '—'}
                      </td>
                      <td className="py-3 px-4">
                        <select
                          aria-label={`Status for ${exp.title}`}
                          value={exp.status}
                          onChange={(e) => void onUpdateExpenseStatus(exp, e.target.value as ExpenseStatus)}
                          className={`text-xs font-semibold bg-transparent border border-[#E5E5E2] rounded px-2 py-1 ${EXP_STATUS_STYLES[exp.status]}`}
                        >
                          <option value="pending">Pending</option>
                          <option value="approved">Approved</option>
                          <option value="reimbursed">Reimbursed</option>
                        </select>
                      </td>
                      <td className="py-3 px-4 text-right font-mono font-semibold tabular-nums text-[#0A0A0A]">
                        {formatCurrency(exp.amount, exp.currency)}
                      </td>
                      <td className="py-3 px-4 text-right">
                        <button
                          type="button"
                          onClick={() => onDeleteExpense(exp)}
                          aria-label={`Delete expense ${exp.title}`}
                          className="p-1.5 text-[#687080] hover:text-[#DC2626] rounded"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* P&L OVERVIEW TAB */}
      {activeTab === 'pnl' && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 lg:grid-cols-4 bg-white border border-[#E5E5E2] rounded-lg divide-y lg:divide-y-0 lg:divide-x divide-[#E5E5E2]">
            <div className="p-5">
              <p className="text-xs text-[#687080]">Total Invoiced</p>
              <p className="mt-1.5 font-mono text-xl font-semibold text-[#0A0A0A] tabular-nums">
                {formatCurrency(summary.totalInvoiced, 'USD')}
              </p>
              <p className="mt-1 text-xs text-[#687080] tabular-nums">
                {summary.paidCount} paid · {summary.overdueCount} overdue
              </p>
            </div>
            <div className="p-5">
              <p className="text-xs text-[#687080]">Collected Cash</p>
              <p className="mt-1.5 font-mono text-xl font-semibold text-[#15803D] tabular-nums">
                {formatCurrency(summary.totalCollected, 'USD')}
              </p>
              <p className="mt-1 text-xs text-[#687080] tabular-nums">
                {formatCurrency(summary.outstandingReceivables, 'USD')} pending
              </p>
            </div>
            <div className="p-5">
              <p className="text-xs text-[#687080]">Total Expenses</p>
              <p className="mt-1.5 font-mono text-xl font-semibold text-[#0A0A0A] tabular-nums">
                {formatCurrency(summary.totalExpenses, 'USD')}
              </p>
              <p className="mt-1 text-xs text-[#687080] tabular-nums">
                {formatCurrency(summary.billableExpenses, 'USD')} billable
              </p>
            </div>
            <div className="p-5">
              <p className="text-xs text-[#687080]">Net Profit (Cash)</p>
              <p className={`mt-1.5 font-mono text-xl font-semibold tabular-nums ${summary.netProfit >= 0 ? 'text-[#0A0A0A]' : 'text-[#DC2626]'}`}>
                {formatCurrency(summary.netProfit, 'USD')}
              </p>
              <p className="mt-1 text-xs text-[#687080] tabular-nums">
                {summary.profitMarginPercent}% margin
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <section className="bg-white border border-[#E5E5E2] rounded-lg p-6">
              <h2 className="text-sm font-semibold text-[#0A0A0A]">Cashflow & Profit Summary</h2>
              <p className="text-xs text-[#687080] mt-0.5">Live totals from non-void invoices and logged expenses</p>
              <div className="mt-4 h-56 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={pnlChartData} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
                    <XAxis dataKey="label" tick={{ fill: '#525866', fontSize: 12 }} axisLine={{ stroke: '#E5E5E2' }} tickLine={false} />
                    <YAxis tick={{ fill: '#687080', fontSize: 11 }} axisLine={false} tickLine={false} width={60} />
                    <Tooltip
                      formatter={(val) => [formatCurrency(Number(val), 'USD'), 'Amount']}
                      contentStyle={{ borderColor: '#E5E5E2', borderRadius: 6, fontSize: 12 }}
                    />
                    <Bar dataKey="value" fill="#FECD04" radius={[4, 4, 0, 0]} maxBarSize={52} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </section>

            <section className="bg-white border border-[#E5E5E2] rounded-lg p-6">
              <h2 className="text-sm font-semibold text-[#0A0A0A]">Expense Breakdown by Category</h2>
              <p className="text-xs text-[#687080] mt-0.5">Where agency operating spend is allocated</p>
              {categoryChartData.length === 0 ? (
                <div className="h-56 flex items-center justify-center text-sm text-[#687080]">
                  Log expenses to view category breakdown.
                </div>
              ) : (
                <div className="mt-4 h-56 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={categoryChartData} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
                      <XAxis dataKey="category" tick={{ fill: '#525866', fontSize: 12 }} axisLine={{ stroke: '#E5E5E2' }} tickLine={false} />
                      <YAxis tick={{ fill: '#687080', fontSize: 11 }} axisLine={false} tickLine={false} width={60} />
                      <Tooltip
                        formatter={(val) => [formatCurrency(Number(val), 'USD'), 'Spend']}
                        contentStyle={{ borderColor: '#E5E5E2', borderRadius: 6, fontSize: 12 }}
                      />
                      <Bar dataKey="total" fill="#0A0A0A" radius={[4, 4, 0, 0]} maxBarSize={48} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </section>
          </div>
        </div>
      )}

      {/* New Invoice Modal */}
      {showInvModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#14161A]/45 px-4 py-6" role="dialog" aria-modal="true" aria-labelledby="inv-modal-title">
          <div className="w-full max-w-lg max-h-full overflow-y-auto bg-white border border-[#E5E5E2] rounded-lg p-6">
            <div className="flex items-center justify-between pb-4 border-b border-[#E5E5E2]">
              <h2 id="inv-modal-title" className="text-base font-semibold text-[#0A0A0A]">
                New invoice · {generateNextInvoiceNumber(invoices)}
              </h2>
              <button type="button" onClick={() => setShowInvModal(false)} aria-label="Close invoice modal" className="p-1 text-[#687080] hover:text-[#0A0A0A]">
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={(e) => void handleSaveInvoice(e)} className="mt-5 space-y-4">
              <div>
                <label htmlFor="inv-order" className="block text-xs font-medium text-[#525866] mb-1">
                  From sales order (optional)
                </label>
                <select
                  id="inv-order"
                  value={invForm.orderId}
                  onChange={(e) => {
                    const nextId = e.target.value;
                    const found = orders.find((o) => o.id === nextId);
                    setInvForm({
                      ...invForm,
                      orderId: nextId,
                      clientName: found ? found.clientName : invForm.clientName,
                      clientEmail: found ? found.clientEmail : invForm.clientEmail,
                      currency: found ? found.currency : invForm.currency,
                      amount: found ? String(found.total) : invForm.amount,
                    });
                  }}
                  className="w-full px-3 py-2 text-sm bg-white border border-[#D0D5DD] rounded-md"
                >
                  <option value="">Standalone invoice</option>
                  {orders.map((o) => (
                    <option key={o.id} value={o.id}>
                      {o.orderNumber} — {o.clientName} ({formatCurrency(o.total, o.currency)})
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="inv-client" className="block text-xs font-medium text-[#525866] mb-1">Client name *</label>
                  <input id="inv-client" type="text" required value={invForm.clientName} onChange={(e) => setInvForm({ ...invForm, clientName: e.target.value })} className="w-full px-3 py-2 text-sm border border-[#D0D5DD] rounded-md" />
                </div>
                <div>
                  <label htmlFor="inv-email" className="block text-xs font-medium text-[#525866] mb-1">Client email</label>
                  <input id="inv-email" type="email" value={invForm.clientEmail} onChange={(e) => setInvForm({ ...invForm, clientEmail: e.target.value })} className="w-full px-3 py-2 text-sm border border-[#D0D5DD] rounded-md" />
                </div>
                <div>
                  <label htmlFor="inv-amount" className="block text-xs font-medium text-[#525866] mb-1">Amount *</label>
                  <input id="inv-amount" type="number" min="0" step="any" required value={invForm.amount} onChange={(e) => setInvForm({ ...invForm, amount: e.target.value })} className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-[#D0D5DD] rounded-md" />
                </div>
                <div>
                  <label htmlFor="inv-currency" className="block text-xs font-medium text-[#525866] mb-1">Currency</label>
                  <select id="inv-currency" value={invForm.currency} onChange={(e) => setInvForm({ ...invForm, currency: e.target.value as CurrencyCode })} className="w-full px-3 py-2 text-sm bg-white border border-[#D0D5DD] rounded-md">
                    <option value="USD">USD ($)</option>
                    <option value="INR">INR (₹)</option>
                    <option value="EUR">EUR (€)</option>
                    <option value="GBP">GBP (£)</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="inv-issue" className="block text-xs font-medium text-[#525866] mb-1">Issue date</label>
                  <input id="inv-issue" type="date" value={invForm.issueDate} onChange={(e) => setInvForm({ ...invForm, issueDate: e.target.value })} className="w-full px-3 py-2 text-sm tabular-nums border border-[#D0D5DD] rounded-md" />
                </div>
                <div>
                  <label htmlFor="inv-due" className="block text-xs font-medium text-[#525866] mb-1">Due date</label>
                  <input id="inv-due" type="date" value={invForm.dueDate} onChange={(e) => setInvForm({ ...invForm, dueDate: e.target.value })} className="w-full px-3 py-2 text-sm tabular-nums border border-[#D0D5DD] rounded-md" />
                </div>
                <div className="sm:col-span-2">
                  <label htmlFor="inv-unit" className="block text-xs font-medium text-[#525866] mb-1">Business unit</label>
                  <select id="inv-unit" value={invForm.businessUnit} onChange={(e) => setInvForm({ ...invForm, businessUnit: e.target.value as BusinessUnit })} className="w-full px-3 py-2 text-sm bg-white border border-[#D0D5DD] rounded-md font-mono">
                    {BUSINESS_UNITS.map((u) => <option key={u.id} value={u.id}>{u.label} — {u.description}</option>)}
                  </select>
                </div>
              </div>
              <div>
                <label htmlFor="inv-notes" className="block text-xs font-medium text-[#525866] mb-1">Payment terms & notes</label>
                <textarea id="inv-notes" rows={2} value={invForm.notes} onChange={(e) => setInvForm({ ...invForm, notes: e.target.value })} placeholder="Bank transfer Net 14, GST details..." className="w-full px-3 py-2 text-sm border border-[#D0D5DD] rounded-md" />
              </div>
              {invError && <p className="text-xs text-[#DC2626]">{invError}</p>}
              <div className="pt-3 border-t border-[#E5E5E2] flex justify-end gap-3">
                <button type="button" onClick={() => setShowInvModal(false)} className="px-4 py-2 text-sm font-medium text-[#0A0A0A] border border-[#D0D5DD] rounded-md hover:bg-[#F7F7F5]">Cancel</button>
                <button type="submit" disabled={invSaving} className="px-4 py-2 text-sm font-medium text-white bg-[#0A0A0A] hover:bg-[#222222] rounded-md disabled:opacity-60">{invSaving ? 'Saving...' : 'Create invoice'}</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Record Payment Modal */}
      {paymentTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#14161A]/45 px-4 py-6" role="dialog" aria-modal="true" aria-labelledby="pay-modal-title">
          <div className="w-full max-w-sm bg-white border border-[#E5E5E2] rounded-lg p-6">
            <h2 id="pay-modal-title" className="text-base font-semibold text-[#0A0A0A]">
              Record payment · {paymentTarget.invoiceNumber}
            </h2>
            <p className="mt-1 text-xs text-[#687080] tabular-nums">
              Remaining balance: {formatCurrency(Math.max(0, paymentTarget.amount - paymentTarget.amountPaid), paymentTarget.currency)}
            </p>
            <form onSubmit={(e) => void handleConfirmPayment(e)} className="mt-4 space-y-4">
              <div>
                <label htmlFor="pay-amount" className="block text-xs font-medium text-[#525866] mb-1">
                  Amount received ({paymentTarget.currency})
                </label>
                <input
                  id="pay-amount"
                  type="number"
                  min="0.01"
                  max={Math.max(0.01, paymentTarget.amount - paymentTarget.amountPaid)}
                  step="any"
                  required
                  value={paymentAmount}
                  onChange={(e) => setPaymentAmount(e.target.value)}
                  className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-[#D0D5DD] rounded-md"
                />
              </div>
              <div className="flex justify-end gap-3">
                <button type="button" onClick={() => setPaymentTarget(null)} className="px-4 py-2 text-sm font-medium text-[#0A0A0A] border border-[#D0D5DD] rounded-md">Cancel</button>
                <button type="submit" disabled={paymentSaving} className="px-4 py-2 text-sm font-semibold text-[#0A0A0A] bg-[#FECD04] hover:bg-[#E5B800] rounded-md disabled:opacity-60">{paymentSaving ? 'Saving...' : 'Save payment'}</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* New Expense Modal */}
      {showExpModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#14161A]/45 px-4 py-6" role="dialog" aria-modal="true" aria-labelledby="exp-modal-title">
          <div className="w-full max-w-lg max-h-full overflow-y-auto bg-white border border-[#E5E5E2] rounded-lg p-6">
            <div className="flex items-center justify-between pb-4 border-b border-[#E5E5E2]">
              <h2 id="exp-modal-title" className="text-base font-semibold text-[#0A0A0A]">Log expense</h2>
              <button type="button" onClick={() => setShowExpModal(false)} aria-label="Close expense modal" className="p-1 text-[#687080] hover:text-[#0A0A0A]">
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={(e) => void handleSaveExpense(e)} className="mt-5 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="sm:col-span-2">
                  <label htmlFor="exp-title" className="block text-xs font-medium text-[#525866] mb-1">Description *</label>
                  <input id="exp-title" type="text" required value={expForm.title} onChange={(e) => setExpForm({ ...expForm, title: e.target.value })} placeholder="Figma Organization annual seats" className="w-full px-3 py-2 text-sm border border-[#D0D5DD] rounded-md" />
                </div>
                <div>
                  <label htmlFor="exp-vendor" className="block text-xs font-medium text-[#525866] mb-1">Vendor *</label>
                  <input id="exp-vendor" type="text" required value={expForm.vendor} onChange={(e) => setExpForm({ ...expForm, vendor: e.target.value })} placeholder="Figma Inc." className="w-full px-3 py-2 text-sm border border-[#D0D5DD] rounded-md" />
                </div>
                <div>
                  <label htmlFor="exp-category" className="block text-xs font-medium text-[#525866] mb-1">Category</label>
                  <select id="exp-category" value={expForm.category} onChange={(e) => setExpForm({ ...expForm, category: e.target.value as ExpenseCategory })} className="w-full px-3 py-2 text-sm bg-white border border-[#D0D5DD] rounded-md">
                    {EXPENSE_CATEGORIES.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
                  </select>
                </div>
                <div>
                  <label htmlFor="exp-amount" className="block text-xs font-medium text-[#525866] mb-1">Amount *</label>
                  <input id="exp-amount" type="number" min="0" step="any" required value={expForm.amount} onChange={(e) => setExpForm({ ...expForm, amount: e.target.value })} className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-[#D0D5DD] rounded-md" />
                </div>
                <div>
                  <label htmlFor="exp-currency" className="block text-xs font-medium text-[#525866] mb-1">Currency</label>
                  <select id="exp-currency" value={expForm.currency} onChange={(e) => setExpForm({ ...expForm, currency: e.target.value as CurrencyCode })} className="w-full px-3 py-2 text-sm bg-white border border-[#D0D5DD] rounded-md">
                    <option value="USD">USD ($)</option>
                    <option value="INR">INR (₹)</option>
                    <option value="EUR">EUR (€)</option>
                    <option value="GBP">GBP (£)</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="exp-date" className="block text-xs font-medium text-[#525866] mb-1">Date</label>
                  <input id="exp-date" type="date" value={expForm.date} onChange={(e) => setExpForm({ ...expForm, date: e.target.value })} className="w-full px-3 py-2 text-sm tabular-nums border border-[#D0D5DD] rounded-md" />
                </div>
                <div>
                  <label htmlFor="exp-client" className="block text-xs font-medium text-[#525866] mb-1">Client (if billable)</label>
                  <input id="exp-client" type="text" value={expForm.clientName} onChange={(e) => setExpForm({ ...expForm, clientName: e.target.value })} placeholder="Optional" className="w-full px-3 py-2 text-sm border border-[#D0D5DD] rounded-md" />
                </div>
                <div className="sm:col-span-2">
                  <label htmlFor="exp-unit" className="block text-xs font-medium text-[#525866] mb-1">Business unit</label>
                  <select id="exp-unit" value={expForm.businessUnit} onChange={(e) => setExpForm({ ...expForm, businessUnit: e.target.value as BusinessUnit })} className="w-full px-3 py-2 text-sm bg-white border border-[#D0D5DD] rounded-md font-mono">
                    {BUSINESS_UNITS.map((u) => <option key={u.id} value={u.id}>{u.label} — {u.description}</option>)}
                  </select>
                </div>
                <div className="sm:col-span-2 flex items-center gap-2">
                  <input id="exp-billable" type="checkbox" checked={expForm.billable} onChange={(e) => setExpForm({ ...expForm, billable: e.target.checked })} className="w-4 h-4 accent-[#0A0A0A]" />
                  <label htmlFor="exp-billable" className="text-sm text-[#0A0A0A]">Rebillable to client</label>
                </div>
              </div>
              {expError && <p className="text-xs text-[#DC2626]">{expError}</p>}
              <div className="pt-3 border-t border-[#E5E5E2] flex justify-end gap-3">
                <button type="button" onClick={() => setShowExpModal(false)} className="px-4 py-2 text-sm font-medium text-[#0A0A0A] border border-[#D0D5DD] rounded-md hover:bg-[#F7F7F5]">Cancel</button>
                <button type="submit" disabled={expSaving} className="px-4 py-2 text-sm font-medium text-white bg-[#0A0A0A] hover:bg-[#222222] rounded-md disabled:opacity-60">{expSaving ? 'Saving...' : 'Save expense'}</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
