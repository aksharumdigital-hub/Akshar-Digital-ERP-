import { useMemo, useState, type FormEvent } from 'react';
import {
  FileText,
  Plus,
  Printer,
  Receipt,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { formatCurrency } from '../lib/domain';
import {
  calculateQuotationTotals,
  generateNextOrderNumber,
} from '../lib/erpCore';
import type {
  CurrencyCode,
  Lead,
  OrderLineItem,
  SalesOrder,
  SalesOrderStatus,
} from '../types/crm';

interface ProposalsModuleProps {
  salesOrders: SalesOrder[];
  leads: Lead[];
  canEdit: boolean;
  onCreateOrder: (
    data: Omit<SalesOrder, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>
  ) => Promise<void>;
  onUpdateOrderStatus: (order: SalesOrder, status: SalesOrderStatus) => Promise<void>;
  onDeleteOrder: (order: SalesOrder) => void;
  onConvertToInvoice: (order: SalesOrder) => Promise<void>;
  onOnboardClient: (order: SalesOrder) => Promise<void>;
}

const STATUS_STYLE: Record<SalesOrderStatus, string> = {
  draft: 'text-[#525252]',
  sent: 'text-[#1D4ED8]',
  confirmed: 'text-[#15803D]',
  invoiced: 'text-[#0A0A0A]',
  cancelled: 'text-[#DC2626]',
};

export function ProposalsModule({
  salesOrders,
  leads,
  canEdit,
  onCreateOrder,
  onUpdateOrderStatus,
  onDeleteOrder,
  onConvertToInvoice,
  onOnboardClient,
}: ProposalsModuleProps) {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | SalesOrderStatus>('all');
  const [modalOpen, setModalOpen] = useState(false);
  const [printOrder, setPrintOrder] = useState<SalesOrder | null>(null);
  const [saving, setSaving] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  const [leadId, setLeadId] = useState('');
  const [clientName, setClientName] = useState('');
  const [clientEmail, setClientEmail] = useState('');
  const [currency, setCurrency] = useState<CurrencyCode>('INR');
  const [discountPercent, setDiscountPercent] = useState(0);
  const [taxPercent, setTaxPercent] = useState(18);
  const [validUntil, setValidUntil] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() + 14);
    return d.toISOString().slice(0, 10);
  });
  const [notes, setNotes] = useState('');
  const [lineItems, setLineItems] = useState<OrderLineItem[]>([
    { id: 'ln-1', description: 'Creative Strategy & Retainer', quantity: 1, unitPrice: 50000 },
  ]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return salesOrders.filter((o) => {
      if (statusFilter !== 'all' && o.status !== statusFilter) return false;
      if (!q) return true;
      return `${o.orderNumber} ${o.clientName} ${o.clientEmail}`.toLowerCase().includes(q);
    });
  }, [salesOrders, search, statusFilter]);

  const liveTotals = useMemo(
    () => calculateQuotationTotals({ lineItems, discountPercent, taxPercent }),
    [lineItems, discountPercent, taxPercent]
  );

  const handleSelectLead = (id: string) => {
    setLeadId(id);
    const l = leads.find((item) => item.id === id);
    if (l) {
      setClientName(l.company || l.title);
      setClientEmail(l.contactEmail || '');
      if (l.expectedRevenue > 0) {
        setLineItems([
          {
            id: 'ln-1',
            description: l.serviceType || l.title,
            quantity: 1,
            unitPrice: l.expectedRevenue,
          },
        ]);
      }
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);
    const cleanName = clientName.trim();
    if (!cleanName) {
      setFormError('Client name is required.');
      return;
    }
    const cleanLines = lineItems
      .map((l, i) => ({
        id: l.id || `ln-${i + 1}`,
        description: l.description.trim(),
        quantity: Number(l.quantity) || 1,
        unitPrice: Number(l.unitPrice) || 0,
      }))
      .filter((l) => l.description.length > 0);
    if (cleanLines.length === 0) {
      setFormError('Add at least one line item.');
      return;
    }

    const totals = calculateQuotationTotals({
      lineItems: cleanLines,
      discountPercent,
      taxPercent,
    });

    setSaving(true);
    try {
      await onCreateOrder({
        orderNumber: generateNextOrderNumber(salesOrders),
        leadId: leadId || '',
        clientName: cleanName,
        clientEmail: clientEmail.trim().toLowerCase(),
        status: 'draft',
        currency,
        subtotal: totals.subtotal,
        discountPercent: Math.max(0, Math.min(100, discountPercent)),
        taxPercent: Math.max(0, Math.min(50, taxPercent)),
        total: totals.total,
        lineItems: cleanLines,
        validUntil,
        driveFileId: '',
        notes: notes.trim(),
      });
      setModalOpen(false);
      setLeadId('');
      setClientName('');
      setClientEmail('');
      setNotes('');
      setDiscountPercent(0);
      setLineItems([{ id: 'ln-1', description: 'Creative Retainer Package', quantity: 1, unitPrice: 50000 }]);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Could not save proposal.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-[#0A0A0A]">
            Proposals &amp; Quotations
          </h1>
          <p className="mt-1 text-sm text-[#525252]">
            Build multi-currency quotes with GST/tax breakdown, print PDF proposals, convert to invoices, or auto-onboard clients.
          </p>
        </div>
        {canEdit && (
          <button
            type="button"
            onClick={() => {
              setFormError(null);
              setModalOpen(true);
            }}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-[#0A0A0A] bg-[#FECD04] hover:bg-[#E5B800] rounded-md whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            New Proposal
          </button>
        )}
      </div>

      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1 max-w-sm">
          <Search className="w-4 h-4 text-[#666666] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search quote number or client..."
            className="w-full pl-9 pr-3 py-2 text-sm bg-white border border-[#E5E5E2] rounded-md focus:outline-none focus:ring-2 focus:ring-[#FECD04]/45"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as 'all' | SalesOrderStatus)}
          className="px-3 py-2 text-sm bg-white border border-[#E5E5E2] rounded-md"
        >
          <option value="all">All statuses</option>
          <option value="draft">Draft</option>
          <option value="sent">Sent</option>
          <option value="confirmed">Confirmed</option>
          <option value="invoiced">Invoiced</option>
          <option value="cancelled">Cancelled</option>
        </select>
      </div>

      {filtered.length === 0 ? (
        <div className="bg-white border border-[#E5E5E2] rounded-lg py-14 px-6 text-center">
          <FileText className="w-7 h-7 text-[#666666] mx-auto mb-2" />
          <h2 className="text-base font-semibold text-[#0A0A0A]">No proposals yet</h2>
          <p className="mt-1 text-sm text-[#666666]">
            Create a branded quotation from any CRM lead or start fresh.
          </p>
        </div>
      ) : (
        <div className="bg-white border border-[#E5E5E2] rounded-lg overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[880px] text-sm">
            <thead>
              <tr className="border-b border-[#E5E5E2] text-xs font-medium text-[#666666]">
                <th className="py-3 px-4">Quote #</th>
                <th className="py-3 px-4">Client</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4">Valid Until</th>
                <th className="py-3 px-4 text-right">Subtotal</th>
                <th className="py-3 px-4 text-right">Tax</th>
                <th className="py-3 px-4 text-right">Total</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E5E5E2]">
              {filtered.map((order) => {
                const locked = order.status === 'invoiced' || order.status === 'cancelled';
                return (
                  <tr key={order.id} className="hover:bg-[#F7F7F5]">
                    <td className="py-3 px-4 font-mono text-xs font-semibold text-[#0A0A0A]">
                      {order.orderNumber}
                    </td>
                    <td className="py-3 px-4">
                      <p className="font-medium text-[#0A0A0A]">{order.clientName}</p>
                      <p className="text-xs text-[#666666]">{order.clientEmail || '—'}</p>
                    </td>
                    <td className="py-3 px-4">
                      {canEdit && !locked ? (
                        <select
                          aria-label={`Status for ${order.orderNumber}`}
                          value={order.status}
                          onChange={(e) =>
                            void onUpdateOrderStatus(order, e.target.value as SalesOrderStatus)
                          }
                          className={`text-xs font-semibold bg-transparent border border-[#E5E5E2] rounded px-2 py-1 capitalize ${STATUS_STYLE[order.status]}`}
                        >
                          <option value="draft">Draft</option>
                          <option value="sent">Sent</option>
                          <option value="confirmed">Confirmed</option>
                          <option value="cancelled">Cancelled</option>
                        </select>
                      ) : (
                        <span className={`text-xs font-semibold capitalize ${STATUS_STYLE[order.status]}`}>
                          {order.status}
                        </span>
                      )}
                    </td>
                    <td className="py-3 px-4 font-mono text-xs text-[#525866] tabular-nums">
                      {order.validUntil || '—'}
                    </td>
                    <td className="py-3 px-4 text-right font-mono text-xs tabular-nums text-[#525866]">
                      {formatCurrency(order.subtotal, order.currency)}
                    </td>
                    <td className="py-3 px-4 text-right font-mono text-xs tabular-nums text-[#525866]">
                      {order.taxPercent}%
                    </td>
                    <td className="py-3 px-4 text-right font-mono text-xs font-semibold tabular-nums text-[#0A0A0A]">
                      {formatCurrency(order.total, order.currency)}
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => setPrintOrder(order)}
                          title="Print / PDF Preview"
                          className="p-1.5 text-[#525252] hover:text-[#0A0A0A] rounded"
                        >
                          <Printer className="w-3.5 h-3.5" />
                        </button>
                        {canEdit && order.status !== 'invoiced' && order.status !== 'cancelled' && (
                          <>
                            <button
                              type="button"
                              disabled={busyId === order.id}
                              onClick={async () => {
                                setBusyId(order.id);
                                try {
                                  await onConvertToInvoice(order);
                                } finally {
                                  setBusyId(null);
                                }
                              }}
                              className="inline-flex items-center gap-1 px-2 py-1 text-xs font-semibold text-[#0A0A0A] bg-[#FECD04] hover:bg-[#E5B800] rounded disabled:opacity-60"
                            >
                              <Receipt className="w-3 h-3" />
                              Invoice
                            </button>
                            <button
                              type="button"
                              disabled={busyId === order.id}
                              onClick={async () => {
                                setBusyId(order.id);
                                try {
                                  await onOnboardClient(order);
                                } finally {
                                  setBusyId(null);
                                }
                              }}
                              className="px-2 py-1 text-xs font-medium text-[#0A0A0A] bg-white border border-[#E5E5E2] hover:border-[#0A0A0A] rounded disabled:opacity-60"
                            >
                              Onboard
                            </button>
                          </>
                        )}
                        {canEdit && (
                          <button
                            type="button"
                            onClick={() => onDeleteOrder(order)}
                            aria-label={`Delete ${order.orderNumber}`}
                            className="p-1.5 text-[#666666] hover:text-[#DC2626] rounded"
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

      {/* Create Proposal Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 overflow-y-auto">
          <div className="bg-white border border-[#E5E5E2] rounded-xl w-full max-w-2xl max-h-[90vh] overflow-y-auto p-6">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-semibold text-[#0A0A0A]">Create Proposal / Quotation</h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-1.5 text-[#525252] hover:text-[#0A0A0A]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSubmit} className="space-y-4">
              {formError && (
                <p className="text-xs text-[#B91C1C] bg-[#FEF2F2] border border-[#FECACA] rounded px-3 py-2">
                  {formError}
                </p>
              )}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="text-xs font-medium text-[#525252] sm:col-span-2">
                  Link CRM Lead / Opportunity (optional)
                  <select
                    value={leadId}
                    onChange={(e) => handleSelectLead(e.target.value)}
                    className="mt-1 w-full px-3 py-2 text-sm border border-[#E5E5E2] rounded-md bg-white text-[#0A0A0A]"
                  >
                    <option value="">Standalone quotation</option>
                    {leads.map((l) => (
                      <option key={l.id} value={l.id}>
                        {l.company} — {l.title}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="text-xs font-medium text-[#525252]">
                  Client name *
                  <input
                    required
                    value={clientName}
                    onChange={(e) => setClientName(e.target.value)}
                    className="mt-1 w-full px-3 py-2 text-sm border border-[#E5E5E2] rounded-md text-[#0A0A0A]"
                  />
                </label>
                <label className="text-xs font-medium text-[#525252]">
                  Client email
                  <input
                    type="email"
                    value={clientEmail}
                    onChange={(e) => setClientEmail(e.target.value)}
                    className="mt-1 w-full px-3 py-2 text-sm border border-[#E5E5E2] rounded-md text-[#0A0A0A]"
                  />
                </label>
                <label className="text-xs font-medium text-[#525252]">
                  Currency
                  <select
                    value={currency}
                    onChange={(e) => setCurrency(e.target.value as CurrencyCode)}
                    className="mt-1 w-full px-3 py-2 text-sm border border-[#E5E5E2] rounded-md bg-white text-[#0A0A0A]"
                  >
                    <option value="INR">INR (₹)</option>
                    <option value="USD">USD ($)</option>
                    <option value="EUR">EUR (€)</option>
                    <option value="GBP">GBP (£)</option>
                  </select>
                </label>
                <label className="text-xs font-medium text-[#525252]">
                  Valid until
                  <input
                    type="date"
                    value={validUntil}
                    onChange={(e) => setValidUntil(e.target.value)}
                    className="mt-1 w-full px-3 py-2 text-sm border border-[#E5E5E2] rounded-md text-[#0A0A0A]"
                  />
                </label>
              </div>

              <div>
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-semibold text-[#0A0A0A]">Line Items</span>
                  <button
                    type="button"
                    onClick={() =>
                      setLineItems((prev) => [
                        ...prev,
                        { id: `ln-${Date.now()}`, description: '', quantity: 1, unitPrice: 0 },
                      ])
                    }
                    className="text-xs font-medium text-[#0A0A0A] underline"
                  >
                    + Add line
                  </button>
                </div>
                <div className="space-y-2">
                  {lineItems.map((line, idx) => (
                    <div key={line.id} className="grid grid-cols-12 gap-2 items-center">
                      <input
                        placeholder="Service or deliverable"
                        value={line.description}
                        onChange={(e) =>
                          setLineItems((prev) =>
                            prev.map((it, i) => (i === idx ? { ...it, description: e.target.value } : it))
                          )
                        }
                        className="col-span-6 px-2.5 py-1.5 text-sm border border-[#E5E5E2] rounded-md"
                      />
                      <input
                        type="number"
                        min="0.01"
                        step="0.01"
                        value={line.quantity}
                        onChange={(e) =>
                          setLineItems((prev) =>
                            prev.map((it, i) =>
                              i === idx ? { ...it, quantity: Number(e.target.value) } : it
                            )
                          )
                        }
                        className="col-span-2 px-2 py-1.5 text-sm font-mono border border-[#E5E5E2] rounded-md"
                      />
                      <input
                        type="number"
                        min="0"
                        value={line.unitPrice}
                        onChange={(e) =>
                          setLineItems((prev) =>
                            prev.map((it, i) =>
                              i === idx ? { ...it, unitPrice: Number(e.target.value) } : it
                            )
                          )
                        }
                        className="col-span-3 px-2 py-1.5 text-sm font-mono border border-[#E5E5E2] rounded-md"
                      />
                      <button
                        type="button"
                        disabled={lineItems.length <= 1}
                        onClick={() => setLineItems((prev) => prev.filter((_, i) => i !== idx))}
                        className="col-span-1 flex justify-center text-[#666666] hover:text-[#DC2626] disabled:opacity-30"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2 border-t border-[#E5E5E2]">
                <label className="text-xs font-medium text-[#525252]">
                  Discount (%)
                  <input
                    type="number"
                    min="0"
                    max="100"
                    value={discountPercent}
                    onChange={(e) => setDiscountPercent(Number(e.target.value))}
                    className="mt-1 w-full px-2.5 py-1.5 text-sm font-mono border border-[#E5E5E2] rounded-md"
                  />
                </label>
                <label className="text-xs font-medium text-[#525252]">
                  GST / Tax (%)
                  <input
                    type="number"
                    min="0"
                    max="50"
                    value={taxPercent}
                    onChange={(e) => setTaxPercent(Number(e.target.value))}
                    className="mt-1 w-full px-2.5 py-1.5 text-sm font-mono border border-[#E5E5E2] rounded-md"
                  />
                </label>
                <div className="flex flex-col justify-end">
                  <span className="text-[11px] text-[#666666]">Tax amount</span>
                  <span className="font-mono text-sm text-[#0A0A0A] tabular-nums">
                    {formatCurrency(liveTotals.taxAmount, currency)}
                  </span>
                </div>
                <div className="flex flex-col justify-end text-right">
                  <span className="text-[11px] text-[#666666]">Grand Total</span>
                  <span className="font-mono text-base font-semibold text-[#0A0A0A] tabular-nums">
                    {formatCurrency(liveTotals.total, currency)}
                  </span>
                </div>
              </div>

              <label className="block text-xs font-medium text-[#525252]">
                Scope &amp; Payment Terms
                <textarea
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="50% advance on kick-off, 50% upon delivery. Revisions limited to 2 rounds."
                  className="mt-1 w-full px-3 py-2 text-sm border border-[#E5E5E2] rounded-md text-[#0A0A0A]"
                />
              </label>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 text-xs font-medium text-[#525252] hover:text-[#0A0A0A]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-4 py-2 text-xs font-semibold text-[#0A0A0A] bg-[#FECD04] hover:bg-[#E5B800] rounded-md disabled:opacity-60"
                >
                  {saving ? 'Saving...' : 'Save Proposal'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Printable Proposal Preview */}
      {printOrder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 overflow-y-auto">
          <div className="akshar-print-area bg-white rounded-xl w-full max-w-2xl p-8 border border-[#E5E5E2] space-y-6">
            <div className="flex items-start justify-between gap-4 border-b border-[#E5E5E2] pb-4">
              <div>
                <h2 className="text-xl font-semibold text-[#0A0A0A]">Akshar Digital Creative Agency</h2>
                <p className="text-xs text-[#666666]">Proposal / Quotation · {printOrder.orderNumber}</p>
              </div>
              <div className="flex items-center gap-2 no-print">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-[#FECD04] text-[#0A0A0A] rounded-md"
                >
                  <Printer className="w-3.5 h-3.5" /> Print / PDF
                </button>
                <button
                  type="button"
                  onClick={() => setPrintOrder(null)}
                  className="p-1.5 text-[#525252] hover:text-[#0A0A0A]"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4 text-sm">
              <div>
                <p className="text-xs text-[#666666]">Prepared for</p>
                <p className="font-semibold text-[#0A0A0A]">{printOrder.clientName}</p>
                <p className="text-xs text-[#525252]">{printOrder.clientEmail}</p>
              </div>
              <div className="text-right">
                <p className="text-xs text-[#666666]">Valid until</p>
                <p className="font-mono text-sm text-[#0A0A0A]">{printOrder.validUntil || '—'}</p>
                <p className="text-xs text-[#666666] capitalize mt-1">Status: {printOrder.status}</p>
              </div>
            </div>
            <table className="w-full text-sm border-collapse">
              <thead>
                <tr className="border-b border-[#E5E5E2] text-xs text-[#666666]">
                  <th className="py-2 text-left">Description</th>
                  <th className="py-2 text-right">Qty</th>
                  <th className="py-2 text-right">Rate</th>
                  <th className="py-2 text-right">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EFEFEA]">
                {printOrder.lineItems.map((ln) => (
                  <tr key={ln.id}>
                    <td className="py-2.5 text-[#0A0A0A]">{ln.description}</td>
                    <td className="py-2.5 text-right font-mono tabular-nums">{ln.quantity}</td>
                    <td className="py-2.5 text-right font-mono tabular-nums">
                      {formatCurrency(ln.unitPrice, printOrder.currency)}
                    </td>
                    <td className="py-2.5 text-right font-mono tabular-nums">
                      {formatCurrency(ln.quantity * ln.unitPrice, printOrder.currency)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            <div className="border-t border-[#E5E5E2] pt-3 space-y-1 text-right text-sm font-mono tabular-nums">
              <p className="text-[#525252]">Subtotal: {formatCurrency(printOrder.subtotal, printOrder.currency)}</p>
              {printOrder.discountPercent > 0 && (
                <p className="text-[#525252]">Discount: {printOrder.discountPercent}%</p>
              )}
              <p className="text-[#525252]">GST / Tax: {printOrder.taxPercent}%</p>
              <p className="text-base font-semibold text-[#0A0A0A]">
                Total: {formatCurrency(printOrder.total, printOrder.currency)}
              </p>
            </div>
            {printOrder.notes && (
              <div className="pt-3 border-t border-[#E5E5E2] text-xs text-[#525252] whitespace-pre-wrap">
                {printOrder.notes}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
