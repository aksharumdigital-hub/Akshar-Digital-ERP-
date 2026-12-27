import type {
  AmcContract,
  EquipmentAsset,
  FieldVisit,
  IndustrySectorId,
  InventoryItem,
  OrderLineItem,
  SalesOrder,
  ServiceTicket,
  ServiceTicketPriority,
  ServiceTicketStatus,
} from '../types/crm';

export interface IndustryWorkflowPreset {
  id: IndustrySectorId;
  label: string;
  shortLabel: string;
  defaultSlaHours: number;
  defaultAmcVisits: number;
  checklistSteps: string[];
  description: string;
}

export const INDUSTRY_WORKFLOW_PRESETS: IndustryWorkflowPreset[] = [
  {
    id: 'medical_diagnostics',
    label: 'Medical Diagnostics & Devices',
    shortLabel: 'Diagnostics',
    defaultSlaHours: 8,
    defaultAmcVisits: 4,
    checklistSteps: ['Site safety check', 'Analyzer calibration', 'QC reagent test', 'Sign-off report'],
    description: 'Strict uptime SLAs, diagnostic installations, and quarterly calibration schedules.',
  },
  {
    id: 'industrial_manufacturing',
    label: 'Industrial Manufacturing & Equipment',
    shortLabel: 'Industrial',
    defaultSlaHours: 24,
    defaultAmcVisits: 4,
    checklistSteps: ['Power & load test', 'Spares inspection', 'Safety interlock check', 'Operator handover'],
    description: 'Capital equipment sales cycles, commissioning milestones, and AMC coverage.',
  },
  {
    id: 'textile_apparel',
    label: 'Textile & Apparel',
    shortLabel: 'Textile',
    defaultSlaHours: 48,
    defaultAmcVisits: 2,
    checklistSteps: ['Dealer beat check', 'Sample swatch review', 'Secondary order entry', 'Collection update'],
    description: 'Dealer beat plans, secondary order capture, and regional sales targets.',
  },
  {
    id: 'distribution_wholesale',
    label: 'Distribution & Wholesale',
    shortLabel: 'Distribution',
    defaultSlaHours: 24,
    defaultAmcVisits: 2,
    checklistSteps: ['Stock shelf audit', 'Retailer order', 'Dispatch verification', 'Payment follow-up'],
    description: 'Route planning, retailer ordering workflows, stock monitoring, and collections.',
  },
  {
    id: 'solar_renewable',
    label: 'Solar & Renewable Energy',
    shortLabel: 'Solar',
    defaultSlaHours: 16,
    defaultAmcVisits: 3,
    checklistSteps: ['Roof / site survey', 'Inverter diagnostics', 'String output test', 'Generation report'],
    description: 'Site surveys, rooftop installations, inverter diagnostics, and maintenance logs.',
  },
  {
    id: 'lab_scientific',
    label: 'Laboratory & Scientific Equipment',
    shortLabel: 'Lab & Sci',
    defaultSlaHours: 12,
    defaultAmcVisits: 4,
    checklistSteps: ['Instrument demo', 'Traceable calibration', 'Compliance certificate', 'Training log'],
    description: 'Institutional demos, precision calibration schedules, and warranty logs.',
  },
];

export function getIndustryPreset(sector: IndustrySectorId): IndustryWorkflowPreset {
  return (
    INDUSTRY_WORKFLOW_PRESETS.find((p) => p.id === sector) ?? INDUSTRY_WORKFLOW_PRESETS[0]
  );
}

export function getDefaultSlaHours(priority: ServiceTicketPriority, sector: IndustrySectorId): number {
  const base = getIndustryPreset(sector).defaultSlaHours;
  switch (priority) {
    case 'critical':
      return Math.max(2, Math.round(base * 0.25));
    case 'high':
      return Math.max(4, Math.round(base * 0.5));
    case 'medium':
      return base;
    case 'low':
      return Math.round(base * 2);
  }
}

export function calculateTravelAllowance(distanceKm: number, ratePerKm: number): number {
  const safeKm = Number.isFinite(distanceKm) && distanceKm > 0 ? Math.min(distanceKm, 5000) : 0;
  const safeRate = Number.isFinite(ratePerKm) && ratePerKm > 0 ? Math.min(ratePerKm, 500) : 0;
  return Math.round(safeKm * safeRate * 100) / 100;
}

export function computeOrderTotals(
  lineItems: Pick<OrderLineItem, 'quantity' | 'unitPrice'>[],
  discountPercent = 0,
  taxPercent = 18
): { subtotal: number; discountAmount: number; taxAmount: number; total: number } {
  const subtotalRaw = lineItems.reduce((sum, item) => {
    const qty = Number.isFinite(item.quantity) && item.quantity > 0 ? item.quantity : 0;
    const price = Number.isFinite(item.unitPrice) && item.unitPrice > 0 ? item.unitPrice : 0;
    return sum + qty * price;
  }, 0);
  const clampedDiscount = Math.max(0, Math.min(100, Number.isFinite(discountPercent) ? discountPercent : 0));
  const clampedTax = Math.max(0, Math.min(50, Number.isFinite(taxPercent) ? taxPercent : 0));
  const subtotal = Math.round(subtotalRaw * 100) / 100;
  const discountAmount = Math.round(subtotal * (clampedDiscount / 100) * 100) / 100;
  const taxable = Math.max(0, subtotal - discountAmount);
  const taxAmount = Math.round(taxable * (clampedTax / 100) * 100) / 100;
  const total = Math.round((taxable + taxAmount) * 100) / 100;
  return { subtotal, discountAmount, taxAmount, total };
}

export type SlaHealthState = 'met' | 'on_track' | 'due_soon' | 'breached';

export function evaluateSlaHealth(
  ticket: Pick<ServiceTicket, 'status' | 'slaDueIso' | 'resolvedAtIso'>,
  nowMs: number = Date.now()
): { state: SlaHealthState; label: string; hoursRemaining: number } {
  const dueMs = Date.parse(ticket.slaDueIso);
  if (!Number.isFinite(dueMs)) {
    return { state: 'on_track', label: 'No SLA date', hoursRemaining: 0 };
  }

  if (ticket.status === 'resolved' || ticket.status === 'closed') {
    const resolvedMs = Date.parse(ticket.resolvedAtIso || '');
    if (Number.isFinite(resolvedMs) && resolvedMs > dueMs) {
      const lateHours = Math.max(1, Math.round((resolvedMs - dueMs) / 3600000));
      return { state: 'breached', label: `Closed ${lateHours}h late`, hoursRemaining: -lateHours };
    }
    return { state: 'met', label: 'SLA Met', hoursRemaining: 0 };
  }

  const diffHours = (dueMs - nowMs) / 3600000;
  if (diffHours < 0) {
    return {
      state: 'breached',
      label: `Overdue ${Math.max(1, Math.round(Math.abs(diffHours)))}h`,
      hoursRemaining: Math.round(diffHours),
    };
  }
  if (diffHours <= 4) {
    return {
      state: 'due_soon',
      label: `Due in ${Math.max(1, Math.ceil(diffHours))}h`,
      hoursRemaining: Math.ceil(diffHours),
    };
  }
  return {
    state: 'on_track',
    label: `${Math.round(diffHours)}h left`,
    hoursRemaining: Math.round(diffHours),
  };
}

export function computeAmcRenewalStatus(
  contract: Pick<AmcContract, 'endDate' | 'status' | 'visitsPerYear' | 'visitsCompleted'>,
  todayIso: string = new Date().toISOString().slice(0, 10)
): {
  computedStatus: AmcContract['status'];
  daysRemaining: number;
  remainingVisits: number;
} {
  const remainingVisits = Math.max(0, Math.round((contract.visitsPerYear || 0) - (contract.visitsCompleted || 0)));
  if (contract.status === 'cancelled') {
    return { computedStatus: 'cancelled', daysRemaining: 0, remainingVisits };
  }
  const endMs = Date.parse(`${contract.endDate.slice(0, 10)}T23:59:59Z`);
  const todayMs = Date.parse(`${todayIso.slice(0, 10)}T00:00:00Z`);
  if (!Number.isFinite(endMs) || !Number.isFinite(todayMs)) {
    return { computedStatus: contract.status, daysRemaining: 0, remainingVisits };
  }
  const daysRemaining = Math.ceil((endMs - todayMs) / 86400000);
  if (daysRemaining < 0) {
    return { computedStatus: 'expired', daysRemaining, remainingVisits };
  }
  if (daysRemaining <= 30) {
    return { computedStatus: 'due_soon', daysRemaining, remainingVisits };
  }
  return { computedStatus: 'active', daysRemaining, remainingVisits };
}

export type StockHealth = 'in_stock' | 'low_stock' | 'out_of_stock';

export function computeInventoryStatus(
  item: Pick<InventoryItem, 'stockQty' | 'reorderLevel'>
): StockHealth {
  if (item.stockQty <= 0) return 'out_of_stock';
  if (item.stockQty <= Math.max(0, item.reorderLevel)) return 'low_stock';
  return 'in_stock';
}

export function computeCalibrationAlert(
  asset: Pick<EquipmentAsset, 'nextCalibrationDate' | 'warrantyUntil'>,
  todayIso: string = new Date().toISOString().slice(0, 10)
): { calibrationDueSoon: boolean; warrantyExpiringSoon: boolean } {
  const todayMs = Date.parse(`${todayIso.slice(0, 10)}T00:00:00Z`);
  const checkWithin30 = (dateStr: string) => {
    if (!dateStr) return false;
    const ms = Date.parse(`${dateStr.slice(0, 10)}T23:59:59Z`);
    if (!Number.isFinite(ms) || !Number.isFinite(todayMs)) return false;
    const days = Math.ceil((ms - todayMs) / 86400000);
    return days >= 0 && days <= 30;
  };
  return {
    calibrationDueSoon: checkWithin30(asset.nextCalibrationDate),
    warrantyExpiringSoon: checkWithin30(asset.warrantyUntil),
  };
}

export const SERVICE_TICKET_FLOW: Record<ServiceTicketStatus, ServiceTicketStatus[]> = {
  open: ['assigned', 'in_progress', 'resolved'],
  assigned: ['in_progress', 'resolved', 'open'],
  in_progress: ['resolved', 'closed'],
  resolved: ['closed', 'in_progress'],
  closed: [],
};

export function formatGeoPoint(lat: number | null, lng: number | null): string {
  if (lat === null || lng === null || !Number.isFinite(lat) || !Number.isFinite(lng)) {
    return 'Not geo-tagged';
  }
  return `${lat.toFixed(4)}, ${lng.toFixed(4)}`;
}

export function calculateEffezientBonusXp(params: {
  visits: Pick<FieldVisit, 'outcome' | 'expenseClaimed'>[];
  tickets: Pick<ServiceTicket, 'status'>[];
  orders: Pick<SalesOrder, 'status'>[];
}): number {
  let xp = 0;
  for (const v of params.visits) {
    xp += v.outcome === 'order_taken' ? 40 : 20;
  }
  for (const tk of params.tickets) {
    if (tk.status === 'resolved' || tk.status === 'closed') xp += 35;
  }
  for (const o of params.orders) {
    if (o.status === 'confirmed' || o.status === 'invoiced') xp += 30;
  }
  return xp;
}

export function generateDocCode(prefix: string, seqHint = 1): string {
  const now = new Date();
  const ym = `${now.getFullYear().toString().slice(-2)}${String(now.getMonth() + 1).padStart(2, '0')}`;
  const rnd = String(Math.floor(100 + Math.random() * 900));
  return `${prefix}-${ym}-${String(seqHint).padStart(2, '0')}${rnd}`;
}
