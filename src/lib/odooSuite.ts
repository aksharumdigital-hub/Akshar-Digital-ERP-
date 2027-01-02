import type {
  AgencyTask,
  Lead,
  LeadActivityItem,
  LeadStage,
  Project,
  SalesOrder,
  TeamMember,
  TimesheetEntry,
} from '../types/crm';

// --- Odoo CRM Pure Helpers ---

export const DEFAULT_LOST_REASONS = [
  'Price too high',
  'Chose competitor',
  'No budget / Timing',
  'No response / Ghosted',
  'Scope mismatch',
  'Duplicate lead',
  'Internal decision deferred',
] as const;

export const MAX_LOST_REASONS = 40;
export const MAX_LOST_REASON_LEN = 80;

export function cloneDefaultLostReasons(): string[] {
  return [...DEFAULT_LOST_REASONS];
}

function normalizeLostReasonLabel(raw: string): string {
  return raw
    .replace(/[\[\]]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, MAX_LOST_REASON_LEN);
}

export function sanitizeLostReasons(raw: unknown): string[] {
  if (!Array.isArray(raw)) return cloneDefaultLostReasons();
  const seen = new Set<string>();
  const out: string[] = [];
  for (const item of raw) {
    if (typeof item !== 'string') continue;
    const clean = normalizeLostReasonLabel(item);
    if (!clean) continue;
    const key = clean.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(clean);
    if (out.length >= MAX_LOST_REASONS) break;
  }
  return out;
}

export type LostReasonMutationResult =
  | { ok: true; reasons: string[]; value?: string }
  | { ok: false; error: string };

export function createLostReason(list: string[], label: string): LostReasonMutationResult {
  const clean = normalizeLostReasonLabel(label);
  if (!clean) return { ok: false, error: 'Please enter a lost reason.' };
  if (list.length >= MAX_LOST_REASONS) {
    return { ok: false, error: `Maximum of ${MAX_LOST_REASONS} lost reasons reached.` };
  }
  if (list.some((r) => r.trim().toLowerCase() === clean.toLowerCase())) {
    return { ok: false, error: `"${clean}" already exists.` };
  }
  return { ok: true, reasons: [...list, clean], value: clean };
}

export function updateLostReason(
  list: string[],
  index: number,
  label: string
): LostReasonMutationResult {
  if (index < 0 || index >= list.length) {
    return { ok: false, error: 'Lost reason not found.' };
  }
  const clean = normalizeLostReasonLabel(label);
  if (!clean) return { ok: false, error: 'Lost reason cannot be empty.' };
  if (list.some((r, i) => i !== index && r.trim().toLowerCase() === clean.toLowerCase())) {
    return { ok: false, error: `"${clean}" already exists.` };
  }
  const next = list.map((r, i) => (i === index ? clean : r));
  return { ok: true, reasons: next, value: clean };
}

export function deleteLostReason(list: string[], index: number): LostReasonMutationResult {
  if (index < 0 || index >= list.length) {
    return { ok: false, error: 'Lost reason not found.' };
  }
  if (list.length <= 1) {
    return { ok: false, error: 'At least one lost reason is required.' };
  }
  return { ok: true, reasons: list.filter((_, i) => i !== index) };
}

export interface LeadScoreBreakdown {
  score: number;
  grade: 'Hot' | 'Warm' | 'Cool' | 'Cold';
  factors: string[];
}

export function computeLeadScore(
  lead: Pick<
    Lead,
    | 'expectedRevenue'
    | 'probability'
    | 'stage'
    | 'contactEmail'
    | 'contactPhone'
    | 'company'
    | 'website'
    | 'tags'
    | 'activities'
  >,
  activityCount = 0
): LeadScoreBreakdown {
  if (lead.stage === 'won') {
    return { score: 100, grade: 'Hot', factors: ['Deal closed won'] };
  }
  if (lead.stage === 'lost') {
    return { score: 0, grade: 'Cold', factors: ['Deal marked lost'] };
  }

  let score = 15;
  const factors: string[] = [];

  if (lead.contactEmail?.trim()) {
    score += 10;
    factors.push('Email verified');
  }
  if (lead.contactPhone?.trim()) {
    score += 10;
    factors.push('Phone available');
  }
  if (lead.company?.trim() && lead.website?.trim()) {
    score += 8;
    factors.push('Company + website');
  } else if (lead.company?.trim()) {
    score += 4;
  }

  const rev = Number(lead.expectedRevenue) || 0;
  if (rev >= 500000) {
    score += 18;
    factors.push('High value deal');
  } else if (rev >= 100000) {
    score += 12;
    factors.push('Strong deal value');
  } else if (rev > 0) {
    score += 6;
  }

  const prob = Math.min(100, Math.max(0, Number(lead.probability) || 0));
  score += Math.round(prob * 0.22);

  const stageBoost: Partial<Record<LeadStage, number>> = {
    qualified: 6,
    proposal: 12,
    negotiation: 18,
  };
  if (stageBoost[lead.stage]) {
    score += stageBoost[lead.stage]!;
    factors.push(`Stage: ${lead.stage}`);
  }

  const doneCount =
    activityCount +
    (lead.activities ? Object.values(lead.activities).filter(Boolean).length : 0);
  if (doneCount >= 5) {
    score += 12;
    factors.push('High outreach engagement');
  } else if (doneCount >= 2) {
    score += 7;
    factors.push('Active follow-ups');
  }

  if ((lead.tags?.length ?? 0) > 0) {
    score += 4;
  }

  const clamped = Math.max(0, Math.min(100, score));
  const grade: LeadScoreBreakdown['grade'] =
    clamped >= 75 ? 'Hot' : clamped >= 50 ? 'Warm' : clamped >= 28 ? 'Cool' : 'Cold';

  return { score: clamped, grade, factors };
}

const LOST_REASON_REGEX = /\[LOST_REASON:\s*([^\]]+)\]/i;
const MRR_REGEX = /\[MRR:\s*([0-9]+(?:\.[0-9]+)?)\]/i;

export function extractLostReason(notes?: string): string | null {
  if (!notes) return null;
  const match = notes.match(LOST_REASON_REGEX);
  return match ? match[1].trim() : null;
}

export function applyLostReasonToNotes(notes: string, reason: string): string {
  const cleanReason = reason.trim().slice(0, 120);
  const stripped = (notes || '').replace(LOST_REASON_REGEX, '').trim();
  if (!cleanReason) return stripped;
  return stripped ? `${stripped}\n[LOST_REASON: ${cleanReason}]` : `[LOST_REASON: ${cleanReason}]`;
}

export function extractRecurringRevenue(notes?: string): number {
  if (!notes) return 0;
  const match = notes.match(MRR_REGEX);
  if (!match) return 0;
  const parsed = Number(match[1]);
  return Number.isFinite(parsed) && parsed > 0 ? Math.round(parsed * 100) / 100 : 0;
}

export function applyRecurringRevenueToNotes(notes: string, mrr: number): string {
  const stripped = (notes || '').replace(MRR_REGEX, '').trim();
  if (!Number.isFinite(mrr) || mrr <= 0) return stripped;
  const marker = `[MRR: ${Math.round(mrr * 100) / 100}]`;
  return stripped ? `${stripped}\n${marker}` : marker;
}

export interface DuplicateLeadMatch {
  leadId: string;
  matchedLeadIds: string[];
  reason: string;
}

export function detectDuplicateLeads(leads: Lead[]): Map<string, DuplicateLeadMatch> {
  const result = new Map<string, DuplicateLeadMatch>();
  const byEmail = new Map<string, string[]>();
  const byPhone = new Map<string, string[]>();

  for (const lead of leads) {
    const email = lead.contactEmail?.trim().toLowerCase();
    if (email && email.includes('@')) {
      byEmail.set(email, [...(byEmail.get(email) || []), lead.id]);
    }
    const phone = (lead.contactPhone || '').replace(/\D/g, '').slice(-10);
    if (phone.length >= 8) {
      byPhone.set(phone, [...(byPhone.get(phone) || []), lead.id]);
    }
  }

  for (const lead of leads) {
    const matched = new Set<string>();
    const reasons: string[] = [];
    const email = lead.contactEmail?.trim().toLowerCase();
    if (email && (byEmail.get(email)?.length ?? 0) > 1) {
      byEmail.get(email)!.forEach((id) => {
        if (id !== lead.id) matched.add(id);
      });
      reasons.push('Same email');
    }
    const phone = (lead.contactPhone || '').replace(/\D/g, '').slice(-10);
    if (phone.length >= 8 && (byPhone.get(phone)?.length ?? 0) > 1) {
      byPhone.get(phone)!.forEach((id) => {
        if (id !== lead.id) matched.add(id);
      });
      reasons.push('Same phone');
    }
    if (matched.size > 0) {
      result.set(lead.id, {
        leadId: lead.id,
        matchedLeadIds: Array.from(matched),
        reason: reasons.join(' · '),
      });
    }
  }
  return result;
}

export interface CrmAssignmentRule {
  id: string;
  name: string;
  sourceMatch: string;
  unitMatch: 'ALL' | 'ADCA' | 'SB' | 'SBS';
  minRevenue: number;
  assignToUid: string;
  assignToName: string;
  active: boolean;
}

export function matchLeadAssignmentRule(
  lead: { source?: string; businessUnit?: string; expectedRevenue?: number },
  rules: CrmAssignmentRule[]
): CrmAssignmentRule | null {
  const src = (lead.source || '').trim().toLowerCase();
  const unit = lead.businessUnit || 'ADCA';
  const rev = Number(lead.expectedRevenue) || 0;
  for (const rule of rules) {
    if (!rule.active) continue;
    if (rule.unitMatch !== 'ALL' && rule.unitMatch !== unit) continue;
    if (rev < (rule.minRevenue || 0)) continue;
    if (rule.sourceMatch && rule.sourceMatch !== 'ALL' && !src.includes(rule.sourceMatch.toLowerCase())) {
      continue;
    }
    return rule;
  }
  return null;
}

export interface CrmForecastMonth {
  monthKey: string;
  label: string;
  expectedRevenue: number;
  weightedRevenue: number;
  recurringRevenue: number;
  dealCount: number;
}

export function computeCrmForecast(leads: Lead[]): {
  months: CrmForecastMonth[];
  totalExpected: number;
  totalWeighted: number;
  totalMrr: number;
  winRatePercent: number;
  lostReasonCounts: { reason: string; count: number }[];
  sourceAttribution: { source: string; count: number; value: number; wonValue: number }[];
} {
  const openLeads = leads.filter((l) => l.stage !== 'won' && l.stage !== 'lost');
  const wonLeads = leads.filter((l) => l.stage === 'won');
  const lostLeads = leads.filter((l) => l.stage === 'lost');
  const closedCount = wonLeads.length + lostLeads.length;
  const winRatePercent = closedCount > 0 ? Math.round((wonLeads.length / closedCount) * 100) : 0;

  const monthMap = new Map<string, CrmForecastMonth>();
  let totalExpected = 0;
  let totalWeighted = 0;
  let totalMrr = 0;

  for (const lead of openLeads) {
    const rev = Number(lead.expectedRevenue) || 0;
    const prob = Math.min(100, Math.max(0, Number(lead.probability) || 0)) / 100;
    const mrr = extractRecurringRevenue(lead.notes);
    totalExpected += rev;
    totalWeighted += rev * prob;
    totalMrr += mrr;

    const rawDate = (lead.expectedCloseDate || '').slice(0, 7);
    const monthKey = /^\d{4}-\d{2}$/.test(rawDate) ? rawDate : 'Unscheduled';
    const label =
      monthKey === 'Unscheduled'
        ? 'Unscheduled'
        : new Date(`${monthKey}-01T00:00:00Z`).toLocaleDateString('en-US', {
            month: 'short',
            year: '2-digit',
            timeZone: 'UTC',
          });
    const entry = monthMap.get(monthKey) || {
      monthKey,
      label,
      expectedRevenue: 0,
      weightedRevenue: 0,
      recurringRevenue: 0,
      dealCount: 0,
    };
    entry.expectedRevenue += rev;
    entry.weightedRevenue += rev * prob;
    entry.recurringRevenue += mrr;
    entry.dealCount += 1;
    monthMap.set(monthKey, entry);
  }

  for (const lead of wonLeads) {
    totalMrr += extractRecurringRevenue(lead.notes);
  }

  const lostMap = new Map<string, number>();
  for (const lead of lostLeads) {
    const reason = extractLostReason(lead.notes) || 'Unspecified';
    lostMap.set(reason, (lostMap.get(reason) || 0) + 1);
  }

  const sourceMap = new Map<string, { source: string; count: number; value: number; wonValue: number }>();
  for (const lead of leads) {
    const source = (lead.source || 'Direct').trim() || 'Direct';
    const rev = Number(lead.expectedRevenue) || 0;
    const curr = sourceMap.get(source) || { source, count: 0, value: 0, wonValue: 0 };
    curr.count += 1;
    curr.value += rev;
    if (lead.stage === 'won') curr.wonValue += rev;
    sourceMap.set(source, curr);
  }

  return {
    months: Array.from(monthMap.values()).sort((a, b) => a.monthKey.localeCompare(b.monthKey)),
    totalExpected: Math.round(totalExpected),
    totalWeighted: Math.round(totalWeighted),
    totalMrr: Math.round(totalMrr),
    winRatePercent,
    lostReasonCounts: Array.from(lostMap.entries())
      .map(([reason, count]) => ({ reason, count }))
      .sort((a, b) => b.count - a.count),
    sourceAttribution: Array.from(sourceMap.values()).sort((a, b) => b.value - a.value),
  };
}

export function getActivitiesByLeadId(activities: LeadActivityItem[]): Map<string, number> {
  const map = new Map<string, number>();
  for (const act of activities) {
    if (!act.leadId) continue;
    map.set(act.leadId, (map.get(act.leadId) || 0) + 1);
  }
  return map;
}

// --- Odoo Timesheets Pure Helpers ---

export interface WeeklyTimesheetRow {
  key: string;
  label: string;
  userId: string;
  userName: string;
  days: number[]; // length 7 (Mon..Sun)
  totalHours: number;
}

export function getIsoWeekDates(referenceDateIso?: string): string[] {
  const ref = referenceDateIso
    ? new Date(`${referenceDateIso.slice(0, 10)}T12:00:00Z`)
    : new Date();
  const day = ref.getUTCDay(); // 0=Sun..6=Sat
  const diffToMonday = day === 0 ? -6 : 1 - day;
  const monday = new Date(ref);
  monday.setUTCDate(ref.getUTCDate() + diffToMonday);
  return Array.from({ length: 7 }, (_, i) => {
    const d = new Date(monday);
    d.setUTCDate(monday.getUTCDate() + i);
    return d.toISOString().slice(0, 10);
  });
}

export function buildWeeklyTimesheetMatrix(
  entries: TimesheetEntry[],
  weekDates: string[],
  filterUserId?: string
): { rows: WeeklyTimesheetRow[]; dayTotals: number[]; grandTotal: number } {
  const dateIndex = new Map(weekDates.map((d, idx) => [d, idx]));
  const rowMap = new Map<string, WeeklyTimesheetRow>();
  const dayTotals = [0, 0, 0, 0, 0, 0, 0];
  let grandTotal = 0;

  for (const entry of entries) {
    if (filterUserId && filterUserId !== 'all' && entry.userId !== filterUserId) continue;
    const idx = dateIndex.get(entry.date);
    if (idx === undefined) continue;
    const hours = Number(entry.hours) || 0;
    if (hours <= 0) continue;

    const label = entry.workMode ? `Shift (${entry.workMode})` : 'General Shift';
    const key = `${entry.userId}::${label}`;
    const existing = rowMap.get(key) || {
      key,
      label,
      userId: entry.userId,
      userName: entry.memberName || 'Team Member',
      days: [0, 0, 0, 0, 0, 0, 0],
      totalHours: 0,
    };
    existing.days[idx] = Math.round((existing.days[idx] + hours) * 100) / 100;
    existing.totalHours = Math.round((existing.totalHours + hours) * 100) / 100;
    rowMap.set(key, existing);

    dayTotals[idx] = Math.round((dayTotals[idx] + hours) * 100) / 100;
    grandTotal = Math.round((grandTotal + hours) * 100) / 100;
  }

  return {
    rows: Array.from(rowMap.values()).sort((a, b) => b.totalHours - a.totalHours),
    dayTotals,
    grandTotal,
  };
}

export function filterWeekTimesheetEntries(
  entries: TimesheetEntry[],
  weekDates: string[],
  filterUserId?: string
): TimesheetEntry[] {
  const weekSet = new Set(weekDates);
  return entries
    .filter((entry) => {
      if (!weekSet.has(entry.date)) return false;
      if (filterUserId && filterUserId !== 'all' && entry.userId !== filterUserId) return false;
      return true;
    })
    .sort((a, b) => b.date.localeCompare(a.date));
}

export function buildTaskTimesheetSummary(tasks: AgencyTask[]): {
  billableHours: number;
  nonBillableHours: number;
  totalHours: number;
  utilizationPercent: number;
} {
  let billableSeconds = 0;
  let nonBillableSeconds = 0;
  for (const tk of tasks) {
    const secs = Number(tk.accumulatedSeconds) || 0;
    if ((tk.linkedProjectId && tk.linkedProjectId.trim()) || (tk.linkedOrderId && tk.linkedOrderId.trim()) || (tk.linkedLeadId && tk.linkedLeadId.trim())) {
      billableSeconds += secs;
    } else {
      nonBillableSeconds += secs;
    }
  }
  const billableHours = Math.round((billableSeconds / 3600) * 100) / 100;
  const nonBillableHours = Math.round((nonBillableSeconds / 3600) * 100) / 100;
  const totalHours = Math.round((billableHours + nonBillableHours) * 100) / 100;
  const utilizationPercent = totalHours > 0 ? Math.round((billableHours / totalHours) * 100) : 0;
  return { billableHours, nonBillableHours, totalHours, utilizationPercent };
}

// --- Odoo Projects Profitability & Milestones ---

export function computeProjectProfitability(
  project: Project,
  tasks: AgencyTask[],
  hourlyCostRate = 1200
): {
  linkedTasks: number;
  completedTasks: number;
  progressPercent: number;
  loggedHours: number;
  estimatedCost: number;
  margin: number;
  marginPercent: number;
} {
  const matched = tasks.filter(
    (tk) => tk.linkedProjectId === project.id
  );
  const completedTasks = matched.filter((tk) => tk.status === 'done').length;
  const progressPercent =
    matched.length > 0 ? Math.round((completedTasks / matched.length) * 100) : project.progress || 0;
  const loggedSeconds = matched.reduce((sum, tk) => sum + (Number(tk.accumulatedSeconds) || 0), 0);
  const loggedHours = Math.round((loggedSeconds / 3600) * 100) / 100;
  const budget = Number(project.budget) || 0;
  const estimatedCost = Math.round(loggedHours * hourlyCostRate);
  const margin = Math.round(budget - estimatedCost);
  const marginPercent = budget > 0 ? Math.round((margin / budget) * 100) : 0;

  return {
    linkedTasks: matched.length,
    completedTasks,
    progressPercent,
    loggedHours,
    estimatedCost,
    margin,
    marginPercent,
  };
}

// --- Odoo Sales Target & Pipeline Summary ---

export function computeSalesOrderSummary(orders: SalesOrder[]): {
  quotationCount: number;
  quotationValue: number;
  confirmedCount: number;
  confirmedValue: number;
  invoicedCount: number;
  invoicedValue: number;
  conversionRatePercent: number;
} {
  const quotations = orders.filter((o) => o.status === 'draft' || o.status === 'sent');
  const confirmed = orders.filter((o) => o.status === 'confirmed');
  const invoiced = orders.filter((o) => o.status === 'invoiced');

  const sum = (list: SalesOrder[]) => Math.round(list.reduce((s, o) => s + (Number(o.total) || 0), 0));
  const totalQuotesAndOrders = quotations.length + confirmed.length + invoiced.length;
  const conversionRatePercent =
    totalQuotesAndOrders > 0
      ? Math.round(((confirmed.length + invoiced.length) / totalQuotesAndOrders) * 100)
      : 0;

  return {
    quotationCount: quotations.length,
    quotationValue: sum(quotations),
    confirmedCount: confirmed.length,
    confirmedValue: sum(confirmed),
    invoicedCount: invoiced.length,
    invoicedValue: sum(invoiced),
    conversionRatePercent,
  };
}

// --- Odoo Social Marketing Pure Helpers ---

export type SocialPlatform =
  | 'instagram'
  | 'linkedin'
  | 'facebook'
  | 'x'
  | 'youtube'
  | 'tiktok'
  | 'pinterest'
  | 'threads';
export type SocialPostStatus = 'draft' | 'scheduled' | 'published' | 'archived';

export interface SocialAccount {
  id: string;
  platform: SocialPlatform;
  handle: string;
  followers: number;
  connected: boolean;
}

export interface SocialDeliveryEntry {
  platform: SocialPlatform;
  status: 'published' | 'failed' | 'not_connected' | 'requires_media';
  externalId?: string;
  externalUrl?: string;
  error?: string;
  publishedAt?: number;
}

export interface SocialPost {
  id: string;
  campaign: string;
  title: string;
  content: string;
  platforms: SocialPlatform[];
  status: SocialPostStatus;
  scheduledDate: string; // YYYY-MM-DD
  scheduledTime: string; // HH:mm
  ctaUrl: string;
  mediaUrl?: string;
  autoPublish?: boolean;
  autoPublishAttempted?: boolean;
  deliveryResults?: SocialDeliveryEntry[];
  utmSource: string;
  utmMedium: string;
  utmCampaign: string;
  likes: number;
  comments: number;
  shares: number;
  clicks: number;
  leadsGenerated: number;
  authorName: string;
  createdAt: number;
}

export function buildUtmUrl(params: {
  baseUrl: string;
  source: string;
  medium: string;
  campaign: string;
}): string {
  const raw = params.baseUrl.trim();
  if (!raw) return '';
  try {
    const url = new URL(/^https?:\/\//i.test(raw) ? raw : `https://${raw}`);
    if (params.source.trim()) url.searchParams.set('utm_source', params.source.trim().toLowerCase().replace(/\s+/g, '_'));
    if (params.medium.trim()) url.searchParams.set('utm_medium', params.medium.trim().toLowerCase().replace(/\s+/g, '_'));
    if (params.campaign.trim()) url.searchParams.set('utm_campaign', params.campaign.trim().toLowerCase().replace(/\s+/g, '_'));
    return url.toString();
  } catch {
    return raw;
  }
}

export function computeSocialMetrics(posts: SocialPost[]): {
  totalPosts: number;
  scheduledCount: number;
  publishedCount: number;
  totalEngagements: number;
  totalClicks: number;
  totalLeads: number;
  engagementRateLabel: string;
} {
  let totalEngagements = 0;
  let totalClicks = 0;
  let totalLeads = 0;
  let scheduledCount = 0;
  let publishedCount = 0;

  for (const post of posts) {
    if (post.status === 'scheduled') scheduledCount += 1;
    if (post.status === 'published') publishedCount += 1;
    totalEngagements += (post.likes || 0) + (post.comments || 0) + (post.shares || 0);
    totalClicks += post.clicks || 0;
    totalLeads += post.leadsGenerated || 0;
  }

  const avgEngagement = publishedCount > 0 ? Math.round(totalEngagements / publishedCount) : 0;
  return {
    totalPosts: posts.length,
    scheduledCount,
    publishedCount,
    totalEngagements,
    totalClicks,
    totalLeads,
    engagementRateLabel: `${avgEngagement}/post`,
  };
}

// --- Odoo Employees Org Chart Helper ---

export interface OrgDepartmentGroup {
  department: string;
  members: TeamMember[];
  head: TeamMember | null;
}

export function buildOrgChartGroups(members: TeamMember[]): OrgDepartmentGroup[] {
  const active = members.filter((m) => m.active !== false);
  const byDept = new Map<string, TeamMember[]>();
  for (const m of active) {
    const dept = (m.department || 'General').trim() || 'General';
    byDept.set(dept, [...(byDept.get(dept) || []), m]);
  }
  return Array.from(byDept.entries())
    .map(([department, list]) => {
      const sorted = [...list].sort((a, b) => a.name.localeCompare(b.name));
      const head =
        sorted.find((m) => /head|lead|manager|director|founder|ceo|coo|vp/i.test(m.role || '')) ||
        sorted[0] ||
        null;
      return { department, members: sorted, head };
    })
    .sort((a, b) => b.members.length - a.members.length);
}
