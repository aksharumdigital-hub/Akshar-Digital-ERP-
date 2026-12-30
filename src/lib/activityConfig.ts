export interface ActivityTypeConfig {
  id: string;
  label: string;
}

export interface ActivityTitleConfig {
  id: string;
  label: string;
  defaultTypeId: string;
}

export interface CrmActivityConfig {
  types: ActivityTypeConfig[];
  titles: ActivityTitleConfig[];
}

export const ACTIVITY_TYPE_ID_REGEX = /^[a-z0-9][a-z0-9_-]{0,47}$/;
export const MAX_ACTIVITY_TYPES = 60;
export const MAX_ACTIVITY_TITLES = 120;
export const MAX_ACTIVITY_TYPE_LABEL_LEN = 60;
export const MAX_ACTIVITY_TITLE_LABEL_LEN = 120;

export const DEFAULT_ACTIVITY_TYPES: ActivityTypeConfig[] = [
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

export const DEFAULT_ACTIVITY_TITLES: ActivityTitleConfig[] = [
  { id: 'data_gathering', label: 'Lead Data Gathering & Verification', defaultTypeId: 'task' },
  { id: 'outreach_whatsapp', label: 'Outreach on WhatsApp', defaultTypeId: 'whatsapp' },
  { id: 'outreach_instagram', label: 'Outreach on Instagram', defaultTypeId: 'instagram' },
  { id: 'outreach_facebook', label: 'Outreach on Facebook', defaultTypeId: 'facebook' },
  { id: 'outreach_mail', label: 'Outreach Mail', defaultTypeId: 'email' },
  { id: 'cold_call_1', label: '1st Attempt Cold Call', defaultTypeId: 'call' },
  { id: 'cold_call_2', label: '2nd Attempt Cold Call', defaultTypeId: 'call' },
  { id: 'cold_call_3', label: '3rd Attempt Cold Call', defaultTypeId: 'call' },
  { id: 'cold_call_4', label: '4th Attempt Cold Call', defaultTypeId: 'call' },
  { id: 'followup_whatsapp', label: 'Follow-Up On WhatsApp', defaultTypeId: 'whatsapp' },
  { id: 'followup_mail', label: 'Follow-Up On Mail', defaultTypeId: 'email' },
  { id: 'followup_call_1', label: '1st Follow-Up Call', defaultTypeId: 'call' },
  { id: 'followup_call_2', label: '2nd Follow-Up Call', defaultTypeId: 'call' },
  { id: 'followup_call_3', label: '3rd Follow-Up Call', defaultTypeId: 'call' },
  { id: 'followup_call_4', label: '4th Follow-Up Call', defaultTypeId: 'call' },
  { id: 'quick_pitch_meeting', label: 'Quick Pitch Meeting', defaultTypeId: 'meeting' },
  { id: 'create_pitch_deck', label: 'Create a Pitch Deck', defaultTypeId: 'pitch_deck' },
  { id: 'prepare_quote', label: 'Prepare a Quote', defaultTypeId: 'quote' },
  { id: 'followup_quote', label: 'Follow-Up On Quote', defaultTypeId: 'followup' },
  { id: 'negotiation_meeting', label: 'Negotiation Meeting', defaultTypeId: 'meeting' },
  {
    id: 'onboarding_formalities',
    label: 'Onboarding Formalities [Contract & Onboarding Mail]',
    defaultTypeId: 'email',
  },
  { id: 'invoice_payment', label: 'Prepare Invoice & Collect Payment', defaultTypeId: 'task' },
];

export const DEFAULT_CRM_ACTIVITY_CONFIG: CrmActivityConfig = {
  types: DEFAULT_ACTIVITY_TYPES,
  titles: DEFAULT_ACTIVITY_TITLES,
};

export function cloneDefaultActivityConfig(): CrmActivityConfig {
  return {
    types: DEFAULT_ACTIVITY_TYPES.map((t) => ({ ...t })),
    titles: DEFAULT_ACTIVITY_TITLES.map((t) => ({ ...t })),
  };
}

export function normalizeConfigLabel(raw: string, maxLen: number): string {
  return raw.replace(/\s+/g, ' ').trim().slice(0, maxLen);
}

export function isValidActivityTypeId(raw: string): boolean {
  return ACTIVITY_TYPE_ID_REGEX.test(raw);
}

export function slugifyActivityConfigId(label: string, fallbackPrefix = 'item'): string {
  const cleaned = label
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .replace(/_+/g, '_');
  const base = cleaned || fallbackPrefix;
  return base.slice(0, 42).replace(/_+$/g, '') || fallbackPrefix;
}

export function makeUniqueActivityConfigId(
  label: string,
  existingIds: Iterable<string>,
  fallbackPrefix = 'item'
): string {
  const used = new Set(Array.from(existingIds, (id) => id.toLowerCase()));
  const base = slugifyActivityConfigId(label, fallbackPrefix);
  if (!used.has(base) && isValidActivityTypeId(base)) return base;
  for (let i = 2; i < 1000; i += 1) {
    const suffix = `_${i}`;
    const candidate = `${base.slice(0, 48 - suffix.length)}${suffix}`;
    if (!used.has(candidate) && isValidActivityTypeId(candidate)) return candidate;
  }
  return `${fallbackPrefix}_${Date.now().toString(36).slice(-8)}`;
}

export function sanitizeActivityConfig(raw: unknown): CrmActivityConfig {
  if (!raw || typeof raw !== 'object') return cloneDefaultActivityConfig();
  const obj = raw as { types?: unknown; titles?: unknown };

  const types: ActivityTypeConfig[] = [];
  const seenTypeIds = new Set<string>();
  const seenTypeLabels = new Set<string>();

  if (Array.isArray(obj.types)) {
    for (const item of obj.types) {
      if (types.length >= MAX_ACTIVITY_TYPES) break;
      if (!item || typeof item !== 'object') continue;
      const entry = item as { id?: unknown; label?: unknown };
      const label =
        typeof entry.label === 'string'
          ? normalizeConfigLabel(entry.label, MAX_ACTIVITY_TYPE_LABEL_LEN)
          : '';
      if (!label) continue;
      const labelKey = label.toLowerCase();
      if (seenTypeLabels.has(labelKey)) continue;

      const rawId = typeof entry.id === 'string' ? entry.id.trim().toLowerCase() : '';
      const id =
        rawId && isValidActivityTypeId(rawId) && !seenTypeIds.has(rawId)
          ? rawId
          : makeUniqueActivityConfigId(label, seenTypeIds, 'type');

      seenTypeIds.add(id);
      seenTypeLabels.add(labelKey);
      types.push({ id, label });
    }
  }

  const finalTypes =
    types.length > 0 ? types : DEFAULT_ACTIVITY_TYPES.map((t) => ({ ...t }));
  const validTypeIdSet = new Set(finalTypes.map((t) => t.id));
  const fallbackTypeId = finalTypes[0]?.id ?? 'other';

  const titles: ActivityTitleConfig[] = [];
  const seenTitleIds = new Set<string>();
  const seenTitleLabels = new Set<string>();

  if (Array.isArray(obj.titles)) {
    for (const item of obj.titles) {
      if (titles.length >= MAX_ACTIVITY_TITLES) break;
      if (!item || typeof item !== 'object') continue;
      const entry = item as { id?: unknown; label?: unknown; defaultTypeId?: unknown };
      const label =
        typeof entry.label === 'string'
          ? normalizeConfigLabel(entry.label, MAX_ACTIVITY_TITLE_LABEL_LEN)
          : '';
      if (!label) continue;
      const labelKey = label.toLowerCase();
      if (seenTitleLabels.has(labelKey)) continue;

      const rawId = typeof entry.id === 'string' ? entry.id.trim().toLowerCase() : '';
      const id =
        rawId && isValidActivityTypeId(rawId) && !seenTitleIds.has(rawId)
          ? rawId
          : makeUniqueActivityConfigId(label, seenTitleIds, 'title');

      const rawDefaultType =
        typeof entry.defaultTypeId === 'string' ? entry.defaultTypeId.trim().toLowerCase() : '';
      const defaultTypeId = validTypeIdSet.has(rawDefaultType) ? rawDefaultType : fallbackTypeId;

      seenTitleIds.add(id);
      seenTitleLabels.add(labelKey);
      titles.push({ id, label, defaultTypeId });
    }
  } else {
    for (const def of DEFAULT_ACTIVITY_TITLES) {
      titles.push({
        id: def.id,
        label: def.label,
        defaultTypeId: validTypeIdSet.has(def.defaultTypeId) ? def.defaultTypeId : fallbackTypeId,
      });
    }
  }

  return { types: finalTypes, titles };
}

export type ActivityConfigResult =
  | { ok: true; config: CrmActivityConfig; createdId?: string }
  | { ok: false; error: string };

export function createActivityType(
  config: CrmActivityConfig,
  rawLabel: string
): ActivityConfigResult {
  const label = normalizeConfigLabel(rawLabel, MAX_ACTIVITY_TYPE_LABEL_LEN);
  if (!label) return { ok: false, error: 'Activity type name is required.' };
  if (config.types.length >= MAX_ACTIVITY_TYPES) {
    return { ok: false, error: `Maximum of ${MAX_ACTIVITY_TYPES} activity types reached.` };
  }
  if (config.types.some((t) => t.label.toLowerCase() === label.toLowerCase())) {
    return { ok: false, error: 'An activity type with this name already exists.' };
  }
  const id = makeUniqueActivityConfigId(
    label,
    config.types.map((t) => t.id),
    'type'
  );
  return {
    ok: true,
    createdId: id,
    config: {
      ...config,
      types: [...config.types, { id, label }],
    },
  };
}

export function updateActivityType(
  config: CrmActivityConfig,
  typeId: string,
  rawLabel: string
): ActivityConfigResult {
  const label = normalizeConfigLabel(rawLabel, MAX_ACTIVITY_TYPE_LABEL_LEN);
  if (!label) return { ok: false, error: 'Activity type name is required.' };
  const idx = config.types.findIndex((t) => t.id === typeId);
  if (idx === -1) return { ok: false, error: 'Activity type not found.' };
  if (config.types.some((t) => t.id !== typeId && t.label.toLowerCase() === label.toLowerCase())) {
    return { ok: false, error: 'Another activity type already uses this name.' };
  }
  const nextTypes = config.types.map((t) => (t.id === typeId ? { ...t, label } : t));
  return { ok: true, config: { ...config, types: nextTypes } };
}

export function deleteActivityType(
  config: CrmActivityConfig,
  typeId: string
): ActivityConfigResult {
  if (!config.types.some((t) => t.id === typeId)) {
    return { ok: false, error: 'Activity type not found.' };
  }
  if (config.types.length <= 1) {
    return { ok: false, error: 'At least one activity type is required.' };
  }
  const nextTypes = config.types.filter((t) => t.id !== typeId);
  const fallbackTypeId = nextTypes[0].id;
  const nextTitles = config.titles.map((title) =>
    title.defaultTypeId === typeId ? { ...title, defaultTypeId: fallbackTypeId } : title
  );
  return { ok: true, config: { types: nextTypes, titles: nextTitles } };
}

export function createActivityTitle(
  config: CrmActivityConfig,
  rawLabel: string,
  defaultTypeId?: string
): ActivityConfigResult {
  const label = normalizeConfigLabel(rawLabel, MAX_ACTIVITY_TITLE_LABEL_LEN);
  if (!label) return { ok: false, error: 'Activity title is required.' };
  if (config.titles.length >= MAX_ACTIVITY_TITLES) {
    return { ok: false, error: `Maximum of ${MAX_ACTIVITY_TITLES} activity titles reached.` };
  }
  if (config.titles.some((t) => t.label.toLowerCase() === label.toLowerCase())) {
    return { ok: false, error: 'An activity title with this name already exists.' };
  }
  const validTypeIds = new Set(config.types.map((t) => t.id));
  const resolvedTypeId =
    defaultTypeId && validTypeIds.has(defaultTypeId)
      ? defaultTypeId
      : (config.types[0]?.id ?? 'other');
  const id = makeUniqueActivityConfigId(
    label,
    config.titles.map((t) => t.id),
    'title'
  );
  return {
    ok: true,
    createdId: id,
    config: {
      ...config,
      titles: [...config.titles, { id, label, defaultTypeId: resolvedTypeId }],
    },
  };
}

export function updateActivityTitle(
  config: CrmActivityConfig,
  titleId: string,
  rawLabel: string,
  defaultTypeId?: string
): ActivityConfigResult {
  const label = normalizeConfigLabel(rawLabel, MAX_ACTIVITY_TITLE_LABEL_LEN);
  if (!label) return { ok: false, error: 'Activity title is required.' };
  const existing = config.titles.find((t) => t.id === titleId);
  if (!existing) return { ok: false, error: 'Activity title not found.' };
  if (
    config.titles.some((t) => t.id !== titleId && t.label.toLowerCase() === label.toLowerCase())
  ) {
    return { ok: false, error: 'Another activity title already uses this name.' };
  }
  const validTypeIds = new Set(config.types.map((t) => t.id));
  const resolvedTypeId =
    defaultTypeId && validTypeIds.has(defaultTypeId)
      ? defaultTypeId
      : validTypeIds.has(existing.defaultTypeId)
        ? existing.defaultTypeId
        : (config.types[0]?.id ?? 'other');
  const nextTitles = config.titles.map((t) =>
    t.id === titleId ? { ...t, label, defaultTypeId: resolvedTypeId } : t
  );
  return { ok: true, config: { ...config, titles: nextTitles } };
}

export function deleteActivityTitle(
  config: CrmActivityConfig,
  titleId: string
): ActivityConfigResult {
  if (!config.titles.some((t) => t.id === titleId)) {
    return { ok: false, error: 'Activity title not found.' };
  }
  return {
    ok: true,
    config: {
      ...config,
      titles: config.titles.filter((t) => t.id !== titleId),
    },
  };
}

export function formatFallbackActivityTypeLabel(typeId: string): string {
  const trimmed = (typeId || '').trim();
  if (!trimmed) return 'Other';
  return trimmed
    .replace(/[_-]+/g, ' ')
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

export function resolveActivityTypeLabel(
  typeId: string,
  configuredTypes: ActivityTypeConfig[]
): string {
  const found = configuredTypes.find((t) => t.id === typeId);
  if (found) return found.label;
  const builtIn = DEFAULT_ACTIVITY_TYPES.find((t) => t.id === typeId);
  if (builtIn) return builtIn.label;
  return formatFallbackActivityTypeLabel(typeId);
}

export function mergeActivityTypeOptions(
  configuredTypes: ActivityTypeConfig[],
  extraTypeIds: Iterable<string>
): ActivityTypeConfig[] {
  const map = new Map<string, ActivityTypeConfig>();
  for (const t of configuredTypes) {
    if (t.id) map.set(t.id, t);
  }
  for (const rawId of extraTypeIds) {
    const id = (rawId || '').trim();
    if (id && !map.has(id)) {
      map.set(id, { id, label: resolveActivityTypeLabel(id, configuredTypes) });
    }
  }
  return Array.from(map.values());
}

export function findActivityTitleMatch(
  titles: ActivityTitleConfig[],
  label: string
): ActivityTitleConfig | null {
  const clean = normalizeConfigLabel(label, MAX_ACTIVITY_TITLE_LABEL_LEN).toLowerCase();
  if (!clean) return null;
  return titles.find((t) => t.label.toLowerCase() === clean) ?? null;
}
