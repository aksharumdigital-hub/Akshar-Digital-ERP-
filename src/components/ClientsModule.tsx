import { useMemo, useState, type FormEvent } from 'react';
import { Building2, Mail, Pencil, Phone, Plus, Search, Trash2, X } from 'lucide-react';
import { buildSafeMailtoUrl, RETAINER_TIERS } from '../lib/domain';
import { clientInputSchema } from '../lib/validation';
import type { Client, ClientStatus, PermissionLevel, RetainerTier } from '../types/crm';

interface ClientsModuleProps {
  clients: Client[];
  currentUserUid: string;
  accessLevel: PermissionLevel;
  onCreateClient: (
    data: Omit<Client, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>
  ) => Promise<void>;
  onUpdateClient: (
    clientId: string,
    data: Partial<Omit<Client, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>>
  ) => Promise<void>;
  onDeleteClient: (client: Client) => void;
}

const STATUS_BADGE: Record<ClientStatus, string> = {
  active: 'bg-[#DCFCE7] text-[#15803D]',
  prospect: 'bg-[#FFF8D6] text-[#8A6D00]',
  inactive: 'bg-[#F2F2EE] text-[#525866]',
};

export function ClientsModule({
  clients,
  currentUserUid,
  accessLevel,
  onCreateClient,
  onUpdateClient,
  onDeleteClient,
}: ClientsModuleProps) {
  const canEdit = accessLevel === 'edit' || accessLevel === 'admin';
  const canAdmin = accessLevel === 'admin';

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | ClientStatus>('all');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Client | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const [form, setForm] = useState({
    name: '',
    primaryContact: '',
    email: '',
    phone: '',
    industry: '',
    retainerTier: 'growth' as RetainerTier,
    taxId: '',
    billingAddress: '',
    status: 'active' as ClientStatus,
    notes: '',
  });

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return clients.filter((c) => {
      if (statusFilter !== 'all' && c.status !== statusFilter) return false;
      if (!q) return true;
      return (
        c.name.toLowerCase().includes(q) ||
        c.primaryContact.toLowerCase().includes(q) ||
        c.industry.toLowerCase().includes(q) ||
        c.email.toLowerCase().includes(q)
      );
    });
  }, [clients, statusFilter, search]);

  const openCreate = () => {
    setEditing(null);
    setFormError(null);
    setForm({
      name: '',
      primaryContact: '',
      email: '',
      phone: '',
      industry: '',
      retainerTier: 'growth',
      taxId: '',
      billingAddress: '',
      status: 'active',
      notes: '',
    });
    setModalOpen(true);
  };

  const openEdit = (c: Client) => {
    setEditing(c);
    setFormError(null);
    setForm({
      name: c.name,
      primaryContact: c.primaryContact,
      email: c.email,
      phone: c.phone,
      industry: c.industry,
      retainerTier: c.retainerTier,
      taxId: c.taxId,
      billingAddress: c.billingAddress,
      status: c.status,
      notes: c.notes,
    });
    setModalOpen(true);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);
    const parsed = clientInputSchema.safeParse(form);
    if (!parsed.success) {
      setFormError(parsed.error.issues[0]?.message || 'Check client details.');
      return;
    }
    setSaving(true);
    try {
      if (editing) {
        await onUpdateClient(editing.id, parsed.data);
      } else {
        await onCreateClient(parsed.data);
      }
      setModalOpen(false);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Unable to save client.');
    } finally {
      setSaving(false);
    }
  };

  const activeCount = clients.filter((c) => c.status === 'active').length;
  const retainerCount = clients.filter((c) => c.retainerTier !== 'project').length;

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight text-[#0A0A0A]">
            Clients &amp; Retainers
          </h1>
          <p className="mt-1 text-sm text-[#687080]">
            Manage active accounts, retainer tiers, billing contacts, and GST/tax details.
          </p>
        </div>
        {canEdit && (
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-[#0A0A0A] bg-[#FECD04] hover:bg-[#E5B800] rounded-md self-start md:self-auto whitespace-nowrap"
          >
            <Plus className="w-4 h-4 shrink-0" />
            Add client
          </button>
        )}
      </div>

      {!canEdit && (
        <div className="px-4 py-2.5 text-xs font-medium text-[#8A6D00] bg-[#FFF8D6] border border-[#FECD04]/60 rounded-md">
          View-only access enabled for Clients &amp; Retainers.
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white border border-[#E5E5E2] rounded-lg p-4">
          <p className="text-xs text-[#687080]">Total clients</p>
          <p className="mt-1 font-mono text-2xl font-semibold text-[#0A0A0A] tabular-nums">
            {clients.length}
          </p>
        </div>
        <div className="bg-white border border-[#E5E5E2] rounded-lg p-4">
          <p className="text-xs text-[#687080]">Active accounts</p>
          <p className="mt-1 font-mono text-2xl font-semibold text-[#15803D] tabular-nums">
            {activeCount}
          </p>
        </div>
        <div className="bg-white border border-[#E5E5E2] rounded-lg p-4">
          <p className="text-xs text-[#687080]">Retainer / Advisory</p>
          <p className="mt-1 font-mono text-2xl font-semibold text-[#8A6D00] tabular-nums">
            {retainerCount}
          </p>
        </div>
      </div>

      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-[#8C8C8C] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search clients, contacts, or industries..."
            className="w-full pl-9 pr-3 py-2 text-sm bg-white border border-[#E5E5E2] rounded-md"
          />
        </div>
        <select
          aria-label="Filter by status"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as 'all' | ClientStatus)}
          className="w-full sm:w-auto px-3 py-2 text-sm bg-white border border-[#E5E5E2] rounded-md"
        >
          <option value="all">All Statuses</option>
          <option value="active">Active</option>
          <option value="prospect">Prospect</option>
          <option value="inactive">Inactive</option>
        </select>
      </div>

      {filtered.length === 0 ? (
        <div className="bg-white border border-[#E5E5E2] rounded-xl py-14 text-center">
          <Building2 className="w-8 h-8 text-[#A3A3A3] mx-auto mb-2" />
          <p className="text-sm font-medium text-[#0A0A0A]">No client records yet</p>
          <p className="text-xs text-[#687080] mt-1">
            Add your first agency client or retainer account to link projects and billing.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filtered.map((client) => {
            const mailto = buildSafeMailtoUrl({
              to: client.email,
              subject: `Akshar Digital — ${client.name}`,
              body: `Hi ${client.primaryContact},\n\n`,
            });
            const isOwner = client.ownerId === currentUserUid;
            return (
              <div
                key={client.id}
                className="bg-white border border-[#E5E5E2] rounded-lg p-5 flex flex-col gap-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <h3 className="text-base font-semibold text-[#0A0A0A] truncate">
                      {client.name}
                    </h3>
                    <p className="text-xs text-[#687080] truncate">
                      {client.primaryContact}
                      {client.industry ? ` · ${client.industry}` : ''}
                    </p>
                  </div>
                  <span
                    className={`text-[11px] font-semibold capitalize px-2 py-0.5 rounded shrink-0 ${STATUS_BADGE[client.status]}`}
                  >
                    {client.status}
                  </span>
                </div>

                <div className="space-y-1 text-xs text-[#525866]">
                  <p>
                    Tier:{' '}
                    <span className="font-semibold text-[#0A0A0A]">
                      {RETAINER_TIERS.find((r) => r.id === client.retainerTier)?.label ??
                        client.retainerTier}
                    </span>
                  </p>
                  {client.email && (
                    <div className="flex items-center gap-1.5 truncate">
                      <Mail className="w-3.5 h-3.5 shrink-0 text-[#8C8C8C]" />
                      {mailto ? (
                        <a href={mailto} className="hover:underline text-[#0A0A0A] truncate">
                          {client.email}
                        </a>
                      ) : (
                        <span className="truncate">{client.email}</span>
                      )}
                    </div>
                  )}
                  {client.phone && (
                    <p className="flex items-center gap-1.5">
                      <Phone className="w-3.5 h-3.5 shrink-0 text-[#8C8C8C]" />
                      {client.phone}
                    </p>
                  )}
                  {client.taxId && <p className="font-mono text-[11px]">Tax ID: {client.taxId}</p>}
                </div>

                {(canEdit || canAdmin) && isOwner && (
                  <div className="mt-auto pt-3 border-t border-[#F2F2EE] flex justify-end gap-1">
                    {canEdit && (
                      <button
                        type="button"
                        onClick={() => openEdit(client)}
                        aria-label={`Edit ${client.name}`}
                        className="p-2 text-[#525866] hover:text-[#0A0A0A] hover:bg-[#F7F7F5] rounded-md"
                      >
                        <Pencil className="w-4 h-4" />
                      </button>
                    )}
                    {canAdmin && (
                      <button
                        type="button"
                        onClick={() => onDeleteClient(client)}
                        aria-label={`Delete ${client.name}`}
                        className="p-2 text-[#DC2626] hover:text-[#991B1B] hover:bg-[#FEF2F2] rounded-md"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-start sm:items-center justify-center overflow-y-auto bg-[#0A0A0A]/55 p-3 sm:p-4">
          <div className="bg-white rounded-xl border border-[#E5E5E2] w-full max-w-lg max-h-[92vh] sm:max-h-[90vh] overflow-y-auto my-auto">
            <div className="sticky top-0 z-10 bg-white px-4 sm:px-5 py-4 border-b border-[#E5E5E2] flex items-center justify-between">
              <h2 className="font-display text-lg font-semibold text-[#0A0A0A]">
                {editing ? 'Edit Client' : 'Add Client'}
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                aria-label="Close modal"
                className="p-1.5 text-[#687080] hover:text-[#0A0A0A] rounded-md"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={(e) => void handleSubmit(e)} className="p-5 space-y-3.5">
              {formError && (
                <p className="text-xs text-[#B91C1C] bg-[#FEF2F2] border border-[#FECACA] px-3 py-2 rounded-md">
                  {formError}
                </p>
              )}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-[#525866] mb-1">
                    Company name *
                  </label>
                  <input
                    type="text"
                    required
                    value={form.name}
                    onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                    className="w-full px-3 py-2 text-sm border border-[#E5E5E2] rounded-md"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#525866] mb-1">
                    Primary contact *
                  </label>
                  <input
                    type="text"
                    required
                    value={form.primaryContact}
                    onChange={(e) => setForm((f) => ({ ...f, primaryContact: e.target.value }))}
                    className="w-full px-3 py-2 text-sm border border-[#E5E5E2] rounded-md"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#525866] mb-1">Industry</label>
                  <input
                    type="text"
                    value={form.industry}
                    onChange={(e) => setForm((f) => ({ ...f, industry: e.target.value }))}
                    className="w-full px-3 py-2 text-sm border border-[#E5E5E2] rounded-md"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#525866] mb-1">Email</label>
                  <input
                    type="email"
                    value={form.email}
                    onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
                    className="w-full px-3 py-2 text-sm border border-[#E5E5E2] rounded-md"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#525866] mb-1">Phone</label>
                  <input
                    type="text"
                    value={form.phone}
                    onChange={(e) => setForm((f) => ({ ...f, phone: e.target.value }))}
                    className="w-full px-3 py-2 text-sm border border-[#E5E5E2] rounded-md"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#525866] mb-1">
                    Retainer tier
                  </label>
                  <select
                    value={form.retainerTier}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, retainerTier: e.target.value as RetainerTier }))
                    }
                    className="w-full px-3 py-2 text-sm border border-[#E5E5E2] rounded-md"
                  >
                    {RETAINER_TIERS.map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#525866] mb-1">Status</label>
                  <select
                    value={form.status}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, status: e.target.value as ClientStatus }))
                    }
                    className="w-full px-3 py-2 text-sm border border-[#E5E5E2] rounded-md"
                  >
                    <option value="active">Active</option>
                    <option value="prospect">Prospect</option>
                    <option value="inactive">Inactive</option>
                  </select>
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-[#525866] mb-1">
                    GST / Tax ID
                  </label>
                  <input
                    type="text"
                    value={form.taxId}
                    onChange={(e) => setForm((f) => ({ ...f, taxId: e.target.value }))}
                    className="w-full px-3 py-2 text-sm border border-[#E5E5E2] rounded-md"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-[#525866] mb-1">
                    Billing address
                  </label>
                  <input
                    type="text"
                    value={form.billingAddress}
                    onChange={(e) => setForm((f) => ({ ...f, billingAddress: e.target.value }))}
                    className="w-full px-3 py-2 text-sm border border-[#E5E5E2] rounded-md"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-[#525866] mb-1">Notes</label>
                  <textarea
                    rows={2}
                    value={form.notes}
                    onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))}
                    className="w-full px-3 py-2 text-sm border border-[#E5E5E2] rounded-md"
                  />
                </div>
              </div>
              <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 text-sm font-medium text-[#525866] bg-[#F2F2EE] rounded-md whitespace-nowrap"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-4 py-2 text-sm font-semibold text-[#0A0A0A] bg-[#FECD04] hover:bg-[#E5B800] rounded-md whitespace-nowrap disabled:opacity-50"
                >
                  {saving ? 'Saving...' : editing ? 'Save changes' : 'Create client'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
