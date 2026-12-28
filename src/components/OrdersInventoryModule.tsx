import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import {
  AlertTriangle,
  ArrowUpRight,
  Download,
  Minus,
  Package,
  Plus,
  Printer,
  Search,
  ShoppingCart,
  Trash2,
  X,
} from 'lucide-react';
import {
  computeInventoryStatus,
  computeOrderTotals,
  generateDocCode,
  INDUSTRY_WORKFLOW_PRESETS,
} from '../lib/effezientDomain';
import {
  buildInventoryItemsCsv,
  buildSalesOrdersCsv,
  downloadCsvFile,
  isOrderStockDeducted,
} from '../lib/effezientOps';
import { PrintableGstInvoiceModal } from './PrintableGstInvoiceModal';
import {
  loadWorkspaceSetting,
  sanitizeQuotationTemplate,
  saveWorkspaceSetting,
  type QuotationTemplate,
} from '../lib/workspaceSettings';
import type {
  BusinessUnit,
  Client,
  CurrencyCode,
  IndustrySectorId,
  InventoryCategory,
  InventoryItem,
  Lead,
  OrderLineItem,
  SalesOrder,
  SalesOrderStatus,
} from '../types/crm';

interface OrdersInventoryModuleProps {
  salesOrders: SalesOrder[];
  inventoryItems: InventoryItem[];
  clients: Client[];
  leads: Lead[];
  selectedUnit: 'ALL' | BusinessUnit;
  currentUserUid?: string;
  canEdit: boolean;
  onCreateOrder: (payload: Omit<SalesOrder, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>) => Promise<void>;
  onUpdateOrderStatus: (id: string, status: SalesOrderStatus) => Promise<void>;
  onConvertOrderToInvoice: (order: SalesOrder) => Promise<void>;
  onDeleteOrder: (id: string) => Promise<void>;
  onCreateInventoryItem: (payload: Omit<InventoryItem, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>) => Promise<void>;
  onAdjustStock: (item: InventoryItem, delta: number) => Promise<void>;
  onDeleteInventoryItem: (id: string) => Promise<void>;
}

const STOCK_LABEL = {
  in_stock: { label: 'In Stock', className: 'text-[#15803D]' },
  low_stock: { label: 'Low Stock', className: 'text-[#B45309]' },
  out_of_stock: { label: 'Out of Stock', className: 'text-[#DC2626]' },
};

export function OrdersInventoryModule({
  salesOrders,
  inventoryItems,
  clients,
  leads,
  selectedUnit,
  currentUserUid = '',
  canEdit,
  onCreateOrder,
  onUpdateOrderStatus,
  onConvertOrderToInvoice,
  onDeleteOrder,
  onCreateInventoryItem,
  onAdjustStock,
  onDeleteInventoryItem,
}: OrdersInventoryModuleProps) {
  const [tab, setTab] = useState<'orders' | 'inventory'>('orders');
  const [search, setSearch] = useState('');
  const [showOrderModal, setShowOrderModal] = useState(false);
  const [showSkuModal, setShowSkuModal] = useState(false);
  const [printOrder, setPrintOrder] = useState<SalesOrder | null>(null);
  const [saving, setSaving] = useState(false);

  const defaultUnit: BusinessUnit = selectedUnit === 'ALL' ? 'ADCA' : selectedUnit;

  // Order Form
  const [ordClientName, setOrdClientName] = useState('');
  const [ordClientEmail, setOrdClientEmail] = useState('');
  const [ordLeadId, setOrdLeadId] = useState('');
  const [ordCurrency, setOrdCurrency] = useState<CurrencyCode>('INR');
  const [ordDiscount, setOrdDiscount] = useState('0');
  const [ordTax, setOrdTax] = useState('18');
  const [ordValidUntil, setOrdValidUntil] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() + 14);
    return d.toISOString().slice(0, 10);
  });
  const [ordLines, setOrdLines] = useState<OrderLineItem[]>([
    { id: 'ln-1', description: '', quantity: 1, unitPrice: 0 },
  ]);
  const [ordNotes, setOrdNotes] = useState('');

  // Reusable Quotation Templates synced to Firestore
  const [templates, setTemplates] = useState<QuotationTemplate[]>([]);
  const templatesLoadedRef = useRef(false);
  const [selectedTemplateId, setSelectedTemplateId] = useState('');
  const [showSaveTemplateInput, setShowSaveTemplateInput] = useState(false);
  const [newTemplateName, setNewTemplateName] = useState('');
  const [templateNotice, setTemplateNotice] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    void loadWorkspaceSetting<QuotationTemplate[]>('sales_templates', [], {
      currentUserUid,
    }).then((loaded) => {
      if (!active) return;
      const sanitized = Array.isArray(loaded)
        ? loaded
            .map((t) => sanitizeQuotationTemplate(t))
            .filter((t): t is QuotationTemplate => Boolean(t))
        : [];
      setTemplates(sanitized);
      templatesLoadedRef.current = true;
    });
    return () => {
      active = false;
    };
  }, [currentUserUid]);

  const persistTemplates = (next: QuotationTemplate[]) => {
    setTemplates(next);
    if (!templatesLoadedRef.current || !currentUserUid) return;
    void saveWorkspaceSetting('sales_templates', next, currentUserUid).catch(() => {
      setTemplateNotice('Could not sync templates right now.');
    });
  };

  const applyTemplate = (templateId: string) => {
    setSelectedTemplateId(templateId);
    const tpl = templates.find((t) => t.id === templateId);
    if (!tpl) return;
    setOrdCurrency(tpl.currency);
    setOrdDiscount(String(tpl.discountPercent));
    setOrdTax(String(tpl.taxPercent));
    setOrdLines(
      tpl.lineItems.map((l, idx) => ({
        ...l,
        id: `ln-${Date.now()}-${idx}`,
      }))
    );
    setOrdNotes(tpl.notes);
    setTemplateNotice(`Applied "${tpl.name}"`);
  };

  const handleSaveAsTemplate = () => {
    const validLines = ordLines.filter((l) => l.description.trim() && l.quantity > 0);
    const sanitized = sanitizeQuotationTemplate({
      id: `qtpl_${Date.now()}`,
      name: newTemplateName,
      currency: ordCurrency,
      discountPercent: Number(ordDiscount) || 0,
      taxPercent: Number(ordTax) || 0,
      lineItems: validLines,
      notes: ordNotes,
    });
    if (!sanitized) {
      setTemplateNotice('Enter a template name and at least one valid line item.');
      return;
    }
    const next = [sanitized, ...templates.filter((t) => t.name.toLowerCase() !== sanitized.name.toLowerCase())];
    persistTemplates(next);
    setSelectedTemplateId(sanitized.id);
    setNewTemplateName('');
    setShowSaveTemplateInput(false);
    setTemplateNotice(`Saved template "${sanitized.name}"`);
  };

  const handleDeleteTemplate = (id: string) => {
    const next = templates.filter((t) => t.id !== id);
    persistTemplates(next);
    if (selectedTemplateId === id) setSelectedTemplateId('');
    setTemplateNotice('Template deleted');
  };

  // SKU Form
  const [skuCode, setSkuCode] = useState('');
  const [skuName, setSkuName] = useState('');
  const [skuCategory, setSkuCategory] = useState<InventoryCategory>('equipment');
  const [skuUnit, setSkuUnit] = useState('pcs');
  const [skuPrice, setSkuPrice] = useState('0');
  const [skuCurrency, setSkuCurrency] = useState<CurrencyCode>('INR');
  const [skuQty, setSkuQty] = useState('10');
  const [skuReorder, setSkuReorder] = useState('5');
  const [skuBin, setSkuBin] = useState('A-01');
  const [skuSector, setSkuSector] = useState<IndustrySectorId>('distribution_wholesale');

  const filteredOrders = useMemo(() => {
    const q = search.trim().toLowerCase();
    return salesOrders.filter((o) => {
      if (!q) return true;
      return o.orderNumber.toLowerCase().includes(q) || o.clientName.toLowerCase().includes(q);
    });
  }, [salesOrders, search]);

  const filteredSkus = useMemo(() => {
    const q = search.trim().toLowerCase();
    return inventoryItems.filter((item) => {
      if (selectedUnit !== 'ALL' && item.businessUnit !== selectedUnit) return false;
      if (!q) return true;
      return item.sku.toLowerCase().includes(q) || item.name.toLowerCase().includes(q);
    });
  }, [inventoryItems, search, selectedUnit]);

  const kpis = useMemo(() => {
    const orderTotal = filteredOrders.reduce((s, o) => s + (o.total || 0), 0);
    const confirmedCount = filteredOrders.filter((o) => o.status === 'confirmed' || o.status === 'invoiced').length;
    const lowStock = filteredSkus.filter((i) => computeInventoryStatus(i) !== 'in_stock').length;
    const totalStockValue = filteredSkus.reduce((s, i) => s + i.stockQty * i.unitPrice, 0);
    return {
      orderTotal: Math.round(orderTotal),
      confirmedCount,
      lowStock,
      totalStockValue: Math.round(totalStockValue),
    };
  }, [filteredOrders, filteredSkus]);

  const orderTotals = computeOrderTotals(ordLines, Number(ordDiscount) || 0, Number(ordTax) || 0);

  const handleSubmitOrder = async (e: FormEvent) => {
    e.preventDefault();
    const validLines = ordLines.filter((l) => l.description.trim() && l.quantity > 0);
    if (!ordClientName.trim() || validLines.length === 0) return;
    setSaving(true);
    try {
      const calc = computeOrderTotals(validLines, Number(ordDiscount) || 0, Number(ordTax) || 0);
      await onCreateOrder({
        orderNumber: generateDocCode('SO', salesOrders.length + 1),
        leadId: ordLeadId,
        clientName: ordClientName.trim(),
        clientEmail: ordClientEmail.trim(),
        status: 'draft',
        currency: ordCurrency,
        subtotal: calc.subtotal,
        discountPercent: Math.max(0, Math.min(100, Number(ordDiscount) || 0)),
        taxPercent: Math.max(0, Math.min(50, Number(ordTax) || 0)),
        total: calc.total,
        lineItems: validLines,
        validUntil: ordValidUntil,
        driveFileId: '',
        notes: ordNotes.trim(),
      });
      setOrdClientName('');
      setOrdClientEmail('');
      setOrdNotes('');
      setSelectedTemplateId('');
      setTemplateNotice(null);
      setOrdLines([{ id: `ln-${Date.now()}`, description: '', quantity: 1, unitPrice: 0 }]);
      setShowOrderModal(false);
    } finally {
      setSaving(false);
    }
  };

  const handleSubmitSku = async (e: FormEvent) => {
    e.preventDefault();
    if (!skuCode.trim() || !skuName.trim()) return;
    setSaving(true);
    try {
      await onCreateInventoryItem({
        sku: skuCode.trim().toUpperCase(),
        name: skuName.trim(),
        category: skuCategory,
        unit: skuUnit.trim() || 'pcs',
        unitPrice: Math.max(0, Number(skuPrice) || 0),
        currency: skuCurrency,
        stockQty: Math.max(0, Math.round(Number(skuQty) || 0)),
        reorderLevel: Math.max(0, Math.round(Number(skuReorder) || 0)),
        warehouseBin: skuBin.trim(),
        sector: skuSector,
        businessUnit: defaultUnit,
        notes: '',
      });
      setSkuCode('');
      setSkuName('');
      setShowSkuModal(false);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6 animate-card-rise">
      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-[#E5E5E2] rounded-xl p-4">
          <p className="text-xs text-[#666666]">Sales Orders</p>
          <p className="mt-1 font-display text-2xl font-semibold text-[#0A0A0A] tabular-nums">{filteredOrders.length}</p>
          <p className="mt-1 text-[11px] text-[#666666] tabular-nums">{kpis.confirmedCount} confirmed/invoiced</p>
        </div>
        <div className="bg-white border border-[#E5E5E2] rounded-xl p-4">
          <p className="text-xs text-[#666666]">Order Book Value</p>
          <p className="mt-1 font-display text-2xl font-semibold text-[#0A0A0A] tabular-nums">
            ₹{kpis.orderTotal.toLocaleString('en-IN')}
          </p>
          <p className="mt-1 text-[11px] text-[#666666]">Incl. GST &amp; discounts</p>
        </div>
        <div className="bg-white border border-[#E5E5E2] rounded-xl p-4">
          <p className="text-xs text-[#666666]">Active SKUs</p>
          <p className="mt-1 font-display text-2xl font-semibold text-[#0A0A0A] tabular-nums">{filteredSkus.length}</p>
          <p className="mt-1 text-[11px] text-[#666666] tabular-nums">{kpis.lowStock} need reorder</p>
        </div>
        <div className="bg-white border border-[#E5E5E2] rounded-xl p-4">
          <p className="text-xs text-[#666666]">Stock Valuation</p>
          <p className="mt-1 font-display text-2xl font-semibold text-[#0A0A0A] tabular-nums">
            ₹{kpis.totalStockValue.toLocaleString('en-IN')}
          </p>
          <p className="mt-1 text-[11px] text-[#666666]">On-hand catalog value</p>
        </div>
      </div>

      {/* Controls */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-1 p-1 bg-[#EAEAE6] rounded-lg w-fit" role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'orders'}
            onClick={() => setTab('orders')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
              tab === 'orders' ? 'bg-[#0A0A0A] text-[#FECD04]' : 'text-[#525252] hover:text-[#0A0A0A]'
            }`}
          >
            <ShoppingCart className="w-3.5 h-3.5 fx-icon-anim" aria-hidden="true" />
            Sales Orders
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'inventory'}
            onClick={() => setTab('inventory')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
              tab === 'inventory' ? 'bg-[#0A0A0A] text-[#FECD04]' : 'text-[#525252] hover:text-[#0A0A0A]'
            }`}
          >
            <Package className="w-3.5 h-3.5 fx-icon-anim" aria-hidden="true" />
            Inventory Catalog
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-[#666666] absolute left-3 top-1/2 -translate-y-1/2" aria-hidden="true" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search orders or SKUs..."
              className="pl-8 pr-3 py-2 text-xs bg-white border border-[#D4D4CF] rounded-lg w-52"
            />
          </div>
          <button
            type="button"
            onClick={() => {
              const dateTag = new Date().toISOString().slice(0, 10);
              if (tab === 'orders') {
                downloadCsvFile(`akshar-sales-orders-${dateTag}.csv`, buildSalesOrdersCsv(filteredOrders));
              } else {
                downloadCsvFile(`akshar-inventory-${dateTag}.csv`, buildInventoryItemsCsv(filteredSkus));
              }
            }}
            disabled={tab === 'orders' ? filteredOrders.length === 0 : filteredSkus.length === 0}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold bg-white border border-[#D4D4CF] text-[#0A0A0A] hover:border-[#0A0A0A] rounded-lg whitespace-nowrap disabled:opacity-50"
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            Export CSV
          </button>
          {canEdit && tab === 'orders' && (
            <button
              type="button"
              data-fx-burst="true"
              onClick={() => setShowOrderModal(true)}
              className="fx-btn-primary inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-[#FECD04] hover:bg-[#E5B800] text-[#0A0A0A] rounded-lg whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              New Order
            </button>
          )}
          {canEdit && tab === 'inventory' && (
            <button
              type="button"
              data-fx-burst="true"
              onClick={() => setShowSkuModal(true)}
              className="fx-btn-primary inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-[#FECD04] hover:bg-[#E5B800] text-[#0A0A0A] rounded-lg whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              Add SKU
            </button>
          )}
        </div>
      </div>

      {/* Content */}
      {tab === 'orders' ? (
        filteredOrders.length === 0 ? (
          <div className="bg-white border border-[#E5E5E2] rounded-xl py-14 px-6 text-center space-y-3">
            <ShoppingCart className="w-8 h-8 mx-auto text-[#8A8A85]" aria-hidden="true" />
            <p className="text-sm font-semibold text-[#0A0A0A]">No sales orders yet</p>
            <p className="text-xs text-[#666666] max-w-sm mx-auto">
              Create field quotations and B2B orders with GST tax calculation and 1-click conversion into Finance invoices.
            </p>
          </div>
        ) : (
          <div className="bg-white border border-[#E5E5E2] rounded-xl overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#E5E5E2] text-[11px] font-semibold text-[#666666]">
                  <th className="py-3 px-4">Order</th>
                  <th className="py-3 px-4">Client</th>
                  <th className="py-3 px-4">Items</th>
                  <th className="py-3 px-4 text-right">Total</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#ECECE8] text-xs">
                {filteredOrders.map((ord) => {
                  const locked = ord.status === 'invoiced' || ord.status === 'cancelled';
                  return (
                    <tr key={ord.id} className="hover:bg-[#FAFAF8]">
                      <td className="py-3 px-4">
                        <p className="font-mono font-semibold text-[#0A0A0A]">{ord.orderNumber}</p>
                        <p className="text-[11px] text-[#666666]">
                          Valid until {ord.validUntil}
                          {isOrderStockDeducted(ord) && (
                            <span className="ml-2 font-semibold text-[#15803D]">· Stock deducted</span>
                          )}
                        </p>
                      </td>
                      <td className="py-3 px-4 font-medium text-[#0A0A0A]">{ord.clientName}</td>
                      <td className="py-3 px-4 text-[#525252] tabular-nums">{ord.lineItems.length} line(s)</td>
                      <td className="py-3 px-4 text-right font-mono font-semibold text-[#0A0A0A] tabular-nums whitespace-nowrap">
                        {ord.currency} {ord.total.toLocaleString()}
                      </td>
                      <td className="py-3 px-4">
                        {canEdit && !locked ? (
                          <select
                            value={ord.status}
                            aria-label={`Status for order ${ord.orderNumber}`}
                            onChange={(e) => void onUpdateOrderStatus(ord.id, e.target.value as SalesOrderStatus)}
                            className="px-2 py-1 text-[11px] font-medium bg-[#F7F7F5] border border-[#D4D4CF] rounded-md"
                          >
                            <option value="draft">Draft</option>
                            <option value="sent">Sent</option>
                            <option value="confirmed">Confirmed</option>
                            <option value="cancelled">Cancelled</option>
                          </select>
                        ) : (
                          <span className="capitalize font-semibold text-[#15803D]">{ord.status}</span>
                        )}
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => setPrintOrder(ord)}
                            aria-label={`Print GST invoice for ${ord.orderNumber}`}
                            title="Print GST Invoice"
                            className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-semibold bg-white border border-[#D4D4CF] text-[#0A0A0A] rounded-md hover:border-[#0A0A0A]"
                          >
                            <Printer className="w-3 h-3" aria-hidden="true" />
                            GST
                          </button>
                          {canEdit && !locked && (
                            <button
                              type="button"
                              onClick={() => void onConvertOrderToInvoice(ord)}
                              className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold bg-[#0A0A0A] text-[#FECD04] rounded-md hover:bg-[#222222]"
                            >
                              Invoice
                              <ArrowUpRight className="w-3 h-3" aria-hidden="true" />
                            </button>
                          )}
                          {canEdit && (
                            <button type="button" onClick={() => void onDeleteOrder(ord.id)} aria-label={`Delete order ${ord.orderNumber}`} className="p-1.5 text-[#737373] hover:text-[#DC2626] rounded">
                              <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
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
        )
      ) : filteredSkus.length === 0 ? (
        <div className="bg-white border border-[#E5E5E2] rounded-xl py-14 px-6 text-center space-y-3">
          <Package className="w-8 h-8 mx-auto text-[#8A8A85]" aria-hidden="true" />
          <p className="text-sm font-semibold text-[#0A0A0A]">No SKUs in catalog</p>
          <p className="text-xs text-[#666666] max-w-sm mx-auto">
            Add products, spares, and consumables to monitor stock levels and speed up order creation.
          </p>
        </div>
      ) : (
        <div className="bg-white border border-[#E5E5E2] rounded-xl overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[#E5E5E2] text-[11px] font-semibold text-[#666666]">
                <th className="py-3 px-4">SKU &amp; Product</th>
                <th className="py-3 px-4">Category &amp; Bin</th>
                <th className="py-3 px-4 text-right">Unit Price</th>
                <th className="py-3 px-4">Stock Status</th>
                <th className="py-3 px-4 text-right">On Hand</th>
                <th className="py-3 px-4 text-right">Adjust</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#ECECE8] text-xs">
              {filteredSkus.map((item) => {
                const health = computeInventoryStatus(item);
                const meta = STOCK_LABEL[health];
                return (
                  <tr key={item.id} className="hover:bg-[#FAFAF8]">
                    <td className="py-3 px-4">
                      <p className="font-mono text-[11px] text-[#666666]">{item.sku}</p>
                      <p className="font-semibold text-[#0A0A0A]">{item.name}</p>
                    </td>
                    <td className="py-3 px-4 capitalize text-[#525252]">
                      {item.category} · <span className="font-mono">{item.warehouseBin || '—'}</span>
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-[#0A0A0A]">
                      {item.currency} {item.unitPrice.toLocaleString()}
                    </td>
                    <td className="py-3 px-4">
                      <span className={`inline-flex items-center gap-1 font-semibold ${meta.className}`}>
                        {health !== 'in_stock' && <AlertTriangle className="w-3.5 h-3.5" aria-hidden="true" />}
                        {meta.label}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right font-mono font-semibold tabular-nums text-[#0A0A0A]">
                      {item.stockQty} {item.unit}
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      {canEdit && (
                        <div className="inline-flex items-center gap-1">
                          <button type="button" onClick={() => void onAdjustStock(item, -1)} aria-label={`Decrease stock for ${item.sku}`} className="p-1 border border-[#D4D4CF] rounded hover:bg-[#F7F7F5]">
                            <Minus className="w-3 h-3" aria-hidden="true" />
                          </button>
                          <button type="button" onClick={() => void onAdjustStock(item, 1)} aria-label={`Increase stock for ${item.sku}`} className="p-1 border border-[#D4D4CF] rounded hover:bg-[#F7F7F5]">
                            <Plus className="w-3 h-3" aria-hidden="true" />
                          </button>
                          <button type="button" onClick={() => void onDeleteInventoryItem(item.id)} aria-label={`Delete SKU ${item.sku}`} className="p-1.5 ml-1 text-[#737373] hover:text-[#DC2626] rounded">
                            <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                          </button>
                        </div>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* New Sales Order Modal */}
      {showOrderModal && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-label="New Sales Order">
          <form onSubmit={(e) => void handleSubmitOrder(e)} className="bg-white rounded-2xl border border-[#E5E5E2] w-full max-w-xl p-6 space-y-4 max-h-[90vh] overflow-y-auto animate-badge-pop">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-lg font-semibold text-[#0A0A0A]">New Sales Order</h2>
              <button type="button" onClick={() => setShowOrderModal(false)} aria-label="Close modal"><X className="w-4 h-4" /></button>
            </div>
            <div className="space-y-3 text-xs">
              {/* Quotation Template Toolbar */}
              <div className="bg-[#FAF9F7] border border-[#E5E5E2] rounded-xl p-3 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 flex-1 min-w-[180px]">
                    <select
                      aria-label="Apply quotation template"
                      value={selectedTemplateId}
                      onChange={(e) => applyTemplate(e.target.value)}
                      className="flex-1 px-2.5 py-1.5 text-xs bg-white border border-[#D4D4CF] rounded-md"
                    >
                      <option value="">Apply saved template...</option>
                      {templates.map((t) => (
                        <option key={t.id} value={t.id}>
                          {t.name} ({t.lineItems.length} item{t.lineItems.length === 1 ? '' : 's'})
                        </option>
                      ))}
                    </select>
                    {selectedTemplateId && (
                      <button
                        type="button"
                        onClick={() => handleDeleteTemplate(selectedTemplateId)}
                        aria-label="Delete selected template"
                        title="Delete template"
                        className="p-1.5 text-[#737373] hover:text-[#DC2626] rounded border border-[#D4D4CF] bg-white"
                      >
                        <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setTemplateNotice(null);
                      setShowSaveTemplateInput((v) => !v);
                    }}
                    className="px-2.5 py-1.5 text-[11px] font-semibold bg-white border border-[#D4D4CF] hover:border-[#0A0A0A] rounded-md text-[#0A0A0A] whitespace-nowrap"
                  >
                    Save as Template
                  </button>
                </div>
                {showSaveTemplateInput && (
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      value={newTemplateName}
                      onChange={(e) => setNewTemplateName(e.target.value)}
                      placeholder="Template name (e.g. Standard AMC Package)"
                      className="flex-1 px-2.5 py-1.5 text-xs bg-white border border-[#D4D4CF] rounded-md"
                    />
                    <button
                      type="button"
                      onClick={handleSaveAsTemplate}
                      className="px-3 py-1.5 text-[11px] font-semibold bg-[#0A0A0A] text-[#FECD04] rounded-md"
                    >
                      Save
                    </button>
                  </div>
                )}
                {templateNotice && (
                  <p className="text-[11px] font-medium text-[#15803D]">{templateNotice}</p>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="ord-client" className="block font-medium text-[#525252] mb-1">Client Name</label>
                  <input id="ord-client" required value={ordClientName} onChange={(e) => setOrdClientName(e.target.value)} list="ord-clients-list" className="w-full px-3 py-2 border border-[#D4D4CF] rounded-lg" />
                  <datalist id="ord-clients-list">
                    {clients.map((c) => <option key={c.id} value={c.name} />)}
                  </datalist>
                </div>
                <div>
                  <label htmlFor="ord-lead" className="block font-medium text-[#525252] mb-1">Link Lead</label>
                  <select id="ord-lead" value={ordLeadId} onChange={(e) => {
                    setOrdLeadId(e.target.value);
                    const l = leads.find((x) => x.id === e.target.value);
                    if (l) {
                      setOrdClientName(l.company);
                      setOrdClientEmail(l.contactEmail);
                    }
                  }} className="w-full px-3 py-2 border border-[#D4D4CF] rounded-lg bg-white">
                    <option value="">None</option>
                    {leads.slice(0, 30).map((l) => <option key={l.id} value={l.id}>{l.company} — {l.title}</option>)}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label htmlFor="ord-email" className="block font-medium text-[#525252] mb-1">Client Email</label>
                  <input id="ord-email" type="email" value={ordClientEmail} onChange={(e) => setOrdClientEmail(e.target.value)} className="w-full px-3 py-2 border border-[#D4D4CF] rounded-lg" />
                </div>
                <div>
                  <label htmlFor="ord-curr" className="block font-medium text-[#525252] mb-1">Currency</label>
                  <select id="ord-curr" value={ordCurrency} onChange={(e) => setOrdCurrency(e.target.value as CurrencyCode)} className="w-full px-3 py-2 border border-[#D4D4CF] rounded-lg bg-white">
                    <option value="INR">INR</option>
                    <option value="USD">USD</option>
                    <option value="EUR">EUR</option>
                    <option value="GBP">GBP</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="ord-valid" className="block font-medium text-[#525252] mb-1">Valid Until</label>
                  <input id="ord-valid" type="date" value={ordValidUntil} onChange={(e) => setOrdValidUntil(e.target.value)} className="w-full px-3 py-2 border border-[#D4D4CF] rounded-lg" />
                </div>
              </div>

              <div className="space-y-2 pt-2 border-t border-[#ECECE8]">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-[#0A0A0A]">Line Items</span>
                  <button type="button" onClick={() => setOrdLines((prev) => [...prev, { id: `ln-${Date.now()}`, description: '', quantity: 1, unitPrice: 0 }])} className="text-[11px] font-semibold text-[#0A0A0A] hover:underline">
                    + Add Line
                  </button>
                </div>
                {ordLines.map((line, idx) => (
                  <div key={line.id} className="grid grid-cols-12 gap-2 items-center">
                    <input
                      placeholder="SKU or item description"
                      list="sku-catalog-list"
                      value={line.description}
                      onChange={(e) => {
                        const val = e.target.value;
                        const matchedSku = inventoryItems.find((s) => `${s.sku} - ${s.name}` === val || s.name === val);
                        setOrdLines((prev) => prev.map((l, i) => i === idx ? {
                          ...l,
                          description: val,
                          unitPrice: matchedSku ? matchedSku.unitPrice : l.unitPrice,
                        } : l));
                      }}
                      className="col-span-6 px-2.5 py-1.5 border border-[#D4D4CF] rounded-md"
                    />
                    <input
                      type="number"
                      min={1}
                      aria-label="Quantity"
                      value={line.quantity}
                      onChange={(e) => setOrdLines((prev) => prev.map((l, i) => i === idx ? { ...l, quantity: Number(e.target.value) || 0 } : l))}
                      className="col-span-2 px-2 py-1.5 border border-[#D4D4CF] rounded-md tabular-nums"
                    />
                    <input
                      type="number"
                      min={0}
                      aria-label="Unit price"
                      value={line.unitPrice}
                      onChange={(e) => setOrdLines((prev) => prev.map((l, i) => i === idx ? { ...l, unitPrice: Number(e.target.value) || 0 } : l))}
                      className="col-span-3 px-2 py-1.5 border border-[#D4D4CF] rounded-md tabular-nums"
                    />
                    <button
                      type="button"
                      onClick={() => setOrdLines((prev) => prev.length > 1 ? prev.filter((_, i) => i !== idx) : prev)}
                      aria-label="Remove line item"
                      className="col-span-1 p-1 text-[#737373] hover:text-[#DC2626]"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
                <datalist id="sku-catalog-list">
                  {inventoryItems.map((s) => <option key={s.id} value={`${s.sku} - ${s.name}`} />)}
                </datalist>
              </div>

              <div className="grid grid-cols-2 gap-3 pt-2">
                <div>
                  <label htmlFor="ord-disc" className="block font-medium text-[#525252] mb-1">Discount %</label>
                  <input id="ord-disc" type="number" min={0} max={100} value={ordDiscount} onChange={(e) => setOrdDiscount(e.target.value)} className="w-full px-3 py-2 border border-[#D4D4CF] rounded-lg tabular-nums" />
                </div>
                <div>
                  <label htmlFor="ord-tax" className="block font-medium text-[#525252] mb-1">GST / Tax %</label>
                  <input id="ord-tax" type="number" min={0} max={50} value={ordTax} onChange={(e) => setOrdTax(e.target.value)} className="w-full px-3 py-2 border border-[#D4D4CF] rounded-lg tabular-nums" />
                </div>
              </div>

              <div>
                <label htmlFor="ord-notes" className="block font-medium text-[#525252] mb-1">Order Terms / Notes (prints on PDF)</label>
                <textarea
                  id="ord-notes"
                  rows={2}
                  value={ordNotes}
                  onChange={(e) => setOrdNotes(e.target.value)}
                  placeholder="Optional delivery schedule or special terms for this quote..."
                  className="w-full px-3 py-2 border border-[#D4D4CF] rounded-lg"
                />
              </div>

              <div className="bg-[#F7F7F5] border border-[#E5E5E2] rounded-xl p-3 flex items-center justify-between font-mono text-xs tabular-nums">
                <span className="text-[#525252]">Subtotal {ordCurrency} {orderTotals.subtotal.toLocaleString()} · Tax {orderTotals.taxAmount.toLocaleString()}</span>
                <span className="font-bold text-[#0A0A0A]">Total {ordCurrency} {orderTotals.total.toLocaleString()}</span>
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setShowOrderModal(false)} className="px-4 py-2 text-xs font-medium text-[#525252]">Cancel</button>
              <button type="submit" disabled={saving} className="fx-btn-primary px-4 py-2 text-xs font-semibold bg-[#FECD04] text-[#0A0A0A] rounded-lg disabled:opacity-60">
                {saving ? 'Saving...' : 'Create Order'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Add SKU Modal */}
      {showSkuModal && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-label="Add Inventory SKU">
          <form onSubmit={(e) => void handleSubmitSku(e)} className="bg-white rounded-2xl border border-[#E5E5E2] w-full max-w-md p-6 space-y-4 animate-badge-pop">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-lg font-semibold text-[#0A0A0A]">Add Inventory SKU</h2>
              <button type="button" onClick={() => setShowSkuModal(false)} aria-label="Close modal"><X className="w-4 h-4" /></button>
            </div>
            <div className="space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="sku-code" className="block font-medium text-[#525252] mb-1">SKU Code</label>
                  <input id="sku-code" required value={skuCode} onChange={(e) => setSkuCode(e.target.value)} placeholder="AK-INV-01" className="w-full px-3 py-2 border border-[#D4D4CF] rounded-lg font-mono uppercase" />
                </div>
                <div>
                  <label htmlFor="sku-cat" className="block font-medium text-[#525252] mb-1">Category</label>
                  <select id="sku-cat" value={skuCategory} onChange={(e) => setSkuCategory(e.target.value as InventoryCategory)} className="w-full px-3 py-2 border border-[#D4D4CF] rounded-lg bg-white">
                    <option value="equipment">Equipment</option>
                    <option value="spares">Spares</option>
                    <option value="consumables">Consumables</option>
                    <option value="panels">Solar Panels</option>
                    <option value="textiles">Textiles</option>
                    <option value="services">Services</option>
                  </select>
                </div>
              </div>
              <div>
                <label htmlFor="sku-name" className="block font-medium text-[#525252] mb-1">Product Name</label>
                <input id="sku-name" required value={skuName} onChange={(e) => setSkuName(e.target.value)} placeholder="e.g. Diagnostic Reagent Kit" className="w-full px-3 py-2 border border-[#D4D4CF] rounded-lg" />
              </div>
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label htmlFor="sku-price" className="block font-medium text-[#525252] mb-1">Unit Price</label>
                  <input id="sku-price" type="number" min={0} value={skuPrice} onChange={(e) => setSkuPrice(e.target.value)} className="w-full px-3 py-2 border border-[#D4D4CF] rounded-lg tabular-nums" />
                </div>
                <div>
                  <label htmlFor="sku-curr" className="block font-medium text-[#525252] mb-1">Currency</label>
                  <select id="sku-curr" value={skuCurrency} onChange={(e) => setSkuCurrency(e.target.value as CurrencyCode)} className="w-full px-3 py-2 border border-[#D4D4CF] rounded-lg bg-white">
                    <option value="INR">INR</option>
                    <option value="USD">USD</option>
                    <option value="EUR">EUR</option>
                    <option value="GBP">GBP</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="sku-unit" className="block font-medium text-[#525252] mb-1">Unit</label>
                  <input id="sku-unit" value={skuUnit} onChange={(e) => setSkuUnit(e.target.value)} placeholder="pcs" className="w-full px-3 py-2 border border-[#D4D4CF] rounded-lg" />
                </div>
              </div>
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label htmlFor="sku-qty" className="block font-medium text-[#525252] mb-1">Opening Qty</label>
                  <input id="sku-qty" type="number" min={0} value={skuQty} onChange={(e) => setSkuQty(e.target.value)} className="w-full px-3 py-2 border border-[#D4D4CF] rounded-lg tabular-nums" />
                </div>
                <div>
                  <label htmlFor="sku-reorder" className="block font-medium text-[#525252] mb-1">Reorder At</label>
                  <input id="sku-reorder" type="number" min={0} value={skuReorder} onChange={(e) => setSkuReorder(e.target.value)} className="w-full px-3 py-2 border border-[#D4D4CF] rounded-lg tabular-nums" />
                </div>
                <div>
                  <label htmlFor="sku-bin" className="block font-medium text-[#525252] mb-1">Bin</label>
                  <input id="sku-bin" value={skuBin} onChange={(e) => setSkuBin(e.target.value)} className="w-full px-3 py-2 border border-[#D4D4CF] rounded-lg font-mono" />
                </div>
              </div>
              <div>
                <label htmlFor="sku-sector" className="block font-medium text-[#525252] mb-1">Industry Sector</label>
                <select id="sku-sector" value={skuSector} onChange={(e) => setSkuSector(e.target.value as IndustrySectorId)} className="w-full px-3 py-2 border border-[#D4D4CF] rounded-lg bg-white">
                  {INDUSTRY_WORKFLOW_PRESETS.map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}
                </select>
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setShowSkuModal(false)} className="px-4 py-2 text-xs font-medium text-[#525252]">Cancel</button>
              <button type="submit" disabled={saving} className="fx-btn-primary px-4 py-2 text-xs font-semibold bg-[#FECD04] text-[#0A0A0A] rounded-lg disabled:opacity-60">
                {saving ? 'Saving...' : 'Add SKU'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Printable GST Tax Invoice Modal */}
      <PrintableGstInvoiceModal
        order={printOrder}
        currentUserUid={currentUserUid}
        onClose={() => setPrintOrder(null)}
      />
    </div>
  );
}
