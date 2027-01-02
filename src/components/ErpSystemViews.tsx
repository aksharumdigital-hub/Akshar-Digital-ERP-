import { useMemo, useState, type FormEvent } from 'react';
import {
  Check,
  Code2,
  Copy,
  Download,
  Eye,
  Search,
  ShieldCheck,
  Webhook,
  X,
} from 'lucide-react';
import { CrmSettingsView } from './CrmSettingsView';
import type { ConfirmDialogState } from './ConfirmModal';
import type { CrmActivityConfig } from '../lib/activityConfig';
import { toTimestampMs } from '../lib/domain';
import {
  buildAuditLogCsv,
  ERP_ROLES,
  getErpRoleMeta,
  runGlobalErpSearch,
  triggerCsvDownload,
  type ErpAuditEntry,
  type ErpIntegrationConfig,
  type ErpRoleId,
  type ErpSectionId,
} from '../lib/erpCore';
import type {
  AgencyTask,
  Client,
  CrmHistoryEntry,
  Invoice,
  Lead,
  LeadActivityItem,
  Project,
  SalesOrder,
  TeamMember,
} from '../types/crm';

// ============================================================
// 1. GLOBAL SEARCH MODAL (Cmd+K / Ctrl+K)
// ============================================================

interface GlobalSearchModalProps {
  open: boolean;
  onClose: () => void;
  onNavigate: (section: ErpSectionId) => void;
  allowedSections: ErpSectionId[];
  leads: Lead[];
  clients: Client[];
  projects: Project[];
  tasks: AgencyTask[];
  invoices: Invoice[];
  salesOrders: SalesOrder[];
  teamMembers: TeamMember[];
}

export function GlobalSearchModal({
  open,
  onClose,
  onNavigate,
  allowedSections,
  leads,
  clients,
  projects,
  tasks,
  invoices,
  salesOrders,
  teamMembers,
}: GlobalSearchModalProps) {
  const [query, setQuery] = useState('');

  const results = useMemo(
    () =>
      runGlobalErpSearch(
        query,
        { leads, clients, projects, tasks, invoices, salesOrders, teamMembers },
        allowedSections
      ),
    [query, leads, clients, projects, tasks, invoices, salesOrders, teamMembers, allowedSections]
  );

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/45 flex items-start justify-center pt-[12vh] p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Global ERP search"
    >
      <div
        className="w-full max-w-xl bg-white border border-[#E5E5E2] rounded-xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-2.5 px-4 py-3 border-b border-[#E5E5E2]">
          <Search className="w-4 h-4 text-[#737373] shrink-0" />
          <input
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search leads, clients, projects, tasks, proposals, invoices, team..."
            className="flex-1 text-sm text-[#0A0A0A] placeholder:text-[#A3A3A3] focus:outline-none"
          />
          <button
            type="button"
            onClick={onClose}
            aria-label="Close search"
            className="text-[#737373] hover:text-[#0A0A0A]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="max-h-[360px] overflow-y-auto divide-y divide-[#F0F0EC]">
          {!query.trim() ? (
            <div className="p-6 text-center text-xs text-[#737373]">
              Start typing to search across every ERP module permitted for your role.
            </div>
          ) : results.length === 0 ? (
            <div className="p-6 text-center text-xs text-[#737373]">
              No matching records found for &ldquo;{query}&rdquo;.
            </div>
          ) : (
            results.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  onNavigate(item.section);
                  setQuery('');
                  onClose();
                }}
                className="w-full px-4 py-3 text-left flex items-center justify-between gap-3 hover:bg-[#FAF9F6] transition-colors"
              >
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-[#0A0A0A] truncate">{item.title}</p>
                  <p className="text-[11px] text-[#737373] truncate mt-0.5">{item.subtitle}</p>
                </div>
                <span className="font-mono text-[10px] uppercase tracking-[0.1em] text-[#525252] shrink-0">
                  {item.type}
                </span>
              </button>
            ))
          )}
        </div>
      </div>
    </div>
  );
}

// ============================================================
// 2. UNIFIED ACTIVITY AUDIT LOGS
// ============================================================

interface AuditLogsViewProps {
  erpAuditLog: ErpAuditEntry[];
  crmHistory: CrmHistoryEntry[];
}

export function AuditLogsView({ erpAuditLog, crmHistory }: AuditLogsViewProps) {
  const [moduleFilter, setModuleFilter] = useState<'all' | ErpAuditEntry['module']>('all');
  const [search, setSearch] = useState('');

  const combined = useMemo<ErpAuditEntry[]>(() => {
    const mappedCrm: ErpAuditEntry[] = crmHistory.map((h) => ({
      id: `crm_${h.id}`,
      module: 'crm',
      action: h.action,
      summary: `${h.entityLabel}: ${h.summary}`,
      actorName: h.actorName || 'CRM User',
      actorRole: 'account_manager',
      timestampIso: new Date(toTimestampMs(h.createdAt) || Date.now()).toISOString(),
    }));
    return [...erpAuditLog, ...mappedCrm].sort((a, b) =>
      b.timestampIso.localeCompare(a.timestampIso)
    );
  }, [erpAuditLog, crmHistory]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return combined.filter((entry) => {
      if (moduleFilter !== 'all' && entry.module !== moduleFilter) return false;
      if (q && !`${entry.summary} ${entry.actorName} ${entry.action}`.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [combined, moduleFilter, search]);

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <p className="text-[11px] font-mono uppercase tracking-[0.14em] text-[#737373]">
            Governance &amp; Traceability
          </p>
          <h1 className="font-display text-2xl font-bold tracking-tight text-[#0A0A0A] mt-0.5">
            Activity Audit Logs
          </h1>
        </div>
        <button
          type="button"
          onClick={() =>
            triggerCsvDownload(
              `akshar-audit-log-${new Date().toISOString().slice(0, 10)}.csv`,
              buildAuditLogCsv(filtered)
            )
          }
          disabled={filtered.length === 0}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-[#FECD04] hover:bg-[#E5B800] text-xs font-semibold text-[#0A0A0A] disabled:opacity-50"
        >
          <Download className="w-3.5 h-3.5" />
          Export CSV
        </button>
      </div>

      <div className="flex flex-col sm:flex-row gap-2">
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Filter by user, action, or summary..."
          className="flex-1 px-3 py-2 text-xs bg-white border border-[#E5E5E2] rounded-md focus:outline-none focus:ring-2 focus:ring-[#FECD04]/50"
        />
        <select
          value={moduleFilter}
          onChange={(e) => setModuleFilter(e.target.value as 'all' | ErpAuditEntry['module'])}
          className="px-3 py-2 text-xs font-mono bg-white border border-[#E5E5E2] rounded-md"
        >
          <option value="all">All modules</option>
          <option value="crm">CRM</option>
          <option value="projects">Projects &amp; Creative</option>
          <option value="portal">Client Portal</option>
          <option value="finance">Finance &amp; GST</option>
          <option value="workforce">HR &amp; Payroll</option>
          <option value="system">System &amp; API</option>
        </select>
      </div>

      <div className="bg-white border border-[#E5E5E2] rounded-xl overflow-x-auto">
        <table className="w-full text-left border-collapse min-w-[700px]">
          <thead>
            <tr className="border-b border-[#E5E5E2] text-[10px] font-mono uppercase tracking-[0.12em] text-[#737373]">
              <th className="py-3 px-4">Timestamp</th>
              <th className="py-3 px-4">Module</th>
              <th className="py-3 px-4">Action</th>
              <th className="py-3 px-4">Actor</th>
              <th className="py-3 px-4">Summary</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#F0F0EC] text-xs">
            {filtered.length === 0 ? (
              <tr>
                <td colSpan={5} className="py-10 text-center text-[#737373]">
                  No audit events match this filter yet.
                </td>
              </tr>
            ) : (
              filtered.slice(0, 120).map((entry) => (
                <tr key={entry.id} className="hover:bg-[#FAF9F6]">
                  <td className="py-3 px-4 font-mono text-[11px] text-[#525252] whitespace-nowrap">
                    {entry.timestampIso.slice(0, 19).replace('T', ' ')}
                  </td>
                  <td className="py-3 px-4 font-mono text-[10px] uppercase tracking-[0.08em] text-[#0A0A0A]">
                    {entry.module}
                  </td>
                  <td className="py-3 px-4 font-mono text-[11px] text-[#525252]">
                    {entry.action.replace(/_/g, ' ')}
                  </td>
                  <td className="py-3 px-4 text-[#0A0A0A] whitespace-nowrap">
                    {entry.actorName}
                    <span className="block text-[10px] text-[#737373]">
                      {getErpRoleMeta(entry.actorRole).shortLabel}
                    </span>
                  </td>
                  <td className="py-3 px-4 text-[#525252]">{entry.summary}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

// ============================================================
// 3. SYSTEM SETTINGS: CRM CONFIG, 7-ROLE RBAC & API READINESS
// ============================================================

type SettingsTab = 'activity_config' | 'rbac' | 'integrations';

interface ErpSettingsViewProps {
  activityConfig: CrmActivityConfig;
  activities: LeadActivityItem[];
  leads: Lead[];
  activityConfigSaving: boolean;
  onSaveActivityConfig: (next: CrmActivityConfig, message: string) => Promise<void>;
  lostReasons: string[];
  lostReasonsSaving: boolean;
  onSaveLostReasons: (next: string[], message: string) => Promise<void>;
  initialCrmTab?: 'titles' | 'types' | 'lost_reasons';
  onRequestConfirm: (dialog: ConfirmDialogState) => void;
  isPrimaryAdmin: boolean;
  actualRole: ErpRoleId;
  previewRole: ErpRoleId | null;
  onPreviewRoleChange: (role: ErpRoleId | null) => void;
  integrations: ErpIntegrationConfig;
  onSaveIntegrations: (next: ErpIntegrationConfig) => Promise<void>;
}

const API_CATALOG = [
  { method: 'GET', path: '/api/v1/leads', scope: 'crm:read', desc: 'List leads & opportunities with unit filter' },
  { method: 'POST', path: '/api/v1/proposals', scope: 'proposals:write', desc: 'Create multi-currency GST quotation' },
  { method: 'GET', path: '/api/v1/projects/:id/proofs', scope: 'projects:read', desc: 'Fetch versioned creative proofs & feedback' },
  { method: 'POST', path: '/api/v1/invoices/retainer-run', scope: 'finance:write', desc: 'Generate recurring GST retainer invoices' },
  { method: 'GET', path: '/api/v1/analytics/pnl', scope: 'bi:read', desc: 'Real-time client & project P&L aggregation' },
  { method: 'POST', path: '/api/v1/webhooks/erp', scope: 'webhooks:emit', desc: 'Push Slack, WhatsApp & email event payloads' },
];

const GRAPHQL_SCHEMA_SAMPLE = `type Query {
  erpKpis(unit: BusinessUnit): ExecutiveKpis!
  clients(status: ClientStatus): [Client!]!
  projects(unit: BusinessUnit): [Project!]!
  invoices(overdueOnly: Boolean): [Invoice!]!
  profitLoss(mode: PnlMode!): [ProfitLossRow!]!
}

type Mutation {
  approveCreativeProof(proofId: ID!): CreativeProof!
  requestProofRevision(proofId: ID!, feedback: String!): CreativeProof!
  generateRetainerInvoice(retainerId: ID!): Invoice!
}`;

export function ErpSettingsView({
  activityConfig,
  activities,
  leads,
  activityConfigSaving,
  onSaveActivityConfig,
  lostReasons,
  lostReasonsSaving,
  onSaveLostReasons,
  initialCrmTab = 'titles',
  onRequestConfirm,
  isPrimaryAdmin,
  actualRole,
  previewRole,
  onPreviewRoleChange,
  integrations,
  onSaveIntegrations,
}: ErpSettingsViewProps) {
  const [tab, setTab] = useState<SettingsTab>('activity_config');
  const [draft, setDraft] = useState<ErpIntegrationConfig>(integrations);
  const [savingInt, setSavingInt] = useState(false);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const handleSaveInt = async (e: FormEvent) => {
    e.preventDefault();
    setSavingInt(true);
    try {
      await onSaveIntegrations(draft);
    } finally {
      setSavingInt(false);
    }
  };

  const copySnippet = (key: string, text: string) => {
    if (navigator.clipboard) {
      void navigator.clipboard.writeText(text);
      setCopiedKey(key);
      window.setTimeout(() => setCopiedKey(null), 1800);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <p className="text-[11px] font-mono uppercase tracking-[0.14em] text-[#737373]">
            System Administration
          </p>
          <h1 className="font-display text-2xl font-bold tracking-tight text-[#0A0A0A] mt-0.5">
            Settings, RBAC &amp; API Readiness
          </h1>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setTab('activity_config')}
            className={`px-3 py-1.5 rounded-md text-xs font-semibold ${
              tab === 'activity_config'
                ? 'bg-[#0A0A0A] text-[#FECD04]'
                : 'bg-white border border-[#E5E5E2] text-[#525252]'
            }`}
          >
            CRM Configuration
          </button>
          <button
            type="button"
            onClick={() => setTab('rbac')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold ${
              tab === 'rbac'
                ? 'bg-[#0A0A0A] text-[#FECD04]'
                : 'bg-white border border-[#E5E5E2] text-[#525252]'
            }`}
          >
            <ShieldCheck className="w-3.5 h-3.5" />
            Roles &amp; RBAC
          </button>
          <button
            type="button"
            onClick={() => {
              setDraft(integrations);
              setTab('integrations');
            }}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold ${
              tab === 'integrations'
                ? 'bg-[#0A0A0A] text-[#FECD04]'
                : 'bg-white border border-[#E5E5E2] text-[#525252]'
            }`}
          >
            <Webhook className="w-3.5 h-3.5" />
            Integrations &amp; API
          </button>
        </div>
      </div>

      {tab === 'activity_config' && (
        <CrmSettingsView
          key={initialCrmTab}
          config={activityConfig}
          activities={activities}
          leads={leads}
          lostReasons={lostReasons}
          lostReasonsSaving={lostReasonsSaving}
          onSaveLostReasons={onSaveLostReasons}
          saving={activityConfigSaving}
          onSaveConfig={onSaveActivityConfig}
          onRequestConfirm={onRequestConfirm}
          initialTab={initialCrmTab}
        />
      )}

      {tab === 'rbac' && (
        <div className="space-y-4">
          {isPrimaryAdmin && (
            <div className="bg-white border border-[#E5E5E2] rounded-xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <p className="font-display text-sm font-semibold text-[#0A0A0A] flex items-center gap-2">
                  <Eye className="w-4 h-4" />
                  Live Role Preview Switcher
                </p>
                <p className="text-xs text-[#737373] mt-0.5">
                  Preview navigation and module gating as any of the 7 agency roles. Your real role remains{' '}
                  <strong>{getErpRoleMeta(actualRole).label}</strong>.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <select
                  value={previewRole ?? ''}
                  onChange={(e) =>
                    onPreviewRoleChange((e.target.value || null) as ErpRoleId | null)
                  }
                  className="px-3 py-2 text-xs font-semibold border border-[#E5E5E2] rounded-md bg-[#F7F7F5]"
                >
                  <option value="">Default (Super Admin)</option>
                  {ERP_ROLES.map((r) => (
                    <option key={r.id} value={r.id}>
                      Preview as {r.label}
                    </option>
                  ))}
                </select>
                {previewRole && (
                  <button
                    type="button"
                    onClick={() => onPreviewRoleChange(null)}
                    className="px-3 py-2 rounded-md border border-[#E5E5E2] text-xs font-semibold text-[#0A0A0A] hover:bg-[#F7F7F5]"
                  >
                    Reset
                  </button>
                )}
              </div>
            </div>
          )}

          <div className="bg-white border border-[#E5E5E2] rounded-xl overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[760px]">
              <thead>
                <tr className="border-b border-[#E5E5E2] text-[10px] font-mono uppercase tracking-[0.12em] text-[#737373]">
                  <th className="py-3 px-4">Role</th>
                  <th className="py-3 px-4">Scope Description</th>
                  <th className="py-3 px-4">Permitted Modules</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F0F0EC] text-xs">
                {ERP_ROLES.map((role) => (
                  <tr key={role.id} className="hover:bg-[#FAF9F6]">
                    <td className="py-3.5 px-4 font-display font-semibold text-[#0A0A0A] whitespace-nowrap">
                      {role.label}
                    </td>
                    <td className="py-3.5 px-4 text-[#525252] max-w-sm">{role.description}</td>
                    <td className="py-3.5 px-4 font-mono text-[11px] text-[#0A0A0A]">
                      {role.allowedSections.map((s) => s.replace('_', ' ')).join(' · ')}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'integrations' && (
        <div className="space-y-6">
          <form
            onSubmit={handleSaveInt}
            className="bg-white border border-[#E5E5E2] rounded-xl p-4 sm:p-6 space-y-5"
          >
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-[#F0F0EC] pb-3">
              <div>
                <h2 className="font-display text-sm font-semibold text-[#0A0A0A]">
                  Third-Party Connectors
                </h2>
                <p className="text-xs text-[#737373] mt-0.5">
                  Configure provider routing and webhook destinations. Secrets stay server-side in environment variables.
                </p>
              </div>
              <button
                type="submit"
                disabled={savingInt}
                className="px-4 py-2 rounded-md bg-[#0A0A0A] text-[#FECD04] text-xs font-semibold hover:bg-[#262626] disabled:opacity-50"
              >
                {savingInt ? 'Saving...' : 'Save Configuration'}
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
              <div className="border border-[#E5E5E2] rounded-lg p-4 space-y-2.5">
                <label className="flex items-center justify-between font-semibold text-[#0A0A0A]">
                  <span>Email Notifications</span>
                  <input
                    type="checkbox"
                    checked={draft.emailEnabled}
                    onChange={(e) => setDraft({ ...draft, emailEnabled: e.target.checked })}
                  />
                </label>
                <select
                  value={draft.emailProvider}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      emailProvider: e.target.value as ErpIntegrationConfig['emailProvider'],
                    })
                  }
                  className="w-full px-3 py-2 border border-[#E5E5E2] rounded-md bg-[#F7F7F5]"
                >
                  <option value="gmail">Gmail / Workspace Mail</option>
                  <option value="resend">Resend Transactional API</option>
                  <option value="smtp">Custom SMTP Relay</option>
                </select>
              </div>

              <div className="border border-[#E5E5E2] rounded-lg p-4 space-y-2.5">
                <label className="flex items-center justify-between font-semibold text-[#0A0A0A]">
                  <span>Slack Event Alerts</span>
                  <input
                    type="checkbox"
                    checked={draft.slackEnabled}
                    onChange={(e) => setDraft({ ...draft, slackEnabled: e.target.checked })}
                  />
                </label>
                <input
                  value={draft.slackWebhookUrl}
                  onChange={(e) => setDraft({ ...draft, slackWebhookUrl: e.target.value })}
                  placeholder="https://hooks.slack.com/services/..."
                  className="w-full px-3 py-2 font-mono border border-[#E5E5E2] rounded-md bg-[#F7F7F5]"
                />
              </div>

              <div className="border border-[#E5E5E2] rounded-lg p-4 space-y-2.5">
                <label className="flex items-center justify-between font-semibold text-[#0A0A0A]">
                  <span>WhatsApp Business Updates</span>
                  <input
                    type="checkbox"
                    checked={draft.whatsappEnabled}
                    onChange={(e) => setDraft({ ...draft, whatsappEnabled: e.target.checked })}
                  />
                </label>
                <input
                  value={draft.whatsappBusinessNumber}
                  onChange={(e) =>
                    setDraft({ ...draft, whatsappBusinessNumber: e.target.value })
                  }
                  placeholder="+91 98XXX XXXXX"
                  className="w-full px-3 py-2 font-mono border border-[#E5E5E2] rounded-md bg-[#F7F7F5]"
                />
              </div>

              <div className="border border-[#E5E5E2] rounded-lg p-4 space-y-2.5">
                <label className="flex items-center justify-between font-semibold text-[#0A0A0A]">
                  <span>Payment Gateway</span>
                  <input
                    type="checkbox"
                    checked={draft.paymentEnabled}
                    onChange={(e) => setDraft({ ...draft, paymentEnabled: e.target.checked })}
                  />
                </label>
                <select
                  value={draft.paymentGateway}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      paymentGateway: e.target.value as ErpIntegrationConfig['paymentGateway'],
                    })
                  }
                  className="w-full px-3 py-2 border border-[#E5E5E2] rounded-md bg-[#F7F7F5]"
                >
                  <option value="razorpay">Razorpay (INR / UPI / Cards)</option>
                  <option value="stripe">Stripe (Global Multi-Currency)</option>
                  <option value="manual">Manual Bank / NEFT / RTGS</option>
                </select>
              </div>

              <div className="border border-[#E5E5E2] rounded-lg p-4 space-y-2.5 md:col-span-2">
                <label className="flex items-center justify-between font-semibold text-[#0A0A0A]">
                  <span>Cloud Asset Storage</span>
                  <input
                    type="checkbox"
                    checked={draft.storageEnabled}
                    onChange={(e) => setDraft({ ...draft, storageEnabled: e.target.checked })}
                  />
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <select
                    value={draft.cloudStorage}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        cloudStorage: e.target.value as ErpIntegrationConfig['cloudStorage'],
                      })
                    }
                    className="px-3 py-2 border border-[#E5E5E2] rounded-md bg-[#F7F7F5]"
                  >
                    <option value="google_drive">Google Drive</option>
                    <option value="s3">AWS S3</option>
                    <option value="gcs">Google Cloud Storage</option>
                  </select>
                  <input
                    value={draft.restWebhookEndpoint}
                    onChange={(e) =>
                      setDraft({ ...draft, restWebhookEndpoint: e.target.value })
                    }
                    placeholder="/api/v1/webhooks/erp"
                    className="px-3 py-2 font-mono border border-[#E5E5E2] rounded-md bg-[#F7F7F5]"
                  />
                  <input
                    value={draft.graphqlEndpoint}
                    onChange={(e) => setDraft({ ...draft, graphqlEndpoint: e.target.value })}
                    placeholder="/api/graphql"
                    className="px-3 py-2 font-mono border border-[#E5E5E2] rounded-md bg-[#F7F7F5]"
                  />
                </div>
              </div>
            </div>
          </form>

          {/* REST & GraphQL Readiness Reference */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="bg-white border border-[#E5E5E2] rounded-xl p-4 sm:p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="font-display text-sm font-semibold text-[#0A0A0A] flex items-center gap-2">
                  <Code2 className="w-4 h-4" />
                  REST API Contract (v1)
                </h3>
                <button
                  type="button"
                  onClick={() =>
                    copySnippet(
                      'rest',
                      API_CATALOG.map((a) => `${a.method} ${a.path} — ${a.desc}`).join('\n')
                    )
                  }
                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#525252] hover:text-[#0A0A0A]"
                >
                  {copiedKey === 'rest' ? <Check className="w-3.5 h-3.5 text-[#15803D]" /> : <Copy className="w-3.5 h-3.5" />}
                  {copiedKey === 'rest' ? 'Copied' : 'Copy'}
                </button>
              </div>
              <div className="divide-y divide-[#F0F0EC] text-xs">
                {API_CATALOG.map((ep) => (
                  <div key={ep.path} className="py-2.5 flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <span className="font-mono font-bold text-[#0A0A0A] mr-2">{ep.method}</span>
                      <span className="font-mono text-[#0A0A0A]">{ep.path}</span>
                      <p className="text-[11px] text-[#737373] mt-0.5">{ep.desc}</p>
                    </div>
                    <span className="font-mono text-[10px] text-[#525252] shrink-0">
                      {ep.scope}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <div className="bg-white border border-[#E5E5E2] rounded-xl p-4 sm:p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="font-display text-sm font-semibold text-[#0A0A0A]">
                  GraphQL Schema Readiness
                </h3>
                <button
                  type="button"
                  onClick={() => copySnippet('gql', GRAPHQL_SCHEMA_SAMPLE)}
                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#525252] hover:text-[#0A0A0A]"
                >
                  {copiedKey === 'gql' ? <Check className="w-3.5 h-3.5 text-[#15803D]" /> : <Copy className="w-3.5 h-3.5" />}
                  {copiedKey === 'gql' ? 'Copied' : 'Copy SDL'}
                </button>
              </div>
              <pre className="bg-[#0A0A0A] text-[#F7F7F5] rounded-lg p-3.5 text-[11px] font-mono overflow-x-auto leading-relaxed">
                {GRAPHQL_SCHEMA_SAMPLE}
              </pre>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
