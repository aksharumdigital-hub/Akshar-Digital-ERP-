import { useMemo, useState, type FormEvent } from 'react';
import {
  CheckCircle2,
  Compass,
  Download,
  LocateFixed,
  MapPin,
  Plus,
  ReceiptIndianRupee,
  Route,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import {
  calculateTravelAllowance,
  formatGeoPoint,
} from '../lib/effezientDomain';
import {
  buildFieldVisitsCsv,
  buildTourPlansCsv,
  downloadCsvFile,
} from '../lib/effezientOps';
import type {
  BusinessUnit,
  Client,
  FieldVisit,
  FieldVisitOutcome,
  Lead,
  TourPlan,
  TourPlanStatus,
} from '../types/crm';

interface FieldSalesModuleProps {
  tourPlans: TourPlan[];
  fieldVisits: FieldVisit[];
  leads: Lead[];
  clients: Client[];
  currentUserName: string;
  currentUserUid: string;
  selectedUnit: 'ALL' | BusinessUnit;
  canEdit: boolean;
  onCreateTourPlan: (payload: Omit<TourPlan, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>) => Promise<void>;
  onUpdateTourStatus: (id: string, status: TourPlanStatus) => Promise<void>;
  onDeleteTourPlan: (id: string) => Promise<void>;
  onCreateFieldVisit: (payload: Omit<FieldVisit, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>) => Promise<void>;
  onClaimTravelExpense: (visit: FieldVisit) => Promise<void>;
  onDeleteFieldVisit: (id: string) => Promise<void>;
}

const OUTCOME_LABELS: Record<FieldVisitOutcome, string> = {
  interested: 'Interested',
  demo_done: 'Demo Done',
  order_taken: 'Order Taken',
  follow_up: 'Follow-up Needed',
  service_completed: 'Service Completed',
  no_response: 'No Response',
};

const TOUR_STATUS_STYLES: Record<TourPlanStatus, string> = {
  planned: 'text-[#1E40AF]',
  active: 'text-[#15803D]',
  completed: 'text-[#0A0A0A]',
  cancelled: 'text-[#991B1B]',
};

export function FieldSalesModule({
  tourPlans,
  fieldVisits,
  leads,
  clients,
  currentUserName,
  currentUserUid,
  selectedUnit,
  canEdit,
  onCreateTourPlan,
  onUpdateTourStatus,
  onDeleteTourPlan,
  onCreateFieldVisit,
  onClaimTravelExpense,
  onDeleteFieldVisit,
}: FieldSalesModuleProps) {
  const [tab, setTab] = useState<'visits' | 'tours'>('visits');
  const [search, setSearch] = useState('');
  const [showVisitModal, setShowVisitModal] = useState(false);
  const [showTourModal, setShowTourModal] = useState(false);
  const [saving, setSaving] = useState(false);
  const [geoLoading, setGeoLoading] = useState(false);
  const [geoNotice, setGeoNotice] = useState<string | null>(null);

  const todayIso = new Date().toISOString().slice(0, 10);
  const nowHHMM = `${String(new Date().getHours()).padStart(2, '0')}:${String(new Date().getMinutes()).padStart(2, '0')}`;
  const defaultUnit: BusinessUnit = selectedUnit === 'ALL' ? 'ADCA' : selectedUnit;

  // Tour Plan Form State
  const [tourTitle, setTourTitle] = useState('');
  const [tourTerritory, setTourTerritory] = useState('');
  const [tourDate, setTourDate] = useState(todayIso);
  const [tourTargetVisits, setTourTargetVisits] = useState('6');
  const [tourEstimatedKm, setTourEstimatedKm] = useState('45');
  const [tourUnit, setTourUnit] = useState<BusinessUnit>(defaultUnit);
  const [tourNotes, setTourNotes] = useState('');

  // Visit Form State
  const [visitClientName, setVisitClientName] = useState('');
  const [visitLeadId, setVisitLeadId] = useState('');
  const [visitClientId, setVisitClientId] = useState('');
  const [visitTourId, setVisitTourId] = useState('');
  const [visitLocation, setVisitLocation] = useState('');
  const [visitLat, setVisitLat] = useState<number | null>(null);
  const [visitLng, setVisitLng] = useState<number | null>(null);
  const [visitDate, setVisitDate] = useState(todayIso);
  const [visitCheckIn, setVisitCheckIn] = useState(nowHHMM);
  const [visitCheckOut, setVisitCheckOut] = useState('');
  const [visitDistance, setVisitDistance] = useState('12');
  const [visitRate, setVisitRate] = useState('10');
  const [visitOutcome, setVisitOutcome] = useState<FieldVisitOutcome>('interested');
  const [visitUnit, setVisitUnit] = useState<BusinessUnit>(defaultUnit);
  const [visitNotes, setVisitNotes] = useState('');

  const filteredVisits = useMemo(() => {
    const q = search.trim().toLowerCase();
    return fieldVisits.filter((v) => {
      if (selectedUnit !== 'ALL' && v.businessUnit !== selectedUnit) return false;
      if (!q) return true;
      return (
        v.clientName.toLowerCase().includes(q) ||
        v.locationLabel.toLowerCase().includes(q) ||
        v.repName.toLowerCase().includes(q) ||
        OUTCOME_LABELS[v.outcome].toLowerCase().includes(q)
      );
    });
  }, [fieldVisits, search, selectedUnit]);

  const filteredTours = useMemo(() => {
    const q = search.trim().toLowerCase();
    return tourPlans.filter((p) => {
      if (selectedUnit !== 'ALL' && p.businessUnit !== selectedUnit) return false;
      if (!q) return true;
      return (
        p.title.toLowerCase().includes(q) ||
        p.territory.toLowerCase().includes(q) ||
        p.repName.toLowerCase().includes(q)
      );
    });
  }, [tourPlans, search, selectedUnit]);

  const stats = useMemo(() => {
    const totalKm = filteredVisits.reduce((s, v) => s + (v.distanceKm || 0), 0);
    const totalAllowance = filteredVisits.reduce((s, v) => s + (v.travelAllowance || 0), 0);
    const ordersTaken = filteredVisits.filter((v) => v.outcome === 'order_taken').length;
    const activeTours = filteredTours.filter((p) => p.status === 'active' || p.status === 'planned').length;
    return { totalKm: Math.round(totalKm * 10) / 10, totalAllowance: Math.round(totalAllowance), ordersTaken, activeTours };
  }, [filteredVisits, filteredTours]);

  const captureGeo = () => {
    if (!navigator.geolocation) {
      setGeoNotice('Geolocation unavailable — enter address manually.');
      return;
    }
    setGeoLoading(true);
    setGeoNotice(null);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setVisitLat(pos.coords.latitude);
        setVisitLng(pos.coords.longitude);
        if (!visitLocation.trim()) {
          setVisitLocation(`GPS ${pos.coords.latitude.toFixed(4)}, ${pos.coords.longitude.toFixed(4)}`);
        }
        setGeoNotice('Location coordinates captured.');
        setGeoLoading(false);
      },
      () => {
        setGeoNotice('Could not read GPS — enter location manually.');
        setGeoLoading(false);
      },
      { timeout: 6000 }
    );
  };

  const handleSubmitTour = async (e: FormEvent) => {
    e.preventDefault();
    if (!tourTitle.trim()) return;
    setSaving(true);
    try {
      await onCreateTourPlan({
        title: tourTitle.trim(),
        date: tourDate,
        territory: tourTerritory.trim() || 'Surat Central',
        repUid: currentUserUid,
        repName: currentUserName,
        targetVisits: Math.max(1, Number(tourTargetVisits) || 1),
        completedVisits: 0,
        estimatedKm: Math.max(0, Number(tourEstimatedKm) || 0),
        status: 'planned',
        businessUnit: tourUnit,
        notes: tourNotes.trim(),
      });
      setTourTitle('');
      setTourTerritory('');
      setTourNotes('');
      setShowTourModal(false);
    } finally {
      setSaving(false);
    }
  };

  const handleSubmitVisit = async (e: FormEvent) => {
    e.preventDefault();
    if (!visitClientName.trim()) return;
    setSaving(true);
    try {
      const km = Math.max(0, Number(visitDistance) || 0);
      const rate = Math.max(0, Number(visitRate) || 0);
      await onCreateFieldVisit({
        tourPlanId: visitTourId,
        leadId: visitLeadId,
        clientId: visitClientId,
        clientName: visitClientName.trim(),
        locationLabel: visitLocation.trim() || 'Client Site',
        latitude: visitLat,
        longitude: visitLng,
        visitDate,
        checkInTime: visitCheckIn,
        checkOutTime: visitCheckOut,
        distanceKm: km,
        ratePerKm: rate,
        travelAllowance: calculateTravelAllowance(km, rate),
        expenseClaimed: false,
        outcome: visitOutcome,
        repUid: currentUserUid,
        repName: currentUserName,
        businessUnit: visitUnit,
        notes: visitNotes.trim(),
      });
      setVisitClientName('');
      setVisitLocation('');
      setVisitLat(null);
      setVisitLng(null);
      setVisitNotes('');
      setGeoNotice(null);
      setShowVisitModal(false);
    } finally {
      setSaving(false);
    }
  };

  const previewAllowance = calculateTravelAllowance(Number(visitDistance) || 0, Number(visitRate) || 0);

  return (
    <div className="space-y-6 animate-card-rise">
      {/* KPI Summary Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-[#E5E5E2] rounded-xl p-4">
          <p className="text-xs text-[#666666]">Logged Visits</p>
          <p className="mt-1 font-display text-2xl font-semibold text-[#0A0A0A] tabular-nums">
            {filteredVisits.length}
          </p>
          <p className="mt-1 text-[11px] text-[#666666] tabular-nums">{stats.ordersTaken} orders taken</p>
        </div>
        <div className="bg-white border border-[#E5E5E2] rounded-xl p-4">
          <p className="text-xs text-[#666666]">Active Tour Plans</p>
          <p className="mt-1 font-display text-2xl font-semibold text-[#0A0A0A] tabular-nums">
            {stats.activeTours}
          </p>
          <p className="mt-1 text-[11px] text-[#666666]">Planned &amp; in progress</p>
        </div>
        <div className="bg-white border border-[#E5E5E2] rounded-xl p-4">
          <p className="text-xs text-[#666666]">Distance Logged</p>
          <p className="mt-1 font-display text-2xl font-semibold text-[#0A0A0A] tabular-nums">
            {stats.totalKm} km
          </p>
          <p className="mt-1 text-[11px] text-[#666666]">Geo-tracked beat routes</p>
        </div>
        <div className="bg-white border border-[#E5E5E2] rounded-xl p-4">
          <p className="text-xs text-[#666666]">Travel Allowance</p>
          <p className="mt-1 font-display text-2xl font-semibold text-[#0A0A0A] tabular-nums">
            ₹{stats.totalAllowance.toLocaleString('en-IN')}
          </p>
          <p className="mt-1 text-[11px] text-[#666666]">Claimable into Finance</p>
        </div>
      </div>

      {/* Controls Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-1 p-1 bg-[#EAEAE6] rounded-lg w-fit" role="tablist" aria-label="Field Sales sections">
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'visits'}
            onClick={() => setTab('visits')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
              tab === 'visits' ? 'bg-[#0A0A0A] text-[#FECD04]' : 'text-[#525252] hover:text-[#0A0A0A]'
            }`}
          >
            <MapPin className="w-3.5 h-3.5 fx-icon-anim" aria-hidden="true" />
            Client Visits
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'tours'}
            onClick={() => setTab('tours')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
              tab === 'tours' ? 'bg-[#0A0A0A] text-[#FECD04]' : 'text-[#525252] hover:text-[#0A0A0A]'
            }`}
          >
            <Route className="w-3.5 h-3.5 fx-icon-anim" aria-hidden="true" />
            Tour Plans
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-[#666666] absolute left-3 top-1/2 -translate-y-1/2" aria-hidden="true" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search visits or territories..."
              aria-label="Search field sales records"
              className="pl-8 pr-3 py-2 text-xs bg-white border border-[#D4D4CF] rounded-lg w-56 focus:outline-none focus:ring-2 focus:ring-[#FECD04]/50"
            />
          </div>
          <button
            type="button"
            onClick={() => {
              const dateTag = new Date().toISOString().slice(0, 10);
              if (tab === 'visits') {
                downloadCsvFile(`akshar-field-visits-${dateTag}.csv`, buildFieldVisitsCsv(filteredVisits));
              } else {
                downloadCsvFile(`akshar-tour-plans-${dateTag}.csv`, buildTourPlansCsv(filteredTours));
              }
            }}
            disabled={tab === 'visits' ? filteredVisits.length === 0 : filteredTours.length === 0}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold bg-white border border-[#D4D4CF] text-[#0A0A0A] hover:border-[#0A0A0A] rounded-lg whitespace-nowrap disabled:opacity-50"
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            Export CSV
          </button>
          {canEdit && (
            <>
              <button
                type="button"
                onClick={() => setShowTourModal(true)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-white border border-[#0A0A0A] text-[#0A0A0A] hover:bg-[#F7F7F5] rounded-lg whitespace-nowrap"
              >
                <Compass className="w-3.5 h-3.5" aria-hidden="true" />
                New Tour Plan
              </button>
              <button
                type="button"
                data-fx-burst="true"
                onClick={() => setShowVisitModal(true)}
                className="fx-btn-primary inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-[#FECD04] hover:bg-[#E5B800] text-[#0A0A0A] rounded-lg whitespace-nowrap"
              >
                <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                Log Field Visit
              </button>
            </>
          )}
        </div>
      </div>

      {/* Main Data Surface */}
      {tab === 'visits' ? (
        filteredVisits.length === 0 ? (
          <div className="bg-white border border-[#E5E5E2] rounded-xl py-14 px-6 text-center space-y-3">
            <MapPin className="w-8 h-8 mx-auto text-[#8A8A85]" aria-hidden="true" />
            <p className="text-sm font-semibold text-[#0A0A0A]">No field visits logged yet</p>
            <p className="text-xs text-[#666666] max-w-sm mx-auto">
              Capture geo-verified customer visits, track distance allowances, and claim travel expenses directly into Finance.
            </p>
            {canEdit && (
              <button
                type="button"
                onClick={() => setShowVisitModal(true)}
                className="fx-btn-primary px-4 py-2 text-xs font-semibold bg-[#FECD04] text-[#0A0A0A] rounded-lg"
              >
                Log First Visit
              </button>
            )}
          </div>
        ) : (
          <div className="bg-white border border-[#E5E5E2] rounded-xl overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#E5E5E2] text-[11px] font-semibold text-[#666666]">
                  <th className="py-3 px-4">Client &amp; Location</th>
                  <th className="py-3 px-4">Date &amp; Time</th>
                  <th className="py-3 px-4">Outcome</th>
                  <th className="py-3 px-4 text-right">Distance</th>
                  <th className="py-3 px-4 text-right">Allowance</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#ECECE8] text-xs">
                {filteredVisits.map((visit) => (
                  <tr key={visit.id} className="hover:bg-[#FAFAF8] transition-colors">
                    <td className="py-3 px-4">
                      <p className="font-semibold text-[#0A0A0A]">{visit.clientName}</p>
                      <p className="text-[11px] text-[#666666] mt-0.5">
                        <span>{visit.locationLabel}</span>
                        <span aria-hidden="true" className="mx-1.5">·</span>
                        <span className="font-mono">{formatGeoPoint(visit.latitude, visit.longitude)}</span>
                      </p>
                    </td>
                    <td className="py-3 px-4 tabular-nums text-[#525252] whitespace-nowrap">
                      <p>{visit.visitDate}</p>
                      <p className="text-[11px] text-[#666666]">
                        {visit.checkInTime || '--:--'} {visit.checkOutTime ? `– ${visit.checkOutTime}` : ''}
                      </p>
                    </td>
                    <td className="py-3 px-4">
                      <span className="font-medium text-[#0A0A0A]">{OUTCOME_LABELS[visit.outcome]}</span>
                      <p className="text-[11px] text-[#666666]">{visit.repName} · {visit.businessUnit}</p>
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-[#0A0A0A] whitespace-nowrap">
                      {visit.distanceKm} km
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums font-semibold text-[#0A0A0A] whitespace-nowrap">
                      ₹{visit.travelAllowance.toLocaleString('en-IN')}
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-2">
                        {visit.expenseClaimed ? (
                          <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[#15803D]">
                            <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                            Claimed
                          </span>
                        ) : (
                          canEdit &&
                          visit.travelAllowance > 0 && (
                            <button
                              type="button"
                              onClick={() => void onClaimTravelExpense(visit)}
                              className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold bg-[#0A0A0A] text-[#FECD04] hover:bg-[#222222] rounded-md"
                            >
                              <ReceiptIndianRupee className="w-3 h-3" aria-hidden="true" />
                              Claim
                            </button>
                          )
                        )}
                        {canEdit && (
                          <button
                            type="button"
                            onClick={() => void onDeleteFieldVisit(visit.id)}
                            aria-label={`Delete visit to ${visit.clientName}`}
                            className="p-1.5 text-[#737373] hover:text-[#DC2626] rounded"
                          >
                            <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )
      ) : filteredTours.length === 0 ? (
        <div className="bg-white border border-[#E5E5E2] rounded-xl py-14 px-6 text-center space-y-3">
          <Route className="w-8 h-8 mx-auto text-[#8A8A85]" aria-hidden="true" />
          <p className="text-sm font-semibold text-[#0A0A0A]">No tour plans scheduled</p>
          <p className="text-xs text-[#666666] max-w-sm mx-auto">
            Create daily or weekly beat plans with target territories and visit quotas for field reps.
          </p>
          {canEdit && (
            <button
              type="button"
              onClick={() => setShowTourModal(true)}
              className="fx-btn-primary px-4 py-2 text-xs font-semibold bg-[#FECD04] text-[#0A0A0A] rounded-lg"
            >
              Create Tour Plan
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredTours.map((plan) => {
            const pct = plan.targetVisits > 0 ? Math.min(100, Math.round((plan.completedVisits / plan.targetVisits) * 100)) : 0;
            return (
              <div key={plan.id} className="bg-white border border-[#E5E5E2] rounded-xl p-5 flex flex-col gap-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <h3 className="text-sm font-semibold text-[#0A0A0A] truncate">{plan.title}</h3>
                    <p className="text-xs text-[#666666] mt-0.5">
                      {plan.territory} · {plan.date}
                    </p>
                  </div>
                  <span className={`text-[11px] font-semibold capitalize shrink-0 ${TOUR_STATUS_STYLES[plan.status]}`}>
                    {plan.status}
                  </span>
                </div>

                <div className="space-y-1.5">
                  <div className="flex justify-between text-[11px] text-[#525252] tabular-nums">
                    <span>{plan.completedVisits} / {plan.targetVisits} visits</span>
                    <span>{plan.estimatedKm} km est.</span>
                  </div>
                  <div className="h-1.5 bg-[#EAEAE6] rounded-full overflow-hidden">
                    <div
                      className="h-full bg-[#FECD04] rounded-full transition-all duration-300"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>

                <div className="text-[11px] text-[#666666]">
                  {plan.repName} · <span className="font-mono">{plan.businessUnit}</span>
                </div>

                {canEdit && (
                  <div className="pt-2 mt-auto border-t border-[#ECECE8] flex items-center justify-between gap-2">
                    <select
                      value={plan.status}
                      aria-label={`Change status for ${plan.title}`}
                      onChange={(e) => void onUpdateTourStatus(plan.id, e.target.value as TourPlanStatus)}
                      className="text-[11px] font-medium border border-[#D4D4CF] rounded-md px-2 py-1 bg-[#F7F7F5]"
                    >
                      <option value="planned">Planned</option>
                      <option value="active">Active</option>
                      <option value="completed">Completed</option>
                      <option value="cancelled">Cancelled</option>
                    </select>
                    <button
                      type="button"
                      onClick={() => void onDeleteTourPlan(plan.id)}
                      aria-label={`Delete tour plan ${plan.title}`}
                      className="p-1.5 text-[#737373] hover:text-[#DC2626] rounded"
                    >
                      <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Create Tour Plan Modal */}
      {showTourModal && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-label="New Tour Plan">
          <form onSubmit={(e) => void handleSubmitTour(e)} className="bg-white rounded-2xl border border-[#E5E5E2] w-full max-w-md p-6 space-y-4 animate-badge-pop">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-lg font-semibold text-[#0A0A0A]">New Tour Plan</h2>
              <button type="button" onClick={() => setShowTourModal(false)} aria-label="Close modal" className="p-1 text-[#666666] hover:text-[#0A0A0A]">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="space-y-3 text-xs">
              <div>
                <label htmlFor="tour-title" className="block font-medium text-[#525252] mb-1">Plan Title</label>
                <input id="tour-title" required value={tourTitle} onChange={(e) => setTourTitle(e.target.value)} placeholder="e.g. Ring Road Dealer Beat" className="w-full px-3 py-2 border border-[#D4D4CF] rounded-lg" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="tour-territory" className="block font-medium text-[#525252] mb-1">Territory</label>
                  <input id="tour-territory" value={tourTerritory} onChange={(e) => setTourTerritory(e.target.value)} placeholder="Surat South" className="w-full px-3 py-2 border border-[#D4D4CF] rounded-lg" />
                </div>
                <div>
                  <label htmlFor="tour-date" className="block font-medium text-[#525252] mb-1">Date</label>
                  <input id="tour-date" type="date" value={tourDate} onChange={(e) => setTourDate(e.target.value)} className="w-full px-3 py-2 border border-[#D4D4CF] rounded-lg" />
                </div>
              </div>
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label htmlFor="tour-target" className="block font-medium text-[#525252] mb-1">Target Visits</label>
                  <input id="tour-target" type="number" min={1} max={100} value={tourTargetVisits} onChange={(e) => setTourTargetVisits(e.target.value)} className="w-full px-3 py-2 border border-[#D4D4CF] rounded-lg tabular-nums" />
                </div>
                <div>
                  <label htmlFor="tour-km" className="block font-medium text-[#525252] mb-1">Est. km</label>
                  <input id="tour-km" type="number" min={0} max={2000} value={tourEstimatedKm} onChange={(e) => setTourEstimatedKm(e.target.value)} className="w-full px-3 py-2 border border-[#D4D4CF] rounded-lg tabular-nums" />
                </div>
                <div>
                  <label htmlFor="tour-unit" className="block font-medium text-[#525252] mb-1">Unit</label>
                  <select id="tour-unit" value={tourUnit} onChange={(e) => setTourUnit(e.target.value as BusinessUnit)} className="w-full px-3 py-2 border border-[#D4D4CF] rounded-lg bg-white">
                    <option value="ADCA">ADCA</option>
                    <option value="SB">SB</option>
                    <option value="SBS">SBS</option>
                  </select>
                </div>
              </div>
              <div>
                <label htmlFor="tour-notes" className="block font-medium text-[#525252] mb-1">Notes</label>
                <textarea id="tour-notes" rows={2} value={tourNotes} onChange={(e) => setTourNotes(e.target.value)} className="w-full px-3 py-2 border border-[#D4D4CF] rounded-lg" />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setShowTourModal(false)} className="px-4 py-2 text-xs font-medium text-[#525252] hover:text-[#0A0A0A]">Cancel</button>
              <button type="submit" disabled={saving} className="fx-btn-primary px-4 py-2 text-xs font-semibold bg-[#FECD04] text-[#0A0A0A] rounded-lg disabled:opacity-60">
                {saving ? 'Saving...' : 'Create Plan'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Log Field Visit Modal */}
      {showVisitModal && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-label="Log Field Visit">
          <form onSubmit={(e) => void handleSubmitVisit(e)} className="bg-white rounded-2xl border border-[#E5E5E2] w-full max-w-lg p-6 space-y-4 max-h-[90vh] overflow-y-auto animate-badge-pop">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-lg font-semibold text-[#0A0A0A]">Log Field Visit</h2>
              <button type="button" onClick={() => setShowVisitModal(false)} aria-label="Close modal" className="p-1 text-[#666666] hover:text-[#0A0A0A]">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="space-y-3 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="visit-client-select" className="block font-medium text-[#525252] mb-1">Link Client / Lead</label>
                  <select
                    id="visit-client-select"
                    value={visitClientId ? `c:${visitClientId}` : visitLeadId ? `l:${visitLeadId}` : ''}
                    onChange={(e) => {
                      const val = e.target.value;
                      if (val.startsWith('c:')) {
                        const id = val.slice(2);
                        const match = clients.find((c) => c.id === id);
                        setVisitClientId(id);
                        setVisitLeadId('');
                        if (match) setVisitClientName(match.name);
                      } else if (val.startsWith('l:')) {
                        const id = val.slice(2);
                        const match = leads.find((l) => l.id === id);
                        setVisitLeadId(id);
                        setVisitClientId('');
                        if (match) setVisitClientName(match.company);
                      } else {
                        setVisitClientId('');
                        setVisitLeadId('');
                      }
                    }}
                    className="w-full px-3 py-2 border border-[#D4D4CF] rounded-lg bg-white"
                  >
                    <option value="">Manual entry</option>
                    {clients.slice(0, 30).map((c) => (
                      <option key={`c-${c.id}`} value={`c:${c.id}`}>Client: {c.name}</option>
                    ))}
                    {leads.slice(0, 30).map((l) => (
                      <option key={`l-${l.id}`} value={`l:${l.id}`}>Lead: {l.company}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="visit-tour" className="block font-medium text-[#525252] mb-1">Tour Plan</label>
                  <select id="visit-tour" value={visitTourId} onChange={(e) => setVisitTourId(e.target.value)} className="w-full px-3 py-2 border border-[#D4D4CF] rounded-lg bg-white">
                    <option value="">Unlinked</option>
                    {tourPlans.map((p) => (
                      <option key={p.id} value={p.id}>{p.title} ({p.date})</option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label htmlFor="visit-name" className="block font-medium text-[#525252] mb-1">Client / Hospital / Dealer Name</label>
                <input id="visit-name" required value={visitClientName} onChange={(e) => setVisitClientName(e.target.value)} placeholder="e.g. Apex Diagnostics Lab" className="w-full px-3 py-2 border border-[#D4D4CF] rounded-lg" />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label htmlFor="visit-location" className="font-medium text-[#525252]">Site Location</label>
                  <button
                    type="button"
                    onClick={captureGeo}
                    disabled={geoLoading}
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#0A0A0A] hover:underline"
                  >
                    <LocateFixed className="w-3 h-3" aria-hidden="true" />
                    {geoLoading ? 'Capturing...' : 'Capture GPS'}
                  </button>
                </div>
                <input id="visit-location" value={visitLocation} onChange={(e) => setVisitLocation(e.target.value)} placeholder="Address or landmark" className="w-full px-3 py-2 border border-[#D4D4CF] rounded-lg" />
                {geoNotice && <p className="mt-1 text-[11px] text-[#525252]">{geoNotice}</p>}
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label htmlFor="visit-date" className="block font-medium text-[#525252] mb-1">Visit Date</label>
                  <input id="visit-date" type="date" value={visitDate} onChange={(e) => setVisitDate(e.target.value)} className="w-full px-3 py-2 border border-[#D4D4CF] rounded-lg" />
                </div>
                <div>
                  <label htmlFor="visit-in" className="block font-medium text-[#525252] mb-1">Check In</label>
                  <input id="visit-in" type="time" value={visitCheckIn} onChange={(e) => setVisitCheckIn(e.target.value)} className="w-full px-3 py-2 border border-[#D4D4CF] rounded-lg" />
                </div>
                <div>
                  <label htmlFor="visit-out" className="block font-medium text-[#525252] mb-1">Check Out</label>
                  <input id="visit-out" type="time" value={visitCheckOut} onChange={(e) => setVisitCheckOut(e.target.value)} className="w-full px-3 py-2 border border-[#D4D4CF] rounded-lg" />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label htmlFor="visit-km" className="block font-medium text-[#525252] mb-1">Distance (km)</label>
                  <input id="visit-km" type="number" step="0.5" min={0} value={visitDistance} onChange={(e) => setVisitDistance(e.target.value)} className="w-full px-3 py-2 border border-[#D4D4CF] rounded-lg tabular-nums" />
                </div>
                <div>
                  <label htmlFor="visit-rate" className="block font-medium text-[#525252] mb-1">Rate (₹/km)</label>
                  <input id="visit-rate" type="number" step="0.5" min={0} value={visitRate} onChange={(e) => setVisitRate(e.target.value)} className="w-full px-3 py-2 border border-[#D4D4CF] rounded-lg tabular-nums" />
                </div>
                <div>
                  <label className="block font-medium text-[#525252] mb-1">Allowance</label>
                  <div className="px-3 py-2 bg-[#F7F7F5] border border-[#E5E5E2] rounded-lg font-mono font-semibold text-[#0A0A0A] tabular-nums">
                    ₹{previewAllowance.toLocaleString('en-IN')}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="visit-outcome" className="block font-medium text-[#525252] mb-1">Visit Outcome</label>
                  <select id="visit-outcome" value={visitOutcome} onChange={(e) => setVisitOutcome(e.target.value as FieldVisitOutcome)} className="w-full px-3 py-2 border border-[#D4D4CF] rounded-lg bg-white">
                    {Object.entries(OUTCOME_LABELS).map(([k, lbl]) => (
                      <option key={k} value={k}>{lbl}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="visit-unit" className="block font-medium text-[#525252] mb-1">Unit</label>
                  <select id="visit-unit" value={visitUnit} onChange={(e) => setVisitUnit(e.target.value as BusinessUnit)} className="w-full px-3 py-2 border border-[#D4D4CF] rounded-lg bg-white">
                    <option value="ADCA">ADCA</option>
                    <option value="SB">SB</option>
                    <option value="SBS">SBS</option>
                  </select>
                </div>
              </div>

              <div>
                <label htmlFor="visit-notes" className="block font-medium text-[#525252] mb-1">Meeting Notes</label>
                <textarea id="visit-notes" rows={2} value={visitNotes} onChange={(e) => setVisitNotes(e.target.value)} placeholder="Key discussion points or next action" className="w-full px-3 py-2 border border-[#D4D4CF] rounded-lg" />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setShowVisitModal(false)} className="px-4 py-2 text-xs font-medium text-[#525252] hover:text-[#0A0A0A]">Cancel</button>
              <button type="submit" disabled={saving} className="fx-btn-primary px-4 py-2 text-xs font-semibold bg-[#FECD04] text-[#0A0A0A] rounded-lg disabled:opacity-60">
                {saving ? 'Saving...' : 'Save Visit (+XP)'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
