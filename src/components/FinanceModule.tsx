import { useMemo, useState, type FormEvent } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  CheckCircle2,
  Download,
  Mail,
  Plus,
  Printer,
  Receipt,
  Repeat,
  Trash2,
  X,
} from 'lucide-react';
import {
  buildSafeMailtoUrl,
  formatCurrency,
  generateNextInvoiceNumber,
} from '../lib/domain';
import {
  buildInvoiceFromRetainer,
  buildProfitLossCsv,
  calculateGstBreakdown,
  computeErpProfitabilityAndKpis,
  convertToInr,
  triggerCsvDownload,
  type CreativeProof,
  type RetainerPlan,
} from '../lib/erpCore';
import type {
  BusinessUnit,
  Client,
  CurrencyCode,
  Expense,
  ExpenseCategory,
  ExpenseStatus,
  Invoice,
  InvoiceStatus,
  Project,
  TeamMember,
  TimesheetEntry,
} from '../types/crm';

type FinanceTab = 'invoices' | 'retainers' | 'expenses' | 'pnl';

interface FinanceModuleProps {
  invoices: Invoice[];
  expenses: Expense[];
  retainers: RetainerPlan[];
  clients: Client[];
  projects: Project[];
  teamMembers: TeamMember[];
  timesheets: TimesheetEntry[];
  proofs: CreativeProof[];
  defaultUnit: BusinessUnit;
  canEdit: boolean;
  onCreateInvoice: (
    data: Omit<Invoice, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>
  ) => Promise<void>;
  onUpdateInvoiceStatus: (
    invoice: Invoice,
    status: InvoiceStatus,
    amountPaid?: number
  ) => Promise<void>;
  onDeleteInvoice: (invoice: Invoice) => void;
  onSendReminder: (invoice: Invoice) => Promise<void>;
  onCreateExpense: (
    data: Omit<Expense, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>
  ) => Promise<void>;
  onUpdateExpenseStatus: (expense: Expense, status: ExpenseStatus) => Promise<void>;
  onDeleteExpense: (expense: Expense) => void;
  onSaveRetainers: (next: RetainerPlan[]) => Promise<void>;
}

const INV_STATUS_STYLE: Record<InvoiceStatus, string> = {
  draft: 'text-[#525252]',
  sent: 'text-[#1D4ED8]',
  partial: 'text-[#B45309]',
  paid: 'text-[#15803D]',
  overdue: 'text-[#DC2626]',
  void: 'text-[#737373] line-through',
};

const EXP_CATEGORY_LABELS: Record<ExpenseCategory, string> = {
  software: 'Software & SaaS',
  freelancers: 'Freelancers',
  ad_spend: 'Ad Spend',
  production: 'Production',
  office: 'Office & Ops',
  travel: 'Travel',
  other: 'Other',
};

export function FinanceModule({
  invoices,
  expenses,
  retainers,
  clients,
  projects,
  teamMembers,
  timesheets,
  proofs,
  defaultUnit,
  canEdit,
  onCreateInvoice,
  onUpdateInvoiceStatus,
  onDeleteInvoice,
  onSendReminder,
  onCreateExpense,
  onUpdateExpenseStatus,
  onDeleteExpense,
  onSaveRetainers,
}: FinanceModuleProps) {
  const [tab, setTab] = useState<FinanceTab>('invoices');
  const [pnlMode, setPnlMode] = useState<'client' | 'project'>('client');
  const [showInvForm, setShowInvForm] = useState(false);
  const [showExpForm, setShowExpForm] = useState(false);
  const [showRetainerForm, setShowRetainerForm] = useState(false);
  const [selectedInvoice, setSelectedInvoice] = useState<Invoice | null>(null);
  const [supplyType, setSupplyType] = useState<'intra_state' | 'inter_state' | 'export'>('intra_state');
  const [gstRate, setGstRate] = useState(18);
  const [paymentInput, setPaymentInput] = useState('');
  const [busy, setBusy] = useState(false);

  const todayIso = new Date().toISOString().slice(0, 10);

  // Invoice form state
  const [invClientName, setInvClientName] = useState('');
  const [invClientEmail, setInvClientEmail] = useState('');
  const [invCurrency, setInvCurrency] = useState<CurrencyCode>('INR');
  const [invBaseAmount, setInvBaseAmount] = useState('50000');
  const [invGstPercent, setInvGstPercent] = useState('18');
  const [invDueDate, setInvDueDate] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() + 14);
    return d.toISOString().slice(0, 10);
  });
  const [invNotes, setInvNotes] = useState('');

  // Retainer form state
  const [retClientName, setRetClientName] = useState('');
  const [retClientEmail, setRetClientEmail] = useState('');
  const [retPlanName, setRetPlanName] = useState('');
  const [retAmount, setRetAmount] = useState('60000');
  const [retCurrency, setRetCurrency] = useState<CurrencyCode>('INR');
  const [retGst, setRetGst] = useState('18');
  const [retDay, setRetDay] = useState('1');
  const [retDeliverables, setRetDeliverables] = useState('');

  // Expense form state
  const [expTitle, setExpTitle] = useState('');
  const [expVendor, setExpVendor] = useState('');
  const [expCategory, setExpCategory] = useState<ExpenseCategory>('software');
  const [expCurrency, setExpCurrency] = useState<CurrencyCode>('INR');
  const [expAmount, setExpAmount] = useState('');
  const [expClientName, setExpClientName] = useState('');
  const [expBillable, setExpBillable] = useState(false);
  const [expNotes, setExpNotes] = useState('');

  const kpis = useMemo(
    () =>
      computeErpProfitabilityAndKpis({
        clients,
        projects,
        invoices,
        expenses,
        retainers,
        teamMembers,
        timesheets,
        proofs,
      }),
    [clients, projects, invoices, expenses, retainers, teamMembers, timesheets, proofs]
  );

  const totalExpensesInr = useMemo(
    () => expenses.reduce((s, e) => s + convertToInr(e.amount || 0, e.currency), 0),
    [expenses]
  );

  const pnlRows = pnlMode === 'client' ? kpis.clientPnl : kpis.projectPnl;
  const pnlChartData = useMemo(
    () =>
      pnlRows.slice(0, 8).map((r) => ({
        name: r.name.length > 14 ? `${r.name.slice(0, 12)}…` : r.name,
        Revenue: r.revenueInr,
        Cost: r.expensesInr + r.laborCostInr,
        Profit: r.netProfitInr,
      })),
    [pnlRows]
  );

  const handleSubmitInvoice = async (e: FormEvent) => {
    e.preventDefault();
    const base = Math.max(0, Number.parseFloat(invBaseAmount) || 0);
    const rate = Math.max(0, Math.min(50, Number.parseFloat(invGstPercent) || 0));
    const tax = Math.round(base * (rate / 100) * 100) / 100;
    const total = Math.round((base + tax) * 100) / 100;
    if (!invClientName.trim() || total <= 0) return;

    setBusy(true);
    try {
      const invoiceNumber = generateNextInvoiceNumber(invoices, new Date().getFullYear());
      await onCreateInvoice({
        invoiceNumber,
        orderId: '',
        clientName: invClientName.trim(),
        clientEmail: invClientEmail.trim(),
        status: 'sent',
        currency: invCurrency,
        amount: total,
        amountPaid: 0,
        issueDate: todayIso,
        dueDate: invDueDate || todayIso,
        driveFileId: '',
        businessUnit: defaultUnit,
        notes: `Base: ${base} + Tax (${rate}%): ${tax}${invNotes.trim() ? ` | ${invNotes.trim()}` : ''}`,
      });
      setInvClientName('');
      setInvClientEmail('');
      setInvNotes('');
      setShowInvForm(false);
    } finally {
      setBusy(false);
    }
  };

  const handleSubmitRetainer = async (e: FormEvent) => {
    e.preventDefault();
    const amt = Math.max(0, Number.parseFloat(retAmount) || 0);
    if (!retClientName.trim() || !retPlanName.trim() || amt <= 0) return;
    const matchedClient = clients.find(
      (c) => c.name.toLowerCase() === retClientName.trim().toLowerCase()
    );
    const billingDay = Math.max(1, Math.min(28, Number.parseInt(retDay, 10) || 1));
    const now = new Date();
    const nextMonth = new Date(now.getFullYear(), now.getMonth() + 1, billingDay);
    const nextPlan: RetainerPlan = {
      id: `ret_${Date.now()}`,
      clientId: matchedClient?.id || '',
      clientName: retClientName.trim(),
      clientEmail: retClientEmail.trim() || matchedClient?.email || '',
      planName: retPlanName.trim(),
      monthlyAmount: amt,
      currency: retCurrency,
      gstPercent: Math.max(0, Math.min(50, Number.parseFloat(retGst) || 0)),
      billingDay,
      nextBillDate: nextMonth.toISOString().slice(0, 10),
      businessUnit: defaultUnit,
      status: 'active',
      deliverables: retDeliverables.trim(),
    };
    setBusy(true);
    try {
      await onSaveRetainers([nextPlan, ...retainers]);
      setRetClientName('');
      setRetClientEmail('');
      setRetPlanName('');
      setRetDeliverables('');
      setShowRetainerForm(false);
    } finally {
      setBusy(false);
    }
  };

  const handleGenerateRetainerInvoice = async (plan: RetainerPlan) => {
    setBusy(true);
    try {
      const invoiceNumber = generateNextInvoiceNumber(invoices, new Date().getFullYear());
      const payload = buildInvoiceFromRetainer(plan, invoiceNumber, todayIso);
      await onCreateInvoice(payload);
      const nextDate = new Date();
      nextDate.setMonth(nextDate.getMonth() + 1);
      nextDate.setDate(plan.billingDay);
      const updated = retainers.map((r) =>
        r.id === plan.id ? { ...r, nextBillDate: nextDate.toISOString().slice(0, 10) } : r
      );
      await onSaveRetainers(updated);
    } finally {
      setBusy(false);
    }
  };

  const handleSubmitExpense = async (e: FormEvent) => {
    e.preventDefault();
    const amount = Math.max(0, Number.parseFloat(expAmount) || 0);
    if (!expTitle.trim() || !expVendor.trim() || amount <= 0) return;
    setBusy(true);
    try {
      await onCreateExpense({
        title: expTitle.trim(),
        vendor: expVendor.trim(),
        category: expCategory,
        currency: expCurrency,
        amount,
        date: todayIso,
        status: 'pending',
        billable: expBillable,
        clientName: expClientName.trim(),
        businessUnit: defaultUnit,
        notes: expNotes.trim(),
      });
      setExpTitle('');
      setExpVendor('');
      setExpAmount('');
      setExpClientName('');
      setExpBillable(false);
      setExpNotes('');
      setShowExpForm(false);
    } finally {
      setBusy(false);
    }
  };

  const handleRecordPayment = async (inv: Invoice) => {
    const val = Math.max(0, Number.parseFloat(paymentInput) || 0);
    if (val <= 0) return;
    const nextPaid = Math.min(inv.amount, Math.round(((inv.amountPaid || 0) + val) * 100) / 100);
    const nextStatus: InvoiceStatus = nextPaid >= inv.amount ? 'paid' : 'partial';
    setBusy(true);
    try {
      await onUpdateInvoiceStatus(inv, nextStatus, nextPaid);
      setSelectedInvoice({ ...inv, amountPaid: nextPaid, status: nextStatus });
      setPaymentInput('');
    } finally {
      setBusy(false);
    }
  };

  const handleExportInvoicesCsv = () => {
    const header = ['Invoice #', 'Client', 'Status', 'Currency', 'Amount', 'Paid', 'Issue Date', 'Due Date'];
    const lines = invoices.map((i) =>
      [i.invoiceNumber, i.clientName, i.status, i.currency, i.amount, i.amountPaid || 0, i.issueDate, i.dueDate]
        .map((v) => `"${String(v ?? '').replace(/"/g, '""')}"`)
        .join(',')
    );
    triggerCsvDownload(`akshar-invoices-${todayIso}.csv`, [header.join(','), ...lines].join('\n'));
  };

  const gstPreview = selectedInvoice
    ? calculateGstBreakdown(selectedInvoice.amount, gstRate, supplyType)
    : null;

  const isLockedInvoice = (inv: Invoice) => inv.status === 'paid' || inv.status === 'void';

  return (
    <div className="space-y-6">
      {/* Header & KPI Strip */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-[11px] font-mono uppercase tracking-[0.14em] text-[#737373]">
            Finance &amp; Billing
          </p>
          <h1 className="font-display text-2xl font-bold tracking-tight text-[#0A0A0A] mt-0.5">
            Invoices, Retainers &amp; P&amp;L
          </h1>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {(['invoices', 'retainers', 'expenses', 'pnl'] as FinanceTab[]).map((tKey) => (
            <button
              key={tKey}
              type="button"
              onClick={() => setTab(tKey)}
              className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap ${
                tab === tKey
                  ? 'bg-[#0A0A0A] text-[#FECD04]'
                  : 'bg-white border border-[#E5E5E2] text-[#525252] hover:text-[#0A0A0A]'
              }`}
            >
              {tKey === 'invoices'
                ? 'Invoices & GST'
                : tKey === 'retainers'
                  ? 'Retainers'
                  : tKey === 'expenses'
                    ? 'Expenses & Vendors'
                    : 'Client & Project P&L'}
            </button>
          ))}
        </div>
      </div>

      {/* Live Financial Summary */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="bg-white border border-[#E5E5E2] rounded-xl p-4">
          <p className="text-[11px] font-mono uppercase tracking-[0.1em] text-[#737373]">
            Retainer MRR
          </p>
          <p className="font-display font-mono tabular-nums text-xl font-bold text-[#0A0A0A] mt-1">
            {formatCurrency(kpis.mrrInr, 'INR')}
          </p>
        </div>
        <div className="bg-white border border-[#E5E5E2] rounded-xl p-4">
          <p className="text-[11px] font-mono uppercase tracking-[0.1em] text-[#737373]">
            Billed / Collected
          </p>
          <p className="font-display font-mono tabular-nums text-xl font-bold text-[#0A0A0A] mt-1">
            {formatCurrency(kpis.totalCollectedInr, 'INR')}
          </p>
          <p className="text-[11px] text-[#737373] font-mono tabular-nums mt-0.5">
            of {formatCurrency(kpis.totalRevenueInr, 'INR')}
          </p>
        </div>
        <div className="bg-white border border-[#E5E5E2] rounded-xl p-4">
          <p className="text-[11px] font-mono uppercase tracking-[0.1em] text-[#737373]">
            Overdue Receivables
          </p>
          <p className="font-display font-mono tabular-nums text-xl font-bold text-[#DC2626] mt-1">
            {formatCurrency(kpis.overdueReceivablesInr, 'INR')}
          </p>
          <p className="text-[11px] text-[#737373] mt-0.5">
            {kpis.overdueCount} invoice{kpis.overdueCount === 1 ? '' : 's'} overdue
          </p>
        </div>
        <div className="bg-white border border-[#E5E5E2] rounded-xl p-4">
          <p className="text-[11px] font-mono uppercase tracking-[0.1em] text-[#737373]">
            Net Profit (Est.)
          </p>
          <p
            className={`font-display font-mono tabular-nums text-xl font-bold mt-1 ${
              kpis.netProfitInr >= 0 ? 'text-[#15803D]' : 'text-[#DC2626]'
            }`}
          >
            {formatCurrency(kpis.netProfitInr, 'INR')}
          </p>
          <p className="text-[11px] text-[#737373] font-mono tabular-nums mt-0.5">
            Margin {kpis.avgMarginPercent}% · Exp {formatCurrency(totalExpensesInr, 'INR')}
          </p>
        </div>
      </div>

      {/* TAB 1: INVOICES & GST */}
      {tab === 'invoices' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs text-[#525252]">
              Multi-currency invoicing with automated CGST/SGST vs IGST calculation and payment tracking.
            </p>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleExportInvoicesCsv}
                disabled={invoices.length === 0}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-[#E5E5E2] bg-white text-xs font-semibold text-[#0A0A0A] hover:bg-[#F7F7F5] disabled:opacity-50"
              >
                <Download className="w-3.5 h-3.5" />
                Export CSV
              </button>
              {canEdit && (
                <button
                  type="button"
                  onClick={() => setShowInvForm((v) => !v)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-[#FECD04] hover:bg-[#E5B800] text-xs font-semibold text-[#0A0A0A]"
                >
                  <Plus className="w-3.5 h-3.5" />
                  New Invoice
                </button>
              )}
            </div>
          </div>

          {showInvForm && (
            <form
              onSubmit={handleSubmitInvoice}
              className="bg-white border border-[#E5E5E2] rounded-xl p-4 sm:p-5 space-y-4"
            >
              <div className="flex items-center justify-between">
                <h2 className="font-display text-sm font-semibold text-[#0A0A0A]">
                  Create GST Invoice
                </h2>
                <button
                  type="button"
                  onClick={() => setShowInvForm(false)}
                  aria-label="Close form"
                  className="text-[#737373] hover:text-[#0A0A0A]"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                <input
                  required
                  value={invClientName}
                  onChange={(e) => setInvClientName(e.target.value)}
                  list="finance-clients-list"
                  placeholder="Client name *"
                  className="px-3 py-2 text-xs border border-[#E5E5E2] rounded-md bg-[#F7F7F5] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#FECD04]/50"
                />
                <input
                  type="email"
                  value={invClientEmail}
                  onChange={(e) => setInvClientEmail(e.target.value)}
                  placeholder="Client billing email"
                  className="px-3 py-2 text-xs border border-[#E5E5E2] rounded-md bg-[#F7F7F5] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#FECD04]/50"
                />
                <div className="flex gap-2">
                  <select
                    value={invCurrency}
                    onChange={(e) => setInvCurrency(e.target.value as CurrencyCode)}
                    className="w-24 px-2 py-2 text-xs font-mono border border-[#E5E5E2] rounded-md bg-[#F7F7F5]"
                  >
                    <option value="INR">INR</option>
                    <option value="USD">USD</option>
                    <option value="EUR">EUR</option>
                    <option value="GBP">GBP</option>
                  </select>
                  <input
                    required
                    type="number"
                    min="0"
                    step="0.01"
                    value={invBaseAmount}
                    onChange={(e) => setInvBaseAmount(e.target.value)}
                    placeholder="Base amount"
                    className="flex-1 px-3 py-2 text-xs font-mono border border-[#E5E5E2] rounded-md bg-[#F7F7F5] focus:bg-white"
                  />
                </div>
                <input
                  type="number"
                  min="0"
                  max="50"
                  step="0.5"
                  value={invGstPercent}
                  onChange={(e) => setInvGstPercent(e.target.value)}
                  placeholder="GST / Tax %"
                  className="px-3 py-2 text-xs font-mono border border-[#E5E5E2] rounded-md bg-[#F7F7F5]"
                />
                <input
                  type="date"
                  value={invDueDate}
                  onChange={(e) => setInvDueDate(e.target.value)}
                  className="px-3 py-2 text-xs font-mono border border-[#E5E5E2] rounded-md bg-[#F7F7F5]"
                />
                <input
                  value={invNotes}
                  onChange={(e) => setInvNotes(e.target.value)}
                  placeholder="Notes / Milestone reference"
                  className="px-3 py-2 text-xs border border-[#E5E5E2] rounded-md bg-[#F7F7F5]"
                />
              </div>
              <datalist id="finance-clients-list">
                {clients.map((c) => (
                  <option key={c.id} value={c.name} />
                ))}
              </datalist>
              <div className="flex items-center justify-between pt-2 border-t border-[#F0F0EC]">
                <p className="text-xs font-mono tabular-nums text-[#525252]">
                  Total incl. GST:{' '}
                  <strong className="text-[#0A0A0A]">
                    {formatCurrency(
                      (Number.parseFloat(invBaseAmount) || 0) *
                        (1 + (Number.parseFloat(invGstPercent) || 0) / 100),
                      invCurrency
                    )}
                  </strong>
                </p>
                <button
                  type="submit"
                  disabled={busy}
                  className="px-4 py-2 rounded-md bg-[#0A0A0A] text-[#FECD04] text-xs font-semibold hover:bg-[#262626] disabled:opacity-50"
                >
                  Save &amp; Issue Invoice
                </button>
              </div>
            </form>
          )}

          <div className="bg-white border border-[#E5E5E2] rounded-xl overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[780px]">
              <thead>
                <tr className="border-b border-[#E5E5E2] text-[10px] font-mono uppercase tracking-[0.12em] text-[#737373]">
                  <th className="py-3 px-4">Invoice #</th>
                  <th className="py-3 px-4">Client</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Amount</th>
                  <th className="py-3 px-4 text-right">Balance</th>
                  <th className="py-3 px-4">Due Date</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F0F0EC] text-xs">
                {invoices.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-10 text-center text-[#737373]">
                      No invoices yet. Create one or generate from an active retainer plan.
                    </td>
                  </tr>
                ) : (
                  invoices.map((inv) => {
                    const balance = Math.max(0, (inv.amount || 0) - (inv.status === 'paid' ? inv.amount : inv.amountPaid || 0));
                    const mailto = buildSafeMailtoUrl({
                      to: inv.clientEmail,
                      subject: `Payment Reminder: ${inv.invoiceNumber} — Akshar Digital`,
                      body: `Hi ${inv.clientName},\n\nThis is a friendly reminder regarding invoice ${inv.invoiceNumber} with balance ${formatCurrency(balance, inv.currency)} due on ${inv.dueDate}.\n\nThank you,\nAkshar Digital Creative Agency`,
                    });
                    const locked = isLockedInvoice(inv);
                    return (
                      <tr key={inv.id} className="hover:bg-[#FAF9F6]">
                        <td className="py-3 px-4 font-mono font-semibold text-[#0A0A0A]">
                          <button
                            type="button"
                            onClick={() => setSelectedInvoice(inv)}
                            className="hover:underline"
                          >
                            {inv.invoiceNumber}
                          </button>
                        </td>
                        <td className="py-3 px-4">
                          <div className="font-medium text-[#0A0A0A]">{inv.clientName}</div>
                          {inv.clientEmail && (
                            <div className="text-[11px] text-[#737373]">{inv.clientEmail}</div>
                          )}
                        </td>
                        <td className="py-3 px-4">
                          {canEdit && !locked ? (
                            <select
                              value={inv.status}
                              onChange={(e) => {
                                const next = e.target.value as InvoiceStatus;
                                void onUpdateInvoiceStatus(
                                  inv,
                                  next,
                                  next === 'paid' ? inv.amount : inv.amountPaid
                                );
                              }}
                              className={`text-xs font-mono font-semibold uppercase bg-transparent border border-[#E5E5E2] rounded px-1.5 py-0.5 ${INV_STATUS_STYLE[inv.status]}`}
                            >
                              <option value="draft">draft</option>
                              <option value="sent">sent</option>
                              <option value="partial">partial</option>
                              <option value="overdue">overdue</option>
                              <option value="paid">paid</option>
                              <option value="void">void</option>
                            </select>
                          ) : (
                            <span
                              className={`font-mono text-[11px] font-semibold uppercase ${INV_STATUS_STYLE[inv.status]}`}
                            >
                              {inv.status}
                            </span>
                          )}
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums text-[#0A0A0A]">
                          {formatCurrency(inv.amount, inv.currency)}
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums text-[#525252]">
                          {formatCurrency(balance, inv.currency)}
                        </td>
                        <td className="py-3 px-4 font-mono text-[11px] text-[#525252]">
                          {inv.dueDate || '—'}
                        </td>
                        <td className="py-3 px-4">
                          <div className="flex items-center justify-end gap-1.5">
                            <button
                              type="button"
                              onClick={() => setSelectedInvoice(inv)}
                              title="GST Breakdown & Print"
                              className="p-1.5 rounded border border-[#E5E5E2] text-[#525252] hover:text-[#0A0A0A] hover:bg-[#F7F7F5]"
                            >
                              <Receipt className="w-3.5 h-3.5" />
                            </button>
                            {!locked && balance > 0 && (
                              <>
                                <button
                                  type="button"
                                  onClick={() => void onSendReminder(inv)}
                                  title="Send in-app reminder"
                                  className="p-1.5 rounded border border-[#E5E5E2] text-[#525252] hover:text-[#0A0A0A] hover:bg-[#F7F7F5]"
                                >
                                  <Mail className="w-3.5 h-3.5" />
                                </button>
                                {mailto && (
                                  <a
                                    href={mailto}
                                    title="Open email draft"
                                    className="px-2 py-1 rounded border border-[#E5E5E2] text-[10px] font-semibold text-[#525252] hover:text-[#0A0A0A]"
                                  >
                                    Email
                                  </a>
                                )}
                              </>
                            )}
                            {canEdit && (
                              <button
                                type="button"
                                onClick={() => onDeleteInvoice(inv)}
                                title="Delete invoice"
                                className="p-1.5 rounded border border-[#E5E5E2] text-[#DC2626] hover:bg-[#FEF2F2]"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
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
        </div>
      )}

      {/* TAB 2: RETAINERS */}
      {tab === 'retainers' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs text-[#525252]">
              Recurring monthly retainers with 1-click GST invoice generation and MRR tracking.
            </p>
            {canEdit && (
              <button
                type="button"
                onClick={() => setShowRetainerForm((v) => !v)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-[#FECD04] hover:bg-[#E5B800] text-xs font-semibold text-[#0A0A0A]"
              >
                <Plus className="w-3.5 h-3.5" />
                Add Retainer Plan
              </button>
            )}
          </div>

          {showRetainerForm && (
            <form
              onSubmit={handleSubmitRetainer}
              className="bg-white border border-[#E5E5E2] rounded-xl p-4 sm:p-5 space-y-3"
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                <input
                  required
                  value={retClientName}
                  onChange={(e) => setRetClientName(e.target.value)}
                  list="finance-clients-list"
                  placeholder="Client name *"
                  className="px-3 py-2 text-xs border border-[#E5E5E2] rounded-md bg-[#F7F7F5]"
                />
                <input
                  type="email"
                  value={retClientEmail}
                  onChange={(e) => setRetClientEmail(e.target.value)}
                  placeholder="Billing email"
                  className="px-3 py-2 text-xs border border-[#E5E5E2] rounded-md bg-[#F7F7F5]"
                />
                <input
                  required
                  value={retPlanName}
                  onChange={(e) => setRetPlanName(e.target.value)}
                  placeholder="Plan name (e.g. Social + Performance)"
                  className="px-3 py-2 text-xs border border-[#E5E5E2] rounded-md bg-[#F7F7F5]"
                />
                <div className="flex gap-2">
                  <select
                    value={retCurrency}
                    onChange={(e) => setRetCurrency(e.target.value as CurrencyCode)}
                    className="w-24 px-2 py-2 text-xs font-mono border border-[#E5E5E2] rounded-md bg-[#F7F7F5]"
                  >
                    <option value="INR">INR</option>
                    <option value="USD">USD</option>
                    <option value="EUR">EUR</option>
                    <option value="GBP">GBP</option>
                  </select>
                  <input
                    required
                    type="number"
                    min="0"
                    value={retAmount}
                    onChange={(e) => setRetAmount(e.target.value)}
                    placeholder="Monthly fee"
                    className="flex-1 px-3 py-2 text-xs font-mono border border-[#E5E5E2] rounded-md bg-[#F7F7F5]"
                  />
                </div>
                <input
                  type="number"
                  min="0"
                  max="50"
                  value={retGst}
                  onChange={(e) => setRetGst(e.target.value)}
                  placeholder="GST %"
                  className="px-3 py-2 text-xs font-mono border border-[#E5E5E2] rounded-md bg-[#F7F7F5]"
                />
                <input
                  type="number"
                  min="1"
                  max="28"
                  value={retDay}
                  onChange={(e) => setRetDay(e.target.value)}
                  placeholder="Billing day (1-28)"
                  className="px-3 py-2 text-xs font-mono border border-[#E5E5E2] rounded-md bg-[#F7F7F5]"
                />
              </div>
              <input
                value={retDeliverables}
                onChange={(e) => setRetDeliverables(e.target.value)}
                placeholder="Included deliverables (e.g. 12 Reels, 15 Posts, Monthly Report)"
                className="w-full px-3 py-2 text-xs border border-[#E5E5E2] rounded-md bg-[#F7F7F5]"
              />
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowRetainerForm(false)}
                  className="px-3 py-1.5 text-xs font-semibold text-[#525252]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={busy}
                  className="px-4 py-1.5 rounded-md bg-[#0A0A0A] text-[#FECD04] text-xs font-semibold"
                >
                  Save Retainer
                </button>
              </div>
            </form>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {retainers.length === 0 ? (
              <div className="md:col-span-2 lg:col-span-3 bg-white border border-[#E5E5E2] rounded-xl p-8 text-center text-xs text-[#737373]">
                No retainer plans yet. Add recurring client retainers to automate billing and MRR tracking.
              </div>
            ) : (
              retainers.map((plan) => (
                <div
                  key={plan.id}
                  className="bg-white border border-[#E5E5E2] rounded-xl p-4 flex flex-col justify-between gap-4"
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-[11px] font-mono uppercase tracking-[0.08em] text-[#737373]">
                          {plan.clientName} · {plan.businessUnit}
                        </p>
                        <h3 className="font-display text-sm font-semibold text-[#0A0A0A] mt-0.5">
                          {plan.planName}
                        </h3>
                      </div>
                      <span
                        className={`text-[10px] font-mono uppercase font-semibold ${
                          plan.status === 'active'
                            ? 'text-[#15803D]'
                            : plan.status === 'paused'
                              ? 'text-[#B45309]'
                              : 'text-[#DC2626]'
                        }`}
                      >
                        {plan.status}
                      </span>
                    </div>
                    <p className="font-mono tabular-nums text-lg font-bold text-[#0A0A0A] mt-3">
                      {formatCurrency(plan.monthlyAmount, plan.currency)}
                      <span className="text-[11px] font-normal text-[#737373]">
                        {' '}/mo +{plan.gstPercent}% GST
                      </span>
                    </p>
                    <p className="text-[11px] text-[#525252] mt-1">
                      Next bill: <span className="font-mono">{plan.nextBillDate || `Day ${plan.billingDay}`}</span>
                    </p>
                    {plan.deliverables && (
                      <p className="text-xs text-[#737373] mt-2 line-clamp-2">{plan.deliverables}</p>
                    )}
                  </div>
                  {canEdit && (
                    <div className="flex flex-wrap items-center gap-2 pt-3 border-t border-[#F0F0EC]">
                      <button
                        type="button"
                        disabled={busy || plan.status !== 'active'}
                        onClick={() => void handleGenerateRetainerInvoice(plan)}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md bg-[#FECD04] hover:bg-[#E5B800] text-[11px] font-semibold text-[#0A0A0A] disabled:opacity-50"
                      >
                        <Repeat className="w-3 h-3" />
                        Generate Invoice
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          const nextStatus = plan.status === 'active' ? 'paused' : 'active';
                          void onSaveRetainers(
                            retainers.map((r) => (r.id === plan.id ? { ...r, status: nextStatus } : r))
                          );
                        }}
                        className="px-2.5 py-1.5 rounded-md border border-[#E5E5E2] text-[11px] font-semibold text-[#525252] hover:text-[#0A0A0A]"
                      >
                        {plan.status === 'active' ? 'Pause' : 'Resume'}
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          void onSaveRetainers(retainers.filter((r) => r.id !== plan.id))
                        }
                        aria-label="Remove retainer"
                        className="ml-auto p-1.5 rounded text-[#DC2626] hover:bg-[#FEF2F2]"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* TAB 3: EXPENSES & VENDORS */}
      {tab === 'expenses' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs text-[#525252]">
              Track SaaS, ad spend, production, and freelancer vendor expenses mapped to client P&amp;L.
            </p>
            {canEdit && (
              <button
                type="button"
                onClick={() => setShowExpForm((v) => !v)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-[#FECD04] hover:bg-[#E5B800] text-xs font-semibold text-[#0A0A0A]"
              >
                <Plus className="w-3.5 h-3.5" />
                Log Expense
              </button>
            )}
          </div>

          {showExpForm && (
            <form
              onSubmit={handleSubmitExpense}
              className="bg-white border border-[#E5E5E2] rounded-xl p-4 sm:p-5 space-y-3"
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                <input
                  required
                  value={expTitle}
                  onChange={(e) => setExpTitle(e.target.value)}
                  placeholder="Expense description *"
                  className="px-3 py-2 text-xs border border-[#E5E5E2] rounded-md bg-[#F7F7F5]"
                />
                <input
                  required
                  value={expVendor}
                  onChange={(e) => setExpVendor(e.target.value)}
                  placeholder="Vendor name *"
                  className="px-3 py-2 text-xs border border-[#E5E5E2] rounded-md bg-[#F7F7F5]"
                />
                <select
                  value={expCategory}
                  onChange={(e) => setExpCategory(e.target.value as ExpenseCategory)}
                  className="px-3 py-2 text-xs border border-[#E5E5E2] rounded-md bg-[#F7F7F5]"
                >
                  {Object.entries(EXP_CATEGORY_LABELS).map(([k, v]) => (
                    <option key={k} value={k}>
                      {v}
                    </option>
                  ))}
                </select>
                <div className="flex gap-2">
                  <select
                    value={expCurrency}
                    onChange={(e) => setExpCurrency(e.target.value as CurrencyCode)}
                    className="w-24 px-2 py-2 text-xs font-mono border border-[#E5E5E2] rounded-md bg-[#F7F7F5]"
                  >
                    <option value="INR">INR</option>
                    <option value="USD">USD</option>
                    <option value="EUR">EUR</option>
                    <option value="GBP">GBP</option>
                  </select>
                  <input
                    required
                    type="number"
                    min="0"
                    step="0.01"
                    value={expAmount}
                    onChange={(e) => setExpAmount(e.target.value)}
                    placeholder="Amount *"
                    className="flex-1 px-3 py-2 text-xs font-mono border border-[#E5E5E2] rounded-md bg-[#F7F7F5]"
                  />
                </div>
                <input
                  value={expClientName}
                  onChange={(e) => setExpClientName(e.target.value)}
                  list="finance-clients-list"
                  placeholder="Map to client (optional)"
                  className="px-3 py-2 text-xs border border-[#E5E5E2] rounded-md bg-[#F7F7F5]"
                />
                <label className="flex items-center gap-2 text-xs text-[#0A0A0A] px-2">
                  <input
                    type="checkbox"
                    checked={expBillable}
                    onChange={(e) => setExpBillable(e.target.checked)}
                    className="rounded border-[#E5E5E2]"
                  />
                  Billable to client
                </label>
              </div>
              <input
                value={expNotes}
                onChange={(e) => setExpNotes(e.target.value)}
                placeholder="Receipt / notes"
                className="w-full px-3 py-2 text-xs border border-[#E5E5E2] rounded-md bg-[#F7F7F5]"
              />
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowExpForm(false)}
                  className="px-3 py-1.5 text-xs font-semibold text-[#525252]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={busy}
                  className="px-4 py-1.5 rounded-md bg-[#0A0A0A] text-[#FECD04] text-xs font-semibold"
                >
                  Save Expense
                </button>
              </div>
            </form>
          )}

          <div className="bg-white border border-[#E5E5E2] rounded-xl overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[740px]">
              <thead>
                <tr className="border-b border-[#E5E5E2] text-[10px] font-mono uppercase tracking-[0.12em] text-[#737373]">
                  <th className="py-3 px-4">Date</th>
                  <th className="py-3 px-4">Expense &amp; Vendor</th>
                  <th className="py-3 px-4">Category</th>
                  <th className="py-3 px-4">Client</th>
                  <th className="py-3 px-4 text-right">Amount</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F0F0EC] text-xs">
                {expenses.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-10 text-center text-[#737373]">
                      No expenses recorded yet.
                    </td>
                  </tr>
                ) : (
                  expenses.map((exp) => (
                    <tr key={exp.id} className="hover:bg-[#FAF9F6]">
                      <td className="py-3 px-4 font-mono text-[11px] text-[#525252]">{exp.date}</td>
                      <td className="py-3 px-4">
                        <div className="font-medium text-[#0A0A0A]">{exp.title}</div>
                        <div className="text-[11px] text-[#737373]">
                          {exp.vendor}
                          {exp.billable ? ' · Billable' : ' · Overhead'}
                        </div>
                      </td>
                      <td className="py-3 px-4 text-[#525252]">
                        {EXP_CATEGORY_LABELS[exp.category] ?? exp.category}
                      </td>
                      <td className="py-3 px-4 text-[#525252]">{exp.clientName || 'Agency'}</td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-[#0A0A0A]">
                        {formatCurrency(exp.amount, exp.currency)}
                      </td>
                      <td className="py-3 px-4">
                        {canEdit ? (
                          <select
                            value={exp.status}
                            onChange={(e) =>
                              void onUpdateExpenseStatus(exp, e.target.value as ExpenseStatus)
                            }
                            className="text-[11px] font-mono uppercase bg-transparent border border-[#E5E5E2] rounded px-1.5 py-0.5"
                          >
                            <option value="pending">pending</option>
                            <option value="approved">approved</option>
                            <option value="reimbursed">reimbursed</option>
                          </select>
                        ) : (
                          <span className="font-mono text-[11px] uppercase text-[#525252]">
                            {exp.status}
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-4 text-right">
                        {canEdit && (
                          <button
                            type="button"
                            onClick={() => onDeleteExpense(exp)}
                            aria-label="Delete expense"
                            className="p-1.5 rounded border border-[#E5E5E2] text-[#DC2626] hover:bg-[#FEF2F2]"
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
        </div>
      )}

      {/* TAB 4: REAL-TIME CLIENT & PROJECT P&L */}
      {tab === 'pnl' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="inline-flex rounded-md border border-[#E5E5E2] bg-white overflow-hidden">
              <button
                type="button"
                onClick={() => setPnlMode('client')}
                className={`px-3 py-1.5 text-xs font-semibold ${
                  pnlMode === 'client' ? 'bg-[#0A0A0A] text-[#FECD04]' : 'text-[#525252]'
                }`}
              >
                By Client
              </button>
              <button
                type="button"
                onClick={() => setPnlMode('project')}
                className={`px-3 py-1.5 text-xs font-semibold ${
                  pnlMode === 'project' ? 'bg-[#0A0A0A] text-[#FECD04]' : 'text-[#525252]'
                }`}
              >
                By Project
              </button>
            </div>
            <button
              type="button"
              onClick={() =>
                triggerCsvDownload(
                  `akshar-pnl-${pnlMode}-${todayIso}.csv`,
                  buildProfitLossCsv(pnlRows, pnlMode === 'client' ? 'Client' : 'Project')
                )
              }
              disabled={pnlRows.length === 0}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-[#FECD04] hover:bg-[#E5B800] text-xs font-semibold text-[#0A0A0A] disabled:opacity-50"
            >
              <Download className="w-3.5 h-3.5" />
              Export P&amp;L CSV
            </button>
          </div>

          {pnlChartData.length > 0 && (
            <div className="bg-white border border-[#E5E5E2] rounded-xl p-4 sm:p-5">
              <h2 className="font-display text-sm font-semibold text-[#0A0A0A] mb-4">
                Revenue vs Total Cost vs Net Profit (INR)
              </h2>
              <div className="h-[260px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={pnlChartData} margin={{ top: 8, right: 12, left: 0, bottom: 8 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#EFEFEA" vertical={false} />
                    <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#525252' }} />
                    <YAxis tick={{ fontSize: 11, fill: '#525252' }} />
                    <Tooltip
                      formatter={(value) => formatCurrency(Number(value ?? 0), 'INR')}
                      contentStyle={{
                        borderRadius: '8px',
                        borderColor: '#E5E5E2',
                        fontSize: '12px',
                      }}
                    />
                    <Bar dataKey="Revenue" fill="#0A0A0A" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="Cost" fill="#A3A3A3" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="Profit" fill="#FECD04" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          )}

          <div className="bg-white border border-[#E5E5E2] rounded-xl overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[740px]">
              <thead>
                <tr className="border-b border-[#E5E5E2] text-[10px] font-mono uppercase tracking-[0.12em] text-[#737373]">
                  <th className="py-3 px-4">{pnlMode === 'client' ? 'Client' : 'Project'}</th>
                  <th className="py-3 px-4 text-right">Revenue (INR)</th>
                  <th className="py-3 px-4 text-right">Expenses</th>
                  <th className="py-3 px-4 text-right">Labor Cost</th>
                  <th className="py-3 px-4 text-right">Hours</th>
                  <th className="py-3 px-4 text-right">Net Profit</th>
                  <th className="py-3 px-4 text-right">Margin</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F0F0EC] text-xs font-mono tabular-nums">
                {pnlRows.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-10 text-center font-sans text-[#737373]">
                      Add invoices, expenses, or projects to generate real-time P&amp;L analytics.
                    </td>
                  </tr>
                ) : (
                  pnlRows.map((row) => (
                    <tr key={row.key} className="hover:bg-[#FAF9F6]">
                      <td className="py-3 px-4 font-sans font-medium text-[#0A0A0A]">{row.name}</td>
                      <td className="py-3 px-4 text-right">{formatCurrency(row.revenueInr, 'INR')}</td>
                      <td className="py-3 px-4 text-right text-[#525252]">
                        {formatCurrency(row.expensesInr, 'INR')}
                      </td>
                      <td className="py-3 px-4 text-right text-[#525252]">
                        {formatCurrency(row.laborCostInr, 'INR')}
                      </td>
                      <td className="py-3 px-4 text-right text-[#525252]">{row.hoursLogged}h</td>
                      <td
                        className={`py-3 px-4 text-right font-semibold ${
                          row.netProfitInr >= 0 ? 'text-[#15803D]' : 'text-[#DC2626]'
                        }`}
                      >
                        {formatCurrency(row.netProfitInr, 'INR')}
                      </td>
                      <td className="py-3 px-4 text-right text-[#0A0A0A]">{row.marginPercent}%</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* GST BREAKDOWN, RECORD PAYMENT & PRINTABLE INVOICE MODAL */}
      {selectedInvoice && gstPreview && (
        <div
          className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Invoice GST details"
        >
          <div className="bg-white border border-[#E5E5E2] rounded-xl w-full max-w-xl max-h-[90vh] overflow-y-auto p-5 sm:p-6 space-y-5 akshar-print-area">
            <div className="flex items-start justify-between gap-3 border-b border-[#E5E5E2] pb-4">
              <div>
                <p className="text-[10px] font-mono uppercase tracking-[0.14em] text-[#737373]">
                  Akshar Digital Creative Agency · Tax Invoice
                </p>
                <h2 className="font-display text-lg font-bold text-[#0A0A0A] mt-0.5">
                  {selectedInvoice.invoiceNumber}
                </h2>
                <p className="text-xs text-[#525252] mt-0.5">
                  Billed to <strong>{selectedInvoice.clientName}</strong>
                  {selectedInvoice.clientEmail ? ` (${selectedInvoice.clientEmail})` : ''}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedInvoice(null)}
                aria-label="Close modal"
                className="no-print text-[#737373] hover:text-[#0A0A0A]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs">
              <div>
                <span className="text-[#737373] block">Issue Date</span>
                <span className="font-mono text-[#0A0A0A]">{selectedInvoice.issueDate}</span>
              </div>
              <div>
                <span className="text-[#737373] block">Due Date</span>
                <span className="font-mono text-[#0A0A0A]">{selectedInvoice.dueDate}</span>
              </div>
            </div>

            <div className="no-print flex flex-wrap items-center gap-2 text-xs">
              <label className="text-[#525252]">Supply Type:</label>
              <select
                value={supplyType}
                onChange={(e) =>
                  setSupplyType(e.target.value as 'intra_state' | 'inter_state' | 'export')
                }
                className="px-2 py-1 border border-[#E5E5E2] rounded bg-[#F7F7F5]"
              >
                <option value="intra_state">Intra-State (CGST + SGST)</option>
                <option value="inter_state">Inter-State (IGST)</option>
                <option value="export">Export (0% Zero-Rated)</option>
              </select>
              <label className="text-[#525252] ml-2">GST %:</label>
              <input
                type="number"
                min="0"
                max="50"
                value={gstRate}
                onChange={(e) => setGstRate(Number(e.target.value) || 0)}
                className="w-16 px-2 py-1 font-mono border border-[#E5E5E2] rounded bg-[#F7F7F5]"
              />
            </div>

            <div className="border border-[#E5E5E2] rounded-lg divide-y divide-[#F0F0EC] text-xs font-mono tabular-nums">
              <div className="flex justify-between p-3">
                <span className="font-sans text-[#525252]">Taxable Value</span>
                <span>{formatCurrency(gstPreview.baseAmount, selectedInvoice.currency)}</span>
              </div>
              {supplyType === 'intra_state' && (
                <>
                  <div className="flex justify-between p-3">
                    <span className="font-sans text-[#525252]">CGST ({gstRate / 2}%)</span>
                    <span>{formatCurrency(gstPreview.cgst, selectedInvoice.currency)}</span>
                  </div>
                  <div className="flex justify-between p-3">
                    <span className="font-sans text-[#525252]">SGST ({gstRate / 2}%)</span>
                    <span>{formatCurrency(gstPreview.sgst, selectedInvoice.currency)}</span>
                  </div>
                </>
              )}
              {supplyType === 'inter_state' && (
                <div className="flex justify-between p-3">
                  <span className="font-sans text-[#525252]">IGST ({gstRate}%)</span>
                  <span>{formatCurrency(gstPreview.igst, selectedInvoice.currency)}</span>
                </div>
              )}
              <div className="flex justify-between p-3 bg-[#F7F7F5] font-bold text-[#0A0A0A]">
                <span className="font-sans">Total Amount</span>
                <span>{formatCurrency(selectedInvoice.amount, selectedInvoice.currency)}</span>
              </div>
              <div className="flex justify-between p-3 text-[#15803D]">
                <span className="font-sans">Amount Paid</span>
                <span>
                  {formatCurrency(
                    selectedInvoice.status === 'paid'
                      ? selectedInvoice.amount
                      : selectedInvoice.amountPaid || 0,
                    selectedInvoice.currency
                  )}
                </span>
              </div>
            </div>

            {selectedInvoice.notes && (
              <p className="text-xs text-[#525252] bg-[#FAF9F6] border border-[#E5E5E2] rounded-md p-3">
                {selectedInvoice.notes}
              </p>
            )}

            {canEdit && !isLockedInvoice(selectedInvoice) && (
              <div className="no-print flex flex-wrap items-center gap-2 pt-2 border-t border-[#E5E5E2]">
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={paymentInput}
                  onChange={(e) => setPaymentInput(e.target.value)}
                  placeholder="Record payment amount"
                  className="flex-1 min-w-[160px] px-3 py-2 text-xs font-mono border border-[#E5E5E2] rounded-md bg-[#F7F7F5]"
                />
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void handleRecordPayment(selectedInvoice)}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-md bg-[#0A0A0A] text-[#FECD04] text-xs font-semibold"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  Record Payment
                </button>
              </div>
            )}

            <div className="no-print flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-md border border-[#E5E5E2] text-xs font-semibold text-[#0A0A0A] hover:bg-[#F7F7F5]"
              >
                <Printer className="w-3.5 h-3.5" />
                Print / Save PDF
              </button>
              <button
                type="button"
                onClick={() => setSelectedInvoice(null)}
                className="px-3 py-2 rounded-md bg-[#F7F7F5] text-xs font-semibold text-[#0A0A0A]"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
