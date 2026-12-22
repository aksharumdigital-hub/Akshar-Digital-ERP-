import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { Briefcase, Pencil, Plus, Search, Trash2, X } from 'lucide-react';
import { formatCurrency, RETAINER_TIERS } from '../lib/domain';
import { clientInputSchema } from '../lib/validation';
import type { Client, ClientStatus, Invoice, Lead, Project, RetainerTier } from '../types/crm';

interface ClientsModuleProps {
  clients: Client[];
  leads: Lead[];
  projects: Project[];
  invoices: Invoice[];
  prefillLead: Lead | null;
  onClearPrefill: () => void;
  onCreateClient: (data: Omit<Client, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>) => Promise<void>;
  onUpdateClient: (
    clientId: string,
    data: Omit<Client, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>
  ) => Promise<void>;
  onDeleteClient: (client: Client) => void;
  onCreateProjectForClient: (client: Client) => void;
}

const STATUS_TABS: { id: 'all' | ClientStatus; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'active', label: 'Active' },
  { id: 'prospect', label: 'Prospect' },
  { id: 'inactive', label: 'Inactive' },
];

const STATUS_STYLES: Record<ClientStatus, string> = {
  active: 'text-[#15803D]',
  prospect: 'text-[#8A6D00]',
  inactive: 'text-[#687080]',
};

const TIER_LABELS: Record<RetainerTier, string> = {
  project: 'Project-based',
  growth: 'Growth Retainer',
  enterprise: 'Enterprise',
  advisory: 'Advisory',
};

const EMPTY_FORM = {
  name: '',
  primaryContact: '',
  email: '',
  phone: '',
  industry: '',
  retainerTier: 'project' as RetainerTier,
  taxId: '',
  billingAddress: '',
  status: 'active' as ClientStatus,
  notes: '',
};

export function ClientsModule({
  clients,
  leads,
  projects,
  invoices,
  prefillLead,
  onClearPrefill,
  onCreateClient,
  onUpdateClient,
  onDeleteClient,
  onCreateProjectForClient,
}: ClientsModuleProps) {
  const [statusFilter, setStatusFilter] = useState<'all' | ClientStatus>('all');
  const [search, setSearch] = useState('');
  const [showModal, setShowModal] = useState(false);
  const [editingClient, setEditingClient] = useState<Client | null>(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!prefillLead) return;
    setEditingClient(null);
    setForm({
      name: prefillLead.company,
      primaryContact: prefillLead.contactName,
      email: prefillLead.contactEmail,
      phone: prefillLead.contactPhone,
      industry: prefillLead.serviceType || '',
      retainerTier: prefillLead.expectedRevenue >= 25000 ? 'enterprise' : 'project',
      taxId: '',
      billingAddress: '',
      status: prefillLead.stage === 'won' ? 'active' : 'prospect',
      notes: prefillLead.notes || '',
    });
    setFormError(null);
    setShowModal(true);
    onClearPrefill();
  }, [prefillLead, onClearPrefill]);

  const metricsByClient = useMemo(() => {
    const map: Record<string, { dealCount: number; projectCount: number; billedTotal: number }> = {};
    for (const c of clients) {
      const key = c.name.trim().toLowerCase();
      const dealCount = leads.filter((l) => l.company.trim().toLowerCase() === key).length;
      const projectCount = projects.filter(
        (p) => p.clientId === c.id || p.clientName.trim().toLowerCase() === key
      ).length;
      const billedTotal = invoices
        .filter((i) => i.status !== 'void' && i.clientName.trim().toLowerCase() === key)
        .reduce((sum, i) => sum + i.amount, 0);
      map[c.id] = { dealCount, projectCount, billedTotal };
    }
    return map;
  }, [clients, leads, projects, invoices]);

  const filteredClients = useMemo(() => {
    const q = search.trim().toLowerCase();
    return clients.filter((client) => {
      if (statusFilter !== 'all' && client.status !== statusFilter) return false;
      if (!q) return true;
      return (
        client.name.toLowerCase().includes(q) ||
        client.primaryContact.toLowerCase().includes(q) ||
        client.email.toLowerCase().includes(q) ||
        client.industry.toLowerCase().includes(q)
      );
    });
  }, [clients, statusFilter, search]);

  const activeCount = clients.filter((c) => c.status === 'active').length;
  const retainerCount = clients.filter((c) => c.retainerTier !== 'project').length;

  const openNew = () => {
    setEditingClient(null);
    setForm(EMPTY_FORM);
    setFormError(null);
    setShowModal(true);
  };

  const openEdit = (client: Client) => {
    setEditingClient(client);
    setForm({
      name: client.name,
      primaryContact: client.primaryContact,
      email: client.email,
      phone: client.phone,
      industry: client.industry,
      retainerTier: client.retainerTier,
      taxId: client.taxId,
      billingAddress: client.billingAddress,
      status: client.status,
      notes: client.notes,
    });
    setFormError(null);
    setShowModal(true);
  };

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);
    const parsed = clientInputSchema.safeParse(form);
    if (!parsed.success) {
      setFormError(parsed.error.issues[0]?.message || 'Please check the client details.');
      return;
    }
    setSaving(true);
    try {
      if (editingClient) {
        await onUpdateClient(editingClient.id, parsed.data);
      } else {
        await onCreateClient(parsed.data);
      }
      setShowModal(false);
      setEditingClient(null);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight text-[#0A0A0A]">
            Clients Directory
          </h1>
          <p className="mt-1 text-sm text-[#687080] tabular-nums">
            {clients.length} total accounts · {activeCount} active · {retainerCount} retainer or advisory
          </p>
        </div>
        <button
          type="button"
          onClick={openNew}
          className="inline-flex items-center justify-center gap-2 px-4 py-2 text-sm font-medium text-white bg-[#0A0A0A] hover:bg-[#222222] rounded-md transition-colors whitespace-nowrap"
        >
          <Plus className="w-4 h-4" />
          New client
        </button>
      </div>

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white border border-[#E5E5E2] rounded-lg p-3">
        <div className="flex items-center gap-1 overflow-x-auto pb-1 sm:pb-0">
          {STATUS_TABS.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setStatusFilter(tab.id)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                statusFilter === tab.id
                  ? 'bg-[#FFF8D6] text-[#0A0A0A]'
                  : 'text-[#525866] hover:text-[#0A0A0A] hover:bg-[#F7F7F5]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-64">
          <Search className="w-4 h-4 text-[#687080] absolute left-3 top-1/2 -translate-y-1/2" aria-hidden="true" />
          <label htmlFor="clients-search" className="sr-only">
            Search clients
          </label>
          <input
            id="clients-search"
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search company or contact..."
            className="w-full pl-9 pr-3 py-1.5 text-sm border border-[#D0D5DD] rounded-md focus:outline-none focus:ring-2 focus:ring-[#FECD04]/45 focus:border-[#0A0A0A]"
          />
        </div>
      </div>

      {clients.length === 0 ? (
        <div className="bg-white border border-[#E5E5E2] rounded-lg py-16 px-6 text-center">
          <h2 className="text-base font-semibold text-[#0A0A0A]">No client accounts added yet</h2>
          <p className="mt-1.5 text-sm text-[#687080] max-w-md mx-auto">
            Centralize company contacts, retainer tiers, tax IDs, and billing addresses — or convert a won CRM deal directly into a client record.
          </p>
          <button
            type="button"
            onClick={openNew}
            className="mt-5 inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-[#0A0A0A] hover:bg-[#222222] rounded-md"
          >
            <Plus className="w-4 h-4" />
            Add first client
          </button>
        </div>
      ) : (
        <div className="bg-white border border-[#E5E5E2] rounded-lg overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[860px]">
            <thead>
              <tr className="border-b border-[#E5E5E2] text-xs font-medium text-[#687080]">
                <th className="py-3 px-4">Company</th>
                <th className="py-3 px-4">Primary Contact</th>
                <th className="py-3 px-4">Tier</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Deals / Projects</th>
                <th className="py-3 px-4 text-right">Invoiced</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E5E5E2] text-sm">
              {filteredClients.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-[#687080]">
                    No clients match your current filter.
                  </td>
                </tr>
              ) : (
                filteredClients.map((client) => {
                  const m = metricsByClient[client.id] || { dealCount: 0, projectCount: 0, billedTotal: 0 };
                  return (
                    <tr key={client.id} className="hover:bg-[#F7F7F5] transition-colors">
                      <td className="py-3 px-4">
                        <p className="font-medium text-[#0A0A0A]">{client.name}</p>
                        {client.industry && <p className="text-xs text-[#687080]">{client.industry}</p>}
                      </td>
                      <td className="py-3 px-4">
                        <p className="text-[#0A0A0A]">{client.primaryContact}</p>
                        {client.email && <p className="text-xs text-[#687080]">{client.email}</p>}
                      </td>
                      <td className="py-3 px-4 text-xs text-[#525866]">
                        {TIER_LABELS[client.retainerTier]}
                      </td>
                      <td className="py-3 px-4">
                        <span className={`text-xs font-semibold ${STATUS_STYLES[client.status]}`}>
                          {client.status.charAt(0).toUpperCase() + client.status.slice(1)}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right font-mono text-xs text-[#525866] tabular-nums">
                        {m.dealCount} / {m.projectCount}
                      </td>
                      <td className="py-3 px-4 text-right font-mono font-semibold text-[#0A0A0A] tabular-nums">
                        {formatCurrency(m.billedTotal, 'USD')}
                      </td>
                      <td className="py-3 px-4 text-right">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => onCreateProjectForClient(client)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-[#525866] hover:text-[#0A0A0A] hover:bg-[#FFF8D6] rounded transition-colors whitespace-nowrap"
                          >
                            <Briefcase className="w-3.5 h-3.5" />
                            Project
                          </button>
                          <button
                            type="button"
                            onClick={() => openEdit(client)}
                            aria-label={`Edit client ${client.name}`}
                            className="p-1.5 text-[#687080] hover:text-[#0A0A0A] rounded transition-colors"
                          >
                            <Pencil className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeleteClient(client)}
                            aria-label={`Delete client ${client.name}`}
                            className="p-1.5 text-[#687080] hover:text-[#DC2626] rounded transition-colors"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      )}

      {showModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#14161A]/45 px-4 py-6"
          role="dialog"
          aria-modal="true"
          aria-labelledby="client-modal-title"
        >
          <div className="w-full max-w-xl max-h-full overflow-y-auto bg-white border border-[#E5E5E2] rounded-lg p-6">
            <div className="flex items-center justify-between pb-4 border-b border-[#E5E5E2]">
              <h2 id="client-modal-title" className="text-base font-semibold text-[#0A0A0A]">
                {editingClient ? 'Edit client account' : 'New client account'}
              </h2>
              <button
                type="button"
                onClick={() => setShowModal(false)}
                aria-label="Close client modal"
                className="p-1 text-[#687080] hover:text-[#0A0A0A]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={(e) => void handleSave(e)} className="mt-5 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="client-name" className="block text-xs font-medium text-[#525866] mb-1">
                    Company name *
                  </label>
                  <input
                    id="client-name"
                    type="text"
                    required
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    placeholder="Kiran Studio Pvt. Ltd."
                    className="w-full px-3 py-2 text-sm border border-[#D0D5DD] rounded-md"
                  />
                </div>
                <div>
                  <label htmlFor="client-contact" className="block text-xs font-medium text-[#525866] mb-1">
                    Primary contact *
                  </label>
                  <input
                    id="client-contact"
                    type="text"
                    required
                    value={form.primaryContact}
                    onChange={(e) => setForm({ ...form, primaryContact: e.target.value })}
                    placeholder="Full name"
                    className="w-full px-3 py-2 text-sm border border-[#D0D5DD] rounded-md"
                  />
                </div>
                <div>
                  <label htmlFor="client-email" className="block text-xs font-medium text-[#525866] mb-1">
                    Email
                  </label>
                  <input
                    id="client-email"
                    type="email"
                    value={form.email}
                    onChange={(e) => setForm({ ...form, email: e.target.value })}
                    placeholder="accounts@client.com"
                    className="w-full px-3 py-2 text-sm border border-[#D0D5DD] rounded-md"
                  />
                </div>
                <div>
                  <label htmlFor="client-phone" className="block text-xs font-medium text-[#525866] mb-1">
                    Phone
                  </label>
                  <input
                    id="client-phone"
                    type="text"
                    value={form.phone}
                    onChange={(e) => setForm({ ...form, phone: e.target.value })}
                    placeholder="+91 ..."
                    className="w-full px-3 py-2 text-sm border border-[#D0D5DD] rounded-md"
                  />
                </div>
                <div>
                  <label htmlFor="client-industry" className="block text-xs font-medium text-[#525866] mb-1">
                    Industry / vertical
                  </label>
                  <input
                    id="client-industry"
                    type="text"
                    value={form.industry}
                    onChange={(e) => setForm({ ...form, industry: e.target.value })}
                    placeholder="D2C Retail, SaaS, Hospitality..."
                    className="w-full px-3 py-2 text-sm border border-[#D0D5DD] rounded-md"
                  />
                </div>
                <div>
                  <label htmlFor="client-tier" className="block text-xs font-medium text-[#525866] mb-1">
                    Engagement tier
                  </label>
                  <select
                    id="client-tier"
                    value={form.retainerTier}
                    onChange={(e) => setForm({ ...form, retainerTier: e.target.value as RetainerTier })}
                    className="w-full px-3 py-2 text-sm bg-white border border-[#D0D5DD] rounded-md"
                  >
                    {RETAINER_TIERS.map((tier) => (
                      <option key={tier.id} value={tier.id}>
                        {tier.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="client-status" className="block text-xs font-medium text-[#525866] mb-1">
                    Status
                  </label>
                  <select
                    id="client-status"
                    value={form.status}
                    onChange={(e) => setForm({ ...form, status: e.target.value as ClientStatus })}
                    className="w-full px-3 py-2 text-sm bg-white border border-[#D0D5DD] rounded-md"
                  >
                    <option value="active">Active</option>
                    <option value="prospect">Prospect</option>
                    <option value="inactive">Inactive</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="client-tax" className="block text-xs font-medium text-[#525866] mb-1">
                    Tax ID / GSTIN
                  </label>
                  <input
                    id="client-tax"
                    type="text"
                    value={form.taxId}
                    onChange={(e) => setForm({ ...form, taxId: e.target.value })}
                    placeholder="Optional tax identifier"
                    className="w-full px-3 py-2 text-sm font-mono border border-[#D0D5DD] rounded-md"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label htmlFor="client-address" className="block text-xs font-medium text-[#525866] mb-1">
                    Billing address
                  </label>
                  <input
                    id="client-address"
                    type="text"
                    value={form.billingAddress}
                    onChange={(e) => setForm({ ...form, billingAddress: e.target.value })}
                    placeholder="Street, city, postal code, country"
                    className="w-full px-3 py-2 text-sm border border-[#D0D5DD] rounded-md"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label htmlFor="client-notes" className="block text-xs font-medium text-[#525866] mb-1">
                    Account notes
                  </label>
                  <textarea
                    id="client-notes"
                    rows={3}
                    value={form.notes}
                    onChange={(e) => setForm({ ...form, notes: e.target.value })}
                    placeholder="Brand guidelines, billing preferences, key stakeholders..."
                    className="w-full px-3 py-2 text-sm border border-[#D0D5DD] rounded-md"
                  />
                </div>
              </div>

              {formError && <p className="text-xs text-[#DC2626]">{formError}</p>}

              <div className="pt-3 border-t border-[#E5E5E2] flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="px-4 py-2 text-sm font-medium text-[#0A0A0A] border border-[#D0D5DD] rounded-md hover:bg-[#F7F7F5]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-4 py-2 text-sm font-medium text-white bg-[#0A0A0A] hover:bg-[#222222] rounded-md disabled:opacity-60"
                >
                  {saving ? 'Saving...' : editingClient ? 'Save changes' : 'Add client'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
