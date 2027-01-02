import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import {
  Bar,
  BarChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  AlertCircle,
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  CheckSquare,
  ChevronDown,
  ChevronRight,
  Clock,
  Columns3,
  Download,
  ExternalLink,
  GripVertical,
  History,
  List,
  Pause,
  Pencil,
  Play,
  Plus,
  RotateCcw,
  Rows3,
  Search,
  Trash2,
  X,
  XCircle,
} from 'lucide-react';
import {
  AGENCY_SERVICES,
  BUSINESS_UNITS,
  calculatePipelineSummary,
  collectUniqueSortedOptions,
  computeSelectAllState,
  DUE_DATE_BUCKET_OPTIONS,
  formatCurrency,
  formatDurationSeconds,
  formatUserFacingFirestoreError,
  generateNextLeadCode,
  getActivityElapsedSeconds,
  getDefaultProbabilityForStage,
  getLeadElapsedSeconds,
  getLeadRecordType,
  getSafeHttpUrl,
  LEAD_SORT_OPTIONS,
  LEAD_SOURCES,
  matchesDueDateBucket,
  PIPELINE_STAGES,
  pruneBulkSelection,
  sortLeads,
  STAGE_LABELS,
  toggleBulkSelectionId,
  type DueDateBucketFilter,
  type LeadSortField,
  type SortDirection,
} from '../lib/domain';
import {
  buildCustomTagCatalog,
  canDropLeadToStage,
  collectUniqueLeadTags,
  computeSwimlaneMetrics,
  leadMatchesTagFilter,
  sanitizeLeadTags,
} from '../lib/leadTags';
import { leadInputSchema } from '../lib/validation';
import { LeadActivitiesPanel } from './LeadActivitiesPanel';
import type { CrmActivityConfig } from '../lib/activityConfig';
import { applyLostReasonToNotes, extractLostReason } from '../lib/odooSuite';
import { CrmHistoryTimeline } from './CrmHistoryTimeline';
import { LeadTagEditorField, LeadTagList } from './LeadTagControls';
import type {
  BusinessUnit,
  CrmHistoryEntry,
  CustomActivityStatus,
  Lead,
  LeadActivityItem,
  LeadRecordType,
  LeadStage,
  LeadTag,
} from '../types/crm';

export interface AssignableUserOption {
  uid: string;
  name: string;
  email: string;
  role?: string;
}

interface CrmModuleProps {
  leads: Lead[];
  allLeads?: Lead[];
  leadActivities: LeadActivityItem[];
  crmHistory?: CrmHistoryEntry[];
  assignableUsers: AssignableUserOption[];
  currentUserUid: string;
  currentUserName: string;
  isCrmAdmin?: boolean;
  activityConfig?: CrmActivityConfig;
  lostReasons?: string[];
  activeView: 'leads' | 'opportunities';
  onChangeView: (view: 'leads' | 'opportunities') => void;
  defaultUnit?: BusinessUnit;
  defaultOwnerName?: string;
  suggestedOwners?: string[];
  autoOpenCreate?: 'lead' | 'opportunity' | null;
  onClearAutoOpen?: () => void;
  focusLeadId?: string | null;
  onClearFocusLead?: () => void;
  onExportCsv: () => void;
  onCreateLead: (data: Omit<Lead, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>) => Promise<void>;
  onUpdateLead: (
    leadId: string,
    data: Partial<Omit<Lead, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>>
  ) => Promise<void>;
  onMoveStage: (lead: Lead, nextStage: LeadStage) => Promise<void>;
  onBulkMoveStage?: (leads: Lead[], nextStage: LeadStage) => Promise<void>;
  onDeleteLead: (lead: Lead) => void;
  onCreateActivity: (
    data: Omit<LeadActivityItem, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>,
    notifyAssignee: boolean
  ) => Promise<void>;
  onUpdateActivity?: (
    item: LeadActivityItem,
    data: Partial<Omit<LeadActivityItem, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>>
  ) => Promise<void>;
  onUpdateActivityStatus: (item: LeadActivityItem, status: CustomActivityStatus) => Promise<void>;
  onStartTimer: (item: LeadActivityItem) => Promise<void>;
  onStopTimer: (item: LeadActivityItem) => Promise<void>;
  onStartLeadTimer?: (lead: Lead) => Promise<void>;
  onStopLeadTimer?: (lead: Lead) => Promise<void>;
  onReassignActivity: (item: LeadActivityItem, assignee: AssignableUserOption) => Promise<void>;
  onDeleteActivity: (item: LeadActivityItem) => void;
}

const EMPTY_FORM = {
  recordType: 'lead' as LeadRecordType,
  leadCode: '',
  dateCreated: '',
  leadOwner: '',
  assignedToUid: '',
  assignedToEmail: '',
  title: '',
  company: '',
  contactName: '',
  contactEmail: '',
  contactPhone: '',
  secondaryPhone: '',
  website: '',
  socialIg: '',
  socialFb: '',
  socialGmb: '',
  socialLn: '',
  expectedRevenue: '0',
  probability: '15',
  stage: 'new' as LeadStage,
  source: LEAD_SOURCES[0],
  serviceType: AGENCY_SERVICES[0],
  expectedCloseDate: '',
  businessUnit: 'ADCA' as BusinessUnit,
  tags: [] as LeadTag[],
  notes: '',
};

export function CrmModule({
  leads,
  allLeads,
  leadActivities,
  crmHistory = [],
  assignableUsers,
  currentUserUid,
  currentUserName,
  isCrmAdmin = false,
  activityConfig,
  lostReasons = [],
  activeView,
  onChangeView,
  defaultUnit = 'ADCA',
  defaultOwnerName = '',
  suggestedOwners = [],
  autoOpenCreate = null,
  onClearAutoOpen,
  focusLeadId = null,
  onClearFocusLead,
  onExportCsv,
  onCreateLead,
  onUpdateLead,
  onMoveStage,
  onBulkMoveStage,
  onDeleteLead,
  onCreateActivity,
  onUpdateActivity,
  onUpdateActivityStatus,
  onStartTimer,
  onStopTimer,
  onStartLeadTimer,
  onStopLeadTimer,
  onReassignActivity,
  onDeleteActivity,
}: CrmModuleProps) {
  const todayIso = new Date().toISOString().slice(0, 10);
  const section = activeView;
  const setSection = onChangeView;
  const [viewMode, setViewMode] = useState<'kanban' | 'swimlanes' | 'list'>('kanban');
  const [showHistoryView, setShowHistoryView] = useState(false);
  const [search, setSearch] = useState('');
  const [scopeFilter, setScopeFilter] = useState<'all' | 'mine' | 'created'>('all');
  const [stageFilter, setStageFilter] = useState<'all' | LeadStage>('all');
  const [ownerFilter, setOwnerFilter] = useState<string>('all');
  const [sourceFilter, setSourceFilter] = useState<string>('all');
  const [serviceFilter, setServiceFilter] = useState<string>('all');
  const [tagFilter, setTagFilter] = useState<string>('all');
  const [dueFilter, setDueFilter] = useState<DueDateBucketFilter>('all');
  const [sortBy, setSortBy] = useState<LeadSortField>('dateCreated');
  const [sortDir, setSortDir] = useState<SortDirection>('desc');
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [modalTab, setModalTab] = useState<'details' | 'online'>('details');
  const [drawerTab, setDrawerTab] = useState<'overview' | 'activities' | 'history'>('overview');
  const [editingLead, setEditingLead] = useState<Lead | null>(null);
  const [selectedLead, setSelectedLead] = useState<Lead | null>(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [mutatingLeadId, setMutatingLeadId] = useState<string | null>(null);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(() => new Set());
  const [bulkStage, setBulkStage] = useState<LeadStage>('qualified');
  const [bulkBusy, setBulkBusy] = useState(false);
  const [collapsedStages, setCollapsedStages] = useState<Set<LeadStage>>(() => new Set());
  const [draggingLeadId, setDraggingLeadId] = useState<string | null>(null);
  const [dragOverStage, setDragOverStage] = useState<LeadStage | null>(null);
  const [optimisticStages, setOptimisticStages] = useState<Map<string, LeadStage>>(() => new Map());
  const [landedLeads, setLandedLeads] = useState<Map<string, { stage: LeadStage; nonce: number }>>(
    () => new Map()
  );
  const [pulsedStage, setPulsedStage] = useState<{ stage: LeadStage; nonce: number } | null>(null);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [timerBusyId, setTimerBusyId] = useState<string | null>(null);
  const moveTimersRef = useRef<number[]>([]);

  useEffect(() => {
    const timers = moveTimersRef.current;
    return () => {
      for (const t of timers) window.clearTimeout(t);
      timers.length = 0;
    };
  }, []);

  // Reconcile optimistic stage overrides once Firestore snapshots catch up
  useEffect(() => {
    setOptimisticStages((prev) => {
      if (prev.size === 0) return prev;
      let changed = false;
      const next = new Map(prev);
      for (const [id, targetStage] of prev.entries()) {
        const doc = leads.find((l) => l.id === id);
        if (!doc || doc.stage === targetStage) {
          next.delete(id);
          changed = true;
        }
      }
      return changed ? next : prev;
    });
  }, [leads]);

  const hasAnyRunningTimer = useMemo(
    () =>
      leadActivities.some(
        (a) => typeof a.timerStartedAtMs === 'number' && a.timerStartedAtMs > 0
      ) ||
      leads.some((l) => typeof l.timerStartedAtMs === 'number' && l.timerStartedAtMs > 0),
    [leadActivities, leads]
  );

  useEffect(() => {
    if (!hasAnyRunningTimer) return;
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [hasAnyRunningTimer]);

  const rawLeads = useMemo(
    () =>
      leads
        .filter((l) => getLeadRecordType(l) === 'lead')
        .map((l) => {
          const override = optimisticStages.get(l.id);
          return override && override !== l.stage ? { ...l, stage: override } : l;
        }),
    [leads, optimisticStages]
  );
  const opportunities = useMemo(
    () =>
      leads
        .filter((l) => getLeadRecordType(l) === 'opportunity')
        .map((l) => {
          const override = optimisticStages.get(l.id);
          return override && override !== l.stage ? { ...l, stage: override } : l;
        }),
    [leads, optimisticStages]
  );

  const ownerOptions = useMemo(() => {
    const set = new Set<string>();
    for (const name of suggestedOwners) {
      const trimmed = name.trim();
      if (trimmed) set.add(trimmed);
    }
    for (const l of allLeads ?? leads) {
      const name = (l.leadOwner || '').trim();
      if (name) set.add(name);
    }
    if (defaultOwnerName.trim()) set.add(defaultOwnerName.trim());
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [suggestedOwners, allLeads, leads, defaultOwnerName]);

  const activeCollection = section === 'leads' ? rawLeads : opportunities;

  const sourceOptions = useMemo(
    () => collectUniqueSortedOptions(activeCollection.map((l) => l.source)),
    [activeCollection]
  );

  const serviceOptions = useMemo(
    () => collectUniqueSortedOptions(activeCollection.map((l) => l.serviceType)),
    [activeCollection]
  );

  const tagCatalog = useMemo(
    () => buildCustomTagCatalog(allLeads ?? leads),
    [allLeads, leads]
  );

  const tagFilterOptions = useMemo(
    () => collectUniqueLeadTags(activeCollection),
    [activeCollection]
  );

  const activityStatsByLead = useMemo(() => {
    const map = new Map<string, { total: number; done: number; running: boolean; seconds: number }>();
    for (const act of leadActivities) {
      const prev = map.get(act.leadId) ?? { total: 0, done: 0, running: false, seconds: 0 };
      prev.total += 1;
      if (act.status === 'done') prev.done += 1;
      if (typeof act.timerStartedAtMs === 'number' && act.timerStartedAtMs > 0) {
        prev.running = true;
      }
      prev.seconds += getActivityElapsedSeconds(act, nowMs);
      map.set(act.leadId, prev);
    }
    return map;
  }, [leadActivities, nowMs]);

  const activitySecondsByLeadId = useMemo(() => {
    const map = new Map<string, number>();
    for (const [id, st] of activityStatsByLead.entries()) {
      map.set(id, st.seconds);
    }
    return map;
  }, [activityStatsByLead]);

  const filteredRecords = useMemo(() => {
    const q = search.trim().toLowerCase();
    const matched = activeCollection.filter((lead) => {
      if (scopeFilter === 'mine' && lead.assignedToUid !== currentUserUid) return false;
      if (scopeFilter === 'created' && lead.ownerId !== currentUserUid) return false;
      if (stageFilter !== 'all' && lead.stage !== stageFilter) return false;
      if (ownerFilter !== 'all' && (lead.leadOwner || '').trim() !== ownerFilter) return false;
      if (
        sourceFilter !== 'all' &&
        (lead.source || '').trim().toLowerCase() !== sourceFilter.toLowerCase()
      ) {
        return false;
      }
      if (
        serviceFilter !== 'all' &&
        (lead.serviceType || '').trim().toLowerCase() !== serviceFilter.toLowerCase()
      ) {
        return false;
      }
      if (!leadMatchesTagFilter(lead, tagFilter)) return false;
      const isClosed = lead.stage === 'won' || lead.stage === 'lost';
      if (!matchesDueDateBucket(lead.expectedCloseDate, dueFilter, todayIso, isClosed)) return false;
      if (!q) return true;
      return (
        lead.title.toLowerCase().includes(q) ||
        lead.company.toLowerCase().includes(q) ||
        lead.contactName.toLowerCase().includes(q) ||
        lead.serviceType.toLowerCase().includes(q) ||
        (lead.source || '').toLowerCase().includes(q) ||
        (lead.leadCode || '').toLowerCase().includes(q) ||
        (lead.leadOwner || '').toLowerCase().includes(q) ||
        lead.contactPhone.toLowerCase().includes(q) ||
        sanitizeLeadTags(lead.tags).some((t) => t.label.toLowerCase().includes(q))
      );
    });
    return sortLeads(matched, sortBy, sortDir, activitySecondsByLeadId);
  }, [
    activeCollection,
    scopeFilter,
    currentUserUid,
    search,
    stageFilter,
    ownerFilter,
    sourceFilter,
    serviceFilter,
    tagFilter,
    dueFilter,
    todayIso,
    sortBy,
    sortDir,
    activitySecondsByLeadId,
  ]);

  const editableFilteredLeadIds = useMemo(
    () =>
      filteredRecords
        .filter(
          (l) => isCrmAdmin || l.ownerId === currentUserUid || l.assignedToUid === currentUserUid
        )
        .map((l) => l.id),
    [filteredRecords, isCrmAdmin, currentUserUid]
  );

  // Clear selection when switching between Leads and Opportunities tabs
  useEffect(() => {
    setSelectedIds(new Set());
  }, [section]);

  // Prune IDs no longer visible or editable after filtering
  useEffect(() => {
    setSelectedIds((prev) => pruneBulkSelection(prev, editableFilteredLeadIds));
  }, [editableFilteredLeadIds]);

  const selectAllState = useMemo(
    () => computeSelectAllState(selectedIds, editableFilteredLeadIds),
    [selectedIds, editableFilteredLeadIds]
  );

  const selectedLeadsList = useMemo(
    () => filteredRecords.filter((l) => selectedIds.has(l.id)),
    [filteredRecords, selectedIds]
  );

  const toggleSelectOne = (leadId: string) => {
    setSelectedIds((prev) => toggleBulkSelectionId(prev, leadId));
  };

  const toggleSelectAll = () => {
    if (selectAllState.allSelected) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(editableFilteredLeadIds));
    }
  };

  const handleApplyBulkStage = async (targetStage: LeadStage) => {
    if (selectedLeadsList.length === 0 || bulkBusy) return;
    setBulkBusy(true);
    try {
      if (onBulkMoveStage) {
        await onBulkMoveStage(selectedLeadsList, targetStage);
      } else {
        for (const lead of selectedLeadsList) {
          if (lead.stage !== targetStage) {
            await onMoveStage(lead, targetStage);
          }
        }
      }
      setSelectedIds(new Set());
    } finally {
      setBulkBusy(false);
    }
  };

  const hasActiveFilterOrSort =
    search.trim() !== '' ||
    scopeFilter !== 'all' ||
    stageFilter !== 'all' ||
    ownerFilter !== 'all' ||
    sourceFilter !== 'all' ||
    serviceFilter !== 'all' ||
    tagFilter !== 'all' ||
    dueFilter !== 'all' ||
    sortBy !== 'dateCreated' ||
    sortDir !== 'desc';

  const resetFilters = () => {
    setSearch('');
    setScopeFilter('all');
    setStageFilter('all');
    setOwnerFilter('all');
    setSourceFilter('all');
    setServiceFilter('all');
    setTagFilter('all');
    setDueFilter('all');
    setSortBy('dateCreated');
    setSortDir('desc');
  };

  const summary = useMemo(() => calculatePipelineSummary(opportunities), [opportunities]);

  const chartData = useMemo(
    () =>
      PIPELINE_STAGES.filter((s) => s.id !== 'lost').map((stage) => ({
        stage: stage.label,
        value: opportunities
          .filter((l) => l.stage === stage.id)
          .reduce((sum, l) => sum + l.expectedRevenue, 0),
      })),
    [opportunities]
  );

  const activeSelected = useMemo(() => {
    if (!selectedLead) return null;
    const found = leads.find((l) => l.id === selectedLead.id);
    if (!found) return null;
    const override = optimisticStages.get(found.id);
    return override && override !== found.stage ? { ...found, stage: override } : found;
  }, [leads, selectedLead, optimisticStages]);

  const openNewModal = (
    targetType: LeadRecordType = section === 'leads' ? 'lead' : 'opportunity',
    defaultStage: LeadStage = targetType === 'lead' ? 'new' : 'qualified'
  ) => {
    setEditingLead(null);
    setFormError(null);
    setModalTab('details');
    setForm({
      ...EMPTY_FORM,
      recordType: targetType,
      leadCode: generateNextLeadCode(allLeads ?? leads),
      dateCreated: todayIso,
      leadOwner: defaultOwnerName,
      assignedToUid: currentUserUid,
      assignedToEmail: assignableUsers.find((u) => u.uid === currentUserUid)?.email || '',
      businessUnit: defaultUnit,
      stage: defaultStage,
      probability: String(getDefaultProbabilityForStage(defaultStage)),
    });
    setShowCreateModal(true);
  };

  useEffect(() => {
    if (!autoOpenCreate) return;
    openNewModal(autoOpenCreate, autoOpenCreate === 'lead' ? 'new' : 'qualified');
    onClearAutoOpen?.();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoOpenCreate]);

  useEffect(() => {
    if (!focusLeadId) return;
    const match = (allLeads ?? leads).find((l) => l.id === focusLeadId);
    if (match) {
      setDrawerTab('activities');
      setSelectedLead(match);
    }
    onClearFocusLead?.();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focusLeadId]);

  const closeModal = () => {
    if (saving) return;
    setShowCreateModal(false);
    setEditingLead(null);
    setFormError(null);
  };

  const openEditModal = (lead: Lead) => {
    setEditingLead(lead);
    setFormError(null);
    setModalTab('details');
    const safeRevenue =
      typeof lead.expectedRevenue === 'number' && Number.isFinite(lead.expectedRevenue)
        ? String(lead.expectedRevenue)
        : '0';
    const safeProb =
      typeof lead.probability === 'number' && Number.isFinite(lead.probability)
        ? String(lead.probability)
        : String(getDefaultProbabilityForStage(lead.stage));
    setForm({
      recordType: getLeadRecordType(lead),
      leadCode: lead.leadCode || '',
      dateCreated: lead.dateCreated || todayIso,
      leadOwner: lead.leadOwner || '',
      assignedToUid: lead.assignedToUid || '',
      assignedToEmail: lead.assignedToEmail || '',
      title: lead.title || '',
      company: lead.company || '',
      contactName: lead.contactName || '',
      contactEmail: lead.contactEmail || '',
      contactPhone: lead.contactPhone || '',
      secondaryPhone: lead.secondaryPhone || '',
      website: lead.website || '',
      socialIg: lead.socialIg || '',
      socialFb: lead.socialFb || '',
      socialGmb: lead.socialGmb || '',
      socialLn: lead.socialLn || '',
      expectedRevenue: safeRevenue,
      probability: safeProb,
      stage: lead.stage || 'new',
      source: lead.source || LEAD_SOURCES[0],
      serviceType: lead.serviceType || AGENCY_SERVICES[0],
      expectedCloseDate: lead.expectedCloseDate || '',
      businessUnit: lead.businessUnit ?? 'ADCA',
      tags: sanitizeLeadTags(lead.tags),
      notes: lead.notes || '',
    });
    setShowCreateModal(true);
  };

  const openDrawer = (lead: Lead, tab: 'overview' | 'activities' | 'history' = 'overview') => {
    setDrawerTab(tab);
    setSelectedLead(lead);
  };

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);
    const trimmedCompany = form.company.trim();
    const trimmedService = form.serviceType.trim();
    const derivedTitle = (
      form.title.trim() ||
      (trimmedCompany
        ? trimmedService
          ? `${trimmedCompany} — ${trimmedService}`
          : trimmedCompany
        : '')
    ).slice(0, 140);
    const rawRev = String(form.expectedRevenue ?? '').replace(/,/g, '').trim();
    const parsedRev = rawRev === '' ? 0 : Number(rawRev);
    const rawProb = String(form.probability ?? '').trim();
    const parsedProb = rawProb === '' ? getDefaultProbabilityForStage(form.stage) : Number(rawProb);
    const matchedUser = form.assignedToUid.trim()
      ? assignableUsers.find((u) => u.uid === form.assignedToUid.trim())
      : undefined;

    const parsed = leadInputSchema.safeParse({
      ...form,
      title: derivedTitle,
      company: trimmedCompany,
      contactName: form.contactName.trim(),
      contactEmail: form.contactEmail.trim().toLowerCase(),
      assignedToUid: form.assignedToUid.trim(),
      assignedToEmail: (matchedUser?.email || form.assignedToEmail).trim().toLowerCase(),
      leadOwner: (form.leadOwner || matchedUser?.name || '').trim(),
      expectedRevenue: Number.isFinite(parsedRev) ? parsedRev : NaN,
      probability: Number.isFinite(parsedProb) ? parsedProb : NaN,
    });
    if (!parsed.success) {
      const issue = parsed.error.issues[0];
      const field = String(issue?.path?.[0] ?? '');
      const onlineFields = new Set([
        'website',
        'socialIg',
        'socialFb',
        'socialGmb',
        'socialLn',
        'notes',
      ]);
      setModalTab(onlineFields.has(field) ? 'online' : 'details');
      setFormError(issue?.message || 'Please check the record fields.');
      return;
    }
    setSaving(true);
    try {
      if (editingLead) {
        await onUpdateLead(editingLead.id, parsed.data);
      } else {
        await onCreateLead({
          ...parsed.data,
          activities: {},
          activityDates: {},
        });
      }
      setShowCreateModal(false);
      setEditingLead(null);
      setFormError(null);
    } catch (err) {
      setFormError(formatUserFacingFirestoreError(err, 'Could not save changes. Please try again.'));
    } finally {
      setSaving(false);
    }
  };

  const triggerStageLandFeedback = (leadId: string, stage: LeadStage) => {
    const nonce = Date.now();
    setLandedLeads((prev) => {
      const next = new Map(prev);
      next.set(leadId, { stage, nonce });
      return next;
    });
    setPulsedStage({ stage, nonce });
    const t = window.setTimeout(() => {
      setLandedLeads((prev) => {
        const current = prev.get(leadId);
        if (!current || current.nonce !== nonce) return prev;
        const next = new Map(prev);
        next.delete(leadId);
        return next;
      });
      setPulsedStage((prev) => (prev && prev.nonce === nonce ? null : prev));
    }, 1400);
    moveTimersRef.current.push(t);
  };

  const handleStageChange = async (lead: Lead, nextStage: LeadStage) => {
    if (mutatingLeadId === lead.id || lead.stage === nextStage) return;
    setMutatingLeadId(lead.id);
    setOptimisticStages((prev) => {
      const next = new Map(prev);
      next.set(lead.id, nextStage);
      return next;
    });
    triggerStageLandFeedback(lead.id, nextStage);
    try {
      await onMoveStage(lead, nextStage);
    } catch {
      // Roll back optimistic move if Firestore rejects the update.
      setOptimisticStages((prev) => {
        const next = new Map(prev);
        next.delete(lead.id);
        return next;
      });
    } finally {
      setMutatingLeadId(null);
    }
  };

  const handleQuickUpdateTags = async (lead: Lead, nextTags: LeadTag[]) => {
    if (mutatingLeadId === lead.id) return;
    setMutatingLeadId(lead.id);
    try {
      await onUpdateLead(lead.id, { tags: sanitizeLeadTags(nextTags) });
    } catch {
      // Error toast is already displayed by the parent handler.
    } finally {
      setMutatingLeadId(null);
    }
  };

  const toggleSwimlaneCollapsed = (stageId: LeadStage) => {
    setCollapsedStages((prev) => {
      const next = new Set(prev);
      if (next.has(stageId)) next.delete(stageId);
      else next.add(stageId);
      return next;
    });
  };

  const handleCardDragStart = (e: React.DragEvent<HTMLElement>, lead: Lead) => {
    setDraggingLeadId(lead.id);
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', lead.id);
  };

  const handleCardDragEnd = () => {
    setDraggingLeadId(null);
    setDragOverStage(null);
  };

  const handleStageDragOver = (e: React.DragEvent<HTMLElement>, stageId: LeadStage) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    if (dragOverStage !== stageId) {
      setDragOverStage(stageId);
    }
  };

  const handleStageDragLeave = (e: React.DragEvent<HTMLElement>, stageId: LeadStage) => {
    const related = e.relatedTarget as Node | null;
    if (!related || !e.currentTarget.contains(related)) {
      if (dragOverStage === stageId) {
        setDragOverStage(null);
      }
    }
  };

  const handleStageDrop = (e: React.DragEvent<HTMLElement>, stageId: LeadStage) => {
    e.preventDefault();
    const droppedId = e.dataTransfer.getData('text/plain') || draggingLeadId;
    setDragOverStage(null);
    setDraggingLeadId(null);
    if (!droppedId) return;
    const draggedLead = opportunities.find((l) => l.id === droppedId);
    if (!draggedLead || !canDropLeadToStage(draggedLead.stage, stageId)) return;
    setCollapsedStages((prev) => {
      if (!prev.has(stageId)) return prev;
      const next = new Set(prev);
      next.delete(stageId);
      return next;
    });
    void handleStageChange(draggedLead, stageId);
  };

  const handleConvertToOpportunity = async (lead: Lead) => {
    if (mutatingLeadId === lead.id) return;
    setMutatingLeadId(lead.id);
    const nextStage: LeadStage = lead.stage === 'new' ? 'qualified' : lead.stage;
    const nextProbability =
      lead.stage === 'new'
        ? getDefaultProbabilityForStage('qualified')
        : typeof lead.probability === 'number' && Number.isFinite(lead.probability)
          ? lead.probability
          : getDefaultProbabilityForStage(nextStage);
    try {
      await onUpdateLead(lead.id, {
        recordType: 'opportunity',
        convertedAt: todayIso,
        stage: nextStage,
        probability: nextProbability,
      });
      setSection('opportunities');
      setSelectedLead(null);
    } catch {
      // Keep drawer and section unchanged; error toast is shown by parent handler.
    } finally {
      setMutatingLeadId(null);
    }
  };

  const handleMoveBackToLead = async (lead: Lead) => {
    if (mutatingLeadId === lead.id) return;
    setMutatingLeadId(lead.id);
    const nextStage: LeadStage = lead.stage === 'won' || lead.stage === 'lost' ? 'new' : lead.stage;
    const nextProbability =
      lead.stage === 'won' || lead.stage === 'lost'
        ? getDefaultProbabilityForStage('new')
        : typeof lead.probability === 'number' && Number.isFinite(lead.probability)
          ? lead.probability
          : getDefaultProbabilityForStage(nextStage);
    try {
      await onUpdateLead(lead.id, {
        recordType: 'lead',
        stage: nextStage,
        probability: nextProbability,
      });
      setSection('leads');
      setSelectedLead(null);
    } catch {
      // Keep drawer and section unchanged; error toast is shown by parent handler.
    } finally {
      setMutatingLeadId(null);
    }
  };

  const handleToggleLeadTimer = async (lead: Lead) => {
    if (timerBusyId === lead.id) return;
    const isRunning = typeof lead.timerStartedAtMs === 'number' && lead.timerStartedAtMs > 0;
    if (isRunning && !onStopLeadTimer) return;
    if (!isRunning && !onStartLeadTimer) return;
    setTimerBusyId(lead.id);
    try {
      if (isRunning) {
        await onStopLeadTimer?.(lead);
      } else {
        await onStartLeadTimer?.(lead);
      }
    } finally {
      setTimerBusyId(null);
    }
  };

  const renderLeadTimerControl = (
    lead: Lead,
    canEdit: boolean,
    size: 'xs' | 'sm' = 'xs'
  ) => {
    const isRunning = typeof lead.timerStartedAtMs === 'number' && lead.timerStartedAtMs > 0;
    const elapsed = getLeadElapsedSeconds(lead, nowMs);
    const label = lead.company || lead.title;
    const canToggle = canEdit && Boolean(isRunning ? onStopLeadTimer : onStartLeadTimer);

    if (!canToggle) {
      if (elapsed <= 0 && !isRunning) return null;
      return (
        <span
          className={`inline-flex items-center gap-1 font-mono tabular-nums text-[#687080] ${
            size === 'sm' ? 'text-xs' : 'text-[10px]'
          }`}
        >
          <Clock className="w-3 h-3 shrink-0" />
          {formatDurationSeconds(elapsed)}
        </span>
      );
    }

    return (
      <button
        type="button"
        disabled={timerBusyId === lead.id}
        onClick={(e) => {
          e.stopPropagation();
          void handleToggleLeadTimer(lead);
        }}
        aria-label={isRunning ? `Stop timer for ${label}` : `Start timer for ${label}`}
        title={isRunning ? `Stop timer (${formatDurationSeconds(elapsed)})` : 'Start timer'}
        className={`inline-flex items-center gap-1 font-mono font-semibold tabular-nums rounded border transition-colors whitespace-nowrap disabled:opacity-60 ${
          size === 'sm' ? 'px-2.5 py-1 text-xs' : 'px-1.5 py-0.5 text-[10px]'
        } ${
          isRunning
            ? 'bg-[#FFF8D6] border-[#FECD04] text-[#0A0A0A] hover:bg-[#FECD04]/50'
            : 'bg-[#F7F7F5] border-[#E5E5E2] text-[#525866] hover:border-[#0A0A0A] hover:text-[#0A0A0A]'
        }`}
      >
        {isRunning ? (
          <Pause className={size === 'sm' ? 'w-3.5 h-3.5 shrink-0' : 'w-2.5 h-2.5 shrink-0'} />
        ) : (
          <Play className={size === 'sm' ? 'w-3.5 h-3.5 shrink-0' : 'w-2.5 h-2.5 shrink-0'} />
        )}
        <span>
          {elapsed > 0 || isRunning ? formatDurationSeconds(elapsed) : 'Start'}
        </span>
      </button>
    );
  };

  const renderLinkItem = (label: string, value?: string) => {
    if (!value || !value.trim()) return null;
    const safeUrl = getSafeHttpUrl(value);
    return (
      <div className="flex justify-between gap-3 sm:gap-4 min-w-0">
        <dt className="text-[#687080] shrink-0">{label}</dt>
        <dd className="text-right min-w-0">
          {safeUrl ? (
            <a
              href={safeUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 text-[#0A0A0A] hover:text-[#8A6D00] underline underline-offset-2 truncate max-w-[180px] sm:max-w-[220px]"
            >
              <span className="truncate">{value}</span>
              <ExternalLink className="w-3 h-3 shrink-0" />
            </a>
          ) : (
            <span className="text-[#0A0A0A] break-all">{value}</span>
          )}
        </dd>
      </div>
    );
  };

  const ownerSuggestions = ownerOptions;

  return (
    <div className="space-y-6 min-w-0">
      {/* Module Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="min-w-0">
          <h1 className="font-display text-2xl font-semibold tracking-tight text-[#0A0A0A]">
            {section === 'leads' ? 'CRM Leads' : 'CRM Opportunities'}
          </h1>
          <p className="mt-1 text-sm text-[#687080] tabular-nums">
            {section === 'leads'
              ? `${rawLeads.length} active lead${rawLeads.length === 1 ? '' : 's'} · Assign owners, create custom timed activities & convert to Opportunity`
              : `${summary.openDeals} open · ${formatCurrency(summary.totalPipelineValue, 'INR')} total · ${formatCurrency(summary.weightedForecast, 'INR')} weighted forecast`}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 self-start md:self-auto">
          <button
            type="button"
            onClick={onExportCsv}
            disabled={(allLeads ?? leads).length === 0}
            className="inline-flex items-center justify-center gap-1.5 px-3 py-2 text-sm font-medium text-[#0A0A0A] bg-white border border-[#D0D5DD] hover:bg-[#F7F7F5] rounded-md transition-colors whitespace-nowrap disabled:opacity-50"
          >
            <Download className="w-4 h-4" />
            Export CSV
          </button>
          <button
            type="button"
            onClick={() => openNewModal(section === 'leads' ? 'lead' : 'opportunity')}
            className="inline-flex items-center justify-center gap-2 px-4 py-2 text-sm font-medium text-white bg-[#0A0A0A] hover:bg-[#222222] rounded-md transition-colors whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            {section === 'leads' ? 'New lead' : 'New opportunity'}
          </button>
        </div>
      </div>

      {/* Leads vs Opportunities Segmented Switch + Filters */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 bg-white border border-[#E5E5E2] rounded-lg p-3 min-w-0">
        <div className="flex flex-wrap items-center gap-2 sm:gap-2.5 flex-1 min-w-0">
          <div className="inline-flex items-center p-1 bg-[#F2F2EE] rounded-md overflow-x-auto max-w-full no-scrollbar" role="tablist" aria-label="CRM section">
            <button
              type="button"
              role="tab"
              aria-selected={section === 'leads'}
              onClick={() => setSection('leads')}
              className={`px-3 py-1.5 text-xs font-semibold rounded transition-colors whitespace-nowrap shrink-0 tabular-nums ${
                section === 'leads' ? 'bg-[#0A0A0A] text-white' : 'text-[#525866] hover:text-[#0A0A0A]'
              }`}
            >
              Leads ({rawLeads.length})
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={section === 'opportunities'}
              onClick={() => setSection('opportunities')}
              className={`px-3 py-1.5 text-xs font-semibold rounded transition-colors whitespace-nowrap shrink-0 tabular-nums ${
                section === 'opportunities' ? 'bg-[#0A0A0A] text-white' : 'text-[#525866] hover:text-[#0A0A0A]'
              }`}
            >
              Opportunities ({opportunities.length})
            </button>
          </div>

          <div className="relative w-full sm:w-auto sm:flex-1 sm:min-w-[200px] sm:max-w-xs">
            <Search className="w-4 h-4 text-[#687080] absolute left-3 top-1/2 -translate-y-1/2" aria-hidden="true" />
            <label htmlFor="crm-search" className="sr-only">
              Search CRM
            </label>
            <input
              id="crm-search"
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search ID, business, contact, owner..."
              className="w-full pl-9 pr-3 py-1.5 text-sm border border-[#D0D5DD] rounded-md focus:outline-none focus:ring-2 focus:ring-[#FECD04]/45 focus:border-[#0A0A0A]"
            />
          </div>

          <label htmlFor="crm-stage-filter" className="sr-only">
            Filter by stage
          </label>
          <select
            id="crm-stage-filter"
            value={stageFilter}
            onChange={(e) => setStageFilter(e.target.value as 'all' | LeadStage)}
            className="w-full sm:w-auto max-w-full px-3 py-1.5 text-sm bg-white border border-[#D0D5DD] rounded-md text-[#0A0A0A]"
          >
            <option value="all">All stages</option>
            {PIPELINE_STAGES.map((s) => (
              <option key={s.id} value={s.id}>
                {s.label}
              </option>
            ))}
          </select>

          <label htmlFor="crm-owner-filter" className="sr-only">
            Filter by lead owner
          </label>
          <select
            id="crm-owner-filter"
            value={ownerFilter}
            onChange={(e) => setOwnerFilter(e.target.value)}
            className="w-full sm:w-auto max-w-full px-3 py-1.5 text-sm bg-white border border-[#D0D5DD] rounded-md text-[#0A0A0A]"
          >
            <option value="all">All owners</option>
            {ownerOptions.map((owner) => (
              <option key={owner} value={owner}>
                {owner}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by assignment scope"
            value={scopeFilter}
            onChange={(e) => setScopeFilter(e.target.value as 'all' | 'mine' | 'created')}
            className="w-full sm:w-auto max-w-full px-3 py-1.5 text-sm bg-white border border-[#D0D5DD] rounded-md text-[#0A0A0A]"
          >
            <option value="all">All visible</option>
            <option value="mine">Assigned to me</option>
            <option value="created">Created by me</option>
          </select>

          <select
            aria-label="Filter by source"
            value={sourceFilter}
            onChange={(e) => setSourceFilter(e.target.value)}
            className="w-full sm:w-auto max-w-full px-3 py-1.5 text-sm bg-white border border-[#D0D5DD] rounded-md text-[#0A0A0A]"
          >
            <option value="all">All sources</option>
            {sourceOptions.map((src) => (
              <option key={src} value={src}>
                {src}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by service"
            value={serviceFilter}
            onChange={(e) => setServiceFilter(e.target.value)}
            className="w-full sm:w-auto max-w-full px-3 py-1.5 text-sm bg-white border border-[#D0D5DD] rounded-md text-[#0A0A0A]"
          >
            <option value="all">All services</option>
            {serviceOptions.map((svc) => (
              <option key={svc} value={svc}>
                {svc}
              </option>
            ))}
          </select>

          <select
            id="crm-tag-filter"
            aria-label="Filter by tag"
            value={tagFilter}
            onChange={(e) => setTagFilter(e.target.value)}
            className="w-full sm:w-auto max-w-full px-3 py-1.5 text-sm bg-white border border-[#D0D5DD] rounded-md text-[#0A0A0A]"
          >
            <option value="all">All tags</option>
            <option value="untagged">Untagged</option>
            {tagFilterOptions.map((tag) => (
              <option key={tag.id} value={tag.id}>
                {tag.label}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by close date"
            value={dueFilter}
            onChange={(e) => setDueFilter(e.target.value as DueDateBucketFilter)}
            className="w-full sm:w-auto max-w-full px-3 py-1.5 text-sm bg-white border border-[#D0D5DD] rounded-md text-[#0A0A0A]"
          >
            {DUE_DATE_BUCKET_OPTIONS.map((opt) => (
              <option key={opt.id} value={opt.id}>
                {opt.id === 'all' ? 'All close dates' : opt.label}
              </option>
            ))}
          </select>

          <div className="inline-flex items-center w-full sm:w-auto rounded-md border border-[#D0D5DD] bg-white overflow-hidden">
            <select
              aria-label="Sort leads and opportunities"
              value={sortBy}
              onChange={(e) => {
                const next = e.target.value as LeadSortField;
                setSortBy(next);
                const meta = LEAD_SORT_OPTIONS.find((o) => o.id === next);
                if (meta) setSortDir(meta.defaultDir);
              }}
              className="flex-1 sm:flex-none min-w-0 px-2.5 py-1.5 text-sm bg-white text-[#0A0A0A] focus:outline-none"
            >
              {LEAD_SORT_OPTIONS.map((opt) => (
                <option key={opt.id} value={opt.id}>
                  Sort: {opt.label}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'))}
              aria-label={sortDir === 'asc' ? 'Sort ascending (switch to descending)' : 'Sort descending (switch to ascending)'}
              title={sortDir === 'asc' ? 'Ascending' : 'Descending'}
              className="px-2.5 py-1.5 border-l border-[#D0D5DD] text-[#0A0A0A] hover:bg-[#F7F7F5] transition-colors shrink-0"
            >
              {sortDir === 'asc' ? <ArrowUp className="w-4 h-4" /> : <ArrowDown className="w-4 h-4" />}
            </button>
          </div>

          <button
            type="button"
            onClick={() => setShowHistoryView((v) => !v)}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-md border transition-colors whitespace-nowrap shrink-0 tabular-nums ${
              showHistoryView
                ? 'bg-[#0A0A0A] text-[#FECD04] border-[#0A0A0A]'
                : 'bg-white text-[#0A0A0A] border-[#D0D5DD] hover:bg-[#F7F7F5]'
            }`}
          >
            <History className="w-3.5 h-3.5 shrink-0" />
            History ({crmHistory.length})
          </button>

          {hasActiveFilterOrSort && (
            <button
              type="button"
              onClick={resetFilters}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-[#525866] hover:text-[#0A0A0A] bg-[#F7F7F5] hover:bg-[#EFEFEB] border border-[#E5E5E2] rounded-md transition-colors whitespace-nowrap shrink-0"
            >
              <RotateCcw className="w-3.5 h-3.5 shrink-0" />
              Reset
            </button>
          )}

          <span className="text-xs font-medium text-[#687080] tabular-nums whitespace-nowrap">
            Showing {filteredRecords.length} of {activeCollection.length}
          </span>

          {isCrmAdmin && (
            <span className="inline-flex items-center px-2.5 py-1 text-[11px] font-semibold bg-[#0A0A0A] text-[#FECD04] rounded-md whitespace-nowrap">
              Admin · All agency leads
            </span>
          )}
        </div>

        {section === 'opportunities' && !showHistoryView && (
          <div className="inline-flex items-center p-1 bg-[#F2F4F7] rounded-md self-start lg:self-auto overflow-x-auto max-w-full shrink-0 no-scrollbar">
            <button
              type="button"
              onClick={() => setViewMode('kanban')}
              className={`inline-flex items-center gap-1.5 px-3 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap ${
                viewMode === 'kanban' ? 'bg-white text-[#0A0A0A] shadow-sm' : 'text-[#525866] hover:text-[#0A0A0A]'
              }`}
            >
              <Columns3 className="w-3.5 h-3.5" />
              Kanban
            </button>
            <button
              type="button"
              onClick={() => setViewMode('swimlanes')}
              className={`inline-flex items-center gap-1.5 px-3 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap ${
                viewMode === 'swimlanes' ? 'bg-white text-[#0A0A0A] shadow-sm' : 'text-[#525866] hover:text-[#0A0A0A]'
              }`}
            >
              <Rows3 className="w-3.5 h-3.5" />
              Swimlanes
            </button>
            <button
              type="button"
              onClick={() => setViewMode('list')}
              className={`inline-flex items-center gap-1.5 px-3 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap ${
                viewMode === 'list' ? 'bg-white text-[#0A0A0A] shadow-sm' : 'text-[#525866] hover:text-[#0A0A0A]'
              }`}
            >
              <List className="w-3.5 h-3.5" />
              List
            </button>
          </div>
        )}
      </div>

      {/* FULL CRM HISTORY VIEW */}
      {showHistoryView ? (
        <CrmHistoryTimeline
          entries={crmHistory}
          showFilterBar
          defaultEntityFilter={section === 'leads' ? 'lead' : 'opportunity'}
          emptyTitle="No CRM history yet"
          emptyDescription="Create, edit, convert, assign, or delete any lead, opportunity, or activity to start building your timeline."
        />
      ) : section === 'leads' ? (
        rawLeads.length === 0 ? (
          <div className="bg-white border border-[#E5E5E2] rounded-lg py-16 px-6 text-center">
            <h2 className="text-base font-semibold text-[#0A0A0A]">Capture your first lead</h2>
            <p className="mt-1.5 text-sm text-[#687080] max-w-md mx-auto">
              Track Lead ID, contact details, Website / IG / FB / GMB / LN links, run all 22 outreach and follow-up activities, then convert qualified leads into pipeline opportunities.
            </p>
            <button
              type="button"
              onClick={() => openNewModal('lead', 'new')}
              className="mt-5 inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-[#0A0A0A] hover:bg-[#222222] rounded-md"
            >
              <Plus className="w-4 h-4" />
              Create first lead
            </button>
          </div>
        ) : (
          <div className="bg-white border border-[#E5E5E2] rounded-lg overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[1040px]">
              <thead>
                <tr className="border-b border-[#E5E5E2] text-xs font-medium text-[#687080]">
                  <th className="py-3 pl-4 pr-2 w-10">
                    <input
                      type="checkbox"
                      aria-label="Select all visible leads"
                      disabled={editableFilteredLeadIds.length === 0 || bulkBusy}
                      checked={selectAllState.allSelected}
                      ref={(el) => {
                        if (el) el.indeterminate = selectAllState.someSelected;
                      }}
                      onChange={toggleSelectAll}
                      className="w-4 h-4 rounded border-[#D0D5DD] accent-[#0A0A0A] cursor-pointer disabled:opacity-40"
                    />
                  </th>
                  <th className="py-3 px-4">Lead ID</th>
                  <th className="py-3 px-4">Business &amp; Contact</th>
                  <th className="py-3 px-4">Owner</th>
                  <th className="py-3 px-4">Source / Service</th>
                  <th className="py-3 px-4">Channels</th>
                  <th className="py-3 px-4 text-right">Est. Value</th>
                  <th className="py-3 px-4">Activities &amp; Time</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5E5E2] text-sm">
                {filteredRecords.length === 0 ? (
                  <tr>
                    <td colSpan={9} className="py-10 text-center text-[#687080]">
                      No leads match your current filter.
                    </td>
                  </tr>
                ) : (
                  filteredRecords.map((lead) => {
                    const canBulkEdit =
                      isCrmAdmin ||
                      lead.ownerId === currentUserUid ||
                      lead.assignedToUid === currentUserUid;
                    const isSelected = selectedIds.has(lead.id);
                    const prog = activityStatsByLead.get(lead.id) ?? {
                      total: 0,
                      done: 0,
                      running: false,
                      seconds: 0,
                    };
                    const pct = prog.total > 0 ? Math.round((prog.done / prog.total) * 100) : 0;
                    const hasChannels = [
                      ['Web', lead.website],
                      ['IG', lead.socialIg],
                      ['FB', lead.socialFb],
                      ['GMB', lead.socialGmb],
                      ['LN', lead.socialLn],
                    ].filter(([, v]) => Boolean(v && v.trim())) as [string, string][];

                    return (
                      <tr
                        key={lead.id}
                        className={`transition-colors ${
                          isSelected
                            ? 'bg-[#FFFDF0]'
                            : lead.stage === 'lost'
                              ? 'bg-[#FEF2F2]/35 hover:bg-[#FEF2F2]/55'
                              : 'hover:bg-[#F7F7F5]'
                        }`}
                      >
                        <td className="py-3 pl-4 pr-2 w-10">
                          <input
                            type="checkbox"
                            aria-label={`Select lead ${lead.company}`}
                            disabled={!canBulkEdit || bulkBusy}
                            checked={isSelected}
                            onChange={() => toggleSelectOne(lead.id)}
                            className="w-4 h-4 rounded border-[#D0D5DD] accent-[#0A0A0A] cursor-pointer disabled:opacity-30"
                          />
                        </td>
                        <td className="py-3 px-4 whitespace-nowrap">
                          <span className="font-mono text-xs font-semibold text-[#0A0A0A]">
                            {lead.leadCode || '—'}
                          </span>
                          <span className="block text-[10px] font-mono text-[#687080] tabular-nums">
                            {lead.dateCreated || ''}
                          </span>
                        </td>
                        <td className="py-3 px-4">
                          <button
                            type="button"
                            onClick={() => openDrawer(lead, 'overview')}
                            className="text-left group"
                          >
                            <div className="flex flex-wrap items-center gap-1.5">
                              <p
                                className={`font-medium group-hover:text-[#8A6D00] ${
                                  lead.stage === 'lost'
                                    ? 'text-[#687080] line-through decoration-[#DC2626]/50'
                                    : 'text-[#0A0A0A]'
                                }`}
                              >
                                {lead.company}
                              </p>
                              {lead.stage === 'lost' && (
                                <span className="inline-flex items-center px-1.5 py-0.5 text-[10px] font-semibold rounded bg-[#FEE2E2] text-[#B91C1C] border border-[#FECACA]">
                                  Lost
                                </span>
                              )}
                            </div>
                            <p className="text-xs text-[#687080] tabular-nums">
                              {lead.contactName}
                              {lead.contactPhone ? ` · ${lead.contactPhone}` : ''}
                            </p>
                          </button>
                        </td>
                        <td className="py-3 px-4 text-xs text-[#525866]">
                          {lead.leadOwner || '—'}
                          <span className="block font-mono text-[10px] text-[#687080]">
                            {lead.businessUnit ?? 'ADCA'}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-xs text-[#525866]">
                          <p className="text-[#0A0A0A] font-medium truncate max-w-[180px]">
                            {lead.serviceType}
                          </p>
                          <p className="text-[#687080]">{lead.source}</p>
                          <div className="mt-1.5">
                            <LeadTagList
                              tags={lead.tags}
                              catalog={tagCatalog}
                              maxVisible={2}
                              disabled={!canBulkEdit || mutatingLeadId === lead.id}
                              onFilterByTag={(id) => setTagFilter(id)}
                              onUpdateTags={
                                canBulkEdit
                                  ? (next) => handleQuickUpdateTags(lead, next)
                                  : undefined
                              }
                            />
                          </div>
                        </td>
                        <td className="py-3 px-4">
                          {hasChannels.length === 0 ? (
                            <span className="text-xs text-[#8A92A0]">—</span>
                          ) : (
                            <div className="flex flex-wrap gap-1">
                              {hasChannels.map(([lbl, val]) => {
                                const safe = getSafeHttpUrl(val);
                                return safe ? (
                                  <a
                                    key={lbl}
                                    href={safe}
                                    target="_blank"
                                    rel="noreferrer"
                                    className="font-mono text-[10px] font-semibold px-1.5 py-0.5 rounded bg-[#F2F2EE] text-[#0A0A0A] hover:bg-[#FFF8D6]"
                                  >
                                    {lbl}
                                  </a>
                                ) : (
                                  <span
                                    key={lbl}
                                    title={val}
                                    className="font-mono text-[10px] font-medium px-1.5 py-0.5 rounded bg-[#F2F2EE] text-[#525866]"
                                  >
                                    {lbl}
                                  </span>
                                );
                              })}
                            </div>
                          )}
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums text-[#0A0A0A]">
                          {formatCurrency(lead.expectedRevenue, 'INR')}
                        </td>
                        <td className="py-3 px-4">
                          <div className="flex flex-col items-start gap-1.5">
                            <button
                              type="button"
                              onClick={() => openDrawer(lead, 'activities')}
                              className="inline-flex items-center gap-2 text-left hover:opacity-80"
                            >
                              <CheckSquare className="w-3.5 h-3.5 text-[#525866]" />
                              <div>
                                <span
                                  className={`font-mono text-xs font-semibold tabular-nums ${
                                    prog.running ? 'text-[#8A6D00]' : 'text-[#0A0A0A]'
                                  }`}
                                >
                                  {prog.total === 0 ? 'Add' : `${prog.done}/${prog.total}`}
                                  {prog.seconds > 0 && (
                                    <span className="ml-1 font-normal text-[#687080]">
                                      · {formatDurationSeconds(prog.seconds)}
                                    </span>
                                  )}
                                </span>
                                <div className="w-16 h-1 bg-[#E5E5E2] rounded-full overflow-hidden mt-0.5">
                                  <div
                                    className="h-full bg-[#FECD04]"
                                    style={{ width: `${pct}%` }}
                                  />
                                </div>
                              </div>
                            </button>
                            {renderLeadTimerControl(lead, canBulkEdit, 'xs')}
                          </div>
                        </td>
                        <td className="py-3 px-4 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1">
                            {lead.stage === 'lost' ? (
                              canBulkEdit && (
                                <button
                                  type="button"
                                  disabled={mutatingLeadId === lead.id}
                                  onClick={() => void handleStageChange(lead, 'new')}
                                  className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-[#0A0A0A] bg-white border border-[#D0D5DD] hover:bg-[#F7F7F5] rounded transition-colors disabled:opacity-60"
                                >
                                  <RotateCcw className="w-3 h-3" />
                                  Reopen
                                </button>
                              )
                            ) : (
                              <>
                                <button
                                  type="button"
                                  disabled={mutatingLeadId === lead.id}
                                  onClick={() => void handleConvertToOpportunity(lead)}
                                  className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-[#0A0A0A] bg-[#FECD04] hover:bg-[#E5B800] rounded transition-colors disabled:opacity-60"
                                >
                                  {mutatingLeadId === lead.id ? 'Saving...' : 'Convert'}
                                  <ArrowRight className="w-3 h-3" />
                                </button>
                                {canBulkEdit && (
                                  <button
                                    type="button"
                                    disabled={mutatingLeadId === lead.id}
                                    onClick={() => void handleStageChange(lead, 'lost')}
                                    aria-label={`Mark lead ${lead.company} as lost`}
                                    title="Mark lead as Lost"
                                    className="inline-flex items-center gap-1 px-2 py-1 text-xs font-semibold text-[#DC2626] bg-white border border-[#FECACA] hover:bg-[#FEF2F2] rounded transition-colors disabled:opacity-60"
                                  >
                                    <XCircle className="w-3 h-3" />
                                    Lost
                                  </button>
                                )}
                              </>
                            )}
                            <button
                              type="button"
                              onClick={() => openEditModal(lead)}
                              aria-label={`Edit lead ${lead.company}`}
                              title="Edit lead"
                              className="p-1.5 text-[#687080] hover:text-[#0A0A0A] rounded"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => openDrawer(lead, 'history')}
                              aria-label={`History for ${lead.company}`}
                              title="View history"
                              className="p-1.5 text-[#687080] hover:text-[#0A0A0A] rounded"
                            >
                              <History className="w-3.5 h-3.5" />
                            </button>
                            {(lead.ownerId === currentUserUid || isCrmAdmin) && (
                              <button
                                type="button"
                                onClick={() => onDeleteLead(lead)}
                                aria-label={`Delete lead ${lead.company}`}
                                title="Delete lead"
                                className="p-1.5 text-[#687080] hover:text-[#DC2626] rounded"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        )
      ) : opportunities.length === 0 ? (
        <div className="bg-white border border-[#E5E5E2] rounded-lg py-16 px-6 text-center">
          <h2 className="text-base font-semibold text-[#0A0A0A]">No opportunities yet</h2>
          <p className="mt-1.5 text-sm text-[#687080] max-w-md mx-auto">
            Convert a qualified lead from the Leads tab or create an opportunity directly to track Kanban pipeline revenue and quotations.
          </p>
          <button
            type="button"
            onClick={() => openNewModal('opportunity', 'qualified')}
            className="mt-5 inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-[#0A0A0A] hover:bg-[#222222] rounded-md"
          >
            <Plus className="w-4 h-4" />
            Create first opportunity
          </button>
        </div>
      ) : viewMode === 'kanban' ? (
        <div className="overflow-x-auto pb-2 snap-x snap-mandatory -mx-1 px-1">
          <div className="grid grid-flow-col auto-cols-[min(276px,82vw)] sm:auto-cols-[276px] gap-3 sm:gap-4 min-w-max">
            {PIPELINE_STAGES.filter((s) => stageFilter === 'all' || s.id === stageFilter).map((stage) => {
              const stageLeads = filteredRecords.filter((l) => l.stage === stage.id);
              const metrics = computeSwimlaneMetrics(filteredRecords, stage.id);
              const isDropActive = dragOverStage === stage.id;
              const isStagePulsed = pulsedStage?.stage === stage.id;
              return (
                <section
                  key={stage.id}
                  aria-label={`${stage.label} stage`}
                  onDragOver={(e) => handleStageDragOver(e, stage.id)}
                  onDragLeave={(e) => handleStageDragLeave(e, stage.id)}
                  onDrop={(e) => handleStageDrop(e, stage.id)}
                  className={`snap-start rounded-lg p-3 flex flex-col min-h-[340px] transition-all duration-200 border-2 ${
                    isDropActive
                      ? 'bg-[#FFFBEB] border-dashed border-[#D97706] ring-2 ring-[#FECD04]/60 shadow-[0_12px_28px_-14px_rgba(217,119,6,0.45)] -translate-y-0.5'
                      : 'bg-[#F2F4F7] border-transparent'
                  }`}
                >
                  <div className="flex items-baseline justify-between gap-2 px-1 pb-3 border-b border-[#E5E5E2]">
                    <div className="min-w-0">
                      <h2 className={`text-sm font-semibold ${stage.accentClass}`}>{stage.label}</h2>
                      <p
                        key={isStagePulsed ? `bump-${pulsedStage?.nonce}` : 'static'}
                        className={`text-xs font-mono text-[#687080] tabular-nums mt-0.5 ${
                          isStagePulsed ? 'opp-stage-badge-bump' : ''
                        }`}
                      >
                        {formatCurrency(metrics.totalValue, 'INR')} · {metrics.count}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => openNewModal('opportunity', stage.id)}
                      aria-label={`Add opportunity to ${stage.label}`}
                      className="p-1.5 text-[#687080] hover:text-[#0A0A0A] rounded transition-colors shrink-0"
                    >
                      <Plus className="w-4 h-4" />
                    </button>
                  </div>

                  <div className="mt-3 space-y-2.5 flex-1">
                    {isDropActive && stageLeads.length > 0 && (
                      <div className="opp-drop-slot rounded-md border-2 border-dashed border-[#D97706] bg-[#FEF3C7]/60 px-3 py-3 text-center text-[11px] font-semibold text-[#92400E]">
                        Drop to move into {stage.label}
                      </div>
                    )}
                    {stageLeads.length === 0 ? (
                      <div
                        className={`rounded-md border border-dashed px-3 py-6 text-center text-xs transition-all duration-200 ${
                          isDropActive
                            ? 'opp-drop-slot border-[#D97706] bg-[#FEF3C7]/55 font-semibold text-[#92400E]'
                            : 'border-[#D0D5DD] text-[#687080]'
                        }`}
                      >
                        {isDropActive ? `Drop to move to ${stage.label}` : `No deals in ${stage.label}.`}
                      </div>
                    ) : (
                      stageLeads.map((lead) => {
                        const canBulkEdit =
                          isCrmAdmin ||
                          lead.ownerId === currentUserUid ||
                          lead.assignedToUid === currentUserUid;
                        const isSelected = selectedIds.has(lead.id);
                        const isDragging = draggingLeadId === lead.id;
                        const landedInfo = landedLeads.get(lead.id);
                        const isLanded = Boolean(landedInfo && landedInfo.stage === stage.id);
                        const prog = activityStatsByLead.get(lead.id) ?? {
                          total: 0,
                          done: 0,
                          running: false,
                          seconds: 0,
                        };
                        return (
                          <article
                            key={lead.id}
                            draggable={canBulkEdit && mutatingLeadId !== lead.id}
                            onDragStart={(e) => canBulkEdit && handleCardDragStart(e, lead)}
                            onDragEnd={handleCardDragEnd}
                            className={`opp-card-lift bg-white border rounded-md p-3.5 ${
                              isDragging
                                ? 'opp-card-dragging'
                                : isLanded
                                  ? stage.id === 'won'
                                    ? 'opp-card-won'
                                    : 'opp-card-landed'
                                  : isSelected
                                    ? 'border-[#0A0A0A] ring-1 ring-[#FECD04] bg-[#FFFDF4]'
                                    : 'border-[#E5E5E2] hover:border-[#D0D5DD]'
                            } ${canBulkEdit ? 'cursor-grab active:cursor-grabbing' : ''}`}
                          >
                            {isLanded && (
                              <div className="mb-1.5 flex justify-end">
                                <span
                                  className={`opp-move-chip inline-flex items-center rounded px-1.5 py-0.5 text-[10px] font-semibold ${
                                    stage.id === 'won'
                                      ? 'bg-[#DCFCE7] text-[#15803D]'
                                      : 'bg-[#FEF3C7] text-[#92400E]'
                                  }`}
                                >
                                  {stage.id === 'won' ? 'Won!' : `Moved → ${stage.label}`}
                                </span>
                              </div>
                            )}
                            <div className="flex items-start gap-2">
                              {canBulkEdit && (
                                <div className="flex flex-col items-center gap-1.5 pt-0.5 shrink-0">
                                  <GripVertical
                                    className="w-3.5 h-3.5 text-[#9CA3AF]"
                                    aria-hidden="true"
                                  />
                                  <input
                                    type="checkbox"
                                    aria-label={`Select opportunity ${lead.title}`}
                                    disabled={bulkBusy}
                                    checked={isSelected}
                                    onChange={() => toggleSelectOne(lead.id)}
                                    className="w-3.5 h-3.5 rounded border-[#D0D5DD] accent-[#0A0A0A] cursor-pointer"
                                  />
                                </div>
                              )}
                              <div className="w-full min-w-0">
                                <button
                                  type="button"
                                  onClick={() => openDrawer(lead, 'overview')}
                                  className="text-left w-full min-w-0"
                                >
                                  <div className="flex items-center justify-between gap-2">
                                    <span className="font-mono text-[10px] font-semibold text-[#687080]">
                                      {lead.leadCode || lead.businessUnit || 'ADCA'}
                                    </span>
                                    <span className="font-mono text-[10px] text-[#525866] tabular-nums">
                                      {prog.done}/{prog.total} act.
                                      {prog.seconds > 0 ? ` · ${formatDurationSeconds(prog.seconds)}` : ''}
                                    </span>
                                  </div>
                                  <h3 className="mt-1 text-sm font-semibold text-[#0A0A0A] leading-snug">
                                    {lead.title}
                                  </h3>
                                  <p className="mt-0.5 text-xs text-[#525866] truncate">{lead.company}</p>
                                  <p className="mt-2 font-mono text-sm font-semibold text-[#0A0A0A] tabular-nums">
                                    {formatCurrency(lead.expectedRevenue, 'INR')}
                                  </p>
                                  <p className="mt-1 text-xs text-[#687080] truncate tabular-nums">
                                    {lead.probability}% · {lead.serviceType}
                                  </p>
                                </button>
                                <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                                  <LeadTagList
                                    tags={lead.tags}
                                    catalog={tagCatalog}
                                    maxVisible={3}
                                    disabled={!canBulkEdit || mutatingLeadId === lead.id}
                                    onFilterByTag={(id) => setTagFilter(id)}
                                    onUpdateTags={
                                      canBulkEdit
                                        ? (next) => handleQuickUpdateTags(lead, next)
                                        : undefined
                                    }
                                  />
                                  {renderLeadTimerControl(lead, canBulkEdit, 'xs')}
                                </div>
                              </div>
                            </div>
                            <div className="mt-3 pt-2.5 border-t border-[#F0F1F4] flex items-center justify-between gap-2">
                              <label htmlFor={`move-${lead.id}`} className="sr-only">
                                Move {lead.title} stage
                              </label>
                              <select
                                id={`move-${lead.id}`}
                                value={lead.stage}
                                disabled={mutatingLeadId === lead.id}
                                onChange={(e) => void handleStageChange(lead, e.target.value as LeadStage)}
                                className="text-xs bg-transparent text-[#525866] hover:text-[#0A0A0A] focus:outline-none cursor-pointer min-w-0 flex-1 truncate disabled:opacity-60"
                              >
                                {PIPELINE_STAGES.map((st) => (
                                  <option key={st.id} value={st.id}>
                                    Move to {st.label}
                                  </option>
                                ))}
                              </select>
                              <div className="inline-flex items-center gap-0.5 shrink-0">
                                <button
                                  type="button"
                                  onClick={() => openEditModal(lead)}
                                  aria-label={`Edit opportunity ${lead.title}`}
                                  title="Edit"
                                  className="p-1.5 text-[#687080] hover:text-[#0A0A0A] rounded"
                                >
                                  <Pencil className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => openDrawer(lead, 'history')}
                                  aria-label={`History for ${lead.title}`}
                                  title="History"
                                  className="p-1.5 text-[#687080] hover:text-[#0A0A0A] rounded"
                                >
                                  <History className="w-3.5 h-3.5" />
                                </button>
                                {(lead.ownerId === currentUserUid || isCrmAdmin) && (
                                  <button
                                    type="button"
                                    onClick={() => onDeleteLead(lead)}
                                    aria-label={`Delete opportunity ${lead.title}`}
                                    title="Delete"
                                    className="p-1.5 text-[#687080] hover:text-[#DC2626] rounded"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                )}
                              </div>
                            </div>
                          </article>
                        );
                      })
                    )}
                  </div>
                </section>
              );
            })}
          </div>
        </div>
      ) : viewMode === 'swimlanes' ? (
        <div className="space-y-3">
          {PIPELINE_STAGES.filter((s) => stageFilter === 'all' || s.id === stageFilter).map((stage) => {
            const stageLeads = filteredRecords.filter((l) => l.stage === stage.id);
            const metrics = computeSwimlaneMetrics(filteredRecords, stage.id);
            const isCollapsed = collapsedStages.has(stage.id);
            const isDropActive = dragOverStage === stage.id;
            const isStagePulsed = pulsedStage?.stage === stage.id;
            return (
              <section
                key={stage.id}
                aria-label={`${stage.label} swimlane`}
                onDragOver={(e) => handleStageDragOver(e, stage.id)}
                onDragLeave={(e) => handleStageDragLeave(e, stage.id)}
                onDrop={(e) => handleStageDrop(e, stage.id)}
                className={`rounded-lg border-2 transition-all duration-200 overflow-hidden ${
                  isDropActive
                    ? 'border-dashed border-[#D97706] bg-[#FFFBEB] ring-2 ring-[#FECD04]/60 shadow-[0_12px_28px_-14px_rgba(217,119,6,0.42)]'
                    : 'border-[#E5E5E2] bg-white'
                }`}
              >
                <div
                  className={`flex flex-wrap items-center justify-between gap-3 px-4 py-3 border-b transition-colors ${
                    isDropActive ? 'border-[#FCD34D] bg-[#FEF3C7]/60' : 'border-[#E5E5E2] bg-[#FAF9F7]'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => toggleSwimlaneCollapsed(stage.id)}
                    aria-expanded={!isCollapsed}
                    className="flex items-center gap-2.5 text-left min-w-0 flex-1"
                  >
                    {isCollapsed ? (
                      <ChevronRight className="w-4 h-4 text-[#525866] shrink-0 transition-transform duration-200" />
                    ) : (
                      <ChevronDown className="w-4 h-4 text-[#525866] shrink-0 transition-transform duration-200" />
                    )}
                    <h2 className={`text-sm font-semibold ${stage.accentClass}`}>{stage.label}</h2>
                    <span
                      key={isStagePulsed ? `swim-bump-${pulsedStage?.nonce}` : 'swim-static'}
                      className={`inline-flex items-center rounded border border-[#E5E5E2] bg-white px-2 py-0.5 font-mono text-[11px] font-semibold text-[#0A0A0A] tabular-nums ${
                        isStagePulsed ? 'opp-stage-badge-bump' : ''
                      }`}
                    >
                      {metrics.count}
                    </span>
                    {isDropActive && (
                      <span className="opp-drop-slot rounded bg-[#0A0A0A] px-2 py-0.5 text-[10px] font-semibold text-[#FECD04]">
                        Drop to move here
                      </span>
                    )}
                  </button>

                  <div className="flex flex-wrap items-center gap-3 text-xs font-mono tabular-nums">
                    <span className="text-[#0A0A0A] font-semibold">
                      {formatCurrency(metrics.totalValue, 'INR')}
                    </span>
                    <span className="text-[#687080]">
                      Weighted: {formatCurrency(metrics.weightedValue, 'INR')}
                    </span>
                    <button
                      type="button"
                      onClick={() => openNewModal('opportunity', stage.id)}
                      className="inline-flex items-center gap-1 rounded border border-[#D0D5DD] bg-white px-2.5 py-1 font-sans text-xs font-semibold text-[#0A0A0A] hover:border-[#0A0A0A] hover:bg-[#FFFBEB] transition-colors"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      Add
                    </button>
                  </div>
                </div>

                <div className="opp-swimlane-collapse" data-open={isCollapsed ? 'false' : 'true'}>
                  <div className="opp-swimlane-collapse-inner">
                  <div className="p-4">
                    {isDropActive && stageLeads.length > 0 && (
                      <div className="opp-drop-slot mb-3 rounded-md border-2 border-dashed border-[#D97706] bg-[#FEF3C7]/60 px-4 py-2.5 text-center text-xs font-semibold text-[#92400E]">
                        Release to drop into {stage.label}
                      </div>
                    )}
                    {stageLeads.length === 0 ? (
                      <div
                        className={`rounded-md border border-dashed px-4 py-6 text-center text-xs transition-all duration-200 ${
                          isDropActive
                            ? 'opp-drop-slot border-[#D97706] bg-[#FEF3C7]/55 font-semibold text-[#92400E]'
                            : 'border-[#D6D6D1] bg-[#FAF9F7] text-[#687080]'
                        }`}
                      >
                        {isDropActive
                          ? `Release to move opportunity into ${stage.label}`
                          : `Drag an opportunity card here or click Add to populate ${stage.label}.`}
                      </div>
                    ) : (
                      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4 gap-3">
                        {stageLeads.map((lead) => {
                          const canBulkEdit =
                            isCrmAdmin ||
                            lead.ownerId === currentUserUid ||
                            lead.assignedToUid === currentUserUid;
                          const isSelected = selectedIds.has(lead.id);
                          const isDragging = draggingLeadId === lead.id;
                          const landedInfo = landedLeads.get(lead.id);
                          const isLanded = Boolean(landedInfo && landedInfo.stage === stage.id);
                          const prog = activityStatsByLead.get(lead.id) ?? {
                            total: 0,
                            done: 0,
                            running: false,
                            seconds: 0,
                          };
                          return (
                            <article
                              key={lead.id}
                              draggable={canBulkEdit && mutatingLeadId !== lead.id}
                              onDragStart={(e) => canBulkEdit && handleCardDragStart(e, lead)}
                              onDragEnd={handleCardDragEnd}
                              className={`opp-card-lift flex flex-col justify-between rounded-md border p-3.5 ${
                                isDragging
                                  ? 'opp-card-dragging bg-white'
                                  : isLanded
                                    ? stage.id === 'won'
                                      ? 'opp-card-won'
                                      : 'opp-card-landed'
                                    : isSelected
                                      ? 'border-[#0A0A0A] ring-1 ring-[#FECD04] bg-[#FFFDF4]'
                                      : 'border-[#E5E5E2] bg-white hover:border-[#0A0A0A]/40'
                              } ${canBulkEdit ? 'cursor-grab active:cursor-grabbing' : ''}`}
                            >
                              {isLanded && (
                                <div className="mb-1.5 flex justify-end">
                                  <span
                                    className={`opp-move-chip inline-flex items-center rounded px-1.5 py-0.5 text-[10px] font-semibold ${
                                      stage.id === 'won'
                                        ? 'bg-[#DCFCE7] text-[#15803D]'
                                        : 'bg-[#FEF3C7] text-[#92400E]'
                                    }`}
                                  >
                                    {stage.id === 'won' ? 'Won!' : `Moved → ${stage.label}`}
                                  </span>
                                </div>
                              )}
                              <div className="flex items-start gap-2">
                                {canBulkEdit && (
                                  <div className="flex flex-col items-center gap-1.5 pt-0.5 shrink-0">
                                    <GripVertical
                                      className="w-3.5 h-3.5 text-[#9CA3AF]"
                                      aria-hidden="true"
                                    />
                                    <input
                                      type="checkbox"
                                      aria-label={`Select opportunity ${lead.title}`}
                                      disabled={bulkBusy}
                                      checked={isSelected}
                                      onChange={() => toggleSelectOne(lead.id)}
                                      className="w-3.5 h-3.5 rounded border-[#D0D5DD] accent-[#0A0A0A] cursor-pointer"
                                    />
                                  </div>
                                )}
                                <div className="min-w-0 flex-1">
                                  <button
                                    type="button"
                                    onClick={() => openDrawer(lead, 'overview')}
                                    className="text-left w-full min-w-0"
                                  >
                                    <div className="flex items-center justify-between gap-2">
                                      <span className="font-mono text-[10px] font-semibold text-[#687080]">
                                        {lead.leadCode || lead.businessUnit || 'ADCA'}
                                      </span>
                                      <span className="font-mono text-[10px] text-[#525866] tabular-nums">
                                        {prog.done}/{prog.total} act.
                                      </span>
                                    </div>
                                    <h3 className="mt-1 text-sm font-semibold text-[#0A0A0A] leading-snug truncate">
                                      {lead.title}
                                    </h3>
                                    <p className="text-xs text-[#525866] truncate">
                                      {lead.company}
                                      {lead.leadOwner ? ` · ${lead.leadOwner}` : ''}
                                    </p>
                                    <div className="mt-2 flex items-baseline justify-between gap-2">
                                      <span className="font-mono text-sm font-semibold text-[#0A0A0A] tabular-nums">
                                        {formatCurrency(lead.expectedRevenue, 'INR')}
                                      </span>
                                      <span className="text-[11px] text-[#687080] tabular-nums">
                                        {lead.probability}%
                                      </span>
                                    </div>
                                  </button>
                                  <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                                    <LeadTagList
                                      tags={lead.tags}
                                      catalog={tagCatalog}
                                      maxVisible={3}
                                      disabled={!canBulkEdit || mutatingLeadId === lead.id}
                                      onFilterByTag={(id) => setTagFilter(id)}
                                      onUpdateTags={
                                        canBulkEdit
                                          ? (next) => handleQuickUpdateTags(lead, next)
                                          : undefined
                                      }
                                    />
                                    {renderLeadTimerControl(lead, canBulkEdit, 'xs')}
                                  </div>
                                </div>
                              </div>

                              <div className="mt-3 pt-2.5 border-t border-[#F0F1F4] flex items-center justify-between gap-2">
                                <label htmlFor={`swim-move-${lead.id}`} className="sr-only">
                                  Move {lead.title} stage
                                </label>
                                <select
                                  id={`swim-move-${lead.id}`}
                                  value={lead.stage}
                                  disabled={mutatingLeadId === lead.id}
                                  onChange={(e) => void handleStageChange(lead, e.target.value as LeadStage)}
                                  className="text-xs bg-transparent text-[#525866] hover:text-[#0A0A0A] focus:outline-none cursor-pointer min-w-0 flex-1 truncate disabled:opacity-60"
                                >
                                  {PIPELINE_STAGES.map((st) => (
                                    <option key={st.id} value={st.id}>
                                      Move to {st.label}
                                    </option>
                                  ))}
                                </select>
                                <div className="inline-flex items-center gap-0.5 shrink-0">
                                  <button
                                    type="button"
                                    onClick={() => openEditModal(lead)}
                                    aria-label={`Edit opportunity ${lead.title}`}
                                    title="Edit"
                                    className="p-1.5 text-[#687080] hover:text-[#0A0A0A] rounded"
                                  >
                                    <Pencil className="w-3.5 h-3.5" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => openDrawer(lead, 'history')}
                                    aria-label={`History for ${lead.title}`}
                                    title="History"
                                    className="p-1.5 text-[#687080] hover:text-[#0A0A0A] rounded"
                                  >
                                    <History className="w-3.5 h-3.5" />
                                  </button>
                                  {(lead.ownerId === currentUserUid || isCrmAdmin) && (
                                    <button
                                      type="button"
                                      onClick={() => onDeleteLead(lead)}
                                      aria-label={`Delete opportunity ${lead.title}`}
                                      title="Delete"
                                      className="p-1.5 text-[#687080] hover:text-[#DC2626] rounded"
                                    >
                                      <Trash2 className="w-3.5 h-3.5" />
                                    </button>
                                  )}
                                </div>
                              </div>
                            </article>
                          );
                        })}
                      </div>
                    )}
                  </div>
                  </div>
                </div>
              </section>
            );
          })}
        </div>
      ) : (
        <div className="bg-white border border-[#E5E5E2] rounded-lg overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[840px]">
            <thead>
              <tr className="border-b border-[#E5E5E2] text-xs font-medium text-[#687080]">
                <th className="py-3 pl-4 pr-2 w-10">
                  <input
                    type="checkbox"
                    aria-label="Select all visible opportunities"
                    disabled={editableFilteredLeadIds.length === 0 || bulkBusy}
                    checked={selectAllState.allSelected}
                    ref={(el) => {
                      if (el) el.indeterminate = selectAllState.someSelected;
                    }}
                    onChange={toggleSelectAll}
                    className="w-4 h-4 rounded border-[#D0D5DD] accent-[#0A0A0A] cursor-pointer disabled:opacity-40"
                  />
                </th>
                <th className="py-3 px-4">ID</th>
                <th className="py-3 px-4">Opportunity</th>
                <th className="py-3 px-4">Business &amp; Contact</th>
                <th className="py-3 px-4">Service</th>
                <th className="py-3 px-4">Stage</th>
                <th className="py-3 px-4">Activities &amp; Time</th>
                <th className="py-3 px-4 text-right">Est. Value</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E5E5E2] text-sm">
              {filteredRecords.map((lead) => {
                const canBulkEdit =
                  isCrmAdmin ||
                  lead.ownerId === currentUserUid ||
                  lead.assignedToUid === currentUserUid;
                const isSelected = selectedIds.has(lead.id);
                const prog = activityStatsByLead.get(lead.id) ?? {
                  total: 0,
                  done: 0,
                  running: false,
                  seconds: 0,
                };
                return (
                  <tr
                    key={lead.id}
                    className={`transition-colors ${
                      isSelected ? 'bg-[#FFFDF0]' : 'hover:bg-[#F7F7F5]'
                    }`}
                  >
                    <td className="py-3 pl-4 pr-2 w-10">
                      <input
                        type="checkbox"
                        aria-label={`Select opportunity ${lead.title}`}
                        disabled={!canBulkEdit || bulkBusy}
                        checked={isSelected}
                        onChange={() => toggleSelectOne(lead.id)}
                        className="w-4 h-4 rounded border-[#D0D5DD] accent-[#0A0A0A] cursor-pointer disabled:opacity-30"
                      />
                    </td>
                    <td className="py-3 px-4 font-mono text-xs text-[#687080]">
                      {lead.leadCode || '—'}
                    </td>
                    <td className="py-3 px-4">
                      <button
                        type="button"
                        onClick={() => openDrawer(lead, 'overview')}
                        className="font-medium text-[#0A0A0A] hover:text-[#8A6D00] text-left"
                      >
                        {lead.title}
                      </button>
                    </td>
                    <td className="py-3 px-4 text-[#525866]">
                      {lead.company}
                      <span className="text-[#687080]"> · {lead.contactName}</span>
                    </td>
                    <td className="py-3 px-4 text-[#525866]">
                      <div>{lead.serviceType}</div>
                      <div className="mt-1">
                        <LeadTagList
                          tags={lead.tags}
                          catalog={tagCatalog}
                          maxVisible={2}
                          disabled={!canBulkEdit || mutatingLeadId === lead.id}
                          onFilterByTag={(id) => setTagFilter(id)}
                          onUpdateTags={
                            canBulkEdit
                              ? (next) => handleQuickUpdateTags(lead, next)
                              : undefined
                          }
                        />
                      </div>
                    </td>
                    <td className="py-3 px-4">
                      <select
                        aria-label={`Stage for ${lead.title}`}
                        value={lead.stage}
                        disabled={mutatingLeadId === lead.id}
                        onChange={(e) => void handleStageChange(lead, e.target.value as LeadStage)}
                        className="text-xs font-medium text-[#0A0A0A] bg-transparent border border-[#E5E5E2] rounded px-2 py-1 disabled:opacity-60"
                      >
                        {PIPELINE_STAGES.map((st) => (
                          <option key={st.id} value={st.id}>
                            {st.label}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="py-3 px-4">
                      <div className="flex flex-col items-start gap-1">
                        <button
                          type="button"
                          onClick={() => openDrawer(lead, 'activities')}
                          className={`font-mono text-xs underline underline-offset-2 tabular-nums ${
                            prog.running ? 'text-[#8A6D00] font-semibold' : 'text-[#0A0A0A]'
                          }`}
                        >
                          {prog.done}/{prog.total}
                          {prog.seconds > 0 && (
                            <span className="ml-1 font-normal text-[#687080]">
                              · {formatDurationSeconds(prog.seconds)}
                            </span>
                          )}
                        </button>
                        {renderLeadTimerControl(lead, canBulkEdit, 'xs')}
                      </div>
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-[#0A0A0A]">
                      {formatCurrency(lead.expectedRevenue, 'INR')}
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => openEditModal(lead)}
                          aria-label={`Edit opportunity ${lead.title}`}
                          title="Edit opportunity"
                          className="p-1.5 text-[#687080] hover:text-[#0A0A0A] rounded"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => openDrawer(lead, 'history')}
                          aria-label={`History for ${lead.title}`}
                          title="View history"
                          className="p-1.5 text-[#687080] hover:text-[#0A0A0A] rounded"
                        >
                          <History className="w-3.5 h-3.5" />
                        </button>
                        {(lead.ownerId === currentUserUid || isCrmAdmin) && (
                          <button
                            type="button"
                            onClick={() => onDeleteLead(lead)}
                            aria-label={`Delete opportunity ${lead.title}`}
                            title="Delete opportunity"
                            className="p-1.5 text-[#687080] hover:text-[#DC2626] rounded"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* Pipeline Chart (Opportunities view) */}
      {section === 'opportunities' && opportunities.length > 0 && (
        <section className="min-w-0 bg-white border border-[#E5E5E2] rounded-lg p-4 sm:p-6">
          <h2 className="text-sm font-semibold text-[#0A0A0A]">Pipeline value by stage</h2>
          <p className="text-xs text-[#687080] mt-0.5">Active and won opportunity totals (INR ₹)</p>
          <div className="mt-4 h-52 w-full min-w-0">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                <XAxis dataKey="stage" tick={{ fill: '#525866', fontSize: 11 }} axisLine={{ stroke: '#E4E6EB' }} tickLine={false} interval={0} />
                <YAxis tick={{ fill: '#687080', fontSize: 11 }} axisLine={false} tickLine={false} width={54} />
                <Tooltip
                  formatter={(val) => [formatCurrency(Number(val), 'INR'), 'Total']}
                  contentStyle={{ borderColor: '#E4E6EB', borderRadius: 6, fontSize: 12 }}
                />
                <Bar dataKey="value" fill="#FECD04" radius={[4, 4, 0, 0]} maxBarSize={48} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>
      )}

      {/* Lead / Opportunity Detail Slide-over Drawer */}
      {activeSelected && (
        <div className="fixed inset-0 z-40 flex justify-end bg-[#14161A]/35">
          <div
            role="dialog"
            aria-modal="true"
            aria-label={`Details for ${activeSelected.company}`}
            className="w-full max-w-xl bg-white h-full border-l border-[#E5E5E2] overflow-y-auto px-4 pb-6 pt-0 sm:px-6 flex flex-col"
          >
            <div className="sticky top-0 z-10 bg-white pt-4 sm:pt-5 pb-4 border-b border-[#E5E5E2] flex items-start justify-between gap-2 sm:gap-4">
              <div className="min-w-0 flex-1">
                <p className="text-[11px] sm:text-xs text-[#687080] font-mono truncate">
                  {activeSelected.leadCode ? `${activeSelected.leadCode} · ` : ''}
                  {getLeadRecordType(activeSelected) === 'lead' ? 'LEAD' : 'OPPORTUNITY'} ·{' '}
                  {STAGE_LABELS[activeSelected.stage]}
                </p>
                <h2 className="mt-0.5 font-display text-base sm:text-lg font-semibold text-[#0A0A0A] truncate">
                  {activeSelected.company}
                </h2>
                <p className="text-xs sm:text-sm text-[#525866] truncate">{activeSelected.title}</p>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    openEditModal(activeSelected);
                    setSelectedLead(null);
                  }}
                  aria-label="Edit record"
                  title="Edit"
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-[#0A0A0A] bg-white border border-[#D0D5DD] hover:bg-[#F7F7F5] rounded-md transition-colors"
                >
                  <Pencil className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Edit</span>
                </button>
                {(activeSelected.ownerId === currentUserUid || isCrmAdmin) && (
                  <button
                    type="button"
                    onClick={() => {
                      onDeleteLead(activeSelected);
                      setSelectedLead(null);
                    }}
                    aria-label="Delete record"
                    title="Delete"
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-[#DC2626] bg-white border border-[#FECACA] hover:bg-[#FEF2F2] rounded-md transition-colors"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span className="hidden sm:inline">Delete</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setSelectedLead(null)}
                  aria-label="Close detail panel"
                  className="p-1.5 text-[#687080] hover:text-[#0A0A0A] hover:bg-[#F7F7F5] rounded-md shrink-0"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Drawer Tabs */}
            <div className="mt-4 grid grid-cols-3 gap-1 p-1 bg-[#F2F2EE] rounded-md">
              <button
                type="button"
                onClick={() => setDrawerTab('overview')}
                className={`py-1.5 px-1 text-[11px] sm:text-xs font-semibold rounded whitespace-nowrap truncate transition-colors ${
                  drawerTab === 'overview' ? 'bg-[#0A0A0A] text-white' : 'text-[#525866] hover:text-[#0A0A0A]'
                }`}
              >
                Details
              </button>
              <button
                type="button"
                onClick={() => setDrawerTab('activities')}
                className={`py-1.5 px-1 text-[11px] sm:text-xs font-semibold rounded whitespace-nowrap truncate transition-colors tabular-nums ${
                  drawerTab === 'activities' ? 'bg-[#0A0A0A] text-white' : 'text-[#525866] hover:text-[#0A0A0A]'
                }`}
              >
                Activities ({activityStatsByLead.get(activeSelected.id)?.total ?? 0})
              </button>
              <button
                type="button"
                onClick={() => setDrawerTab('history')}
                className={`py-1.5 px-1 text-[11px] sm:text-xs font-semibold rounded whitespace-nowrap truncate transition-colors tabular-nums ${
                  drawerTab === 'history' ? 'bg-[#0A0A0A] text-white' : 'text-[#525866] hover:text-[#0A0A0A]'
                }`}
              >
                History (
                {
                  crmHistory.filter(
                    (h) => h.leadId === activeSelected.id || h.entityId === activeSelected.id
                  ).length
                }
                )
              </button>
            </div>

            <div className="py-5 flex-1 space-y-5">
              {drawerTab === 'history' ? (
                <CrmHistoryTimeline
                  entries={crmHistory.filter(
                    (h) => h.leadId === activeSelected.id || h.entityId === activeSelected.id
                  )}
                  emptyTitle="No history for this record yet"
                  emptyDescription="Any edit, stage change, activity update, timer log, or assignment will show up here automatically."
                />
              ) : drawerTab === 'activities' ? (
                <LeadActivitiesPanel
                  lead={activeSelected}
                  isLeadRecord={getLeadRecordType(activeSelected) === 'lead'}
                  activities={leadActivities.filter((a) => a.leadId === activeSelected.id)}
                  assignableUsers={assignableUsers}
                  currentUserUid={currentUserUid}
                  currentUserName={currentUserName}
                  isCrmAdmin={isCrmAdmin}
                  activityConfig={activityConfig}
                  onCreateActivity={onCreateActivity}
                  onUpdateActivity={onUpdateActivity}
                  onUpdateActivityStatus={onUpdateActivityStatus}
                  onStartTimer={onStartTimer}
                  onStopTimer={onStopTimer}
                  onReassignActivity={onReassignActivity}
                  onDeleteActivity={onDeleteActivity}
                  onConvertToOpportunity={handleConvertToOpportunity}
                />
              ) : (
                <>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4 pb-4 border-b border-[#E5E5E2]">
                    <div>
                      <p className="text-xs text-[#687080]">Estimated value</p>
                      <p className="mt-1 font-mono text-lg font-semibold text-[#0A0A0A] tabular-nums">
                        {formatCurrency(activeSelected.expectedRevenue, 'INR')}
                      </p>
                    </div>
                    <div>
                      <p className="text-xs text-[#687080]">Lead owner / Unit</p>
                      <p className="mt-1 text-sm font-medium text-[#0A0A0A]">
                        {activeSelected.leadOwner || 'Unassigned'}{' '}
                        <span className="font-mono text-xs text-[#687080]">
                          ({activeSelected.businessUnit ?? 'ADCA'})
                        </span>
                      </p>
                    </div>
                    <div className="sm:col-span-2 flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#F0F1F4]">
                      <div className="flex items-center gap-2">
                        <span className="text-xs text-[#687080]">
                          {getLeadRecordType(activeSelected) === 'lead'
                            ? 'Lead timer'
                            : 'Opportunity timer'}
                        </span>
                        {renderLeadTimerControl(
                          activeSelected,
                          isCrmAdmin ||
                            activeSelected.ownerId === currentUserUid ||
                            activeSelected.assignedToUid === currentUserUid,
                          'sm'
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => setDrawerTab('activities')}
                        className="inline-flex items-center gap-1.5 text-xs font-mono text-[#525866] hover:text-[#0A0A0A] tabular-nums"
                      >
                        <CheckSquare className="w-3.5 h-3.5" />
                        <span>
                          Activities:{' '}
                          {formatDurationSeconds(
                            activityStatsByLead.get(activeSelected.id)?.seconds ?? 0
                          )}
                        </span>
                      </button>
                    </div>
                  </div>

                  <dl className="space-y-2.5 text-sm">
                    {activeSelected.dateCreated && (
                      <div className="flex justify-between gap-4">
                        <dt className="text-[#687080]">Date Created</dt>
                        <dd className="text-[#0A0A0A] font-mono tabular-nums">{activeSelected.dateCreated}</dd>
                      </div>
                    )}
                    <div className="flex justify-between gap-4">
                      <dt className="text-[#687080]">Contact Person</dt>
                      <dd className="text-[#0A0A0A] text-right">{activeSelected.contactName}</dd>
                    </div>
                    {activeSelected.contactPhone && (
                      <div className="flex justify-between gap-4">
                        <dt className="text-[#687080]">Primary Mobile</dt>
                        <dd className="text-[#0A0A0A] font-mono tabular-nums">{activeSelected.contactPhone}</dd>
                      </div>
                    )}
                    {activeSelected.secondaryPhone && (
                      <div className="flex justify-between gap-4">
                        <dt className="text-[#687080]">Secondary Mobile</dt>
                        <dd className="text-[#0A0A0A] font-mono tabular-nums">{activeSelected.secondaryPhone}</dd>
                      </div>
                    )}
                    {activeSelected.contactEmail && (
                      <div className="flex justify-between gap-4">
                        <dt className="text-[#687080]">Primary Email</dt>
                        <dd className="text-[#0A0A0A] text-right break-all">{activeSelected.contactEmail}</dd>
                      </div>
                    )}
                    <div className="flex justify-between gap-4">
                      <dt className="text-[#687080]">Source</dt>
                      <dd className="text-[#0A0A0A]">{activeSelected.source}</dd>
                    </div>
                    <div className="flex justify-between gap-4">
                      <dt className="text-[#687080]">Interested Service</dt>
                      <dd className="text-[#0A0A0A] text-right">{activeSelected.serviceType}</dd>
                    </div>
                    {activeSelected.convertedAt && (
                      <div className="flex justify-between gap-4">
                        <dt className="text-[#687080]">Converted On</dt>
                        <dd className="text-[#15803D] font-mono tabular-nums">{activeSelected.convertedAt}</dd>
                      </div>
                    )}
                    {renderLinkItem('Website', activeSelected.website)}
                    {renderLinkItem('Instagram (IG)', activeSelected.socialIg)}
                    {renderLinkItem('Facebook (FB)', activeSelected.socialFb)}
                    {renderLinkItem('Google My Business (GMB)', activeSelected.socialGmb)}
                    {renderLinkItem('LinkedIn (LN)', activeSelected.socialLn)}
                  </dl>

                  <div className="pt-4 border-t border-[#E5E5E2]">
                    <p className="text-xs font-medium text-[#687080] mb-2">
                      Industry &amp; Service Tags
                    </p>
                    <LeadTagList
                      tags={activeSelected.tags}
                      catalog={tagCatalog}
                      maxVisible={10}
                      size="sm"
                      addLabel="Add tag"
                      disabled={
                        mutatingLeadId === activeSelected.id ||
                        !(
                          isCrmAdmin ||
                          activeSelected.ownerId === currentUserUid ||
                          activeSelected.assignedToUid === currentUserUid
                        )
                      }
                      onFilterByTag={(id) => {
                        setTagFilter(id);
                        setSelectedLead(null);
                      }}
                      onUpdateTags={
                        isCrmAdmin ||
                        activeSelected.ownerId === currentUserUid ||
                        activeSelected.assignedToUid === currentUserUid
                          ? (next) => handleQuickUpdateTags(activeSelected, next)
                          : undefined
                      }
                    />
                  </div>

                  {activeSelected.notes && (
                    <div className="pt-4 border-t border-[#E5E5E2]">
                      <p className="text-xs font-medium text-[#687080] mb-1">Notes</p>
                      <p className="text-sm text-[#525866] whitespace-pre-wrap leading-relaxed">
                        {activeSelected.notes}
                      </p>
                    </div>
                  )}

                  {getLeadRecordType(activeSelected) === 'lead' ? (
                    <div className="space-y-2.5">
                      {activeSelected.stage === 'lost' ? (
                        <div className="rounded-md border border-[#FECACA] bg-[#FEF2F2] px-3 py-2.5 space-y-2">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#B91C1C]">
                              <XCircle className="w-4 h-4 shrink-0" />
                              Marked as Lost
                            </span>
                            {(isCrmAdmin ||
                              activeSelected.ownerId === currentUserUid ||
                              activeSelected.assignedToUid === currentUserUid) && (
                              <button
                                type="button"
                                disabled={mutatingLeadId === activeSelected.id}
                                onClick={() => void handleStageChange(activeSelected, 'new')}
                                className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-[#0A0A0A] bg-white border border-[#D0D5DD] hover:bg-[#F7F7F5] rounded transition-colors disabled:opacity-60"
                              >
                                <RotateCcw className="w-3.5 h-3.5" />
                                Reopen Lead
                              </button>
                            )}
                          </div>
                          {lostReasons.length > 0 && (
                            <div className="flex flex-col sm:flex-row sm:items-center gap-1.5">
                              <label
                                htmlFor="drawer-lost-reason-lead"
                                className="text-[11px] font-medium text-[#7F1D1D] shrink-0"
                              >
                                Lost reason
                              </label>
                              <select
                                id="drawer-lost-reason-lead"
                                value={extractLostReason(activeSelected.notes) || ''}
                                disabled={
                                  mutatingLeadId === activeSelected.id ||
                                  !(
                                    isCrmAdmin ||
                                    activeSelected.ownerId === currentUserUid ||
                                    activeSelected.assignedToUid === currentUserUid
                                  )
                                }
                                onChange={(e) => {
                                  const nextNotes = applyLostReasonToNotes(
                                    activeSelected.notes || '',
                                    e.target.value
                                  );
                                  setMutatingLeadId(activeSelected.id);
                                  void onUpdateLead(activeSelected.id, { notes: nextNotes }).finally(
                                    () => setMutatingLeadId(null)
                                  );
                                }}
                                className="flex-1 min-w-0 px-2.5 py-1 text-xs bg-white border border-[#FCA5A5] rounded-md text-[#0A0A0A] disabled:opacity-60"
                              >
                                <option value="">Unspecified</option>
                                {(() => {
                                  const currentReason = extractLostReason(activeSelected.notes);
                                  const options =
                                    currentReason && !lostReasons.includes(currentReason)
                                      ? [currentReason, ...lostReasons]
                                      : lostReasons;
                                  return options.map((r) => (
                                    <option key={r} value={r}>
                                      {r}
                                    </option>
                                  ));
                                })()}
                              </select>
                            </div>
                          )}
                        </div>
                      ) : (
                        <div className="flex flex-col sm:flex-row gap-2">
                          <button
                            type="button"
                            disabled={mutatingLeadId === activeSelected.id}
                            onClick={() => void handleConvertToOpportunity(activeSelected)}
                            className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold text-[#0A0A0A] bg-[#FECD04] hover:bg-[#E5B800] rounded-md transition-colors disabled:opacity-60"
                          >
                            {mutatingLeadId === activeSelected.id
                              ? 'Saving...'
                              : 'Convert to Opportunity'}
                            <ArrowRight className="w-4 h-4" />
                          </button>
                          {(isCrmAdmin ||
                            activeSelected.ownerId === currentUserUid ||
                            activeSelected.assignedToUid === currentUserUid) && (
                            <button
                              type="button"
                              disabled={mutatingLeadId === activeSelected.id}
                              onClick={() => void handleStageChange(activeSelected, 'lost')}
                              className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 text-sm font-semibold text-[#DC2626] bg-white border border-[#FECACA] hover:bg-[#FEF2F2] rounded-md transition-colors disabled:opacity-60"
                            >
                              <XCircle className="w-4 h-4" />
                              Mark as Lost
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  ) : (
                    <div className="pt-4 border-t border-[#E5E5E2] space-y-3">
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 sm:gap-3">
                        <label htmlFor="drawer-stage-select" className="text-xs font-medium text-[#525866]">
                          Pipeline stage
                        </label>
                        <select
                          id="drawer-stage-select"
                          value={activeSelected.stage}
                          disabled={mutatingLeadId === activeSelected.id}
                          onChange={(e) => void handleStageChange(activeSelected, e.target.value as LeadStage)}
                          className="w-full sm:w-auto px-3 py-1.5 text-xs font-semibold text-[#0A0A0A] bg-white border border-[#D0D5DD] rounded-md disabled:opacity-60"
                        >
                          {PIPELINE_STAGES.map((st) => (
                            <option key={st.id} value={st.id}>
                              {st.label} ({st.defaultProbability}%)
                            </option>
                          ))}
                        </select>
                      </div>
                      {activeSelected.stage === 'lost' && lostReasons.length > 0 && (
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 sm:gap-3 rounded-md border border-[#FECACA] bg-[#FEF2F2] px-3 py-2">
                          <label
                            htmlFor="drawer-lost-reason-opp"
                            className="text-xs font-medium text-[#7F1D1D] shrink-0"
                          >
                            Lost reason
                          </label>
                          <select
                            id="drawer-lost-reason-opp"
                            value={extractLostReason(activeSelected.notes) || ''}
                            disabled={
                              mutatingLeadId === activeSelected.id ||
                              !(
                                isCrmAdmin ||
                                activeSelected.ownerId === currentUserUid ||
                                activeSelected.assignedToUid === currentUserUid
                              )
                            }
                            onChange={(e) => {
                              const nextNotes = applyLostReasonToNotes(
                                activeSelected.notes || '',
                                e.target.value
                              );
                              setMutatingLeadId(activeSelected.id);
                              void onUpdateLead(activeSelected.id, { notes: nextNotes }).finally(
                                () => setMutatingLeadId(null)
                              );
                            }}
                            className="w-full sm:w-auto px-2.5 py-1 text-xs bg-white border border-[#FCA5A5] rounded-md text-[#0A0A0A] disabled:opacity-60"
                          >
                            <option value="">Unspecified</option>
                            {(() => {
                              const currentReason = extractLostReason(activeSelected.notes);
                              const options =
                                currentReason && !lostReasons.includes(currentReason)
                                  ? [currentReason, ...lostReasons]
                                  : lostReasons;
                              return options.map((r) => (
                                <option key={r} value={r}>
                                  {r}
                                </option>
                              ));
                            })()}
                          </select>
                        </div>
                      )}
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        <button
                          type="button"
                          onClick={() => setDrawerTab('activities')}
                          className="inline-flex items-center justify-center gap-2 px-3 py-2 text-xs font-semibold text-[#0A0A0A] bg-[#FECD04] hover:bg-[#E5B800] rounded-md transition-colors"
                        >
                          <CheckSquare className="w-3.5 h-3.5" />
                          Manage activities &amp; timer
                        </button>
                        <button
                          type="button"
                          disabled={mutatingLeadId === activeSelected.id}
                          onClick={() => void handleMoveBackToLead(activeSelected)}
                          className="inline-flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium text-[#0A0A0A] bg-white border border-[#D0D5DD] hover:bg-[#F7F7F5] rounded-md transition-colors disabled:opacity-60"
                        >
                          <ArrowLeft className="w-3.5 h-3.5" />
                          {mutatingLeadId === activeSelected.id ? 'Moving...' : 'Move back to Lead'}
                        </button>
                      </div>
                    </div>
                  )}
                </>
              )}
            </div>

            {!(activeSelected.ownerId === currentUserUid || isCrmAdmin) && (
              <div className="pt-4 border-t border-[#E5E5E2] text-xs text-[#687080]">
                Assigned to you (deletion managed by creator or admin).
              </div>
            )}
          </div>
        </div>
      )}

      {/* Create / Edit Lead or Opportunity Modal */}
      {showCreateModal && (
        <div
          className="fixed inset-0 z-50 flex items-start sm:items-center justify-center overflow-y-auto bg-[#14161A]/45 px-3 py-4 sm:px-4 sm:py-6"
          role="dialog"
          aria-modal="true"
          aria-labelledby="lead-modal-title"
        >
          <div className="w-full max-w-2xl max-h-[92vh] sm:max-h-[90vh] overflow-y-auto my-auto bg-white border border-[#E5E5E2] rounded-lg p-4 sm:p-6">
            <div className="sticky top-0 z-10 bg-white flex items-center justify-between pb-4 border-b border-[#E5E5E2]">
              <h2 id="lead-modal-title" className="text-base font-semibold text-[#0A0A0A]">
                {editingLead
                  ? `Edit ${form.recordType === 'lead' ? 'lead' : 'opportunity'}`
                  : form.recordType === 'lead'
                  ? 'New lead'
                  : 'New opportunity'}
              </h2>
              <button
                type="button"
                disabled={saving}
                onClick={closeModal}
                aria-label="Close modal"
                className="p-1.5 text-[#687080] hover:text-[#0A0A0A] rounded-md disabled:opacity-50"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="mt-4 grid grid-cols-2 gap-1 p-1 bg-[#F2F2EE] rounded-md">
              <button
                type="button"
                onClick={() => setModalTab('details')}
                className={`py-1.5 px-2 text-[11px] sm:text-xs font-semibold rounded truncate transition-colors ${
                  modalTab === 'details' ? 'bg-[#0A0A0A] text-white' : 'text-[#525866] hover:text-[#0A0A0A]'
                }`}
              >
                Contact &amp; Deal Details
              </button>
              <button
                type="button"
                onClick={() => setModalTab('online')}
                className={`py-1.5 px-2 text-[11px] sm:text-xs font-semibold rounded truncate transition-colors ${
                  modalTab === 'online' ? 'bg-[#0A0A0A] text-white' : 'text-[#525866] hover:text-[#0A0A0A]'
                }`}
              >
                Online Presence &amp; Notes
              </button>
            </div>

            <form onSubmit={(e) => void handleSave(e)} noValidate className="mt-5 space-y-4">
              {modalTab === 'details' ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="lead-code" className="block text-xs font-medium text-[#525866] mb-1">
                      Lead ID
                    </label>
                    <input
                      id="lead-code"
                      type="text"
                      value={form.leadCode}
                      onChange={(e) => setForm({ ...form, leadCode: e.target.value })}
                      placeholder="LD-2026-001"
                      className="w-full px-3 py-2 text-sm font-mono border border-[#D0D5DD] rounded-md"
                    />
                  </div>
                  <div>
                    <label htmlFor="lead-date-created" className="block text-xs font-medium text-[#525866] mb-1">
                      Date Created
                    </label>
                    <input
                      id="lead-date-created"
                      type="date"
                      value={form.dateCreated}
                      onChange={(e) => setForm({ ...form, dateCreated: e.target.value })}
                      className="w-full px-3 py-2 text-sm tabular-nums border border-[#D0D5DD] rounded-md"
                    />
                  </div>
                  <div>
                    <label htmlFor="lead-owner" className="block text-xs font-medium text-[#525866] mb-1">
                      Assign Lead Owner (Connected Users)
                    </label>
                    <select
                      id="lead-owner"
                      value={form.assignedToUid}
                      onChange={(e) => {
                        const selected = assignableUsers.find((u) => u.uid === e.target.value);
                        if (selected) {
                          setForm({
                            ...form,
                            assignedToUid: selected.uid,
                            assignedToEmail: selected.email,
                            leadOwner: selected.name,
                          });
                        } else {
                          setForm({
                            ...form,
                            assignedToUid: '',
                            assignedToEmail: '',
                          });
                        }
                      }}
                      className="w-full px-3 py-2 text-sm bg-white border border-[#D0D5DD] rounded-md"
                    >
                      <option value="">Unassigned / Custom</option>
                      {form.assignedToUid &&
                        !assignableUsers.some((u) => u.uid === form.assignedToUid) && (
                          <option value={form.assignedToUid}>
                            {form.leadOwner || 'Assigned User'}
                            {form.assignedToEmail ? ` (${form.assignedToEmail})` : ''}
                          </option>
                        )}
                      {assignableUsers.map((u) => (
                        <option key={u.uid} value={u.uid}>
                          {u.name} {u.email ? `(${u.email})` : ''}
                        </option>
                      ))}
                    </select>
                    {!form.assignedToUid && (
                      <input
                        type="text"
                        list={ownerSuggestions.length > 0 ? 'lead-owner-suggestions' : undefined}
                        value={form.leadOwner}
                        onChange={(e) => setForm({ ...form, leadOwner: e.target.value })}
                        placeholder="Custom owner name"
                        className="mt-1.5 w-full px-3 py-1.5 text-xs border border-[#D0D5DD] rounded-md"
                      />
                    )}
                    {ownerSuggestions.length > 0 && (
                      <datalist id="lead-owner-suggestions">
                        {ownerSuggestions.map((name) => (
                          <option key={name} value={name} />
                        ))}
                      </datalist>
                    )}
                  </div>
                  <div>
                    <label htmlFor="lead-unit" className="block text-xs font-medium text-[#525866] mb-1">
                      Business Unit
                    </label>
                    <select
                      id="lead-unit"
                      value={form.businessUnit}
                      onChange={(e) => setForm({ ...form, businessUnit: e.target.value as BusinessUnit })}
                      className="w-full px-3 py-2 text-sm bg-white border border-[#D0D5DD] rounded-md"
                    >
                      {BUSINESS_UNITS.map((u) => (
                        <option key={u.id} value={u.id}>
                          {u.label} — {u.description}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label htmlFor="lead-company" className="block text-xs font-medium text-[#525866] mb-1">
                      Business Name *
                    </label>
                    <input
                      id="lead-company"
                      type="text"
                      required
                      value={form.company}
                      onChange={(e) => setForm({ ...form, company: e.target.value })}
                      placeholder="Business or studio name"
                      className="w-full px-3 py-2 text-sm border border-[#D0D5DD] rounded-md"
                    />
                  </div>
                  <div>
                    <label htmlFor="lead-contact" className="block text-xs font-medium text-[#525866] mb-1">
                      Contact Person *
                    </label>
                    <input
                      id="lead-contact"
                      type="text"
                      required
                      value={form.contactName}
                      onChange={(e) => setForm({ ...form, contactName: e.target.value })}
                      placeholder="Primary decision maker"
                      className="w-full px-3 py-2 text-sm border border-[#D0D5DD] rounded-md"
                    />
                  </div>
                  <div>
                    <label htmlFor="lead-phone" className="block text-xs font-medium text-[#525866] mb-1">
                      Primary Mobile Number
                    </label>
                    <input
                      id="lead-phone"
                      type="text"
                      value={form.contactPhone}
                      onChange={(e) => setForm({ ...form, contactPhone: e.target.value })}
                      placeholder="+91 ..."
                      className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-[#D0D5DD] rounded-md"
                    />
                  </div>
                  <div>
                    <label htmlFor="lead-phone2" className="block text-xs font-medium text-[#525866] mb-1">
                      Secondary Mobile Number
                    </label>
                    <input
                      id="lead-phone2"
                      type="text"
                      value={form.secondaryPhone}
                      onChange={(e) => setForm({ ...form, secondaryPhone: e.target.value })}
                      placeholder="Optional backup number"
                      className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-[#D0D5DD] rounded-md"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label htmlFor="lead-email" className="block text-xs font-medium text-[#525866] mb-1">
                      Primary Email
                    </label>
                    <input
                      id="lead-email"
                      type="email"
                      value={form.contactEmail}
                      onChange={(e) => setForm({ ...form, contactEmail: e.target.value })}
                      placeholder="client@company.com"
                      className="w-full px-3 py-2 text-sm border border-[#D0D5DD] rounded-md"
                    />
                  </div>
                  <div>
                    <label htmlFor="lead-source" className="block text-xs font-medium text-[#525866] mb-1">
                      Source
                    </label>
                    <select
                      id="lead-source"
                      value={form.source}
                      onChange={(e) => setForm({ ...form, source: e.target.value })}
                      className="w-full px-3 py-2 text-sm bg-white border border-[#D0D5DD] rounded-md"
                    >
                      {form.source && !LEAD_SOURCES.includes(form.source) && (
                        <option value={form.source}>{form.source}</option>
                      )}
                      {LEAD_SOURCES.map((src) => (
                        <option key={src} value={src}>
                          {src}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label htmlFor="lead-service" className="block text-xs font-medium text-[#525866] mb-1">
                      Interested Service
                    </label>
                    <select
                      id="lead-service"
                      value={form.serviceType}
                      onChange={(e) => setForm({ ...form, serviceType: e.target.value })}
                      className="w-full px-3 py-2 text-sm bg-white border border-[#D0D5DD] rounded-md"
                    >
                      {form.serviceType && !AGENCY_SERVICES.includes(form.serviceType) && (
                        <option value={form.serviceType}>{form.serviceType}</option>
                      )}
                      {AGENCY_SERVICES.map((svc) => (
                        <option key={svc} value={svc}>
                          {svc}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label htmlFor="lead-revenue" className="block text-xs font-medium text-[#525866] mb-1">
                      Estimated Value (INR ₹)
                    </label>
                    <input
                      id="lead-revenue"
                      type="number"
                      min="0"
                      step="any"
                      value={form.expectedRevenue}
                      onChange={(e) => setForm({ ...form, expectedRevenue: e.target.value })}
                      className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-[#D0D5DD] rounded-md"
                    />
                  </div>
                  <div>
                    <label htmlFor="lead-stage" className="block text-xs font-medium text-[#525866] mb-1">
                      Pipeline Stage
                    </label>
                    <select
                      id="lead-stage"
                      value={form.stage}
                      onChange={(e) => {
                        const next = e.target.value as LeadStage;
                        setForm({
                          ...form,
                          stage: next,
                          probability: String(getDefaultProbabilityForStage(next)),
                        });
                      }}
                      className="w-full px-3 py-2 text-sm bg-white border border-[#D0D5DD] rounded-md"
                    >
                      {PIPELINE_STAGES.map((st) => (
                        <option key={st.id} value={st.id}>
                          {st.label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label htmlFor="lead-probability" className="block text-xs font-medium text-[#525866] mb-1">
                      Win Probability (%)
                    </label>
                    <input
                      id="lead-probability"
                      type="number"
                      min="0"
                      max="100"
                      step="1"
                      value={form.probability}
                      onChange={(e) => setForm({ ...form, probability: e.target.value })}
                      className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-[#D0D5DD] rounded-md"
                    />
                  </div>
                  <div>
                    <label htmlFor="lead-close-date" className="block text-xs font-medium text-[#525866] mb-1">
                      Expected Close Date
                    </label>
                    <input
                      id="lead-close-date"
                      type="date"
                      value={form.expectedCloseDate}
                      onChange={(e) => setForm({ ...form, expectedCloseDate: e.target.value })}
                      className="w-full px-3 py-2 text-sm tabular-nums border border-[#D0D5DD] rounded-md"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label htmlFor="lead-title" className="block text-xs font-medium text-[#525866] mb-1">
                      Opportunity / Campaign Label (optional)
                    </label>
                    <input
                      id="lead-title"
                      type="text"
                      value={form.title}
                      onChange={(e) => setForm({ ...form, title: e.target.value })}
                      placeholder="Auto-fills from Business Name & Service if blank"
                      className="w-full px-3 py-2 text-sm border border-[#D0D5DD] rounded-md"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <LeadTagEditorField
                      value={form.tags}
                      catalog={tagCatalog}
                      onChange={(nextTags) => setForm({ ...form, tags: nextTags })}
                    />
                  </div>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="sm:col-span-2">
                    <label htmlFor="lead-website" className="block text-xs font-medium text-[#525866] mb-1">
                      Website
                    </label>
                    <input
                      id="lead-website"
                      type="text"
                      value={form.website}
                      onChange={(e) => setForm({ ...form, website: e.target.value })}
                      placeholder="https://example.com"
                      className="w-full px-3 py-2 text-sm border border-[#D0D5DD] rounded-md"
                    />
                  </div>
                  <div>
                    <label htmlFor="lead-ig" className="block text-xs font-medium text-[#525866] mb-1">
                      Instagram (IG)
                    </label>
                    <input
                      id="lead-ig"
                      type="text"
                      value={form.socialIg}
                      onChange={(e) => setForm({ ...form, socialIg: e.target.value })}
                      placeholder="@handle or URL"
                      className="w-full px-3 py-2 text-sm border border-[#D0D5DD] rounded-md"
                    />
                  </div>
                  <div>
                    <label htmlFor="lead-fb" className="block text-xs font-medium text-[#525866] mb-1">
                      Facebook (FB)
                    </label>
                    <input
                      id="lead-fb"
                      type="text"
                      value={form.socialFb}
                      onChange={(e) => setForm({ ...form, socialFb: e.target.value })}
                      placeholder="Page URL or handle"
                      className="w-full px-3 py-2 text-sm border border-[#D0D5DD] rounded-md"
                    />
                  </div>
                  <div>
                    <label htmlFor="lead-gmb" className="block text-xs font-medium text-[#525866] mb-1">
                      Google My Business (GMB)
                    </label>
                    <input
                      id="lead-gmb"
                      type="text"
                      value={form.socialGmb}
                      onChange={(e) => setForm({ ...form, socialGmb: e.target.value })}
                      placeholder="Maps / GMB profile link"
                      className="w-full px-3 py-2 text-sm border border-[#D0D5DD] rounded-md"
                    />
                  </div>
                  <div>
                    <label htmlFor="lead-ln" className="block text-xs font-medium text-[#525866] mb-1">
                      LinkedIn (LN)
                    </label>
                    <input
                      id="lead-ln"
                      type="text"
                      value={form.socialLn}
                      onChange={(e) => setForm({ ...form, socialLn: e.target.value })}
                      placeholder="LinkedIn profile / company URL"
                      className="w-full px-3 py-2 text-sm border border-[#D0D5DD] rounded-md"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label htmlFor="lead-notes" className="block text-xs font-medium text-[#525866] mb-1">
                      Brief / Notes
                    </label>
                    <textarea
                      id="lead-notes"
                      rows={4}
                      value={form.notes}
                      onChange={(e) => setForm({ ...form, notes: e.target.value })}
                      placeholder="Verification notes, call summary, budget context..."
                      className="w-full px-3 py-2 text-sm border border-[#D0D5DD] rounded-md"
                    />
                  </div>
                </div>
              )}

              {formError && (
                <div
                  role="alert"
                  className="flex items-start gap-2 rounded-md border border-[#FECACA] bg-[#FEF2F2] px-3 py-2 text-xs text-[#B91C1C]"
                >
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{formError}</span>
                </div>
              )}

              <div className="pt-3 border-t border-[#E5E5E2] flex flex-col-reverse sm:flex-row sm:items-center sm:justify-end gap-2 sm:gap-3">
                <button
                  type="button"
                  disabled={saving}
                  onClick={closeModal}
                  className="px-4 py-2 text-sm font-medium text-[#0A0A0A] border border-[#D0D5DD] rounded-md hover:bg-[#F7F7F5] whitespace-nowrap disabled:opacity-60"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-4 py-2 text-sm font-medium text-white bg-[#0A0A0A] hover:bg-[#222222] rounded-md whitespace-nowrap disabled:opacity-60"
                >
                  {saving
                    ? 'Saving...'
                    : editingLead
                    ? 'Save changes'
                    : form.recordType === 'lead'
                    ? 'Create lead'
                    : 'Create opportunity'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Floating Bulk Action Toolbar for Selected Leads / Opportunities */}
      {selectedLeadsList.length > 0 && (
        <div
          role="region"
          aria-label="Bulk actions for selected records"
          className="fixed bottom-3 sm:bottom-5 left-1/2 -translate-x-1/2 z-40 w-[calc(100vw-24px)] max-w-2xl bg-[#0A0A0A] text-white border border-[#2E2E2E] rounded-xl shadow-2xl px-3 sm:px-4 py-2.5 sm:py-3 flex flex-wrap items-center justify-between gap-2.5 sm:gap-3"
        >
          <div className="flex items-center gap-3 min-w-0">
            <span className="font-mono text-xs font-bold text-[#FECD04] tabular-nums whitespace-nowrap">
              {selectedLeadsList.length} selected
            </span>
            {selectAllState.selectedCount < selectAllState.eligibleCount && (
              <button
                type="button"
                onClick={() => setSelectedIds(new Set(editableFilteredLeadIds))}
                className="text-xs text-[#D4D4D4] hover:text-white underline whitespace-nowrap"
              >
                Select all {selectAllState.eligibleCount}
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
            <label htmlFor="crm-bulk-stage-select" className="sr-only">
              Target stage for selected records
            </label>
            <select
              id="crm-bulk-stage-select"
              value={bulkStage}
              disabled={bulkBusy}
              onChange={(e) => setBulkStage(e.target.value as LeadStage)}
              className="flex-1 sm:flex-none min-w-0 px-2.5 py-1.5 text-xs font-medium bg-[#1A1A1A] text-white border border-[#3A3A3A] rounded-md focus:outline-none focus:ring-2 focus:ring-[#FECD04]/60"
            >
              {PIPELINE_STAGES.map((st) => (
                <option key={st.id} value={st.id}>
                  {st.label}
                </option>
              ))}
            </select>

            <button
              type="button"
              disabled={bulkBusy}
              onClick={() => void handleApplyBulkStage(bulkStage)}
              className="px-3 py-1.5 text-xs font-semibold bg-[#FECD04] text-[#0A0A0A] hover:bg-[#E5B800] rounded-md transition-colors disabled:opacity-60 whitespace-nowrap"
            >
              {bulkBusy ? 'Updating...' : 'Apply stage'}
            </button>

            <button
              type="button"
              disabled={bulkBusy}
              onClick={() => void handleApplyBulkStage('won')}
              className="hidden sm:inline-flex px-2.5 py-1.5 text-xs font-medium bg-[#15803D] text-white hover:bg-[#166534] rounded-md transition-colors disabled:opacity-60 whitespace-nowrap"
            >
              Mark won
            </button>

            <button
              type="button"
              disabled={bulkBusy}
              onClick={() => setSelectedIds(new Set())}
              aria-label="Clear selection"
              className="p-1.5 text-[#A3A3A3] hover:text-white hover:bg-white/10 rounded-md transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
