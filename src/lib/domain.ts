import type {
  AgencyTask,
  AppNotification,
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
  LeadActivityItem,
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
  TaskPriority,
  TaskStatus,
  TimesheetEntry,
  RetainerTier,
  SalesOrder,
  TeamMember,
  WorkflowRule,
  WorkflowTrigger,
  WorkMode,
} from '../types/crm';
import { sanitizeLeadTags } from './leadTags';
import { normalizeTaskRecurrence } from './taskRecurrence';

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

export function formatCurrency(amount: number, currency: CurrencyCode = 'INR'): string {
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

export const WORK_MODES: { id: WorkMode; label: string }[] = [
  { id: 'office', label: 'Office' },
  { id: 'remote', label: 'Remote' },
  { id: 'hybrid', label: 'Hybrid' },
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

export function getLeadElapsedSeconds(
  lead: { accumulatedSeconds?: number; timerStartedAtMs?: number | null },
  nowMs: number = Date.now()
): number {
  const base = Number.isFinite(lead.accumulatedSeconds)
    ? Math.max(0, Math.min(36000000, Math.floor(Number(lead.accumulatedSeconds))))
    : 0;
  if (typeof lead.timerStartedAtMs === 'number' && Number.isFinite(lead.timerStartedAtMs) && lead.timerStartedAtMs > 0) {
    const delta = Math.max(0, Math.min(86400, Math.floor((nowMs - lead.timerStartedAtMs) / 1000)));
    return Math.min(36000000, base + delta);
  }
  return base;
}

export function calculateLeadTimerStartPayload(nowMs: number = Date.now()): {
  timerStartedAtMs: number;
} {
  const safeNow = Number.isFinite(nowMs) && nowMs > 0 ? Math.floor(nowMs) : Date.now();
  return { timerStartedAtMs: safeNow };
}

export function calculateLeadTimerStopPayload(
  lead: { accumulatedSeconds?: number; timerStartedAtMs?: number | null },
  nowMs: number = Date.now()
): {
  timerStartedAtMs: null;
  accumulatedSeconds: number;
  deltaSeconds: number;
} {
  const base = Number.isFinite(lead.accumulatedSeconds)
    ? Math.max(0, Math.min(36000000, Math.floor(Number(lead.accumulatedSeconds))))
    : 0;
  const hasRunning =
    typeof lead.timerStartedAtMs === 'number' &&
    Number.isFinite(lead.timerStartedAtMs) &&
    lead.timerStartedAtMs > 0;
  const deltaSeconds = hasRunning
    ? Math.max(0, Math.min(86400, Math.floor((nowMs - Number(lead.timerStartedAtMs)) / 1000)))
    : 0;
  return {
    timerStartedAtMs: null,
    accumulatedSeconds: Math.min(36000000, base + deltaSeconds),
    deltaSeconds,
  };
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

// --- My Day & BI Dashboards Pure Analytics ---

export function toDateIso(value: unknown): string {
  if (!value) return '';
  if (typeof value === 'string') {
    const trimmed = value.trim();
    if (/^\d{4}-\d{2}-\d{2}/.test(trimmed)) return trimmed.slice(0, 10);
    const parsed = new Date(trimmed);
    return Number.isNaN(parsed.getTime()) ? '' : parsed.toISOString().slice(0, 10);
  }
  if (value instanceof Date) {
    return Number.isNaN(value.getTime()) ? '' : value.toISOString().slice(0, 10);
  }
  if (typeof value === 'object') {
    const obj = value as { toDate?: () => Date; seconds?: number };
    if (typeof obj.toDate === 'function') {
      const d = obj.toDate();
      return d instanceof Date && !Number.isNaN(d.getTime()) ? d.toISOString().slice(0, 10) : '';
    }
    if (typeof obj.seconds === 'number' && Number.isFinite(obj.seconds)) {
      return new Date(obj.seconds * 1000).toISOString().slice(0, 10);
    }
  }
  return '';
}

export interface MyDayDeadlineItem {
  id: string;
  kind: 'deal' | 'activity';
  title: string;
  subtitle: string;
  dueDate: string;
  isOverdue: boolean;
  leadId: string;
  statusLabel: string;
  value?: number;
}

export interface MyDaySnapshot {
  todayIso: string;
  todayAttendance: {
    id: string;
    status: AttendanceStatus;
    checkIn: string;
    checkOut: string;
    hoursWorked: number;
    workMode?: 'office' | 'remote' | 'hybrid';
    calculatedFromShift?: boolean;
  } | null;
  todayShifts: {
    id: string;
    checkInTime: string;
    checkOutTime: string;
    hours: number;
    workMode: 'office' | 'remote' | 'hybrid';
    status: 'open' | 'submitted' | 'approved' | 'rejected';
  }[];
  todayTimesheets: {
    id: string;
    source: 'shift' | 'activity_timer' | 'task_timer' | 'manual';
    activityTitle: string;
    checkInTime: string;
    checkOutTime: string;
    hours: number;
    workMode: 'office' | 'remote' | 'hybrid';
    status: 'open' | 'submitted' | 'approved' | 'rejected';
  }[];
  shiftHoursToday: number;
  timerHoursToday: number;
  activityTimerHoursToday: number;
  taskTimerHoursToday: number;
  manualHoursToday: number;
  attendanceHoursToday: number;
  totalWorkedHoursToday: number;
  weeklyTargetHours: number;
  dailyTargetHours: number;
  remainingHoursToday: number;
  overtimeHoursToday: number;
  targetProgressPercent: number;
  todayTasks: {
    id: string;
    leadId: string;
    company: string;
    title: string;
    activityType: string;
    status: 'todo' | 'in_progress' | 'done' | 'cancelled';
    assignedToUid: string;
    assignedToName: string;
    dueDate: string;
    isOverdue: boolean;
    timerStartedAtMs: number | null;
    accumulatedSeconds: number;
  }[];
  completedTasksToday: number;
  todayLeadsCreated: Lead[];
  todayLeadsValue: number;
  todayDeadlines: MyDayDeadlineItem[];
  overdueDeadlines: MyDayDeadlineItem[];
}

export function getDailyTargetHours(weeklyCapacityHours?: number | null, workingDaysPerWeek = 5): number {
  const weekly =
    typeof weeklyCapacityHours === 'number' && Number.isFinite(weeklyCapacityHours) && weeklyCapacityHours > 0
      ? weeklyCapacityHours
      : 40;
  const days = workingDaysPerWeek > 0 ? workingDaysPerWeek : 5;
  return Math.round((weekly / days) * 100) / 100;
}

export function getMyDaySnapshot(params: {
  leads: Lead[];
  activities: {
    id: string;
    leadId: string;
    company: string;
    title: string;
    activityType: string;
    status: 'todo' | 'in_progress' | 'done' | 'cancelled';
    assignedToUid: string;
    assignedToName: string;
    ownerId: string;
    dueDate: string;
    timerStartedAtMs: number | null;
    accumulatedSeconds: number;
  }[];
  attendance: AttendanceRecord[];
  timesheets: {
    id: string;
    userId: string;
    memberId: string;
    date: string;
    source: 'shift' | 'activity_timer' | 'task_timer' | 'manual';
    activityTitle?: string;
    workMode: 'office' | 'remote' | 'hybrid';
    checkInTime: string;
    checkOutTime: string;
    hours: number;
    status: 'open' | 'submitted' | 'approved' | 'rejected';
  }[];
  currentUserUid: string;
  linkedMemberId?: string | null;
  weeklyCapacityHours?: number | null;
  todayIso: string;
  scopeMode?: 'user' | 'all';
}): MyDaySnapshot {
  const {
    leads,
    activities,
    attendance,
    timesheets,
    currentUserUid,
    linkedMemberId,
    weeklyCapacityHours,
    todayIso,
    scopeMode = 'user',
  } = params;

  const isAllMode = scopeMode === 'all';

  const matchesMemberIdOrUid = (uidVal?: string | null, memberVal?: string | null) =>
    (Boolean(currentUserUid) && uidVal === currentUserUid) ||
    (Boolean(linkedMemberId) && (memberVal === linkedMemberId || uidVal === linkedMemberId));

  const isLeadAssignedToTarget = (l: Lead) =>
    isAllMode ||
    isLeadForMyDayUser(l, currentUserUid, linkedMemberId, 'assigned');

  const isLeadCreatedOrAssignedToTarget = (l: Lead) =>
    isAllMode ||
    isLeadForMyDayUser(l, currentUserUid, linkedMemberId, 'created_or_assigned');

  const isTargetActivity = (a: (typeof activities)[number]) =>
    isAllMode || isActivityForMyDayUser(a, currentUserUid, linkedMemberId);

  const matchedAttendance = isAllMode
    ? null
    : attendance.find(
        (a) => a.date === todayIso && matchesMemberIdOrUid(a.memberUserId, a.memberId)
      ) ?? null;

  const myTodayTimesheets = timesheets.filter(
    (t) =>
      t.date === todayIso &&
      (isAllMode || matchesMemberIdOrUid(t.userId, t.memberId))
  );

  const todayShifts = myTodayTimesheets
    .filter((t) => t.source === 'shift')
    .map((t) => ({
      id: t.id,
      checkInTime: t.checkInTime,
      checkOutTime: t.checkOutTime,
      hours: Number.isFinite(t.hours) ? t.hours : 0,
      workMode: t.workMode,
      status: t.status,
    }));

  const todayTimesheets = myTodayTimesheets.map((t) => ({
    id: t.id,
    source: t.source,
    activityTitle: t.activityTitle || (t.source === 'manual' ? 'Manual Entry' : t.source === 'shift' ? 'Shift Log' : 'Timer Log'),
    checkInTime: t.checkInTime,
    checkOutTime: t.checkOutTime,
    hours: Number.isFinite(t.hours) ? t.hours : 0,
    workMode: t.workMode,
    status: t.status,
  }));

  const round2 = (v: number) => Math.round(v * 100) / 100;

  const shiftHoursToday = round2(todayShifts.reduce((sum, s) => sum + s.hours, 0));

  const activityTimerHoursToday = round2(
    myTodayTimesheets
      .filter((t) => t.source === 'activity_timer')
      .reduce((sum, s) => sum + (Number.isFinite(s.hours) ? s.hours : 0), 0)
  );

  const taskTimerHoursToday = round2(
    myTodayTimesheets
      .filter((t) => t.source === 'task_timer')
      .reduce((sum, s) => sum + (Number.isFinite(s.hours) ? s.hours : 0), 0)
  );

  const manualHoursToday = round2(
    myTodayTimesheets
      .filter((t) => t.source === 'manual')
      .reduce((sum, s) => sum + (Number.isFinite(s.hours) ? s.hours : 0), 0)
  );

  const timerHoursToday = round2(activityTimerHoursToday + taskTimerHoursToday);

  const attendanceHoursToday = isAllMode
    ? round2(
        attendance
          .filter((a) => a.date === todayIso)
          .reduce(
            (sum, a) => sum + (Number.isFinite(a.hoursWorked) ? Math.max(0, a.hoursWorked) : 0),
            0
          )
      )
    : round2(
        matchedAttendance && Number.isFinite(matchedAttendance.hoursWorked)
          ? Math.max(0, matchedAttendance.hoursWorked)
          : 0
      );

  // Avoid double-counting historical shift rows already mirrored into attendance.hoursWorked
  const totalWorkedHoursToday = round2(
    Math.max(attendanceHoursToday, shiftHoursToday) + manualHoursToday + timerHoursToday
  );

  const weeklyTargetHours =
    typeof weeklyCapacityHours === 'number' &&
    Number.isFinite(weeklyCapacityHours) &&
    weeklyCapacityHours > 0
      ? round2(weeklyCapacityHours)
      : 40;
  const dailyTargetHours = getDailyTargetHours(weeklyTargetHours);
  const remainingHoursToday = Math.max(0, round2(dailyTargetHours - totalWorkedHoursToday));
  const overtimeHoursToday = Math.max(0, round2(totalWorkedHoursToday - dailyTargetHours));
  const targetProgressPercent =
    dailyTargetHours > 0
      ? Math.min(100, Math.round((totalWorkedHoursToday / dailyTargetHours) * 100))
      : 0;

  const todayTasks = activities
    .filter((a) => {
      if (a.status === 'cancelled') return false;
      if (!isTargetActivity(a)) return false;
      const isRunning = typeof a.timerStartedAtMs === 'number' && a.timerStartedAtMs > 0;
      const dueToday = a.dueDate === todayIso;
      const duePastOpen = Boolean(a.dueDate && a.dueDate < todayIso && a.status !== 'done');
      return isRunning || dueToday || duePastOpen;
    })
    .map((a) => ({
      id: a.id,
      leadId: a.leadId,
      company: a.company,
      title: a.title,
      activityType: a.activityType,
      status: a.status,
      assignedToUid: a.assignedToUid,
      assignedToName: a.assignedToName,
      dueDate: a.dueDate,
      isOverdue: Boolean(a.dueDate && a.dueDate < todayIso && a.status !== 'done'),
      timerStartedAtMs: a.timerStartedAtMs,
      accumulatedSeconds: a.accumulatedSeconds,
    }))
    .sort((a, b) => {
      const aRun = a.timerStartedAtMs ? 0 : 1;
      const bRun = b.timerStartedAtMs ? 0 : 1;
      if (aRun !== bRun) return aRun - bRun;
      const order: Record<string, number> = { in_progress: 0, todo: 1, done: 2, cancelled: 3 };
      return (order[a.status] ?? 4) - (order[b.status] ?? 4);
    });

  const completedTasksToday = todayTasks.filter((t) => t.status === 'done').length;

  const todayLeadsCreated = leads.filter((l) => {
    if (!isLeadCreatedOrAssignedToTarget(l)) return false;
    const createdByField = l.dateCreated ? l.dateCreated.slice(0, 10) : '';
    const createdByTs = toDateIso(l.createdAt);
    return createdByField === todayIso || createdByTs === todayIso;
  });

  const todayLeadsValue =
    Math.round(
      todayLeadsCreated.reduce(
        (sum, l) => sum + (Number.isFinite(l.expectedRevenue) ? Math.max(0, l.expectedRevenue) : 0),
        0
      ) * 100
    ) / 100;

  const todayDeadlines: MyDayDeadlineItem[] = [];
  const overdueDeadlines: MyDayDeadlineItem[] = [];

  for (const lead of leads) {
    if (lead.stage === 'won' || lead.stage === 'lost') continue;
    if (!isLeadAssignedToTarget(lead)) continue;
    const due = (lead.expectedCloseDate || '').slice(0, 10);
    if (!due) continue;
    const item: MyDayDeadlineItem = {
      id: `deal-${lead.id}`,
      kind: 'deal',
      title: lead.company,
      subtitle: lead.title,
      dueDate: due,
      isOverdue: due < todayIso,
      leadId: lead.id,
      statusLabel: STAGE_LABELS[lead.stage] ?? lead.stage,
      value: Number.isFinite(lead.expectedRevenue) ? lead.expectedRevenue : 0,
    };
    if (due === todayIso) todayDeadlines.push(item);
    else if (due < todayIso) overdueDeadlines.push(item);
  }

  for (const act of activities) {
    if (act.status === 'done' || act.status === 'cancelled') continue;
    if (!isTargetActivity(act)) continue;
    const due = (act.dueDate || '').slice(0, 10);
    if (!due) continue;
    const item: MyDayDeadlineItem = {
      id: `act-${act.id}`,
      kind: 'activity',
      title: act.title,
      subtitle: `${act.company} · ${act.assignedToName || 'Unassigned'}`,
      dueDate: due,
      isOverdue: due < todayIso,
      leadId: act.leadId,
      statusLabel: act.status === 'in_progress' ? 'In Progress' : 'To Do',
    };
    if (due === todayIso) todayDeadlines.push(item);
    else if (due < todayIso) overdueDeadlines.push(item);
  }

  overdueDeadlines.sort((a, b) => a.dueDate.localeCompare(b.dueDate));

  return {
    todayIso,
    todayAttendance: matchedAttendance
      ? {
          id: matchedAttendance.id,
          status: matchedAttendance.status,
          checkIn: matchedAttendance.checkIn,
          checkOut: matchedAttendance.checkOut,
          hoursWorked: Number.isFinite(matchedAttendance.hoursWorked)
            ? matchedAttendance.hoursWorked
            : 0,
          workMode: matchedAttendance.workMode,
          calculatedFromShift: matchedAttendance.calculatedFromShift,
        }
      : null,
    todayShifts,
    todayTimesheets,
    shiftHoursToday,
    timerHoursToday,
    activityTimerHoursToday,
    taskTimerHoursToday,
    manualHoursToday,
    attendanceHoursToday,
    totalWorkedHoursToday,
    weeklyTargetHours,
    dailyTargetHours,
    remainingHoursToday,
    overtimeHoursToday,
    targetProgressPercent,
    todayTasks,
    completedTasksToday,
    todayLeadsCreated,
    todayLeadsValue,
    todayDeadlines,
    overdueDeadlines,
  };
}

export interface BiDashboardStats {
  sales: {
    totalRecords: number;
    totalLeads: number;
    totalOpportunities: number;
    conversionRatePercent: number;
    pipeline: PipelineSummary;
    avgDealSize: number;
    pipelineByStage: {
      stage: LeadStage;
      label: string;
      count: number;
      value: number;
      weightedValue: number;
    }[];
    bySource: {
      source: string;
      leads: number;
      opportunities: number;
      won: number;
      conversionRatePercent: number;
      pipelineValue: number;
      wonValue: number;
    }[];
    byService: {
      service: string;
      count: number;
      value: number;
    }[];
    byUnit: {
      unit: BusinessUnit;
      leads: number;
      opportunities: number;
      openPipelineValue: number;
      wonValue: number;
      pendingSteps: number;
    }[];
  };
  activity: {
    totalActivities: number;
    doneActivities: number;
    openActivities: number;
    completionRatePercent: number;
    totalLoggedHours: number;
    timerHours: number;
    shiftHours: number;
    manualHours: number;
    byType: {
      type: string;
      label: string;
      count: number;
      done: number;
      loggedHours: number;
    }[];
    byStatus: {
      status: 'todo' | 'in_progress' | 'done' | 'cancelled';
      label: string;
      count: number;
    }[];
    byAssignee: {
      uid: string;
      name: string;
      total: number;
      done: number;
      loggedHours: number;
    }[];
  };
  hrms: {
    totalMembers: number;
    activeMembers: number;
    weeklyCapacityHours: number;
    attendanceRecordsCount: number;
    attendanceRatePercent: number;
    attendanceBreakdown: {
      status: AttendanceStatus;
      label: string;
      count: number;
    }[];
    leaveByType: {
      leaveType: LeaveType;
      label: string;
      days: number;
      count: number;
    }[];
    leaveByStatus: {
      status: LeaveStatus;
      label: string;
      count: number;
    }[];
    payrollSummary: {
      recordCount: number;
      draftNetPay: number;
      processedNetPay: number;
      paidNetPay: number;
      totalNetPay: number;
    };
    capacityByTeam: {
      teamId: FunctionalTeam;
      label: string;
      shortLabel: string;
      businessUnit: BusinessUnit;
      activeMembers: number;
      weeklyCapacityHours: number;
      timesheetHours: number;
    }[];
  };
}

export function calculateBiDashboardStats(params: {
  leads: Lead[];
  activities: {
    activityType: string;
    status: 'todo' | 'in_progress' | 'done' | 'cancelled';
    assignedToUid: string;
    assignedToName: string;
    accumulatedSeconds: number;
    timerStartedAtMs: number | null;
  }[];
  timesheets: {
    source: 'shift' | 'activity_timer' | 'task_timer' | 'manual';
    hours: number;
    functionalTeam: FunctionalTeam;
  }[];
  attendance: AttendanceRecord[];
  leaveRequests: LeaveRequest[];
  payrollRecords: {
    status: 'draft' | 'processed' | 'paid';
    netPay: number;
  }[];
  members: TeamMember[];
  nowMs?: number;
}): BiDashboardStats {
  const { leads, activities, timesheets, attendance, leaveRequests, payrollRecords, members } = params;
  const nowMs = params.nowMs ?? Date.now();

  // --- Sales BI ---
  const overview = calculateCrmOverviewStats(leads);
  const opps = leads.filter((l) => getLeadRecordType(l) === 'opportunity');
  const openOpps = opps.filter((o) => o.stage !== 'won' && o.stage !== 'lost');
  const avgDealSize =
    openOpps.length > 0
      ? Math.round((overview.pipeline.totalPipelineValue / openOpps.length) * 100) / 100
      : 0;

  const pipelineByStage = PIPELINE_STAGES.map((stage) => {
    const matched = opps.filter((o) => o.stage === stage.id);
    const value = matched.reduce(
      (sum, o) => sum + (Number.isFinite(o.expectedRevenue) ? Math.max(0, o.expectedRevenue) : 0),
      0
    );
    const weightedValue = matched.reduce((sum, o) => {
      const rev = Number.isFinite(o.expectedRevenue) ? Math.max(0, o.expectedRevenue) : 0;
      const prob = Number.isFinite(o.probability) ? Math.min(100, Math.max(0, o.probability)) : 0;
      return sum + (rev * prob) / 100;
    }, 0);
    return {
      stage: stage.id,
      label: stage.label,
      count: matched.length,
      value: Math.round(value * 100) / 100,
      weightedValue: Math.round(weightedValue * 100) / 100,
    };
  });

  const sourceMap = new Map<
    string,
    { leads: number; opportunities: number; won: number; pipelineValue: number; wonValue: number }
  >();
  const serviceMap = new Map<string, { count: number; value: number }>();

  for (const l of leads) {
    const src = (l.source || 'Unspecified').trim() || 'Unspecified';
    const srcRow = sourceMap.get(src) ?? {
      leads: 0,
      opportunities: 0,
      won: 0,
      pipelineValue: 0,
      wonValue: 0,
    };
    const rev = Number.isFinite(l.expectedRevenue) ? Math.max(0, l.expectedRevenue) : 0;
    const isLead = getLeadRecordType(l) === 'lead';
    if (isLead) {
      srcRow.leads += 1;
    } else {
      srcRow.opportunities += 1;
      if (l.stage === 'won') {
        srcRow.won += 1;
        srcRow.wonValue += rev;
      } else if (l.stage !== 'lost') {
        srcRow.pipelineValue += rev;
      }
    }
    sourceMap.set(src, srcRow);

    const svc = (l.serviceType || 'Other').trim() || 'Other';
    const svcRow = serviceMap.get(svc) ?? { count: 0, value: 0 };
    svcRow.count += 1;
    svcRow.value += rev;
    serviceMap.set(svc, svcRow);
  }

  const bySource = Array.from(sourceMap.entries())
    .map(([source, r]) => {
      const total = r.leads + r.opportunities;
      return {
        source,
        leads: r.leads,
        opportunities: r.opportunities,
        won: r.won,
        conversionRatePercent: total > 0 ? Math.round((r.opportunities / total) * 100) : 0,
        pipelineValue: Math.round(r.pipelineValue * 100) / 100,
        wonValue: Math.round(r.wonValue * 100) / 100,
      };
    })
    .sort((a, b) => b.leads + b.opportunities - (a.leads + a.opportunities));

  const byService = Array.from(serviceMap.entries())
    .map(([service, r]) => ({
      service,
      count: r.count,
      value: Math.round(r.value * 100) / 100,
    }))
    .sort((a, b) => b.value - a.value);

  const byUnit = BUSINESS_UNITS.map((u) => overview.byUnit[u.id]);

  // --- Activity & Time BI ---
  const typeMap = new Map<string, { count: number; done: number; seconds: number }>();
  const statusMap = new Map<'todo' | 'in_progress' | 'done' | 'cancelled', number>([
    ['todo', 0],
    ['in_progress', 0],
    ['done', 0],
    ['cancelled', 0],
  ]);
  const assigneeMap = new Map<string, { name: string; total: number; done: number; seconds: number }>();

  let doneActivities = 0;
  let openActivities = 0;
  for (const a of activities) {
    const secs = getActivityElapsedSeconds(a, nowMs);
    statusMap.set(a.status, (statusMap.get(a.status) ?? 0) + 1);
    if (a.status === 'done') doneActivities += 1;
    else if (a.status !== 'cancelled') openActivities += 1;

    const tRow = typeMap.get(a.activityType) ?? { count: 0, done: 0, seconds: 0 };
    tRow.count += 1;
    if (a.status === 'done') tRow.done += 1;
    tRow.seconds += secs;
    typeMap.set(a.activityType, tRow);

    const key = a.assignedToUid || 'unassigned';
    const aRow = assigneeMap.get(key) ?? {
      name: a.assignedToName || 'Unassigned',
      total: 0,
      done: 0,
      seconds: 0,
    };
    aRow.total += 1;
    if (a.status === 'done') aRow.done += 1;
    aRow.seconds += secs;
    assigneeMap.set(key, aRow);
  }

  let timerHours = 0;
  let shiftHours = 0;
  let manualHours = 0;
  const teamHoursMap = new Map<FunctionalTeam, number>();

  for (const ts of timesheets) {
    const h = Number.isFinite(ts.hours) ? Math.max(0, ts.hours) : 0;
    if (ts.source === 'activity_timer' || ts.source === 'task_timer') timerHours += h;
    else if (ts.source === 'shift') shiftHours += h;
    else manualHours += h;
    const team = normalizeFunctionalTeam(ts.functionalTeam);
    teamHoursMap.set(team, (teamHoursMap.get(team) ?? 0) + h);
  }

  timerHours = Math.round(timerHours * 100) / 100;
  shiftHours = Math.round(shiftHours * 100) / 100;
  manualHours = Math.round(manualHours * 100) / 100;
  const totalLoggedHours = Math.round((timerHours + shiftHours + manualHours) * 100) / 100;

  const byType = Array.from(typeMap.entries())
    .map(([type, r]) => ({
      type,
      label: CUSTOM_ACTIVITY_TYPES.find((t) => t.id === type)?.label ?? type,
      count: r.count,
      done: r.done,
      loggedHours: Math.round((r.seconds / 3600) * 100) / 100,
    }))
    .sort((a, b) => b.count - a.count);

  const byStatus = CUSTOM_ACTIVITY_STATUSES.map((s) => ({
    status: s.id,
    label: s.label,
    count: statusMap.get(s.id) ?? 0,
  }));

  const byAssignee = Array.from(assigneeMap.entries())
    .map(([uid, r]) => ({
      uid,
      name: r.name,
      total: r.total,
      done: r.done,
      loggedHours: Math.round((r.seconds / 3600) * 100) / 100,
    }))
    .sort((a, b) => b.loggedHours - a.loggedHours || b.total - a.total);

  // --- HRMS BI ---
  const attCounts = new Map<AttendanceStatus, number>();
  let positiveAtt = 0;
  for (const r of attendance) {
    attCounts.set(r.status, (attCounts.get(r.status) ?? 0) + 1);
    if (r.status === 'present' || r.status === 'remote' || r.status === 'late' || r.status === 'half_day') {
      positiveAtt += 1;
    }
  }
  const attendanceRatePercent =
    attendance.length > 0 ? Math.round((positiveAtt / attendance.length) * 100) : 0;

  const attendanceBreakdown = ATTENDANCE_STATUSES.map((s) => ({
    status: s.id,
    label: s.label,
    count: attCounts.get(s.id) ?? 0,
  }));

  const leaveTypeMap = new Map<LeaveType, { days: number; count: number }>();
  const leaveStatusMap = new Map<LeaveStatus, number>();
  for (const lv of leaveRequests) {
    const tRow = leaveTypeMap.get(lv.leaveType) ?? { days: 0, count: 0 };
    tRow.days += Number.isFinite(lv.days) ? Math.max(0, lv.days) : 0;
    tRow.count += 1;
    leaveTypeMap.set(lv.leaveType, tRow);
    leaveStatusMap.set(lv.status, (leaveStatusMap.get(lv.status) ?? 0) + 1);
  }

  const leaveByType = LEAVE_TYPES.map((t) => ({
    leaveType: t.id,
    label: t.label,
    days: leaveTypeMap.get(t.id)?.days ?? 0,
    count: leaveTypeMap.get(t.id)?.count ?? 0,
  }));

  const leaveByStatus = LEAVE_STATUSES.map((s) => ({
    status: s.id,
    label: s.label,
    count: leaveStatusMap.get(s.id) ?? 0,
  }));

  let draftNetPay = 0;
  let processedNetPay = 0;
  let paidNetPay = 0;
  for (const p of payrollRecords) {
    const amt = Number.isFinite(p.netPay) ? Math.max(0, p.netPay) : 0;
    if (p.status === 'draft') draftNetPay += amt;
    else if (p.status === 'processed') processedNetPay += amt;
    else if (p.status === 'paid') paidNetPay += amt;
  }
  draftNetPay = Math.round(draftNetPay * 100) / 100;
  processedNetPay = Math.round(processedNetPay * 100) / 100;
  paidNetPay = Math.round(paidNetPay * 100) / 100;

  const wfSummary = calculateWorkforceSummary({
    members,
    attendance,
    leaveRequests,
    todayIso: new Date(nowMs).toISOString().slice(0, 10),
  });

  return {
    sales: {
      totalRecords: overview.totalRecords,
      totalLeads: overview.totalLeads,
      totalOpportunities: overview.totalOpportunities,
      conversionRatePercent: overview.conversionRatePercent,
      pipeline: overview.pipeline,
      avgDealSize,
      pipelineByStage,
      bySource,
      byService,
      byUnit,
    },
    activity: {
      totalActivities: activities.length,
      doneActivities,
      openActivities,
      completionRatePercent:
        activities.length > 0 ? Math.round((doneActivities / activities.length) * 100) : 0,
      totalLoggedHours,
      timerHours,
      shiftHours,
      manualHours,
      byType,
      byStatus,
      byAssignee,
    },
    hrms: {
      totalMembers: wfSummary.totalMembers,
      activeMembers: wfSummary.activeMembers,
      weeklyCapacityHours: wfSummary.weeklyCapacityHours,
      attendanceRecordsCount: attendance.length,
      attendanceRatePercent,
      attendanceBreakdown,
      leaveByType,
      leaveByStatus,
      payrollSummary: {
        recordCount: payrollRecords.length,
        draftNetPay,
        processedNetPay,
        paidNetPay,
        totalNetPay: Math.round((draftNetPay + processedNetPay + paidNetPay) * 100) / 100,
      },
      capacityByTeam: wfSummary.capacityByTeam.map((t) => ({
        ...t,
        timesheetHours: Math.round((teamHoursMap.get(t.teamId) ?? 0) * 100) / 100,
      })),
    },
  };
}

// --- ERP Module Permissions, Discussion Channels & Gamification Engine ---

export const MESSAGE_CHANNELS: {
  id: import('../types/crm').MessageChannel;
  label: string;
  description: string;
  kind?: 'general' | 'department' | 'legacy';
}[] = [
  { id: 'general', label: 'General (All Agency)', description: 'Agency-wide announcements, wins & daily standups', kind: 'general' },
  { id: 'founding', label: 'Founding Team', description: 'Leadership strategy, OKRs & executive decisions', kind: 'department' },
  { id: 'operation', label: 'Operation Team', description: 'Workflows, delivery coordination & agency ops', kind: 'department' },
  { id: 'marketing', label: 'Marketing Team', description: 'Brand campaigns, content calendars & positioning', kind: 'department' },
  { id: 'ads', label: 'Ads Team', description: 'Meta, Google Ads, ROAS & performance media', kind: 'department' },
  { id: 'sales', label: 'Sales Team', description: 'Lead outreach, discovery calls, proposals & deals', kind: 'department' },
  { id: 'content', label: 'Content Team', description: 'Copywriting, scripts, hooks & editorial drafts', kind: 'department' },
  { id: 'video', label: 'Video Team', description: 'Reels, shoots, edits & motion graphics reviews', kind: 'department' },
  { id: 'photo', label: 'Photo Team', description: 'Photography shoots, selects & color grading', kind: 'department' },
  { id: 'design', label: 'Design Team', description: 'Brand identity, creatives, UI & static assets', kind: 'department' },
  { id: 'finance', label: 'Finance Team', description: 'Invoices, retainers, payroll & expenses', kind: 'department' },
  { id: 'surtiebhaiyo', label: 'SurtieBhaiyo Team', description: 'SurtieBhaiyo (SB) unit campaigns & coordination', kind: 'department' },
  { id: 'surtiebhaiyo_studios', label: 'SurtieBhaiyo Studios Team', description: 'SBS studio bookings, shoots & productions', kind: 'department' },
  { id: 'projects', label: 'Projects (Legacy)', description: 'Earlier project handoff channel', kind: 'legacy' },
  { id: 'creative', label: 'Creative (Legacy)', description: 'Earlier creative critiques channel', kind: 'legacy' },
  { id: 'production', label: 'Production (Legacy)', description: 'Earlier production channel', kind: 'legacy' },
  { id: 'deals', label: 'Deals (Legacy)', description: 'Earlier closed deals channel', kind: 'legacy' },
  { id: 'automation', label: 'Automation (Legacy)', description: 'Earlier automation alerts channel', kind: 'legacy' },
];

export const PERMISSION_LEVELS: {
  id: import('../types/crm').PermissionLevel;
  label: string;
  shortLabel: string;
  rank: number;
}[] = [
  { id: 'none', label: 'Hidden (No Access)', shortLabel: 'Hidden', rank: 0 },
  { id: 'view', label: 'View Only', shortLabel: 'View', rank: 1 },
  { id: 'edit', label: 'Create & Edit', shortLabel: 'Edit', rank: 2 },
  { id: 'admin', label: 'Full / Admin', shortLabel: 'Admin', rank: 3 },
];

export const ERP_PERMISSION_MODULES: {
  id: import('../types/crm').ErpPermissionModule;
  label: string;
  group: string;
}[] = [
  { id: 'my_day', label: 'My Day', group: 'Workspace' },
  { id: 'bi', label: 'BI Dashboards', group: 'Workspace' },
  { id: 'rewards', label: 'Rewards & XP', group: 'Workspace' },
  { id: 'crm', label: 'CRM (Leads, Deals & Activities)', group: 'Sales & Clients' },
  { id: 'clients', label: 'Clients & Retainers', group: 'Sales & Clients' },
  { id: 'tasks', label: 'Task Management', group: 'Agency Delivery' },
  { id: 'projects', label: 'Project Management', group: 'Agency Delivery' },
  { id: 'approvals', label: 'Creative Approvals', group: 'Agency Delivery' },
  { id: 'discussions', label: 'Team Discussions', group: 'Collaboration' },
  { id: 'notifications', label: 'Inbox & Alerts', group: 'Collaboration' },
  { id: 'finance', label: 'Finance (Invoices & Expenses)', group: 'Operations' },
  { id: 'workforce', label: 'Workforce & HRMS', group: 'Operations' },
];

const PERMISSION_RANK: Record<import('../types/crm').PermissionLevel, number> = {
  none: 0,
  view: 1,
  edit: 2,
  admin: 3,
};

export type ResolvedPermissions = Record<
  import('../types/crm').ErpPermissionModule,
  import('../types/crm').PermissionLevel
>;

export function resolveUserPermissions(
  member?: Pick<TeamMember, 'permissions'> | null
): ResolvedPermissions {
  const result = {} as ResolvedPermissions;
  const saved = member?.permissions;
  for (const mod of ERP_PERMISSION_MODULES) {
    const level = saved?.[mod.id];
    result[mod.id] =
      level === 'none' || level === 'view' || level === 'edit' || level === 'admin'
        ? level
        : 'admin';
  }
  return result;
}

export function hasModuleAccess(
  permissions: ResolvedPermissions,
  moduleId: import('../types/crm').ErpPermissionModule,
  minLevel: import('../types/crm').PermissionLevel = 'view'
): boolean {
  return (PERMISSION_RANK[permissions[moduleId]] ?? 0) >= (PERMISSION_RANK[minLevel] ?? 1);
}

export const PRIMARY_ADMIN_EMAIL = 'aksharumdigital@gmail.com';

export function isCrmAdminMember(
  userEmail: string | null | undefined,
  member?: Pick<TeamMember, 'active' | 'permissions'> | null
): boolean {
  const email = (userEmail || '').trim().toLowerCase();
  if (email === PRIMARY_ADMIN_EMAIL) return true;
  if (!member || !member.active) return false;
  return member.permissions?.crm === 'admin';
}

export function selectBestTeamMemberForUser<
  T extends Pick<TeamMember, 'id' | 'email' | 'active' | 'linkedUserId' | 'permissions'>,
>(members: T[], uid: string, email: string | null | undefined, preferredMemberId?: string): T | null {
  const emailLower = (email || '').trim().toLowerCase();
  const candidates = members.filter((m) => {
    const mEmail = (m.email || '').trim().toLowerCase();
    return (Boolean(uid) && m.linkedUserId === uid) || (Boolean(emailLower) && mEmail === emailLower);
  });
  if (candidates.length === 0) return null;

  const score = (m: T): number => {
    let s = 0;
    if (m.active) s += 100;
    if (m.permissions?.crm === 'admin') s += 50;
    if (uid && m.linkedUserId === uid) s += 20;
    if (preferredMemberId && m.id === preferredMemberId) s += 10;
    return s;
  };

  let best = candidates[0];
  let bestScore = score(best);
  for (let i = 1; i < candidates.length; i += 1) {
    const currentScore = score(candidates[i]);
    if (currentScore > bestScore) {
      best = candidates[i];
      bestScore = currentScore;
    }
  }
  return best;
}

export function isCrmAdminSyncedForCaller(params: {
  userEmail: string | null | undefined;
  userUid: string;
  userMemberId?: string;
  members: Pick<TeamMember, 'id' | 'active' | 'linkedUserId' | 'permissions'>[];
}): boolean {
  const email = (params.userEmail || '').trim().toLowerCase();
  if (email === PRIMARY_ADMIN_EMAIL) return true;
  if (!params.userUid || !params.userMemberId) return false;
  const linked = params.members.find((m) => m.id === params.userMemberId);
  return Boolean(
    linked &&
      linked.active &&
      linked.linkedUserId === params.userUid &&
      linked.permissions?.crm === 'admin'
  );
}

export function sanitizeTeamMemberWritePayload<
  T extends { permissions?: Partial<Record<import('../types/crm').ErpPermissionModule, import('../types/crm').PermissionLevel>> },
>(data: T, options: { isEditing: boolean; canManagePermissions: boolean }): T {
  if (options.canManagePermissions) return data;
  if (options.isEditing) {
    const { permissions: _omitted, ...rest } = data;
    return rest as T;
  }
  const safePermissions = data.permissions
    ? {
        ...data.permissions,
        ...(data.permissions.crm === 'admin' ? { crm: 'edit' as const } : {}),
      }
    : getPermissionPreset('standard');
  return {
    ...data,
    permissions: safePermissions,
  };
}

export const MY_DAY_SHORTCUT_IDS = [
  'bi',
  'rewards',
  'leads',
  'opportunities',
  'activities',
  'clients',
  'tasks',
  'projects',
  'approvals',
  'discussions',
  'notifications',
  'finance',
  'workforce',
  'profile',
] as const;

export const DEFAULT_MY_DAY_SHORTCUTS: import('../types/crm').MyDayShortcutId[] = [
  'leads',
  'opportunities',
  'activities',
  'tasks',
  'projects',
  'bi',
  'discussions',
  'workforce',
];

export function normalizeMyDayShortcuts(
  raw: unknown,
  allowedIds?: readonly import('../types/crm').MyDayShortcutId[]
): import('../types/crm').MyDayShortcutId[] {
  const validSet = new Set<string>(allowedIds ?? MY_DAY_SHORTCUT_IDS);
  if (!Array.isArray(raw)) {
    return DEFAULT_MY_DAY_SHORTCUTS.filter((id) => validSet.has(id));
  }
  const result: import('../types/crm').MyDayShortcutId[] = [];
  const seen = new Set<string>();
  for (const item of raw) {
    if (typeof item !== 'string') continue;
    if (!validSet.has(item) || seen.has(item)) continue;
    seen.add(item);
    result.push(item as import('../types/crm').MyDayShortcutId);
    if (result.length >= MY_DAY_SHORTCUT_IDS.length) break;
  }
  return result;
}

export function reorderMyDayShortcuts(
  shortcuts: import('../types/crm').MyDayShortcutId[],
  id: import('../types/crm').MyDayShortcutId,
  direction: 'prev' | 'next'
): import('../types/crm').MyDayShortcutId[] {
  const idx = shortcuts.indexOf(id);
  if (idx === -1) return shortcuts;
  const targetIdx = direction === 'prev' ? idx - 1 : idx + 1;
  if (targetIdx < 0 || targetIdx >= shortcuts.length) return shortcuts;
  const next = [...shortcuts];
  const [moved] = next.splice(idx, 1);
  next.splice(targetIdx, 0, moved);
  return next;
}

export function countAccessibleModules(permissions: ResolvedPermissions): number {
  return ERP_PERMISSION_MODULES.filter((m) => permissions[m.id] !== 'none').length;
}

export function getPermissionPreset(
  preset: 'admin' | 'standard' | 'viewer'
): ResolvedPermissions {
  if (preset === 'admin') {
    return resolveUserPermissions(null);
  }
  if (preset === 'viewer') {
    const perms = {} as ResolvedPermissions;
    for (const m of ERP_PERMISSION_MODULES) {
      perms[m.id] = m.id === 'workforce' || m.id === 'finance' ? 'none' : 'view';
    }
    return perms;
  }
  return {
    my_day: 'edit',
    bi: 'view',
    rewards: 'view',
    crm: 'edit',
    clients: 'view',
    tasks: 'edit',
    projects: 'edit',
    approvals: 'edit',
    discussions: 'edit',
    notifications: 'edit',
    finance: 'none',
    workforce: 'view',
  };
}

// --- Gamification Engine (Real Firestore Telemetry -> XP, Levels, Badges, Leaderboard) ---

export const XP_RULES = {
  checkInDay: 25,
  completedActivity: 30,
  timerHour: 40,
  leadCreated: 20,
  wonDeal: 150,
  completedProject: 180,
  approvedItem: 35,
  discussionMessage: 10,
} as const;

export const GAMIFICATION_LEVELS: { level: number; title: string; minXp: number }[] = [
  { level: 1, title: 'Rookie Creator', minXp: 0 },
  { level: 2, title: 'Studio Contributor', minXp: 150 },
  { level: 3, title: 'Campaign Builder', minXp: 400 },
  { level: 4, title: 'Agency Pro', minXp: 800 },
  { level: 5, title: 'Lead Strategist', minXp: 1400 },
  { level: 6, title: 'Creative Director', minXp: 2200 },
  { level: 7, title: 'Akshar Legend', minXp: 3500 },
];

export interface GamificationBadge {
  id: string;
  title: string;
  description: string;
  earned: boolean;
  progress: number;
  target: number;
}

export interface GamificationBreakdown {
  attendanceDays: number;
  completedActivities: number;
  timerHours: number;
  leadsCreated: number;
  wonDeals: number;
  completedProjects: number;
  approvedItems: number;
  discussionPosts: number;
}

export interface UserGamificationStats {
  totalXp: number;
  level: number;
  levelTitle: string;
  nextLevelXp: number | null;
  levelProgressPercent: number;
  attendanceStreak: number;
  breakdown: GamificationBreakdown;
  badges: GamificationBadge[];
}

export interface LeaderboardRow {
  uid: string;
  memberId?: string;
  name: string;
  role: string;
  teamLabel: string;
  totalXp: number;
  level: number;
  levelTitle: string;
  badgesEarned: number;
  completedActivities: number;
  wonDeals: number;
  completedProjects: number;
  attendanceDays: number;
}

function resolveLevelFromXp(xp: number): {
  level: number;
  levelTitle: string;
  nextLevelXp: number | null;
  levelProgressPercent: number;
} {
  let current = GAMIFICATION_LEVELS[0];
  let next: (typeof GAMIFICATION_LEVELS)[number] | null = null;
  for (let i = 0; i < GAMIFICATION_LEVELS.length; i += 1) {
    if (xp >= GAMIFICATION_LEVELS[i].minXp) {
      current = GAMIFICATION_LEVELS[i];
      next = GAMIFICATION_LEVELS[i + 1] ?? null;
    }
  }
  if (!next) {
    return {
      level: current.level,
      levelTitle: current.title,
      nextLevelXp: null,
      levelProgressPercent: 100,
    };
  }
  const span = Math.max(1, next.minXp - current.minXp);
  const progress = Math.min(100, Math.max(0, Math.round(((xp - current.minXp) / span) * 100)));
  return {
    level: current.level,
    levelTitle: current.title,
    nextLevelXp: next.minXp,
    levelProgressPercent: progress,
  };
}

function computeAttendanceStreak(dates: string[], todayIso: string): number {
  if (dates.length === 0) return 0;
  const unique = new Set(dates.filter(Boolean));
  let cursor = new Date(`${todayIso}T00:00:00Z`);
  if (Number.isNaN(cursor.getTime())) return unique.size;

  if (!unique.has(todayIso)) {
    cursor = new Date(cursor.getTime() - 24 * 60 * 60 * 1000);
  }
  let streak = 0;
  for (let i = 0; i < 365; i += 1) {
    const iso = cursor.toISOString().slice(0, 10);
    if (!unique.has(iso)) break;
    streak += 1;
    cursor = new Date(cursor.getTime() - 24 * 60 * 60 * 1000);
  }
  return streak;
}

export function calculateUserGamificationStats(params: {
  userUid: string;
  userName?: string;
  memberId?: string;
  leads: Pick<Lead, 'ownerId' | 'assignedToUid' | 'stage'>[];
  activities: {
    ownerId: string;
    assignedToUid: string;
    status: string;
    accumulatedSeconds: number;
    timerStartedAtMs: number | null;
  }[];
  attendance: Pick<AttendanceRecord, 'memberId' | 'memberUserId' | 'ownerId' | 'date' | 'status'>[];
  projects: Pick<Project, 'ownerId' | 'assignedToUid' | 'assigneeName' | 'status'>[];
  approvals: Pick<ApprovalItem, 'ownerId' | 'status' | 'requestedBy'>[];
  messages: { ownerId: string }[];
  todayIso?: string;
  nowMs?: number;
}): UserGamificationStats {
  const { userUid, memberId } = params;
  const normalizedName = (params.userName || '').trim().toLowerCase();
  const todayIso = params.todayIso || new Date().toISOString().slice(0, 10);
  const nowMs = params.nowMs ?? Date.now();

  const matchesMember = (r: { memberId?: string; memberUserId?: string; ownerId?: string }) =>
    (Boolean(r.memberUserId) && r.memberUserId === userUid) ||
    (Boolean(memberId) && r.memberId === memberId) ||
    (!r.memberUserId && r.ownerId === userUid);

  const presentDates = params.attendance
    .filter(
      (r) =>
        matchesMember(r) &&
        (r.status === 'present' || r.status === 'remote' || r.status === 'late' || r.status === 'half_day')
    )
    .map((r) => r.date);
  const uniquePresentDates = Array.from(new Set(presentDates));
  const attendanceDays = uniquePresentDates.length;
  const attendanceStreak = computeAttendanceStreak(uniquePresentDates, todayIso);

  const userActivities = params.activities.filter(
    (a) => a.assignedToUid === userUid || (!a.assignedToUid && a.ownerId === userUid)
  );
  const completedActivities = userActivities.filter((a) => a.status === 'done').length;
  const totalSeconds = userActivities.reduce(
    (sum, a) => sum + getActivityElapsedSeconds(a, nowMs),
    0
  );
  const timerHours = Math.round((totalSeconds / 3600) * 10) / 10;

  const leadsCreated = params.leads.filter((l) => l.ownerId === userUid).length;
  const wonDeals = params.leads.filter(
    (l) => l.stage === 'won' && (l.assignedToUid === userUid || (!l.assignedToUid && l.ownerId === userUid))
  ).length;

  const completedProjects = params.projects.filter(
    (p) =>
      p.status === 'completed' &&
      (p.assignedToUid === userUid ||
        (normalizedName !== '' && p.assigneeName.trim().toLowerCase() === normalizedName) ||
        (!p.assignedToUid && p.ownerId === userUid))
  ).length;

  const approvedItems = params.approvals.filter(
    (a) =>
      a.status === 'approved' &&
      (a.ownerId === userUid ||
        (normalizedName !== '' && a.requestedBy.trim().toLowerCase() === normalizedName))
  ).length;

  const discussionPosts = params.messages.filter((m) => m.ownerId === userUid).length;

  const totalXp = Math.round(
    attendanceDays * XP_RULES.checkInDay +
      completedActivities * XP_RULES.completedActivity +
      Math.floor(timerHours) * XP_RULES.timerHour +
      leadsCreated * XP_RULES.leadCreated +
      wonDeals * XP_RULES.wonDeal +
      completedProjects * XP_RULES.completedProject +
      approvedItems * XP_RULES.approvedItem +
      discussionPosts * XP_RULES.discussionMessage
  );

  const levelInfo = resolveLevelFromXp(totalXp);

  const badges: GamificationBadge[] = [
    {
      id: 'first_checkin',
      title: 'Clocked In',
      description: 'Log your first attendance check-in.',
      earned: attendanceDays >= 1,
      progress: Math.min(attendanceDays, 1),
      target: 1,
    },
    {
      id: 'streak_5',
      title: 'Consistency Star',
      description: 'Reach a 5-day attendance streak.',
      earned: attendanceStreak >= 5,
      progress: Math.min(attendanceStreak, 5),
      target: 5,
    },
    {
      id: 'lead_hunter',
      title: 'Pipeline Builder',
      description: 'Create 5 or more CRM leads.',
      earned: leadsCreated >= 5,
      progress: Math.min(leadsCreated, 5),
      target: 5,
    },
    {
      id: 'closer',
      title: 'Deal Closer',
      description: 'Close your first Won opportunity.',
      earned: wonDeals >= 1,
      progress: Math.min(wonDeals, 1),
      target: 1,
    },
    {
      id: 'task_finisher',
      title: 'Momentum Maker',
      description: 'Complete 5 lead activities.',
      earned: completedActivities >= 5,
      progress: Math.min(completedActivities, 5),
      target: 5,
    },
    {
      id: 'deep_focus',
      title: 'Deep Focus',
      description: 'Log 5+ hours with activity timers.',
      earned: timerHours >= 5,
      progress: Math.min(Math.floor(timerHours), 5),
      target: 5,
    },
    {
      id: 'project_shipper',
      title: 'Ship It',
      description: 'Deliver a completed agency project.',
      earned: completedProjects >= 1,
      progress: Math.min(completedProjects, 1),
      target: 1,
    },
    {
      id: 'team_voice',
      title: 'Team Voice',
      description: 'Post 5 updates in Team Discussions.',
      earned: discussionPosts >= 5,
      progress: Math.min(discussionPosts, 5),
      target: 5,
    },
  ];

  return {
    totalXp,
    level: levelInfo.level,
    levelTitle: levelInfo.levelTitle,
    nextLevelXp: levelInfo.nextLevelXp,
    levelProgressPercent: levelInfo.levelProgressPercent,
    attendanceStreak,
    breakdown: {
      attendanceDays,
      completedActivities,
      timerHours,
      leadsCreated,
      wonDeals,
      completedProjects,
      approvedItems,
      discussionPosts,
    },
    badges,
  };
}

export function calculateAgencyLeaderboard(params: {
  members: TeamMember[];
  leads: Pick<Lead, 'ownerId' | 'assignedToUid' | 'stage'>[];
  activities: {
    ownerId: string;
    assignedToUid: string;
    status: string;
    accumulatedSeconds: number;
    timerStartedAtMs: number | null;
  }[];
  attendance: Pick<AttendanceRecord, 'memberId' | 'memberUserId' | 'ownerId' | 'date' | 'status'>[];
  projects: Pick<Project, 'ownerId' | 'assignedToUid' | 'assigneeName' | 'status'>[];
  approvals: Pick<ApprovalItem, 'ownerId' | 'status' | 'requestedBy'>[];
  messages: { ownerId: string }[];
  todayIso?: string;
  nowMs?: number;
}): LeaderboardRow[] {
  const uniqueByUid = new Map<string, TeamMember>();
  for (const m of params.members) {
    if (!m.active) continue;
    const key = m.linkedUserId || m.id;
    const prev = uniqueByUid.get(key);
    if (!prev || (m.permissions?.crm === 'admin' && prev.permissions?.crm !== 'admin')) {
      uniqueByUid.set(key, m);
    }
  }

  const rows: LeaderboardRow[] = Array.from(uniqueByUid.values()).map((m) => {
      const uid = m.linkedUserId || m.id;
      const stats = calculateUserGamificationStats({
        userUid: uid,
        userName: m.name,
        memberId: m.id,
        leads: params.leads,
        activities: params.activities,
        attendance: params.attendance,
        projects: params.projects,
        approvals: params.approvals,
        messages: params.messages,
        todayIso: params.todayIso,
        nowMs: params.nowMs,
      });
      return {
        uid,
        memberId: m.id,
        name: m.name,
        role: m.role,
        teamLabel: getFunctionalTeamMeta(m.department).shortLabel,
        totalXp: stats.totalXp,
        level: stats.level,
        levelTitle: stats.levelTitle,
        badgesEarned: stats.badges.filter((b) => b.earned).length,
        completedActivities: stats.breakdown.completedActivities,
        wonDeals: stats.breakdown.wonDeals,
        completedProjects: stats.breakdown.completedProjects,
        attendanceDays: stats.breakdown.attendanceDays,
      };
    });

  return rows.sort((a, b) => b.totalXp - a.totalXp || a.name.localeCompare(b.name));
}

// --- Task Management & Check-In / Check-Out Helpers ---

export const TASK_CATEGORIES: string[] = [
  'Campaign',
  'Design',
  'Video & Photo',
  'Content & Copy',
  'Ads & Performance',
  'Client Delivery',
  'Follow-up',
  'Proposal',
  'Review',
  'Operations',
];

export const TASK_STATUS_META: {
  id: AgencyTask['status'];
  label: string;
  description: string;
}[] = [
  { id: 'todo', label: 'To Do', description: 'Queued and ready to check in' },
  { id: 'in_progress', label: 'In Progress', description: 'Actively being worked on' },
  { id: 'done', label: 'Done', description: 'Completed and signed off' },
];

export const TASK_PRIORITY_META: {
  id: AgencyTask['priority'];
  label: string;
}[] = [
  { id: 'high', label: 'High' },
  { id: 'medium', label: 'Medium' },
  { id: 'low', label: 'Low' },
];

export function isTaskCheckedIn(task: Pick<AgencyTask, 'checkedInAtMs'>): boolean {
  return typeof task.checkedInAtMs === 'number' && task.checkedInAtMs > 0;
}

export function getTaskElapsedSeconds(
  task: Pick<AgencyTask, 'accumulatedSeconds' | 'checkedInAtMs'>,
  nowMs: number = Date.now()
): number {
  const base =
    typeof task.accumulatedSeconds === 'number' && Number.isFinite(task.accumulatedSeconds)
      ? Math.max(0, task.accumulatedSeconds)
      : 0;
  if (typeof task.checkedInAtMs === 'number' && task.checkedInAtMs > 0) {
    const running = Math.max(0, Math.floor((nowMs - task.checkedInAtMs) / 1000));
    return base + running;
  }
  return base;
}

function formatClockHHMM(date: Date): string {
  return `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;
}

export function getLocalDateIso(input: Date | number = new Date()): string {
  const date = input instanceof Date ? input : new Date(input);
  if (Number.isNaN(date.getTime())) {
    const fallback = new Date();
    const y = String(fallback.getFullYear()).padStart(4, '0');
    const m = String(fallback.getMonth() + 1).padStart(2, '0');
    const d = String(fallback.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }
  const y = String(date.getFullYear()).padStart(4, '0');
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export interface TaskCheckOutComputation {
  deltaSeconds: number;
  nextAccumulatedSeconds: number;
  nextSessionCount: number;
  checkInIso: string;
  checkOutIso: string;
  checkInTime: string;
  checkOutTime: string;
  date: string;
  hours: number;
}

export function calculateTaskCheckOutPayload(
  task: Pick<AgencyTask, 'checkedInAtMs' | 'accumulatedSeconds' | 'sessionCount'>,
  nowMs: number = Date.now()
): TaskCheckOutComputation {
  const safeNowMs = Number.isFinite(nowMs) && nowMs > 0 ? nowMs : Date.now();
  const startedMs =
    typeof task.checkedInAtMs === 'number' &&
    Number.isFinite(task.checkedInAtMs) &&
    task.checkedInAtMs > 0
      ? task.checkedInAtMs
      : safeNowMs;
  const deltaSeconds = Math.max(0, Math.min(86400, Math.floor((safeNowMs - startedMs) / 1000)));
  const prevAcc =
    typeof task.accumulatedSeconds === 'number' && Number.isFinite(task.accumulatedSeconds)
      ? Math.max(0, Math.round(task.accumulatedSeconds))
      : 0;
  const prevSessions =
    typeof task.sessionCount === 'number' && Number.isFinite(task.sessionCount)
      ? Math.max(0, Math.round(task.sessionCount))
      : 0;

  const startDate = new Date(startedMs);
  const endDate = new Date(safeNowMs);
  const hours = Math.min(24, Math.max(0, Math.round((deltaSeconds / 3600) * 100) / 100));

  return {
    deltaSeconds,
    nextAccumulatedSeconds: Math.min(36000000, prevAcc + deltaSeconds),
    nextSessionCount: Math.min(100000, prevSessions + 1),
    checkInIso: startDate.toISOString(),
    checkOutIso: endDate.toISOString(),
    checkInTime: formatClockHHMM(startDate),
    checkOutTime: formatClockHHMM(endDate),
    date: getLocalDateIso(endDate),
    hours,
  };
}

export interface TaskSummaryStats {
  total: number;
  todo: number;
  inProgress: number;
  done: number;
  overdue: number;
  checkedInCount: number;
  totalLoggedHours: number;
  totalEstimatedHours: number;
  totalSessions: number;
}

export function calculateTaskSummary(
  tasks: AgencyTask[],
  todayIso: string,
  nowMs: number = Date.now()
): TaskSummaryStats {
  let todo = 0;
  let inProgress = 0;
  let done = 0;
  let overdue = 0;
  let checkedInCount = 0;
  let totalSeconds = 0;
  let totalEstimatedHours = 0;
  let totalSessions = 0;

  for (const t of tasks) {
    if (t.status === 'todo') todo += 1;
    else if (t.status === 'in_progress') inProgress += 1;
    else if (t.status === 'done') done += 1;

    if (t.status !== 'done' && t.dueDate && t.dueDate < todayIso) {
      overdue += 1;
    }
    if (isTaskCheckedIn(t)) checkedInCount += 1;
    totalSeconds += getTaskElapsedSeconds(t, nowMs);
    totalEstimatedHours +=
      typeof t.estimatedHours === 'number' && Number.isFinite(t.estimatedHours)
        ? Math.max(0, t.estimatedHours)
        : 0;
    totalSessions +=
      typeof t.sessionCount === 'number' && Number.isFinite(t.sessionCount)
        ? Math.max(0, t.sessionCount)
        : 0;
  }

  return {
    total: tasks.length,
    todo,
    inProgress,
    done,
    overdue,
    checkedInCount,
    totalLoggedHours: Math.round((totalSeconds / 3600) * 100) / 100,
    totalEstimatedHours: Math.round(totalEstimatedHours * 100) / 100,
    totalSessions,
  };
}

export const ADMIN_ALERT_RECIPIENT_UID = 'ALL_ADMINS';

/**
 * Convert Firestore Timestamp-like objects, Date, ISO strings, or numbers into epoch ms.
 */
export function toTimestampMs(value: unknown): number {
  if (!value) return 0;
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (value instanceof Date) return Number.isNaN(value.getTime()) ? 0 : value.getTime();
  if (typeof value === 'string') {
    const parsed = new Date(value).getTime();
    return Number.isNaN(parsed) ? 0 : parsed;
  }
  if (typeof value === 'object') {
    const obj = value as { toDate?: () => Date; seconds?: number; nanoseconds?: number };
    if (typeof obj.toDate === 'function') {
      const d = obj.toDate();
      return d instanceof Date && !Number.isNaN(d.getTime()) ? d.getTime() : 0;
    }
    if (typeof obj.seconds === 'number' && Number.isFinite(obj.seconds)) {
      const nanos = typeof obj.nanoseconds === 'number' && Number.isFinite(obj.nanoseconds) ? obj.nanoseconds : 0;
      return Math.floor(obj.seconds * 1000 + nanos / 1_000_000);
    }
  }
  return 0;
}

export interface DailyShiftSessionLike {
  id: string;
  checkInIso: string;
  checkOutIso: string;
  checkInTime: string;
  checkOutTime: string;
  durationSeconds: number;
  hours: number;
  workMode: 'office' | 'remote' | 'hybrid';
  status: 'open' | 'submitted' | 'approved' | 'rejected';
}

export interface DailyShiftSummary<T extends DailyShiftSessionLike = DailyShiftSessionLike> {
  sessionCount: number;
  closedSessionCount: number;
  openShift: T | null;
  firstCheckInTime: string;
  lastCheckOutTime: string;
  totalShiftSeconds: number;
  totalShiftHours: number;
  attendanceStatus: AttendanceStatus;
  isLate: boolean;
}

/**
 * Aggregate multiple check-in / check-out shift sessions recorded on the same day.
 * Never overwrites prior sessions — sums all closed durations and keeps the earliest check-in
 * and latest check-out for daily attendance sync.
 */
export function summarizeDailyShiftSessions<T extends DailyShiftSessionLike>(
  shifts: T[],
  fallbackWorkMode: 'office' | 'remote' | 'hybrid' = 'office',
  graceCutoffTime = '10:00'
): DailyShiftSummary<T> {
  const ordered = [...shifts].sort((a, b) => {
    const aMs = a.checkInIso ? new Date(a.checkInIso).getTime() : parseTimeToMinutes(a.checkInTime) ?? 0;
    const bMs = b.checkInIso ? new Date(b.checkInIso).getTime() : parseTimeToMinutes(b.checkInTime) ?? 0;
    return aMs - bMs;
  });

  const openShifts = ordered.filter((s) => s.status === 'open');
  const openShift = openShifts.length > 0 ? openShifts[openShifts.length - 1] : null;
  const closedShifts = ordered.filter((s) => s.status !== 'open');

  let totalShiftSeconds = 0;
  for (const s of closedShifts) {
    if (typeof s.durationSeconds === 'number' && Number.isFinite(s.durationSeconds) && s.durationSeconds > 0) {
      totalShiftSeconds += s.durationSeconds;
    } else if (typeof s.hours === 'number' && Number.isFinite(s.hours) && s.hours > 0) {
      totalShiftSeconds += Math.round(s.hours * 3600);
    }
  }
  totalShiftSeconds = Math.min(86400, Math.max(0, Math.round(totalShiftSeconds)));
  const totalShiftHours = Math.round((totalShiftSeconds / 3600) * 100) / 100;

  const firstCheckInTime = ordered.find((s) => Boolean(s.checkInTime))?.checkInTime || '';
  const lastCheckOutTime = [...closedShifts].reverse().find((s) => Boolean(s.checkOutTime))?.checkOutTime || '';
  const workMode = openShift?.workMode || ordered[ordered.length - 1]?.workMode || fallbackWorkMode;

  const calc = calculateAttendanceFromCheckInOut({
    checkInTime: firstCheckInTime,
    checkOutTime: openShift && totalShiftHours === 0 ? '' : lastCheckOutTime,
    workMode,
    durationSeconds: openShift && totalShiftSeconds === 0 ? undefined : totalShiftSeconds,
    graceCutoffTime,
  });

  return {
    sessionCount: ordered.length,
    closedSessionCount: closedShifts.length,
    openShift,
    firstCheckInTime,
    lastCheckOutTime,
    totalShiftSeconds,
    totalShiftHours,
    attendanceStatus: calc.status,
    isLate: calc.isLate,
  };
}

export function findActiveOpenShift<
  T extends Pick<TimesheetEntry, 'id' | 'date' | 'source' | 'status' | 'userId' | 'memberId' | 'checkInIso' | 'checkInTime'>
>(
  timesheets: T[],
  userUid: string,
  linkedMemberId?: string | null,
  preferredDateIso?: string
): T | null {
  if (!userUid && !linkedMemberId) return null;
  const matchesUser = (t: T) =>
    (Boolean(userUid) && t.userId === userUid) ||
    (Boolean(linkedMemberId) && (t.memberId === linkedMemberId || t.userId === linkedMemberId));

  const openList = timesheets.filter(
    (t) => t.source === 'shift' && t.status === 'open' && matchesUser(t)
  );
  if (openList.length === 0) return null;

  const sortNewest = (a: T, b: T) => {
    const isoCmp = (b.checkInIso || '').localeCompare(a.checkInIso || '');
    if (isoCmp !== 0) return isoCmp;
    const dateCmp = (b.date || '').localeCompare(a.date || '');
    if (dateCmp !== 0) return dateCmp;
    return (b.checkInTime || '').localeCompare(a.checkInTime || '');
  };

  if (preferredDateIso) {
    const todayOpen = openList.filter((t) => t.date === preferredDateIso);
    if (todayOpen.length > 0) {
      return [...todayOpen].sort(sortNewest)[0];
    }
  }
  return [...openList].sort(sortNewest)[0];
}

export function computeShiftDurationSeconds(
  shift: Pick<TimesheetEntry, 'date' | 'checkInIso' | 'checkInTime'>,
  nowMs: number = Date.now()
): number {
  const safeNow = Number.isFinite(nowMs) && nowMs > 0 ? nowMs : Date.now();
  let startedMs = NaN;
  if (shift.checkInIso) {
    const parsed = new Date(shift.checkInIso).getTime();
    if (!Number.isNaN(parsed) && parsed > 0) {
      startedMs = parsed;
    }
  }
  if (Number.isNaN(startedMs) && shift.date && shift.checkInTime) {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(shift.date.trim());
    const tm = /^(\d{1,2}):(\d{2})/.exec(shift.checkInTime.trim());
    if (m && tm) {
      const dt = new Date(
        Number(m[1]),
        Number(m[2]) - 1,
        Number(m[3]),
        Number(tm[1]),
        Number(tm[2]),
        0,
        0
      );
      if (!Number.isNaN(dt.getTime())) {
        startedMs = dt.getTime();
      }
    }
  }
  if (Number.isNaN(startedMs)) return 0;
  return Math.max(0, Math.min(86400, Math.floor((safeNow - startedMs) / 1000)));
}

export interface IncomingNotificationLike {
  id: string;
  read: boolean;
  createdAt?: unknown;
}

/**
 * Compute newly arrived unread notifications compared against a previously seen ID set.
 * On the very first snapshot (`isInitialLoad = true`), returns an empty array so existing
 * historical alerts never spam the user when opening the app.
 */
export function detectIncomingNotifications<T extends IncomingNotificationLike>(
  items: T[],
  seenIds: Set<string>,
  isInitialLoad: boolean,
  maxPopouts = 3
): { incoming: T[]; nextSeenIds: Set<string> } {
  const nextSeenIds = new Set(seenIds);
  if (isInitialLoad) {
    for (const item of items) {
      if (item.id) nextSeenIds.add(item.id);
    }
    return { incoming: [], nextSeenIds };
  }

  const fresh: T[] = [];
  for (const item of items) {
    if (!item.id) continue;
    if (!nextSeenIds.has(item.id)) {
      nextSeenIds.add(item.id);
      if (!item.read) fresh.push(item);
    }
  }

  fresh.sort((a, b) => toTimestampMs(b.createdAt) - toTimestampMs(a.createdAt));
  return {
    incoming: fresh.slice(0, Math.max(1, maxPopouts)),
    nextSeenIds,
  };
}

export interface ErpAssistantContextInput {
  userName: string;
  userEmail: string;
  userUid: string;
  linkedMemberId?: string;
  userRole: string;
  isCrmAdmin: boolean;
  accessibleModules: string[];
  activeModule: string;
  selectedUnit: string;
  todayIso: string;
  weeklyCapacityHours: number;
  leads: {
    id: string;
    title: string;
    company: string;
    recordType?: 'lead' | 'opportunity';
    stage: LeadStage;
    expectedRevenue: number;
    probability: number;
    source: string;
    serviceType: string;
    expectedCloseDate: string;
    leadOwner?: string;
    businessUnit?: BusinessUnit;
    dateCreated?: string;
    ownerId: string;
    assignedToUid?: string;
    activities?: Record<string, string>;
  }[];
  activities: {
    id: string;
    leadId: string;
    company: string;
    title: string;
    activityType: string;
    status: string;
    dueDate: string;
    assignedToUid: string;
    assignedToName: string;
    ownerId: string;
    accumulatedSeconds: number;
    timerStartedAtMs: number | null;
    businessUnit?: BusinessUnit;
  }[];
  crmHistory: {
    entityType: string;
    entityLabel: string;
    action: string;
    summary: string;
    actorName?: string;
    createdAt?: unknown;
  }[];
  members: {
    id: string;
    name: string;
    email: string;
    role: string;
    department: string;
    employmentType: string;
    hourlyRate: number;
    weeklyCapacityHours: number;
    active: boolean;
    ownerId: string;
  }[];
  attendance: {
    id: string;
    memberId: string;
    memberUserId?: string;
    memberName: string;
    functionalTeam: FunctionalTeam;
    businessUnit: BusinessUnit;
    date: string;
    status: AttendanceStatus;
    checkIn: string;
    checkOut: string;
    hoursWorked: number;
    notes: string;
    ownerId: string;
  }[];
  timesheets: {
    id: string;
    userId: string;
    memberId: string;
    memberName: string;
    date: string;
    source: 'shift' | 'activity_timer' | 'task_timer' | 'manual';
    workMode: 'office' | 'remote' | 'hybrid';
    checkInTime: string;
    checkOutTime: string;
    hours: number;
    status: 'open' | 'submitted' | 'approved' | 'rejected';
    functionalTeam: FunctionalTeam;
    activityTitle?: string;
  }[];
  leaveRequests: {
    id: string;
    memberId: string;
    memberName: string;
    functionalTeam: FunctionalTeam;
    businessUnit: BusinessUnit;
    leaveType: 'annual' | 'sick' | 'casual' | 'unpaid' | 'wfh';
    startDate: string;
    endDate: string;
    days: number;
    reason: string;
    status: 'pending' | 'approved' | 'rejected';
    ownerId: string;
  }[];
  payrollRecords: {
    status: 'draft' | 'processed' | 'paid';
    netPay: number;
  }[];
  holidaysCount: number;
  projects: {
    id: string;
    name: string;
    clientName: string;
    clientId: string;
    orderId: string;
    serviceType: string;
    status: 'planning' | 'in_progress' | 'review' | 'completed' | 'on_hold';
    assigneeName: string;
    dueDate: string;
    budget: number;
    hoursBudgeted: number;
    hoursLogged: number;
    progress: number;
    notes: string;
    ownerId: string;
    businessUnit?: BusinessUnit;
    functionalTeam?: FunctionalTeam;
  }[];
  tasks: {
    id: string;
    title: string;
    description: string;
    dueDate: string;
    priority: 'low' | 'medium' | 'high';
    status: 'todo' | 'in_progress' | 'done';
    linkedLeadId: string;
    linkedOrderId: string;
    category: string;
    ownerId: string;
    assignedToName?: string;
    estimatedHours?: number;
    accumulatedSeconds?: number;
    checkedInAtMs?: number | null;
    sessionCount?: number;
    businessUnit?: BusinessUnit;
    functionalTeam?: FunctionalTeam;
  }[];
  clients: {
    name: string;
    company?: string;
    status?: string;
    businessUnit?: BusinessUnit;
  }[];
  invoices: {
    invoiceNumber: string;
    clientName: string;
    status: 'draft' | 'sent' | 'partial' | 'paid' | 'overdue' | 'void';
    currency: CurrencyCode;
    amount: number;
    amountPaid: number;
    dueDate: string;
    businessUnit?: BusinessUnit;
  }[];
  expenses: {
    title: string;
    vendor: string;
    category: string;
    currency: CurrencyCode;
    amount: number;
    status: 'pending' | 'approved' | 'reimbursed';
    billable: boolean;
    date: string;
  }[];
  approvals: {
    title: string;
    category: string;
    status: 'pending' | 'revision_requested' | 'approved' | 'rejected';
    requestedBy?: string;
    dueDate?: string;
    businessUnit?: BusinessUnit;
  }[];
  messagesCount: number;
  notifications: {
    category: string;
    title: string;
    body: string;
    senderName?: string;
    read: boolean;
    recipientUid: string;
    createdAt?: unknown;
  }[];
  gamification?: {
    totalXp: number;
    level: number;
    levelTitle: string;
    attendanceStreak?: number;
    badgesEarned?: number;
    leaderboardTop?: {
      name: string;
      role: string;
      teamLabel: string;
      level: number;
      totalXp: number;
      wonDeals: number;
      completedActivities: number;
    }[];
  };
  screenshotsSummary?: {
    total: number;
    todayCount: number;
    averageActivityPercent: number;
    uniqueMembersToday: number;
  };
  nowMs?: number;
}

/**
 * Builds a bounded, strictly numeric & structured ERP BI snapshot for the AI assistant
 * using the same calculation helpers that power the live dashboards.
 */
export function buildErpAssistantContext(input: ErpAssistantContextInput) {
  const nowMs = input.nowMs ?? Date.now();
  const crmOverview = calculateCrmOverviewStats(
    input.leads as Parameters<typeof calculateCrmOverviewStats>[0]
  );
  const finance = calculateFinanceSummary(
    input.invoices as Parameters<typeof calculateFinanceSummary>[0],
    input.expenses as Parameters<typeof calculateFinanceSummary>[1]
  );
  const projectStats = calculateProjectStats(
    input.projects as Parameters<typeof calculateProjectStats>[0]
  );
  const taskStats = calculateTaskSummary(
    input.tasks as Parameters<typeof calculateTaskSummary>[0],
    input.todayIso,
    nowMs
  );
  const workforce = calculateWorkforceSummary({
    members: input.members as Parameters<typeof calculateWorkforceSummary>[0]['members'],
    attendance: input.attendance as Parameters<typeof calculateWorkforceSummary>[0]['attendance'],
    leaveRequests: input.leaveRequests as Parameters<typeof calculateWorkforceSummary>[0]['leaveRequests'],
    todayIso: input.todayIso,
  });
  const bi = calculateBiDashboardStats({
    leads: input.leads as Parameters<typeof calculateBiDashboardStats>[0]['leads'],
    activities: input.activities as Parameters<typeof calculateBiDashboardStats>[0]['activities'],
    timesheets: input.timesheets,
    attendance: input.attendance as Parameters<typeof calculateBiDashboardStats>[0]['attendance'],
    leaveRequests: input.leaveRequests as Parameters<typeof calculateBiDashboardStats>[0]['leaveRequests'],
    payrollRecords: input.payrollRecords,
    members: input.members as Parameters<typeof calculateBiDashboardStats>[0]['members'],
    nowMs,
  });
  const myDay = getMyDaySnapshot({
    leads: input.leads as Parameters<typeof getMyDaySnapshot>[0]['leads'],
    activities: input.activities as Parameters<typeof getMyDaySnapshot>[0]['activities'],
    attendance: input.attendance as Parameters<typeof getMyDaySnapshot>[0]['attendance'],
    timesheets: input.timesheets,
    currentUserUid: input.userUid,
    linkedMemberId: input.linkedMemberId,
    weeklyCapacityHours: input.weeklyCapacityHours,
    todayIso: input.todayIso,
  });
  const exec = calculateExecutiveSummary({
    tasks: input.tasks.map((t) => ({
      status: t.status,
      dueDate: t.dueDate,
      businessUnit: t.businessUnit || 'ADCA',
    })),
    approvals: input.approvals.map((a) => ({
      status: a.status,
      businessUnit: a.businessUnit || 'ADCA',
    })),
    invoices: input.invoices.map((inv) => ({
      status: inv.status,
      amount: inv.amount,
      amountPaid: inv.amountPaid,
      businessUnit: inv.businessUnit || 'ADCA',
    })),
    todayIso: input.todayIso,
  });

  const topOpenDeals = input.leads
    .filter((l) => l.stage !== 'won' && l.stage !== 'lost')
    .sort((a, b) => (b.expectedRevenue || 0) - (a.expectedRevenue || 0))
    .slice(0, 8)
    .map((l) => ({
      company: l.company,
      title: l.title,
      type: l.recordType || 'opportunity',
      stage: l.stage,
      value: l.expectedRevenue,
      owner: l.leadOwner || 'Unassigned',
      unit: l.businessUnit || 'ADCA',
      closeDate: l.expectedCloseDate || '',
    }));

  const overdueActivities = input.activities
    .filter((a) => a.status !== 'done' && a.status !== 'cancelled' && a.dueDate && a.dueDate < input.todayIso)
    .slice(0, 8)
    .map((a) => ({
      company: a.company,
      title: a.title,
      dueDate: a.dueDate,
      assignee: a.assignedToName || 'Unassigned',
      status: a.status,
    }));

  const urgentTasks = input.tasks
    .filter((t) => t.status !== 'done')
    .sort((a, b) => {
      const pOrder = { high: 0, medium: 1, low: 2 };
      return (pOrder[a.priority] ?? 2) - (pOrder[b.priority] ?? 2) || (a.dueDate || '9999').localeCompare(b.dueDate || '9999');
    })
    .slice(0, 8)
    .map((t) => ({
      title: t.title,
      status: t.status,
      priority: t.priority,
      dueDate: t.dueDate || '',
      assignee: t.assignedToName || 'Unassigned',
      unit: t.businessUnit || 'ADCA',
      checkedIn: Boolean(t.checkedInAtMs),
    }));

  const activeProjects = input.projects
    .filter((p) => p.status !== 'completed')
    .slice(0, 6)
    .map((p) => ({
      name: p.name,
      client: p.clientName,
      status: p.status,
      progress: p.progress,
      assignee: p.assigneeName || 'Unassigned',
      dueDate: p.dueDate || '',
      budget: p.budget,
    }));

  const unpaidInvoices = input.invoices
    .filter((inv) => inv.status !== 'paid' && inv.status !== 'void')
    .sort((a, b) => (b.amount - b.amountPaid) - (a.amount - a.amountPaid))
    .slice(0, 6)
    .map((inv) => ({
      number: inv.invoiceNumber,
      client: inv.clientName,
      status: inv.status,
      currency: inv.currency,
      balanceDue: Math.max(0, inv.amount - inv.amountPaid),
      dueDate: inv.dueDate,
    }));

  const pendingApprovals = input.approvals
    .filter((a) => a.status === 'pending' || a.status === 'revision_requested')
    .slice(0, 6)
    .map((a) => ({
      title: a.title,
      category: a.category,
      status: a.status,
      requestedBy: a.requestedBy || '',
      dueDate: a.dueDate || '',
    }));

  const unreadPersonalCount = input.notifications.filter(
    (n) => !n.read && n.category !== 'admin_event' && n.recipientUid === input.userUid
  ).length;
  const unreadAdminCount = input.isCrmAdmin
    ? input.notifications.filter((n) => !n.read && n.category === 'admin_event').length
    : 0;
  const recentAdminEvents = input.isCrmAdmin
    ? [...input.notifications]
        .filter((n) => n.category === 'admin_event')
        .sort((a, b) => toTimestampMs(b.createdAt) - toTimestampMs(a.createdAt))
        .slice(0, 6)
        .map((n) => ({ title: n.title, body: n.body.slice(0, 140), actor: n.senderName || '' }))
    : [];

  const teamDirectory = input.members.slice(0, 40).map((m) => ({
    name: m.name,
    role: m.role,
    primaryTeam: getFunctionalTeamMeta(m.department).shortLabel,
    teams: getMemberTeams(m).map((tid) => getFunctionalTeamMeta(tid).shortLabel),
    active: m.active,
  }));

  const rosterToday = buildDailyTeamAttendanceRoster({
    members: input.members as Parameters<typeof buildDailyTeamAttendanceRoster>[0]['members'],
    attendance: input.attendance as Parameters<typeof buildDailyTeamAttendanceRoster>[0]['attendance'],
    timesheets: input.timesheets as Parameters<typeof buildDailyTeamAttendanceRoster>[0]['timesheets'],
    leaveRequests: input.leaveRequests as Parameters<typeof buildDailyTeamAttendanceRoster>[0]['leaveRequests'],
    dateIso: input.todayIso,
  });

  const pendingLeaveDetails = input.leaveRequests
    .filter((l) => l.status === 'pending')
    .slice(0, 10)
    .map((l) => ({
      memberName: l.memberName,
      leaveType: l.leaveType,
      startDate: l.startDate,
      endDate: l.endDate,
      days: l.days,
      reason: l.reason.slice(0, 100),
    }));

  const recentShiftsToday = input.timesheets
    .filter((t) => t.date === input.todayIso)
    .slice(0, 15)
    .map((t) => ({
      memberName: t.memberName,
      source: t.source,
      workMode: t.workMode,
      checkIn: t.checkInTime,
      checkOut: t.checkOutTime,
      hours: t.hours,
      status: t.status,
    }));

  const recentLeads = input.leads.slice(0, 18).map((l) => ({
    company: l.company,
    title: l.title,
    type: l.recordType || 'opportunity',
    stage: l.stage,
    valueInr: l.expectedRevenue,
    owner: l.leadOwner || 'Unassigned',
    unit: l.businessUnit || 'ADCA',
  }));

  return {
    generatedAt: input.todayIso,
    organization: {
      name: 'Akshar Digital Creative Agency',
      businessUnits: ['ADCA', 'SB (SurtieBhaiyo)', 'SBS (SurtieBhaiyo Studios)'],
      functionalTeams: FUNCTIONAL_TEAMS.map((t) => t.label),
      defaultCurrency: 'INR (₹)',
      activeEmployees: workforce.activeMembers,
      teamDirectory,
    },
    viewer: {
      name: input.userName,
      role: input.userRole,
      isCrmAdmin: input.isCrmAdmin,
      activeModule: input.activeModule,
      selectedUnitFilter: input.selectedUnit,
      accessibleModules: input.accessibleModules,
      gamification: input.gamification || null,
    },
    myDay: {
      shiftHoursToday: myDay.shiftHoursToday,
      timerHoursToday: myDay.timerHoursToday,
      totalWorkedHoursToday: myDay.totalWorkedHoursToday,
      dailyTargetHours: myDay.dailyTargetHours,
      weeklyTargetHours: myDay.weeklyTargetHours,
      remainingHoursToday: myDay.remainingHoursToday,
      overtimeHoursToday: myDay.overtimeHoursToday,
      todayShiftSessions: myDay.todayShifts.length,
      todayAttendanceStatus: myDay.todayAttendance?.status || 'not_checked_in',
      todayDeadlinesCount: myDay.todayDeadlines.length,
      overdueDeadlinesCount: myDay.overdueDeadlines.length,
      todayLeadsCreated: myDay.todayLeadsCreated.length,
    },
    executiveSummary: exec,
    crm: {
      totalRecords: crmOverview.totalRecords,
      totalLeads: crmOverview.totalLeads,
      totalOpportunities: crmOverview.totalOpportunities,
      conversionRatePercent: crmOverview.conversionRatePercent,
      pipeline: crmOverview.pipeline,
      byUnit: crmOverview.byUnit,
      topSources: bi.sales.bySource.slice(0, 5),
      avgDealSize: bi.sales.avgDealSize,
      totalActivities: bi.activity.totalActivities,
      completedActivities: bi.activity.doneActivities,
      activityCompletionRatePercent: bi.activity.completionRatePercent,
      totalLoggedActivityHours: bi.activity.totalLoggedHours,
      overdueActivitiesCount: overdueActivities.length,
      topOpenDeals,
      recentLeads,
      overdueActivities,
      recentHistory: input.crmHistory.slice(0, 6).map((h) => ({
        entity: h.entityType,
        label: h.entityLabel,
        action: h.action,
        summary: h.summary.slice(0, 140),
      })),
    },
    workforce: {
      totalMembers: workforce.totalMembers,
      activeMembers: workforce.activeMembers,
      weeklyCapacityHours: workforce.weeklyCapacityHours,
      presentToday: workforce.presentToday,
      remoteToday: workforce.remoteToday,
      absentToday: workforce.absentToday,
      onLeaveToday: workforce.onLeaveToday,
      hoursLoggedToday: workforce.hoursLoggedToday,
      attendanceRatePercent: bi.hrms.attendanceRatePercent,
      pendingLeaves: workforce.pendingLeaves,
      approvedLeaves: workforce.approvedLeaves,
      pendingLeaveDetails,
      todayAttendanceRoster: rosterToday.slice(0, 35).map((r) => ({
        name: r.member.name,
        team: getFunctionalTeamMeta(r.member.department).shortLabel,
        status: r.status,
        checkIn: r.checkIn,
        checkOut: r.checkOut,
        hours: r.hoursWorked,
        workMode: r.workMode,
      })),
      missingCheckInToday: rosterToday
        .filter((r) => r.status === 'not_checked_in')
        .map((r) => r.member.name),
      recentShiftsToday,
      screenshotsSummary: input.screenshotsSummary || null,
      payroll: bi.hrms.payrollSummary,
      holidaysCount: input.holidaysCount,
    },
    tasksAndProjects: {
      tasks: taskStats,
      urgentTasks,
      projects: projectStats,
      activeProjects,
    },
    clients: {
      totalClients: input.clients.length,
      sample: input.clients.slice(0, 15).map((c) => ({
        name: c.name,
        company: c.company || '',
        status: c.status || 'active',
        unit: c.businessUnit || 'ADCA',
      })),
    },
    finance: {
      summary: finance,
      totalInvoices: input.invoices.length,
      totalExpenses: input.expenses.length,
      unpaidInvoices,
    },
    approvals: {
      total: input.approvals.length,
      pendingCount: exec.overall.pendingApprovals,
      pendingItems: pendingApprovals,
    },
    activity: {
      discussionMessagesCount: input.messagesCount,
      unreadPersonalNotifications: unreadPersonalCount,
      unreadAdminAlerts: unreadAdminCount,
      recentAdminEvents,
    },
  };
}

export interface DailyQuestItem {
  id: 'check_in' | 'activity' | 'lead' | 'focus_hours';
  title: string;
  description: string;
  xpReward: number;
  progress: number;
  target: number;
  completed: boolean;
}

export function buildDailyQuests(params: {
  hasCheckedInToday: boolean;
  activitiesCompletedToday: number;
  leadsCreatedToday: number;
  workedHoursToday: number;
  dailyTargetHours: number;
}): {
  quests: DailyQuestItem[];
  completedCount: number;
  totalCount: number;
  totalQuestXp: number;
  earnedQuestXp: number;
} {
  const safeTarget = Math.max(1, Math.round(params.dailyTargetHours * 10) / 10);
  const safeHours = Math.max(0, Math.round(params.workedHoursToday * 10) / 10);

  const quests: DailyQuestItem[] = [
    {
      id: 'check_in',
      title: 'Start your shift',
      description: 'Check in for today',
      xpReward: XP_RULES.checkInDay,
      progress: params.hasCheckedInToday ? 1 : 0,
      target: 1,
      completed: params.hasCheckedInToday,
    },
    {
      id: 'activity',
      title: 'Move a deal forward',
      description: 'Complete 1 activity',
      xpReward: XP_RULES.completedActivity,
      progress: Math.min(1, Math.max(0, Math.floor(params.activitiesCompletedToday))),
      target: 1,
      completed: params.activitiesCompletedToday >= 1,
    },
    {
      id: 'lead',
      title: 'Grow the pipeline',
      description: 'Add 1 new lead today',
      xpReward: XP_RULES.leadCreated,
      progress: Math.min(1, Math.max(0, Math.floor(params.leadsCreatedToday))),
      target: 1,
      completed: params.leadsCreatedToday >= 1,
    },
    {
      id: 'focus_hours',
      title: 'Hit daily target',
      description: `${safeTarget}h focused work`,
      xpReward: XP_RULES.timerHour,
      progress: Math.min(safeTarget, safeHours),
      target: safeTarget,
      completed: safeHours >= safeTarget,
    },
  ];

  const completedCount = quests.filter((q) => q.completed).length;
  const totalQuestXp = quests.reduce((sum, q) => sum + q.xpReward, 0);
  const earnedQuestXp = quests
    .filter((q) => q.completed)
    .reduce((sum, q) => sum + q.xpReward, 0);

  return {
    quests,
    completedCount,
    totalCount: quests.length,
    totalQuestXp,
    earnedQuestXp,
  };
}

/**
 * Returns a deduplicated, normalized list of all teams assigned to a member.
 * Always includes the member's primary `department`.
 */
export function getMemberTeams(member: {
  department?: string;
  departments?: string[];
}): FunctionalTeam[] {
  const validSet = new Set<FunctionalTeam>(FUNCTIONAL_TEAMS.map((t) => t.id));
  const out: FunctionalTeam[] = [];
  const seen = new Set<FunctionalTeam>();

  const primary = normalizeFunctionalTeam(member.department || 'operation');
  if (validSet.has(primary)) {
    out.push(primary);
    seen.add(primary);
  }

  if (Array.isArray(member.departments)) {
    for (const raw of member.departments) {
      const norm = normalizeFunctionalTeam(raw);
      if (validSet.has(norm) && !seen.has(norm)) {
        out.push(norm);
        seen.add(norm);
      }
    }
  }
  return out;
}

export function memberBelongsToTeam(
  member: { department?: string; departments?: string[] },
  teamId: FunctionalTeam
): boolean {
  return getMemberTeams(member).includes(teamId);
}

/**
 * Toggles a secondary team membership while always preserving the primary team.
 */
export function toggleMemberTeam(
  currentTeams: FunctionalTeam[],
  teamId: FunctionalTeam,
  primaryTeam: FunctionalTeam
): FunctionalTeam[] {
  const normalizedPrimary = normalizeFunctionalTeam(primaryTeam);
  const current = new Set<FunctionalTeam>(currentTeams.map((t) => normalizeFunctionalTeam(t)));
  current.add(normalizedPrimary);

  if (teamId !== normalizedPrimary) {
    if (current.has(teamId)) {
      current.delete(teamId);
    } else if (current.size < 12) {
      current.add(teamId);
    }
  }
  return Array.from(current);
}

/**
 * Generates a deterministic, order-independent thread ID for 1-on-1 direct chats.
 */
export function getDirectChatThreadId(uidA: string, uidB: string): string {
  const cleanA = uidA.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 50);
  const cleanB = uidB.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 50);
  if (!cleanA || !cleanB) return '';
  const [first, second] = [cleanA, cleanB].sort();
  return `dm_${first}__${second}`;
}

export const CHAT_QUICK_REACTIONS = ['👍', '❤️', '😂', '😮', '🙏', '🔥', '✅', '🎉'] as const;

export interface ReactionSummaryItem {
  emoji: string;
  count: number;
  uids: string[];
  mine: boolean;
}

/**
 * Aggregates per-user reaction map `{ [uid]: emoji }` into sorted pills for rendering.
 */
export function summarizeReactions(
  reactions: Record<string, string> | undefined,
  currentUserUid: string
): ReactionSummaryItem[] {
  if (!reactions || typeof reactions !== 'object') return [];
  const map = new Map<string, string[]>();
  for (const [uid, emoji] of Object.entries(reactions)) {
    if (!emoji || typeof emoji !== 'string') continue;
    const list = map.get(emoji) ?? [];
    list.push(uid);
    map.set(emoji, list);
  }
  return Array.from(map.entries())
    .map(([emoji, uids]) => ({
      emoji,
      count: uids.length,
      uids,
      mine: uids.includes(currentUserUid),
    }))
    .sort((a, b) => b.count - a.count || a.emoji.localeCompare(b.emoji));
}

/**
 * Toggles a user's reaction emoji in a per-user reaction map.
 */
export function toggleReactionMap(
  reactions: Record<string, string> | undefined,
  userUid: string,
  emoji: string
): Record<string, string> {
  const next: Record<string, string> = { ...(reactions ?? {}) };
  if (next[userUid] === emoji) {
    delete next[userUid];
  } else {
    next[userUid] = emoji;
  }
  return next;
}

/**
 * Computes next poll vote list for a user (single-choice or multi-select).
 */
export function togglePollVote(
  poll: { options: string[]; allowMultiple: boolean; votes?: Record<string, number[]> },
  userUid: string,
  optionIndex: number
): number[] {
  if (optionIndex < 0 || optionIndex >= poll.options.length) return [];
  const current = Array.isArray(poll.votes?.[userUid])
    ? poll.votes![userUid].filter((i) => Number.isInteger(i) && i >= 0 && i < poll.options.length)
    : [];
  if (poll.allowMultiple) {
    return current.includes(optionIndex)
      ? current.filter((i) => i !== optionIndex)
      : [...current, optionIndex].sort((a, b) => a - b);
  }
  return current.length === 1 && current[0] === optionIndex ? [] : [optionIndex];
}

export interface PollOptionTally {
  index: number;
  label: string;
  voterUids: string[];
  votes: number;
  percent: number;
  selectedByMe: boolean;
}

/**
 * Summarizes live poll votes into percentages and voter lists.
 */
export function summarizePoll(
  poll: { options: string[]; votes?: Record<string, number[]> },
  currentUserUid: string
): { totalVotes: number; totalVoters: number; options: PollOptionTally[] } {
  const votesObj = poll.votes && typeof poll.votes === 'object' ? poll.votes : {};
  const voters = Object.entries(votesObj).filter(([, list]) => Array.isArray(list) && list.length > 0);
  const perOption: string[][] = poll.options.map(() => []);

  let totalVotes = 0;
  for (const [uid, list] of voters) {
    const seen = new Set<number>();
    for (const idx of list) {
      if (Number.isInteger(idx) && idx >= 0 && idx < poll.options.length && !seen.has(idx)) {
        seen.add(idx);
        perOption[idx].push(uid);
        totalVotes += 1;
      }
    }
  }

  return {
    totalVotes,
    totalVoters: voters.length,
    options: poll.options.map((label, index) => {
      const voterUids = perOption[index];
      return {
        index,
        label,
        voterUids,
        votes: voterUids.length,
        percent: voters.length > 0 ? Math.round((voterUids.length / voters.length) * 100) : 0,
        selectedByMe: voterUids.includes(currentUserUid),
      };
    }),
  };
}

/**
 * Extracts safe http/https URLs from message text for the Media, Links & Docs gallery.
 */
export function extractSafeUrlsFromText(text: string): string[] {
  if (!text) return [];
  const matches = text.match(/https?:\/\/[^\s<>"{}|\\^`\[\]]+/gi) ?? [];
  const out: string[] = [];
  const seen = new Set<string>();
  for (const raw of matches) {
    const cleaned = raw.replace(/[.,;:!?)]+$/, '');
    const safe = getSafeHttpUrl(cleaned);
    if (safe && !seen.has(safe)) {
      seen.add(safe);
      out.push(safe);
    }
  }
  return out;
}

export type ChatTextToken =
  | { type: 'text'; value: string }
  | { type: 'bold'; value: string }
  | { type: 'italic'; value: string }
  | { type: 'strike'; value: string }
  | { type: 'code'; value: string }
  | { type: 'codeblock'; value: string }
  | { type: 'url'; value: string }
  | { type: 'mention'; value: string };

/**
 * Safely tokenizes WhatsApp-style inline formatting (*bold*, _italic_, ~strike~, `code`, ```block```,
 * URLs, and @mentions) without producing raw HTML.
 */
export function tokenizeWhatsAppText(text: string): ChatTextToken[] {
  if (!text) return [];
  const pattern =
    /(```[\s\S]+?```|`[^`\n]+`|https?:\/\/[^\s<>"{}|\\^`\[\]]+|@all|@[A-Za-z][A-Za-z0-9_.-]{1,28}|\*(?=[^\s*])[^*\n]*?[^\s*]\*|_(?=[^\s_])[^_\n]*?[^\s_]_|~(?=[^\s~])[^~\n]*?[^\s~]~)/g;
  const tokens: ChatTextToken[] = [];
  let lastIndex = 0;

  for (const match of text.matchAll(pattern)) {
    const raw = match[0];
    const start = match.index ?? 0;
    if (start > lastIndex) {
      tokens.push({ type: 'text', value: text.slice(lastIndex, start) });
    }

    if (raw.startsWith('```') && raw.endsWith('```') && raw.length > 6) {
      tokens.push({ type: 'codeblock', value: raw.slice(3, -3).replace(/^\n/, '').replace(/\n$/, '') });
    } else if (raw.startsWith('`') && raw.endsWith('`') && raw.length > 2) {
      tokens.push({ type: 'code', value: raw.slice(1, -1) });
    } else if (/^https?:\/\//i.test(raw)) {
      const cleaned = raw.replace(/[.,;:!?)]+$/, '');
      const trailing = raw.slice(cleaned.length);
      const safe = getSafeHttpUrl(cleaned);
      if (safe) {
        tokens.push({ type: 'url', value: safe });
        if (trailing) tokens.push({ type: 'text', value: trailing });
      } else {
        tokens.push({ type: 'text', value: raw });
      }
    } else if (raw.startsWith('@')) {
      tokens.push({ type: 'mention', value: raw });
    } else if (raw.startsWith('*') && raw.endsWith('*') && raw.length > 2) {
      tokens.push({ type: 'bold', value: raw.slice(1, -1) });
    } else if (raw.startsWith('_') && raw.endsWith('_') && raw.length > 2) {
      tokens.push({ type: 'italic', value: raw.slice(1, -1) });
    } else if (raw.startsWith('~') && raw.endsWith('~') && raw.length > 2) {
      tokens.push({ type: 'strike', value: raw.slice(1, -1) });
    } else {
      tokens.push({ type: 'text', value: raw });
    }
    lastIndex = start + raw.length;
  }

  if (lastIndex < text.length) {
    tokens.push({ type: 'text', value: text.slice(lastIndex) });
  }
  return tokens;
}

/**
 * Counts unread messages in a group channel given the viewer's last-read timestamp (ms).
 */
export function countUnreadGroupMessages(
  messages: { ownerId: string; createdAt?: unknown }[],
  currentUserUid: string,
  lastReadMs: number
): number {
  let count = 0;
  for (const m of messages) {
    if (m.ownerId === currentUserUid) continue;
    const ms = toTimestampMs(m.createdAt);
    if (ms > lastReadMs) count += 1;
  }
  return count;
}

/**
 * Counts unread incoming direct messages for the recipient.
 */
export function countUnreadDirectMessages(
  dms: { ownerId: string; recipientUid: string; readByRecipient?: boolean }[],
  currentUserUid: string
): number {
  let count = 0;
  for (const dm of dms) {
    if (dm.recipientUid === currentUserUid && dm.ownerId !== currentUserUid && !dm.readByRecipient) {
      count += 1;
    }
  }
  return count;
}

/**
 * Computes the next `departments` array and optional promoted primary `department`
 * when removing a member from a department discussion group.
 * Returns `null` if removing the team would leave the employee with zero teams.
 */
export function getTeamRemovalUpdate(
  member: Pick<TeamMember, 'department' | 'departments'>,
  teamToRemove: FunctionalTeam
): { departments: FunctionalTeam[]; nextPrimary?: FunctionalTeam } | null {
  const current = getMemberTeams(member);
  const next = current.filter((t) => t !== teamToRemove);
  if (next.length === 0) return null;
  const primary = normalizeFunctionalTeam(member.department);
  return {
    departments: next,
    nextPrimary: primary === teamToRemove ? next[0] : undefined,
  };
}

export type DailyRosterStatus =
  | 'present'
  | 'checked_in'
  | 'remote'
  | 'half_day'
  | 'late'
  | 'on_leave'
  | 'absent'
  | 'not_checked_in';

export interface DailyTeamAttendanceRow {
  member: TeamMember;
  status: DailyRosterStatus;
  checkIn: string;
  checkOut: string;
  sessionCount: number;
  hoursWorked: number;
  dailyTargetHours: number;
  workMode: string;
  attendanceRecord: AttendanceRecord | null;
  isOpenShift: boolean;
  hasCheckedIn: boolean;
}

/**
 * Builds an employee-by-employee attendance roster for a given date ISO (YYYY-MM-DD),
 * combining attendance records, shift timesheet sessions, and approved leave requests.
 */
export function buildDailyTeamAttendanceRoster(params: {
  members: TeamMember[];
  attendance: AttendanceRecord[];
  timesheets: TimesheetEntry[];
  leaveRequests: LeaveRequest[];
  dateIso: string;
}): DailyTeamAttendanceRow[] {
  const activeMembers = params.members
    .filter((m) => m.active)
    .sort((a, b) => a.name.localeCompare(b.name));

  return activeMembers.map((member) => {
    const memberUid = member.linkedUserId || '';
    const dailyTargetHours = getDailyTargetHours(member.weeklyCapacityHours);

    const matchingAttendance = params.attendance.filter(
      (r) =>
        r.date === params.dateIso &&
        (r.memberId === member.id || (memberUid !== '' && r.memberUserId === memberUid))
    );
    const primaryAtt = matchingAttendance[0] ?? null;

    const memberShifts = params.timesheets.filter(
      (t) =>
        t.date === params.dateIso &&
        t.source === 'shift' &&
        (t.memberId === member.id || (memberUid !== '' && t.userId === memberUid))
    );
    const shiftSummary =
      memberShifts.length > 0
        ? summarizeDailyShiftSessions(memberShifts, member.workMode || 'office')
        : null;

    const isOnApprovedLeave = params.leaveRequests.some(
      (lv) =>
        lv.status === 'approved' &&
        lv.startDate <= params.dateIso &&
        lv.endDate >= params.dateIso &&
        (lv.memberId === member.id || (memberUid !== '' && lv.memberUserId === memberUid))
    );

    const isOpenShift = Boolean(shiftSummary?.openShift);
    const sessionCount = shiftSummary?.sessionCount ?? (primaryAtt ? 1 : 0);
    const checkIn = shiftSummary?.firstCheckInTime || primaryAtt?.checkIn || '';
    const checkOut = isOpenShift
      ? ''
      : shiftSummary?.lastCheckOutTime || primaryAtt?.checkOut || '';
    const hoursWorked =
      Math.max(
        shiftSummary?.totalShiftHours ?? 0,
        primaryAtt?.hoursWorked ?? 0
      );
    const workMode =
      shiftSummary?.openShift?.workMode ||
      memberShifts[memberShifts.length - 1]?.workMode ||
      primaryAtt?.workMode ||
      member.workMode ||
      'office';

    const hasCheckedIn =
      Boolean(shiftSummary) ||
      Boolean(primaryAtt && primaryAtt.status !== 'absent' && primaryAtt.status !== 'on_leave');

    let status: DailyRosterStatus = 'not_checked_in';
    if (isOpenShift) {
      status = 'checked_in';
    } else if (primaryAtt) {
      status = primaryAtt.status;
    } else if (shiftSummary) {
      status = shiftSummary.attendanceStatus;
    } else if (isOnApprovedLeave) {
      status = 'on_leave';
    }

    return {
      member,
      status,
      checkIn,
      checkOut,
      sessionCount,
      hoursWorked: Math.round(hoursWorked * 100) / 100,
      dailyTargetHours,
      workMode,
      attendanceRecord: primaryAtt,
      isOpenShift,
      hasCheckedIn,
    };
  });
}

/**
 * Returns active employees who have not checked in on `dateIso` and are not on approved leave.
 */
export function findEmployeesMissingCheckIn(params: {
  members: TeamMember[];
  attendance: AttendanceRecord[];
  timesheets: TimesheetEntry[];
  leaveRequests: LeaveRequest[];
  dateIso: string;
}): TeamMember[] {
  return buildDailyTeamAttendanceRoster(params)
    .filter((row) => row.status === 'not_checked_in')
    .map((row) => row.member);
}

const SAFE_ID_PATTERN = /^[a-zA-Z0-9_-]{1,128}$/;
const SAFE_EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function toSafeOptionalId(value: unknown): string {
  const trimmed = typeof value === 'string' ? value.trim() : '';
  return trimmed && SAFE_ID_PATTERN.test(trimmed) ? trimmed : '';
}

function toSafeOptionalEmail(value: unknown): string {
  const trimmed = typeof value === 'string' ? value.trim().toLowerCase() : '';
  return trimmed && trimmed.length <= 160 && SAFE_EMAIL_PATTERN.test(trimmed) ? trimmed : '';
}

/**
 * Explicitly builds and sanitizes the exact 14 client-supplied notification fields
 * required by firestore.rules (`isValidNotification`) so long names, whitespace emails,
 * invalid IDs, or extra unexpected keys can never cause a silent notification rejection.
 */
export function sanitizeNotificationPayload(
  ownerId: string,
  data: Omit<AppNotification, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>
): Omit<AppNotification, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'> {
  const channel: AppNotification['channel'] = data.channel === 'inmail' ? 'inmail' : 'notification';
  const validCategories: AppNotification['category'][] = [
    'lead_assigned',
    'activity_assigned',
    'task_assigned',
    'leave_update',
    'timesheet_update',
    'payroll_update',
    'message',
    'system',
    'admin_event',
  ];
  const category: AppNotification['category'] = validCategories.includes(data.category)
    ? data.category
    : 'system';

  const title = (typeof data.title === 'string' ? data.title.trim() : '').slice(0, 160) || 'ERP Notification';
  const body = (typeof data.body === 'string' ? data.body.trim() : '').slice(0, 2000) || title;
  const senderUid = toSafeOptionalId(data.senderUid) || ownerId;
  const senderName = (typeof data.senderName === 'string' ? data.senderName.trim() : '').slice(0, 100) || 'Team Member';
  const recipientName = (typeof data.recipientName === 'string' ? data.recipientName.trim() : '').slice(0, 100);

  return {
    channel,
    category,
    title,
    body,
    recipientUid: toSafeOptionalId(data.recipientUid),
    recipientEmail: toSafeOptionalEmail(data.recipientEmail),
    recipientName,
    senderUid,
    senderName,
    senderEmail: toSafeOptionalEmail(data.senderEmail),
    linkedLeadId: toSafeOptionalId(data.linkedLeadId),
    linkedActivityId: toSafeOptionalId(data.linkedActivityId),
    read: Boolean(data.read),
  };
}

// --- Activity <-> Task Sync & Unified My Day Tasks/Activities ---

export function mapActivityStatusToTaskStatus(
  status: import('../types/crm').CustomActivityStatus
): import('../types/crm').TaskStatus {
  if (status === 'done') return 'done';
  if (status === 'in_progress') return 'in_progress';
  return 'todo';
}

export function mapTaskStatusToActivityStatus(
  status: import('../types/crm').TaskStatus
): import('../types/crm').CustomActivityStatus {
  if (status === 'done') return 'done';
  if (status === 'in_progress') return 'in_progress';
  return 'todo';
}

export function sanitizeTaskPayload(
  data: Omit<AgencyTask, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>
): Omit<AgencyTask, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'> {
  const validPriorities: AgencyTask['priority'][] = ['low', 'medium', 'high'];
  const validStatuses: AgencyTask['status'][] = ['todo', 'in_progress', 'done'];
  const validUnits: BusinessUnit[] = ['ADCA', 'SB', 'SBS'];

  const rawTitle = typeof data.title === 'string' ? data.title.trim() : '';
  const rawDescription = typeof data.description === 'string' ? data.description.trim() : '';
  const rawDueDate = typeof data.dueDate === 'string' ? data.dueDate.trim() : '';
  const rawAssignedName = typeof data.assignedToName === 'string' ? data.assignedToName.trim() : '';
  const rawCheckedInName =
    typeof data.checkedInByName === 'string' ? data.checkedInByName.trim() : '';
  const rawLastIn = typeof data.lastCheckInTime === 'string' ? data.lastCheckInTime.trim() : '';
  const rawLastOut = typeof data.lastCheckOutTime === 'string' ? data.lastCheckOutTime.trim() : '';
  const rawCategory = typeof data.category === 'string' ? data.category.trim() : '';

  const est =
    typeof data.estimatedHours === 'number' && Number.isFinite(data.estimatedHours)
      ? Math.max(0, Math.min(1000, data.estimatedHours))
      : 0;
  const acc =
    typeof data.accumulatedSeconds === 'number' && Number.isFinite(data.accumulatedSeconds)
      ? Math.max(0, Math.min(36000000, Math.round(data.accumulatedSeconds)))
      : 0;
  const sessions =
    typeof data.sessionCount === 'number' && Number.isFinite(data.sessionCount)
      ? Math.max(0, Math.min(100000, Math.round(data.sessionCount)))
      : 0;
  const checkedInAtMs =
    typeof data.checkedInAtMs === 'number' &&
    Number.isFinite(data.checkedInAtMs) &&
    data.checkedInAtMs > 0
      ? data.checkedInAtMs
      : null;

  return {
    title: rawTitle.slice(0, 180) || 'Untitled Task',
    description: rawDescription.slice(0, 1200),
    dueDate: rawDueDate.slice(0, 32),
    priority: validPriorities.includes(data.priority) ? data.priority : 'medium',
    status: validStatuses.includes(data.status) ? data.status : 'todo',
    linkedLeadId: toSafeOptionalId(data.linkedLeadId),
    linkedOrderId: toSafeOptionalId(data.linkedOrderId),
    linkedProjectId: toSafeOptionalId(data.linkedProjectId),
    linkedActivityId: toSafeOptionalId(data.linkedActivityId),
    assignedToUid: toSafeOptionalId(data.assignedToUid),
    assignedToName: rawAssignedName.slice(0, 100),
    assignedToEmail: toSafeOptionalEmail(data.assignedToEmail),
    estimatedHours: est,
    checkedInAtMs,
    checkedInByUid: toSafeOptionalId(data.checkedInByUid),
    checkedInByName: rawCheckedInName.slice(0, 100),
    accumulatedSeconds: acc,
    sessionCount: sessions,
    lastCheckInTime: rawLastIn.slice(0, 16),
    lastCheckOutTime: rawLastOut.slice(0, 16),
    category: rawCategory.slice(0, 40) || 'General',
    businessUnit: validUnits.includes(data.businessUnit as BusinessUnit)
      ? (data.businessUnit as BusinessUnit)
      : 'ADCA',
    functionalTeam: normalizeFunctionalTeam(data.functionalTeam),
    ...normalizeTaskRecurrence(data),
  };
}

export function buildTaskPayloadFromActivity(
  activity: {
    id: string;
    leadId: string;
    company: string;
    title: string;
    activityType: string;
    status: import('../types/crm').CustomActivityStatus;
    assignedToUid: string;
    assignedToName: string;
    assignedToEmail: string;
    dueDate: string;
    notes: string;
    businessUnit: BusinessUnit;
  },
  fallbackTeam: Department | string = 'sales'
): Omit<AgencyTask, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'> {
  const safeCompany = typeof activity.company === 'string' ? activity.company.trim() : '';
  const safeTitle = typeof activity.title === 'string' ? activity.title.trim() : '';
  const safeType =
    typeof activity.activityType === 'string' ? activity.activityType.replace('_', ' ').trim() : '';
  const safeNotes = typeof activity.notes === 'string' ? activity.notes.trim() : '';

  const descriptionParts = [
    safeCompany ? `Lead: ${safeCompany}` : '',
    safeType ? `Activity type: ${safeType}` : '',
    safeNotes,
  ].filter(Boolean);

  return sanitizeTaskPayload({
    title: safeTitle || (safeCompany ? `${safeCompany} Follow-up` : 'Lead Activity'),
    description: descriptionParts.join(' · '),
    dueDate: typeof activity.dueDate === 'string' ? activity.dueDate : '',
    priority: 'medium',
    status: mapActivityStatusToTaskStatus(activity.status),
    linkedLeadId: activity.leadId,
    linkedOrderId: '',
    linkedProjectId: '',
    linkedActivityId: activity.id,
    assignedToUid: activity.assignedToUid,
    assignedToName: activity.assignedToName,
    assignedToEmail: activity.assignedToEmail,
    estimatedHours: 0,
    checkedInAtMs: null,
    checkedInByUid: '',
    checkedInByName: '',
    accumulatedSeconds: 0,
    sessionCount: 0,
    lastCheckInTime: '',
    lastCheckOutTime: '',
    category: 'Lead Activity',
    businessUnit: activity.businessUnit || 'ADCA',
    functionalTeam: normalizeFunctionalTeam(fallbackTeam),
  });
}

export function sanitizeTimesheetPayload(
  ownerId: string,
  data: Omit<TimesheetEntry, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>
): Omit<TimesheetEntry, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'> {
  const validSources: TimesheetEntry['source'][] = [
    'shift',
    'activity_timer',
    'task_timer',
    'manual',
  ];
  const validModes: WorkMode[] = ['office', 'remote', 'hybrid'];
  const validStatuses: TimesheetEntry['status'][] = ['open', 'submitted', 'approved', 'rejected'];
  const validUnits: BusinessUnit[] = ['ADCA', 'SB', 'SBS'];

  const safeOwnerId = toSafeOptionalId(ownerId) || 'user';
  const rawMemberName = typeof data.memberName === 'string' ? data.memberName.trim() : '';
  const rawDate = typeof data.date === 'string' ? data.date.trim() : '';
  const rawCheckInIso = typeof data.checkInIso === 'string' ? data.checkInIso.trim() : '';
  const rawCheckOutIso = typeof data.checkOutIso === 'string' ? data.checkOutIso.trim() : '';
  const rawCheckInTime = typeof data.checkInTime === 'string' ? data.checkInTime.trim() : '';
  const rawCheckOutTime = typeof data.checkOutTime === 'string' ? data.checkOutTime.trim() : '';
  const rawActivityTitle = typeof data.activityTitle === 'string' ? data.activityTitle.trim() : '';
  const rawNotes = typeof data.notes === 'string' ? data.notes.trim() : '';

  const durationSeconds =
    typeof data.durationSeconds === 'number' && Number.isFinite(data.durationSeconds)
      ? Math.max(0, Math.min(86400, Math.round(data.durationSeconds)))
      : 0;
  const hours =
    typeof data.hours === 'number' && Number.isFinite(data.hours)
      ? Math.max(0, Math.min(24, Math.round(data.hours * 100) / 100))
      : 0;

  const breakStartedAtMs =
    typeof data.breakStartedAtMs === 'number' && Number.isFinite(data.breakStartedAtMs) && data.breakStartedAtMs > 0
      ? Math.round(data.breakStartedAtMs)
      : 0;
  const breakSeconds =
    typeof data.breakSeconds === 'number' && Number.isFinite(data.breakSeconds)
      ? Math.max(0, Math.min(86400, Math.round(data.breakSeconds)))
      : 0;
  const breakCount =
    typeof data.breakCount === 'number' && Number.isFinite(data.breakCount)
      ? Math.max(0, Math.min(50, Math.round(data.breakCount)))
      : 0;
  const rawBreakLabel = typeof data.breakLabel === 'string' ? data.breakLabel.trim() : '';

  return {
    userId: toSafeOptionalId(data.userId),
    memberId: toSafeOptionalId(data.memberId) || safeOwnerId,
    memberName: rawMemberName.slice(0, 100) || 'Team Member',
    date: rawDate.slice(0, 32) || getLocalDateIso(),
    source: validSources.includes(data.source) ? data.source : 'manual',
    workMode: validModes.includes(data.workMode) ? data.workMode : 'office',
    checkInIso: rawCheckInIso.slice(0, 40),
    checkOutIso: rawCheckOutIso.slice(0, 40),
    checkInTime: rawCheckInTime.slice(0, 16),
    checkOutTime: rawCheckOutTime.slice(0, 16),
    durationSeconds,
    hours,
    breakStartedAtMs,
    breakSeconds,
    breakCount,
    breakLabel: rawBreakLabel.slice(0, 40),
    status: validStatuses.includes(data.status) ? data.status : 'submitted',
    linkedLeadId: toSafeOptionalId(data.linkedLeadId),
    linkedActivityId: toSafeOptionalId(data.linkedActivityId),
    activityTitle: rawActivityTitle.slice(0, 160),
    businessUnit: validUnits.includes(data.businessUnit as BusinessUnit)
      ? (data.businessUnit as BusinessUnit)
      : 'ADCA',
    functionalTeam: normalizeFunctionalTeam(data.functionalTeam),
    notes: rawNotes.slice(0, 600),
  };
}

export function sanitizeTimesheetUpdatePayload(
  data: Partial<Omit<TimesheetEntry, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>>
): Partial<Omit<TimesheetEntry, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>> {
  const validSources: TimesheetEntry['source'][] = [
    'shift',
    'activity_timer',
    'task_timer',
    'manual',
  ];
  const validModes: WorkMode[] = ['office', 'remote', 'hybrid'];
  const validStatuses: TimesheetEntry['status'][] = ['open', 'submitted', 'approved', 'rejected'];
  const validUnits: BusinessUnit[] = ['ADCA', 'SB', 'SBS'];
  const out: Partial<Omit<TimesheetEntry, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>> = {};

  if (data.userId !== undefined) out.userId = toSafeOptionalId(data.userId);
  if (data.memberId !== undefined) {
    const mid = toSafeOptionalId(data.memberId);
    if (mid) out.memberId = mid;
  }
  if (data.memberName !== undefined && typeof data.memberName === 'string') {
    const name = data.memberName.trim().slice(0, 100);
    if (name) out.memberName = name;
  }
  if (data.date !== undefined && typeof data.date === 'string') {
    const d = data.date.trim().slice(0, 32);
    if (d) out.date = d;
  }
  if (data.source !== undefined && validSources.includes(data.source)) out.source = data.source;
  if (data.workMode !== undefined && validModes.includes(data.workMode)) out.workMode = data.workMode;
  if (data.checkInIso !== undefined && typeof data.checkInIso === 'string') {
    out.checkInIso = data.checkInIso.trim().slice(0, 40);
  }
  if (data.checkOutIso !== undefined && typeof data.checkOutIso === 'string') {
    out.checkOutIso = data.checkOutIso.trim().slice(0, 40);
  }
  if (data.checkInTime !== undefined && typeof data.checkInTime === 'string') {
    out.checkInTime = data.checkInTime.trim().slice(0, 16);
  }
  if (data.checkOutTime !== undefined && typeof data.checkOutTime === 'string') {
    out.checkOutTime = data.checkOutTime.trim().slice(0, 16);
  }
  if (data.durationSeconds !== undefined) {
    out.durationSeconds =
      typeof data.durationSeconds === 'number' && Number.isFinite(data.durationSeconds)
        ? Math.max(0, Math.min(86400, Math.round(data.durationSeconds)))
        : 0;
  }
  if (data.hours !== undefined) {
    out.hours =
      typeof data.hours === 'number' && Number.isFinite(data.hours)
        ? Math.max(0, Math.min(24, Math.round(data.hours * 100) / 100))
        : 0;
  }
  if (data.breakStartedAtMs !== undefined) {
    out.breakStartedAtMs =
      typeof data.breakStartedAtMs === 'number' && Number.isFinite(data.breakStartedAtMs) && data.breakStartedAtMs > 0
        ? Math.round(data.breakStartedAtMs)
        : 0;
  }
  if (data.breakSeconds !== undefined) {
    out.breakSeconds =
      typeof data.breakSeconds === 'number' && Number.isFinite(data.breakSeconds)
        ? Math.max(0, Math.min(86400, Math.round(data.breakSeconds)))
        : 0;
  }
  if (data.breakCount !== undefined) {
    out.breakCount =
      typeof data.breakCount === 'number' && Number.isFinite(data.breakCount)
        ? Math.max(0, Math.min(50, Math.round(data.breakCount)))
        : 0;
  }
  if (data.breakLabel !== undefined && typeof data.breakLabel === 'string') {
    out.breakLabel = data.breakLabel.trim().slice(0, 40);
  }
  if (data.status !== undefined && validStatuses.includes(data.status)) out.status = data.status;
  if (data.linkedLeadId !== undefined) out.linkedLeadId = toSafeOptionalId(data.linkedLeadId);
  if (data.linkedActivityId !== undefined) {
    out.linkedActivityId = toSafeOptionalId(data.linkedActivityId);
  }
  if (data.activityTitle !== undefined && typeof data.activityTitle === 'string') {
    out.activityTitle = data.activityTitle.trim().slice(0, 160);
  }
  if (data.businessUnit !== undefined && validUnits.includes(data.businessUnit as BusinessUnit)) {
    out.businessUnit = data.businessUnit as BusinessUnit;
  }
  if (data.functionalTeam !== undefined) {
    out.functionalTeam = normalizeFunctionalTeam(data.functionalTeam);
  }
  if (data.notes !== undefined && typeof data.notes === 'string') {
    out.notes = data.notes.trim().slice(0, 600);
  }
  return out;
}

export function sanitizeAttendancePayload(
  ownerId: string,
  data: Omit<AttendanceRecord, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>
): Omit<AttendanceRecord, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'> {
  const validStatuses: AttendanceStatus[] = [
    'present',
    'remote',
    'half_day',
    'late',
    'absent',
    'on_leave',
  ];
  const validModes: WorkMode[] = ['office', 'remote', 'hybrid'];
  const validUnits: BusinessUnit[] = ['ADCA', 'SB', 'SBS'];

  const safeOwnerId = toSafeOptionalId(ownerId) || 'user';
  const rawName = typeof data.memberName === 'string' ? data.memberName.trim() : '';
  const rawDate = typeof data.date === 'string' ? data.date.trim() : '';
  const rawCheckIn = typeof data.checkIn === 'string' ? data.checkIn.trim() : '';
  const rawCheckOut = typeof data.checkOut === 'string' ? data.checkOut.trim() : '';
  const rawNotes = typeof data.notes === 'string' ? data.notes.trim() : '';
  const hoursWorked =
    typeof data.hoursWorked === 'number' && Number.isFinite(data.hoursWorked)
      ? Math.max(0, Math.min(24, Math.round(data.hoursWorked * 100) / 100))
      : 0;

  return {
    memberId: toSafeOptionalId(data.memberId) || safeOwnerId,
    memberName: rawName.slice(0, 100) || 'Team Member',
    memberUserId: toSafeOptionalId(data.memberUserId),
    date: rawDate.slice(0, 32) || getLocalDateIso(),
    status: validStatuses.includes(data.status) ? data.status : 'present',
    checkIn: rawCheckIn.slice(0, 16),
    checkOut: rawCheckOut.slice(0, 16),
    hoursWorked,
    workMode: validModes.includes(data.workMode as WorkMode)
      ? (data.workMode as WorkMode)
      : 'office',
    calculatedFromShift: Boolean(data.calculatedFromShift),
    businessUnit: validUnits.includes(data.businessUnit as BusinessUnit)
      ? (data.businessUnit as BusinessUnit)
      : 'ADCA',
    functionalTeam: normalizeFunctionalTeam(data.functionalTeam),
    notes: rawNotes.slice(0, 500),
  };
}

export function sanitizeAttendanceUpdatePayload(
  data: Partial<
    Pick<
      AttendanceRecord,
      'status' | 'checkIn' | 'checkOut' | 'hoursWorked' | 'workMode' | 'calculatedFromShift' | 'notes'
    >
  >
): Partial<
  Pick<
    AttendanceRecord,
    'status' | 'checkIn' | 'checkOut' | 'hoursWorked' | 'workMode' | 'calculatedFromShift' | 'notes'
  >
> {
  const validStatuses: AttendanceStatus[] = [
    'present',
    'remote',
    'half_day',
    'late',
    'absent',
    'on_leave',
  ];
  const validModes: WorkMode[] = ['office', 'remote', 'hybrid'];
  const out: Partial<
    Pick<
      AttendanceRecord,
      'status' | 'checkIn' | 'checkOut' | 'hoursWorked' | 'workMode' | 'calculatedFromShift' | 'notes'
    >
  > = {};

  if (data.status !== undefined && validStatuses.includes(data.status)) out.status = data.status;
  if (data.checkIn !== undefined && typeof data.checkIn === 'string') {
    out.checkIn = data.checkIn.trim().slice(0, 16);
  }
  if (data.checkOut !== undefined && typeof data.checkOut === 'string') {
    out.checkOut = data.checkOut.trim().slice(0, 16);
  }
  if (data.hoursWorked !== undefined) {
    out.hoursWorked =
      typeof data.hoursWorked === 'number' && Number.isFinite(data.hoursWorked)
        ? Math.max(0, Math.min(24, Math.round(data.hoursWorked * 100) / 100))
        : 0;
  }
  if (data.workMode !== undefined && validModes.includes(data.workMode as WorkMode)) {
    out.workMode = data.workMode as WorkMode;
  }
  if (data.calculatedFromShift !== undefined) {
    out.calculatedFromShift = Boolean(data.calculatedFromShift);
  }
  if (data.notes !== undefined && typeof data.notes === 'string') {
    out.notes = data.notes.trim().slice(0, 500);
  }
  return out;
}

export function sanitizeLeadActivityUpdatePayload(
  data: Partial<Omit<import('../types/crm').LeadActivityItem, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>>
): Partial<Omit<import('../types/crm').LeadActivityItem, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>> {
  const validStatuses: import('../types/crm').CustomActivityStatus[] = [
    'todo',
    'in_progress',
    'done',
    'cancelled',
  ];
  const validUnits: BusinessUnit[] = ['ADCA', 'SB', 'SBS'];
  const validTypeIdRegex = /^[a-z0-9][a-z0-9_-]{0,47}$/;
  const out: Partial<
    Omit<import('../types/crm').LeadActivityItem, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>
  > = {};

  if (data.leadId !== undefined) {
    const id = toSafeOptionalId(data.leadId);
    if (id) out.leadId = id;
  }
  if (data.leadCode !== undefined && typeof data.leadCode === 'string') {
    out.leadCode = data.leadCode.trim().slice(0, 40);
  }
  if (data.company !== undefined && typeof data.company === 'string') {
    const c = data.company.trim().slice(0, 120);
    if (c) out.company = c;
  }
  if (data.leadTitle !== undefined && typeof data.leadTitle === 'string') {
    const lt = data.leadTitle.trim().slice(0, 140);
    if (lt) out.leadTitle = lt;
  }
  if (data.title !== undefined && typeof data.title === 'string') {
    const t = data.title.trim().slice(0, 160);
    if (t) out.title = t;
  }
  if (
    data.activityType !== undefined &&
    typeof data.activityType === 'string' &&
    validTypeIdRegex.test(data.activityType.trim().toLowerCase())
  ) {
    out.activityType = data.activityType.trim().toLowerCase();
  }
  if (data.status !== undefined && validStatuses.includes(data.status)) {
    out.status = data.status;
  }
  if (data.assignedToUid !== undefined) out.assignedToUid = toSafeOptionalId(data.assignedToUid);
  if (data.assignedToName !== undefined && typeof data.assignedToName === 'string') {
    out.assignedToName = data.assignedToName.trim().slice(0, 100);
  }
  if (data.assignedToEmail !== undefined) {
    out.assignedToEmail = toSafeOptionalEmail(data.assignedToEmail);
  }
  if (data.dueDate !== undefined && typeof data.dueDate === 'string') {
    out.dueDate = data.dueDate.trim().slice(0, 32);
  }
  if (data.notes !== undefined && typeof data.notes === 'string') {
    out.notes = data.notes.trim().slice(0, 1000);
  }
  if (data.timerStartedAtMs !== undefined) {
    out.timerStartedAtMs =
      typeof data.timerStartedAtMs === 'number' &&
      Number.isFinite(data.timerStartedAtMs) &&
      data.timerStartedAtMs > 0
        ? data.timerStartedAtMs
        : null;
  }
  if (data.accumulatedSeconds !== undefined) {
    out.accumulatedSeconds =
      typeof data.accumulatedSeconds === 'number' && Number.isFinite(data.accumulatedSeconds)
        ? Math.max(0, Math.min(36000000, Math.round(data.accumulatedSeconds)))
        : 0;
  }
  if (data.businessUnit !== undefined && validUnits.includes(data.businessUnit as BusinessUnit)) {
    out.businessUnit = data.businessUnit as BusinessUnit;
  }
  return out;
}

export function buildTaskPatchFromActivityUpdate(
  data: Partial<Omit<import('../types/crm').LeadActivityItem, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>>
): Partial<Omit<AgencyTask, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>> {
  const validUnits: BusinessUnit[] = ['ADCA', 'SB', 'SBS'];
  const patch: Partial<Omit<AgencyTask, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>> = {};
  if (data.title !== undefined && typeof data.title === 'string') {
    const trimmed = data.title.trim().slice(0, 180);
    if (trimmed) patch.title = trimmed;
  }
  if (data.dueDate !== undefined && typeof data.dueDate === 'string') {
    patch.dueDate = data.dueDate.trim().slice(0, 32);
  }
  if (data.status !== undefined) {
    patch.status = mapActivityStatusToTaskStatus(data.status);
  }
  if (data.assignedToUid !== undefined) {
    patch.assignedToUid = toSafeOptionalId(data.assignedToUid);
  }
  if (data.assignedToName !== undefined && typeof data.assignedToName === 'string') {
    patch.assignedToName = data.assignedToName.trim().slice(0, 100);
  }
  if (data.assignedToEmail !== undefined) {
    patch.assignedToEmail = toSafeOptionalEmail(data.assignedToEmail);
  }
  if (data.businessUnit !== undefined && validUnits.includes(data.businessUnit as BusinessUnit)) {
    patch.businessUnit = data.businessUnit as BusinessUnit;
  }
  return patch;
}

export function buildActivityPatchFromTaskUpdate(
  data: Partial<Omit<AgencyTask, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>>,
  currentActivity: Pick<
    import('../types/crm').LeadActivityItem,
    'title' | 'dueDate' | 'status' | 'assignedToUid' | 'assignedToName' | 'assignedToEmail' | 'businessUnit'
  >
): Partial<Omit<import('../types/crm').LeadActivityItem, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>> {
  const candidate: Partial<
    Omit<import('../types/crm').LeadActivityItem, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>
  > = {};
  if (data.title !== undefined && typeof data.title === 'string') {
    const nextTitle = data.title.trim().slice(0, 160);
    if (nextTitle && nextTitle !== currentActivity.title) candidate.title = nextTitle;
  }
  if (data.dueDate !== undefined && typeof data.dueDate === 'string') {
    const nextDue = data.dueDate.trim().slice(0, 32);
    if (nextDue !== currentActivity.dueDate) candidate.dueDate = nextDue;
  }
  if (data.status !== undefined) {
    const nextActStatus = mapTaskStatusToActivityStatus(data.status);
    if (nextActStatus !== currentActivity.status) candidate.status = nextActStatus;
  }
  if (data.assignedToUid !== undefined) {
    const nextUid = toSafeOptionalId(data.assignedToUid);
    if (nextUid !== (currentActivity.assignedToUid || '')) candidate.assignedToUid = nextUid;
  }
  if (data.assignedToName !== undefined && typeof data.assignedToName === 'string') {
    const nextName = data.assignedToName.trim().slice(0, 100);
    if (nextName !== (currentActivity.assignedToName || '')) candidate.assignedToName = nextName;
  }
  if (data.assignedToEmail !== undefined) {
    const nextEmail = toSafeOptionalEmail(data.assignedToEmail);
    if (nextEmail !== (currentActivity.assignedToEmail || '')) candidate.assignedToEmail = nextEmail;
  }
  if (data.businessUnit !== undefined && data.businessUnit !== currentActivity.businessUnit) {
    candidate.businessUnit = data.businessUnit;
  }
  return sanitizeLeadActivityUpdatePayload(candidate);
}

export function findUnsyncedActivitiesForTasks<
  A extends { id: string; leadId: string; title: string; status: import('../types/crm').CustomActivityStatus },
  T extends { linkedActivityId?: string; linkedLeadId: string; title: string },
>(activities: A[], tasks: T[]): A[] {
  const syncedActivityIds = new Set<string>();
  const legacyKeys = new Set<string>();

  for (const task of tasks) {
    if (task.linkedActivityId) {
      syncedActivityIds.add(task.linkedActivityId);
    } else if (task.linkedLeadId && typeof task.title === 'string' && task.title.trim()) {
      legacyKeys.add(`${task.linkedLeadId}::${task.title.trim().toLowerCase()}`);
    }
  }

  return activities.filter((act) => {
    if (!act || !act.id || act.status === 'cancelled') return false;
    if (syncedActivityIds.has(act.id)) return false;
    const safeTitle = typeof act.title === 'string' ? act.title.trim().toLowerCase() : '';
    const safeLeadId = typeof act.leadId === 'string' ? act.leadId : '';
    if (safeLeadId && safeTitle) {
      const legacyKey = `${safeLeadId}::${safeTitle}`;
      if (legacyKeys.has(legacyKey)) return false;
    }
    return true;
  });
}

export interface UnifiedMyDayItem {
  key: string;
  kind: 'activity' | 'task' | 'synced';
  title: string;
  subtitle: string;
  status: 'todo' | 'in_progress' | 'done';
  dueDate: string;
  isOverdue: boolean;
  isActive: boolean;
  elapsedSeconds: number;
  leadId: string;
  activityId?: string;
  taskId?: string;
}

export function isLeadForMyDayUser(
  lead: Pick<Lead, 'ownerId' | 'assignedToUid'>,
  targetUserUid: string,
  targetMemberId?: string | null,
  mode: 'assigned' | 'created_or_assigned' = 'assigned'
): boolean {
  const assignedUid = (lead.assignedToUid || '').trim();
  const isAssignedToTarget =
    (Boolean(targetUserUid) && assignedUid === targetUserUid) ||
    (Boolean(targetMemberId) && assignedUid === targetMemberId);
  if (isAssignedToTarget) return true;
  if (mode === 'created_or_assigned') {
    return Boolean(targetUserUid) && lead.ownerId === targetUserUid;
  }
  return !assignedUid && Boolean(targetUserUid) && lead.ownerId === targetUserUid;
}

export function isActivityForMyDayUser(
  activity: { ownerId?: string | null; assignedToUid?: string | null },
  targetUserUid: string,
  targetMemberId?: string | null
): boolean {
  const assignedUid = (activity.assignedToUid || '').trim();
  if (
    (Boolean(targetUserUid) && assignedUid === targetUserUid) ||
    (Boolean(targetMemberId) && assignedUid === targetMemberId)
  ) {
    return true;
  }
  return !assignedUid && Boolean(targetUserUid) && activity.ownerId === targetUserUid;
}

export function isTaskForMyDayUser(
  task: Pick<AgencyTask, 'ownerId' | 'assignedToUid' | 'checkedInByUid'>,
  targetUserUid: string,
  targetMemberId?: string | null
): boolean {
  const assignedUid = (task.assignedToUid || '').trim();
  if (
    (Boolean(targetUserUid) && assignedUid === targetUserUid) ||
    (Boolean(targetMemberId) && assignedUid === targetMemberId)
  ) {
    return true;
  }
  if (Boolean(targetUserUid) && task.checkedInByUid === targetUserUid) return true;
  return !assignedUid && Boolean(targetUserUid) && task.ownerId === targetUserUid;
}

export function buildUnifiedMyDayItems(params: {
  activities: {
    id: string;
    leadId: string;
    company: string;
    title: string;
    status: import('../types/crm').CustomActivityStatus;
    assignedToUid: string;
    assignedToName: string;
    ownerId: string;
    dueDate: string;
    timerStartedAtMs: number | null;
    accumulatedSeconds: number;
  }[];
  tasks: AgencyTask[];
  leads: Pick<Lead, 'id' | 'company'>[];
  currentUserUid: string;
  linkedMemberId?: string | null;
  scopeMode?: 'user' | 'all';
  todayIso: string;
  nowMs: number;
}): {
  items: UnifiedMyDayItem[];
  totalCount: number;
  completedCount: number;
  openCount: number;
} {
  const {
    activities,
    tasks,
    leads,
    currentUserUid,
    linkedMemberId,
    scopeMode = 'user',
    todayIso,
    nowMs,
  } = params;
  const isAllMode = scopeMode === 'all';
  const leadMap = new Map(leads.map((l) => [l.id, l.company]));
  const taskByActivityId = new Map<string, AgencyTask>();
  for (const t of tasks) {
    if (t.linkedActivityId) taskByActivityId.set(t.linkedActivityId, t);
  }

  const matchedTaskIds = new Set<string>();
  const items: UnifiedMyDayItem[] = [];

  for (const a of activities) {
    if (a.status === 'cancelled') continue;
    const linkedTask = taskByActivityId.get(a.id);
    const isMine =
      isAllMode ||
      isActivityForMyDayUser(a, currentUserUid, linkedMemberId) ||
      Boolean(linkedTask && isTaskForMyDayUser(linkedTask, currentUserUid, linkedMemberId));
    if (!isMine) continue;

    const isRunning = typeof a.timerStartedAtMs === 'number' && a.timerStartedAtMs > 0;
    const taskCheckedIn = linkedTask ? isTaskCheckedIn(linkedTask) : false;
    const dueToday = a.dueDate === todayIso || linkedTask?.dueDate === todayIso;
    const effectiveDue = a.dueDate || linkedTask?.dueDate || '';
    const duePastOpen = Boolean(effectiveDue && effectiveDue < todayIso && a.status !== 'done');

    if (!(isRunning || taskCheckedIn || dueToday || duePastOpen)) continue;
    if (linkedTask) matchedTaskIds.add(linkedTask.id);

    const status: 'todo' | 'in_progress' | 'done' =
      a.status === 'done' || linkedTask?.status === 'done'
        ? 'done'
        : a.status === 'in_progress' || linkedTask?.status === 'in_progress'
          ? 'in_progress'
          : 'todo';
    const actElapsed = getActivityElapsedSeconds(a, nowMs);
    const taskElapsed = linkedTask ? getTaskElapsedSeconds(linkedTask, nowMs) : 0;

    items.push({
      key: `act:${a.id}`,
      kind: linkedTask ? 'synced' : 'activity',
      title: a.title,
      subtitle: `${a.company} · ${a.assignedToName || linkedTask?.assignedToName || 'Unassigned'}`,
      status,
      dueDate: effectiveDue,
      isOverdue: Boolean(effectiveDue && effectiveDue < todayIso && status !== 'done'),
      isActive: isRunning || taskCheckedIn,
      elapsedSeconds: Math.max(actElapsed, taskElapsed),
      leadId: a.leadId,
      activityId: a.id,
      taskId: linkedTask?.id,
    });
  }

  for (const t of tasks) {
    if (matchedTaskIds.has(t.id)) continue;
    const isMine = isAllMode || isTaskForMyDayUser(t, currentUserUid, linkedMemberId);
    if (!isMine) continue;
    const checkedIn = isTaskCheckedIn(t);
    const dueToday = t.dueDate === todayIso;
    const duePastOpen = Boolean(t.dueDate && t.dueDate < todayIso && t.status !== 'done');

    if (!(checkedIn || dueToday || duePastOpen)) continue;

    const leadCompany = t.linkedLeadId ? leadMap.get(t.linkedLeadId) || '' : '';
    const subtitleParts = [
      leadCompany || t.category || 'Task',
      t.assignedToName || 'Unassigned',
    ].filter(Boolean);

    items.push({
      key: `task:${t.id}`,
      kind: 'task',
      title: t.title,
      subtitle: subtitleParts.join(' · '),
      status: t.status,
      dueDate: t.dueDate,
      isOverdue: Boolean(t.dueDate && t.dueDate < todayIso && t.status !== 'done'),
      isActive: checkedIn,
      elapsedSeconds: getTaskElapsedSeconds(t, nowMs),
      leadId: t.linkedLeadId || '',
      taskId: t.id,
    });
  }

  items.sort((a, b) => {
    if (a.isActive !== b.isActive) return a.isActive ? -1 : 1;
    const order: Record<'in_progress' | 'todo' | 'done', number> = {
      in_progress: 0,
      todo: 1,
      done: 2,
    };
    if (order[a.status] !== order[b.status]) return order[a.status] - order[b.status];
    if (a.isOverdue !== b.isOverdue) return a.isOverdue ? -1 : 1;
    return a.title.localeCompare(b.title);
  });

  const completedCount = items.filter((i) => i.status === 'done').length;
  return {
    items,
    totalCount: items.length,
    completedCount,
    openCount: items.length - completedCount,
  };
}

// --- Screen Capture (5 min) & Mouse/Keyboard Idle Tracking (5 min warn / 10 min auto check-out) ---

export const SCREENSHOT_INTERVAL_MS = 5 * 60 * 1000;
export const IDLE_WARNING_SECONDS = 5 * 60;
export const IDLE_AUTO_CHECKOUT_SECONDS = 10 * 60;
export const SCREENSHOT_MAX_DATA_URL_LENGTH = 220000;
export const SCREENSHOT_RETENTION_DAYS = 7;
export const SCREENSHOT_RETENTION_MS = SCREENSHOT_RETENTION_DAYS * 24 * 60 * 60 * 1000;
export const SCREENSHOT_CLEANUP_INTERVAL_MS = 24 * 60 * 60 * 1000;
export const SCREENSHOT_PAGE_SIZE_ADMIN = 16;
export const SCREENSHOT_PAGE_SIZE_USER = 10;

export function computeScreenshotExpiryDate(
  capturedAtMs: number,
  retentionMs = SCREENSHOT_RETENTION_MS
): Date {
  const safeBase = Number.isFinite(capturedAtMs) && capturedAtMs > 0 ? capturedAtMs : Date.now();
  const safeRetention = Number.isFinite(retentionMs) && retentionMs > 0
    ? retentionMs
    : SCREENSHOT_RETENTION_MS;
  return new Date(Math.floor(safeBase + safeRetention));
}

export function isScreenshotExpired(
  capturedAtMs: number,
  nowMs = Date.now(),
  retentionMs = SCREENSHOT_RETENTION_MS
): boolean {
  if (!Number.isFinite(capturedAtMs) || capturedAtMs <= 0) return false;
  if (!Number.isFinite(nowMs) || nowMs <= 0) return false;
  const safeRetention = Number.isFinite(retentionMs) && retentionMs > 0
    ? retentionMs
    : SCREENSHOT_RETENTION_MS;
  return nowMs - capturedAtMs >= safeRetention;
}

export function findExpiredScreenshots<T extends { id: string; capturedAtMs: number }>(
  items: T[],
  nowMs = Date.now(),
  retentionMs = SCREENSHOT_RETENTION_MS
): T[] {
  return items.filter((item) => isScreenshotExpired(item.capturedAtMs, nowMs, retentionMs));
}

export function shouldRunScreenshotCleanup(
  lastRunMs: number | null,
  nowMs = Date.now(),
  intervalMs = SCREENSHOT_CLEANUP_INTERVAL_MS
): boolean {
  if (!Number.isFinite(nowMs) || nowMs <= 0) return false;
  if (lastRunMs === null || !Number.isFinite(lastRunMs) || lastRunMs <= 0) return true;
  const safeInterval = Number.isFinite(intervalMs) && intervalMs > 0
    ? intervalMs
    : SCREENSHOT_CLEANUP_INTERVAL_MS;
  return nowMs - lastRunMs >= safeInterval;
}

export type IdlePhase = 'active' | 'warning' | 'auto_checkout';

export interface IdleStateEvaluation {
  phase: IdlePhase;
  idleSeconds: number;
  warningElapsedSeconds: number;
  remainingSecondsUntilCheckout: number;
  shouldWarn: boolean;
  shouldAutoCheckOut: boolean;
}

export function evaluateIdleState(
  idleSeconds: number,
  warningThresholdSeconds = IDLE_WARNING_SECONDS,
  autoCheckOutThresholdSeconds = IDLE_AUTO_CHECKOUT_SECONDS
): IdleStateEvaluation {
  const safeIdle = Number.isFinite(idleSeconds) ? Math.max(0, Math.floor(idleSeconds)) : 0;
  const safeWarn = Math.max(1, Math.floor(warningThresholdSeconds));
  const safeCheckout = Math.max(safeWarn + 1, Math.floor(autoCheckOutThresholdSeconds));

  if (safeIdle >= safeCheckout) {
    return {
      phase: 'auto_checkout',
      idleSeconds: safeIdle,
      warningElapsedSeconds: safeIdle - safeWarn,
      remainingSecondsUntilCheckout: 0,
      shouldWarn: true,
      shouldAutoCheckOut: true,
    };
  }
  if (safeIdle >= safeWarn) {
    return {
      phase: 'warning',
      idleSeconds: safeIdle,
      warningElapsedSeconds: safeIdle - safeWarn,
      remainingSecondsUntilCheckout: safeCheckout - safeIdle,
      shouldWarn: true,
      shouldAutoCheckOut: false,
    };
  }
  return {
    phase: 'active',
    idleSeconds: safeIdle,
    warningElapsedSeconds: 0,
    remainingSecondsUntilCheckout: safeCheckout - safeIdle,
    shouldWarn: false,
    shouldAutoCheckOut: false,
  };
}

export function shouldCaptureScreenshot(
  lastCaptureMs: number | null,
  nowMs: number,
  intervalMs = SCREENSHOT_INTERVAL_MS
): boolean {
  if (!Number.isFinite(nowMs) || nowMs <= 0) return false;
  if (lastCaptureMs === null || !Number.isFinite(lastCaptureMs) || lastCaptureMs <= 0) return true;
  return nowMs - lastCaptureMs >= Math.max(1000, intervalMs);
}

export function calculateActivityPercent(activeBuckets: number, totalBuckets: number): number {
  if (!Number.isFinite(totalBuckets) || totalBuckets <= 0) return 100;
  const safeActive = Number.isFinite(activeBuckets) ? Math.max(0, Math.min(totalBuckets, activeBuckets)) : 0;
  return Math.round((safeActive / totalBuckets) * 100);
}

export interface CaptureCapability {
  supportsDisplayMedia: boolean;
  isMobileDevice: boolean;
  isIOS: boolean;
  isAndroid: boolean;
  isStandalonePwa: boolean;
  recommendedMode: 'display_media' | 'mobile_upload';
}

export function detectCaptureCapability(env?: {
  userAgent?: string;
  maxTouchPoints?: number;
  hasDisplayMedia?: boolean;
  isStandalone?: boolean;
}): CaptureCapability {
  const ua = (
    env?.userAgent ??
    (typeof navigator !== 'undefined' ? navigator.userAgent : '')
  ).toLowerCase();
  const touchPoints =
    env?.maxTouchPoints ??
    (typeof navigator !== 'undefined' ? navigator.maxTouchPoints || 0 : 0);

  const isAndroid = /android/.test(ua);
  const isIPhoneOrIPod = /iphone|ipod/.test(ua);
  const isIPad = /ipad/.test(ua) || (/macintosh/.test(ua) && touchPoints > 1);
  const isIOS = isIPhoneOrIPod || isIPad;
  const isMobileUa = /mobile|opera mini|iemobile|blackberry|webos/.test(ua);
  const isMobileDevice = isAndroid || isIOS || isMobileUa;

  const hasDisplayMedia =
    env?.hasDisplayMedia ??
    (typeof navigator !== 'undefined' &&
      typeof navigator.mediaDevices?.getDisplayMedia === 'function');

  // Mobile OS browsers (iOS Safari, Android Chrome) often either lack getDisplayMedia
  // or fail on invocation because the OS reserves screen broadcast for native apps.
  const supportsDisplayMedia = Boolean(hasDisplayMedia && !isIOS);

  const isStandalonePwa =
    env?.isStandalone ??
    (typeof window !== 'undefined' &&
      (Boolean((window.navigator as { standalone?: boolean }).standalone) ||
        (typeof window.matchMedia === 'function' &&
          window.matchMedia('(display-mode: standalone)').matches)));

  const recommendedMode: 'display_media' | 'mobile_upload' =
    supportsDisplayMedia && !isMobileDevice ? 'display_media' : 'mobile_upload';

  return {
    supportsDisplayMedia,
    isMobileDevice,
    isIOS,
    isAndroid,
    isStandalonePwa,
    recommendedMode,
  };
}

export function shouldShowMobileCaptureReminder(params: {
  isCheckedIn: boolean;
  isSharingScreen: boolean;
  isMobileOrFallback: boolean;
  lastCaptureAtMs: number | null;
  shiftStartedAtMs: number;
  nowMs: number;
  intervalMs?: number;
}): boolean {
  if (!params.isCheckedIn || params.isSharingScreen || !params.isMobileOrFallback) {
    return false;
  }
  const interval = Math.max(60_000, params.intervalMs ?? SCREENSHOT_INTERVAL_MS);
  const anchor =
    params.lastCaptureAtMs && params.lastCaptureAtMs > 0
      ? params.lastCaptureAtMs
      : params.shiftStartedAtMs;
  if (!Number.isFinite(anchor) || anchor <= 0 || !Number.isFinite(params.nowMs)) {
    return false;
  }
  return params.nowMs - anchor >= interval;
}

/**
 * Returns true only when the browser confirms the shared surface is the full monitor/screen.
 * If the browser omits `displaySurface` (e.g. older browsers), allows the stream safely.
 */
export function isEntireScreenDisplaySurface(displaySurface: string | undefined): boolean {
  if (!displaySurface) return true;
  return displaySurface.trim().toLowerCase() === 'monitor';
}

export const SCREEN_ACTIVITY_SAMPLE_WIDTH = 64;
export const SCREEN_ACTIVITY_SAMPLE_HEIGHT = 36;
export const SCREEN_ACTIVITY_PIXEL_DELTA_THRESHOLD = 14;
export const SCREEN_ACTIVITY_CHANGED_RATIO_THRESHOLD = 0.008;

export interface ScreenFrameComparison {
  changedRatio: number;
  isActive: boolean;
}

/**
 * Compares two downscaled grayscale luma frames from an entire-screen video stream
 * to detect work activity across ANY desktop app (Figma, VS Code, Excel, browsers, etc.)
 * while ignoring the Windows bottom-right taskbar clock and macOS top-right menu clock.
 */
export function computeScreenFrameChange(
  previousLuma: Uint8Array | Uint8ClampedArray | number[],
  currentLuma: Uint8Array | Uint8ClampedArray | number[],
  options?: {
    width?: number;
    height?: number;
    pixelDeltaThreshold?: number;
    changedRatioThreshold?: number;
  }
): ScreenFrameComparison {
  const width = Math.max(1, Math.floor(options?.width ?? SCREEN_ACTIVITY_SAMPLE_WIDTH));
  const height = Math.max(1, Math.floor(options?.height ?? SCREEN_ACTIVITY_SAMPLE_HEIGHT));
  const deltaThreshold = Math.max(
    1,
    options?.pixelDeltaThreshold ?? SCREEN_ACTIVITY_PIXEL_DELTA_THRESHOLD
  );
  const ratioThreshold = Math.max(
    0,
    options?.changedRatioThreshold ?? SCREEN_ACTIVITY_CHANGED_RATIO_THRESHOLD
  );

  const expected = width * height;
  if (previousLuma.length < expected || currentLuma.length < expected) {
    return { changedRatio: 0, isActive: false };
  }

  const winClockMinX = Math.floor(width * 0.84);
  const winClockMinY = Math.floor(height * 0.9);
  const macClockMinX = Math.floor(width * 0.78);
  const macClockMaxY = Math.ceil(height * 0.08);

  let compared = 0;
  let changed = 0;

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      // Ignore OS taskbar / menu-bar clocks so a ticking clock never fakes activity.
      if ((x >= winClockMinX && y >= winClockMinY) || (x >= macClockMinX && y < macClockMaxY)) {
        continue;
      }
      const idx = y * width + x;
      compared += 1;
      if (Math.abs(currentLuma[idx] - previousLuma[idx]) >= deltaThreshold) {
        changed += 1;
      }
    }
  }

  if (compared === 0) return { changedRatio: 0, isActive: false };
  const changedRatio = changed / compared;
  return {
    changedRatio,
    isActive: changedRatio >= ratioThreshold,
  };
}

// ---------------------------------------------------------------------------
// Dynamic Sorting & Filtering Helpers (Leads, Activities, Projects, Tasks)
// ---------------------------------------------------------------------------

export type SortDirection = 'asc' | 'desc';

export type DueDateBucketFilter = 'all' | 'overdue' | 'today' | 'upcoming' | 'no_date';

export const DUE_DATE_BUCKET_OPTIONS: { id: DueDateBucketFilter; label: string }[] = [
  { id: 'all', label: 'All due dates' },
  { id: 'overdue', label: 'Overdue' },
  { id: 'today', label: 'Due today' },
  { id: 'upcoming', label: 'Upcoming' },
  { id: 'no_date', label: 'No due date' },
];

export function matchesDueDateBucket(
  dueDate: string | undefined | null,
  bucket: DueDateBucketFilter,
  todayIso: string,
  isDone = false
): boolean {
  if (bucket === 'all') return true;
  const clean = (dueDate || '').trim().slice(0, 10);
  if (bucket === 'no_date') return clean === '';
  if (!clean) return false;
  if (bucket === 'overdue') return !isDone && clean < todayIso;
  if (bucket === 'today') return clean === todayIso;
  if (bucket === 'upcoming') return clean > todayIso;
  return true;
}

export function collectUniqueSortedOptions(values: (string | undefined | null)[]): string[] {
  const seen = new Map<string, string>();
  for (const raw of values) {
    const trimmed = (raw || '').trim();
    if (!trimmed) continue;
    const key = trimmed.toLowerCase();
    if (!seen.has(key)) seen.set(key, trimmed);
  }
  return Array.from(seen.values()).sort((a, b) =>
    a.localeCompare(b, undefined, { sensitivity: 'base' })
  );
}

export function compareStrings(a: string, b: string, dir: SortDirection): number {
  const cmp = (a || '').localeCompare(b || '', undefined, { sensitivity: 'base' });
  return dir === 'asc' ? cmp : -cmp;
}

export function compareNumbers(a: number, b: number, dir: SortDirection): number {
  const safeA = Number.isFinite(a) ? a : 0;
  const safeB = Number.isFinite(b) ? b : 0;
  return dir === 'asc' ? safeA - safeB : safeB - safeA;
}

export function compareDateStrings(
  a: string | undefined | null,
  b: string | undefined | null,
  dir: SortDirection
): number {
  const cleanA = (a || '').trim().slice(0, 10);
  const cleanB = (b || '').trim().slice(0, 10);
  if (!cleanA && !cleanB) return 0;
  // Empty dates always sort last regardless of direction
  if (!cleanA) return 1;
  if (!cleanB) return -1;
  const cmp = cleanA.localeCompare(cleanB);
  return dir === 'asc' ? cmp : -cmp;
}

const LEAD_STAGE_ORDER: Record<LeadStage, number> = {
  new: 0,
  qualified: 1,
  discovery: 2,
  proposal: 3,
  negotiation: 4,
  won: 5,
  lost: 6,
};

export type LeadSortField =
  | 'dateCreated'
  | 'expectedRevenue'
  | 'probability'
  | 'expectedCloseDate'
  | 'company'
  | 'stage'
  | 'leadOwner'
  | 'activityTime';

export const LEAD_SORT_OPTIONS: { id: LeadSortField; label: string; defaultDir: SortDirection }[] = [
  { id: 'dateCreated', label: 'Created Date', defaultDir: 'desc' },
  { id: 'expectedRevenue', label: 'Est. Value', defaultDir: 'desc' },
  { id: 'probability', label: 'Probability', defaultDir: 'desc' },
  { id: 'expectedCloseDate', label: 'Close Date', defaultDir: 'asc' },
  { id: 'company', label: 'Company', defaultDir: 'asc' },
  { id: 'stage', label: 'Stage', defaultDir: 'asc' },
  { id: 'leadOwner', label: 'Owner', defaultDir: 'asc' },
  { id: 'activityTime', label: 'Activity Time', defaultDir: 'desc' },
];

export function sortLeads<T extends Lead>(
  leads: T[],
  sortBy: LeadSortField,
  dir: SortDirection,
  activitySecondsByLeadId?: Map<string, number>
): T[] {
  return [...leads].sort((a, b) => {
    let diff = 0;
    switch (sortBy) {
      case 'dateCreated':
        diff = compareDateStrings(
          a.dateCreated || toDateIso(a.createdAt),
          b.dateCreated || toDateIso(b.createdAt),
          dir
        );
        break;
      case 'expectedRevenue':
        diff = compareNumbers(a.expectedRevenue, b.expectedRevenue, dir);
        break;
      case 'probability':
        diff = compareNumbers(a.probability, b.probability, dir);
        break;
      case 'expectedCloseDate':
        diff = compareDateStrings(a.expectedCloseDate, b.expectedCloseDate, dir);
        break;
      case 'company':
        diff = compareStrings(a.company, b.company, dir);
        break;
      case 'stage':
        diff = compareNumbers(LEAD_STAGE_ORDER[a.stage] ?? 99, LEAD_STAGE_ORDER[b.stage] ?? 99, dir);
        break;
      case 'leadOwner':
        diff = compareStrings(a.leadOwner || '', b.leadOwner || '', dir);
        break;
      case 'activityTime':
        diff = compareNumbers(
          activitySecondsByLeadId?.get(a.id) ?? 0,
          activitySecondsByLeadId?.get(b.id) ?? 0,
          dir
        );
        break;
    }
    if (diff !== 0) return diff;
    return compareStrings(a.company, b.company, 'asc');
  });
}

const ACTIVITY_STATUS_ORDER: Record<LeadActivityItem['status'], number> = {
  in_progress: 0,
  todo: 1,
  done: 2,
  cancelled: 3,
};

export type ActivitySortField =
  | 'dueDate'
  | 'status'
  | 'elapsed'
  | 'title'
  | 'company'
  | 'assignee'
  | 'type';

export const ACTIVITY_SORT_OPTIONS: {
  id: ActivitySortField;
  label: string;
  defaultDir: SortDirection;
}[] = [
  { id: 'dueDate', label: 'Due Date', defaultDir: 'asc' },
  { id: 'status', label: 'Status', defaultDir: 'asc' },
  { id: 'elapsed', label: 'Time Logged', defaultDir: 'desc' },
  { id: 'title', label: 'Activity', defaultDir: 'asc' },
  { id: 'company', label: 'Lead / Company', defaultDir: 'asc' },
  { id: 'assignee', label: 'Assignee', defaultDir: 'asc' },
  { id: 'type', label: 'Type', defaultDir: 'asc' },
];

export function sortActivities<T extends LeadActivityItem>(
  activities: T[],
  sortBy: ActivitySortField,
  dir: SortDirection,
  nowMs = Date.now(),
  pinRunningFirst = true
): T[] {
  return [...activities].sort((a, b) => {
    if (pinRunningFirst) {
      const aRun = a.timerStartedAtMs ? 1 : 0;
      const bRun = b.timerStartedAtMs ? 1 : 0;
      if (aRun !== bRun) return bRun - aRun;
    }
    let diff = 0;
    switch (sortBy) {
      case 'dueDate':
        diff = compareDateStrings(a.dueDate, b.dueDate, dir);
        break;
      case 'status':
        diff = compareNumbers(
          ACTIVITY_STATUS_ORDER[a.status] ?? 99,
          ACTIVITY_STATUS_ORDER[b.status] ?? 99,
          dir
        );
        break;
      case 'elapsed':
        diff = compareNumbers(
          getActivityElapsedSeconds(a, nowMs),
          getActivityElapsedSeconds(b, nowMs),
          dir
        );
        break;
      case 'title':
        diff = compareStrings(a.title, b.title, dir);
        break;
      case 'company':
        diff = compareStrings(a.company, b.company, dir);
        break;
      case 'assignee':
        diff = compareStrings(a.assignedToName || '', b.assignedToName || '', dir);
        break;
      case 'type':
        diff = compareStrings(a.activityType, b.activityType, dir);
        break;
    }
    if (diff !== 0) return diff;
    return compareStrings(a.title, b.title, 'asc');
  });
}

const PROJECT_STATUS_ORDER: Record<ProjectStatus, number> = {
  in_progress: 0,
  review: 1,
  planning: 2,
  on_hold: 3,
  completed: 4,
};

export type ProjectSortField =
  | 'dueDate'
  | 'progress'
  | 'budget'
  | 'hoursLogged'
  | 'name'
  | 'client'
  | 'status';

export const PROJECT_SORT_OPTIONS: {
  id: ProjectSortField;
  label: string;
  defaultDir: SortDirection;
}[] = [
  { id: 'dueDate', label: 'Due Date', defaultDir: 'asc' },
  { id: 'progress', label: 'Progress', defaultDir: 'desc' },
  { id: 'budget', label: 'Budget', defaultDir: 'desc' },
  { id: 'hoursLogged', label: 'Hours Logged', defaultDir: 'desc' },
  { id: 'name', label: 'Project Name', defaultDir: 'asc' },
  { id: 'client', label: 'Client', defaultDir: 'asc' },
  { id: 'status', label: 'Status', defaultDir: 'asc' },
];

export function sortProjects<T extends Project>(
  projects: T[],
  sortBy: ProjectSortField,
  dir: SortDirection
): T[] {
  return [...projects].sort((a, b) => {
    let diff = 0;
    switch (sortBy) {
      case 'dueDate':
        diff = compareDateStrings(a.dueDate, b.dueDate, dir);
        break;
      case 'progress':
        diff = compareNumbers(a.progress, b.progress, dir);
        break;
      case 'budget':
        diff = compareNumbers(a.budget, b.budget, dir);
        break;
      case 'hoursLogged':
        diff = compareNumbers(a.hoursLogged, b.hoursLogged, dir);
        break;
      case 'name':
        diff = compareStrings(a.name, b.name, dir);
        break;
      case 'client':
        diff = compareStrings(a.clientName, b.clientName, dir);
        break;
      case 'status':
        diff = compareNumbers(
          PROJECT_STATUS_ORDER[a.status] ?? 99,
          PROJECT_STATUS_ORDER[b.status] ?? 99,
          dir
        );
        break;
    }
    if (diff !== 0) return diff;
    return compareStrings(a.name, b.name, 'asc');
  });
}

const TASK_PRIORITY_ORDER: Record<TaskPriority, number> = {
  high: 0,
  medium: 1,
  low: 2,
};

const TASK_STATUS_ORDER: Record<TaskStatus, number> = {
  in_progress: 0,
  todo: 1,
  done: 2,
};

export type TaskSortField =
  | 'priority'
  | 'dueDate'
  | 'status'
  | 'loggedTime'
  | 'estimatedHours'
  | 'title'
  | 'assignee';

export const TASK_SORT_OPTIONS: {
  id: TaskSortField;
  label: string;
  defaultDir: SortDirection;
}[] = [
  { id: 'priority', label: 'Priority', defaultDir: 'asc' },
  { id: 'dueDate', label: 'Due Date', defaultDir: 'asc' },
  { id: 'status', label: 'Status', defaultDir: 'asc' },
  { id: 'loggedTime', label: 'Time Logged', defaultDir: 'desc' },
  { id: 'estimatedHours', label: 'Est. Hours', defaultDir: 'desc' },
  { id: 'title', label: 'Task Title', defaultDir: 'asc' },
  { id: 'assignee', label: 'Assignee', defaultDir: 'asc' },
];

export function sortTasks<T extends AgencyTask>(
  tasks: T[],
  sortBy: TaskSortField,
  dir: SortDirection,
  nowMs = Date.now(),
  pinCheckedInFirst = true
): T[] {
  return [...tasks].sort((a, b) => {
    if (pinCheckedInFirst) {
      const aLive = isTaskCheckedIn(a) ? 0 : 1;
      const bLive = isTaskCheckedIn(b) ? 0 : 1;
      if (aLive !== bLive) return aLive - bLive;
    }
    let diff = 0;
    switch (sortBy) {
      case 'priority':
        diff = compareNumbers(
          TASK_PRIORITY_ORDER[a.priority] ?? 99,
          TASK_PRIORITY_ORDER[b.priority] ?? 99,
          dir
        );
        break;
      case 'dueDate':
        diff = compareDateStrings(a.dueDate, b.dueDate, dir);
        break;
      case 'status':
        diff = compareNumbers(
          TASK_STATUS_ORDER[a.status] ?? 99,
          TASK_STATUS_ORDER[b.status] ?? 99,
          dir
        );
        break;
      case 'loggedTime':
        diff = compareNumbers(getTaskElapsedSeconds(a, nowMs), getTaskElapsedSeconds(b, nowMs), dir);
        break;
      case 'estimatedHours':
        diff = compareNumbers(a.estimatedHours ?? 0, b.estimatedHours ?? 0, dir);
        break;
      case 'title':
        diff = compareStrings(a.title, b.title, dir);
        break;
      case 'assignee':
        diff = compareStrings(a.assignedToName || '', b.assignedToName || '', dir);
        break;
    }
    if (diff !== 0) return diff;
    const secondaryDate = compareDateStrings(a.dueDate, b.dueDate, 'asc');
    if (secondaryDate !== 0) return secondaryDate;
    return compareStrings(a.title, b.title, 'asc');
  });
}

// --- Per-User Data Isolation & Admin Visibility Helpers ---

export function isWorkforceAdminSyncedForCaller(params: {
  userEmail: string | null | undefined;
  userUid: string;
  userMemberId?: string;
  members: Pick<TeamMember, 'id' | 'active' | 'linkedUserId' | 'permissions'>[];
}): boolean {
  const email = (params.userEmail || '').trim().toLowerCase();
  if (email === PRIMARY_ADMIN_EMAIL) return true;
  if (!params.userUid || !params.userMemberId) return false;
  const linked = params.members.find((m) => m.id === params.userMemberId);
  return Boolean(
    linked &&
      linked.active &&
      linked.linkedUserId === params.userUid &&
      linked.permissions?.workforce === 'admin'
  );
}

export function isTeamMemberVisibleToCaller(
  member: Pick<TeamMember, 'ownerId' | 'linkedUserId' | 'email'>,
  caller: {
    uid: string;
    email: string | null | undefined;
    isAdmin: boolean;
  }
): boolean {
  if (caller.isAdmin) return true;
  if (!caller.uid) return false;
  if (member.ownerId === caller.uid) return true;
  if (member.linkedUserId && member.linkedUserId === caller.uid) return true;
  const callerEmail = (caller.email || '').trim().toLowerCase();
  const memberEmail = (member.email || '').trim().toLowerCase();
  return Boolean(callerEmail && memberEmail && memberEmail === callerEmail);
}

export function filterOwnedOrSharedRecords<T extends { ownerId: string }>(
  records: T[],
  caller: {
    uid: string;
    isAdmin: boolean;
  },
  extraMatch?: (record: T, uid: string) => boolean
): T[] {
  if (caller.isAdmin) return records;
  if (!caller.uid) return [];
  return records.filter(
    (record) => record.ownerId === caller.uid || Boolean(extraMatch?.(record, caller.uid))
  );
}

export function getTaskPermissionsForCaller(
  task: Pick<AgencyTask, 'ownerId' | 'assignedToUid' | 'checkedInByUid'>,
  caller: {
    uid: string;
    isCrmAdmin?: boolean;
    accessLevel?: import('../types/crm').PermissionLevel;
  }
): { canView: boolean; canEdit: boolean; canDelete: boolean } {
  const isAdmin = Boolean(caller.isCrmAdmin);
  const accessLevel = caller.accessLevel ?? 'edit';
  if (accessLevel === 'none' && !isAdmin) {
    return { canView: false, canEdit: false, canDelete: false };
  }
  const hasUid = Boolean(caller.uid);
  const isOwner = hasUid && task.ownerId === caller.uid;
  const isAssignee = hasUid && Boolean(task.assignedToUid) && task.assignedToUid === caller.uid;
  const isCheckedInUser =
    hasUid && Boolean(task.checkedInByUid) && task.checkedInByUid === caller.uid;
  const canView = isAdmin || isOwner || isAssignee || isCheckedInUser;
  const canEdit = isAdmin || (accessLevel !== 'view' && (isOwner || isAssignee || isCheckedInUser));
  const canDelete = isAdmin || (accessLevel !== 'view' && isOwner);
  return { canView, canEdit, canDelete };
}

const VALID_LEAD_STAGES: readonly LeadStage[] = [
  'new',
  'qualified',
  'discovery',
  'proposal',
  'negotiation',
  'won',
  'lost',
];

const VALID_LEAD_ACTIVITY_STATUSES = ['pending', 'done', 'na'] as const;
const VALID_LEAD_ACTIVITY_KEY_SET = new Set<string>(LEAD_ACTIVITY_KEYS);

function toBoundedString(value: unknown, maxLen: number): string {
  return (typeof value === 'string' ? value.trim() : '').slice(0, maxLen);
}

function toFiniteClampedNumber(
  value: unknown,
  min: number,
  max: number,
  fallback: number
): number {
  const num =
    typeof value === 'number'
      ? value
      : typeof value === 'string'
        ? Number(value.replace(/,/g, '').trim())
        : NaN;
  if (!Number.isFinite(num)) return fallback;
  return Math.max(min, Math.min(max, num));
}

export function sanitizeLeadActivityMap(
  raw: unknown
): Partial<Record<import('../types/crm').LeadActivityKey, import('../types/crm').LeadActivityStatus>> {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  const result: Partial<
    Record<import('../types/crm').LeadActivityKey, import('../types/crm').LeadActivityStatus>
  > = {};
  for (const [key, val] of Object.entries(raw as Record<string, unknown>)) {
    if (!VALID_LEAD_ACTIVITY_KEY_SET.has(key)) continue;
    if (
      typeof val === 'string' &&
      (VALID_LEAD_ACTIVITY_STATUSES as readonly string[]).includes(val)
    ) {
      result[key as import('../types/crm').LeadActivityKey] =
        val as import('../types/crm').LeadActivityStatus;
    }
  }
  return result;
}

export function sanitizeLeadActivityDateMap(
  raw: unknown
): Partial<Record<import('../types/crm').LeadActivityKey, string>> {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  const result: Partial<Record<import('../types/crm').LeadActivityKey, string>> = {};
  for (const [key, val] of Object.entries(raw as Record<string, unknown>)) {
    if (!VALID_LEAD_ACTIVITY_KEY_SET.has(key)) continue;
    if (typeof val === 'string') {
      const trimmed = val.trim().slice(0, 32);
      if (trimmed) {
        result[key as import('../types/crm').LeadActivityKey] = trimmed;
      }
    }
  }
  return result;
}

export function sanitizeLeadCreatePayload(
  data: Omit<Lead, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>
): Omit<Lead, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'> {
  const validUnits: BusinessUnit[] = ['ADCA', 'SB', 'SBS'];
  const stage: LeadStage = VALID_LEAD_STAGES.includes(data.stage) ? data.stage : 'new';
  const company = toBoundedString(data.company, 120) || 'Unnamed Business';
  const contactName = toBoundedString(data.contactName, 100) || company.slice(0, 100);
  const serviceType = toBoundedString(data.serviceType, 80);
  const fallbackTitle = (serviceType ? `${company} — ${serviceType}` : company).slice(0, 140);
  const title = toBoundedString(data.title, 140) || fallbackTitle;
  const businessUnit: BusinessUnit = validUnits.includes(data.businessUnit as BusinessUnit)
    ? (data.businessUnit as BusinessUnit)
    : 'ADCA';
  const recordType: import('../types/crm').LeadRecordType =
    data.recordType === 'opportunity' ? 'opportunity' : 'lead';

  const base: Omit<Lead, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'> = {
    title,
    company,
    contactName,
    contactEmail: toSafeOptionalEmail(data.contactEmail),
    contactPhone: toBoundedString(data.contactPhone, 40),
    expectedRevenue: toFiniteClampedNumber(data.expectedRevenue, 0, 1_000_000_000, 0),
    probability: toFiniteClampedNumber(
      data.probability,
      0,
      100,
      getDefaultProbabilityForStage(stage)
    ),
    stage,
    source: toBoundedString(data.source, 60),
    serviceType,
    expectedCloseDate: toBoundedString(data.expectedCloseDate, 32),
    businessUnit,
    recordType,
    leadCode: toBoundedString(data.leadCode, 40),
    dateCreated: toBoundedString(data.dateCreated, 32),
    leadOwner: toBoundedString(data.leadOwner, 100),
    assignedToUid: toSafeOptionalId(data.assignedToUid),
    assignedToEmail: toSafeOptionalEmail(data.assignedToEmail),
    secondaryPhone: toBoundedString(data.secondaryPhone, 40),
    website: toBoundedString(data.website, 300),
    socialIg: toBoundedString(data.socialIg, 300),
    socialFb: toBoundedString(data.socialFb, 300),
    socialGmb: toBoundedString(data.socialGmb, 300),
    socialLn: toBoundedString(data.socialLn, 300),
    convertedAt: toBoundedString(data.convertedAt, 32),
    activities: sanitizeLeadActivityMap(data.activities),
    activityDates: sanitizeLeadActivityDateMap(data.activityDates),
    tags: sanitizeLeadTags(data.tags),
    notes: toBoundedString(data.notes, 2000),
  };

  if ('timerStartedAtMs' in data && data.timerStartedAtMs !== undefined) {
    base.timerStartedAtMs =
      typeof data.timerStartedAtMs === 'number' &&
      Number.isFinite(data.timerStartedAtMs) &&
      data.timerStartedAtMs > 0
        ? Math.floor(data.timerStartedAtMs)
        : null;
  }
  if ('accumulatedSeconds' in data && data.accumulatedSeconds !== undefined) {
    base.accumulatedSeconds = Math.floor(
      toFiniteClampedNumber(data.accumulatedSeconds, 0, 36_000_000, 0)
    );
  }

  return base;
}

/**
 * Sanitizes a partial lead update payload so Firestore never receives `undefined`,
 * unknown keys, untrimmed/invalid emails or IDs, NaN numbers, or oversized strings.
 */
export function sanitizeLeadUpdatePayload(
  data: Partial<Omit<Lead, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>>
): Partial<Omit<Lead, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>> {
  const validUnits: BusinessUnit[] = ['ADCA', 'SB', 'SBS'];
  const out: Partial<Omit<Lead, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>> = {};

  if ('title' in data && data.title !== undefined) {
    const val = toBoundedString(data.title, 140);
    if (val) out.title = val;
  }
  if ('company' in data && data.company !== undefined) {
    const val = toBoundedString(data.company, 120);
    if (val) out.company = val;
  }
  if ('contactName' in data && data.contactName !== undefined) {
    const val = toBoundedString(data.contactName, 100);
    if (val) out.contactName = val;
  }
  if ('contactEmail' in data && data.contactEmail !== undefined) {
    out.contactEmail = toSafeOptionalEmail(data.contactEmail);
  }
  if ('contactPhone' in data && data.contactPhone !== undefined) {
    out.contactPhone = toBoundedString(data.contactPhone, 40);
  }
  if ('expectedRevenue' in data && data.expectedRevenue !== undefined) {
    out.expectedRevenue = toFiniteClampedNumber(data.expectedRevenue, 0, 1_000_000_000, 0);
  }
  if ('probability' in data && data.probability !== undefined) {
    const fallbackProb =
      out.stage !== undefined
        ? getDefaultProbabilityForStage(out.stage)
        : data.stage !== undefined && VALID_LEAD_STAGES.includes(data.stage)
          ? getDefaultProbabilityForStage(data.stage)
          : 0;
    out.probability = toFiniteClampedNumber(data.probability, 0, 100, fallbackProb);
  }
  if ('stage' in data && data.stage !== undefined) {
    if (VALID_LEAD_STAGES.includes(data.stage)) {
      out.stage = data.stage;
    }
  }
  if ('source' in data && data.source !== undefined) {
    out.source = toBoundedString(data.source, 60);
  }
  if ('serviceType' in data && data.serviceType !== undefined) {
    out.serviceType = toBoundedString(data.serviceType, 80);
  }
  if ('expectedCloseDate' in data && data.expectedCloseDate !== undefined) {
    out.expectedCloseDate = toBoundedString(data.expectedCloseDate, 32);
  }
  if ('businessUnit' in data && data.businessUnit !== undefined) {
    out.businessUnit = validUnits.includes(data.businessUnit as BusinessUnit)
      ? (data.businessUnit as BusinessUnit)
      : 'ADCA';
  }
  if ('recordType' in data && data.recordType !== undefined) {
    out.recordType = data.recordType === 'opportunity' ? 'opportunity' : 'lead';
  }
  if ('leadCode' in data && data.leadCode !== undefined) {
    out.leadCode = toBoundedString(data.leadCode, 40);
  }
  if ('dateCreated' in data && data.dateCreated !== undefined) {
    out.dateCreated = toBoundedString(data.dateCreated, 32);
  }
  if ('leadOwner' in data && data.leadOwner !== undefined) {
    out.leadOwner = toBoundedString(data.leadOwner, 100);
  }
  if ('assignedToUid' in data && data.assignedToUid !== undefined) {
    out.assignedToUid = toSafeOptionalId(data.assignedToUid);
  }
  if ('assignedToEmail' in data && data.assignedToEmail !== undefined) {
    out.assignedToEmail = toSafeOptionalEmail(data.assignedToEmail);
  }
  if ('secondaryPhone' in data && data.secondaryPhone !== undefined) {
    out.secondaryPhone = toBoundedString(data.secondaryPhone, 40);
  }
  if ('website' in data && data.website !== undefined) {
    out.website = toBoundedString(data.website, 300);
  }
  if ('socialIg' in data && data.socialIg !== undefined) {
    out.socialIg = toBoundedString(data.socialIg, 300);
  }
  if ('socialFb' in data && data.socialFb !== undefined) {
    out.socialFb = toBoundedString(data.socialFb, 300);
  }
  if ('socialGmb' in data && data.socialGmb !== undefined) {
    out.socialGmb = toBoundedString(data.socialGmb, 300);
  }
  if ('socialLn' in data && data.socialLn !== undefined) {
    out.socialLn = toBoundedString(data.socialLn, 300);
  }
  if ('convertedAt' in data && data.convertedAt !== undefined) {
    out.convertedAt = toBoundedString(data.convertedAt, 32);
  }
  if ('activities' in data && data.activities !== undefined) {
    out.activities = sanitizeLeadActivityMap(data.activities);
  }
  if ('activityDates' in data && data.activityDates !== undefined) {
    out.activityDates = sanitizeLeadActivityDateMap(data.activityDates);
  }
  if ('tags' in data && data.tags !== undefined) {
    out.tags = sanitizeLeadTags(data.tags);
  }
  if ('timerStartedAtMs' in data && data.timerStartedAtMs !== undefined) {
    out.timerStartedAtMs =
      typeof data.timerStartedAtMs === 'number' &&
      Number.isFinite(data.timerStartedAtMs) &&
      data.timerStartedAtMs > 0
        ? Math.floor(data.timerStartedAtMs)
        : null;
  }
  if ('accumulatedSeconds' in data && data.accumulatedSeconds !== undefined) {
    out.accumulatedSeconds = Math.floor(
      toFiniteClampedNumber(data.accumulatedSeconds, 0, 36_000_000, 0)
    );
  }
  if ('notes' in data && data.notes !== undefined) {
    out.notes = toBoundedString(data.notes, 2000);
  }

  return out;
}

/**
 * Detects legacy/invalid fields on an existing Lead document (missing required strings,
 * null optional strings, untrimmed/invalid emails or IDs, out-of-range numbers, invalid maps)
 * and returns ONLY the fields that need repairing so partial updates like moving stage or
 * converting to Opportunity still satisfy firestore.rules `isValidLead(incoming())`.
 */
export function buildLeadRepairFields(
  existing: Partial<Lead> | undefined | null
): Partial<Omit<Lead, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>> {
  if (!existing) return {};
  const repair: Partial<Omit<Lead, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>> = {};
  const validUnits: readonly string[] = ['ADCA', 'SB', 'SBS'];

  const isInvalidBounded = (val: unknown, min: number, max: number) =>
    typeof val !== 'string' || val.length < min || val.length > max;

  if (isInvalidBounded(existing.company, 1, 120)) {
    repair.company = toBoundedString(existing.company, 120) || 'Unnamed Business';
  }
  if (isInvalidBounded(existing.contactName, 1, 100)) {
    const fallback = repair.company || toBoundedString(existing.company, 100) || 'Contact';
    repair.contactName = toBoundedString(existing.contactName, 100) || fallback.slice(0, 100);
  }
  if (isInvalidBounded(existing.title, 1, 140)) {
    const fallbackCompany = repair.company || toBoundedString(existing.company, 100) || 'Lead';
    repair.title = toBoundedString(existing.title, 140) || fallbackCompany.slice(0, 140);
  }
  if (typeof existing.contactEmail !== 'string' || existing.contactEmail !== toSafeOptionalEmail(existing.contactEmail)) {
    repair.contactEmail = toSafeOptionalEmail(existing.contactEmail);
  }
  if (isInvalidBounded(existing.contactPhone, 0, 40)) {
    repair.contactPhone = toBoundedString(existing.contactPhone, 40);
  }
  if (
    typeof existing.expectedRevenue !== 'number' ||
    !Number.isFinite(existing.expectedRevenue) ||
    existing.expectedRevenue < 0 ||
    existing.expectedRevenue > 1_000_000_000
  ) {
    repair.expectedRevenue = toFiniteClampedNumber(existing.expectedRevenue, 0, 1_000_000_000, 0);
  }
  if (
    typeof existing.probability !== 'number' ||
    !Number.isFinite(existing.probability) ||
    existing.probability < 0 ||
    existing.probability > 100
  ) {
    const st = VALID_LEAD_STAGES.includes(existing.stage as LeadStage)
      ? (existing.stage as LeadStage)
      : 'new';
    repair.probability = toFiniteClampedNumber(
      existing.probability,
      0,
      100,
      getDefaultProbabilityForStage(st)
    );
  }
  if (!VALID_LEAD_STAGES.includes(existing.stage as LeadStage)) {
    repair.stage = 'new';
  }
  if (isInvalidBounded(existing.source, 0, 60)) {
    repair.source = toBoundedString(existing.source, 60);
  }
  if (isInvalidBounded(existing.serviceType, 0, 80)) {
    repair.serviceType = toBoundedString(existing.serviceType, 80);
  }
  if (isInvalidBounded(existing.expectedCloseDate, 0, 32)) {
    repair.expectedCloseDate = toBoundedString(existing.expectedCloseDate, 32);
  }
  if (isInvalidBounded(existing.notes, 0, 2000)) {
    repair.notes = toBoundedString(existing.notes, 2000);
  }

  if ('businessUnit' in existing && !validUnits.includes(String(existing.businessUnit))) {
    repair.businessUnit = 'ADCA';
  }
  if (
    'recordType' in existing &&
    existing.recordType !== 'lead' &&
    existing.recordType !== 'opportunity'
  ) {
    repair.recordType = 'lead';
  }
  if (
    'assignedToUid' in existing &&
    (typeof existing.assignedToUid !== 'string' ||
      existing.assignedToUid !== toSafeOptionalId(existing.assignedToUid))
  ) {
    repair.assignedToUid = toSafeOptionalId(existing.assignedToUid);
  }
  if (
    'assignedToEmail' in existing &&
    (typeof existing.assignedToEmail !== 'string' ||
      existing.assignedToEmail !== toSafeOptionalEmail(existing.assignedToEmail))
  ) {
    repair.assignedToEmail = toSafeOptionalEmail(existing.assignedToEmail);
  }

  const optionalStringMax: Array<[keyof Lead, number]> = [
    ['leadCode', 40],
    ['dateCreated', 32],
    ['leadOwner', 100],
    ['secondaryPhone', 40],
    ['website', 300],
    ['socialIg', 300],
    ['socialFb', 300],
    ['socialGmb', 300],
    ['socialLn', 300],
    ['convertedAt', 32],
  ];
  for (const [field, maxLen] of optionalStringMax) {
    if (field in existing) {
      const val = existing[field];
      if (typeof val !== 'string' || val.length > maxLen) {
        (repair as Record<string, unknown>)[field] = toBoundedString(val, maxLen);
      }
    }
  }

  if ('activities' in existing) {
    const raw = existing.activities;
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
      repair.activities = {};
    } else {
      const keys = Object.keys(raw);
      if (keys.length > 22 || keys.some((k) => !VALID_LEAD_ACTIVITY_KEY_SET.has(k))) {
        repair.activities = sanitizeLeadActivityMap(raw);
      }
    }
  }
  if ('activityDates' in existing) {
    const raw = existing.activityDates;
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
      repair.activityDates = {};
    } else {
      const keys = Object.keys(raw);
      if (keys.length > 22 || keys.some((k) => !VALID_LEAD_ACTIVITY_KEY_SET.has(k))) {
        repair.activityDates = sanitizeLeadActivityDateMap(raw);
      }
    }
  }
  if ('tags' in existing) {
    const rawTags = existing.tags;
    if (!Array.isArray(rawTags) || rawTags.length > 10) {
      repair.tags = sanitizeLeadTags(rawTags);
    } else {
      const validColors = new Set(['amber', 'blue', 'emerald', 'rose', 'violet', 'cyan', 'orange', 'slate']);
      const hasInvalidTag = rawTags.some((tag) => {
        if (!tag || typeof tag !== 'object' || Array.isArray(tag)) return true;
        const keys = Object.keys(tag);
        if (keys.length !== 3 || !keys.includes('id') || !keys.includes('label') || !keys.includes('color')) {
          return true;
        }
        const t = tag as unknown as Record<string, unknown>;
        return (
          typeof t.id !== 'string' ||
          !/^[a-zA-Z0-9_-]{1,40}$/.test(t.id) ||
          typeof t.label !== 'string' ||
          t.label.length < 1 ||
          t.label.length > 28 ||
          typeof t.color !== 'string' ||
          !validColors.has(t.color)
        );
      });
      if (hasInvalidTag) {
        repair.tags = sanitizeLeadTags(rawTags);
      }
    }
  }
  if ('timerStartedAtMs' in existing) {
    const val = existing.timerStartedAtMs;
    const isValid =
      val === null ||
      val === undefined ||
      (typeof val === 'number' && Number.isFinite(val) && val > 0);
    if (!isValid) {
      repair.timerStartedAtMs = null;
    }
  }
  if ('accumulatedSeconds' in existing) {
    const val = existing.accumulatedSeconds;
    const isValid =
      val === undefined ||
      (typeof val === 'number' && Number.isFinite(val) && val >= 0 && val <= 36_000_000);
    if (!isValid) {
      repair.accumulatedSeconds = Math.floor(toFiniteClampedNumber(val, 0, 36_000_000, 0));
    }
  }

  return repair;
}

export function isFirestoreTimestampLike(value: unknown): boolean {
  return (
    value !== null &&
    typeof value === 'object' &&
    typeof (value as { toMillis?: unknown }).toMillis === 'function'
  );
}

/**
 * Builds a complete, firestore.rules-compliant Lead document for legacy setDoc repair.
 * Returns null if ownerId is missing or invalid (since ownerId is immutable in rules).
 */
export function prepareLeadRepairSetDocPayload<T>(
  raw: Record<string, unknown>,
  cleanUpdate: Partial<Omit<Lead, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>>,
  serverTimestampValue: T
): (Omit<Lead, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'> & {
  ownerId: string;
  createdAt: unknown;
  updatedAt: T;
}) | null {
  const ownerId = toSafeOptionalId(raw.ownerId);
  if (!ownerId) return null;

  const rebuilt = sanitizeLeadCreatePayload({
    ...(raw as Omit<Lead, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>),
    ...cleanUpdate,
  });

  const createdAt = isFirestoreTimestampLike(raw.createdAt)
    ? raw.createdAt
    : serverTimestampValue;

  return {
    ...rebuilt,
    ownerId,
    createdAt,
    updatedAt: serverTimestampValue,
  };
}

/**
 * Sanitizes partial task update payloads to strictly satisfy firestore.rules bounds.
 */
export function sanitizeTaskUpdatePayload(
  data: Partial<Omit<AgencyTask, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>>
): Partial<Omit<AgencyTask, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>> {
  const out: Partial<Omit<AgencyTask, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>> = {};
  const validPriorities: AgencyTask['priority'][] = ['low', 'medium', 'high'];
  const validStatuses: AgencyTask['status'][] = ['todo', 'in_progress', 'done'];
  const validUnits: BusinessUnit[] = ['ADCA', 'SB', 'SBS'];

  if (data.title !== undefined) out.title = String(data.title || '').trim().slice(0, 180) || 'Untitled Task';
  if (data.description !== undefined) out.description = String(data.description || '').trim().slice(0, 1200);
  if (data.dueDate !== undefined) out.dueDate = String(data.dueDate || '').trim().slice(0, 32);
  if (data.priority !== undefined && validPriorities.includes(data.priority)) out.priority = data.priority;
  if (data.status !== undefined && validStatuses.includes(data.status)) out.status = data.status;
  if (data.linkedLeadId !== undefined) out.linkedLeadId = toSafeOptionalId(data.linkedLeadId);
  if (data.linkedOrderId !== undefined) out.linkedOrderId = toSafeOptionalId(data.linkedOrderId);
  if (data.linkedProjectId !== undefined) out.linkedProjectId = toSafeOptionalId(data.linkedProjectId);
  if (data.linkedActivityId !== undefined) out.linkedActivityId = toSafeOptionalId(data.linkedActivityId);
  if (data.assignedToUid !== undefined) out.assignedToUid = toSafeOptionalId(data.assignedToUid);
  if (data.assignedToName !== undefined) out.assignedToName = String(data.assignedToName || '').trim().slice(0, 100);
  if (data.assignedToEmail !== undefined) out.assignedToEmail = toSafeOptionalEmail(data.assignedToEmail);
  if (data.estimatedHours !== undefined) {
    out.estimatedHours =
      typeof data.estimatedHours === 'number' && Number.isFinite(data.estimatedHours)
        ? Math.max(0, Math.min(1000, data.estimatedHours))
        : 0;
  }
  if (data.checkedInAtMs !== undefined) {
    out.checkedInAtMs =
      typeof data.checkedInAtMs === 'number' &&
      Number.isFinite(data.checkedInAtMs) &&
      data.checkedInAtMs > 0
        ? data.checkedInAtMs
        : null;
  }
  if (data.checkedInByUid !== undefined) out.checkedInByUid = toSafeOptionalId(data.checkedInByUid);
  if (data.checkedInByName !== undefined) out.checkedInByName = String(data.checkedInByName || '').trim().slice(0, 100);
  if (data.accumulatedSeconds !== undefined) {
    out.accumulatedSeconds =
      typeof data.accumulatedSeconds === 'number' && Number.isFinite(data.accumulatedSeconds)
        ? Math.max(0, Math.min(36000000, Math.round(data.accumulatedSeconds)))
        : 0;
  }
  if (data.sessionCount !== undefined) {
    out.sessionCount =
      typeof data.sessionCount === 'number' && Number.isFinite(data.sessionCount)
        ? Math.max(0, Math.min(100000, Math.round(data.sessionCount)))
        : 0;
  }
  if (data.lastCheckInTime !== undefined) out.lastCheckInTime = String(data.lastCheckInTime || '').trim().slice(0, 16);
  if (data.lastCheckOutTime !== undefined) out.lastCheckOutTime = String(data.lastCheckOutTime || '').trim().slice(0, 16);
  if (data.category !== undefined) out.category = String(data.category || '').trim().slice(0, 40) || 'General';
  if (data.businessUnit !== undefined) {
    out.businessUnit = validUnits.includes(data.businessUnit as BusinessUnit)
      ? (data.businessUnit as BusinessUnit)
      : 'ADCA';
  }
  if (data.functionalTeam !== undefined) out.functionalTeam = normalizeFunctionalTeam(data.functionalTeam);
  if (data.recurrenceNextSpawned !== undefined) out.recurrenceNextSpawned = Boolean(data.recurrenceNextSpawned);

  return out;
}

/**
 * Builds a complete, firestore.rules-compliant AgencyTask document for legacy setDoc repair.
 * Uses fallbackOwnerId ONLY when raw.ownerId is missing/empty/invalid (matching isTaskOwnerRepair).
 * Returns null if no valid ownerId is available.
 */
export function prepareTaskRepairSetDocPayload<T>(
  raw: Record<string, unknown>,
  cleanUpdate: Partial<Omit<AgencyTask, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>>,
  serverTimestampValue: T,
  fallbackOwnerId?: string
): (Omit<AgencyTask, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'> & {
  ownerId: string;
  createdAt: unknown;
  updatedAt: T;
}) | null {
  const existingOwnerId = toSafeOptionalId(raw.ownerId);
  const hasNonEmptyRawOwner = typeof raw.ownerId === 'string' && raw.ownerId.trim().length > 0;
  // Never overwrite a non-empty existing ownerId string; only repair orphaned docs.
  const ownerId =
    existingOwnerId || (!hasNonEmptyRawOwner ? toSafeOptionalId(fallbackOwnerId) : '');
  if (!ownerId) return null;

  const rebuilt = sanitizeTaskPayload({
    ...(raw as Omit<AgencyTask, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>),
    ...cleanUpdate,
  });

  const createdAt = isFirestoreTimestampLike(raw.createdAt)
    ? raw.createdAt
    : serverTimestampValue;

  return {
    ...rebuilt,
    ownerId,
    createdAt,
    updatedAt: serverTimestampValue,
  };
}

/**
 * Returns non-PII structural diagnostics describing which fields on a raw task doc
 * would fail firestore.rules validation (field names and booleans only, no values).
 */
export function diagnoseLegacyTaskFields(
  raw: Record<string, unknown>,
  callerUid?: string | null,
  callerEmail?: string | null
): {
  hasOwnerId: boolean;
  ownerIdValid: boolean;
  ownerMatchesAuth: boolean;
  assignedMatchesAuth: boolean;
  checkedInMatchesAuth: boolean;
  assignedEmailMatchesAuth: boolean;
  createdAtIsTimestamp: boolean;
  updatedAtIsTimestamp: boolean;
  invalidOrMissingFields: string[];
} {
  const validUnits = new Set(['ADCA', 'SB', 'SBS']);
  const validTeams = new Set([
    'founding', 'operation', 'marketing', 'ads', 'sales', 'content',
    'video', 'photo', 'design', 'finance', 'surtiebhaiyo', 'surtiebhaiyo_studios',
    'creative', 'strategy', 'engineering', 'accounts', 'operations',
  ]);
  const validPriorities = new Set(['low', 'medium', 'high']);
  const validStatuses = new Set(['todo', 'in_progress', 'done']);
  const allowedTaskKeys = new Set([
    'title', 'description', 'dueDate', 'priority', 'status',
    'linkedLeadId', 'linkedOrderId', 'linkedProjectId', 'linkedActivityId',
    'assignedToUid', 'assignedToName', 'assignedToEmail',
    'estimatedHours', 'checkedInAtMs', 'checkedInByUid', 'checkedInByName',
    'accumulatedSeconds', 'sessionCount', 'lastCheckInTime', 'lastCheckOutTime',
    'category', 'businessUnit', 'functionalTeam',
    'recurrenceFrequency', 'recurrenceInterval', 'recurrenceCustomUnit',
    'recurrenceDays', 'recurrenceMonthDay', 'recurrenceEndDate',
    'recurrenceMaxCount', 'recurrenceCount', 'recurrenceParentId',
    'recurrenceNextSpawned', 'ownerId', 'createdAt', 'updatedAt',
  ]);

  const invalidOrMissingFields: string[] = [];
  if (typeof raw.title !== 'string' || raw.title.length < 1 || raw.title.length > 180) {
    invalidOrMissingFields.push('title');
  }
  if (typeof raw.description !== 'string' || raw.description.length > 1200) {
    invalidOrMissingFields.push('description');
  }
  if (typeof raw.dueDate !== 'string' || raw.dueDate.length > 32) {
    invalidOrMissingFields.push('dueDate');
  }
  if (typeof raw.priority !== 'string' || !validPriorities.has(raw.priority)) {
    invalidOrMissingFields.push('priority');
  }
  if (typeof raw.status !== 'string' || !validStatuses.has(raw.status)) {
    invalidOrMissingFields.push('status');
  }
  if (typeof raw.category !== 'string' || raw.category.length > 40) {
    invalidOrMissingFields.push('category');
  }
  if (
    raw.businessUnit !== undefined &&
    raw.businessUnit !== null &&
    raw.businessUnit !== '' &&
    (typeof raw.businessUnit !== 'string' || !validUnits.has(raw.businessUnit))
  ) {
    invalidOrMissingFields.push('businessUnit');
  }
  if (
    raw.functionalTeam !== undefined &&
    raw.functionalTeam !== null &&
    raw.functionalTeam !== '' &&
    (typeof raw.functionalTeam !== 'string' || !validTeams.has(raw.functionalTeam))
  ) {
    invalidOrMissingFields.push('functionalTeam');
  }
  if (
    raw.checkedInAtMs !== undefined &&
    raw.checkedInAtMs !== null &&
    (typeof raw.checkedInAtMs !== 'number' || raw.checkedInAtMs <= 0)
  ) {
    invalidOrMissingFields.push('checkedInAtMs');
  }
  if (
    typeof raw.linkedLeadId !== 'string' ||
    (raw.linkedLeadId !== '' && !SAFE_ID_PATTERN.test(raw.linkedLeadId))
  ) {
    invalidOrMissingFields.push('linkedLeadId');
  }
  if (
    typeof raw.linkedOrderId !== 'string' ||
    (raw.linkedOrderId !== '' && !SAFE_ID_PATTERN.test(raw.linkedOrderId))
  ) {
    invalidOrMissingFields.push('linkedOrderId');
  }
  if (
    raw.assignedToEmail !== undefined &&
    raw.assignedToEmail !== null &&
    (typeof raw.assignedToEmail !== 'string' ||
      (raw.assignedToEmail !== '' && !SAFE_EMAIL_PATTERN.test(raw.assignedToEmail)))
  ) {
    invalidOrMissingFields.push('assignedToEmail');
  }

  const hasOwnerId = typeof raw.ownerId === 'string' && raw.ownerId.length > 0;
  const ownerIdValid = typeof raw.ownerId === 'string' && SAFE_ID_PATTERN.test(raw.ownerId);
  if (!ownerIdValid) invalidOrMissingFields.push('ownerId');

  const createdAtIsTimestamp = isFirestoreTimestampLike(raw.createdAt);
  if (!createdAtIsTimestamp) invalidOrMissingFields.push('createdAt');

  const updatedAtIsTimestamp = isFirestoreTimestampLike(raw.updatedAt);
  if (!updatedAtIsTimestamp) invalidOrMissingFields.push('updatedAt');

  for (const key of Object.keys(raw)) {
    if (!allowedTaskKeys.has(key)) invalidOrMissingFields.push(`unknown:${key}`);
  }

  const normalizedCallerEmail = typeof callerEmail === 'string' ? callerEmail.trim().toLowerCase() : '';
  const normalizedAssignedEmail =
    typeof raw.assignedToEmail === 'string' ? raw.assignedToEmail.trim().toLowerCase() : '';

  return {
    hasOwnerId,
    ownerIdValid,
    ownerMatchesAuth: Boolean(callerUid && raw.ownerId === callerUid),
    assignedMatchesAuth: Boolean(callerUid && raw.assignedToUid === callerUid),
    checkedInMatchesAuth: Boolean(callerUid && raw.checkedInByUid === callerUid),
    assignedEmailMatchesAuth: Boolean(
      normalizedCallerEmail && normalizedAssignedEmail && normalizedAssignedEmail === normalizedCallerEmail
    ),
    createdAtIsTimestamp,
    updatedAtIsTimestamp,
    invalidOrMissingFields,
  };
}

/**
 * Converts thrown Firestore/JSON-wrapped errors into concise, plain-English messages
 * suitable for inline modal alerts and toast notifications.
 */
export function formatUserFacingFirestoreError(
  error: unknown,
  fallback = 'Could not save changes. Please try again.'
): string {
  const rawMessage =
    error instanceof Error
      ? error.message
      : typeof error === 'string'
        ? error
        : '';
  if (!rawMessage) return fallback;

  let inner = rawMessage;
  if (rawMessage.trim().startsWith('{')) {
    try {
      const parsed = JSON.parse(rawMessage) as { error?: unknown };
      if (typeof parsed.error === 'string' && parsed.error.trim()) {
        inner = parsed.error.trim();
      }
    } catch {
      // Keep original message
    }
  }

  const lower = inner.toLowerCase();
  if (lower.includes('missing or insufficient permissions') || lower.includes('permission-denied')) {
    return 'You do not have permission to update this record, or one of its fields failed validation. Please verify required details and try again.';
  }
  if (lower.includes('unsupported field value: undefined')) {
    return 'One of the record fields was missing or invalid. Please review the form and try again.';
  }
  if (lower.includes('not found') || lower.includes('no document to update')) {
    return 'This record no longer exists. Please refresh the list and try again.';
  }
  if (lower.includes('unavailable') || lower.includes('network') || lower.includes('offline')) {
    return 'Network connection interrupted. Please check your internet and try again.';
  }
  return inner.length > 180 ? `${inner.slice(0, 177)}...` : inner;
}

// --- Firestore Database Optimization Helpers ---

/**
 * Shallowly removes keys whose value is `undefined` so Firestore updateDoc/addDoc
 * never throws on optional omitted properties.
 */
export function pruneUndefinedFields<T extends Record<string, unknown>>(obj: T): Partial<T> {
  const out: Partial<T> = {};
  for (const [key, value] of Object.entries(obj)) {
    if (value !== undefined) {
      (out as Record<string, unknown>)[key] = value;
    }
  }
  return out;
}

/**
 * Splits a list into fixed-size chunks (used to stay well under Firestore's 500-op writeBatch limit).
 */
export function chunkArray<T>(items: T[], chunkSize: number): T[][] {
  const size = Math.max(1, Math.floor(chunkSize));
  const chunks: T[][] = [];
  for (let i = 0; i < items.length; i += size) {
    chunks.push(items.slice(i, i + size));
  }
  return chunks;
}

/**
 * Returns true only when `/users/{uid}` needs a write, avoiding redundant write quota
 * on every page reload when directory fields are already synced.
 */
export function shouldUpdateUserDirectoryDoc(
  existing: Record<string, unknown> | undefined,
  desired: {
    displayName: string;
    email: string;
    memberId: string;
    active: boolean;
  }
): boolean {
  if (!existing) return true;
  const prevName = typeof existing.displayName === 'string' ? existing.displayName : '';
  const prevEmail = typeof existing.email === 'string' ? existing.email : '';
  const prevMemberId = typeof existing.memberId === 'string' ? existing.memberId : '';
  const prevActive = Boolean(existing.active);
  return (
    prevName !== desired.displayName ||
    prevEmail !== desired.email ||
    prevMemberId !== desired.memberId ||
    prevActive !== desired.active
  );
}

/**
 * Detects Firestore quota-exhaustion errors across raw SDK errors and wrapped JSON errors.
 */
export function isFirestoreQuotaError(err: unknown): boolean {
  if (!err) return false;
  const code =
    typeof err === 'object' && 'code' in err
      ? String((err as { code?: unknown }).code).toLowerCase()
      : '';
  if (code === 'resource-exhausted') return true;
  const msg = err instanceof Error ? err.message : String(err);
  const lower = msg.toLowerCase();
  return (
    lower.includes('quota exceeded') ||
    lower.includes('resource-exhausted') ||
    lower.includes('resource_exhausted') ||
    lower.includes('free daily read units') ||
    lower.includes('free daily write units') ||
    lower.includes('too many read requests')
  );
}

// --- Lightweight Active-Work Presence Tracker (1 tiny doc per employee, zero screenshots/auto-checkout) ---

export const ACTIVITY_IDLE_THRESHOLD_SECONDS = 3 * 60;
export const ACTIVITY_AWAY_THRESHOLD_SECONDS = 2 * 60;
export const ACTIVITY_HEARTBEAT_INTERVAL_MS = 5 * 60 * 1000;
export const ACTIVITY_STATUS_CHANGE_DEBOUNCE_MS = 60 * 1000;

export function evaluateWorkPresence(params: {
  isCheckedIn: boolean;
  idleSeconds: number;
  isHidden: boolean;
  hiddenSeconds: number;
  idleThresholdSeconds?: number;
  awayThresholdSeconds?: number;
}): import('../types/crm').WorkActivityStatus {
  if (!params.isCheckedIn) return 'offline';
  const idleLimit = Math.max(30, Math.floor(params.idleThresholdSeconds ?? ACTIVITY_IDLE_THRESHOLD_SECONDS));
  const awayLimit = Math.max(30, Math.floor(params.awayThresholdSeconds ?? ACTIVITY_AWAY_THRESHOLD_SECONDS));
  const safeHidden = Number.isFinite(params.hiddenSeconds) ? Math.max(0, params.hiddenSeconds) : 0;
  const safeIdle = Number.isFinite(params.idleSeconds) ? Math.max(0, params.idleSeconds) : 0;

  if (params.isHidden && safeHidden >= awayLimit) return 'away';
  if (safeIdle >= idleLimit) return 'idle';
  return 'active';
}

export function shouldSyncPresenceHeartbeat(params: {
  lastSyncMs: number | null;
  lastSyncedStatus: import('../types/crm').WorkActivityStatus | null;
  nextStatus: import('../types/crm').WorkActivityStatus;
  nowMs: number;
  force?: boolean;
  heartbeatIntervalMs?: number;
  statusDebounceMs?: number;
}): boolean {
  if (params.force) return true;
  if (!Number.isFinite(params.nowMs) || params.nowMs <= 0) return false;
  if (params.lastSyncMs === null || !Number.isFinite(params.lastSyncMs) || params.lastSyncMs <= 0) {
    return true;
  }
  const elapsed = params.nowMs - params.lastSyncMs;
  const heartbeatMs = Math.max(60_000, params.heartbeatIntervalMs ?? ACTIVITY_HEARTBEAT_INTERVAL_MS);
  const debounceMs = Math.max(15_000, params.statusDebounceMs ?? ACTIVITY_STATUS_CHANGE_DEBOUNCE_MS);

  if (params.nextStatus !== params.lastSyncedStatus && elapsed >= debounceMs) {
    return true;
  }
  return elapsed >= heartbeatMs;
}

export function calculatePresenceActivityPercent(
  activeMinutes: number,
  idleMinutes: number
): number {
  const safeActive = Number.isFinite(activeMinutes) ? Math.max(0, activeMinutes) : 0;
  const safeIdle = Number.isFinite(idleMinutes) ? Math.max(0, idleMinutes) : 0;
  const total = safeActive + safeIdle;
  if (total <= 0) return 100;
  return Math.max(0, Math.min(100, Math.round((safeActive / total) * 100)));
}

export function sanitizeWorkActivityPayload(
  data: Omit<import('../types/crm').WorkActivityRecord, 'id' | 'ownerId' | 'updatedAt'>
): Omit<import('../types/crm').WorkActivityRecord, 'id' | 'ownerId' | 'updatedAt'> {
  const safeId = (val: string | undefined, fallback = ''): string => {
    const trimmed = String(val ?? '').trim();
    if (!trimmed) return fallback;
    return /^[a-zA-Z0-9_-]{1,128}$/.test(trimmed) ? trimmed : fallback;
  };
  const validStatuses: import('../types/crm').WorkActivityStatus[] = [
    'active',
    'idle',
    'away',
    'offline',
  ];
  const validUnits: BusinessUnit[] = ['ADCA', 'SB', 'SBS'];
  const nowMs = Date.now();
  const safeDate = /^\d{4}-\d{2}-\d{2}$/.test(String(data.date ?? '').trim())
    ? String(data.date).trim()
    : new Date(nowMs).toISOString().slice(0, 10);
  const activeMinutesToday = Math.max(
    0,
    Math.min(1440, Math.round(Number.isFinite(data.activeMinutesToday) ? data.activeMinutesToday : 0))
  );
  const idleMinutesToday = Math.max(
    0,
    Math.min(1440, Math.round(Number.isFinite(data.idleMinutesToday) ? data.idleMinutesToday : 0))
  );
  const userId = safeId(data.userId, 'user');

  return {
    userId,
    memberId: safeId(data.memberId, userId),
    memberName: String(data.memberName ?? '').trim().slice(0, 100) || 'Team Member',
    date: safeDate,
    status: validStatuses.includes(data.status) ? data.status : 'offline',
    isCheckedIn: Boolean(data.isCheckedIn),
    lastActiveMs:
      Number.isFinite(data.lastActiveMs) && data.lastActiveMs > 0
        ? Math.floor(data.lastActiveMs)
        : nowMs,
    lastUpdatedMs:
      Number.isFinite(data.lastUpdatedMs) && data.lastUpdatedMs > 0
        ? Math.floor(data.lastUpdatedMs)
        : nowMs,
    activeMinutesToday,
    idleMinutesToday,
    activityPercent: calculatePresenceActivityPercent(activeMinutesToday, idleMinutesToday),
    businessUnit: validUnits.includes(data.businessUnit) ? data.businessUnit : 'ADCA',
    functionalTeam: normalizeFunctionalTeam(data.functionalTeam),
  };
}

export interface WorkActivitySummary {
  totalTracked: number;
  checkedInCount: number;
  activeCount: number;
  idleCount: number;
  awayCount: number;
  offlineCount: number;
  avgActivityPercent: number;
  totalActiveMinutes: number;
}

export function summarizeWorkActivities(
  items: Pick<
    import('../types/crm').WorkActivityRecord,
    'date' | 'status' | 'isCheckedIn' | 'activeMinutesToday' | 'activityPercent'
  >[],
  todayIso: string
): WorkActivitySummary {
  const todayItems = items.filter((i) => i.date === todayIso);
  let activeCount = 0;
  let idleCount = 0;
  let awayCount = 0;
  let offlineCount = 0;
  let checkedInCount = 0;
  let totalActiveMinutes = 0;
  let pctSum = 0;

  for (const item of todayItems) {
    if (item.isCheckedIn) {
      checkedInCount += 1;
      if (item.status === 'active') activeCount += 1;
      else if (item.status === 'idle') idleCount += 1;
      else if (item.status === 'away') awayCount += 1;
      else offlineCount += 1;
    } else {
      offlineCount += 1;
    }
    totalActiveMinutes += Math.max(0, Math.round(item.activeMinutesToday || 0));
    pctSum += Math.max(0, Math.min(100, Math.round(item.activityPercent || 0)));
  }

  return {
    totalTracked: todayItems.length,
    checkedInCount,
    activeCount,
    idleCount,
    awayCount,
    offlineCount,
    avgActivityPercent: todayItems.length > 0 ? Math.round(pctSum / todayItems.length) : 0,
    totalActiveMinutes,
  };
}

// --- Notification Auto-Read & Permanent Delete Helpers ---

export interface NotificationDeleteCaller {
  uid: string;
  isCrmAdmin: boolean;
}

/**
 * Mirrors firestore.rules delete rules while ensuring In-Mail sender copies
 * are never auto-deleted before the recipient actually reads them.
 */
export function canAutoDeleteNotification(
  item: Pick<AppNotification, 'channel' | 'category' | 'ownerId' | 'recipientUid' | 'read'>,
  caller: NotificationDeleteCaller
): boolean {
  if (!caller.uid) return false;
  if (item.category === 'admin_event') {
    return caller.isCrmAdmin;
  }
  if (item.channel === 'inmail') {
    return item.recipientUid === caller.uid;
  }
  return item.recipientUid === caller.uid || (!item.recipientUid && item.ownerId === caller.uid);
}

/**
 * Returns notifications/alerts that are already marked read and safe for the
 * current user to permanently delete.
 */
export function getAutoDeletableReadNotifications(
  items: AppNotification[],
  caller: NotificationDeleteCaller
): AppNotification[] {
  if (!caller.uid || items.length === 0) return [];
  return items.filter((item) => item.read && canAutoDeleteNotification(item, caller));
}

/**
 * Returns all readable incoming notifications/alerts for the current user that
 * should be permanently deleted when clearing / auto-reading.
 */
export function getReadableNotificationsForDelete(
  items: AppNotification[],
  caller: NotificationDeleteCaller,
  filter?: {
    tab?: 'all' | 'admin' | 'alerts' | 'inbox';
  }
): AppNotification[] {
  if (!caller.uid || items.length === 0) return [];
  const tab = filter?.tab ?? 'all';
  return items.filter((item) => {
    if (!canAutoDeleteNotification(item, caller)) return false;
    if (tab === 'admin') return item.category === 'admin_event';
    if (tab === 'alerts') return item.channel === 'notification' && item.category !== 'admin_event';
    if (tab === 'inbox') return item.channel === 'inmail' && item.recipientUid === caller.uid;
    return true;
  });
}

// --- Bulk Selection Helpers (Leads & Tasks) ---

export interface BulkSelectAllState {
  selectedCount: number;
  eligibleCount: number;
  allSelected: boolean;
  someSelected: boolean;
}

export function toggleBulkSelectionId(prev: Set<string>, id: string): Set<string> {
  const next = new Set(prev);
  if (next.has(id)) {
    next.delete(id);
  } else {
    next.add(id);
  }
  return next;
}

export function pruneBulkSelection(prev: Set<string>, eligibleIds: string[]): Set<string> {
  if (prev.size === 0) return prev;
  const allowed = new Set(eligibleIds);
  let changed = false;
  const next = new Set<string>();
  for (const id of prev) {
    if (allowed.has(id)) {
      next.add(id);
    } else {
      changed = true;
    }
  }
  return changed ? next : prev;
}

export function computeSelectAllState(
  selected: Set<string>,
  eligibleIds: string[]
): BulkSelectAllState {
  if (eligibleIds.length === 0) {
    return {
      selectedCount: 0,
      eligibleCount: 0,
      allSelected: false,
      someSelected: false,
    };
  }
  let selectedCount = 0;
  for (const id of eligibleIds) {
    if (selected.has(id)) selectedCount += 1;
  }
  return {
    selectedCount,
    eligibleCount: eligibleIds.length,
    allSelected: selectedCount === eligibleIds.length,
    someSelected: selectedCount > 0 && selectedCount < eligibleIds.length,
  };
}


