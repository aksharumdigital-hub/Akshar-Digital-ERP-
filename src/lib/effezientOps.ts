import type {
  AmcContract,
  EquipmentAsset,
  FieldVisit,
  IndustrySectorId,
  InventoryItem,
  OrderLineItem,
  SalesOrder,
  ServiceTicket,
  TourPlan,
} from '../types/crm';
import {
  computeAmcRenewalStatus,
  computeCalibrationAlert,
  computeInventoryStatus,
  computeOrderTotals,
  evaluateSlaHealth,
  INDUSTRY_WORKFLOW_PRESETS,
} from './effezientDomain';

export const MAX_PINNED_MODULES = 6;
export const MAX_RECENT_MODULES = 5;
export const STOCK_DEDUCTED_MARKER = '[STOCK_DEDUCTED]';

// --- Module Launcher Preferences (localStorage only — 0 Firestore reads) ---

export function togglePinnedModule(pinnedIds: string[], moduleId: string): string[] {
  const clean = pinnedIds.filter(Boolean);
  if (clean.includes(moduleId)) {
    return clean.filter((id) => id !== moduleId);
  }
  if (clean.length >= MAX_PINNED_MODULES) {
    return [...clean.slice(1), moduleId];
  }
  return [...clean, moduleId];
}

export function recordRecentModule(
  recentIds: string[],
  moduleId: string,
  max = MAX_RECENT_MODULES
): string[] {
  if (!moduleId) return recentIds;
  const filtered = recentIds.filter((id) => id && id !== moduleId);
  return [moduleId, ...filtered].slice(0, Math.max(1, max));
}

// --- Atomic Order Stock Deduction Planner ---

export interface PlannedStockDeduction {
  itemId: string;
  sku: string;
  name: string;
  requestedQty: number;
  prevQty: number;
  deductedQty: number;
  nextQty: number;
  crossesReorder: boolean;
  shortfallQty: number;
}

export interface OrderStockDeductionPlan {
  alreadyDeducted: boolean;
  deductions: PlannedStockDeduction[];
  unmatchedLines: string[];
}

export function isOrderStockDeducted(order: Pick<SalesOrder, 'notes'>): boolean {
  return (order.notes || '').includes(STOCK_DEDUCTED_MARKER);
}

export function appendStockDeductedMarker(notes: string | undefined, dateIso: string): string {
  const base = (notes || '').trim();
  if (base.includes(STOCK_DEDUCTED_MARKER)) return base.slice(0, 2000);
  const tag = `${STOCK_DEDUCTED_MARKER} ${dateIso.slice(0, 10)}`;
  const combined = base ? `${base}\n${tag}` : tag;
  return combined.slice(0, 2000);
}

export function matchLineItemToInventory(
  line: Pick<OrderLineItem, 'description'>,
  inventoryItems: InventoryItem[]
): InventoryItem | null {
  const raw = (line.description || '').trim();
  if (!raw) return null;
  const lower = raw.toLowerCase();

  // Exact `${sku} - ${name}` match (from datalist)
  const exactCombined = inventoryItems.find(
    (item) => `${item.sku} - ${item.name}`.toLowerCase() === lower
  );
  if (exactCombined) return exactCombined;

  // Leading SKU match before " - "
  const dashIdx = raw.indexOf(' - ');
  if (dashIdx > 0) {
    const skuPart = raw.slice(0, dashIdx).trim().toLowerCase();
    const byPrefix = inventoryItems.find((item) => item.sku.toLowerCase() === skuPart);
    if (byPrefix) return byPrefix;
  }

  // Exact SKU or exact product name match
  return (
    inventoryItems.find(
      (item) => item.sku.toLowerCase() === lower || item.name.toLowerCase() === lower
    ) ?? null
  );
}

export function planStockDeductionForOrder(
  order: Pick<SalesOrder, 'lineItems' | 'notes'>,
  inventoryItems: InventoryItem[]
): OrderStockDeductionPlan {
  if (isOrderStockDeducted(order)) {
    return { alreadyDeducted: true, deductions: [], unmatchedLines: [] };
  }

  const aggByItemId = new Map<string, { item: InventoryItem; qty: number }>();
  const unmatchedLines: string[] = [];

  for (const line of order.lineItems || []) {
    const qty = Number.isFinite(line.quantity) && line.quantity > 0 ? Math.round(line.quantity) : 0;
    if (qty <= 0) continue;
    const matched = matchLineItemToInventory(line, inventoryItems);
    if (!matched) {
      if (line.description?.trim()) unmatchedLines.push(line.description.trim());
      continue;
    }
    const prev = aggByItemId.get(matched.id);
    if (prev) {
      prev.qty += qty;
    } else {
      aggByItemId.set(matched.id, { item: matched, qty });
    }
  }

  const deductions: PlannedStockDeduction[] = [];
  for (const { item, qty } of aggByItemId.values()) {
    const prevQty = Math.max(0, Math.round(item.stockQty || 0));
    const deductedQty = Math.min(prevQty, qty);
    const nextQty = Math.max(0, prevQty - qty);
    const shortfallQty = Math.max(0, qty - prevQty);
    const crossesReorder = nextQty <= Math.max(0, item.reorderLevel || 0);
    deductions.push({
      itemId: item.id,
      sku: item.sku,
      name: item.name,
      requestedQty: qty,
      prevQty,
      deductedQty,
      nextQty,
      crossesReorder,
      shortfallQty,
    });
  }

  return { alreadyDeducted: false, deductions, unmatchedLines };
}

// --- GST Invoice Breakdown (CGST / SGST split) ---

export interface GstInvoiceBreakdown {
  subtotal: number;
  discountPercent: number;
  discountAmount: number;
  taxableAmount: number;
  taxPercent: number;
  cgstPercent: number;
  sgstPercent: number;
  cgstAmount: number;
  sgstAmount: number;
  totalTax: number;
  grandTotal: number;
}

export function computeGstInvoiceBreakdown(
  order: Pick<SalesOrder, 'lineItems' | 'discountPercent' | 'taxPercent'>
): GstInvoiceBreakdown {
  const calc = computeOrderTotals(order.lineItems || [], order.discountPercent || 0, order.taxPercent || 0);
  const taxableAmount = Math.round(Math.max(0, calc.subtotal - calc.discountAmount) * 100) / 100;
  const taxPercent = Math.max(0, Math.min(50, Number.isFinite(order.taxPercent) ? order.taxPercent : 0));
  const halfRate = Math.round((taxPercent / 2) * 100) / 100;
  const cgstAmount = Math.round((calc.taxAmount / 2) * 100) / 100;
  const sgstAmount = Math.round((calc.taxAmount - cgstAmount) * 100) / 100;

  return {
    subtotal: calc.subtotal,
    discountPercent: Math.max(0, Math.min(100, Number.isFinite(order.discountPercent) ? order.discountPercent : 0)),
    discountAmount: calc.discountAmount,
    taxableAmount,
    taxPercent,
    cgstPercent: halfRate,
    sgstPercent: halfRate,
    cgstAmount,
    sgstAmount,
    totalTax: calc.taxAmount,
    grandTotal: calc.total,
  };
}

// --- CSV Export Builders (formula-injection safe) ---

export function escapeCsvCell(value: unknown): string {
  let str = value === null || value === undefined ? '' : String(value);
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function toCsv(headers: string[], rows: unknown[][]): string {
  const lines = [headers.map(escapeCsvCell).join(',')];
  for (const row of rows) {
    lines.push(row.map(escapeCsvCell).join(','));
  }
  return lines.join('\r\n');
}

export function buildFieldVisitsCsv(visits: FieldVisit[]): string {
  return toCsv(
    ['Date', 'Client', 'Location', 'Rep', 'Unit', 'Check In', 'Check Out', 'Distance (km)', 'Rate/km', 'TA (INR)', 'Outcome', 'Expense Claimed', 'Notes'],
    visits.map((v) => [
      v.visitDate,
      v.clientName,
      v.locationLabel,
      v.repName,
      v.businessUnit,
      v.checkInTime,
      v.checkOutTime,
      v.distanceKm,
      v.ratePerKm,
      v.travelAllowance,
      v.outcome,
      v.expenseClaimed ? 'Yes' : 'No',
      v.notes,
    ])
  );
}

export function buildTourPlansCsv(plans: TourPlan[]): string {
  return toCsv(
    ['Date', 'Title', 'Territory', 'Rep', 'Unit', 'Target Visits', 'Completed Visits', 'Est. km', 'Status', 'Notes'],
    plans.map((p) => [
      p.date,
      p.title,
      p.territory,
      p.repName,
      p.businessUnit,
      p.targetVisits,
      p.completedVisits,
      p.estimatedKm,
      p.status,
      p.notes,
    ])
  );
}

export function buildServiceTicketsCsv(tickets: ServiceTicket[]): string {
  return toCsv(
    ['Ticket #', 'Title', 'Client', 'Equipment', 'Sector', 'Priority', 'Status', 'Engineer', 'Unit', 'SLA Hours', 'SLA Due', 'Resolved At'],
    tickets.map((t) => [
      t.ticketNumber,
      t.title,
      t.clientName,
      t.equipmentName,
      t.sector,
      t.priority,
      t.status,
      t.engineerName,
      t.businessUnit,
      t.slaHours,
      t.slaDueIso,
      t.resolvedAtIso,
    ])
  );
}

export function buildAmcContractsCsv(contracts: AmcContract[]): string {
  return toCsv(
    ['Contract #', 'Client', 'Equipment', 'Sector', 'Start Date', 'End Date', 'Currency', 'Annual Value', 'Visits/Year', 'Visits Done', 'Status', 'Unit'],
    contracts.map((c) => [
      c.contractNumber,
      c.clientName,
      c.equipmentName,
      c.sector,
      c.startDate,
      c.endDate,
      c.currency,
      c.annualValue,
      c.visitsPerYear,
      c.visitsCompleted,
      c.status,
      c.businessUnit,
    ])
  );
}

export function buildEquipmentAssetsCsv(assets: EquipmentAsset[]): string {
  return toCsv(
    ['Serial #', 'Name', 'Model', 'Client', 'Sector', 'Install Date', 'Warranty Until', 'Next Calibration', 'Status', 'Unit'],
    assets.map((a) => [
      a.serialNumber,
      a.name,
      a.model,
      a.clientName,
      a.sector,
      a.installDate,
      a.warrantyUntil,
      a.nextCalibrationDate,
      a.status,
      a.businessUnit,
    ])
  );
}

export function buildSalesOrdersCsv(orders: SalesOrder[]): string {
  return toCsv(
    ['Order #', 'Client', 'Email', 'Currency', 'Subtotal', 'Discount %', 'Tax %', 'Total', 'Status', 'Valid Until', 'Line Items', 'Stock Deducted', 'Notes'],
    orders.map((o) => [
      o.orderNumber,
      o.clientName,
      o.clientEmail,
      o.currency,
      o.subtotal,
      o.discountPercent,
      o.taxPercent,
      o.total,
      o.status,
      o.validUntil,
      (o.lineItems || []).length,
      isOrderStockDeducted(o) ? 'Yes' : 'No',
      o.notes,
    ])
  );
}

export function buildInventoryItemsCsv(items: InventoryItem[]): string {
  return toCsv(
    ['SKU', 'Name', 'Category', 'Sector', 'Unit', 'Currency', 'Unit Price', 'Stock Qty', 'Reorder Level', 'Status', 'Bin', 'Business Unit'],
    items.map((i) => [
      i.sku,
      i.name,
      i.category,
      i.sector,
      i.unit,
      i.currency,
      i.unitPrice,
      i.stockQty,
      i.reorderLevel,
      computeInventoryStatus(i),
      i.warehouseBin,
      i.businessUnit,
    ])
  );
}

export function downloadCsvFile(filename: string, csvContent: string): void {
  const blob = new Blob([`\uFEFF${csvContent}`], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

// --- Cross-Module Operations BI & My Day Aggregators ---

export interface OperationsBiStats {
  totalVisits: number;
  totalDistanceKm: number;
  totalAllowance: number;
  claimedAllowance: number;
  ordersFromVisits: number;
  activeTours: number;
  openTickets: number;
  resolvedTickets: number;
  breachedTickets: number;
  slaCompliancePercent: number;
  activeAmcCount: number;
  amcRenewingSoon: number;
  amcAnnualValue: number;
  calibrationDueSoon: number;
  totalOrders: number;
  confirmedOrderValue: number;
  orderBookValue: number;
  totalSkus: number;
  lowStockSkus: number;
  outOfStockSkus: number;
  stockValuation: number;
  sectorBreakdown: { sector: IndustrySectorId; label: string; tickets: number; amcValue: number; skus: number }[];
  orderStatusBreakdown: { status: string; count: number; value: number }[];
}

export function calculateOperationsBiStats(params: {
  fieldVisits: FieldVisit[];
  tourPlans: TourPlan[];
  serviceTickets: ServiceTicket[];
  amcContracts: AmcContract[];
  equipmentAssets: EquipmentAsset[];
  salesOrders: SalesOrder[];
  inventoryItems: InventoryItem[];
  todayIso?: string;
}): OperationsBiStats {
  const todayIso = params.todayIso ?? new Date().toISOString().slice(0, 10);

  let totalDistanceKm = 0;
  let totalAllowance = 0;
  let claimedAllowance = 0;
  let ordersFromVisits = 0;
  for (const v of params.fieldVisits) {
    totalDistanceKm += Number(v.distanceKm) || 0;
    const ta = Number(v.travelAllowance) || 0;
    totalAllowance += ta;
    if (v.expenseClaimed) claimedAllowance += ta;
    if (v.outcome === 'order_taken') ordersFromVisits += 1;
  }

  const activeTours = params.tourPlans.filter((t) => t.status === 'planned' || t.status === 'active').length;

  let openTickets = 0;
  let resolvedTickets = 0;
  let breachedTickets = 0;
  let slaEvaluated = 0;
  let slaMet = 0;
  for (const t of params.serviceTickets) {
    const health = evaluateSlaHealth(t);
    if (t.status === 'resolved' || t.status === 'closed') {
      resolvedTickets += 1;
      slaEvaluated += 1;
      if (health.state === 'met') slaMet += 1;
      else breachedTickets += 1;
    } else {
      openTickets += 1;
      if (health.state === 'breached') {
        breachedTickets += 1;
        slaEvaluated += 1;
      }
    }
  }
  const slaCompliancePercent = slaEvaluated > 0 ? Math.round((slaMet / slaEvaluated) * 100) : 100;

  let activeAmcCount = 0;
  let amcRenewingSoon = 0;
  let amcAnnualValue = 0;
  for (const c of params.amcContracts) {
    const st = computeAmcRenewalStatus(c, todayIso).computedStatus;
    if (st === 'active' || st === 'due_soon') {
      activeAmcCount += 1;
      amcAnnualValue += Number(c.annualValue) || 0;
    }
    if (st === 'due_soon') amcRenewingSoon += 1;
  }

  const calibrationDueSoon = params.equipmentAssets.filter(
    (a) => computeCalibrationAlert(a, todayIso).calibrationDueSoon
  ).length;

  let orderBookValue = 0;
  let confirmedOrderValue = 0;
  const statusMap = new Map<string, { count: number; value: number }>();
  for (const o of params.salesOrders) {
    const total = Number(o.total) || 0;
    if (o.status !== 'cancelled') orderBookValue += total;
    if (o.status === 'confirmed' || o.status === 'invoiced') confirmedOrderValue += total;
    const prev = statusMap.get(o.status) ?? { count: 0, value: 0 };
    prev.count += 1;
    prev.value += total;
    statusMap.set(o.status, prev);
  }

  let lowStockSkus = 0;
  let outOfStockSkus = 0;
  let stockValuation = 0;
  for (const item of params.inventoryItems) {
    const health = computeInventoryStatus(item);
    if (health === 'low_stock') lowStockSkus += 1;
    if (health === 'out_of_stock') outOfStockSkus += 1;
    stockValuation += Math.max(0, item.stockQty || 0) * Math.max(0, item.unitPrice || 0);
  }

  const sectorBreakdown = INDUSTRY_WORKFLOW_PRESETS.map((preset) => {
    const tickets = params.serviceTickets.filter((t) => t.sector === preset.id).length;
    const amcValue = params.amcContracts
      .filter((c) => c.sector === preset.id)
      .reduce((s, c) => s + (Number(c.annualValue) || 0), 0);
    const skus = params.inventoryItems.filter((i) => i.sector === preset.id).length;
    return {
      sector: preset.id,
      label: preset.shortLabel,
      tickets,
      amcValue: Math.round(amcValue),
      skus,
    };
  }).filter((row) => row.tickets > 0 || row.amcValue > 0 || row.skus > 0);

  const orderStatusBreakdown = Array.from(statusMap.entries()).map(([status, info]) => ({
    status: status.charAt(0).toUpperCase() + status.slice(1),
    count: info.count,
    value: Math.round(info.value),
  }));

  return {
    totalVisits: params.fieldVisits.length,
    totalDistanceKm: Math.round(totalDistanceKm * 10) / 10,
    totalAllowance: Math.round(totalAllowance),
    claimedAllowance: Math.round(claimedAllowance),
    ordersFromVisits,
    activeTours,
    openTickets,
    resolvedTickets,
    breachedTickets,
    slaCompliancePercent,
    activeAmcCount,
    amcRenewingSoon,
    amcAnnualValue: Math.round(amcAnnualValue),
    calibrationDueSoon,
    totalOrders: params.salesOrders.length,
    confirmedOrderValue: Math.round(confirmedOrderValue),
    orderBookValue: Math.round(orderBookValue),
    totalSkus: params.inventoryItems.length,
    lowStockSkus,
    outOfStockSkus,
    stockValuation: Math.round(stockValuation),
    sectorBreakdown,
    orderStatusBreakdown,
  };
}

export interface MyDayOperationsSummary {
  visitsToday: number;
  openTickets: number;
  overdueTickets: number;
  amcRenewingSoon: number;
  lowStockAlerts: number;
  activeOrders: number;
}

export function buildMyDayOperationsSummary(params: {
  fieldVisits: FieldVisit[];
  serviceTickets: ServiceTicket[];
  amcContracts: AmcContract[];
  inventoryItems: InventoryItem[];
  salesOrders: SalesOrder[];
  uid: string;
  isAdmin: boolean;
  todayIso?: string;
}): MyDayOperationsSummary {
  const todayIso = params.todayIso ?? new Date().toISOString().slice(0, 10);

  const visitsToday = params.fieldVisits.filter(
    (v) =>
      v.visitDate === todayIso &&
      (params.isAdmin || v.repUid === params.uid || v.ownerId === params.uid)
  ).length;

  const myOpenTickets = params.serviceTickets.filter(
    (t) =>
      t.status !== 'resolved' &&
      t.status !== 'closed' &&
      (params.isAdmin || t.engineerUid === params.uid || t.ownerId === params.uid)
  );
  const overdueTickets = myOpenTickets.filter(
    (t) => evaluateSlaHealth(t).state === 'breached'
  ).length;

  const amcRenewingSoon = params.amcContracts.filter(
    (c) => computeAmcRenewalStatus(c, todayIso).computedStatus === 'due_soon'
  ).length;

  const lowStockAlerts = params.inventoryItems.filter(
    (item) => computeInventoryStatus(item) !== 'in_stock'
  ).length;

  const activeOrders = params.salesOrders.filter(
    (o) => o.status === 'draft' || o.status === 'sent' || o.status === 'confirmed'
  ).length;

  return {
    visitsToday,
    openTickets: myOpenTickets.length,
    overdueTickets,
    amcRenewingSoon,
    lowStockAlerts,
    activeOrders,
  };
}
