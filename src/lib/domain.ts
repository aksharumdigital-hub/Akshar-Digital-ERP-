import type {
  AgencyTask,
  ApprovalCategory,
  ApprovalItem,
  AttendanceRecord,
  AttendanceStatus,
  BusinessUnit,
  CurrencyCode,
  Department,
  EmploymentType,
  Expense,
  ExpenseCategory,
  FunctionalTeam,
  Invoice,
  Lead,
  LeadActivityKey,
  LeadActivityStatus,
  LeadRecordType,
  LeadStage,
  LeaveRequest,
  LeaveStatus,
  LeaveType,
  OrderLineItem,
  Project,
  ProjectStatus,
  RetainerTier,
  SalesOrder,
  TeamMember,
  WorkflowRule,
  WorkflowTrigger,
} from '../types/crm';

export const PIPELINE_STAGES: {
  id: LeadStage;
  label: string;
  defaultProbability: number;
  accentClass: string;
}[] = [
  { id: 'new', label: 'New', defaultProbability: 15, accentClass: 'text-[#525866]' },
  { id: 'qualified', label: 'Qualified', defaultProbability: 30, accentClass: 'text-[#4F46E5]' },
  { id: 'discovery', label: 'Discovery', defaultProbability: 45, accentClass: 'text-[#0284C7]' },
  { id: 'proposal', label: 'Proposal', defaultProbability: 65, accentClass: 'text-[#B45309]' },
  { id: 'negotiation', label: 'Negotiation', defaultProbability: 85, accentClass: 'text-[#8A6D00]' },
  { id: 'won', label: 'Won', defaultProbability: 100, accentClass: 'text-[#15803D]' },
  { id: 'lost', label: 'Lost', defaultProbability: 0, accentClass: 'text-[#DC2626]' },
];

export const STAGE_LABELS: Record<LeadStage, string> = {
  new: 'New',
  qualified: 'Qualified',
  discovery: 'Discovery',
  proposal: 'Proposal',
  negotiation: 'Negotiation',
  won: 'Won',
  lost: 'Lost',
};

export const TRIGGER_LABELS: Record<WorkflowTrigger, string> = {
  lead_created: 'Lead created',
  stage_changed: 'Deal stage changed',
  quote_sent: 'Quotation sent',
  quote_confirmed: 'Sales order confirmed',
  meeting_scheduled: 'Meeting scheduled',
};

export const AGENCY_SERVICES = [
  'Brand Identity & Strategy',
  'Web Design & Development',
  'Social Media Retainer',
  'Performance Marketing',
  'Video & Motion Production',
  'UI/UX Product Design',
  'SEO & Content Marketing',
];

export const LEAD_SOURCES = [
  'Inbound Website',
  'Referral',
  'LinkedIn',
  'Google Search',
  'Outbound Email',
  'Event / Conference',
];

export function getDefaultProbabilityForStage(stage: LeadStage): number {
  const match = PIPELINE_STAGES.find((s) => s.id === stage);
  return match ? match.defaultProbability : 20;
}

export interface LeadActivityMeta {
  key: LeadActivityKey;
  order: number;
  label: string;
  group: 'verification_outreach' | 'cold_calls' | 'follow_ups' | 'closing';
}

export const LEAD_ACTIVITY_GROUPS: {
  id: LeadActivityMeta['group'];
  label: string;
}[] = [
  { id: 'verification_outreach', label: 'Verification & Outreach' },
  { id: 'cold_calls', label: 'Cold Calls (Attempts 1–4)' },
  { id: 'follow_ups', label: 'Follow-Ups' },
  { id: 'closing', label: 'Meetings, Quote & Onboarding' },
];

export const LEAD_ACTIVITIES: LeadActivityMeta[] = [
  { key: 'data_gathering', order: 1, label: 'Lead Data Gathering & Verification', group: 'verification_outreach' },
  { key: 'outreach_whatsapp', order: 2, label: 'Outreach on WhatsApp', group: 'verification_outreach' },
  { key: 'outreach_instagram', order: 3, label: 'Outreach on Instagram', group: 'verification_outreach' },
  { key: 'outreach_facebook', order: 4, label: 'Outreach on Facebook', group: 'verification_outreach' },
  { key: 'outreach_mail', order: 5, label: 'Outreach Mail', group: 'verification_outreach' },
  { key: 'cold_call_1', order: 6, label: '1st Attempt Cold Call', group: 'cold_calls' },
  { key: 'cold_call_2', order: 7, label: '2nd Attempt Cold Call', group: 'cold_calls' },
  { key: 'cold_call_3', order: 8, label: '3rd Attempt Cold Call', group: 'cold_calls' },
  { key: 'cold_call_4', order: 9, label: '4th Attempt Cold Call', group: 'cold_calls' },
  { key: 'followup_whatsapp', order: 10, label: 'Follow-Up On WhatsApp', group: 'follow_ups' },
  { key: 'followup_mail', order: 11, label: 'Follow-Up On Mail', group: 'follow_ups' },
  { key: 'followup_call_1', order: 12, label: '1st Follow-Up Call', group: 'follow_ups' },
  { key: 'followup_call_2', order: 13, label: '2nd Follow-Up Call', group: 'follow_ups' },
  { key: 'followup_call_3', order: 14, label: '3rd Follow-Up Call', group: 'follow_ups' },
  { key: 'followup_call_4', order: 15, label: '4th Follow-Up Call', group: 'follow_ups' },
  { key: 'quick_pitch_meeting', order: 16, label: 'Quick Pitch Meeting', group: 'closing' },
  { key: 'create_pitch_deck', order: 17, label: 'Create a Pitch Deck', group: 'closing' },
  { key: 'prepare_quote', order: 18, label: 'Prepare a Quote', group: 'closing' },
  { key: 'followup_quote', order: 19, label: 'Follow-Up On Quote', group: 'closing' },
  { key: 'negotiation_meeting', order: 20, label: 'Negotiation Meeting', group: 'closing' },
  { key: 'onboarding_formalities', order: 21, label: 'Onboarding Formalities [Contract & Onboarding Mail]', group: 'closing' },
  { key: 'invoice_payment', order: 22, label: 'Prepare Invoice & Collect Payment', group: 'closing' },
];

export const LEAD_ACTIVITY_KEYS: LeadActivityKey[] = LEAD_ACTIVITIES.map((a) => a.key);

export function getLeadRecordType(lead: Pick<Lead, 'recordType'>): LeadRecordType {
  return lead.recordType === 'lead' ? 'lead' : 'opportunity';
}

export function generateNextLeadCode(
  existingLeads: Pick<Lead, 'leadCode'>[],
  year = 2026
): string {
  const prefix = `LD-${year}-`;
  let maxSeq = 0;
  for (const lead of existingLeads) {
    const code = lead.leadCode || '';
    if (code.startsWith(prefix)) {
      const parsed = Number.parseInt(code.slice(prefix.length), 10);
      if (Number.isFinite(parsed) && parsed > maxSeq) {
        maxSeq = parsed;
      }
    }
  }
  return `${prefix}${String(maxSeq + 1).padStart(3, '0')}`;
}

export interface LeadActivityProgress {
  total: number;
  done: number;
  na: number;
  pending: number;
  percent: number;
  nextPendingLabel: string | null;
}

export function calculateLeadActivityProgress(
  activities?: Partial<Record<LeadActivityKey, LeadActivityStatus>>
): LeadActivityProgress {
  const total = LEAD_ACTIVITIES.length;
  let done = 0;
  let na = 0;
  let nextPendingLabel: string | null = null;

  for (const step of LEAD_ACTIVITIES) {
    const status = activities?.[step.key] ?? 'pending';
    if (status === 'done') {
      done += 1;
    } else if (status === 'na') {
      na += 1;
    } else if (!nextPendingLabel) {
      nextPendingLabel = step.label;
    }
  }

  const applicable = total - na;
  const pending = Math.max(0, applicable - done);
  const percent = applicable > 0 ? Math.round((done / applicable) * 100) : 100;

  return { total, done, na, pending, percent, nextPendingLabel };
}

export function getSafeHttpUrl(raw?: string): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  try {
    const candidate = /^https?:\/\//i.test(trimmed) ? trimmed : trimmed.includes('.') ? `https://${trimmed}` : '';
    if (!candidate) return null;
    const url = new URL(candidate);
    if (url.protocol !== 'http:' && url.protocol !== 'https:') return null;
    return url.toString();
  } catch {
    return null;
  }
}

export interface PipelineSummary {
  totalDeals: number;
  openDeals: number;
  wonDeals: number;
  lostDeals: number;
  totalPipelineValue: number;
  weightedForecast: number;
  wonValue: number;
  winRatePercent: number;
}

export function calculatePipelineSummary(leads: Lead[]): PipelineSummary {
  let openDeals = 0;
  let wonDeals = 0;
  let lostDeals = 0;
  let totalPipelineValue = 0;
  let weightedForecast = 0;
  let wonValue = 0;

  for (const lead of leads) {
    const rev = Number.isFinite(lead.expectedRevenue) ? Math.max(0, lead.expectedRevenue) : 0;
    const prob = Number.isFinite(lead.probability)
      ? Math.min(100, Math.max(0, lead.probability))
      : 0;

    if (lead.stage === 'won') {
      wonDeals += 1;
      wonValue += rev;
    } else if (lead.stage === 'lost') {
      lostDeals += 1;
    } else {
      openDeals += 1;
      totalPipelineValue += rev;
      weightedForecast += (rev * prob) / 100;
    }
  }

  const closedCount = wonDeals + lostDeals;
  const winRatePercent = closedCount > 0 ? Math.round((wonDeals / closedCount) * 100) : 0;

  return {
    totalDeals: leads.length,
    openDeals,
    wonDeals,
    lostDeals,
    totalPipelineValue: Math.round(totalPipelineValue * 100) / 100,
    weightedForecast: Math.round(weightedForecast * 100) / 100,
    wonValue: Math.round(wonValue * 100) / 100,
    winRatePercent,
  };
}

export interface OrderTotals {
  subtotal: number;
  discountAmount: number;
  taxableAmount: number;
  taxAmount: number;
  total: number;
}

export function calculateOrderTotals(
  lineItems: Pick<OrderLineItem, 'quantity' | 'unitPrice'>[],
  discountPercent: number,
  taxPercent: number
): OrderTotals {
  const safeDiscount = Math.min(100, Math.max(0, Number.isFinite(discountPercent) ? discountPercent : 0));
  const safeTax = Math.min(50, Math.max(0, Number.isFinite(taxPercent) ? taxPercent : 0));

  const subtotalRaw = lineItems.reduce((sum, item) => {
    const qty = Number.isFinite(item.quantity) ? Math.max(0, item.quantity) : 0;
    const price = Number.isFinite(item.unitPrice) ? Math.max(0, item.unitPrice) : 0;
    return sum + qty * price;
  }, 0);

  const subtotal = Math.round(subtotalRaw * 100) / 100;
  const discountAmount = Math.round(((subtotal * safeDiscount) / 100) * 100) / 100;
  const taxableAmount = Math.max(0, Math.round((subtotal - discountAmount) * 100) / 100);
  const taxAmount = Math.round(((taxableAmount * safeTax) / 100) * 100) / 100;
  const total = Math.round((taxableAmount + taxAmount) * 100) / 100;

  return { subtotal, discountAmount, taxableAmount, taxAmount, total };
}

export function formatCurrency(amount: number, currency: CurrencyCode = 'USD'): string {
  const safeAmount = Number.isFinite(amount) ? amount : 0;
  const locale = currency === 'INR' ? 'en-IN' : currency === 'GBP' ? 'en-GB' : currency === 'EUR' ? 'de-DE' : 'en-US';
  return new Intl.NumberFormat(locale, {
    style: 'currency',
    currency,
    maximumFractionDigits: safeAmount % 1 === 0 ? 0 : 2,
  }).format(safeAmount);
}

export function generateNextOrderNumber(existingOrders: Pick<SalesOrder, 'orderNumber'>[], year = 2026): string {
  const prefix = `SO-${year}-`;
  let maxSeq = 0;
  for (const order of existingOrders) {
    if (order.orderNumber.startsWith(prefix)) {
      const parsed = Number.parseInt(order.orderNumber.slice(prefix.length), 10);
      if (Number.isFinite(parsed) && parsed > maxSeq) {
        maxSeq = parsed;
      }
    }
  }
  return `${prefix}${String(maxSeq + 1).padStart(3, '0')}`;
}

export function isTerminalOrderStatus(status: SalesOrder['status']): boolean {
  return status === 'invoiced' || status === 'cancelled';
}

export interface WorkflowContext {
  title: string;
  company?: string;
  stage?: string;
  source?: string;
  expectedRevenue?: number;
  total?: number;
  orderNumber?: string;
}

export function evaluateWorkflowCondition(rule: WorkflowRule, context: WorkflowContext): boolean {
  if (!rule.enabled) return false;
  if (rule.conditionField === 'none' || rule.conditionOperator === 'always') {
    return true;
  }

  const rawValue = context[rule.conditionField];
  if (rawValue === undefined || rawValue === null) {
    return false;
  }

  if (rule.conditionOperator === 'gte' || rule.conditionOperator === 'lte') {
    const actualNum = Number(rawValue);
    const targetNum = Number(rule.conditionValue);
    if (!Number.isFinite(actualNum) || !Number.isFinite(targetNum)) return false;
    return rule.conditionOperator === 'gte' ? actualNum >= targetNum : actualNum <= targetNum;
  }

  if (rule.conditionOperator === 'equals') {
    return String(rawValue).trim().toLowerCase() === rule.conditionValue.trim().toLowerCase();
  }

  return false;
}

export function renderWorkflowTemplate(template: string, context: WorkflowContext): string {
  return template
    .replaceAll('{{title}}', context.title || '')
    .replaceAll('{{company}}', context.company || context.title || '')
    .replaceAll('{{stage}}', context.stage ? (STAGE_LABELS[context.stage as LeadStage] ?? context.stage) : '')
    .replaceAll('{{source}}', context.source || '')
    .replaceAll('{{expectedRevenue}}', String(context.expectedRevenue ?? 0))
    .replaceAll('{{total}}', String(context.total ?? 0))
    .replaceAll('{{orderNumber}}', context.orderNumber || '');
}

export function getMatchingWorkflows(
  rules: WorkflowRule[],
  trigger: WorkflowTrigger,
  context: WorkflowContext
): WorkflowRule[] {
  return rules.filter(
    (rule) => rule.enabled && rule.triggerEvent === trigger && evaluateWorkflowCondition(rule, context)
  );
}

export interface TaskBuckets {
  overdue: AgencyTask[];
  today: AgencyTask[];
  upcoming: AgencyTask[];
  completed: AgencyTask[];
}

export function bucketTasksByDate(tasks: AgencyTask[], todayIso: string): TaskBuckets {
  const overdue: AgencyTask[] = [];
  const today: AgencyTask[] = [];
  const upcoming: AgencyTask[] = [];
  const completed: AgencyTask[] = [];

  for (const task of tasks) {
    if (task.status === 'done') {
      completed.push(task);
      continue;
    }
    if (!task.dueDate || task.dueDate === todayIso) {
      today.push(task);
    } else if (task.dueDate < todayIso) {
      overdue.push(task);
    } else {
      upcoming.push(task);
    }
  }

  const priorityRank: Record<AgencyTask['priority'], number> = { high: 0, medium: 1, low: 2 };
  const sortFn = (a: AgencyTask, b: AgencyTask) => {
    const pDiff = priorityRank[a.priority] - priorityRank[b.priority];
    if (pDiff !== 0) return pDiff;
    return (a.dueDate || '').localeCompare(b.dueDate || '');
  };

  overdue.sort(sortFn);
  today.sort(sortFn);
  upcoming.sort(sortFn);
  return { overdue, today, upcoming, completed };
}

export function buildQuotationDocumentText(order: SalesOrder): string {
  const lines: string[] = [
    `AKSHAR DIGITAL CREATIVE AGENCY — SALES ${order.status === 'draft' || order.status === 'sent' ? 'QUOTATION' : 'ORDER'}`,
    `Order Number: ${order.orderNumber}`,
    `Status: ${order.status.toUpperCase()}`,
    `Client: ${order.clientName}`,
    order.clientEmail ? `Email: ${order.clientEmail}` : '',
    order.validUntil ? `Valid Until: ${order.validUntil}` : '',
    '',
    'LINE ITEMS',
    '----------------------------------------------------------------',
    ...order.lineItems.map(
      (item, idx) =>
        `${idx + 1}. ${item.description} — Qty ${item.quantity} x ${formatCurrency(item.unitPrice, order.currency)} = ${formatCurrency(item.quantity * item.unitPrice, order.currency)}`
    ),
    '----------------------------------------------------------------',
    `Subtotal: ${formatCurrency(order.subtotal, order.currency)}`,
    `Discount (${order.discountPercent}%): -${formatCurrency((order.subtotal * order.discountPercent) / 100, order.currency)}`,
    `Tax (${order.taxPercent}%): ${formatCurrency(order.total - (order.subtotal - (order.subtotal * order.discountPercent) / 100), order.currency)}`,
    `TOTAL: ${formatCurrency(order.total, order.currency)}`,
  ];

  if (order.notes.trim()) {
    lines.push('', 'NOTES', order.notes.trim());
  }

  return lines.filter((line, idx, arr) => !(line === '' && arr[idx - 1] === '')).join('\n');
}

export function encodeBase64UrlUtf8(input: string): string {
  const bytes = new TextEncoder().encode(input);
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export function buildMimeEmail(params: { to: string; subject: string; body: string; replyTo?: string }): string {
  const safeTo = params.to.replace(/[\r\n]+/g, ' ').trim();
  const safeSubject = params.subject.replace(/[\r\n]+/g, ' ').trim();
  const headers = [
    `To: ${safeTo}`,
    `Subject: ${safeSubject}`,
    'MIME-Version: 1.0',
    'Content-Type: text/plain; charset="UTF-8"',
    'Content-Transfer-Encoding: 8bit',
  ];
  if (params.replyTo) {
    headers.push(`In-Reply-To: ${params.replyTo.replace(/[\r\n]+/g, ' ').trim()}`);
  }
  return encodeBase64UrlUtf8(`${headers.join('\r\n')}\r\n\r\n${params.body}`);
}

export function sanitizeId(raw: string): string {
  return raw.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 128) || 'rec';
}

// --- ERP Constants & Pure Domain Helpers ---

export const RETAINER_TIERS: { id: RetainerTier; label: string }[] = [
  { id: 'project', label: 'Project-based' },
  { id: 'growth', label: 'Growth Retainer' },
  { id: 'enterprise', label: 'Enterprise' },
  { id: 'advisory', label: 'Advisory' },
];

export const PROJECT_STATUSES: { id: ProjectStatus; label: string; accentClass: string }[] = [
  { id: 'planning', label: 'Planning', accentClass: 'text-[#525866]' },
  { id: 'in_progress', label: 'In Progress', accentClass: 'text-[#0284C7]' },
  { id: 'review', label: 'Review', accentClass: 'text-[#8A6D00]' },
  { id: 'completed', label: 'Completed', accentClass: 'text-[#15803D]' },
  { id: 'on_hold', label: 'On Hold', accentClass: 'text-[#DC2626]' },
];

export const EXPENSE_CATEGORIES: { id: ExpenseCategory; label: string }[] = [
  { id: 'software', label: 'Software & Tools' },
  { id: 'freelancers', label: 'Freelancers & Contractors' },
  { id: 'ad_spend', label: 'Paid Media / Ad Spend' },
  { id: 'production', label: 'Production & Shoots' },
  { id: 'office', label: 'Office & Overhead' },
  { id: 'travel', label: 'Travel & Client Visits' },
  { id: 'other', label: 'Other' },
];

export interface FunctionalTeamMeta {
  id: FunctionalTeam;
  order: number;
  label: string;
  shortLabel: string;
  businessUnit: BusinessUnit;
}

export const FUNCTIONAL_TEAMS: FunctionalTeamMeta[] = [
  { id: 'founding', order: 1, label: 'Founding Team', shortLabel: 'Founding', businessUnit: 'ADCA' },
  { id: 'operation', order: 2, label: 'Operation Team', shortLabel: 'Operation', businessUnit: 'ADCA' },
  { id: 'marketing', order: 3, label: 'Marketing Team', shortLabel: 'Marketing', businessUnit: 'ADCA' },
  { id: 'ads', order: 4, label: 'Ads Team', shortLabel: 'Ads', businessUnit: 'ADCA' },
  { id: 'sales', order: 5, label: 'Sales Team', shortLabel: 'Sales', businessUnit: 'ADCA' },
  { id: 'content', order: 6, label: 'Content Team', shortLabel: 'Content', businessUnit: 'ADCA' },
  { id: 'video', order: 7, label: 'Video Team', shortLabel: 'Video', businessUnit: 'ADCA' },
  { id: 'photo', order: 8, label: 'Photo Team', shortLabel: 'Photo', businessUnit: 'ADCA' },
  { id: 'design', order: 9, label: 'Design Team', shortLabel: 'Design', businessUnit: 'ADCA' },
  { id: 'finance', order: 10, label: 'Finance Team', shortLabel: 'Finance', businessUnit: 'ADCA' },
  { id: 'surtiebhaiyo', order: 11, label: 'SurtieBhaiyo Team', shortLabel: 'SurtieBhaiyo', businessUnit: 'SB' },
  { id: 'surtiebhaiyo_studios', order: 12, label: 'SurtieBhaiyo Studios Team', shortLabel: 'SB Studios', businessUnit: 'SBS' },
];

export const FUNCTIONAL_TEAM_IDS: FunctionalTeam[] = FUNCTIONAL_TEAMS.map((t) => t.id);

export const DEPARTMENTS: { id: FunctionalTeam; label: string; businessUnit: BusinessUnit }[] =
  FUNCTIONAL_TEAMS.map((t) => ({ id: t.id, label: t.label, businessUnit: t.businessUnit }));

const LEGACY_DEPARTMENT_MAP: Record<string, FunctionalTeam> = {
  creative: 'design',
  strategy: 'founding',
  engineering: 'operation',
  marketing: 'marketing',
  accounts: 'sales',
  operations: 'operation',
};

export function normalizeFunctionalTeam(dept?: Department | string): FunctionalTeam {
  if (!dept) return 'operation';
  if (FUNCTIONAL_TEAM_IDS.includes(dept as FunctionalTeam)) {
    return dept as FunctionalTeam;
  }
  return LEGACY_DEPARTMENT_MAP[dept] ?? 'operation';
}

export function getFunctionalTeamMeta(team?: Department | string): FunctionalTeamMeta {
  const id = normalizeFunctionalTeam(team);
  return FUNCTIONAL_TEAMS.find((t) => t.id === id) ?? FUNCTIONAL_TEAMS[1];
}

export function getDefaultTeamForUnit(unit: BusinessUnit): FunctionalTeam {
  if (unit === 'SB') return 'surtiebhaiyo';
  if (unit === 'SBS') return 'surtiebhaiyo_studios';
  return 'operation';
}

export interface FunctionalTeamSummary {
  team: FunctionalTeam;
  memberCount: number;
  activeMemberCount: number;
  weeklyCapacityHours: number;
  openTaskCount: number;
  overdueTaskCount: number;
  activeProjectCount: number;
  pendingApprovalCount: number;
}

export function calculateTeamStructureSummary(params: {
  members: Pick<TeamMember, 'department' | 'active' | 'weeklyCapacityHours'>[];
  tasks: Pick<AgencyTask, 'status' | 'dueDate' | 'functionalTeam' | 'businessUnit'>[];
  projects: Pick<Project, 'status' | 'functionalTeam' | 'businessUnit'>[];
  approvals: Pick<ApprovalItem, 'status' | 'functionalTeam' | 'businessUnit'>[];
  todayIso: string;
}): Record<FunctionalTeam, FunctionalTeamSummary> {
  const summary = {} as Record<FunctionalTeam, FunctionalTeamSummary>;
  for (const t of FUNCTIONAL_TEAMS) {
    summary[t.id] = {
      team: t.id,
      memberCount: 0,
      activeMemberCount: 0,
      weeklyCapacityHours: 0,
      openTaskCount: 0,
      overdueTaskCount: 0,
      activeProjectCount: 0,
      pendingApprovalCount: 0,
    };
  }

  for (const m of params.members) {
    const teamId = normalizeFunctionalTeam(m.department);
    const row = summary[teamId];
    row.memberCount += 1;
    if (m.active) {
      row.activeMemberCount += 1;
      row.weeklyCapacityHours += Number.isFinite(m.weeklyCapacityHours)
        ? Math.max(0, m.weeklyCapacityHours)
        : 0;
    }
  }

  for (const task of params.tasks) {
    if (task.status === 'done') continue;
    const teamId = task.functionalTeam
      ? normalizeFunctionalTeam(task.functionalTeam)
      : getDefaultTeamForUnit(task.businessUnit ?? 'ADCA');
    summary[teamId].openTaskCount += 1;
    if (task.dueDate && task.dueDate < params.todayIso) {
      summary[teamId].overdueTaskCount += 1;
    }
  }

  for (const project of params.projects) {
    if (project.status === 'completed' || project.status === 'on_hold') continue;
    const teamId = project.functionalTeam
      ? normalizeFunctionalTeam(project.functionalTeam)
      : getDefaultTeamForUnit(project.businessUnit ?? 'ADCA');
    summary[teamId].activeProjectCount += 1;
  }

  for (const approval of params.approvals) {
    if (approval.status !== 'pending' && approval.status !== 'revision_requested') continue;
    const teamId = approval.functionalTeam
      ? normalizeFunctionalTeam(approval.functionalTeam)
      : getDefaultTeamForUnit(approval.businessUnit ?? 'ADCA');
    summary[teamId].pendingApprovalCount += 1;
  }

  return summary;
}

export const EMPLOYMENT_TYPES: { id: EmploymentType; label: string }[] = [
  { id: 'full_time', label: 'Full-time' },
  { id: 'part_time', label: 'Part-time' },
  { id: 'contractor', label: 'Contractor' },
];

export function generateNextInvoiceNumber(
  existingInvoices: Pick<Invoice, 'invoiceNumber'>[],
  year = 2026
): string {
  const prefix = `INV-${year}-`;
  let maxSeq = 0;
  for (const inv of existingInvoices) {
    if (inv.invoiceNumber.startsWith(prefix)) {
      const parsed = Number.parseInt(inv.invoiceNumber.slice(prefix.length), 10);
      if (Number.isFinite(parsed) && parsed > maxSeq) {
        maxSeq = parsed;
      }
    }
  }
  return `${prefix}${String(maxSeq + 1).padStart(3, '0')}`;
}

export function isTerminalInvoiceStatus(status: Invoice['status']): boolean {
  return status === 'paid' || status === 'void';
}

export interface FinanceSummary {
  totalInvoiced: number;
  totalCollected: number;
  outstandingReceivables: number;
  overdueAmount: number;
  totalExpenses: number;
  billableExpenses: number;
  netProfit: number;
  profitMarginPercent: number;
  paidCount: number;
  overdueCount: number;
}

export function calculateFinanceSummary(invoices: Invoice[], expenses: Expense[]): FinanceSummary {
  let totalInvoiced = 0;
  let totalCollected = 0;
  let outstandingReceivables = 0;
  let overdueAmount = 0;
  let paidCount = 0;
  let overdueCount = 0;

  for (const inv of invoices) {
    if (inv.status === 'void') continue;
    const amt = Number.isFinite(inv.amount) ? Math.max(0, inv.amount) : 0;
    const paidRaw = Number.isFinite(inv.amountPaid) ? Math.max(0, inv.amountPaid) : 0;
    const paid = inv.status === 'paid' ? Math.max(amt, paidRaw) : Math.min(amt, paidRaw);
    const balance = Math.max(0, amt - paid);

    totalInvoiced += amt;
    totalCollected += paid;
    outstandingReceivables += balance;

    if (inv.status === 'paid') paidCount += 1;
    if (inv.status === 'overdue') {
      overdueCount += 1;
      overdueAmount += balance;
    }
  }

  let totalExpenses = 0;
  let billableExpenses = 0;
  for (const exp of expenses) {
    const amt = Number.isFinite(exp.amount) ? Math.max(0, exp.amount) : 0;
    totalExpenses += amt;
    if (exp.billable) billableExpenses += amt;
  }

  const netProfit = Math.round((totalCollected - totalExpenses) * 100) / 100;
  const profitMarginPercent =
    totalCollected > 0 ? Math.round((netProfit / totalCollected) * 100) : 0;

  return {
    totalInvoiced: Math.round(totalInvoiced * 100) / 100,
    totalCollected: Math.round(totalCollected * 100) / 100,
    outstandingReceivables: Math.round(outstandingReceivables * 100) / 100,
    overdueAmount: Math.round(overdueAmount * 100) / 100,
    totalExpenses: Math.round(totalExpenses * 100) / 100,
    billableExpenses: Math.round(billableExpenses * 100) / 100,
    netProfit,
    profitMarginPercent,
    paidCount,
    overdueCount,
  };
}

export interface ProjectStats {
  totalProjects: number;
  activeProjects: number;
  completedProjects: number;
  totalBudget: number;
  totalHoursBudgeted: number;
  totalHoursLogged: number;
  averageProgressPercent: number;
}

export function calculateProjectStats(projects: Project[]): ProjectStats {
  let activeProjects = 0;
  let completedProjects = 0;
  let totalBudget = 0;
  let totalHoursBudgeted = 0;
  let totalHoursLogged = 0;
  let progressSum = 0;

  for (const p of projects) {
    if (p.status === 'completed') {
      completedProjects += 1;
    } else if (p.status !== 'on_hold') {
      activeProjects += 1;
    }
    totalBudget += Number.isFinite(p.budget) ? Math.max(0, p.budget) : 0;
    totalHoursBudgeted += Number.isFinite(p.hoursBudgeted) ? Math.max(0, p.hoursBudgeted) : 0;
    totalHoursLogged += Number.isFinite(p.hoursLogged) ? Math.max(0, p.hoursLogged) : 0;
    progressSum += Number.isFinite(p.progress) ? Math.min(100, Math.max(0, p.progress)) : 0;
  }

  return {
    totalProjects: projects.length,
    activeProjects,
    completedProjects,
    totalBudget: Math.round(totalBudget * 100) / 100,
    totalHoursBudgeted: Math.round(totalHoursBudgeted * 10) / 10,
    totalHoursLogged: Math.round(totalHoursLogged * 10) / 10,
    averageProgressPercent: projects.length > 0 ? Math.round(progressSum / projects.length) : 0,
  };
}

export interface TeamWorkloadRow {
  memberId: string;
  name: string;
  activeProjectCount: number;
  assignedHoursBudgeted: number;
  assignedHoursLogged: number;
  remainingHours: number;
}

export function calculateTeamWorkload(
  members: Pick<TeamMember, 'id' | 'name' | 'active'>[],
  projects: Pick<Project, 'assigneeName' | 'status' | 'hoursBudgeted' | 'hoursLogged'>[]
): Record<string, TeamWorkloadRow> {
  const result: Record<string, TeamWorkloadRow> = {};

  for (const member of members) {
    const key = member.name.trim().toLowerCase();
    let activeProjectCount = 0;
    let assignedHoursBudgeted = 0;
    let assignedHoursLogged = 0;

    for (const p of projects) {
      if (p.status === 'completed' || p.status === 'on_hold') continue;
      if (p.assigneeName.trim().toLowerCase() === key && key !== '') {
        activeProjectCount += 1;
        assignedHoursBudgeted += Number.isFinite(p.hoursBudgeted) ? Math.max(0, p.hoursBudgeted) : 0;
        assignedHoursLogged += Number.isFinite(p.hoursLogged) ? Math.max(0, p.hoursLogged) : 0;
      }
    }

    result[member.id] = {
      memberId: member.id,
      name: member.name,
      activeProjectCount,
      assignedHoursBudgeted: Math.round(assignedHoursBudgeted * 10) / 10,
      assignedHoursLogged: Math.round(assignedHoursLogged * 10) / 10,
      remainingHours: Math.max(0, Math.round((assignedHoursBudgeted - assignedHoursLogged) * 10) / 10),
    };
  }

  return result;
}

export function buildInvoiceDocumentText(invoice: Invoice): string {
  const balance = Math.max(0, invoice.amount - invoice.amountPaid);
  const lines: string[] = [
    'AKSHAR DIGITAL CREATIVE AGENCY — CLIENT INVOICE',
    `Invoice Number: ${invoice.invoiceNumber}`,
    `Status: ${invoice.status.toUpperCase()}`,
    `Client: ${invoice.clientName}`,
    invoice.clientEmail ? `Email: ${invoice.clientEmail}` : '',
    invoice.issueDate ? `Issue Date: ${invoice.issueDate}` : '',
    invoice.dueDate ? `Due Date: ${invoice.dueDate}` : '',
    '----------------------------------------------------------------',
    `Invoice Amount: ${formatCurrency(invoice.amount, invoice.currency)}`,
    `Amount Paid: ${formatCurrency(invoice.amountPaid, invoice.currency)}`,
    `Balance Due: ${formatCurrency(balance, invoice.currency)}`,
  ];

  if (invoice.notes.trim()) {
    lines.push('', 'NOTES & PAYMENT INSTRUCTIONS', invoice.notes.trim());
  }

  return lines.filter((line, idx, arr) => !(line === '' && arr[idx - 1] === '')).join('\n');
}

// --- Akshar OS Master Management Summary Helpers ---

export const BUSINESS_UNITS: { id: BusinessUnit; label: string; description: string }[] = [
  { id: 'ADCA', label: 'ADCA', description: 'Akshar Digital Creative Agency' },
  { id: 'SB', label: 'SB', description: 'SurtieBhaiyo' },
  { id: 'SBS', label: 'SBS', description: 'SurtieBhaiyo Studios' },
];

export const APPROVAL_CATEGORIES: { id: ApprovalCategory; label: string }[] = [
  { id: 'creative', label: 'Creative Sign-off' },
  { id: 'proposal', label: 'Client Proposal' },
  { id: 'budget', label: 'Budget Allocation' },
  { id: 'expense', label: 'Expense Claim' },
  { id: 'client_asset', label: 'Client Asset' },
  { id: 'hiring', label: 'Hiring / Contractor' },
];

export interface UnitSummaryRow {
  unit: BusinessUnit | 'ALL';
  totalTasks: number;
  completedTasks: number;
  overdueTasks: number;
  taskCompletionRate: number;
  pendingApprovals: number;
  outstandingRevenue: number;
}

export function calculateExecutiveSummary(params: {
  tasks: Pick<AgencyTask, 'status' | 'dueDate' | 'businessUnit'>[];
  approvals: Pick<ApprovalItem, 'status' | 'businessUnit'>[];
  invoices: Pick<Invoice, 'status' | 'amount' | 'amountPaid' | 'businessUnit'>[];
  todayIso: string;
}): { overall: UnitSummaryRow; byUnit: Record<BusinessUnit, UnitSummaryRow> } {
  const makeEmpty = (unit: BusinessUnit | 'ALL'): UnitSummaryRow => ({
    unit,
    totalTasks: 0,
    completedTasks: 0,
    overdueTasks: 0,
    taskCompletionRate: 0,
    pendingApprovals: 0,
    outstandingRevenue: 0,
  });

  const overall = makeEmpty('ALL');
  const byUnit: Record<BusinessUnit, UnitSummaryRow> = {
    ADCA: makeEmpty('ADCA'),
    SB: makeEmpty('SB'),
    SBS: makeEmpty('SBS'),
  };

  for (const t of params.tasks) {
    const unit: BusinessUnit = t.businessUnit ?? 'ADCA';
    const isDone = t.status === 'done';
    const isOverdue = !isDone && Boolean(t.dueDate) && t.dueDate < params.todayIso;

    overall.totalTasks += 1;
    byUnit[unit].totalTasks += 1;
    if (isDone) {
      overall.completedTasks += 1;
      byUnit[unit].completedTasks += 1;
    }
    if (isOverdue) {
      overall.overdueTasks += 1;
      byUnit[unit].overdueTasks += 1;
    }
  }

  for (const a of params.approvals) {
    const unit: BusinessUnit = a.businessUnit ?? 'ADCA';
    if (a.status === 'pending' || a.status === 'revision_requested') {
      overall.pendingApprovals += 1;
      byUnit[unit].pendingApprovals += 1;
    }
  }

  for (const inv of params.invoices) {
    if (inv.status === 'void' || inv.status === 'paid') continue;
    const unit: BusinessUnit = inv.businessUnit ?? 'ADCA';
    const amt = Number.isFinite(inv.amount) ? Math.max(0, inv.amount) : 0;
    const paid = Number.isFinite(inv.amountPaid) ? Math.max(0, inv.amountPaid) : 0;
    const balance = Math.max(0, amt - paid);
    overall.outstandingRevenue += balance;
    byUnit[unit].outstandingRevenue += balance;
  }

  const finalize = (row: UnitSummaryRow) => {
    row.taskCompletionRate =
      row.totalTasks > 0 ? Math.round((row.completedTasks / row.totalTasks) * 10000) / 100 : 0;
    row.outstandingRevenue = Math.round(row.outstandingRevenue * 100) / 100;
  };

  finalize(overall);
  finalize(byUnit.ADCA);
  finalize(byUnit.SB);
  finalize(byUnit.SBS);

  return { overall, byUnit };
}

// --- CRM Overview & CSV Export Helpers ---

export const CRM_CSV_HEADERS: string[] = [
  'Lead ID',
  'Date Created',
  'Lead Owner',
  'Business Name',
  'Contact Person',
  'Primary Mobile Number',
  'Secondary Mobile Number',
  'Primary Email',
  'Website',
  'IG',
  'FB',
  'GMB',
  'LN',
  'Source',
  'Interested Service',
  'Estimated Value',
  'Pipeline Stage',
  ...LEAD_ACTIVITIES.map((a) => a.label),
];

function escapeCsvCell(raw: unknown): string {
  const str = raw === null || raw === undefined ? '' : String(raw);
  const trimmedStart = str.replace(/^\s+/, '');
  const safe =
    trimmedStart.length > 0 && ['=', '+', '-', '@', '\t', '\r'].includes(trimmedStart[0])
      ? `'${str}`
      : str;
  if (/[",\r\n]/.test(safe)) {
    return `"${safe.replaceAll('"', '""')}"`;
  }
  return safe;
}

export function buildLeadsCsv(leads: Lead[]): string {
  const rows: string[] = [CRM_CSV_HEADERS.map(escapeCsvCell).join(',')];

  for (const lead of leads) {
    const activityCells = LEAD_ACTIVITIES.map((step) => {
      const status = lead.activities?.[step.key] ?? 'pending';
      if (status === 'done') {
        const dt = lead.activityDates?.[step.key];
        return dt ? `Done (${dt})` : 'Done';
      }
      if (status === 'na') return 'N/A';
      return 'Pending';
    });

    const row = [
      lead.leadCode || '',
      lead.dateCreated || '',
      lead.leadOwner || '',
      lead.company || '',
      lead.contactName || '',
      lead.contactPhone || '',
      lead.secondaryPhone || '',
      lead.contactEmail || '',
      lead.website || '',
      lead.socialIg || '',
      lead.socialFb || '',
      lead.socialGmb || '',
      lead.socialLn || '',
      lead.source || '',
      lead.serviceType || '',
      Number.isFinite(lead.expectedRevenue) ? lead.expectedRevenue : 0,
      STAGE_LABELS[lead.stage] ?? lead.stage,
      ...activityCells,
    ];

    rows.push(row.map(escapeCsvCell).join(','));
  }

  return rows.join('\r\n');
}

export interface CrmUnitBreakdownRow {
  unit: BusinessUnit;
  leads: number;
  opportunities: number;
  openPipelineValue: number;
  wonValue: number;
  pendingSteps: number;
}

export interface CrmActivityGroupFunnelRow {
  id: LeadActivityMeta['group'];
  label: string;
  totalChecks: number;
  doneChecks: number;
  naChecks: number;
  pendingChecks: number;
  percent: number;
}

export interface CrmOverviewStats {
  totalRecords: number;
  totalLeads: number;
  totalOpportunities: number;
  conversionRatePercent: number;
  pipeline: PipelineSummary;
  totalPendingSteps: number;
  totalDoneSteps: number;
  activityCompletionPercent: number;
  byUnit: Record<BusinessUnit, CrmUnitBreakdownRow>;
  activityFunnel: CrmActivityGroupFunnelRow[];
}

export function calculateCrmOverviewStats(leads: Lead[]): CrmOverviewStats {
  const leadRecords = leads.filter((l) => getLeadRecordType(l) === 'lead');
  const oppRecords = leads.filter((l) => getLeadRecordType(l) === 'opportunity');
  const pipeline = calculatePipelineSummary(oppRecords);

  const makeUnit = (unit: BusinessUnit): CrmUnitBreakdownRow => ({
    unit,
    leads: 0,
    opportunities: 0,
    openPipelineValue: 0,
    wonValue: 0,
    pendingSteps: 0,
  });

  const byUnit: Record<BusinessUnit, CrmUnitBreakdownRow> = {
    ADCA: makeUnit('ADCA'),
    SB: makeUnit('SB'),
    SBS: makeUnit('SBS'),
  };

  let totalPendingSteps = 0;
  let totalDoneSteps = 0;
  let totalApplicableSteps = 0;

  const groupCounters = new Map<
    LeadActivityMeta['group'],
    { total: number; done: number; na: number; pending: number }
  >();
  for (const g of LEAD_ACTIVITY_GROUPS) {
    groupCounters.set(g.id, { total: 0, done: 0, na: 0, pending: 0 });
  }

  for (const record of leads) {
    const unit: BusinessUnit = record.businessUnit ?? 'ADCA';
    const isLead = getLeadRecordType(record) === 'lead';
    const rev = Number.isFinite(record.expectedRevenue) ? Math.max(0, record.expectedRevenue) : 0;

    if (isLead) {
      byUnit[unit].leads += 1;
    } else {
      byUnit[unit].opportunities += 1;
      if (record.stage === 'won') {
        byUnit[unit].wonValue += rev;
      } else if (record.stage !== 'lost') {
        byUnit[unit].openPipelineValue += rev;
      }
    }

    for (const step of LEAD_ACTIVITIES) {
      const status = record.activities?.[step.key] ?? 'pending';
      const bucket = groupCounters.get(step.group)!;
      bucket.total += 1;
      if (status === 'done') {
        bucket.done += 1;
        totalDoneSteps += 1;
        totalApplicableSteps += 1;
      } else if (status === 'na') {
        bucket.na += 1;
      } else {
        bucket.pending += 1;
        totalPendingSteps += 1;
        totalApplicableSteps += 1;
        byUnit[unit].pendingSteps += 1;
      }
    }
  }

  for (const unit of ['ADCA', 'SB', 'SBS'] as BusinessUnit[]) {
    byUnit[unit].openPipelineValue = Math.round(byUnit[unit].openPipelineValue * 100) / 100;
    byUnit[unit].wonValue = Math.round(byUnit[unit].wonValue * 100) / 100;
  }

  const activityFunnel: CrmActivityGroupFunnelRow[] = LEAD_ACTIVITY_GROUPS.map((g) => {
    const c = groupCounters.get(g.id)!;
    const applicable = c.total - c.na;
    return {
      id: g.id,
      label: g.label,
      totalChecks: c.total,
      doneChecks: c.done,
      naChecks: c.na,
      pendingChecks: c.pending,
      percent: applicable > 0 ? Math.round((c.done / applicable) * 100) : 0,
    };
  });

  const conversionRatePercent =
    leads.length > 0 ? Math.round((oppRecords.length / leads.length) * 100) : 0;

  const activityCompletionPercent =
    totalApplicableSteps > 0 ? Math.round((totalDoneSteps / totalApplicableSteps) * 100) : 0;

  return {
    totalRecords: leads.length,
    totalLeads: leadRecords.length,
    totalOpportunities: oppRecords.length,
    conversionRatePercent,
    pipeline,
    totalPendingSteps,
    totalDoneSteps,
    activityCompletionPercent,
    byUnit,
    activityFunnel,
  };
}

// --- Workforce Management Helpers ---

export const ATTENDANCE_STATUSES: {
  id: AttendanceStatus;
  label: string;
  textClass: string;
  bgClass: string;
}[] = [
  { id: 'present', label: 'Present', textClass: 'text-[#15803D]', bgClass: 'bg-[#DCFCE7]' },
  { id: 'remote', label: 'Remote', textClass: 'text-[#0369A1]', bgClass: 'bg-[#E0F2FE]' },
  { id: 'half_day', label: 'Half day', textClass: 'text-[#B45309]', bgClass: 'bg-[#FEF3C7]' },
  { id: 'late', label: 'Late', textClass: 'text-[#8A6D00]', bgClass: 'bg-[#FFF8D6]' },
  { id: 'absent', label: 'Absent', textClass: 'text-[#DC2626]', bgClass: 'bg-[#FEE2E2]' },
  { id: 'on_leave', label: 'On leave', textClass: 'text-[#525866]', bgClass: 'bg-[#F2F2EE]' },
];

export const LEAVE_TYPES: { id: LeaveType; label: string }[] = [
  { id: 'annual', label: 'Annual / Paid Leave' },
  { id: 'sick', label: 'Sick Leave' },
  { id: 'casual', label: 'Casual Leave' },
  { id: 'wfh', label: 'Work From Home' },
  { id: 'unpaid', label: 'Unpaid Leave' },
];

export const LEAVE_STATUSES: {
  id: LeaveStatus;
  label: string;
  textClass: string;
  bgClass: string;
}[] = [
  { id: 'pending', label: 'Pending', textClass: 'text-[#8A6D00]', bgClass: 'bg-[#FFF8D6]' },
  { id: 'approved', label: 'Approved', textClass: 'text-[#15803D]', bgClass: 'bg-[#DCFCE7]' },
  { id: 'rejected', label: 'Rejected', textClass: 'text-[#DC2626]', bgClass: 'bg-[#FEE2E2]' },
];

export function calculateLeaveDays(startDate: string, endDate: string): number {
  if (!startDate || !endDate) return 1;
  const start = new Date(`${startDate}T00:00:00Z`);
  const end = new Date(`${endDate}T00:00:00Z`);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) return 1;
  const diffDays = Math.floor((end.getTime() - start.getTime()) / (24 * 60 * 60 * 1000)) + 1;
  return diffDays >= 1 ? diffDays : 1;
}

export interface MemberCrmWorkload {
  memberId: string;
  leadsCount: number;
  opportunitiesCount: number;
  openPipelineValue: number;
  pendingActivities: number;
}

export function calculateMemberCrmWorkload(
  members: Pick<TeamMember, 'id' | 'name'>[],
  leads: Lead[]
): Record<string, MemberCrmWorkload> {
  const result: Record<string, MemberCrmWorkload> = {};
  for (const m of members) {
    const key = m.name.trim().toLowerCase();
    let leadsCount = 0;
    let opportunitiesCount = 0;
    let openPipelineValue = 0;
    let pendingActivities = 0;

    if (key) {
      for (const lead of leads) {
        if ((lead.leadOwner || '').trim().toLowerCase() !== key) continue;
        const kind = getLeadRecordType(lead);
        if (kind === 'lead') {
          leadsCount += 1;
        } else {
          opportunitiesCount += 1;
          if (lead.stage !== 'won' && lead.stage !== 'lost') {
            openPipelineValue += Number.isFinite(lead.expectedRevenue)
              ? Math.max(0, lead.expectedRevenue)
              : 0;
          }
        }
        pendingActivities += calculateLeadActivityProgress(lead.activities).pending;
      }
    }

    result[m.id] = {
      memberId: m.id,
      leadsCount,
      opportunitiesCount,
      openPipelineValue: Math.round(openPipelineValue * 100) / 100,
      pendingActivities,
    };
  }
  return result;
}

export interface WorkforceSummary {
  totalMembers: number;
  activeMembers: number;
  inactiveMembers: number;
  weeklyCapacityHours: number;
  presentToday: number;
  remoteToday: number;
  absentToday: number;
  onLeaveToday: number;
  pendingLeaves: number;
  approvedLeaves: number;
  hoursLoggedToday: number;
  capacityByTeam: {
    teamId: FunctionalTeam;
    label: string;
    shortLabel: string;
    businessUnit: BusinessUnit;
    activeMembers: number;
    weeklyCapacityHours: number;
  }[];
}

export function calculateWorkforceSummary(params: {
  members: TeamMember[];
  attendance: AttendanceRecord[];
  leaveRequests: LeaveRequest[];
  todayIso: string;
}): WorkforceSummary {
  let activeMembers = 0;
  let inactiveMembers = 0;
  let weeklyCapacityHours = 0;

  const teamMap = new Map<FunctionalTeam, { activeMembers: number; weeklyCapacityHours: number }>();
  for (const t of FUNCTIONAL_TEAMS) {
    teamMap.set(t.id, { activeMembers: 0, weeklyCapacityHours: 0 });
  }

  for (const m of params.members) {
    const teamId = normalizeFunctionalTeam(m.department);
    if (m.active) {
      activeMembers += 1;
      const cap = Number.isFinite(m.weeklyCapacityHours) ? Math.max(0, m.weeklyCapacityHours) : 0;
      weeklyCapacityHours += cap;
      const bucket = teamMap.get(teamId)!;
      bucket.activeMembers += 1;
      bucket.weeklyCapacityHours += cap;
    } else {
      inactiveMembers += 1;
    }
  }

  let presentToday = 0;
  let remoteToday = 0;
  let absentToday = 0;
  let onLeaveToday = 0;
  let hoursLoggedToday = 0;

  for (const rec of params.attendance) {
    if (rec.date !== params.todayIso) continue;
    hoursLoggedToday += Number.isFinite(rec.hoursWorked) ? Math.max(0, rec.hoursWorked) : 0;
    if (rec.status === 'present' || rec.status === 'late' || rec.status === 'half_day') {
      presentToday += 1;
    } else if (rec.status === 'remote') {
      remoteToday += 1;
    } else if (rec.status === 'absent') {
      absentToday += 1;
    } else if (rec.status === 'on_leave') {
      onLeaveToday += 1;
    }
  }

  let pendingLeaves = 0;
  let approvedLeaves = 0;
  for (const lv of params.leaveRequests) {
    if (lv.status === 'pending') pendingLeaves += 1;
    if (lv.status === 'approved') approvedLeaves += 1;
  }

  return {
    totalMembers: params.members.length,
    activeMembers,
    inactiveMembers,
    weeklyCapacityHours: Math.round(weeklyCapacityHours * 10) / 10,
    presentToday,
    remoteToday,
    absentToday,
    onLeaveToday,
    pendingLeaves,
    approvedLeaves,
    hoursLoggedToday: Math.round(hoursLoggedToday * 10) / 10,
    capacityByTeam: FUNCTIONAL_TEAMS.map((t) => {
      const c = teamMap.get(t.id)!;
      return {
        teamId: t.id,
        label: t.label,
        shortLabel: t.shortLabel,
        businessUnit: t.businessUnit,
        activeMembers: c.activeMembers,
        weeklyCapacityHours: Math.round(c.weeklyCapacityHours * 10) / 10,
      };
    }),
  };
}

export const ATTENDANCE_CSV_HEADERS: string[] = [
  'Date',
  'Member Name',
  'Functional Team',
  'Business Unit',
  'Status',
  'Check In',
  'Check Out',
  'Hours Worked',
  'Notes',
];

export function buildAttendanceCsv(records: AttendanceRecord[]): string {
  const rows: string[] = [ATTENDANCE_CSV_HEADERS.map(escapeCsvCell).join(',')];
  for (const r of records) {
    const teamLabel = getFunctionalTeamMeta(r.functionalTeam).label;
    const statusLabel = ATTENDANCE_STATUSES.find((s) => s.id === r.status)?.label ?? r.status;
    rows.push(
      [
        r.date,
        r.memberName,
        teamLabel,
        r.businessUnit,
        statusLabel,
        r.checkIn,
        r.checkOut,
        Number.isFinite(r.hoursWorked) ? r.hoursWorked : 0,
        r.notes,
      ]
        .map(escapeCsvCell)
        .join(',')
    );
  }
  return rows.join('\r\n');
}

// --- Custom Lead Activities, Timers, Check-In/Out Attendance, Timesheets, HRMS & Notifications ---

export const CUSTOM_ACTIVITY_TYPES: { id: string; label: string }[] = [
  { id: 'call', label: 'Cold / Follow-Up Call' },
  { id: 'whatsapp', label: 'WhatsApp' },
  { id: 'email', label: 'Email' },
  { id: 'instagram', label: 'Instagram DM' },
  { id: 'facebook', label: 'Facebook Message' },
  { id: 'meeting', label: 'Meeting / Pitch' },
  { id: 'pitch_deck', label: 'Pitch Deck' },
  { id: 'quote', label: 'Quote / Proposal' },
  { id: 'followup', label: 'Follow-Up' },
  { id: 'task', label: 'Task / Verification' },
  { id: 'other', label: 'Other' },
];

export const CUSTOM_ACTIVITY_STATUSES: {
  id: 'todo' | 'in_progress' | 'done' | 'cancelled';
  label: string;
  textClass: string;
  bgClass: string;
}[] = [
  { id: 'todo', label: 'To Do', textClass: 'text-[#525866]', bgClass: 'bg-[#F2F2EE]' },
  { id: 'in_progress', label: 'In Progress', textClass: 'text-[#8A6D00]', bgClass: 'bg-[#FFF8D6]' },
  { id: 'done', label: 'Done', textClass: 'text-[#15803D]', bgClass: 'bg-[#DCFCE7]' },
  { id: 'cancelled', label: 'Cancelled', textClass: 'text-[#DC2626]', bgClass: 'bg-[#FEE2E2]' },
];

export const DEFAULT_LEAVE_ALLOWANCE: Record<LeaveType, number> = {
  annual: 18,
  sick: 10,
  casual: 8,
  wfh: 24,
  unpaid: 365,
};

export function formatDurationSeconds(totalSeconds: number): string {
  const safe = Number.isFinite(totalSeconds) ? Math.max(0, Math.floor(totalSeconds)) : 0;
  const hrs = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = safe % 60;
  return `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function formatHoursCompact(hours: number): string {
  const safe = Number.isFinite(hours) ? Math.max(0, hours) : 0;
  const rounded = Math.round(safe * 100) / 100;
  return `${rounded.toFixed(rounded % 1 === 0 ? 0 : 2)}h`;
}

export function getActivityElapsedSeconds(
  activity: { accumulatedSeconds?: number; timerStartedAtMs?: number | null },
  nowMs: number = Date.now()
): number {
  const base = Number.isFinite(activity.accumulatedSeconds)
    ? Math.max(0, Number(activity.accumulatedSeconds))
    : 0;
  if (typeof activity.timerStartedAtMs === 'number' && activity.timerStartedAtMs > 0) {
    return base + Math.max(0, Math.floor((nowMs - activity.timerStartedAtMs) / 1000));
  }
  return base;
}

export function parseTimeToMinutes(hhmm: string): number | null {
  const m = /^(\d{1,2}):(\d{2})$/.exec((hhmm || '').trim());
  if (!m) return null;
  const hh = Number(m[1]);
  const mm = Number(m[2]);
  if (hh < 0 || hh > 23 || mm < 0 || mm > 59) return null;
  return hh * 60 + mm;
}

/**
 * Pure attendance calculation from Check-In and Check-Out times.
 * Grace cutoff is 10:00 AM (600 mins) for marking 'late' on full-day office shifts.
 */
export function calculateAttendanceFromCheckInOut(params: {
  checkInTime: string;
  checkOutTime: string;
  workMode: 'office' | 'remote' | 'hybrid';
  durationSeconds?: number;
  graceCutoffTime?: string;
}): { status: AttendanceStatus; hoursWorked: number; isLate: boolean } {
  let hoursWorked = 0;
  if (typeof params.durationSeconds === 'number' && Number.isFinite(params.durationSeconds)) {
    hoursWorked = Math.max(0, Math.min(24, params.durationSeconds / 3600));
  } else {
    const inMin = parseTimeToMinutes(params.checkInTime);
    const outMin = parseTimeToMinutes(params.checkOutTime);
    if (inMin !== null && outMin !== null && outMin >= inMin) {
      hoursWorked = Math.min(24, (outMin - inMin) / 60);
    }
  }
  hoursWorked = Math.round(hoursWorked * 100) / 100;

  const inMin = parseTimeToMinutes(params.checkInTime);
  const cutoffMin = parseTimeToMinutes(params.graceCutoffTime ?? '10:00') ?? 600;
  const isLate = inMin !== null && inMin > cutoffMin;

  if (!params.checkOutTime && hoursWorked === 0) {
    // Active open shift right after check-in
    const status: AttendanceStatus =
      params.workMode === 'remote' ? 'remote' : isLate ? 'late' : 'present';
    return { status, hoursWorked: 0, isLate };
  }

  if (hoursWorked < 0.25) {
    return { status: 'absent', hoursWorked, isLate };
  }
  if (hoursWorked < 7.5) {
    return { status: 'half_day', hoursWorked, isLate };
  }
  if (params.workMode === 'remote') {
    return { status: 'remote', hoursWorked, isLate };
  }
  if (isLate) {
    return { status: 'late', hoursWorked, isLate };
  }
  return { status: 'present', hoursWorked, isLate };
}

export function calculateLeaveBalances(
  memberId: string,
  leaveRequests: LeaveRequest[]
): Record<Exclude<LeaveType, 'unpaid'>, { allowance: number; used: number; remaining: number }> {
  const used: Record<Exclude<LeaveType, 'unpaid'>, number> = {
    annual: 0,
    sick: 0,
    casual: 0,
    wfh: 0,
  };
  for (const lv of leaveRequests) {
    if (lv.memberId !== memberId || lv.status !== 'approved') continue;
    if (lv.leaveType === 'unpaid') continue;
    used[lv.leaveType] += Number.isFinite(lv.days) ? Math.max(0, lv.days) : 0;
  }
  return {
    annual: {
      allowance: DEFAULT_LEAVE_ALLOWANCE.annual,
      used: used.annual,
      remaining: Math.max(0, DEFAULT_LEAVE_ALLOWANCE.annual - used.annual),
    },
    sick: {
      allowance: DEFAULT_LEAVE_ALLOWANCE.sick,
      used: used.sick,
      remaining: Math.max(0, DEFAULT_LEAVE_ALLOWANCE.sick - used.sick),
    },
    casual: {
      allowance: DEFAULT_LEAVE_ALLOWANCE.casual,
      used: used.casual,
      remaining: Math.max(0, DEFAULT_LEAVE_ALLOWANCE.casual - used.casual),
    },
    wfh: {
      allowance: DEFAULT_LEAVE_ALLOWANCE.wfh,
      used: used.wfh,
      remaining: Math.max(0, DEFAULT_LEAVE_ALLOWANCE.wfh - used.wfh),
    },
  };
}

export function calculatePayrollBreakdown(params: {
  baseSalary: number;
  workingDays: number;
  unpaidLeaveDays: number;
  absentDays: number;
  overtimeHours: number;
  hourlyRate: number;
  allowances: number;
  deductions: number;
}): { proratedDeduction: number; overtimePay: number; netPay: number } {
  const base = Math.max(0, Number.isFinite(params.baseSalary) ? params.baseSalary : 0);
  const workDays = Math.max(1, Number.isFinite(params.workingDays) ? params.workingDays : 22);
  const unpaid = Math.max(0, Number.isFinite(params.unpaidLeaveDays) ? params.unpaidLeaveDays : 0);
  const absent = Math.max(0, Number.isFinite(params.absentDays) ? params.absentDays : 0);
  const otHours = Math.max(0, Number.isFinite(params.overtimeHours) ? params.overtimeHours : 0);
  const rate = Math.max(0, Number.isFinite(params.hourlyRate) ? params.hourlyRate : 0);
  const allowances = Math.max(0, Number.isFinite(params.allowances) ? params.allowances : 0);
  const deductions = Math.max(0, Number.isFinite(params.deductions) ? params.deductions : 0);

  const dayRate = base / workDays;
  const proratedDeduction = Math.round(Math.min(base, (unpaid + absent) * dayRate) * 100) / 100;
  const overtimePay = Math.round(otHours * rate * 100) / 100;
  const netPay = Math.max(
    0,
    Math.round((base - proratedDeduction + overtimePay + allowances - deductions) * 100) / 100
  );
  return { proratedDeduction, overtimePay, netPay };
}

export function buildPayslipText(record: {
  memberName: string;
  month: string;
  currency: CurrencyCode;
  baseSalary: number;
  workingDays: number;
  presentDays: number;
  paidLeaveDays: number;
  unpaidLeaveDays: number;
  absentDays: number;
  overtimeHours: number;
  allowances: number;
  deductions: number;
  netPay: number;
  status: string;
  functionalTeam: FunctionalTeam;
  notes: string;
}): string {
  const teamLabel = getFunctionalTeamMeta(record.functionalTeam).label;
  return [
    'AKSHAR DIGITAL CREATIVE AGENCY — PAYSLIP',
    '========================================',
    `Employee: ${record.memberName}`,
    `Team: ${teamLabel}`,
    `Pay Period: ${record.month}`,
    `Status: ${record.status.toUpperCase()}`,
    '',
    'ATTENDANCE SUMMARY',
    `Working Days: ${record.workingDays}`,
    `Present Days: ${record.presentDays}`,
    `Paid Leave: ${record.paidLeaveDays}`,
    `Unpaid Leave: ${record.unpaidLeaveDays}`,
    `Absent Days: ${record.absentDays}`,
    `Overtime Hours: ${record.overtimeHours}`,
    '',
    'COMPENSATION BREAKDOWN',
    `Base Salary: ${formatCurrency(record.baseSalary, record.currency)}`,
    `Allowances: ${formatCurrency(record.allowances, record.currency)}`,
    `Deductions: -${formatCurrency(record.deductions, record.currency)}`,
    '----------------------------------------',
    `NET PAY: ${formatCurrency(record.netPay, record.currency)}`,
    record.notes ? `\nNotes: ${record.notes}` : '',
  ]
    .filter(Boolean)
    .join('\n');
}

export function buildSafeMailtoUrl(params: {
  to: string;
  subject: string;
  body: string;
}): string | null {
  const cleanTo = params.to.replace(/[\r\n]/g, '').trim();
  if (!cleanTo || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanTo)) return null;
  const cleanSubject = params.subject.replace(/[\r\n]+/g, ' ').trim();
  const cleanBody = params.body.replace(/\r\n/g, '\n').trim();
  return `mailto:${encodeURIComponent(cleanTo)}?subject=${encodeURIComponent(cleanSubject)}&body=${encodeURIComponent(cleanBody)}`;
}

export const TIMESHEET_CSV_HEADERS: string[] = [
  'Date',
  'Member Name',
  'Functional Team',
  'Source',
  'Work Mode',
  'Check In',
  'Check Out',
  'Hours',
  'Status',
  'Activity',
  'Notes',
];

export function buildTimesheetsCsv(
  entries: {
    date: string;
    memberName: string;
    functionalTeam: FunctionalTeam;
    source: string;
    workMode: string;
    checkInTime: string;
    checkOutTime: string;
    hours: number;
    status: string;
    activityTitle: string;
    notes: string;
  }[]
): string {
  const rows: string[] = [TIMESHEET_CSV_HEADERS.map(escapeCsvCell).join(',')];
  for (const e of entries) {
    rows.push(
      [
        e.date,
        e.memberName,
        getFunctionalTeamMeta(e.functionalTeam).label,
        e.source,
        e.workMode,
        e.checkInTime,
        e.checkOutTime,
        Number.isFinite(e.hours) ? e.hours : 0,
        e.status,
        e.activityTitle,
        e.notes,
      ]
        .map(escapeCsvCell)
        .join(',')
    );
  }
  return rows.join('\r\n');
}

