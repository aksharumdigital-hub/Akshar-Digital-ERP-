import { useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Check,
  Clock,
  History,
  Mail,
  Pause,
  Pencil,
  Play,
  Plus,
  RotateCcw,
  Search,
  Settings,
  Trash2,
  X,
} from 'lucide-react';
import {
  ACTIVITY_SORT_OPTIONS,
  buildSafeMailtoUrl,
  collectUniqueSortedOptions,
  CUSTOM_ACTIVITY_STATUSES,
  DUE_DATE_BUCKET_OPTIONS,
  formatDurationSeconds,
  getActivityElapsedSeconds,
  matchesDueDateBucket,
  sortActivities,
  type ActivitySortField,
  type DueDateBucketFilter,
  type SortDirection,
} from '../lib/domain';
import {
  DEFAULT_CRM_ACTIVITY_CONFIG,
  findActivityTitleMatch,
  mergeActivityTypeOptions,
  resolveActivityTypeLabel,
  type CrmActivityConfig,
} from '../lib/activityConfig';
import { leadActivityItemInputSchema } from '../lib/validation';
import { CrmHistoryTimeline } from './CrmHistoryTimeline';
import type {
  CrmHistoryEntry,
  CustomActivityStatus,
  CustomActivityType,
  Lead,
  LeadActivityItem,
} from '../types/crm';

interface AssignableOption {
  uid: string;
  name: string;
  email: string;
}

interface CrmActivitiesViewProps {
  leads: Lead[];
  activities: LeadActivityItem[];
  crmHistory?: CrmHistoryEntry[];
  assignableUsers: AssignableOption[];
  currentUserUid: string;
  currentUserName: string;
  isCrmAdmin?: boolean;
  activityConfig?: CrmActivityConfig;
  onOpenSettings?: () => void;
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
  onDeleteActivity: (item: LeadActivityItem) => void;
}

export function CrmActivitiesView({
  leads,
  activities,
  crmHistory = [],
  assignableUsers,
  currentUserUid,
  currentUserName,
  isCrmAdmin = false,
  activityConfig = DEFAULT_CRM_ACTIVITY_CONFIG,
  onOpenSettings,
  onCreateActivity,
  onUpdateActivity,
  onUpdateActivityStatus,
  onStartTimer,
  onStopTimer,
  onDeleteActivity,
}: CrmActivitiesViewProps) {
  const todayIso = new Date().toISOString().slice(0, 10);
  const defaultTypeId = activityConfig.types[0]?.id ?? 'call';
  const [viewTab, setViewTab] = useState<'list' | 'history'>('list');
  const [search, setSearch] = useState('');
  const [scopeFilter, setScopeFilter] = useState<'all' | 'mine' | 'running'>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | CustomActivityStatus>('all');
  const [typeFilter, setTypeFilter] = useState<'all' | CustomActivityType>('all');
  const [assigneeFilter, setAssigneeFilter] = useState('all');
  const [leadFilter, setLeadFilter] = useState('all');
  const [dueFilter, setDueFilter] = useState<DueDateBucketFilter>('all');
  const [sortBy, setSortBy] = useState<ActivitySortField>('dueDate');
  const [sortDir, setSortDir] = useState<SortDirection>('asc');
  const [showModal, setShowModal] = useState(false);
  const [editingActivity, setEditingActivity] = useState<LeadActivityItem | null>(null);
  const [leadId, setLeadId] = useState('');
  const [title, setTitle] = useState('');
  const [activityType, setActivityType] = useState<CustomActivityType>(defaultTypeId);
  const [status, setStatus] = useState<CustomActivityStatus>('todo');
  const [assignedToUid, setAssignedToUid] = useState(currentUserUid);
  const [dueDate, setDueDate] = useState(todayIso);
  const [notes, setNotes] = useState('');
  const [notifyAssignee, setNotifyAssignee] = useState(true);
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [nowMs, setNowMs] = useState(() => Date.now());

  const hasRunning = useMemo(
    () => activities.some((a) => typeof a.timerStartedAtMs === 'number' && a.timerStartedAtMs > 0),
    [activities]
  );

  useEffect(() => {
    if (!hasRunning) return;
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [hasRunning]);

  const leadCompanyOptions = useMemo(
    () => collectUniqueSortedOptions(activities.map((a) => a.company)),
    [activities]
  );

  const assigneeOptions = useMemo(() => {
    const map = new Map<string, string>();
    for (const u of assignableUsers) {
      if (u.uid) map.set(u.uid, u.name || u.email || u.uid);
    }
    for (const a of activities) {
      if (a.assignedToUid && !map.has(a.assignedToUid)) {
        map.set(a.assignedToUid, a.assignedToName || a.assignedToEmail || a.assignedToUid);
      }
    }
    return Array.from(map.entries())
      .map(([uid, name]) => ({ uid, name }))
      .sort((a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: 'base' }));
  }, [assignableUsers, activities]);

  const filterTypeOptions = useMemo(
    () =>
      mergeActivityTypeOptions(
        activityConfig.types,
        activities.map((a) => a.activityType)
      ),
    [activityConfig.types, activities]
  );

  const modalTypeOptions = useMemo(
    () =>
      mergeActivityTypeOptions(
        activityConfig.types,
        editingActivity ? [editingActivity.activityType] : []
      ),
    [activityConfig.types, editingActivity]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const matched = activities.filter((a) => {
      if (scopeFilter === 'mine' && a.assignedToUid !== currentUserUid) return false;
      if (scopeFilter === 'running' && !a.timerStartedAtMs) return false;
      if (statusFilter !== 'all' && a.status !== statusFilter) return false;
      if (typeFilter !== 'all' && a.activityType !== typeFilter) return false;
      if (assigneeFilter !== 'all' && a.assignedToUid !== assigneeFilter) return false;
      if (
        leadFilter !== 'all' &&
        (a.company || '').trim().toLowerCase() !== leadFilter.toLowerCase()
      ) {
        return false;
      }
      const isClosed = a.status === 'done' || a.status === 'cancelled';
      if (!matchesDueDateBucket(a.dueDate, dueFilter, todayIso, isClosed)) return false;
      if (!q) return true;
      const typeLabel = resolveActivityTypeLabel(a.activityType, activityConfig.types).toLowerCase();
      return (
        a.title.toLowerCase().includes(q) ||
        a.company.toLowerCase().includes(q) ||
        a.assignedToName.toLowerCase().includes(q) ||
        a.leadCode.toLowerCase().includes(q) ||
        (a.activityType || '').toLowerCase().includes(q) ||
        typeLabel.includes(q)
      );
    });
    return sortActivities(matched, sortBy, sortDir, nowMs, true);
  }, [
    activities,
    activityConfig.types,
    scopeFilter,
    statusFilter,
    typeFilter,
    assigneeFilter,
    leadFilter,
    dueFilter,
    todayIso,
    search,
    currentUserUid,
    sortBy,
    sortDir,
    nowMs,
  ]);

  const hasActiveFilterOrSort =
    search.trim() !== '' ||
    scopeFilter !== 'all' ||
    statusFilter !== 'all' ||
    typeFilter !== 'all' ||
    assigneeFilter !== 'all' ||
    leadFilter !== 'all' ||
    dueFilter !== 'all' ||
    sortBy !== 'dueDate' ||
    sortDir !== 'asc';

  const resetFilters = () => {
    setSearch('');
    setScopeFilter('all');
    setStatusFilter('all');
    setTypeFilter('all');
    setAssigneeFilter('all');
    setLeadFilter('all');
    setDueFilter('all');
    setSortBy('dueDate');
    setSortDir('asc');
  };

  const totals = useMemo(() => {
    const runningCount = activities.filter((a) => Boolean(a.timerStartedAtMs)).length;
    const openCount = activities.filter((a) => a.status === 'todo' || a.status === 'in_progress').length;
    const doneCount = activities.filter((a) => a.status === 'done').length;
    const totalSeconds = activities.reduce((sum, a) => sum + getActivityElapsedSeconds(a, nowMs), 0);
    return { runningCount, openCount, doneCount, totalSeconds };
  }, [activities, nowMs]);

  const openCreate = () => {
    setFormError(null);
    setEditingActivity(null);
    setLeadId(leads[0]?.id || '');
    setTitle('');
    setActivityType(defaultTypeId);
    setStatus('todo');
    setNotes('');
    setDueDate(todayIso);
    setAssignedToUid(currentUserUid);
    setShowModal(true);
  };

  const openEdit = (item: LeadActivityItem) => {
    setFormError(null);
    setEditingActivity(item);
    setLeadId(item.leadId);
    setTitle(item.title);
    setActivityType(item.activityType);
    setStatus(item.status);
    setNotes(item.notes || '');
    setDueDate(item.dueDate || '');
    setAssignedToUid(item.assignedToUid || currentUserUid);
    setShowModal(true);
  };

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);
    const parentLead =
      leads.find((l) => l.id === leadId) ??
      (editingActivity
        ? {
            id: editingActivity.leadId,
            leadCode: editingActivity.leadCode || '',
            company: editingActivity.company,
            title: editingActivity.leadTitle,
            businessUnit: editingActivity.businessUnit ?? 'ADCA',
          }
        : undefined);
    if (!parentLead) {
      setFormError('Select a lead to attach this activity to.');
      return;
    }
    const assignee = assignableUsers.find((u) => u.uid === assignedToUid) ?? {
      uid: editingActivity?.assignedToUid || currentUserUid,
      name: editingActivity?.assignedToName || currentUserName,
      email: editingActivity?.assignedToEmail || '',
    };
    const parsed = leadActivityItemInputSchema.safeParse({
      leadId: parentLead.id,
      leadCode: parentLead.leadCode || '',
      company: parentLead.company,
      leadTitle: parentLead.title,
      title,
      activityType,
      status: editingActivity ? status : 'todo',
      assignedToUid: assignee.uid,
      assignedToName: assignee.name,
      assignedToEmail: assignee.email,
      dueDate,
      notes,
      businessUnit: parentLead.businessUnit ?? 'ADCA',
    });
    if (!parsed.success) {
      setFormError(parsed.error.issues[0]?.message || 'Check activity details.');
      return;
    }
    setSaving(true);
    try {
      if (editingActivity && onUpdateActivity) {
        await onUpdateActivity(editingActivity, parsed.data);
      } else {
        await onCreateActivity(
          {
            ...parsed.data,
            timerStartedAtMs: null,
            accumulatedSeconds: 0,
          },
          notifyAssignee
        );
      }
      setShowModal(false);
      setEditingActivity(null);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6 min-w-0">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div className="min-w-0">
          <h1 className="font-display text-2xl font-semibold tracking-tight text-[#0A0A0A]">
            Activities &amp; Timers
          </h1>
          <p className="mt-1 text-sm text-[#687080]">
            Custom lead activities assigned across users — live timers log time directly on each activity.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 self-start md:self-auto max-w-full">
          <div className="inline-flex items-center p-1 bg-[#F2F2EE] rounded-md overflow-x-auto max-w-full no-scrollbar">
            <button
              type="button"
              onClick={() => setViewTab('list')}
              className={`px-3 py-1.5 text-xs font-semibold rounded transition-colors whitespace-nowrap shrink-0 tabular-nums ${
                viewTab === 'list' ? 'bg-[#0A0A0A] text-white' : 'text-[#525866] hover:text-[#0A0A0A]'
              }`}
            >
              Activities ({activities.length})
            </button>
            <button
              type="button"
              onClick={() => setViewTab('history')}
              className={`inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold rounded transition-colors whitespace-nowrap shrink-0 tabular-nums ${
                viewTab === 'history'
                  ? 'bg-[#0A0A0A] text-[#FECD04]'
                  : 'text-[#525866] hover:text-[#0A0A0A]'
              }`}
            >
              <History className="w-3.5 h-3.5 shrink-0" />
              History ({crmHistory.filter((h) => h.entityType === 'activity').length})
            </button>
          </div>
          {onOpenSettings && (
            <button
              type="button"
              onClick={onOpenSettings}
              title="Configure activity titles & types"
              aria-label="Configure activity titles and types"
              className="inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold text-[#525866] hover:text-[#0A0A0A] bg-white border border-[#D0D5DD] hover:border-[#0A0A0A] rounded-md transition-colors whitespace-nowrap shrink-0"
            >
              <Settings className="w-3.5 h-3.5 shrink-0" />
              Configure
            </button>
          )}
          <button
            type="button"
            onClick={openCreate}
            disabled={leads.length === 0}
            className="inline-flex items-center justify-center gap-2 px-4 py-2 text-sm font-semibold text-[#0A0A0A] bg-[#FECD04] hover:bg-[#E5B800] rounded-md transition-colors whitespace-nowrap shrink-0 disabled:opacity-50"
          >
            <Plus className="w-4 h-4 shrink-0" />
            New activity
          </button>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-[#E5E5E2] rounded-lg p-4">
          <p className="text-xs font-medium text-[#687080]">Open activities</p>
          <p className="mt-1 font-mono text-2xl font-semibold text-[#0A0A0A] tabular-nums">
            {totals.openCount}
          </p>
        </div>
        <div className="bg-white border border-[#E5E5E2] rounded-lg p-4">
          <p className="text-xs font-medium text-[#687080]">Running timers</p>
          <p className="mt-1 font-mono text-2xl font-semibold text-[#8A6D00] tabular-nums">
            {totals.runningCount}
          </p>
        </div>
        <div className="bg-white border border-[#E5E5E2] rounded-lg p-4">
          <p className="text-xs font-medium text-[#687080]">Completed</p>
          <p className="mt-1 font-mono text-2xl font-semibold text-[#15803D] tabular-nums">
            {totals.doneCount}
          </p>
        </div>
        <div className="bg-white border border-[#E5E5E2] rounded-lg p-4">
          <p className="text-xs font-medium text-[#687080]">Total logged time</p>
          <p className="mt-1 font-mono text-2xl font-semibold text-[#0A0A0A] tabular-nums">
            {formatDurationSeconds(totals.totalSeconds)}
          </p>
        </div>
      </div>

      {viewTab === 'history' ? (
        <CrmHistoryTimeline
          entries={crmHistory}
          showFilterBar
          defaultEntityFilter="activity"
          emptyTitle="No activity history yet"
          emptyDescription="Create, edit, reassign, complete, delete, or log a timer on any activity to see its history."
        />
      ) : (
        <>
          {/* Filters */}
          <div className="bg-white border border-[#E5E5E2] rounded-lg p-3 flex flex-wrap items-center gap-2.5 min-w-0">
        <div className="inline-flex items-center p-1 bg-[#F2F2EE] rounded-md overflow-x-auto max-w-full no-scrollbar">
          {(
            [
              ['all', 'All'],
              ['mine', 'Assigned to me'],
              ['running', 'Active timers'],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setScopeFilter(id)}
              className={`px-3 py-1 text-xs font-semibold rounded whitespace-nowrap shrink-0 transition-colors ${
                scopeFilter === id
                  ? 'bg-[#0A0A0A] text-white'
                  : 'text-[#525866] hover:text-[#0A0A0A]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-auto sm:flex-1 sm:min-w-[200px] sm:max-w-xs">
          <Search className="w-4 h-4 text-[#687080] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search activity, lead, assignee..."
            className="w-full pl-9 pr-3 py-1.5 text-sm border border-[#D0D5DD] rounded-md"
          />
        </div>

        <select
          aria-label="Filter by status"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as 'all' | CustomActivityStatus)}
          className="w-full sm:w-auto px-3 py-1.5 text-sm bg-white border border-[#D0D5DD] rounded-md"
        >
          <option value="all">All statuses</option>
          {CUSTOM_ACTIVITY_STATUSES.map((s) => (
            <option key={s.id} value={s.id}>
              {s.label}
            </option>
          ))}
        </select>

        <select
          aria-label="Filter by activity type"
          value={typeFilter}
          onChange={(e) => setTypeFilter(e.target.value as 'all' | CustomActivityType)}
          className="w-full sm:w-auto px-3 py-1.5 text-sm bg-white border border-[#D0D5DD] rounded-md"
        >
          <option value="all">All types</option>
          {filterTypeOptions.map((t) => (
            <option key={t.id} value={t.id}>
              {t.label}
            </option>
          ))}
        </select>

        <select
          aria-label="Filter by assignee"
          value={assigneeFilter}
          onChange={(e) => setAssigneeFilter(e.target.value)}
          className="w-full sm:w-auto px-3 py-1.5 text-sm bg-white border border-[#D0D5DD] rounded-md"
        >
          <option value="all">All assignees</option>
          {assigneeOptions.map((u) => (
            <option key={u.uid} value={u.uid}>
              {u.name}
            </option>
          ))}
        </select>

        <select
          aria-label="Filter by lead or company"
          value={leadFilter}
          onChange={(e) => setLeadFilter(e.target.value)}
          className="w-full sm:w-auto px-3 py-1.5 text-sm bg-white border border-[#D0D5DD] rounded-md sm:max-w-[200px]"
        >
          <option value="all">All leads</option>
          {leadCompanyOptions.map((company) => (
            <option key={company} value={company}>
              {company}
            </option>
          ))}
        </select>

        <select
          aria-label="Filter by due date"
          value={dueFilter}
          onChange={(e) => setDueFilter(e.target.value as DueDateBucketFilter)}
          className="w-full sm:w-auto px-3 py-1.5 text-sm bg-white border border-[#D0D5DD] rounded-md"
        >
          {DUE_DATE_BUCKET_OPTIONS.map((opt) => (
            <option key={opt.id} value={opt.id}>
              {opt.label}
            </option>
          ))}
        </select>

        <div className="inline-flex items-center w-full sm:w-auto rounded-md border border-[#D0D5DD] bg-white overflow-hidden">
          <select
            aria-label="Sort activities"
            value={sortBy}
            onChange={(e) => {
              const next = e.target.value as ActivitySortField;
              setSortBy(next);
              const meta = ACTIVITY_SORT_OPTIONS.find((o) => o.id === next);
              if (meta) setSortDir(meta.defaultDir);
            }}
            className="flex-1 sm:flex-none min-w-0 px-2.5 py-1.5 text-sm bg-white text-[#0A0A0A] focus:outline-none"
          >
            {ACTIVITY_SORT_OPTIONS.map((opt) => (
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

        {hasActiveFilterOrSort && (
          <button
            type="button"
            onClick={resetFilters}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-[#525866] hover:text-[#0A0A0A] bg-[#F7F7F5] hover:bg-[#EFEFEB] border border-[#E5E5E2] rounded-md transition-colors whitespace-nowrap"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset
          </button>
        )}

        <span className="text-xs font-medium text-[#687080] tabular-nums whitespace-nowrap sm:ml-auto">
          Showing {filtered.length} of {activities.length}
        </span>
      </div>

      {/* Table */}
      {filtered.length === 0 ? (
        <div className="bg-white border border-[#E5E5E2] rounded-lg py-14 px-6 text-center">
          <Clock className="w-7 h-7 text-[#8A92A0] mx-auto" />
          <p className="mt-2 text-sm font-semibold text-[#0A0A0A]">No activities found</p>
          <p className="mt-1 text-xs text-[#687080]">
            {leads.length === 0
              ? 'Create a lead first, then attach custom activities to it.'
              : 'Create an activity inside any lead or click "New activity" above to assign tasks and track time.'}
          </p>
        </div>
      ) : (
        <div className="bg-white border border-[#E5E5E2] rounded-lg overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[920px]">
            <thead>
              <tr className="border-b border-[#E5E5E2] text-xs font-medium text-[#687080]">
                <th className="py-3 px-4">Activity</th>
                <th className="py-3 px-4">Lead / Company</th>
                <th className="py-3 px-4">Assignee</th>
                <th className="py-3 px-4">Due</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4">Timer</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E5E5E2] text-sm">
              {filtered.map((item) => {
                const isRunning = Boolean(item.timerStartedAtMs);
                const elapsed = getActivityElapsedSeconds(item, nowMs);
                const isDone = item.status === 'done';
                const statusMeta =
                  CUSTOM_ACTIVITY_STATUSES.find((s) => s.id === item.status) ??
                  CUSTOM_ACTIVITY_STATUSES[0];
                const mailtoUrl = item.assignedToEmail
                  ? buildSafeMailtoUrl({
                      to: item.assignedToEmail,
                      subject: `Activity Update: ${item.title} (${item.company})`,
                      body: `Hi ${item.assignedToName},\n\nActivity: ${item.title}\nLead: ${item.company}\nDue: ${item.dueDate || '—'}\nTime logged: ${formatDurationSeconds(elapsed)}\nStatus: ${statusMeta.label}`,
                    })
                  : null;

                return (
                  <tr
                    key={item.id}
                    className={isRunning ? 'bg-[#FFFDF2]' : 'hover:bg-[#F7F7F5]'}
                  >
                    <td className="py-3 px-4">
                      <p className={`font-medium ${isDone ? 'line-through text-[#687080]' : 'text-[#0A0A0A]'}`}>
                        {item.title}
                      </p>
                      <p className="text-[11px] text-[#687080]">
                        {resolveActivityTypeLabel(item.activityType, activityConfig.types)}
                      </p>
                    </td>
                    <td className="py-3 px-4">
                      <p className="text-[#0A0A0A] font-medium">{item.company}</p>
                      <p className="font-mono text-[10px] text-[#687080]">
                        {item.leadCode || item.businessUnit}
                      </p>
                    </td>
                    <td className="py-3 px-4 text-xs text-[#0A0A0A]">
                      <div className="inline-flex items-center gap-1">
                        {onUpdateActivity ? (
                          <select
                            aria-label={`Assignee for ${item.title}`}
                            value={item.assignedToUid}
                            onChange={(e) => {
                              const found = assignableUsers.find((u) => u.uid === e.target.value);
                              if (found) {
                                void onUpdateActivity(item, {
                                  assignedToUid: found.uid,
                                  assignedToName: found.name,
                                  assignedToEmail: found.email,
                                });
                              }
                            }}
                            className="text-xs text-[#0A0A0A] bg-[#F7F7F5] border border-[#E5E5E2] rounded px-1.5 py-1 max-w-[140px] truncate"
                          >
                            {assignableUsers.map((u) => (
                              <option key={u.uid} value={u.uid}>
                                {u.name}
                              </option>
                            ))}
                            {!assignableUsers.some((u) => u.uid === item.assignedToUid) && (
                              <option value={item.assignedToUid}>
                                {item.assignedToName || 'Assigned'}
                              </option>
                            )}
                          </select>
                        ) : (
                          <span>{item.assignedToName || 'Unassigned'}</span>
                        )}
                        {mailtoUrl && (
                          <a
                            href={mailtoUrl}
                            title={`Email ${item.assignedToName}`}
                            className="inline-flex align-middle text-[#687080] hover:text-[#0A0A0A]"
                          >
                            <Mail className="w-3.5 h-3.5" />
                          </a>
                        )}
                      </div>
                    </td>
                    <td className="py-3 px-4 font-mono text-xs text-[#525866] tabular-nums">
                      {item.dueDate || '—'}
                    </td>
                    <td className="py-3 px-4">
                      <select
                        aria-label={`Status for ${item.title}`}
                        value={item.status}
                        onChange={(e) =>
                          void onUpdateActivityStatus(item, e.target.value as CustomActivityStatus)
                        }
                        className={`px-2 py-0.5 text-[11px] font-semibold rounded border-0 cursor-pointer ${statusMeta.bgClass} ${statusMeta.textClass}`}
                      >
                        {CUSTOM_ACTIVITY_STATUSES.map((s) => (
                          <option key={s.id} value={s.id}>
                            {s.label}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <div className="inline-flex items-center gap-2">
                        <span
                          className={`font-mono text-xs font-semibold tabular-nums px-2 py-1 rounded ${
                            isRunning ? 'bg-[#FECD04] text-[#0A0A0A]' : 'bg-[#F2F2EE] text-[#525866]'
                          }`}
                        >
                          {formatDurationSeconds(elapsed)}
                        </span>
                        {!isDone && (
                          <button
                            type="button"
                            onClick={() =>
                              void (isRunning ? onStopTimer(item) : onStartTimer(item))
                            }
                            className={`inline-flex items-center gap-1 px-2 py-1 text-xs font-semibold rounded ${
                              isRunning
                                ? 'bg-[#0A0A0A] text-white'
                                : 'bg-white border border-[#D0D5DD] text-[#0A0A0A] hover:bg-[#F7F7F5]'
                            }`}
                          >
                            {isRunning ? <Pause className="w-3 h-3" /> : <Play className="w-3 h-3" />}
                            {isRunning ? 'Stop' : 'Start'}
                          </button>
                        )}
                      </div>
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() =>
                            void onUpdateActivityStatus(item, isDone ? 'todo' : 'done')
                          }
                          aria-label={isDone ? 'Mark pending' : 'Mark done'}
                          title={isDone ? 'Reopen activity' : 'Mark complete'}
                          className={`p-1.5 rounded border ${
                            isDone
                              ? 'bg-[#16A34A] border-[#16A34A] text-white'
                              : 'border-[#D0D5DD] text-[#525866] hover:text-[#0A0A0A]'
                          }`}
                        >
                          <Check className="w-3.5 h-3.5" />
                        </button>
                        {onUpdateActivity && (
                          <button
                            type="button"
                            onClick={() => openEdit(item)}
                            aria-label={`Edit ${item.title}`}
                            title="Edit activity"
                            className="p-1.5 text-[#687080] hover:text-[#0A0A0A] rounded"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                        )}
                        {(item.ownerId === currentUserUid || isCrmAdmin) && (
                          <button
                            type="button"
                            onClick={() => onDeleteActivity(item)}
                            aria-label={`Delete ${item.title}`}
                            title="Delete activity"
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
        </>
      )}

      {/* Create Activity Modal */}
      {showModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={editingActivity ? 'Edit activity' : 'New lead activity'}
          className="fixed inset-0 z-50 flex items-start sm:items-center justify-center overflow-y-auto bg-[#0A0A0A]/45 px-3 py-4 sm:px-4 sm:py-6"
        >
          <div className="w-full max-w-lg max-h-[92vh] sm:max-h-[90vh] overflow-y-auto my-auto bg-white border border-[#E5E5E2] rounded-lg p-4 sm:p-6">
            <div className="sticky top-0 z-10 bg-white flex items-center justify-between pb-3 border-b border-[#E5E5E2]">
              <h2 className="text-base font-semibold text-[#0A0A0A]">
                {editingActivity ? 'Edit activity' : 'New lead activity'}
              </h2>
              <button
                type="button"
                aria-label="Close modal"
                onClick={() => {
                  setShowModal(false);
                  setEditingActivity(null);
                }}
                className="p-1.5 text-[#687080] hover:text-[#0A0A0A] rounded-md"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={(e) => void handleSave(e)} className="mt-4 space-y-3.5">
              <div>
                <label className="block text-xs font-medium text-[#525866] mb-1">Lead *</label>
                <select
                  value={leadId}
                  disabled={Boolean(editingActivity)}
                  onChange={(e) => setLeadId(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-white border border-[#D0D5DD] rounded-md disabled:bg-[#F7F7F5]"
                >
                  {editingActivity && !leads.some((l) => l.id === editingActivity.leadId) && (
                    <option value={editingActivity.leadId}>{editingActivity.company}</option>
                  )}
                  {leads.map((l) => (
                    <option key={l.id} value={l.id}>
                      {l.company} {l.leadCode ? `(${l.leadCode})` : ''}
                    </option>
                  ))}
                </select>
              </div>
              {activityConfig.titles.length > 0 && (
                <div>
                  <label
                    htmlFor="global-act-title-preset"
                    className="block text-xs font-medium text-[#525866] mb-1"
                  >
                    Quick-pick preset title (optional)
                  </label>
                  <select
                    id="global-act-title-preset"
                    value=""
                    onChange={(e) => {
                      const picked = activityConfig.titles.find((t) => t.id === e.target.value);
                      if (!picked) return;
                      setTitle(picked.label);
                      if (picked.defaultTypeId) setActivityType(picked.defaultTypeId);
                    }}
                    className="w-full px-3 py-2 text-sm bg-[#FAF9F7] border border-[#D0D5DD] rounded-md"
                  >
                    <option value="">Choose from configured titles...</option>
                    {activityConfig.titles.map((preset) => (
                      <option key={preset.id} value={preset.id}>
                        {preset.label}
                      </option>
                    ))}
                  </select>
                </div>
              )}
              <div>
                <label className="block text-xs font-medium text-[#525866] mb-1">
                  Activity title *
                </label>
                <input
                  list="global-act-templates"
                  required
                  value={title}
                  onChange={(e) => {
                    const nextTitle = e.target.value;
                    setTitle(nextTitle);
                    const matched = findActivityTitleMatch(activityConfig.titles, nextTitle);
                    if (matched && !editingActivity) {
                      setActivityType(matched.defaultTypeId);
                    }
                  }}
                  placeholder="Pick a preset or enter custom activity..."
                  className="w-full px-3 py-2 text-sm border border-[#D0D5DD] rounded-md"
                />
                <datalist id="global-act-templates">
                  {activityConfig.titles.map((s) => (
                    <option key={s.id} value={s.label} />
                  ))}
                </datalist>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[#525866] mb-1">Type</label>
                  <select
                    value={activityType}
                    onChange={(e) => setActivityType(e.target.value as CustomActivityType)}
                    className="w-full px-3 py-2 text-sm bg-white border border-[#D0D5DD] rounded-md"
                  >
                    {modalTypeOptions.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#525866] mb-1">Due date</label>
                  <input
                    type="date"
                    value={dueDate}
                    onChange={(e) => setDueDate(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-[#D0D5DD] rounded-md"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-[#525866] mb-1">Assign to</label>
                <select
                  value={assignedToUid}
                  onChange={(e) => setAssignedToUid(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-white border border-[#D0D5DD] rounded-md"
                >
                  {assignableUsers.map((u) => (
                    <option key={u.uid} value={u.uid}>
                      {u.name} {u.email ? `(${u.email})` : ''}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-[#525866] mb-1">Notes</label>
                <textarea
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-[#D0D5DD] rounded-md"
                />
              </div>
              {editingActivity && (
                <div>
                  <label className="block text-xs font-medium text-[#525866] mb-1">Status</label>
                  <select
                    value={status}
                    onChange={(e) => setStatus(e.target.value as CustomActivityStatus)}
                    className="w-full px-3 py-2 text-sm bg-white border border-[#D0D5DD] rounded-md"
                  >
                    {CUSTOM_ACTIVITY_STATUSES.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.label}
                      </option>
                    ))}
                  </select>
                </div>
              )}
              {!editingActivity && (
                <label className="flex items-center gap-2 text-xs text-[#525866]">
                  <input
                    type="checkbox"
                    checked={notifyAssignee}
                    onChange={(e) => setNotifyAssignee(e.target.checked)}
                  />
                  Notify assignee in-app (and prepare email alert)
                </label>
              )}
              {formError && <p className="text-xs text-[#DC2626]">{formError}</p>}
              <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    setShowModal(false);
                    setEditingActivity(null);
                  }}
                  className="px-4 py-2 text-sm border border-[#D0D5DD] rounded-md whitespace-nowrap"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-4 py-2 text-sm font-semibold text-white bg-[#0A0A0A] rounded-md whitespace-nowrap disabled:opacity-60"
                >
                  {saving ? 'Saving...' : editingActivity ? 'Save changes' : 'Create activity'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
