import { useMemo, useState, type FormEvent } from 'react';
import {
  AlertTriangle,
  CalendarClock,
  CheckCircle2,
  Cpu,
  Download,
  Plus,
  Search,
  ShieldCheck,
  Trash2,
  Wrench,
  X,
} from 'lucide-react';
import {
  computeAmcRenewalStatus,
  computeCalibrationAlert,
  evaluateSlaHealth,
  generateDocCode,
  getDefaultSlaHours,
  getIndustryPreset,
  INDUSTRY_WORKFLOW_PRESETS,
} from '../lib/effezientDomain';
import {
  buildAmcContractsCsv,
  buildEquipmentAssetsCsv,
  buildServiceTicketsCsv,
  downloadCsvFile,
} from '../lib/effezientOps';
import type {
  AmcContract,
  BusinessUnit,
  Client,
  CurrencyCode,
  EquipmentAsset,
  IndustrySectorId,
  ServiceTicket,
  ServiceTicketPriority,
  ServiceTicketStatus,
} from '../types/crm';

interface FieldServiceModuleProps {
  tickets: ServiceTicket[];
  amcContracts: AmcContract[];
  equipmentAssets: EquipmentAsset[];
  clients: Client[];
  currentUserUid: string;
  currentUserName: string;
  selectedUnit: 'ALL' | BusinessUnit;
  canEdit: boolean;
  onCreateTicket: (payload: Omit<ServiceTicket, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>) => Promise<void>;
  onUpdateTicketStatus: (id: string, status: ServiceTicketStatus) => Promise<void>;
  onDeleteTicket: (id: string) => Promise<void>;
  onCreateAmc: (payload: Omit<AmcContract, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>) => Promise<void>;
  onLogAmcVisit: (contract: AmcContract) => Promise<void>;
  onDeleteAmc: (id: string) => Promise<void>;
  onCreateEquipment: (payload: Omit<EquipmentAsset, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>) => Promise<void>;
  onDeleteEquipment: (id: string) => Promise<void>;
}

const SLA_STYLES = {
  met: 'text-[#15803D]',
  on_track: 'text-[#075985]',
  due_soon: 'text-[#B45309]',
  breached: 'text-[#DC2626]',
};

export function FieldServiceModule({
  tickets,
  amcContracts,
  equipmentAssets,
  clients,
  currentUserUid,
  currentUserName,
  selectedUnit,
  canEdit,
  onCreateTicket,
  onUpdateTicketStatus,
  onDeleteTicket,
  onCreateAmc,
  onLogAmcVisit,
  onDeleteAmc,
  onCreateEquipment,
  onDeleteEquipment,
}: FieldServiceModuleProps) {
  const [tab, setTab] = useState<'tickets' | 'amc' | 'equipment' | 'sectors'>('tickets');
  const [search, setSearch] = useState('');
  const [activeSectorFilter, setActiveSectorFilter] = useState<'ALL' | IndustrySectorId>('ALL');
  const [showTicketModal, setShowTicketModal] = useState(false);
  const [showAmcModal, setShowAmcModal] = useState(false);
  const [showAssetModal, setShowAssetModal] = useState(false);
  const [saving, setSaving] = useState(false);

  const todayIso = new Date().toISOString().slice(0, 10);
  const defaultUnit: BusinessUnit = selectedUnit === 'ALL' ? 'ADCA' : selectedUnit;

  // Ticket Form
  const [tkTitle, setTkTitle] = useState('');
  const [tkClientId, setTkClientId] = useState('');
  const [tkClientName, setTkClientName] = useState('');
  const [tkEquipId, setTkEquipId] = useState('');
  const [tkEquipName, setTkEquipName] = useState('');
  const [tkSector, setTkSector] = useState<IndustrySectorId>('industrial_manufacturing');
  const [tkPriority, setTkPriority] = useState<ServiceTicketPriority>('high');
  const [tkNotes, setTkNotes] = useState('');

  // AMC Form
  const [amcClientName, setAmcClientName] = useState('');
  const [amcClientId, setAmcClientId] = useState('');
  const [amcEquipName, setAmcEquipName] = useState('');
  const [amcSector, setAmcSector] = useState<IndustrySectorId>('medical_diagnostics');
  const [amcStart, setAmcStart] = useState(todayIso);
  const [amcEnd, setAmcEnd] = useState(() => {
    const d = new Date();
    d.setFullYear(d.getFullYear() + 1);
    return d.toISOString().slice(0, 10);
  });
  const [amcValue, setAmcValue] = useState('45000');
  const [amcCurrency, setAmcCurrency] = useState<CurrencyCode>('INR');
  const [amcVisits, setAmcVisits] = useState('4');

  // Asset Form
  const [asSerial, setAsSerial] = useState('');
  const [asName, setAsName] = useState('');
  const [asModel, setAsModel] = useState('');
  const [asClientName, setAsClientName] = useState('');
  const [asClientId, setAsClientId] = useState('');
  const [asSector, setAsSector] = useState<IndustrySectorId>('lab_scientific');
  const [asInstallDate, setAsInstallDate] = useState(todayIso);
  const [asWarrantyUntil, setAsWarrantyUntil] = useState('');
  const [asCalibDate, setAsCalibDate] = useState('');

  const filteredTickets = useMemo(() => {
    const q = search.trim().toLowerCase();
    return tickets.filter((t) => {
      if (selectedUnit !== 'ALL' && t.businessUnit !== selectedUnit) return false;
      if (activeSectorFilter !== 'ALL' && t.sector !== activeSectorFilter) return false;
      if (!q) return true;
      return (
        t.title.toLowerCase().includes(q) ||
        t.clientName.toLowerCase().includes(q) ||
        t.ticketNumber.toLowerCase().includes(q)
      );
    });
  }, [tickets, search, selectedUnit, activeSectorFilter]);

  const filteredAmc = useMemo(() => {
    const q = search.trim().toLowerCase();
    return amcContracts.filter((c) => {
      if (selectedUnit !== 'ALL' && c.businessUnit !== selectedUnit) return false;
      if (activeSectorFilter !== 'ALL' && c.sector !== activeSectorFilter) return false;
      if (!q) return true;
      return c.clientName.toLowerCase().includes(q) || c.contractNumber.toLowerCase().includes(q);
    });
  }, [amcContracts, search, selectedUnit, activeSectorFilter]);

  const filteredAssets = useMemo(() => {
    const q = search.trim().toLowerCase();
    return equipmentAssets.filter((a) => {
      if (selectedUnit !== 'ALL' && a.businessUnit !== selectedUnit) return false;
      if (activeSectorFilter !== 'ALL' && a.sector !== activeSectorFilter) return false;
      if (!q) return true;
      return (
        a.name.toLowerCase().includes(q) ||
        a.serialNumber.toLowerCase().includes(q) ||
        a.clientName.toLowerCase().includes(q)
      );
    });
  }, [equipmentAssets, search, selectedUnit, activeSectorFilter]);

  const kpis = useMemo(() => {
    const openTickets = filteredTickets.filter((t) => t.status !== 'resolved' && t.status !== 'closed').length;
    const breached = filteredTickets.filter((t) => evaluateSlaHealth(t).state === 'breached').length;
    const dueAmc = filteredAmc.filter((c) => computeAmcRenewalStatus(c, todayIso).computedStatus === 'due_soon').length;
    const calibDue = filteredAssets.filter((a) => computeCalibrationAlert(a, todayIso).calibrationDueSoon).length;
    return { openTickets, breached, dueAmc, calibDue };
  }, [filteredTickets, filteredAmc, filteredAssets, todayIso]);

  const handleSubmitTicket = async (e: FormEvent) => {
    e.preventDefault();
    if (!tkTitle.trim() || !tkClientName.trim()) return;
    setSaving(true);
    try {
      const slaHours = getDefaultSlaHours(tkPriority, tkSector);
      const slaDueIso = new Date(Date.now() + slaHours * 3600000).toISOString();
      await onCreateTicket({
        ticketNumber: generateDocCode('SRV', tickets.length + 1),
        title: tkTitle.trim(),
        clientId: tkClientId,
        clientName: tkClientName.trim(),
        equipmentId: tkEquipId,
        equipmentName: tkEquipName.trim(),
        sector: tkSector,
        priority: tkPriority,
        status: 'open',
        engineerUid: currentUserUid,
        engineerName: currentUserName,
        slaHours,
        slaDueIso,
        resolvedAtIso: '',
        visitNotes: tkNotes.trim(),
        businessUnit: defaultUnit,
      });
      setTkTitle('');
      setTkClientName('');
      setTkEquipName('');
      setTkNotes('');
      setShowTicketModal(false);
    } finally {
      setSaving(false);
    }
  };

  const handleSubmitAmc = async (e: FormEvent) => {
    e.preventDefault();
    if (!amcClientName.trim()) return;
    setSaving(true);
    try {
      await onCreateAmc({
        contractNumber: generateDocCode('AMC', amcContracts.length + 1),
        clientId: amcClientId,
        clientName: amcClientName.trim(),
        equipmentName: amcEquipName.trim() || 'Equipment Suite',
        sector: amcSector,
        startDate: amcStart,
        endDate: amcEnd,
        annualValue: Math.max(0, Number(amcValue) || 0),
        currency: amcCurrency,
        visitsPerYear: Math.max(1, Number(amcVisits) || 1),
        visitsCompleted: 0,
        status: 'active',
        businessUnit: defaultUnit,
        notes: '',
      });
      setAmcClientName('');
      setAmcEquipName('');
      setShowAmcModal(false);
    } finally {
      setSaving(false);
    }
  };

  const handleSubmitAsset = async (e: FormEvent) => {
    e.preventDefault();
    if (!asSerial.trim() || !asName.trim() || !asClientName.trim()) return;
    setSaving(true);
    try {
      await onCreateEquipment({
        serialNumber: asSerial.trim(),
        name: asName.trim(),
        model: asModel.trim(),
        sector: asSector,
        clientId: asClientId,
        clientName: asClientName.trim(),
        installDate: asInstallDate,
        warrantyUntil: asWarrantyUntil,
        nextCalibrationDate: asCalibDate,
        status: 'active',
        businessUnit: defaultUnit,
        notes: '',
      });
      setAsSerial('');
      setAsName('');
      setAsModel('');
      setAsClientName('');
      setShowAssetModal(false);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6 animate-card-rise">
      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-[#E5E5E2] rounded-xl p-4">
          <p className="text-xs text-[#666666]">Open Service Calls</p>
          <p className="mt-1 font-display text-2xl font-semibold text-[#0A0A0A] tabular-nums">{kpis.openTickets}</p>
          <p className="mt-1 text-[11px] text-[#666666] tabular-nums">{kpis.breached} SLA overdue</p>
        </div>
        <div className="bg-white border border-[#E5E5E2] rounded-xl p-4">
          <p className="text-xs text-[#666666]">Active AMC Contracts</p>
          <p className="mt-1 font-display text-2xl font-semibold text-[#0A0A0A] tabular-nums">{filteredAmc.length}</p>
          <p className="mt-1 text-[11px] text-[#666666] tabular-nums">{kpis.dueAmc} renewing in 30d</p>
        </div>
        <div className="bg-white border border-[#E5E5E2] rounded-xl p-4">
          <p className="text-xs text-[#666666]">Registered Equipment</p>
          <p className="mt-1 font-display text-2xl font-semibold text-[#0A0A0A] tabular-nums">{filteredAssets.length}</p>
          <p className="mt-1 text-[11px] text-[#666666] tabular-nums">{kpis.calibDue} calibration due soon</p>
        </div>
        <div className="bg-white border border-[#E5E5E2] rounded-xl p-4">
          <p className="text-xs text-[#666666]">Sector Workflows</p>
          <p className="mt-1 font-display text-2xl font-semibold text-[#0A0A0A] tabular-nums">6</p>
          <p className="mt-1 text-[11px] text-[#666666]">Pre-built SLA templates</p>
        </div>
      </div>

      {/* Tabs & Filters */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1 p-1 bg-[#EAEAE6] rounded-lg w-fit" role="tablist">
          {[
            { id: 'tickets', label: 'Service Tickets', icon: Wrench },
            { id: 'amc', label: 'AMC Contracts', icon: ShieldCheck },
            { id: 'equipment', label: 'Equipment', icon: Cpu },
            { id: 'sectors', label: 'Industry Presets', icon: CalendarClock },
          ].map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setTab(item.id as typeof tab)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                  active ? 'bg-[#0A0A0A] text-[#FECD04]' : 'text-[#525252] hover:text-[#0A0A0A]'
                }`}
              >
                <Icon className="w-3.5 h-3.5 fx-icon-anim" aria-hidden="true" />
                {item.label}
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {tab !== 'sectors' && (
            <>
              <select
                value={activeSectorFilter}
                aria-label="Filter by industry sector"
                onChange={(e) => setActiveSectorFilter(e.target.value as 'ALL' | IndustrySectorId)}
                className="px-2.5 py-2 text-xs bg-white border border-[#D4D4CF] rounded-lg"
              >
                <option value="ALL">All Sectors</option>
                {INDUSTRY_WORKFLOW_PRESETS.map((p) => (
                  <option key={p.id} value={p.id}>{p.shortLabel}</option>
                ))}
              </select>
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-[#666666] absolute left-3 top-1/2 -translate-y-1/2" aria-hidden="true" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search tickets, serials..."
                  className="pl-8 pr-3 py-2 text-xs bg-white border border-[#D4D4CF] rounded-lg w-48"
                />
              </div>
              <button
                type="button"
                onClick={() => {
                  const dateTag = new Date().toISOString().slice(0, 10);
                  if (tab === 'tickets') {
                    downloadCsvFile(`akshar-service-tickets-${dateTag}.csv`, buildServiceTicketsCsv(filteredTickets));
                  } else if (tab === 'amc') {
                    downloadCsvFile(`akshar-amc-contracts-${dateTag}.csv`, buildAmcContractsCsv(filteredAmc));
                  } else if (tab === 'equipment') {
                    downloadCsvFile(`akshar-equipment-assets-${dateTag}.csv`, buildEquipmentAssetsCsv(filteredAssets));
                  }
                }}
                disabled={
                  (tab === 'tickets' && filteredTickets.length === 0) ||
                  (tab === 'amc' && filteredAmc.length === 0) ||
                  (tab === 'equipment' && filteredAssets.length === 0)
                }
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold bg-white border border-[#D4D4CF] text-[#0A0A0A] hover:border-[#0A0A0A] rounded-lg whitespace-nowrap disabled:opacity-50"
              >
                <Download className="w-3.5 h-3.5" aria-hidden="true" />
                Export CSV
              </button>
            </>
          )}
          {canEdit && tab === 'tickets' && (
            <button
              type="button"
              data-fx-burst="true"
              onClick={() => setShowTicketModal(true)}
              className="fx-btn-primary inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-[#FECD04] hover:bg-[#E5B800] text-[#0A0A0A] rounded-lg whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              New Ticket
            </button>
          )}
          {canEdit && tab === 'amc' && (
            <button
              type="button"
              data-fx-burst="true"
              onClick={() => setShowAmcModal(true)}
              className="fx-btn-primary inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-[#FECD04] hover:bg-[#E5B800] text-[#0A0A0A] rounded-lg whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              New AMC
            </button>
          )}
          {canEdit && tab === 'equipment' && (
            <button
              type="button"
              data-fx-burst="true"
              onClick={() => setShowAssetModal(true)}
              className="fx-btn-primary inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-[#FECD04] hover:bg-[#E5B800] text-[#0A0A0A] rounded-lg whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              Register Asset
            </button>
          )}
        </div>
      </div>

      {/* Tab Content */}
      {tab === 'tickets' && (
        filteredTickets.length === 0 ? (
          <div className="bg-white border border-[#E5E5E2] rounded-xl py-14 px-6 text-center space-y-3">
            <Wrench className="w-8 h-8 mx-auto text-[#8A8A85]" aria-hidden="true" />
            <p className="text-sm font-semibold text-[#0A0A0A]">No service tickets logged</p>
            <p className="text-xs text-[#666666] max-w-sm mx-auto">
              Log field service calls with automatic sector SLA deadlines and engineer status tracking.
            </p>
          </div>
        ) : (
          <div className="bg-white border border-[#E5E5E2] rounded-xl overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#E5E5E2] text-[11px] font-semibold text-[#666666]">
                  <th className="py-3 px-4">Ticket &amp; Issue</th>
                  <th className="py-3 px-4">Client &amp; Asset</th>
                  <th className="py-3 px-4">Priority / Sector</th>
                  <th className="py-3 px-4">SLA Health</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#ECECE8] text-xs">
                {filteredTickets.map((tk) => {
                  const sla = evaluateSlaHealth(tk);
                  const preset = getIndustryPreset(tk.sector);
                  return (
                    <tr key={tk.id} className="hover:bg-[#FAFAF8]">
                      <td className="py-3 px-4">
                        <p className="font-mono text-[11px] text-[#666666]">{tk.ticketNumber}</p>
                        <p className="font-semibold text-[#0A0A0A]">{tk.title}</p>
                      </td>
                      <td className="py-3 px-4">
                        <p className="font-medium text-[#0A0A0A]">{tk.clientName}</p>
                        <p className="text-[11px] text-[#666666]">{tk.equipmentName || 'General support'}</p>
                      </td>
                      <td className="py-3 px-4">
                        <p className="capitalize font-medium text-[#0A0A0A]">{tk.priority}</p>
                        <p className="text-[11px] text-[#666666]">{preset.shortLabel}</p>
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <span className={`inline-flex items-center gap-1 font-semibold ${SLA_STYLES[sla.state]}`}>
                          {sla.state === 'breached' && <AlertTriangle className="w-3.5 h-3.5" aria-hidden="true" />}
                          {sla.state === 'met' && <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />}
                          {sla.label}
                        </span>
                      </td>
                      <td className="py-3 px-4">
                        {canEdit ? (
                          <select
                            value={tk.status}
                            aria-label={`Update status for ${tk.ticketNumber}`}
                            onChange={(e) => void onUpdateTicketStatus(tk.id, e.target.value as ServiceTicketStatus)}
                            className="px-2 py-1 text-[11px] font-medium bg-[#F7F7F5] border border-[#D4D4CF] rounded-md"
                          >
                            <option value="open">Open</option>
                            <option value="assigned">Assigned</option>
                            <option value="in_progress">In Progress</option>
                            <option value="resolved">Resolved</option>
                            <option value="closed">Closed</option>
                          </select>
                        ) : (
                          <span className="capitalize">{tk.status.replace('_', ' ')}</span>
                        )}
                      </td>
                      <td className="py-3 px-4 text-right">
                        {canEdit && (
                          <button type="button" onClick={() => void onDeleteTicket(tk.id)} aria-label={`Delete ticket ${tk.ticketNumber}`} className="p-1.5 text-[#737373] hover:text-[#DC2626] rounded">
                            <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )
      )}

      {tab === 'amc' && (
        filteredAmc.length === 0 ? (
          <div className="bg-white border border-[#E5E5E2] rounded-xl py-14 px-6 text-center space-y-3">
            <ShieldCheck className="w-8 h-8 mx-auto text-[#8A8A85]" aria-hidden="true" />
            <p className="text-sm font-semibold text-[#0A0A0A]">No AMC contracts tracked</p>
            <p className="text-xs text-[#666666] max-w-sm mx-auto">
              Monitor Annual Maintenance Contracts, preventive visit quotas, and 30-day renewal alerts.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredAmc.map((c) => {
              const info = computeAmcRenewalStatus(c, todayIso);
              const pct = c.visitsPerYear > 0 ? Math.min(100, Math.round((c.visitsCompleted / c.visitsPerYear) * 100)) : 0;
              return (
                <div key={c.id} className="bg-white border border-[#E5E5E2] rounded-xl p-5 flex flex-col gap-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="font-mono text-[11px] text-[#666666]">{c.contractNumber}</p>
                      <h3 className="text-sm font-semibold text-[#0A0A0A] truncate">{c.clientName}</h3>
                      <p className="text-xs text-[#666666]">{c.equipmentName}</p>
                    </div>
                    <span className={`text-[11px] font-semibold capitalize shrink-0 ${
                      info.computedStatus === 'expired' ? 'text-[#DC2626]' : info.computedStatus === 'due_soon' ? 'text-[#B45309]' : 'text-[#15803D]'
                    }`}>
                      {info.computedStatus.replace('_', ' ')}
                    </span>
                  </div>
                  <div className="text-xs text-[#525252] flex justify-between tabular-nums">
                    <span>Ends {c.endDate}</span>
                    <span className="font-mono font-semibold text-[#0A0A0A]">{c.currency} {c.annualValue.toLocaleString()}</span>
                  </div>
                  <div className="space-y-1">
                    <div className="flex justify-between text-[11px] text-[#666666] tabular-nums">
                      <span>PM Visits: {c.visitsCompleted}/{c.visitsPerYear}</span>
                      <span>{info.remainingVisits} left</span>
                    </div>
                    <div className="h-1.5 bg-[#EAEAE6] rounded-full overflow-hidden">
                      <div className="h-full bg-[#FECD04] rounded-full" style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                  {canEdit && (
                    <div className="pt-2 mt-auto border-t border-[#ECECE8] flex items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => void onLogAmcVisit(c)}
                        disabled={c.visitsCompleted >= c.visitsPerYear}
                        className="px-2.5 py-1 text-[11px] font-semibold bg-[#0A0A0A] text-[#FECD04] rounded-md disabled:opacity-40"
                      >
                        Log PM Visit
                      </button>
                      <button type="button" onClick={() => void onDeleteAmc(c.id)} aria-label={`Delete AMC ${c.contractNumber}`} className="p-1.5 text-[#737373] hover:text-[#DC2626] rounded">
                        <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )
      )}

      {tab === 'equipment' && (
        filteredAssets.length === 0 ? (
          <div className="bg-white border border-[#E5E5E2] rounded-xl py-14 px-6 text-center space-y-3">
            <Cpu className="w-8 h-8 mx-auto text-[#8A8A85]" aria-hidden="true" />
            <p className="text-sm font-semibold text-[#0A0A0A]">No equipment registered</p>
            <p className="text-xs text-[#666666] max-w-sm mx-auto">
              Track customer serial numbers, installation dates, warranties, and calibration schedules.
            </p>
          </div>
        ) : (
          <div className="bg-white border border-[#E5E5E2] rounded-xl overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#E5E5E2] text-[11px] font-semibold text-[#666666]">
                  <th className="py-3 px-4">Equipment &amp; Serial</th>
                  <th className="py-3 px-4">Client</th>
                  <th className="py-3 px-4">Sector</th>
                  <th className="py-3 px-4">Warranty Until</th>
                  <th className="py-3 px-4">Next Calibration</th>
                  <th className="py-3 px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#ECECE8] text-xs">
                {filteredAssets.map((a) => {
                  const alerts = computeCalibrationAlert(a, todayIso);
                  return (
                    <tr key={a.id} className="hover:bg-[#FAFAF8]">
                      <td className="py-3 px-4">
                        <p className="font-semibold text-[#0A0A0A]">{a.name}</p>
                        <p className="font-mono text-[11px] text-[#666666]">{a.serialNumber}{a.model ? ` · ${a.model}` : ''}</p>
                      </td>
                      <td className="py-3 px-4 font-medium text-[#0A0A0A]">{a.clientName}</td>
                      <td className="py-3 px-4 text-[#525252]">{getIndustryPreset(a.sector).shortLabel}</td>
                      <td className={`py-3 px-4 tabular-nums ${alerts.warrantyExpiringSoon ? 'text-[#B45309] font-semibold' : 'text-[#525252]'}`}>
                        {a.warrantyUntil || '—'}
                      </td>
                      <td className={`py-3 px-4 tabular-nums ${alerts.calibrationDueSoon ? 'text-[#DC2626] font-semibold' : 'text-[#525252]'}`}>
                        {a.nextCalibrationDate || '—'}
                      </td>
                      <td className="py-3 px-4 text-right">
                        {canEdit && (
                          <button type="button" onClick={() => void onDeleteEquipment(a.id)} aria-label={`Delete equipment ${a.serialNumber}`} className="p-1.5 text-[#737373] hover:text-[#DC2626] rounded">
                            <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )
      )}

      {tab === 'sectors' && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {INDUSTRY_WORKFLOW_PRESETS.map((preset) => (
            <div key={preset.id} className="bg-white border border-[#E5E5E2] rounded-xl p-5 space-y-3">
              <div>
                <h3 className="text-sm font-semibold text-[#0A0A0A]">{preset.label}</h3>
                <p className="text-xs text-[#666666] mt-1 leading-relaxed">{preset.description}</p>
              </div>
              <div className="text-[11px] font-mono text-[#525252] tabular-nums">
                Default SLA: {preset.defaultSlaHours}h · AMC: {preset.defaultAmcVisits} visits/yr
              </div>
              <ul className="space-y-1 pt-2 border-t border-[#ECECE8] text-xs text-[#525252]">
                {preset.checklistSteps.map((step, i) => (
                  <li key={step} className="flex items-center gap-2">
                    <span className="font-mono text-[11px] text-[#8A8A85]">{i + 1}.</span>
                    <span>{step}</span>
                  </li>
                ))}
              </ul>
              {canEdit && (
                <button
                  type="button"
                  onClick={() => {
                    setTkSector(preset.id);
                    setTab('tickets');
                    setShowTicketModal(true);
                  }}
                  className="w-full py-2 text-xs font-semibold bg-[#0A0A0A] text-[#FECD04] hover:bg-[#222222] rounded-lg"
                >
                  Create {preset.shortLabel} Ticket
                </button>
              )}
            </div>
          ))}
        </div>
      )}

      {/* New Ticket Modal */}
      {showTicketModal && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-label="New Service Ticket">
          <form onSubmit={(e) => void handleSubmitTicket(e)} className="bg-white rounded-2xl border border-[#E5E5E2] w-full max-w-md p-6 space-y-4 animate-badge-pop">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-lg font-semibold text-[#0A0A0A]">New Service Ticket</h2>
              <button type="button" onClick={() => setShowTicketModal(false)} aria-label="Close modal"><X className="w-4 h-4" /></button>
            </div>
            <div className="space-y-3 text-xs">
              <div>
                <label htmlFor="tk-title" className="block font-medium text-[#525252] mb-1">Issue Summary</label>
                <input id="tk-title" required value={tkTitle} onChange={(e) => setTkTitle(e.target.value)} placeholder="e.g. Sensor calibration drift" className="w-full px-3 py-2 border border-[#D4D4CF] rounded-lg" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="tk-client-sel" className="block font-medium text-[#525252] mb-1">Client</label>
                  <select id="tk-client-sel" value={tkClientId} onChange={(e) => {
                    setTkClientId(e.target.value);
                    const c = clients.find((x) => x.id === e.target.value);
                    if (c) setTkClientName(c.name);
                  }} className="w-full px-3 py-2 border border-[#D4D4CF] rounded-lg bg-white">
                    <option value="">Manual entry</option>
                    {clients.slice(0, 30).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                  </select>
                </div>
                <div>
                  <label htmlFor="tk-asset-sel" className="block font-medium text-[#525252] mb-1">Equipment</label>
                  <select id="tk-asset-sel" value={tkEquipId} onChange={(e) => {
                    setTkEquipId(e.target.value);
                    const a = equipmentAssets.find((x) => x.id === e.target.value);
                    if (a) {
                      setTkEquipName(a.name);
                      setTkSector(a.sector);
                    }
                  }} className="w-full px-3 py-2 border border-[#D4D4CF] rounded-lg bg-white">
                    <option value="">Manual entry</option>
                    {equipmentAssets.slice(0, 30).map((a) => <option key={a.id} value={a.id}>{a.name} ({a.serialNumber})</option>)}
                  </select>
                </div>
              </div>
              <div>
                <label htmlFor="tk-client-name" className="block font-medium text-[#525252] mb-1">Client Name</label>
                <input id="tk-client-name" required value={tkClientName} onChange={(e) => setTkClientName(e.target.value)} className="w-full px-3 py-2 border border-[#D4D4CF] rounded-lg" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="tk-sector" className="block font-medium text-[#525252] mb-1">Industry Sector</label>
                  <select id="tk-sector" value={tkSector} onChange={(e) => setTkSector(e.target.value as IndustrySectorId)} className="w-full px-3 py-2 border border-[#D4D4CF] rounded-lg bg-white">
                    {INDUSTRY_WORKFLOW_PRESETS.map((p) => <option key={p.id} value={p.id}>{p.shortLabel}</option>)}
                  </select>
                </div>
                <div>
                  <label htmlFor="tk-priority" className="block font-medium text-[#525252] mb-1">Priority</label>
                  <select id="tk-priority" value={tkPriority} onChange={(e) => setTkPriority(e.target.value as ServiceTicketPriority)} className="w-full px-3 py-2 border border-[#D4D4CF] rounded-lg bg-white">
                    <option value="low">Low</option>
                    <option value="medium">Medium</option>
                    <option value="high">High</option>
                    <option value="critical">Critical</option>
                  </select>
                </div>
              </div>
              <p className="text-[11px] font-mono text-[#525252]">
                Auto SLA Target: {getDefaultSlaHours(tkPriority, tkSector)} hours
              </p>
              <textarea rows={2} value={tkNotes} onChange={(e) => setTkNotes(e.target.value)} placeholder="Troubleshooting notes..." className="w-full px-3 py-2 border border-[#D4D4CF] rounded-lg" />
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setShowTicketModal(false)} className="px-4 py-2 text-xs font-medium text-[#525252]">Cancel</button>
              <button type="submit" disabled={saving} className="fx-btn-primary px-4 py-2 text-xs font-semibold bg-[#FECD04] text-[#0A0A0A] rounded-lg disabled:opacity-60">
                {saving ? 'Saving...' : 'Create Ticket'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* New AMC Modal */}
      {showAmcModal && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-label="New AMC Contract">
          <form onSubmit={(e) => void handleSubmitAmc(e)} className="bg-white rounded-2xl border border-[#E5E5E2] w-full max-w-md p-6 space-y-4 animate-badge-pop">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-lg font-semibold text-[#0A0A0A]">New AMC Contract</h2>
              <button type="button" onClick={() => setShowAmcModal(false)} aria-label="Close modal"><X className="w-4 h-4" /></button>
            </div>
            <div className="space-y-3 text-xs">
              <div>
                <label htmlFor="amc-client" className="block font-medium text-[#525252] mb-1">Client Name</label>
                <input id="amc-client" required value={amcClientName} onChange={(e) => {
                  setAmcClientName(e.target.value);
                  const found = clients.find((c) => c.name.toLowerCase() === e.target.value.toLowerCase());
                  setAmcClientId(found?.id || '');
                }} className="w-full px-3 py-2 border border-[#D4D4CF] rounded-lg" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="amc-equip" className="block font-medium text-[#525252] mb-1">Equipment Covered</label>
                  <input id="amc-equip" value={amcEquipName} onChange={(e) => setAmcEquipName(e.target.value)} placeholder="e.g. Solar Inverter 50kW" className="w-full px-3 py-2 border border-[#D4D4CF] rounded-lg" />
                </div>
                <div>
                  <label htmlFor="amc-sector" className="block font-medium text-[#525252] mb-1">Sector</label>
                  <select id="amc-sector" value={amcSector} onChange={(e) => setAmcSector(e.target.value as IndustrySectorId)} className="w-full px-3 py-2 border border-[#D4D4CF] rounded-lg bg-white">
                    {INDUSTRY_WORKFLOW_PRESETS.map((p) => <option key={p.id} value={p.id}>{p.shortLabel}</option>)}
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="amc-start" className="block font-medium text-[#525252] mb-1">Start Date</label>
                  <input id="amc-start" type="date" value={amcStart} onChange={(e) => setAmcStart(e.target.value)} className="w-full px-3 py-2 border border-[#D4D4CF] rounded-lg" />
                </div>
                <div>
                  <label htmlFor="amc-end" className="block font-medium text-[#525252] mb-1">End Date</label>
                  <input id="amc-end" type="date" value={amcEnd} onChange={(e) => setAmcEnd(e.target.value)} className="w-full px-3 py-2 border border-[#D4D4CF] rounded-lg" />
                </div>
              </div>
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label htmlFor="amc-curr" className="block font-medium text-[#525252] mb-1">Currency</label>
                  <select id="amc-curr" value={amcCurrency} onChange={(e) => setAmcCurrency(e.target.value as CurrencyCode)} className="w-full px-3 py-2 border border-[#D4D4CF] rounded-lg bg-white">
                    <option value="INR">INR</option>
                    <option value="USD">USD</option>
                    <option value="EUR">EUR</option>
                    <option value="GBP">GBP</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="amc-val" className="block font-medium text-[#525252] mb-1">Annual Value</label>
                  <input id="amc-val" type="number" min={0} value={amcValue} onChange={(e) => setAmcValue(e.target.value)} className="w-full px-3 py-2 border border-[#D4D4CF] rounded-lg tabular-nums" />
                </div>
                <div>
                  <label htmlFor="amc-visits" className="block font-medium text-[#525252] mb-1">Visits / yr</label>
                  <input id="amc-visits" type="number" min={1} max={52} value={amcVisits} onChange={(e) => setAmcVisits(e.target.value)} className="w-full px-3 py-2 border border-[#D4D4CF] rounded-lg tabular-nums" />
                </div>
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setShowAmcModal(false)} className="px-4 py-2 text-xs font-medium text-[#525252]">Cancel</button>
              <button type="submit" disabled={saving} className="fx-btn-primary px-4 py-2 text-xs font-semibold bg-[#FECD04] text-[#0A0A0A] rounded-lg disabled:opacity-60">
                {saving ? 'Saving...' : 'Save AMC'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Register Equipment Asset Modal */}
      {showAssetModal && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-label="Register Equipment Asset">
          <form onSubmit={(e) => void handleSubmitAsset(e)} className="bg-white rounded-2xl border border-[#E5E5E2] w-full max-w-md p-6 space-y-4 animate-badge-pop">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-lg font-semibold text-[#0A0A0A]">Register Equipment</h2>
              <button type="button" onClick={() => setShowAssetModal(false)} aria-label="Close modal"><X className="w-4 h-4" /></button>
            </div>
            <div className="space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="as-serial" className="block font-medium text-[#525252] mb-1">Serial Number</label>
                  <input id="as-serial" required value={asSerial} onChange={(e) => setAsSerial(e.target.value)} placeholder="SN-2026-001" className="w-full px-3 py-2 border border-[#D4D4CF] rounded-lg font-mono" />
                </div>
                <div>
                  <label htmlFor="as-sector" className="block font-medium text-[#525252] mb-1">Sector</label>
                  <select id="as-sector" value={asSector} onChange={(e) => setAsSector(e.target.value as IndustrySectorId)} className="w-full px-3 py-2 border border-[#D4D4CF] rounded-lg bg-white">
                    {INDUSTRY_WORKFLOW_PRESETS.map((p) => <option key={p.id} value={p.id}>{p.shortLabel}</option>)}
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="as-name" className="block font-medium text-[#525252] mb-1">Asset Name</label>
                  <input id="as-name" required value={asName} onChange={(e) => setAsName(e.target.value)} placeholder="e.g. Auto Hematology Unit" className="w-full px-3 py-2 border border-[#D4D4CF] rounded-lg" />
                </div>
                <div>
                  <label htmlFor="as-model" className="block font-medium text-[#525252] mb-1">Model</label>
                  <input id="as-model" value={asModel} onChange={(e) => setAsModel(e.target.value)} placeholder="MX-420" className="w-full px-3 py-2 border border-[#D4D4CF] rounded-lg" />
                </div>
              </div>
              <div>
                <label htmlFor="as-client" className="block font-medium text-[#525252] mb-1">Client Name</label>
                <input id="as-client" required value={asClientName} onChange={(e) => {
                  setAsClientName(e.target.value);
                  const found = clients.find((c) => c.name.toLowerCase() === e.target.value.toLowerCase());
                  setAsClientId(found?.id || '');
                }} className="w-full px-3 py-2 border border-[#D4D4CF] rounded-lg" />
              </div>
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label htmlFor="as-install" className="block font-medium text-[#525252] mb-1">Installed</label>
                  <input id="as-install" type="date" value={asInstallDate} onChange={(e) => setAsInstallDate(e.target.value)} className="w-full px-3 py-2 border border-[#D4D4CF] rounded-lg" />
                </div>
                <div>
                  <label htmlFor="as-warranty" className="block font-medium text-[#525252] mb-1">Warranty</label>
                  <input id="as-warranty" type="date" value={asWarrantyUntil} onChange={(e) => setAsWarrantyUntil(e.target.value)} className="w-full px-3 py-2 border border-[#D4D4CF] rounded-lg" />
                </div>
                <div>
                  <label htmlFor="as-calib" className="block font-medium text-[#525252] mb-1">Calibration</label>
                  <input id="as-calib" type="date" value={asCalibDate} onChange={(e) => setAsCalibDate(e.target.value)} className="w-full px-3 py-2 border border-[#D4D4CF] rounded-lg" />
                </div>
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setShowAssetModal(false)} className="px-4 py-2 text-xs font-medium text-[#525252]">Cancel</button>
              <button type="submit" disabled={saving} className="fx-btn-primary px-4 py-2 text-xs font-semibold bg-[#FECD04] text-[#0A0A0A] rounded-lg disabled:opacity-60">
                {saving ? 'Saving...' : 'Save Asset'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
