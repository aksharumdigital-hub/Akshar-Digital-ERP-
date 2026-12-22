import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { FolderKanban, FolderPlus, Plus, Receipt, Search, Trash2, X } from 'lucide-react';
import {
  calculateOrderTotals,
  formatCurrency,
  generateNextOrderNumber,
  isTerminalOrderStatus,
} from '../lib/domain';
import { salesOrderInputSchema } from '../lib/validation';
import type {
  CurrencyCode,
  Lead,
  OrderLineItem,
  SalesOrder,
  SalesOrderStatus,
} from '../types/crm';

interface SalesModuleProps {
  orders: SalesOrder[];
  leads: Lead[];
  prefillLead: Lead | null;
  onClearPrefill: () => void;
  onCreateOrder: (
    data: Pick<
      SalesOrder,
      | 'orderNumber'
      | 'leadId'
      | 'clientName'
      | 'clientEmail'
      | 'currency'
      | 'discountPercent'
      | 'taxPercent'
      | 'lineItems'
      | 'validUntil'
      | 'notes'
    >
  ) => Promise<void>;
  onUpdateStatus: (order: SalesOrder, status: SalesOrderStatus) => Promise<void>;
  onExportToDrive: (order: SalesOrder) => void;
  onDeleteOrder: (order: SalesOrder) => void;
  onCreateInvoiceForOrder: (order: SalesOrder) => void;
  onStartProjectForOrder: (order: SalesOrder) => void;
}

const STATUS_TABS: { id: 'all' | SalesOrderStatus; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'draft', label: 'Draft' },
  { id: 'sent', label: 'Sent' },
  { id: 'confirmed', label: 'Confirmed' },
  { id: 'invoiced', label: 'Invoiced' },
  { id: 'cancelled', label: 'Cancelled' },
];

const STATUS_STYLES: Record<SalesOrderStatus, string> = {
  draft: 'text-[#525866]',
  sent: 'text-[#0284C7]',
  confirmed: 'text-[#8A6D00]',
  invoiced: 'text-[#16A34A]',
  cancelled: 'text-[#DC2626]',
};

function makeEmptyLine(): OrderLineItem {
  return {
    id: `li-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    description: '',
    quantity: 1,
    unitPrice: 1500,
  };
}

export function SalesModule({
  orders,
  leads,
  prefillLead,
  onClearPrefill,
  onCreateOrder,
  onUpdateStatus,
  onExportToDrive,
  onDeleteOrder,
  onCreateInvoiceForOrder,
  onStartProjectForOrder,
}: SalesModuleProps) {
  const [statusFilter, setStatusFilter] = useState<'all' | SalesOrderStatus>('all');
  const [search, setSearch] = useState('');
  const [showBuilder, setShowBuilder] = useState(false);

  const [leadId, setLeadId] = useState('');
  const [clientName, setClientName] = useState('');
  const [clientEmail, setClientEmail] = useState('');
  const [currency, setCurrency] = useState<CurrencyCode>('USD');
  const [discountPercent, setDiscountPercent] = useState('0');
  const [taxPercent, setTaxPercent] = useState('18');
  const [validUntil, setValidUntil] = useState(() => {
    const d = new Date(Date.now() + 14 * 24 * 60 * 60 * 1000);
    return d.toISOString().slice(0, 10);
  });
  const [notes, setNotes] = useState('');
  const [lineItems, setLineItems] = useState<OrderLineItem[]>([makeEmptyLine()]);
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!prefillLead) return;
    setLeadId(prefillLead.id);
    setClientName(prefillLead.company);
    setClientEmail(prefillLead.contactEmail);
    setCurrency('USD');
    setDiscountPercent('0');
    setTaxPercent('18');
    setLineItems([
      {
        id: `li-${Date.now()}`,
        description: prefillLead.serviceType || prefillLead.title,
        quantity: 1,
        unitPrice: prefillLead.expectedRevenue > 0 ? prefillLead.expectedRevenue : 2500,
      },
    ]);
    setNotes(prefillLead.notes || '');
    setFormError(null);
    setShowBuilder(true);
    onClearPrefill();
  }, [prefillLead, onClearPrefill]);

  const filteredOrders = useMemo(() => {
    const q = search.trim().toLowerCase();
    return orders.filter((order) => {
      if (statusFilter !== 'all' && order.status !== statusFilter) return false;
      if (!q) return true;
      return (
        order.orderNumber.toLowerCase().includes(q) ||
        order.clientName.toLowerCase().includes(q) ||
        order.clientEmail.toLowerCase().includes(q)
      );
    });
  }, [orders, statusFilter, search]);

  const totalsPreview = useMemo(
    () => calculateOrderTotals(lineItems, Number(discountPercent), Number(taxPercent)),
    [lineItems, discountPercent, taxPercent]
  );

  const openBlankBuilder = () => {
    setLeadId('');
    setClientName('');
    setClientEmail('');
    setCurrency('USD');
    setDiscountPercent('0');
    setTaxPercent('18');
    setLineItems([makeEmptyLine()]);
    setNotes('');
    setFormError(null);
    setShowBuilder(true);
  };

  const handleCreate = async (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);
    const parsed = salesOrderInputSchema.safeParse({
      leadId,
      clientName,
      clientEmail,
      currency,
      discountPercent: Number(discountPercent),
      taxPercent: Number(taxPercent),
      lineItems: lineItems.map((item) => ({
        ...item,
        quantity: Number(item.quantity),
        unitPrice: Number(item.unitPrice),
      })),
      validUntil,
      notes,
    });
    if (!parsed.success) {
      setFormError(parsed.error.issues[0]?.message || 'Please check quotation fields.');
      return;
    }

    setSaving(true);
    try {
      const orderNumber = generateNextOrderNumber(orders);
      await onCreateOrder({
        orderNumber,
        ...parsed.data,
      });
      setShowBuilder(false);
    } finally {
      setSaving(false);
    }
  };

  const totalConfirmed = orders
    .filter((o) => o.status === 'confirmed' || o.status === 'invoiced')
    .reduce((sum, o) => sum + o.total, 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight text-[#0A0A0A]">
            Sales & Quotations
          </h1>
          <p className="mt-1 text-sm text-[#687080] tabular-nums">
            {orders.length} orders · {formatCurrency(totalConfirmed, 'USD')} confirmed & invoiced
          </p>
        </div>
        <button
          type="button"
          onClick={openBlankBuilder}
          className="inline-flex items-center justify-center gap-2 px-4 py-2 text-sm font-medium text-white bg-[#0A0A0A] hover:bg-[#222222] rounded-md transition-colors whitespace-nowrap"
        >
          <Plus className="w-4 h-4" />
          New quotation
        </button>
      </div>

      {/* Filters */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 bg-white border border-[#E5E5E2] rounded-lg p-3">
        <div className="flex items-center gap-1 overflow-x-auto pb-1 lg:pb-0">
          {STATUS_TABS.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setStatusFilter(tab.id)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                statusFilter === tab.id
                  ? 'bg-[#FFF8D6] text-[#0A0A0A]'
                  : 'text-[#525866] hover:text-[#0A0A0A] hover:bg-[#F7F7F5]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="relative w-full lg:w-64">
          <Search className="w-4 h-4 text-[#687080] absolute left-3 top-1/2 -translate-y-1/2" aria-hidden="true" />
          <label htmlFor="sales-search" className="sr-only">
            Search quotations
          </label>
          <input
            id="sales-search"
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search order # or client..."
            className="w-full pl-9 pr-3 py-1.5 text-sm border border-[#D0D5DD] rounded-md focus:outline-none focus:ring-2 focus:ring-[#FECD04]/45 focus:border-[#0A0A0A]"
          />
        </div>
      </div>

      {/* Table or Empty State */}
      {orders.length === 0 ? (
        <div className="bg-white border border-[#E5E5E2] rounded-lg py-16 px-6 text-center">
          <h2 className="text-base font-semibold text-[#0A0A0A]">No quotations created yet</h2>
          <p className="mt-1.5 text-sm text-[#687080] max-w-md mx-auto">
            Build agency proposals with line items, discounts, and tax totals, confirm them into Sales Orders, and save copies to Google Drive.
          </p>
          <button
            type="button"
            onClick={openBlankBuilder}
            className="mt-5 inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-[#0A0A0A] hover:bg-[#222222] rounded-md"
          >
            <Plus className="w-4 h-4" />
            Create first quotation
          </button>
        </div>
      ) : (
        <div className="bg-white border border-[#E5E5E2] rounded-lg overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[820px]">
            <thead>
              <tr className="border-b border-[#E5E5E2] text-xs font-medium text-[#687080]">
                <th className="py-3 px-4">Order</th>
                <th className="py-3 px-4">Client</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4">Valid Until</th>
                <th className="py-3 px-4 text-right">Items</th>
                <th className="py-3 px-4 text-right">Total</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E5E5E2] text-sm">
              {filteredOrders.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-[#687080]">
                    No orders match your current filter.
                  </td>
                </tr>
              ) : (
                filteredOrders.map((order) => {
                  const locked = isTerminalOrderStatus(order.status);
                  return (
                    <tr key={order.id} className="hover:bg-[#F7F7F5] transition-colors">
                      <td className="py-3 px-4 font-mono text-xs font-medium text-[#0A0A0A] tabular-nums">
                        {order.orderNumber}
                      </td>
                      <td className="py-3 px-4">
                        <p className="font-medium text-[#0A0A0A]">{order.clientName}</p>
                        {order.clientEmail && (
                          <p className="text-xs text-[#687080]">{order.clientEmail}</p>
                        )}
                      </td>
                      <td className="py-3 px-4">
                        {locked ? (
                          <span className={`text-xs font-semibold ${STATUS_STYLES[order.status]}`}>
                            {order.status.charAt(0).toUpperCase() + order.status.slice(1)} (locked)
                          </span>
                        ) : (
                          <select
                            aria-label={`Status for ${order.orderNumber}`}
                            value={order.status}
                            onChange={(e) => void onUpdateStatus(order, e.target.value as SalesOrderStatus)}
                            className={`text-xs font-semibold bg-transparent border border-[#E5E5E2] rounded px-2 py-1 ${STATUS_STYLES[order.status]}`}
                          >
                            <option value="draft">Draft</option>
                            <option value="sent">Sent</option>
                            <option value="confirmed">Confirmed</option>
                            <option value="invoiced">Invoiced</option>
                            <option value="cancelled">Cancelled</option>
                          </select>
                        )}
                      </td>
                      <td className="py-3 px-4 font-mono text-xs text-[#525866] tabular-nums">
                        {order.validUntil || '—'}
                      </td>
                      <td className="py-3 px-4 text-right font-mono text-xs text-[#525866] tabular-nums">
                        {order.lineItems.length}
                      </td>
                      <td className="py-3 px-4 text-right font-mono font-semibold text-[#0A0A0A] tabular-nums">
                        {formatCurrency(order.total, order.currency)}
                      </td>
                      <td className="py-3 px-4 text-right">
                        <div className="inline-flex items-center gap-1">
                          {order.status !== 'cancelled' && (
                            <>
                              <button
                                type="button"
                                onClick={() => onCreateInvoiceForOrder(order)}
                                title="Create invoice from order"
                                aria-label={`Create invoice for ${order.orderNumber}`}
                                className="inline-flex items-center gap-1 px-2 py-1.5 text-xs font-medium text-[#0A0A0A] bg-[#FFF8D6] hover:bg-[#FECD04]/60 rounded transition-colors whitespace-nowrap"
                              >
                                <Receipt className="w-3.5 h-3.5" />
                                Invoice
                              </button>
                              <button
                                type="button"
                                onClick={() => onStartProjectForOrder(order)}
                                title="Start delivery project"
                                aria-label={`Start project for ${order.orderNumber}`}
                                className="inline-flex items-center gap-1 px-2 py-1.5 text-xs font-medium text-[#525866] hover:text-[#0A0A0A] hover:bg-[#F2F4F7] rounded transition-colors whitespace-nowrap"
                              >
                                <FolderKanban className="w-3.5 h-3.5" />
                                Project
                              </button>
                            </>
                          )}
                          <button
                            type="button"
                            onClick={() => onExportToDrive(order)}
                            title={order.driveFileId ? 'Saved to Google Drive' : 'Save quotation to Google Drive'}
                            aria-label={`Save ${order.orderNumber} to Google Drive`}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-[#525866] hover:text-[#0A0A0A] hover:bg-[#FFF8D6] rounded transition-colors whitespace-nowrap"
                          >
                            <FolderPlus className="w-3.5 h-3.5" />
                            {order.driveFileId ? 'Re-save' : 'Drive'}
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeleteOrder(order)}
                            aria-label={`Delete order ${order.orderNumber}`}
                            className="p-1.5 text-[#687080] hover:text-[#DC2626] rounded transition-colors"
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

      {/* Quotation Builder Modal */}
      {showBuilder && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#14161A]/45 px-4 py-6"
          role="dialog"
          aria-modal="true"
          aria-labelledby="quote-modal-title"
        >
          <div className="w-full max-w-2xl max-h-full overflow-y-auto bg-white border border-[#E5E5E2] rounded-lg p-6">
            <div className="flex items-center justify-between pb-4 border-b border-[#E5E5E2]">
              <h2 id="quote-modal-title" className="text-base font-semibold text-[#0A0A0A]">
                New quotation · {generateNextOrderNumber(orders)}
              </h2>
              <button
                type="button"
                onClick={() => setShowBuilder(false)}
                aria-label="Close quotation builder"
                className="p-1 text-[#687080] hover:text-[#0A0A0A]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={(e) => void handleCreate(e)} className="mt-5 space-y-5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="sm:col-span-2">
                  <label htmlFor="quote-lead" className="block text-xs font-medium text-[#525866] mb-1">
                    Link CRM opportunity (optional)
                  </label>
                  <select
                    id="quote-lead"
                    value={leadId}
                    onChange={(e) => {
                      const nextId = e.target.value;
                      setLeadId(nextId);
                      const found = leads.find((l) => l.id === nextId);
                      if (found) {
                        setClientName(found.company);
                        setClientEmail(found.contactEmail);
                      }
                    }}
                    className="w-full px-3 py-2 text-sm bg-white border border-[#D0D5DD] rounded-md"
                  >
                    <option value="">None (standalone quotation)</option>
                    {leads.map((l) => (
                      <option key={l.id} value={l.id}>
                        {l.company} — {l.title}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="quote-client" className="block text-xs font-medium text-[#525866] mb-1">
                    Client name *
                  </label>
                  <input
                    id="quote-client"
                    type="text"
                    required
                    value={clientName}
                    onChange={(e) => setClientName(e.target.value)}
                    placeholder="Client company"
                    className="w-full px-3 py-2 text-sm border border-[#D0D5DD] rounded-md"
                  />
                </div>
                <div>
                  <label htmlFor="quote-email" className="block text-xs font-medium text-[#525866] mb-1">
                    Client email
                  </label>
                  <input
                    id="quote-email"
                    type="email"
                    value={clientEmail}
                    onChange={(e) => setClientEmail(e.target.value)}
                    placeholder="billing@client.com"
                    className="w-full px-3 py-2 text-sm border border-[#D0D5DD] rounded-md"
                  />
                </div>
                <div>
                  <label htmlFor="quote-currency" className="block text-xs font-medium text-[#525866] mb-1">
                    Currency
                  </label>
                  <select
                    id="quote-currency"
                    value={currency}
                    onChange={(e) => setCurrency(e.target.value as CurrencyCode)}
                    className="w-full px-3 py-2 text-sm bg-white border border-[#D0D5DD] rounded-md"
                  >
                    <option value="USD">USD ($)</option>
                    <option value="INR">INR (₹)</option>
                    <option value="EUR">EUR (€)</option>
                    <option value="GBP">GBP (£)</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="quote-valid" className="block text-xs font-medium text-[#525866] mb-1">
                    Valid until
                  </label>
                  <input
                    id="quote-valid"
                    type="date"
                    value={validUntil}
                    onChange={(e) => setValidUntil(e.target.value)}
                    className="w-full px-3 py-2 text-sm tabular-nums border border-[#D0D5DD] rounded-md"
                  />
                </div>
              </div>

              {/* Line items */}
              <div className="pt-4 border-t border-[#E5E5E2]">
                <div className="flex items-center justify-between mb-3">
                  <h3 className="text-sm font-semibold text-[#0A0A0A]">Line items</h3>
                  <button
                    type="button"
                    disabled={lineItems.length >= 20}
                    onClick={() => setLineItems((prev) => [...prev, makeEmptyLine()])}
                    className="text-xs font-medium text-[#0A0A0A] underline decoration-[#FECD04] decoration-2 underline-offset-4 hover:text-[#333333] disabled:opacity-40"
                  >
                    + Add row
                  </button>
                </div>

                <div className="space-y-2.5">
                  {lineItems.map((item, idx) => (
                    <div key={item.id} className="grid grid-cols-12 gap-2 items-center">
                      <div className="col-span-6">
                        <label htmlFor={`li-desc-${idx}`} className="sr-only">
                          Item description {idx + 1}
                        </label>
                        <input
                          id={`li-desc-${idx}`}
                          type="text"
                          required
                          placeholder="Deliverable or retainer scope"
                          value={item.description}
                          onChange={(e) =>
                            setLineItems((prev) =>
                              prev.map((row) =>
                                row.id === item.id ? { ...row, description: e.target.value } : row
                              )
                            )
                          }
                          className="w-full px-3 py-1.5 text-sm border border-[#D0D5DD] rounded-md"
                        />
                      </div>
                      <div className="col-span-2">
                        <label htmlFor={`li-qty-${idx}`} className="sr-only">
                          Quantity {idx + 1}
                        </label>
                        <input
                          id={`li-qty-${idx}`}
                          type="number"
                          min="0.01"
                          step="any"
                          value={item.quantity}
                          onChange={(e) =>
                            setLineItems((prev) =>
                              prev.map((row) =>
                                row.id === item.id ? { ...row, quantity: Number(e.target.value) } : row
                              )
                            )
                          }
                          className="w-full px-2 py-1.5 text-sm font-mono tabular-nums border border-[#D0D5DD] rounded-md text-right"
                        />
                      </div>
                      <div className="col-span-3">
                        <label htmlFor={`li-price-${idx}`} className="sr-only">
                          Unit price {idx + 1}
                        </label>
                        <input
                          id={`li-price-${idx}`}
                          type="number"
                          min="0"
                          step="any"
                          value={item.unitPrice}
                          onChange={(e) =>
                            setLineItems((prev) =>
                              prev.map((row) =>
                                row.id === item.id ? { ...row, unitPrice: Number(e.target.value) } : row
                              )
                            )
                          }
                          className="w-full px-2 py-1.5 text-sm font-mono tabular-nums border border-[#D0D5DD] rounded-md text-right"
                        />
                      </div>
                      <div className="col-span-1 flex justify-end">
                        <button
                          type="button"
                          disabled={lineItems.length <= 1}
                          onClick={() => setLineItems((prev) => prev.filter((r) => r.id !== item.id))}
                          aria-label={`Remove line item ${idx + 1}`}
                          className="p-1 text-[#687080] hover:text-[#DC2626] disabled:opacity-30"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>

                <div className="mt-4 grid grid-cols-2 sm:grid-cols-4 gap-4 pt-4 border-t border-[#E5E5E2] items-end">
                  <div>
                    <label htmlFor="quote-discount" className="block text-xs text-[#525866] mb-1">
                      Discount (%)
                    </label>
                    <input
                      id="quote-discount"
                      type="number"
                      min="0"
                      max="100"
                      step="any"
                      value={discountPercent}
                      onChange={(e) => setDiscountPercent(e.target.value)}
                      className="w-full px-2.5 py-1.5 text-sm font-mono tabular-nums border border-[#D0D5DD] rounded-md"
                    />
                  </div>
                  <div>
                    <label htmlFor="quote-tax" className="block text-xs text-[#525866] mb-1">
                      Tax / GST (%)
                    </label>
                    <input
                      id="quote-tax"
                      type="number"
                      min="0"
                      max="50"
                      step="any"
                      value={taxPercent}
                      onChange={(e) => setTaxPercent(e.target.value)}
                      className="w-full px-2.5 py-1.5 text-sm font-mono tabular-nums border border-[#D0D5DD] rounded-md"
                    />
                  </div>
                  <div className="sm:col-span-2 text-right space-y-1 text-xs text-[#525866] font-mono tabular-nums">
                    <p>Subtotal: {formatCurrency(totalsPreview.subtotal, currency)}</p>
                    <p className="text-sm font-semibold text-[#0A0A0A]">
                      Total: {formatCurrency(totalsPreview.total, currency)}
                    </p>
                  </div>
                </div>
              </div>

              <div>
                <label htmlFor="quote-notes" className="block text-xs font-medium text-[#525866] mb-1">
                  Terms & notes
                </label>
                <textarea
                  id="quote-notes"
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="50% kickoff retainer, 50% on final delivery..."
                  className="w-full px-3 py-2 text-sm border border-[#D0D5DD] rounded-md"
                />
              </div>

              {formError && <p className="text-xs text-[#DC2626]">{formError}</p>}

              <div className="pt-3 border-t border-[#E5E5E2] flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setShowBuilder(false)}
                  className="px-4 py-2 text-sm font-medium text-[#0A0A0A] border border-[#D0D5DD] rounded-md hover:bg-[#F7F7F5]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-4 py-2 text-sm font-medium text-white bg-[#0A0A0A] hover:bg-[#222222] rounded-md disabled:opacity-60"
                >
                  {saving ? 'Saving...' : 'Create quotation'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
