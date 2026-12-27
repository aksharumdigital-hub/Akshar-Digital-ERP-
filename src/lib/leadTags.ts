import type { Lead, LeadStage, LeadTag, LeadTagColor } from '../types/crm';

export const MAX_LEAD_TAGS = 10;
export const MAX_TAG_LABEL_LENGTH = 28;
export const MAX_TAG_ID_LENGTH = 40;

export interface LeadTagColorStyle {
  id: LeadTagColor;
  label: string;
  dot: string;
  bg: string;
  text: string;
  border: string;
  swatchHex: string;
}

export const LEAD_TAG_COLORS: LeadTagColorStyle[] = [
  {
    id: 'amber',
    label: 'Amber',
    dot: 'bg-[#D97706]',
    bg: 'bg-[#FEF3C7]',
    text: 'text-[#92400E]',
    border: 'border-[#FCD34D]',
    swatchHex: '#F59E0B',
  },
  {
    id: 'blue',
    label: 'Blue',
    dot: 'bg-[#2563EB]',
    bg: 'bg-[#DBEAFE]',
    text: 'text-[#1E40AF]',
    border: 'border-[#93C5FD]',
    swatchHex: '#3B82F6',
  },
  {
    id: 'emerald',
    label: 'Emerald',
    dot: 'bg-[#059669]',
    bg: 'bg-[#D1FAE5]',
    text: 'text-[#065F46]',
    border: 'border-[#6EE7B7]',
    swatchHex: '#10B981',
  },
  {
    id: 'rose',
    label: 'Rose',
    dot: 'bg-[#E11D48]',
    bg: 'bg-[#FFE4E6]',
    text: 'text-[#9F1239]',
    border: 'border-[#FDA4AF]',
    swatchHex: '#F43F5E',
  },
  {
    id: 'violet',
    label: 'Violet',
    dot: 'bg-[#7C3AED]',
    bg: 'bg-[#EDE9FE]',
    text: 'text-[#5B21B6]',
    border: 'border-[#C4B5FD]',
    swatchHex: '#8B5CF6',
  },
  {
    id: 'cyan',
    label: 'Cyan',
    dot: 'bg-[#0891B2]',
    bg: 'bg-[#CFFAFE]',
    text: 'text-[#155E75]',
    border: 'border-[#67E8F9]',
    swatchHex: '#06B6D4',
  },
  {
    id: 'orange',
    label: 'Orange',
    dot: 'bg-[#EA580C]',
    bg: 'bg-[#FFEDD5]',
    text: 'text-[#9A3412]',
    border: 'border-[#FDBA74]',
    swatchHex: '#F97316',
  },
  {
    id: 'slate',
    label: 'Slate',
    dot: 'bg-[#475569]',
    bg: 'bg-[#F1F5F9]',
    text: 'text-[#334155]',
    border: 'border-[#CBD5E1]',
    swatchHex: '#64748B',
  },
];

const VALID_COLOR_SET = new Set<string>(LEAD_TAG_COLORS.map((c) => c.id));

export function getLeadTagColorStyle(color?: LeadTagColor | string): LeadTagColorStyle {
  return LEAD_TAG_COLORS.find((c) => c.id === color) ?? LEAD_TAG_COLORS[0];
}

export const DEFAULT_INDUSTRY_SERVICE_TAGS: LeadTag[] = [
  { id: 'medical-diagnostics', label: 'Medical & Diagnostics', color: 'cyan' },
  { id: 'industrial-mfg', label: 'Industrial Mfg', color: 'slate' },
  { id: 'textile-apparel', label: 'Textile & Apparel', color: 'rose' },
  { id: 'solar-energy', label: 'Solar & Energy', color: 'amber' },
  { id: 'distribution', label: 'Distribution', color: 'orange' },
  { id: 'lab-equipment', label: 'Lab Equipment', color: 'violet' },
  { id: 'digital-marketing', label: 'Digital Marketing', color: 'blue' },
  { id: 'branding-design', label: 'Branding & Design', color: 'emerald' },
];

export function normalizeLeadTagLabel(raw: string): string {
  return raw.replace(/\s+/g, ' ').trim().slice(0, MAX_TAG_LABEL_LENGTH);
}

export function makeLeadTagId(label: string): string {
  const slug = normalizeLeadTagLabel(label)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, MAX_TAG_ID_LENGTH);
  return slug || `tag-${Date.now().toString(36).slice(-6)}`;
}

export function sanitizeLeadTags(raw: unknown): LeadTag[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const out: LeadTag[] = [];
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const rec = item as Partial<LeadTag>;
    const label = typeof rec.label === 'string' ? normalizeLeadTagLabel(rec.label) : '';
    if (!label) continue;
    const rawId =
      typeof rec.id === 'string' && /^[a-zA-Z0-9_-]{1,40}$/.test(rec.id.trim())
        ? rec.id.trim()
        : makeLeadTagId(label);
    const dedupeKey = rawId.toLowerCase();
    if (seen.has(dedupeKey)) continue;
    const color: LeadTagColor =
      typeof rec.color === 'string' && VALID_COLOR_SET.has(rec.color)
        ? (rec.color as LeadTagColor)
        : 'amber';
    seen.add(dedupeKey);
    out.push({ id: rawId, label, color });
    if (out.length >= MAX_LEAD_TAGS) break;
  }
  return out;
}

export function toggleLeadTag(current: LeadTag[] | undefined, tag: LeadTag): LeadTag[] {
  const clean = sanitizeLeadTags(current);
  const exists = clean.some((t) => t.id === tag.id);
  if (exists) {
    return clean.filter((t) => t.id !== tag.id);
  }
  if (clean.length >= MAX_LEAD_TAGS) {
    return clean;
  }
  return [...clean, { id: tag.id, label: normalizeLeadTagLabel(tag.label), color: tag.color }];
}

export function collectUniqueLeadTags(leads: Pick<Lead, 'tags'>[]): LeadTag[] {
  const map = new Map<string, LeadTag>();
  for (const lead of leads) {
    for (const tag of sanitizeLeadTags(lead.tags)) {
      if (!map.has(tag.id)) {
        map.set(tag.id, tag);
      }
    }
  }
  return Array.from(map.values()).sort((a, b) => a.label.localeCompare(b.label));
}

export function leadMatchesTagFilter(lead: Pick<Lead, 'tags'>, tagIdFilter: string): boolean {
  if (!tagIdFilter || tagIdFilter === 'all') return true;
  if (tagIdFilter === 'untagged') return sanitizeLeadTags(lead.tags).length === 0;
  return sanitizeLeadTags(lead.tags).some((t) => t.id === tagIdFilter);
}

export function buildCustomTagCatalog(leads: Pick<Lead, 'tags'>[]): LeadTag[] {
  const map = new Map<string, LeadTag>();
  for (const preset of DEFAULT_INDUSTRY_SERVICE_TAGS) {
    map.set(preset.id, preset);
  }
  for (const existing of collectUniqueLeadTags(leads)) {
    map.set(existing.id, existing);
  }
  return Array.from(map.values());
}

export interface SwimlaneStageSummary {
  stage: LeadStage;
  count: number;
  totalValue: number;
  weightedValue: number;
}

export function computeSwimlaneMetrics(
  leads: Pick<Lead, 'stage' | 'expectedRevenue' | 'probability'>[],
  stage: LeadStage
): SwimlaneStageSummary {
  const items = leads.filter((l) => l.stage === stage);
  let totalValue = 0;
  let weightedValue = 0;
  for (const item of items) {
    const rev = Number.isFinite(item.expectedRevenue) ? Math.max(0, item.expectedRevenue) : 0;
    const prob = Number.isFinite(item.probability) ? Math.max(0, Math.min(100, item.probability)) : 0;
    totalValue += rev;
    weightedValue += (rev * prob) / 100;
  }
  return {
    stage,
    count: items.length,
    totalValue: Math.round(totalValue * 100) / 100,
    weightedValue: Math.round(weightedValue * 100) / 100,
  };
}

export function canDropLeadToStage(leadStage: LeadStage, targetStage: LeadStage): boolean {
  return leadStage !== targetStage;
}
