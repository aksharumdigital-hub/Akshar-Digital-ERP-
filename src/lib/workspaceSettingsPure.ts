import type { CurrencyCode, OrderLineItem } from '../types/crm';

export type WorkspaceSettingKey =
  | 'crm_rules'
  | 'crm_lost_reasons'
  | 'crm_activity_config'
  | 'hr_skills'
  | 'hr_onboarding'
  | 'project_rates'
  | 'sales_templates'
  | 'sales_pdf_terms'
  | 'social_posts'
  | 'social_accounts'
  | 'erp_creative_proofs'
  | 'erp_contracts'
  | 'erp_retainers'
  | 'erp_audit_log'
  | 'erp_integrations';

export interface ProjectRatesConfig {
  defaultRate: number;
  byProject: Record<string, number>;
  byRole: Record<string, number>;
}

export interface QuotationTemplate {
  id: string;
  name: string;
  currency: CurrencyCode;
  discountPercent: number;
  taxPercent: number;
  lineItems: OrderLineItem[];
  notes: string;
}

export interface SalesPdfTermsConfig {
  legalName: string;
  gstin: string;
  address: string;
  phone: string;
  email: string;
  paymentDays: number;
  termsText: string;
  bankDetails: string;
  footerNote: string;
}

export const DEFAULT_PROJECT_RATES: ProjectRatesConfig = {
  defaultRate: 1200,
  byProject: {},
  byRole: {},
};

export const DEFAULT_SALES_PDF_TERMS: SalesPdfTermsConfig = {
  legalName: 'Akshar Group of Companies',
  gstin: '24AAAAA0000A1Z5',
  address: 'Surat, Gujarat, India',
  phone: '',
  email: 'aksharumdigital@gmail.com',
  paymentDays: 14,
  termsText:
    'Payment due within 14 days of invoice date unless agreed otherwise. Late payments may incur applicable interest charges.',
  bankDetails: '',
  footerNote: 'Thank you for your business.',
};

export const MAX_SETTING_PAYLOAD_CHARS = 120_000;

export function resolveProjectHourlyRate(
  projectId: string,
  config?: Partial<ProjectRatesConfig> | null
): number {
  const custom = config?.byProject?.[projectId];
  if (typeof custom === 'number' && Number.isFinite(custom) && custom >= 0) {
    return custom;
  }
  const fallback = config?.defaultRate;
  if (typeof fallback === 'number' && Number.isFinite(fallback) && fallback >= 0) {
    return fallback;
  }
  return DEFAULT_PROJECT_RATES.defaultRate;
}

export function sanitizeProjectRatesConfig(raw: unknown): ProjectRatesConfig {
  if (!raw || typeof raw !== 'object') {
    return { ...DEFAULT_PROJECT_RATES, byProject: {}, byRole: {} };
  }
  const obj = raw as Partial<ProjectRatesConfig>;
  const clampRate = (v: unknown, fb: number) =>
    typeof v === 'number' && Number.isFinite(v) && v >= 0 && v <= 1_000_000 ? Math.round(v) : fb;
  const byProject: Record<string, number> = {};
  if (obj.byProject && typeof obj.byProject === 'object') {
    for (const [k, v] of Object.entries(obj.byProject)) {
      if (k && k.length <= 128) byProject[k] = clampRate(v, 0);
    }
  }
  const byRole: Record<string, number> = {};
  if (obj.byRole && typeof obj.byRole === 'object') {
    for (const [k, v] of Object.entries(obj.byRole)) {
      if (k && k.length <= 64) byRole[k] = clampRate(v, 0);
    }
  }
  return {
    defaultRate: clampRate(obj.defaultRate, DEFAULT_PROJECT_RATES.defaultRate),
    byProject,
    byRole,
  };
}

export function sanitizeQuotationTemplate(raw: Partial<QuotationTemplate>): QuotationTemplate | null {
  const name = (typeof raw.name === 'string' ? raw.name.trim() : '').slice(0, 80);
  if (!name) return null;
  const validCurrencies: CurrencyCode[] = ['INR', 'USD', 'EUR', 'GBP'];
  const currency: CurrencyCode = validCurrencies.includes(raw.currency as CurrencyCode)
    ? (raw.currency as CurrencyCode)
    : 'INR';
  const lines = Array.isArray(raw.lineItems)
    ? raw.lineItems
        .filter((l) => l && typeof l.description === 'string' && l.description.trim())
        .slice(0, 20)
        .map((l, idx) => ({
          id: typeof l.id === 'string' && l.id.trim() ? l.id.trim().slice(0, 64) : `tpl-ln-${idx + 1}`,
          description: l.description.trim().slice(0, 200),
          quantity: Number.isFinite(l.quantity) && l.quantity > 0 ? Math.min(100_000, l.quantity) : 1,
          unitPrice: Number.isFinite(l.unitPrice) && l.unitPrice >= 0 ? Math.min(100_000_000, l.unitPrice) : 0,
        }))
    : [];
  if (lines.length === 0) return null;
  return {
    id: typeof raw.id === 'string' && raw.id.trim() ? raw.id.trim().slice(0, 64) : `qtpl_${Date.now()}`,
    name,
    currency,
    discountPercent:
      typeof raw.discountPercent === 'number' && Number.isFinite(raw.discountPercent)
        ? Math.max(0, Math.min(100, raw.discountPercent))
        : 0,
    taxPercent:
      typeof raw.taxPercent === 'number' && Number.isFinite(raw.taxPercent)
        ? Math.max(0, Math.min(50, raw.taxPercent))
        : 18,
    lineItems: lines,
    notes: (typeof raw.notes === 'string' ? raw.notes.trim() : '').slice(0, 1200),
  };
}

export function sanitizeSalesPdfTerms(raw: unknown): SalesPdfTermsConfig {
  if (!raw || typeof raw !== 'object') return { ...DEFAULT_SALES_PDF_TERMS };
  const obj = raw as Partial<SalesPdfTermsConfig>;
  return {
    legalName: (typeof obj.legalName === 'string' && obj.legalName.trim()
      ? obj.legalName.trim()
      : DEFAULT_SALES_PDF_TERMS.legalName
    ).slice(0, 140),
    gstin: (typeof obj.gstin === 'string' && obj.gstin.trim()
      ? obj.gstin.trim().toUpperCase()
      : DEFAULT_SALES_PDF_TERMS.gstin
    ).slice(0, 32),
    address: (typeof obj.address === 'string' ? obj.address.trim() : DEFAULT_SALES_PDF_TERMS.address).slice(0, 260),
    phone: (typeof obj.phone === 'string' ? obj.phone.trim() : '').slice(0, 40),
    email: (typeof obj.email === 'string' && obj.email.trim()
      ? obj.email.trim()
      : DEFAULT_SALES_PDF_TERMS.email
    ).slice(0, 160),
    paymentDays:
      typeof obj.paymentDays === 'number' && Number.isFinite(obj.paymentDays)
        ? Math.max(0, Math.min(365, Math.round(obj.paymentDays)))
        : DEFAULT_SALES_PDF_TERMS.paymentDays,
    termsText: (typeof obj.termsText === 'string'
      ? obj.termsText.trim()
      : DEFAULT_SALES_PDF_TERMS.termsText
    ).slice(0, 1200),
    bankDetails: (typeof obj.bankDetails === 'string' ? obj.bankDetails.trim() : '').slice(0, 600),
    footerNote: (typeof obj.footerNote === 'string'
      ? obj.footerNote.trim()
      : DEFAULT_SALES_PDF_TERMS.footerNote
    ).slice(0, 240),
  };
}
