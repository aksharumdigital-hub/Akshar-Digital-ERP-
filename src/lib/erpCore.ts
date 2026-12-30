import type {
  AgencyTask,
  BusinessUnit,
  Client,
  CurrencyCode,
  ErpPermissionModule,
  Expense,
  Invoice,
  Lead,
  OrderLineItem,
  PermissionLevel,
  Project,
  SalesOrder,
  TeamMember,
  TimesheetEntry,
} from '../types/crm';

// ============================================================
// 1. 7-ROLE RBAC SYSTEM
// ============================================================

export type ErpRoleId =
  | 'super_admin'
  | 'account_manager'
  | 'creative_director'
  | 'team_member'
  | 'finance'
  | 'freelancer'
  | 'client';

export type ErpSectionId =
  | 'my_day'
  | 'dashboard'
  | 'crm_overview'
  | 'leads'
  | 'opportunities'
  | 'activities'
  | 'clients'
  | 'proposals'
  | 'client_portal'
  | 'projects'
  | 'tasks'
  | 'workforce'
  | 'finance'
  | 'audit_logs'
  | 'settings';

export interface ErpRoleMeta {
  id: ErpRoleId;
  label: string;
  shortLabel: string;
  description: string;
  allowedSections: ErpSectionId[];
  defaultPermissions: Record<ErpPermissionModule, PermissionLevel>;
}

export const ERP_ROLES: ErpRoleMeta[] = [
  {
    id: 'super_admin',
    label: 'Super Admin',
    shortLabel: 'Admin',
    description: 'Full agency access across CRM, projects, HR, payroll, finance, RBAC, and API settings.',
    allowedSections: [
      'my_day',
      'dashboard',
      'crm_overview',
      'leads',
      'opportunities',
      'activities',
      'clients',
      'proposals',
      'client_portal',
      'projects',
      'tasks',
      'workforce',
      'finance',
      'audit_logs',
      'settings',
    ],
    defaultPermissions: {
      my_day: 'admin',
      bi: 'admin',
      crm: 'admin',
      tasks: 'admin',
      projects: 'admin',
      discussions: 'admin',
      clients: 'admin',
      finance: 'admin',
      approvals: 'admin',
      rewards: 'admin',
      notifications: 'admin',
      workforce: 'admin',
    },
  },
  {
    id: 'account_manager',
    label: 'Account Manager',
    shortLabel: 'Account Mgr',
    description: 'Manages leads, proposals, client onboarding, retainers, portal approvals, and campaign briefs.',
    allowedSections: [
      'my_day',
      'dashboard',
      'crm_overview',
      'leads',
      'opportunities',
      'activities',
      'clients',
      'proposals',
      'client_portal',
      'projects',
      'tasks',
      'audit_logs',
    ],
    defaultPermissions: {
      my_day: 'edit',
      bi: 'view',
      crm: 'edit',
      tasks: 'edit',
      projects: 'edit',
      discussions: 'edit',
      clients: 'edit',
      finance: 'view',
      approvals: 'edit',
      rewards: 'view',
      notifications: 'edit',
      workforce: 'none',
    },
  },
  {
    id: 'creative_director',
    label: 'Creative Director',
    shortLabel: 'Creative Dir',
    description: 'Oversees projects, Gantt schedules, asset proofing versions, revision limits, and team capacity.',
    allowedSections: [
      'my_day',
      'dashboard',
      'clients',
      'client_portal',
      'projects',
      'tasks',
      'workforce',
      'audit_logs',
    ],
    defaultPermissions: {
      my_day: 'edit',
      bi: 'view',
      crm: 'view',
      tasks: 'admin',
      projects: 'admin',
      discussions: 'edit',
      clients: 'view',
      finance: 'none',
      approvals: 'admin',
      rewards: 'view',
      notifications: 'edit',
      workforce: 'view',
    },
  },
  {
    id: 'team_member',
    label: 'Team Member',
    shortLabel: 'Member',
    description: 'Executes assigned tasks, leads, activities, time tracking, attendance, and leave requests.',
    allowedSections: [
      'my_day',
      'crm_overview',
      'leads',
      'opportunities',
      'activities',
      'projects',
      'tasks',
      'workforce',
    ],
    defaultPermissions: {
      my_day: 'edit',
      bi: 'none',
      crm: 'edit',
      tasks: 'edit',
      projects: 'edit',
      discussions: 'edit',
      clients: 'view',
      finance: 'none',
      approvals: 'view',
      rewards: 'view',
      notifications: 'edit',
      workforce: 'view',
    },
  },
  {
    id: 'finance',
    label: 'Finance Manager',
    shortLabel: 'Finance',
    description: 'Controls invoicing, GST compliance, retainers, vendor expenses, P&L analytics, and payroll.',
    allowedSections: [
      'my_day',
      'dashboard',
      'clients',
      'proposals',
      'finance',
      'workforce',
      'audit_logs',
    ],
    defaultPermissions: {
      my_day: 'edit',
      bi: 'view',
      crm: 'view',
      tasks: 'view',
      projects: 'view',
      discussions: 'view',
      clients: 'view',
      finance: 'admin',
      approvals: 'edit',
      rewards: 'none',
      notifications: 'edit',
      workforce: 'edit',
    },
  },
  {
    id: 'freelancer',
    label: 'Freelancer',
    shortLabel: 'Freelancer',
    description: 'Focused access to assigned deliverables, asset proofs, billable time logs, and payout status.',
    allowedSections: ['my_day', 'projects', 'tasks', 'workforce'],
    defaultPermissions: {
      my_day: 'edit',
      bi: 'none',
      crm: 'none',
      tasks: 'edit',
      projects: 'view',
      discussions: 'edit',
      clients: 'none',
      finance: 'none',
      approvals: 'view',
      rewards: 'none',
      notifications: 'edit',
      workforce: 'none',
    },
  },
  {
    id: 'client',
    label: 'Client',
    shortLabel: 'Client',
    description: 'Dedicated portal to track project status, approve creative deliverables, and review/pay invoices.',
    allowedSections: ['client_portal'],
    defaultPermissions: {
      my_day: 'none',
      bi: 'none',
      crm: 'none',
      tasks: 'none',
      projects: 'none',
      discussions: 'none',
      clients: 'none',
      finance: 'none',
      approvals: 'edit',
      rewards: 'none',
      notifications: 'view',
      workforce: 'none',
    },
  },
];

export function getErpRoleMeta(roleId: ErpRoleId): ErpRoleMeta {
  return ERP_ROLES.find((r) => r.id === roleId) ?? ERP_ROLES[3];
}

export function inferErpRoleForUser(params: {
  isPrimaryAdmin: boolean;
  member?: Pick<TeamMember, 'role' | 'employmentType' | 'permissions'> | null;
}): ErpRoleId {
  if (params.isPrimaryAdmin) return 'super_admin';
  const m = params.member;
  if (!m) return 'team_member';

  const roleText = (m.role || '').toLowerCase();
  if (roleText.includes('client')) return 'client';
  if (m.employmentType === 'contractor' || roleText.includes('freelance')) return 'freelancer';
  if (roleText.includes('super admin') || m.permissions?.finance === 'admin' && m.permissions?.workforce === 'admin') {
    return 'super_admin';
  }
  if (roleText.includes('creative director') || roleText.includes('art director')) {
    return 'creative_director';
  }
  if (roleText.includes('finance') || roleText.includes('accountant') || roleText.includes('cfo')) {
    return 'finance';
  }
  if (roleText.includes('account manager') || roleText.includes('sales lead') || roleText.includes('bde')) {
    return 'account_manager';
  }
  return 'team_member';
}

export function canRoleAccessSection(roleId: ErpRoleId, section: ErpSectionId): boolean {
  return getErpRoleMeta(roleId).allowedSections.includes(section);
}

// ============================================================
// 2. CURRENCY, GST / TAX & QUOTATION HELPERS
// ============================================================

export const CURRENCY_TO_INR_RATE: Record<CurrencyCode, number> = {
  INR: 1,
  USD: 84,
  EUR: 91,
  GBP: 106,
};

export function convertToInr(amount: number, currency: CurrencyCode = 'INR'): number {
  const safe = Number.isFinite(amount) ? amount : 0;
  const rate = CURRENCY_TO_INR_RATE[currency] ?? 1;
  return Math.round(safe * rate * 100) / 100;
}

export function calculateQuotationTotals(params: {
  lineItems: Pick<OrderLineItem, 'quantity' | 'unitPrice'>[];
  discountPercent: number;
  taxPercent: number;
}): {
  subtotal: number;
  discountAmount: number;
  taxableAmount: number;
  taxAmount: number;
  total: number;
} {
  const subtotal = params.lineItems.reduce((sum, item) => {
    const qty = Number.isFinite(item.quantity) && item.quantity > 0 ? item.quantity : 0;
    const price = Number.isFinite(item.unitPrice) && item.unitPrice >= 0 ? item.unitPrice : 0;
    return sum + qty * price;
  }, 0);
  const discPct = Math.max(0, Math.min(100, Number.isFinite(params.discountPercent) ? params.discountPercent : 0));
  const taxPct = Math.max(0, Math.min(50, Number.isFinite(params.taxPercent) ? params.taxPercent : 0));

  const discountAmount = Math.round(subtotal * (discPct / 100) * 100) / 100;
  const taxableAmount = Math.max(0, Math.round((subtotal - discountAmount) * 100) / 100);
  const taxAmount = Math.round(taxableAmount * (taxPct / 100) * 100) / 100;
  const total = Math.round((taxableAmount + taxAmount) * 100) / 100;

  return {
    subtotal: Math.round(subtotal * 100) / 100,
    discountAmount,
    taxableAmount,
    taxAmount,
    total,
  };
}

export function generateNextOrderNumber(
  existing: Pick<SalesOrder, 'orderNumber'>[],
  year = new Date().getFullYear()
): string {
  const prefix = `QT-${year}-`;
  let maxSeq = 0;
  for (const row of existing) {
    if (row.orderNumber?.startsWith(prefix)) {
      const n = Number.parseInt(row.orderNumber.slice(prefix.length), 10);
      if (Number.isFinite(n) && n > maxSeq) maxSeq = n;
    }
  }
  return `${prefix}${String(maxSeq + 1).padStart(3, '0')}`;
}

export function calculateGstBreakdown(
  totalAmount: number,
  gstRatePercent = 18,
  supplyType: 'intra_state' | 'inter_state' | 'export' = 'intra_state'
): {
  baseAmount: number;
  cgst: number;
  sgst: number;
  igst: number;
  totalTax: number;
} {
  const safeTotal = Math.max(0, Number.isFinite(totalAmount) ? totalAmount : 0);
  if (supplyType === 'export' || gstRatePercent <= 0) {
    return { baseAmount: Math.round(safeTotal * 100) / 100, cgst: 0, sgst: 0, igst: 0, totalTax: 0 };
  }
  const safeRate = Math.min(50, gstRatePercent);
  const baseAmount = Math.round((safeTotal / (1 + safeRate / 100)) * 100) / 100;
  const totalTax = Math.round((safeTotal - baseAmount) * 100) / 100;
  if (supplyType === 'inter_state') {
    return { baseAmount, cgst: 0, sgst: 0, igst: totalTax, totalTax };
  }
  const half = Math.round((totalTax / 2) * 100) / 100;
  return {
    baseAmount,
    cgst: half,
    sgst: Math.round((totalTax - half) * 100) / 100,
    igst: 0,
    totalTax,
  };
}

// ============================================================
// 3. CREATIVE ASSET PROOFING & VERSION CONTROL
// ============================================================

export type ProofStatus = 'in_review' | 'revision_requested' | 'approved';

export interface ProofVersion {
  versionNumber: number;
  label: string;
  assetUrl: string;
  submittedBy: string;
  submittedAt: string;
  notes: string;
}

export interface CreativeProof {
  id: string;
  title: string;
  projectId: string;
  projectName: string;
  clientName: string;
  assetType: 'design' | 'video' | 'copy' | 'social' | 'deck' | 'web';
  status: ProofStatus;
  maxRevisions: number;
  revisionsUsed: number;
  currentVersion: number;
  versions: ProofVersion[];
  clientFeedback: string;
  dueDate: string;
  updatedAt: string;
}

export function sanitizeCreativeProofs(raw: unknown): CreativeProof[] {
  if (!Array.isArray(raw)) return [];
  const validStatuses: ProofStatus[] = ['in_review', 'revision_requested', 'approved'];
  const validTypes: CreativeProof['assetType'][] = ['design', 'video', 'copy', 'social', 'deck', 'web'];

  return raw
    .filter((item) => item && typeof item === 'object')
    .slice(0, 60)
    .map((item, idx) => {
      const o = item as Partial<CreativeProof>;
      const versionsRaw = Array.isArray(o.versions) ? o.versions : [];
      const versions: ProofVersion[] = versionsRaw
        .filter((v) => v && typeof v === 'object')
        .slice(0, 12)
        .map((v, vIdx) => ({
          versionNumber:
            typeof v.versionNumber === 'number' && v.versionNumber >= 1
              ? Math.floor(v.versionNumber)
              : vIdx + 1,
          label: String(v.label || `v${vIdx + 1}`).slice(0, 40),
          assetUrl: String(v.assetUrl || '').slice(0, 400),
          submittedBy: String(v.submittedBy || 'Creative Team').slice(0, 80),
          submittedAt: String(v.submittedAt || '').slice(0, 32),
          notes: String(v.notes || '').slice(0, 400),
        }));
      const maxRevisions =
        typeof o.maxRevisions === 'number' && Number.isFinite(o.maxRevisions)
          ? Math.max(1, Math.min(20, Math.floor(o.maxRevisions)))
          : 3;
      const revisionsUsed =
        typeof o.revisionsUsed === 'number' && Number.isFinite(o.revisionsUsed)
          ? Math.max(0, Math.min(99, Math.floor(o.revisionsUsed)))
          : 0;
      const currentVersion =
        versions.length > 0
          ? Math.max(...versions.map((v) => v.versionNumber))
          : Math.max(1, Number(o.currentVersion) || 1);

      return {
        id: String(o.id || `proof_${idx + 1}`).slice(0, 64),
        title: String(o.title || 'Untitled Deliverable').slice(0, 120),
        projectId: String(o.projectId || '').slice(0, 128),
        projectName: String(o.projectName || '').slice(0, 120),
        clientName: String(o.clientName || '').slice(0, 120),
        assetType: validTypes.includes(o.assetType as CreativeProof['assetType'])
          ? (o.assetType as CreativeProof['assetType'])
          : 'design',
        status: validStatuses.includes(o.status as ProofStatus)
          ? (o.status as ProofStatus)
          : 'in_review',
        maxRevisions,
        revisionsUsed,
        currentVersion,
        versions,
        clientFeedback: String(o.clientFeedback || '').slice(0, 600),
        dueDate: String(o.dueDate || '').slice(0, 32),
        updatedAt: String(o.updatedAt || '').slice(0, 32),
      };
    });
}

export function applyProofRevisionRequest(
  proof: CreativeProof,
  feedback: string,
  todayIso: string
): { allowed: boolean; updated: CreativeProof; reason?: string } {
  if (proof.revisionsUsed >= proof.maxRevisions) {
    return {
      allowed: false,
      updated: proof,
      reason: `Revision limit reached (${proof.revisionsUsed}/${proof.maxRevisions}). Add an out-of-scope change order or increase the limit.`,
    };
  }
  return {
    allowed: true,
    updated: {
      ...proof,
      status: 'revision_requested',
      revisionsUsed: proof.revisionsUsed + 1,
      clientFeedback: feedback.trim().slice(0, 600),
      updatedAt: todayIso,
    },
  };
}

// ============================================================
// 4. CONTRACTS & RETAINERS
// ============================================================

export type ContractStatus = 'draft' | 'active' | 'expiring_soon' | 'expired' | 'terminated';

export interface ClientContract {
  id: string;
  title: string;
  clientId: string;
  clientName: string;
  contractType: 'retainer' | 'project_sow' | 'nda' | 'msa';
  value: number;
  currency: CurrencyCode;
  startDate: string;
  endDate: string;
  status: ContractStatus;
  documentUrl: string;
  signedBy: string;
  notes: string;
}

export function sanitizeClientContracts(raw: unknown): ClientContract[] {
  if (!Array.isArray(raw)) return [];
  const validStatuses: ContractStatus[] = ['draft', 'active', 'expiring_soon', 'expired', 'terminated'];
  const validTypes: ClientContract['contractType'][] = ['retainer', 'project_sow', 'nda', 'msa'];
  const validCurrencies: CurrencyCode[] = ['INR', 'USD', 'EUR', 'GBP'];
  return raw
    .filter((c) => c && typeof c === 'object')
    .slice(0, 60)
    .map((c, idx) => {
      const o = c as Partial<ClientContract>;
      return {
        id: String(o.id || `ctr_${idx + 1}`).slice(0, 64),
        title: String(o.title || 'Service Agreement').slice(0, 120),
        clientId: String(o.clientId || '').slice(0, 128),
        clientName: String(o.clientName || '').slice(0, 120),
        contractType: validTypes.includes(o.contractType as ClientContract['contractType'])
          ? (o.contractType as ClientContract['contractType'])
          : 'retainer',
        value: typeof o.value === 'number' && Number.isFinite(o.value) ? Math.max(0, o.value) : 0,
        currency: validCurrencies.includes(o.currency as CurrencyCode)
          ? (o.currency as CurrencyCode)
          : 'INR',
        startDate: String(o.startDate || '').slice(0, 32),
        endDate: String(o.endDate || '').slice(0, 32),
        status: validStatuses.includes(o.status as ContractStatus)
          ? (o.status as ContractStatus)
          : 'active',
        documentUrl: String(o.documentUrl || '').slice(0, 400),
        signedBy: String(o.signedBy || '').slice(0, 100),
        notes: String(o.notes || '').slice(0, 500),
      };
    });
}

export interface RetainerPlan {
  id: string;
  clientId: string;
  clientName: string;
  clientEmail: string;
  planName: string;
  monthlyAmount: number;
  currency: CurrencyCode;
  gstPercent: number;
  billingDay: number;
  nextBillDate: string;
  businessUnit: BusinessUnit;
  status: 'active' | 'paused' | 'cancelled';
  deliverables: string;
}

export function sanitizeRetainerPlans(raw: unknown): RetainerPlan[] {
  if (!Array.isArray(raw)) return [];
  const validCurrencies: CurrencyCode[] = ['INR', 'USD', 'EUR', 'GBP'];
  const validUnits: BusinessUnit[] = ['ADCA', 'SB', 'SBS'];
  const validStatuses: RetainerPlan['status'][] = ['active', 'paused', 'cancelled'];
  return raw
    .filter((r) => r && typeof r === 'object')
    .slice(0, 60)
    .map((r, idx) => {
      const o = r as Partial<RetainerPlan>;
      return {
        id: String(o.id || `ret_${idx + 1}`).slice(0, 64),
        clientId: String(o.clientId || '').slice(0, 128),
        clientName: String(o.clientName || '').slice(0, 120),
        clientEmail: String(o.clientEmail || '').slice(0, 160),
        planName: String(o.planName || 'Monthly Retainer').slice(0, 120),
        monthlyAmount:
          typeof o.monthlyAmount === 'number' && Number.isFinite(o.monthlyAmount)
            ? Math.max(0, o.monthlyAmount)
            : 0,
        currency: validCurrencies.includes(o.currency as CurrencyCode)
          ? (o.currency as CurrencyCode)
          : 'INR',
        gstPercent:
          typeof o.gstPercent === 'number' && Number.isFinite(o.gstPercent)
            ? Math.max(0, Math.min(50, o.gstPercent))
            : 18,
        billingDay:
          typeof o.billingDay === 'number' && Number.isFinite(o.billingDay)
            ? Math.max(1, Math.min(28, Math.floor(o.billingDay)))
            : 1,
        nextBillDate: String(o.nextBillDate || '').slice(0, 32),
        businessUnit: validUnits.includes(o.businessUnit as BusinessUnit)
          ? (o.businessUnit as BusinessUnit)
          : 'ADCA',
        status: validStatuses.includes(o.status as RetainerPlan['status'])
          ? (o.status as RetainerPlan['status'])
          : 'active',
        deliverables: String(o.deliverables || '').slice(0, 400),
      };
    });
}

export function buildInvoiceFromRetainer(
  plan: RetainerPlan,
  invoiceNumber: string,
  issueDate: string
): Omit<Invoice, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'> {
  const gst = Math.round(plan.monthlyAmount * (plan.gstPercent / 100) * 100) / 100;
  const totalWithGst = Math.round((plan.monthlyAmount + gst) * 100) / 100;
  const issue = new Date(`${issueDate}T00:00:00Z`);
  if (!Number.isNaN(issue.getTime())) {
    issue.setUTCDate(issue.getUTCDate() + 14);
  }
  const dueDate = !Number.isNaN(issue.getTime())
    ? issue.toISOString().slice(0, 10)
    : issueDate;

  return {
    invoiceNumber,
    orderId: '',
    clientName: plan.clientName,
    clientEmail: plan.clientEmail,
    status: 'sent',
    currency: plan.currency,
    amount: totalWithGst,
    amountPaid: 0,
    issueDate,
    dueDate,
    driveFileId: '',
    businessUnit: plan.businessUnit,
    notes: `Retainer: ${plan.planName} | Base: ${plan.monthlyAmount} + GST (${plan.gstPercent}%): ${gst}${plan.deliverables ? ` | ${plan.deliverables}` : ''}`,
  };
}

// ============================================================
// 5. P&L PROFITABILITY, UTILIZATION & CHURN RISK ANALYTICS
// ============================================================

export interface ProfitLossRow {
  key: string;
  name: string;
  revenueInr: number;
  expensesInr: number;
  laborCostInr: number;
  netProfitInr: number;
  marginPercent: number;
  hoursLogged: number;
  overdueInr: number;
}

export interface ExecutiveErpKpis {
  mrrInr: number;
  totalRevenueInr: number;
  totalCollectedInr: number;
  overdueReceivablesInr: number;
  overdueCount: number;
  netProfitInr: number;
  avgMarginPercent: number;
  teamUtilizationPercent: number;
  billableHoursRatio: number;
  churnRiskClients: {
    clientName: string;
    riskLevel: 'high' | 'medium' | 'low';
    reasons: string[];
    overdueInr: number;
  }[];
  clientPnl: ProfitLossRow[];
  projectPnl: ProfitLossRow[];
}

export function computeErpProfitabilityAndKpis(params: {
  clients: Client[];
  projects: Project[];
  invoices: Invoice[];
  expenses: Expense[];
  retainers: RetainerPlan[];
  teamMembers: TeamMember[];
  timesheets: TimesheetEntry[];
  proofs: CreativeProof[];
}): ExecutiveErpKpis {
  const activeRetainerMrr = params.retainers
    .filter((r) => r.status === 'active')
    .reduce((s, r) => s + convertToInr(r.monthlyAmount, r.currency), 0);

  let totalRevenueInr = 0;
  let totalCollectedInr = 0;
  let overdueReceivablesInr = 0;
  let overdueCount = 0;

  const avgHourlyCost = (() => {
    const active = params.teamMembers.filter((m) => m.active && m.hourlyRate > 0);
    if (active.length === 0) return 600;
    return active.reduce((s, m) => s + m.hourlyRate, 0) / active.length;
  })();

  const clientRevMap = new Map<string, number>();
  const clientExpMap = new Map<string, number>();
  const clientOverdueMap = new Map<string, number>();
  const clientHoursMap = new Map<string, number>();

  for (const inv of params.invoices) {
    if (inv.status === 'void') continue;
    const amt = convertToInr(Math.max(0, inv.amount || 0), inv.currency);
    const paid =
      inv.status === 'paid'
        ? amt
        : Math.min(amt, convertToInr(Math.max(0, inv.amountPaid || 0), inv.currency));
    const bal = Math.max(0, amt - paid);
    totalRevenueInr += amt;
    totalCollectedInr += paid;

    const cKey = (inv.clientName || 'Unassigned').trim();
    clientRevMap.set(cKey, (clientRevMap.get(cKey) ?? 0) + amt);
    if (inv.status === 'overdue') {
      overdueCount += 1;
      overdueReceivablesInr += bal;
      clientOverdueMap.set(cKey, (clientOverdueMap.get(cKey) ?? 0) + bal);
    }
  }

  let totalExpensesInr = 0;
  for (const exp of params.expenses) {
    const amt = convertToInr(Math.max(0, exp.amount || 0), exp.currency);
    totalExpensesInr += amt;
    const cKey = (exp.clientName || 'Agency Overhead').trim();
    clientExpMap.set(cKey, (clientExpMap.get(cKey) ?? 0) + amt);
  }

  let totalHoursLogged = 0;
  let billableHours = 0;
  for (const ts of params.timesheets) {
    const hrs = Number.isFinite(ts.hours) ? Math.max(0, ts.hours) : 0;
    totalHoursLogged += hrs;
    if (ts.source === 'task_timer' || ts.source === 'activity_timer' || ts.linkedLeadId) {
      billableHours += hrs;
    }
  }

  for (const proj of params.projects) {
    const cKey = (proj.clientName || 'Internal').trim();
    const hrs = Number.isFinite(proj.hoursLogged) ? Math.max(0, proj.hoursLogged) : 0;
    clientHoursMap.set(cKey, (clientHoursMap.get(cKey) ?? 0) + hrs);
  }

  const totalWeeklyCapacity = params.teamMembers
    .filter((m) => m.active)
    .reduce((s, m) => s + (m.weeklyCapacityHours || 40), 0);
  const effectiveProjectHours = params.projects.reduce(
    (s, p) => s + (Number.isFinite(p.hoursLogged) ? Math.max(0, p.hoursLogged) : 0),
    0
  );
  const teamUtilizationPercent =
    totalWeeklyCapacity > 0
      ? Math.min(100, Math.round(((totalHoursLogged || effectiveProjectHours) / totalWeeklyCapacity) * 100))
      : 0;
  const billableHoursRatio =
    totalHoursLogged > 0 ? Math.round((billableHours / totalHoursLogged) * 100) : 0;

  // Build Client P&L rows
  const allClientNames = new Set<string>();
  params.clients.forEach((c) => allClientNames.add(c.name.trim()));
  clientRevMap.forEach((_v, k) => allClientNames.add(k));
  clientExpMap.forEach((_v, k) => {
    if (k !== 'Agency Overhead') allClientNames.add(k);
  });

  const clientPnl: ProfitLossRow[] = Array.from(allClientNames)
    .filter(Boolean)
    .map((name) => {
      const revenueInr = Math.round(clientRevMap.get(name) ?? 0);
      const expensesInr = Math.round(clientExpMap.get(name) ?? 0);
      const hoursLogged = Math.round((clientHoursMap.get(name) ?? 0) * 10) / 10;
      const laborCostInr = Math.round(hoursLogged * avgHourlyCost);
      const netProfitInr = revenueInr - expensesInr - laborCostInr;
      const marginPercent = revenueInr > 0 ? Math.round((netProfitInr / revenueInr) * 100) : 0;
      const overdueInr = Math.round(clientOverdueMap.get(name) ?? 0);
      return {
        key: name,
        name,
        revenueInr,
        expensesInr,
        laborCostInr,
        netProfitInr,
        marginPercent,
        hoursLogged,
        overdueInr,
      };
    })
    .sort((a, b) => b.revenueInr - a.revenueInr);

  // Build Project P&L rows
  const projectPnl: ProfitLossRow[] = params.projects
    .map((proj) => {
      const revenueInr = Math.round(proj.budget || 0);
      const hoursLogged = Math.round((proj.hoursLogged || 0) * 10) / 10;
      const laborCostInr = Math.round(hoursLogged * avgHourlyCost);
      const relatedExp = Math.round(
        params.expenses
          .filter(
            (e) =>
              e.clientName.toLowerCase() === proj.clientName.toLowerCase() &&
              e.billable
          )
          .reduce((s, e) => s + convertToInr(e.amount || 0, e.currency), 0)
      );
      const expensesInr = relatedExp;
      const netProfitInr = revenueInr - expensesInr - laborCostInr;
      const marginPercent = revenueInr > 0 ? Math.round((netProfitInr / revenueInr) * 100) : 0;
      return {
        key: proj.id,
        name: proj.name,
        revenueInr,
        expensesInr,
        laborCostInr,
        netProfitInr,
        marginPercent,
        hoursLogged,
        overdueInr: Math.round(clientOverdueMap.get(proj.clientName) ?? 0),
      };
    })
    .sort((a, b) => b.revenueInr - a.revenueInr);

  const totalLaborCostInr = Math.round((totalHoursLogged || effectiveProjectHours) * avgHourlyCost);
  const netProfitInr = Math.round(totalRevenueInr - totalExpensesInr - totalLaborCostInr);
  const avgMarginPercent =
    totalRevenueInr > 0 ? Math.round((netProfitInr / totalRevenueInr) * 100) : 0;

  // Client Churn Risk watch list
  const churnRiskClients = params.clients
    .filter((c) => c.status !== 'inactive')
    .map((c) => {
      const overdueInr = Math.round(clientOverdueMap.get(c.name.trim()) ?? 0);
      const stalledProjects = params.projects.filter(
        (p) => p.clientName === c.name && p.status === 'on_hold'
      ).length;
      const revisionMaxed = params.proofs.filter(
        (p) => p.clientName === c.name && p.revisionsUsed >= p.maxRevisions && p.status !== 'approved'
      ).length;
      const reasons: string[] = [];
      let score = 0;
      if (overdueInr > 0) {
        score += 2;
        reasons.push(`Overdue invoice balance`);
      }
      if (stalledProjects > 0) {
        score += 1;
        reasons.push(`${stalledProjects} project(s) on hold`);
      }
      if (revisionMaxed > 0) {
        score += 1;
        reasons.push(`${revisionMaxed} deliverable(s) at revision limit`);
      }
      const riskLevel: 'high' | 'medium' | 'low' =
        score >= 2 ? 'high' : score === 1 ? 'medium' : 'low';
      return { clientName: c.name, riskLevel, reasons, overdueInr };
    })
    .filter((c) => c.riskLevel !== 'low')
    .sort((a, b) => (a.riskLevel === 'high' ? -1 : 1) - (b.riskLevel === 'high' ? -1 : 1));

  // Derive MRR: active retainer plans, falling back to average monthly collected if none
  const mrrInr =
    activeRetainerMrr > 0
      ? Math.round(activeRetainerMrr)
      : Math.round(
          params.clients
            .filter((c) => c.status === 'active' && c.retainerTier !== 'project')
            .reduce((s, c) => {
              const tierMap = { enterprise: 120000, growth: 60000, advisory: 40000, project: 0 };
              return s + (tierMap[c.retainerTier] ?? 0);
            }, 0)
        );

  return {
    mrrInr,
    totalRevenueInr: Math.round(totalRevenueInr),
    totalCollectedInr: Math.round(totalCollectedInr),
    overdueReceivablesInr: Math.round(overdueReceivablesInr),
    overdueCount,
    netProfitInr,
    avgMarginPercent,
    teamUtilizationPercent,
    billableHoursRatio,
    churnRiskClients,
    clientPnl,
    projectPnl,
  };
}

// ============================================================
// 6. ERP AUDIT LOG, INTEGRATIONS & API READINESS
// ============================================================

export interface ErpAuditEntry {
  id: string;
  module: 'crm' | 'projects' | 'finance' | 'workforce' | 'portal' | 'system';
  action: string;
  summary: string;
  actorName: string;
  actorRole: ErpRoleId;
  timestampIso: string;
}

export function sanitizeAuditLog(raw: unknown): ErpAuditEntry[] {
  if (!Array.isArray(raw)) return [];
  const validMods: ErpAuditEntry['module'][] = ['crm', 'projects', 'finance', 'workforce', 'portal', 'system'];
  return raw
    .filter((e) => e && typeof e === 'object')
    .slice(0, 200)
    .map((e, idx) => {
      const o = e as Partial<ErpAuditEntry>;
      return {
        id: String(o.id || `aud_${idx + 1}`).slice(0, 64),
        module: validMods.includes(o.module as ErpAuditEntry['module'])
          ? (o.module as ErpAuditEntry['module'])
          : 'system',
        action: String(o.action || 'updated').slice(0, 60),
        summary: String(o.summary || '').slice(0, 280),
        actorName: String(o.actorName || 'System').slice(0, 80),
        actorRole: (o.actorRole as ErpRoleId) || 'team_member',
        timestampIso: String(o.timestampIso || new Date().toISOString()).slice(0, 32),
      };
    });
}

export function appendAuditEntry(
  existing: ErpAuditEntry[],
  entry: Omit<ErpAuditEntry, 'id' | 'timestampIso'>
): ErpAuditEntry[] {
  const next: ErpAuditEntry = {
    ...entry,
    id: `aud_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    timestampIso: new Date().toISOString(),
  };
  return [next, ...existing].slice(0, 200);
}

export interface ErpIntegrationConfig {
  emailProvider: 'gmail' | 'resend' | 'smtp';
  emailEnabled: boolean;
  slackWebhookUrl: string;
  slackEnabled: boolean;
  whatsappEnabled: boolean;
  whatsappBusinessNumber: string;
  paymentGateway: 'razorpay' | 'stripe' | 'manual';
  paymentEnabled: boolean;
  cloudStorage: 'google_drive' | 's3' | 'gcs';
  storageEnabled: boolean;
  restWebhookEndpoint: string;
  graphqlEndpoint: string;
}

export const DEFAULT_ERP_INTEGRATIONS: ErpIntegrationConfig = {
  emailProvider: 'gmail',
  emailEnabled: true,
  slackWebhookUrl: '',
  slackEnabled: false,
  whatsappEnabled: true,
  whatsappBusinessNumber: '',
  paymentGateway: 'razorpay',
  paymentEnabled: false,
  cloudStorage: 'google_drive',
  storageEnabled: true,
  restWebhookEndpoint: '/api/v1/webhooks/erp',
  graphqlEndpoint: '/api/graphql',
};

export function sanitizeErpIntegrations(raw: unknown): ErpIntegrationConfig {
  if (!raw || typeof raw !== 'object') return { ...DEFAULT_ERP_INTEGRATIONS };
  const o = raw as Partial<ErpIntegrationConfig>;
  return {
    emailProvider:
      o.emailProvider === 'resend' || o.emailProvider === 'smtp' ? o.emailProvider : 'gmail',
    emailEnabled: Boolean(o.emailEnabled),
    slackWebhookUrl: String(o.slackWebhookUrl || '').slice(0, 300),
    slackEnabled: Boolean(o.slackEnabled),
    whatsappEnabled: Boolean(o.whatsappEnabled),
    whatsappBusinessNumber: String(o.whatsappBusinessNumber || '').slice(0, 40),
    paymentGateway:
      o.paymentGateway === 'stripe' || o.paymentGateway === 'manual' ? o.paymentGateway : 'razorpay',
    paymentEnabled: Boolean(o.paymentEnabled),
    cloudStorage:
      o.cloudStorage === 's3' || o.cloudStorage === 'gcs' ? o.cloudStorage : 'google_drive',
    storageEnabled: Boolean(o.storageEnabled),
    restWebhookEndpoint: String(o.restWebhookEndpoint || '/api/v1/webhooks/erp').slice(0, 200),
    graphqlEndpoint: String(o.graphqlEndpoint || '/api/graphql').slice(0, 200),
  };
}

// ============================================================
// 7. GLOBAL SEARCH ACROSS ERP
// ============================================================

export interface GlobalSearchResult {
  id: string;
  type: 'lead' | 'client' | 'project' | 'task' | 'invoice' | 'proposal' | 'member';
  title: string;
  subtitle: string;
  section: ErpSectionId;
}

export function runGlobalErpSearch(
  query: string,
  data: {
    leads: Lead[];
    clients: Client[];
    projects: Project[];
    tasks: AgencyTask[];
    invoices: Invoice[];
    salesOrders: SalesOrder[];
    teamMembers: TeamMember[];
  },
  allowedSections: ErpSectionId[]
): GlobalSearchResult[] {
  const q = query.trim().toLowerCase();
  if (!q) return [];
  const allow = new Set(allowedSections);
  const results: GlobalSearchResult[] = [];

  if (allow.has('leads') || allow.has('opportunities')) {
    for (const l of data.leads) {
      if (
        `${l.title} ${l.company} ${l.contactName} ${l.leadCode || ''}`.toLowerCase().includes(q)
      ) {
        const isOpp = l.recordType === 'opportunity';
        results.push({
          id: `lead:${l.id}`,
          type: 'lead',
          title: l.company || l.title,
          subtitle: `${isOpp ? 'Opportunity' : 'Lead'} · ${l.title}`,
          section: isOpp ? 'opportunities' : 'leads',
        });
      }
      if (results.length >= 30) break;
    }
  }
  if (allow.has('clients')) {
    for (const c of data.clients) {
      if (`${c.name} ${c.primaryContact} ${c.email} ${c.industry}`.toLowerCase().includes(q)) {
        results.push({
          id: `client:${c.id}`,
          type: 'client',
          title: c.name,
          subtitle: `Client · ${c.primaryContact || c.status}`,
          section: 'clients',
        });
      }
    }
  }
  if (allow.has('projects')) {
    for (const p of data.projects) {
      if (`${p.name} ${p.clientName} ${p.serviceType}`.toLowerCase().includes(q)) {
        results.push({
          id: `project:${p.id}`,
          type: 'project',
          title: p.name,
          subtitle: `Project · ${p.clientName}`,
          section: 'projects',
        });
      }
    }
  }
  if (allow.has('tasks')) {
    for (const t of data.tasks) {
      if (`${t.title} ${t.description} ${t.assignedToName || ''}`.toLowerCase().includes(q)) {
        results.push({
          id: `task:${t.id}`,
          type: 'task',
          title: t.title,
          subtitle: `Task · ${t.status.replace('_', ' ')}`,
          section: 'tasks',
        });
      }
    }
  }
  if (allow.has('finance')) {
    for (const inv of data.invoices) {
      if (`${inv.invoiceNumber} ${inv.clientName}`.toLowerCase().includes(q)) {
        results.push({
          id: `invoice:${inv.id}`,
          type: 'invoice',
          title: inv.invoiceNumber,
          subtitle: `Invoice · ${inv.clientName} (${inv.status})`,
          section: 'finance',
        });
      }
    }
  }
  if (allow.has('proposals')) {
    for (const o of data.salesOrders) {
      if (`${o.orderNumber} ${o.clientName}`.toLowerCase().includes(q)) {
        results.push({
          id: `order:${o.id}`,
          type: 'proposal',
          title: o.orderNumber,
          subtitle: `Proposal · ${o.clientName} (${o.status})`,
          section: 'proposals',
        });
      }
    }
  }
  if (allow.has('workforce')) {
    for (const m of data.teamMembers) {
      if (`${m.name} ${m.role} ${m.email}`.toLowerCase().includes(q)) {
        results.push({
          id: `member:${m.id}`,
          type: 'member',
          title: m.name,
          subtitle: `${m.role} · ${m.employmentType.replace('_', ' ')}`,
          section: 'workforce',
        });
      }
    }
  }

  return results.slice(0, 24);
}

// ============================================================
// 8. CSV DOWNLOAD UTILITY
// ============================================================

export function escapeCsvCell(val: string | number | boolean | null | undefined): string {
  const s = val == null ? '' : String(val);
  if (/[",\n\r]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
  return s;
}

export function buildProfitLossCsv(rows: ProfitLossRow[], label: string): string {
  const header = [label, 'Revenue (INR)', 'Expenses (INR)', 'Labor Cost (INR)', 'Net Profit (INR)', 'Margin %', 'Hours Logged', 'Overdue (INR)'];
  const lines = rows.map((r) =>
    [r.name, r.revenueInr, r.expensesInr, r.laborCostInr, r.netProfitInr, r.marginPercent, r.hoursLogged, r.overdueInr]
      .map(escapeCsvCell)
      .join(',')
  );
  return [header.join(','), ...lines].join('\n');
}

export function buildAuditLogCsv(entries: ErpAuditEntry[]): string {
  const header = ['Timestamp', 'Module', 'Action', 'Actor', 'Role', 'Summary'];
  const lines = entries.map((e) =>
    [e.timestampIso, e.module, e.action, e.actorName, e.actorRole, e.summary]
      .map(escapeCsvCell)
      .join(',')
  );
  return [header.join(','), ...lines].join('\n');
}

export function triggerCsvDownload(filename: string, csvContent: string): void {
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
