import { useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Briefcase,
  Calendar,
  CheckCircle2,
  Clock,
  Eye,
  History,
  Kanban,
  List,
  LogIn,
  LogOut,
  Pencil,
  Plus,
  RefreshCw,
  Repeat,
  RotateCcw,
  Search,
  Trash2,
  UserCheck,
  X,
} from 'lucide-react';
import {
  BUSINESS_UNITS,
  calculateTaskSummary,
  collectUniqueSortedOptions,
  computeSelectAllState,
  DUE_DATE_BUCKET_OPTIONS,
  formatDurationSeconds,
  formatHoursCompact,
  FUNCTIONAL_TEAMS,
  getFunctionalTeamMeta,
  getTaskElapsedSeconds,
  getTaskPermissionsForCaller,
  isTaskCheckedIn,
  matchesDueDateBucket,
  pruneBulkSelection,
  sortTasks,
  TASK_CATEGORIES,
  TASK_PRIORITY_META,
  TASK_SORT_OPTIONS,
  TASK_STATUS_META,
  toggleBulkSelectionId,
  type DueDateBucketFilter,
  type SortDirection,
  type TaskSortField,
} from '../lib/domain';
import { useLanguage } from '../lib/i18n';
import { taskInputSchema } from '../lib/validation';
import {
  formatRecurrenceSummary,
  isTaskRecurring,
  normalizeTaskRecurrence,
  TASK_RECURRENCE_FILTER_OPTIONS,
  type TaskRecurrenceFilter,
} from '../lib/taskRecurrence';
import {
  DEFAULT_RECURRENCE_FORM,
  TaskRecurrenceFields,
  type TaskRecurrenceFormValue,
} from './TaskRecurrenceFields';
import type {
  AgencyTask,
  BusinessUnit,
  FunctionalTeam,
  Lead,
  PermissionLevel,
  Project,
  TaskPriority,
  TaskStatus,
  TimesheetEntry,
} from '../types/crm';
import type { AssignableUserOption } from './CrmModule';

interface TasksModuleProps {
  tasks: AgencyTask[];
  projects: Project[];
  leads: Lead[];
  timesheets: TimesheetEntry[];
  assignableUsers: AssignableUserOption[];
  currentUserUid: string;
  currentUserName: string;
  selectedUnit: 'ALL' | BusinessUnit;
  accessLevel: PermissionLevel;
  onCreateTask: (
    data: Omit<AgencyTask, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>,
    notifyAssignee: boolean
  ) => Promise<void>;
  onUpdateTask: (
    taskId: string,
    data: Partial<Omit<AgencyTask, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>>,
    notifyAssignee?: boolean
  ) => Promise<void>;
  onUpdateStatus: (taskId: string, status: TaskStatus) => Promise<void>;
  onBulkUpdateStatus?: (tasks: AgencyTask[], status: TaskStatus) => Promise<void>;
  onBulkUpdatePriority?: (tasks: AgencyTask[], priority: TaskPriority) => Promise<void>;
  onCheckInTask: (task: AgencyTask) => Promise<void>;
  onCheckOutTask: (task: AgencyTask) => Promise<void>;
  onDeleteTask: (task: AgencyTask) => void;
  onOpenLead?: (leadId: string) => void;
  unsyncedActivityCount?: number;
  onSyncActivitiesToTasks?: () => Promise<void>;
  isCrmAdmin?: boolean;
  autoOpenCreateTask?: boolean;
  onClearAutoOpenCreateTask?: () => void;
  focusTaskRequest?: { taskId: string; mode: 'view' | 'edit' } | null;
  onClearFocusTaskRequest?: () => void;
}

const PRIORITY_BADGE: Record<TaskPriority, string> = {
  high: 'bg-[#FEE2E2] text-[#B91C1C]',
  medium: 'bg-[#FFF8D6] text-[#8A6D00]',
  low: 'bg-[#F2F2EE] text-[#525866]',
};

const STATUS_BADGE: Record<TaskStatus, string> = {
  todo: 'bg-[#F2F2EE] text-[#525866]',
  in_progress: 'bg-[#E0F2FE] text-[#0369A1]',
  done: 'bg-[#DCFCE7] text-[#15803D]',
};

const TIMESHEET_STATUS_BADGE: Record<TimesheetEntry['status'], string> = {
  open: 'bg-[#FFF8D6] text-[#8A6D00]',
  submitted: 'bg-[#E0F2FE] text-[#0369A1]',
  approved: 'bg-[#DCFCE7] text-[#15803D]',
  rejected: 'bg-[#FEE2E2] text-[#B91C1C]',
};

export function TasksModule({
  tasks,
  projects,
  leads,
  timesheets,
  assignableUsers,
  currentUserUid,
  currentUserName,
  selectedUnit,
  accessLevel,
  onCreateTask,
  onUpdateTask,
  onUpdateStatus,
  onBulkUpdateStatus,
  onBulkUpdatePriority,
  onCheckInTask,
  onCheckOutTask,
  onDeleteTask,
  onOpenLead,
  unsyncedActivityCount = 0,
  onSyncActivitiesToTasks,
  isCrmAdmin = false,
  autoOpenCreateTask = false,
  onClearAutoOpenCreateTask,
  focusTaskRequest = null,
  onClearFocusTaskRequest,
}: TasksModuleProps) {
  const { t } = useLanguage();
  const canEdit = isCrmAdmin || accessLevel === 'edit' || accessLevel === 'admin';
  const [syncingActivities, setSyncingActivities] = useState(false);

  const todayIso = new Date().toISOString().slice(0, 10);

  const [viewMode, setViewMode] = useState<'board' | 'list'>('board');
  const [scopeFilter, setScopeFilter] = useState<'all' | 'mine' | 'checked_in'>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | TaskStatus>('all');
  const [priorityFilter, setPriorityFilter] = useState<'all' | TaskPriority>('all');
  const [teamFilter, setTeamFilter] = useState<'all' | FunctionalTeam>('all');
  const [assigneeFilter, setAssigneeFilter] = useState<string>('all');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [projectFilter, setProjectFilter] = useState<string>('all');
  const [dueFilter, setDueFilter] = useState<DueDateBucketFilter>('all');
  const [recurrenceFilter, setRecurrenceFilter] = useState<TaskRecurrenceFilter>('all');
  const [sortBy, setSortBy] = useState<TaskSortField>('priority');
  const [sortDir, setSortDir] = useState<SortDirection>('asc');
  const [search, setSearch] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<AgencyTask | null>(null);
  const [viewingTask, setViewingTask] = useState<AgencyTask | null>(null);
  const [historyTask, setHistoryTask] = useState<AgencyTask | null>(null);
  const [busyTaskId, setBusyTaskId] = useState<string | null>(null);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(() => new Set());
  const [bulkBusy, setBulkBusy] = useState(false);
  const [bulkPriority, setBulkPriority] = useState<TaskPriority>('medium');
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [notifyAssignee, setNotifyAssignee] = useState(true);
  const [nowMs, setNowMs] = useState(() => Date.now());

  const [form, setForm] = useState({
    title: '',
    description: '',
    status: 'todo' as TaskStatus,
    priority: 'medium' as TaskPriority,
    category: TASK_CATEGORIES[0],
    dueDate: todayIso,
    estimatedHours: '2',
    assignedToUid: currentUserUid,
    assignedToName: currentUserName,
    assignedToEmail: '',
    linkedProjectId: '',
    linkedLeadId: '',
    businessUnit: (selectedUnit === 'ALL' ? 'ADCA' : selectedUnit) as BusinessUnit,
    functionalTeam: 'operation' as FunctionalTeam,
  });
  const [recurrenceForm, setRecurrenceForm] =
    useState<TaskRecurrenceFormValue>(DEFAULT_RECURRENCE_FORM);

  const hasAnyActiveCheckIn = useMemo(() => tasks.some((t) => isTaskCheckedIn(t)), [tasks]);

  useEffect(() => {
    if (!hasAnyActiveCheckIn) return;
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [hasAnyActiveCheckIn]);

  const projectMap = useMemo(() => {
    const map = new Map<string, Project>();
    for (const p of projects) map.set(p.id, p);
    return map;
  }, [projects]);

  const leadMap = useMemo(() => {
    const map = new Map<string, Lead>();
    for (const l of leads) map.set(l.id, l);
    return map;
  }, [leads]);

  const myCheckedInTasks = useMemo(
    () =>
      tasks.filter(
        (t) =>
          isTaskCheckedIn(t) &&
          (t.checkedInByUid === currentUserUid ||
            (!t.checkedInByUid &&
              (t.assignedToUid === currentUserUid || t.ownerId === currentUserUid)))
      ),
    [tasks, currentUserUid]
  );

  const unitTasks = useMemo(
    () => tasks.filter((t) => selectedUnit === 'ALL' || (t.businessUnit ?? 'ADCA') === selectedUnit),
    [tasks, selectedUnit]
  );

  const assigneeOptions = useMemo(() => {
    const map = new Map<string, string>();
    for (const u of assignableUsers) {
      if (u.uid) map.set(u.uid, u.name || u.email || u.uid);
    }
    for (const t of unitTasks) {
      if (t.assignedToUid && !map.has(t.assignedToUid)) {
        map.set(t.assignedToUid, t.assignedToName || t.assignedToEmail || t.assignedToUid);
      }
    }
    return Array.from(map.entries())
      .map(([uid, name]) => ({ uid, name }))
      .sort((a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: 'base' }));
  }, [assignableUsers, unitTasks]);

  const categoryOptions = useMemo(
    () => collectUniqueSortedOptions(unitTasks.map((t) => t.category)),
    [unitTasks]
  );

  const projectOptions = useMemo(() => {
    const seen = new Map<string, string>();
    for (const t of unitTasks) {
      if (!t.linkedProjectId) continue;
      if (!seen.has(t.linkedProjectId)) {
        seen.set(t.linkedProjectId, projectMap.get(t.linkedProjectId)?.name || 'Linked project');
      }
    }
    return Array.from(seen.entries())
      .map(([id, name]) => ({ id, name }))
      .sort((a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: 'base' }));
  }, [unitTasks, projectMap]);

  const filteredTasks = useMemo(() => {
    const q = search.trim().toLowerCase();
    const matched = unitTasks.filter((t) => {
      if (scopeFilter === 'mine') {
        const isMine =
          t.assignedToUid === currentUserUid ||
          (!t.assignedToUid && t.ownerId === currentUserUid) ||
          t.checkedInByUid === currentUserUid;
        if (!isMine) return false;
      }
      if (scopeFilter === 'checked_in' && !isTaskCheckedIn(t)) return false;
      if (statusFilter !== 'all' && t.status !== statusFilter) return false;
      if (priorityFilter !== 'all' && t.priority !== priorityFilter) return false;
      if (teamFilter !== 'all' && t.functionalTeam !== teamFilter) return false;
      if (assigneeFilter !== 'all' && t.assignedToUid !== assigneeFilter) return false;
      if (
        categoryFilter !== 'all' &&
        (t.category || '').trim().toLowerCase() !== categoryFilter.toLowerCase()
      ) {
        return false;
      }
      if (projectFilter !== 'all' && t.linkedProjectId !== projectFilter) return false;
      if (recurrenceFilter === 'recurring' && !isTaskRecurring(t)) return false;
      if (recurrenceFilter === 'one_time' && isTaskRecurring(t)) return false;
      if (!matchesDueDateBucket(t.dueDate, dueFilter, todayIso, t.status === 'done')) return false;
      if (!q) return true;
      const projName = t.linkedProjectId ? projectMap.get(t.linkedProjectId)?.name || '' : '';
      const leadName = t.linkedLeadId ? leadMap.get(t.linkedLeadId)?.company || '' : '';
      return (
        t.title.toLowerCase().includes(q) ||
        t.description.toLowerCase().includes(q) ||
        t.category.toLowerCase().includes(q) ||
        (t.assignedToName || '').toLowerCase().includes(q) ||
        projName.toLowerCase().includes(q) ||
        leadName.toLowerCase().includes(q)
      );
    });
    return sortTasks(matched, sortBy, sortDir, nowMs, true);
  }, [
    unitTasks,
    scopeFilter,
    statusFilter,
    priorityFilter,
    teamFilter,
    assigneeFilter,
    categoryFilter,
    projectFilter,
    recurrenceFilter,
    dueFilter,
    todayIso,
    search,
    currentUserUid,
    projectMap,
    leadMap,
    sortBy,
    sortDir,
    nowMs,
  ]);

  const hasActiveFilterOrSort =
    search.trim() !== '' ||
    scopeFilter !== 'all' ||
    statusFilter !== 'all' ||
    priorityFilter !== 'all' ||
    teamFilter !== 'all' ||
    assigneeFilter !== 'all' ||
    categoryFilter !== 'all' ||
    projectFilter !== 'all' ||
    recurrenceFilter !== 'all' ||
    dueFilter !== 'all' ||
    sortBy !== 'priority' ||
    sortDir !== 'asc';

  const resetFilters = () => {
    setSearch('');
    setScopeFilter('all');
    setStatusFilter('all');
    setPriorityFilter('all');
    setTeamFilter('all');
    setAssigneeFilter('all');
    setCategoryFilter('all');
    setProjectFilter('all');
    setRecurrenceFilter('all');
    setDueFilter('all');
    setSortBy('priority');
    setSortDir('asc');
  };

  const visibleBoardColumns = useMemo(
    () =>
      statusFilter === 'all'
        ? TASK_STATUS_META
        : TASK_STATUS_META.filter((c) => c.id === statusFilter),
    [statusFilter]
  );

  const stats = useMemo(
    () => calculateTaskSummary(filteredTasks, todayIso, nowMs),
    [filteredTasks, todayIso, nowMs]
  );

  const editableFilteredTaskIds = useMemo(
    () =>
      filteredTasks
        .filter(
          (tk) =>
            getTaskPermissionsForCaller(tk, {
              uid: currentUserUid,
              isCrmAdmin,
              accessLevel,
            }).canEdit
        )
        .map((tk) => tk.id),
    [filteredTasks, currentUserUid, isCrmAdmin, accessLevel]
  );

  useEffect(() => {
    setSelectedIds((prev) => pruneBulkSelection(prev, editableFilteredTaskIds));
  }, [editableFilteredTaskIds]);

  const selectAllState = useMemo(
    () => computeSelectAllState(selectedIds, editableFilteredTaskIds),
    [selectedIds, editableFilteredTaskIds]
  );

  const selectedTasksList = useMemo(
    () => filteredTasks.filter((tk) => selectedIds.has(tk.id)),
    [filteredTasks, selectedIds]
  );

  const toggleSelectOne = (taskId: string) => {
    setSelectedIds((prev) => toggleBulkSelectionId(prev, taskId));
  };

  const toggleSelectAll = () => {
    if (selectAllState.allSelected) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(editableFilteredTaskIds));
    }
  };

  const handleApplyBulkStatus = async (status: TaskStatus) => {
    if (selectedTasksList.length === 0 || bulkBusy) return;
    setBulkBusy(true);
    try {
      if (onBulkUpdateStatus) {
        await onBulkUpdateStatus(selectedTasksList, status);
      } else {
        for (const task of selectedTasksList) {
          if (task.status !== status) {
            await onUpdateStatus(task.id, status);
          }
        }
      }
      setSelectedIds(new Set());
    } finally {
      setBulkBusy(false);
    }
  };

  const handleApplyBulkPriority = async (priority: TaskPriority) => {
    if (selectedTasksList.length === 0 || bulkBusy) return;
    setBulkBusy(true);
    try {
      if (onBulkUpdatePriority) {
        await onBulkUpdatePriority(selectedTasksList, priority);
      } else {
        for (const task of selectedTasksList) {
          if (task.priority !== priority) {
            await onUpdateTask(task.id, { priority }, false);
          }
        }
      }
      setSelectedIds(new Set());
    } finally {
      setBulkBusy(false);
    }
  };

  const historySessions = useMemo(() => {
    if (!historyTask) return [];
    return timesheets
      .filter((ts) => ts.source === 'task_timer' && ts.linkedActivityId === historyTask.id)
      .sort((a, b) => (b.checkInIso || b.date).localeCompare(a.checkInIso || a.date));
  }, [historyTask, timesheets]);

  const openCreate = (defaultStatus: TaskStatus = 'todo') => {
    const me = assignableUsers.find((u) => u.uid === currentUserUid);
    setEditing(null);
    setFormError(null);
    setNotifyAssignee(true);
    setForm({
      title: '',
      description: '',
      status: defaultStatus,
      priority: 'medium',
      category: TASK_CATEGORIES[0],
      dueDate: todayIso,
      estimatedHours: '2',
      assignedToUid: me?.uid || currentUserUid,
      assignedToName: me?.name || currentUserName,
      assignedToEmail: me?.email || '',
      linkedProjectId: '',
      linkedLeadId: '',
      businessUnit: selectedUnit === 'ALL' ? 'ADCA' : selectedUnit,
      functionalTeam: 'operation',
    });
    setRecurrenceForm(DEFAULT_RECURRENCE_FORM);
    setModalOpen(true);
  };

  const openEdit = (task: AgencyTask) => {
    setEditing(task);
    setFormError(null);
    setNotifyAssignee(false);
    setForm({
      title: task.title,
      description: task.description,
      status: task.status,
      priority: task.priority,
      category: task.category || TASK_CATEGORIES[0],
      dueDate: task.dueDate || todayIso,
      estimatedHours: String(task.estimatedHours ?? 0),
      assignedToUid: task.assignedToUid || '',
      assignedToName: task.assignedToName || '',
      assignedToEmail: task.assignedToEmail || '',
      linkedProjectId: task.linkedProjectId || '',
      linkedLeadId: task.linkedLeadId || '',
      businessUnit: task.businessUnit ?? 'ADCA',
      functionalTeam: task.functionalTeam ?? 'operation',
    });
    const normalizedRec = normalizeTaskRecurrence(task);
    setRecurrenceForm({
      recurrenceFrequency: normalizedRec.recurrenceFrequency,
      recurrenceInterval: String(normalizedRec.recurrenceInterval || 1),
      recurrenceCustomUnit: normalizedRec.recurrenceCustomUnit,
      recurrenceDays: normalizedRec.recurrenceDays,
      recurrenceMonthDay:
        normalizedRec.recurrenceMonthDay > 0 ? String(normalizedRec.recurrenceMonthDay) : '',
      recurrenceEndMode: normalizedRec.recurrenceEndDate
        ? 'on_date'
        : normalizedRec.recurrenceMaxCount > 0
          ? 'after_count'
          : 'never',
      recurrenceEndDate: normalizedRec.recurrenceEndDate,
      recurrenceMaxCount:
        normalizedRec.recurrenceMaxCount > 0 ? String(normalizedRec.recurrenceMaxCount) : '5',
    });
    setModalOpen(true);
  };

  useEffect(() => {
    if (!autoOpenCreateTask || !canEdit) return;
    openCreate('todo');
    onClearAutoOpenCreateTask?.();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoOpenCreateTask, canEdit]);

  useEffect(() => {
    if (!focusTaskRequest) return;
    const match = tasks.find((tk) => tk.id === focusTaskRequest.taskId);
    if (!match) return;
    if (focusTaskRequest.mode === 'edit') {
      const perms = getTaskPermissionsForCaller(match, {
        uid: currentUserUid,
        isCrmAdmin,
        accessLevel,
      });
      if (perms.canEdit) {
        openEdit(match);
      } else {
        setViewingTask(match);
      }
    } else {
      setViewingTask(match);
    }
    onClearFocusTaskRequest?.();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focusTaskRequest, tasks]);

  useEffect(() => {
    if (!viewingTask) return;
    const updated = tasks.find((tk) => tk.id === viewingTask.id);
    if (!updated) {
      setViewingTask(null);
      return;
    }
    if (updated !== viewingTask) {
      setViewingTask(updated);
    }
  }, [tasks, viewingTask]);

  useEffect(() => {
    if (!historyTask) return;
    const updated = tasks.find((tk) => tk.id === historyTask.id);
    if (!updated) {
      setHistoryTask(null);
      return;
    }
    if (updated !== historyTask) {
      setHistoryTask(updated);
    }
  }, [tasks, historyTask]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);

    const normalizedRec = normalizeTaskRecurrence({
      recurrenceFrequency: recurrenceForm.recurrenceFrequency,
      recurrenceInterval: Number(recurrenceForm.recurrenceInterval || 1),
      recurrenceCustomUnit: recurrenceForm.recurrenceCustomUnit,
      recurrenceDays: recurrenceForm.recurrenceDays,
      recurrenceMonthDay: recurrenceForm.recurrenceMonthDay
        ? Number(recurrenceForm.recurrenceMonthDay)
        : 0,
      recurrenceEndDate:
        recurrenceForm.recurrenceEndMode === 'on_date' ? recurrenceForm.recurrenceEndDate : '',
      recurrenceMaxCount:
        recurrenceForm.recurrenceEndMode === 'after_count'
          ? Number(recurrenceForm.recurrenceMaxCount || 0)
          : 0,
      recurrenceCount: editing?.recurrenceCount ?? (recurrenceForm.recurrenceFrequency === 'none' ? 0 : 1),
      recurrenceParentId: editing?.recurrenceParentId || '',
      recurrenceNextSpawned: editing?.recurrenceNextSpawned ?? false,
    });

    const parsed = taskInputSchema.safeParse({
      title: form.title,
      description: form.description,
      dueDate: form.dueDate,
      priority: form.priority,
      status: form.status,
      linkedLeadId: form.linkedLeadId,
      linkedOrderId: editing?.linkedOrderId || '',
      linkedProjectId: form.linkedProjectId,
      assignedToUid: form.assignedToUid,
      assignedToName: form.assignedToName,
      assignedToEmail: form.assignedToEmail,
      estimatedHours: Number(form.estimatedHours || 0),
      category: form.category,
      businessUnit: form.businessUnit,
      functionalTeam: form.functionalTeam,
      ...normalizedRec,
    });

    if (!parsed.success) {
      setFormError(parsed.error.issues[0]?.message || 'Please check the task details.');
      return;
    }

    setSaving(true);
    try {
      if (editing) {
        await onUpdateTask(editing.id, parsed.data, notifyAssignee);
      } else {
        await onCreateTask(
          {
            ...parsed.data,
            checkedInAtMs: null,
            checkedInByUid: '',
            checkedInByName: '',
            accumulatedSeconds: 0,
            sessionCount: 0,
            lastCheckInTime: '',
            lastCheckOutTime: '',
          },
          notifyAssignee
        );
      }
      setModalOpen(false);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Unable to save task.');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleCheck = async (task: AgencyTask) => {
    if (!canEdit || busyTaskId) return;
    setBusyTaskId(task.id);
    try {
      if (isTaskCheckedIn(task)) {
        await onCheckOutTask(task);
      } else {
        await onCheckInTask(task);
      }
    } finally {
      setBusyTaskId(null);
    }
  };

  const renderCheckInButton = (task: AgencyTask, compact = false) => {
    const live = isTaskCheckedIn(task);
    const elapsed = getTaskElapsedSeconds(task, nowMs);
    const isBusy = busyTaskId === task.id;
    const lockedByOther =
      live && Boolean(task.checkedInByUid) && task.checkedInByUid !== currentUserUid;

    if (!canEdit) {
      return (
        <span className="inline-flex items-center gap-1 font-mono text-[11px] text-[#525866] tabular-nums">
          <Clock className="w-3 h-3" />
          {formatDurationSeconds(elapsed)}
        </span>
      );
    }

    if (live) {
      return (
        <button
          type="button"
          onClick={() => void handleToggleCheck(task)}
          disabled={isBusy}
          title={
            lockedByOther
              ? `Checked in by ${task.checkedInByName || 'teammate'} — click to check out`
              : 'Check out and log session to timesheets'
          }
          className={`inline-flex items-center gap-1.5 rounded-md font-semibold bg-[#DCFCE7] text-[#0A0A0A] border border-[#86EFAC] hover:bg-[#BBF7D0] transition-colors disabled:opacity-60 whitespace-nowrap ${
            compact ? 'px-2 py-1 text-[11px]' : 'px-2.5 py-1.5 text-xs'
          }`}
        >
          <LogOut className="w-3.5 h-3.5 shrink-0 text-[#15803D]" />
          <span className="font-mono tabular-nums">{formatDurationSeconds(elapsed)}</span>
          <span>Check Out</span>
        </button>
      );
    }

    return (
      <button
        type="button"
        onClick={() => void handleToggleCheck(task)}
        disabled={isBusy}
        className={`inline-flex items-center gap-1.5 rounded-md font-semibold bg-[#0A0A0A] text-white hover:bg-[#262626] transition-colors disabled:opacity-60 whitespace-nowrap ${
          compact ? 'px-2 py-1 text-[11px]' : 'px-2.5 py-1.5 text-xs'
        }`}
      >
        <LogIn className="w-3.5 h-3.5 shrink-0 text-[#FECD04]" />
        <span>Check In</span>
      </button>
    );
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#0A0A0A]">{t('section.tasksFull')}</h1>
          <p className="text-sm text-[#666666] mt-1">
            Assign creative agency tasks, track deadlines, and check in / check out directly on each task to auto-log timesheets.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {canEdit && onSyncActivitiesToTasks && unsyncedActivityCount > 0 && (
            <button
              type="button"
              disabled={syncingActivities}
              onClick={async () => {
                setSyncingActivities(true);
                try {
                  await onSyncActivitiesToTasks();
                } finally {
                  setSyncingActivities(false);
                }
              }}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-[#0A0A0A] bg-white border border-[#D0D5DD] hover:bg-[#FFF8D6] hover:border-[#FECD04] rounded-md transition-colors whitespace-nowrap disabled:opacity-60"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${syncingActivities ? 'animate-spin' : ''}`} />
              {t('action.sync')} ({unsyncedActivityCount})
            </button>
          )}
          <div className="inline-flex items-center p-1 bg-[#EFEFEB] rounded-md">
            <button
              type="button"
              onClick={() => setViewMode('board')}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold rounded transition-colors ${
                viewMode === 'board' ? 'bg-white text-[#0A0A0A] shadow-xs' : 'text-[#666666]'
              }`}
            >
              <Kanban className="w-3.5 h-3.5" />
              Board
            </button>
            <button
              type="button"
              onClick={() => setViewMode('list')}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold rounded transition-colors ${
                viewMode === 'list' ? 'bg-white text-[#0A0A0A] shadow-xs' : 'text-[#666666]'
              }`}
            >
              <List className="w-3.5 h-3.5" />
              List
            </button>
          </div>

          {canEdit && (
            <button
              type="button"
              onClick={() => openCreate('todo')}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[#0A0A0A] bg-[#FECD04] hover:bg-[#E5B800] rounded-md transition-colors whitespace-nowrap"
            >
              <Plus className="w-4 h-4" />
              New Task
            </button>
          )}
        </div>
      </div>

      {/* View-Only Banner */}
      {!canEdit && (
        <div className="bg-[#FFF8D6] border border-[#FECD04] text-[#0A0A0A] rounded-md px-4 py-2.5 text-xs font-medium">
          Read-only access enabled for Task Management. Ask an admin to grant Edit or Admin permission to create tasks or check in/out.
        </div>
      )}

      {/* Active Task Check-In Live Banner */}
      {myCheckedInTasks.length > 0 && (
        <div className="bg-[#0A0A0A] text-white border border-[#262626] rounded-lg p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#FECD04]">
              <Clock className="w-4 h-4" />
              Active Task Check-In ({myCheckedInTasks.length})
            </span>
            <span className="text-[11px] text-[#A3A3A3]">
              Check out logs directly to HRMS Timesheets
            </span>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {myCheckedInTasks.map((t) => {
              const elapsed = getTaskElapsedSeconds(t, nowMs);
              const project = t.linkedProjectId ? projectMap.get(t.linkedProjectId) : undefined;
              return (
                <div
                  key={t.id}
                  className="flex items-center justify-between gap-3 bg-[#161616] border border-[#2A2A2A] rounded-md px-3.5 py-2.5"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-white truncate">{t.title}</p>
                    <p className="text-[11px] text-[#A3A3A3] truncate mt-0.5">
                      {project ? `${project.name} · ` : ''}
                      Checked in {t.lastCheckInTime || 'now'}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => void handleToggleCheck(t)}
                    disabled={!canEdit || busyTaskId === t.id}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-[#FECD04] hover:bg-[#E5B800] text-[#0A0A0A] text-xs font-semibold shrink-0 transition-colors disabled:opacity-50"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    <span className="font-mono tabular-nums">{formatDurationSeconds(elapsed)}</span>
                    <span>Check Out</span>
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
        <div className="bg-white border border-[#E5E5E2] rounded-lg p-4">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-[#666666]">
            Total Tasks
          </p>
          <p className="mt-1 text-2xl font-bold font-mono text-[#0A0A0A] tabular-nums">
            {stats.total}
          </p>
          <p className="text-xs text-[#666666] mt-0.5">
            {stats.todo} to do · {stats.inProgress} active
          </p>
        </div>

        <div className="bg-white border border-[#E5E5E2] rounded-lg p-4">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-[#666666]">
            Checked In Now
          </p>
          <p className="mt-1 text-2xl font-bold font-mono text-[#15803D] tabular-nums">
            {stats.checkedInCount}
          </p>
          <p className="text-xs text-[#666666] mt-0.5">
            {stats.totalSessions} session{stats.totalSessions === 1 ? '' : 's'} logged
          </p>
        </div>

        <div className="bg-white border border-[#E5E5E2] rounded-lg p-4">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-[#666666]">
            Overdue
          </p>
          <p
            className={`mt-1 text-2xl font-bold font-mono tabular-nums ${
              stats.overdue > 0 ? 'text-[#B91C1C]' : 'text-[#0A0A0A]'
            }`}
          >
            {stats.overdue}
          </p>
          <p className="text-xs text-[#666666] mt-0.5">Past due date</p>
        </div>

        <div className="bg-white border border-[#E5E5E2] rounded-lg p-4">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-[#666666]">
            Completed
          </p>
          <p className="mt-1 text-2xl font-bold font-mono text-[#0A0A0A] tabular-nums">
            {stats.done}
          </p>
          <p className="text-xs text-[#666666] mt-0.5">
            {stats.total > 0 ? Math.round((stats.done / stats.total) * 100) : 0}% completion
          </p>
        </div>

        <div className="bg-white border border-[#E5E5E2] rounded-lg p-4 col-span-2 lg:col-span-1">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-[#666666]">
            Hours Logged
          </p>
          <p className="mt-1 text-2xl font-bold font-mono text-[#0A0A0A] tabular-nums">
            {formatHoursCompact(stats.totalLoggedHours)}
          </p>
          <p className="text-xs text-[#666666] mt-0.5">
            of {formatHoursCompact(stats.totalEstimatedHours)} est.
          </p>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="bg-white border border-[#E5E5E2] rounded-lg p-3 flex flex-wrap items-center gap-2.5">
        <div className="relative flex-1 min-w-[200px] max-w-xs">
          <Search className="w-4 h-4 text-[#666666] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search tasks, assignees, projects..."
            className="w-full pl-9 pr-3 py-1.5 text-xs bg-[#F7F7F5] border border-[#E5E5E2] rounded-md text-[#0A0A0A] focus:outline-none focus:ring-2 focus:ring-[#FECD04]/50"
          />
        </div>

        <div className="inline-flex items-center p-0.5 bg-[#F2F2EE] rounded-md">
          {(
            [
              ['all', 'All'],
              ['mine', 'My Tasks'],
              ['checked_in', 'Checked In'],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setScopeFilter(id)}
              className={`px-2.5 py-1 text-xs font-semibold rounded transition-colors ${
                scopeFilter === id ? 'bg-[#0A0A0A] text-white' : 'text-[#525866] hover:text-[#0A0A0A]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <select
          aria-label="Filter by status"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as 'all' | TaskStatus)}
          className="px-2.5 py-1.5 text-xs font-medium bg-[#F7F7F5] border border-[#E5E5E2] rounded-md text-[#0A0A0A]"
        >
          <option value="all">All Statuses</option>
          {TASK_STATUS_META.map((s) => (
            <option key={s.id} value={s.id}>
              {s.label}
            </option>
          ))}
        </select>

        <select
          aria-label="Filter by priority"
          value={priorityFilter}
          onChange={(e) => setPriorityFilter(e.target.value as 'all' | TaskPriority)}
          className="px-2.5 py-1.5 text-xs font-medium bg-[#F7F7F5] border border-[#E5E5E2] rounded-md text-[#0A0A0A]"
        >
          <option value="all">All Priorities</option>
          {TASK_PRIORITY_META.map((p) => (
            <option key={p.id} value={p.id}>
              {p.label} Priority
            </option>
          ))}
        </select>

        <select
          aria-label="Filter by team"
          value={teamFilter}
          onChange={(e) => setTeamFilter(e.target.value as 'all' | FunctionalTeam)}
          className="px-2.5 py-1.5 text-xs font-medium bg-[#F7F7F5] border border-[#E5E5E2] rounded-md text-[#0A0A0A]"
        >
          <option value="all">All Teams</option>
          {FUNCTIONAL_TEAMS.map((team) => (
            <option key={team.id} value={team.id}>
              {team.label}
            </option>
          ))}
        </select>

        <select
          aria-label="Filter by assignee"
          value={assigneeFilter}
          onChange={(e) => setAssigneeFilter(e.target.value)}
          className="px-2.5 py-1.5 text-xs font-medium bg-[#F7F7F5] border border-[#E5E5E2] rounded-md text-[#0A0A0A]"
        >
          <option value="all">All Assignees</option>
          {assigneeOptions.map((u) => (
            <option key={u.uid} value={u.uid}>
              {u.name}
            </option>
          ))}
        </select>

        <select
          aria-label="Filter by category"
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
          className="px-2.5 py-1.5 text-xs font-medium bg-[#F7F7F5] border border-[#E5E5E2] rounded-md text-[#0A0A0A]"
        >
          <option value="all">All Categories</option>
          {categoryOptions.map((cat) => (
            <option key={cat} value={cat}>
              {cat}
            </option>
          ))}
        </select>

        {projectOptions.length > 0 && (
          <select
            aria-label="Filter by project"
            value={projectFilter}
            onChange={(e) => setProjectFilter(e.target.value)}
            className="px-2.5 py-1.5 text-xs font-medium bg-[#F7F7F5] border border-[#E5E5E2] rounded-md text-[#0A0A0A] max-w-[190px]"
          >
            <option value="all">All Projects</option>
            {projectOptions.map((proj) => (
              <option key={proj.id} value={proj.id}>
                {proj.name}
              </option>
            ))}
          </select>
        )}

        <select
          aria-label="Filter by due date"
          value={dueFilter}
          onChange={(e) => setDueFilter(e.target.value as DueDateBucketFilter)}
          className="px-2.5 py-1.5 text-xs font-medium bg-[#F7F7F5] border border-[#E5E5E2] rounded-md text-[#0A0A0A]"
        >
          {DUE_DATE_BUCKET_OPTIONS.map((opt) => (
            <option key={opt.id} value={opt.id}>
              {opt.label}
            </option>
          ))}
        </select>

        <select
          aria-label="Filter by repeat schedule"
          value={recurrenceFilter}
          onChange={(e) => setRecurrenceFilter(e.target.value as TaskRecurrenceFilter)}
          className="px-2.5 py-1.5 text-xs font-medium bg-[#F7F7F5] border border-[#E5E5E2] rounded-md text-[#0A0A0A]"
        >
          {TASK_RECURRENCE_FILTER_OPTIONS.map((opt) => (
            <option key={opt.id} value={opt.id}>
              {opt.label}
            </option>
          ))}
        </select>

        <div className="inline-flex items-center rounded-md border border-[#E5E5E2] bg-[#F7F7F5] overflow-hidden">
          <select
            aria-label="Sort tasks"
            value={sortBy}
            onChange={(e) => {
              const next = e.target.value as TaskSortField;
              setSortBy(next);
              const meta = TASK_SORT_OPTIONS.find((o) => o.id === next);
              if (meta) setSortDir(meta.defaultDir);
            }}
            className="px-2 py-1.5 text-xs font-medium bg-[#F7F7F5] text-[#0A0A0A] focus:outline-none"
          >
            {TASK_SORT_OPTIONS.map((opt) => (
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
            className="px-2 py-1.5 border-l border-[#E5E5E2] text-[#0A0A0A] hover:bg-[#EFEFEB] transition-colors"
          >
            {sortDir === 'asc' ? <ArrowUp className="w-3.5 h-3.5" /> : <ArrowDown className="w-3.5 h-3.5" />}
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

        <span className="text-xs font-medium text-[#687080] tabular-nums whitespace-nowrap ml-auto">
          Showing {filteredTasks.length} of {unitTasks.length}
        </span>
      </div>

      {/* Empty State */}
      {filteredTasks.length === 0 ? (
        <div className="bg-white border border-dashed border-[#D0D5DD] rounded-lg py-16 px-6 text-center">
          <CheckCircle2 className="w-8 h-8 text-[#9CA3AF] mx-auto mb-3" />
          <p className="text-sm font-semibold text-[#0A0A0A]">No tasks match your view</p>
          <p className="text-xs text-[#666666] mt-1 max-w-md mx-auto">
            Create a task, assign it to a teammate, and use Check In / Check Out to track real working sessions directly into timesheets.
          </p>
          {canEdit && (
            <button
              type="button"
              onClick={() => openCreate('todo')}
              className="mt-4 inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[#0A0A0A] bg-[#FECD04] hover:bg-[#E5B800] rounded-md"
            >
              <Plus className="w-4 h-4" />
              Create first task
            </button>
          )}
        </div>
      ) : viewMode === 'board' ? (
        /* KANBAN BOARD VIEW */
        <div
          className={`grid grid-cols-1 gap-4 items-start ${
            visibleBoardColumns.length === 1 ? 'max-w-xl' : 'lg:grid-cols-3'
          }`}
        >
          {visibleBoardColumns.map((column) => {
            const colTasks = filteredTasks.filter((t) => t.status === column.id);
            return (
              <div
                key={column.id}
                className="bg-[#EFEFEB] border border-[#E5E5E2] rounded-lg p-3 space-y-3 min-h-[260px]"
              >
                <div className="flex items-center justify-between gap-2 px-1">
                  <div>
                    <h2 className="text-xs font-bold uppercase tracking-wider text-[#0A0A0A]">
                      {column.label}
                    </h2>
                    <p className="text-[11px] text-[#666666]">{column.description}</p>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span className="font-mono text-xs font-bold text-[#0A0A0A] bg-white border border-[#E5E5E2] rounded px-2 py-0.5 tabular-nums">
                      {colTasks.length}
                    </span>
                    {canEdit && (
                      <button
                        type="button"
                        onClick={() => openCreate(column.id)}
                        aria-label={`Add task to ${column.label}`}
                        className="p-1 text-[#525866] hover:text-[#0A0A0A] hover:bg-white rounded transition-colors"
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>

                {colTasks.length === 0 ? (
                  <p className="text-xs text-[#666666] text-center py-8 border border-dashed border-[#D0D5DD] rounded-md bg-white/50">
                    No tasks here
                  </p>
                ) : (
                  <div className="space-y-2.5">
                    {colTasks.map((task) => {
                      const live = isTaskCheckedIn(task);
                      const elapsed = getTaskElapsedSeconds(task, nowMs);
                      const elapsedHours = Math.round((elapsed / 3600) * 100) / 100;
                      const estHours = task.estimatedHours ?? 0;
                      const progressPct =
                        estHours > 0 ? Math.min(100, Math.round((elapsedHours / estHours) * 100)) : 0;
                      const overdue =
                        task.status !== 'done' && Boolean(task.dueDate && task.dueDate < todayIso);
                      const project = task.linkedProjectId
                        ? projectMap.get(task.linkedProjectId)
                        : undefined;
                      const lead = task.linkedLeadId ? leadMap.get(task.linkedLeadId) : undefined;
                      const perms = getTaskPermissionsForCaller(task, {
                        uid: currentUserUid,
                        isCrmAdmin,
                        accessLevel,
                      });

                      const isSelected = selectedIds.has(task.id);

                      return (
                        <article
                          key={task.id}
                          className={`bg-white rounded-md p-3.5 border transition-colors space-y-3 ${
                            isSelected
                              ? 'border-[#0A0A0A] ring-1 ring-[#FECD04] bg-[#FFFDF4]'
                              : live
                                ? 'border-[#16A34A] ring-1 ring-[#16A34A]/30'
                                : 'border-[#E5E5E2]'
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0 space-y-1 flex items-start gap-2">
                              {perms.canEdit && (
                                <input
                                  type="checkbox"
                                  aria-label={`Select task ${task.title}`}
                                  disabled={bulkBusy}
                                  checked={isSelected}
                                  onChange={() => toggleSelectOne(task.id)}
                                  className="mt-0.5 w-4 h-4 rounded border-[#D0D5DD] accent-[#0A0A0A] cursor-pointer shrink-0"
                                />
                              )}
                              <div className="min-w-0 space-y-1">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span
                                  className={`px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide rounded ${
                                    PRIORITY_BADGE[task.priority]
                                  }`}
                                >
                                  {task.priority}
                                </span>
                                <span className="text-[10px] font-medium text-[#525866] bg-[#F2F2EE] px-1.5 py-0.5 rounded">
                                  {task.category}
                                </span>
                                {task.businessUnit && (
                                  <span className="text-[10px] font-mono font-semibold text-[#0A0A0A] bg-[#F7F7F5] border border-[#E5E5E2] px-1.5 py-0.5 rounded">
                                    {task.businessUnit}
                                  </span>
                                )}
                                {task.linkedActivityId && (
                                  <span className="text-[10px] font-semibold text-[#15803D] bg-[#DCFCE7] px-1.5 py-0.5 rounded">
                                    {t('myday.badge.activity')}
                                  </span>
                                )}
                                {isTaskRecurring(task) && (
                                  <span
                                    title={formatRecurrenceSummary(task)}
                                    className="inline-flex items-center gap-1 text-[10px] font-semibold text-[#8A6D00] bg-[#FFF8D6] px-1.5 py-0.5 rounded"
                                  >
                                    <Repeat className="w-2.5 h-2.5" />
                                    {formatRecurrenceSummary(task, { compact: true })}
                                  </span>
                                )}
                              </div>
                              <button
                                type="button"
                                onClick={() => setViewingTask(task)}
                                className="text-sm font-semibold text-[#0A0A0A] leading-snug text-left hover:underline block max-w-full"
                              >
                                {task.title}
                              </button>
                              </div>
                            </div>

                            <div className="flex items-center gap-0.5 shrink-0">
                              <button
                                type="button"
                                onClick={() => setViewingTask(task)}
                                title="View task details"
                                aria-label={`View ${task.title}`}
                                className="p-1 text-[#666666] hover:text-[#0A0A0A] rounded hover:bg-[#F7F7F5]"
                              >
                                <Eye className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => setHistoryTask(task)}
                                title="View check-in / check-out history"
                                className="p-1 text-[#666666] hover:text-[#0A0A0A] rounded hover:bg-[#F7F7F5]"
                              >
                                <History className="w-3.5 h-3.5" />
                              </button>
                              {perms.canEdit && (
                                <button
                                  type="button"
                                  onClick={() => openEdit(task)}
                                  title="Edit task"
                                  aria-label={`Edit ${task.title}`}
                                  className="p-1 text-[#666666] hover:text-[#0A0A0A] rounded hover:bg-[#F7F7F5]"
                                >
                                  <Pencil className="w-3.5 h-3.5" />
                                </button>
                              )}
                              {perms.canDelete && (
                                <button
                                  type="button"
                                  onClick={() => onDeleteTask(task)}
                                  title="Delete task"
                                  aria-label={`Delete ${task.title}`}
                                  className="p-1 text-[#666666] hover:text-[#B91C1C] rounded hover:bg-[#FEF2F2]"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </div>
                          </div>

                          {task.description && (
                            <p className="text-xs text-[#525866] line-clamp-2">{task.description}</p>
                          )}

                          {(project || lead) && (
                            <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                              {project && (
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#F7F7F5] border border-[#E5E5E2] text-[#0A0A0A]">
                                  <Briefcase className="w-3 h-3 text-[#666666]" />
                                  <span className="truncate max-w-[140px]">{project.name}</span>
                                </span>
                              )}
                              {lead && (
                                <button
                                  type="button"
                                  onClick={() => onOpenLead?.(lead.id)}
                                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#FFF8D6] text-[#0A0A0A] hover:bg-[#FECD04]/50 transition-colors"
                                >
                                  <span className="truncate max-w-[140px]">{lead.company}</span>
                                </button>
                              )}
                            </div>
                          )}

                          {/* Time Tracking Bar */}
                          <div className="space-y-1.5 pt-1 border-t border-[#F0F1F4]">
                            <div className="flex items-center justify-between text-[11px] font-mono tabular-nums">
                              <span className="text-[#0A0A0A] font-semibold">
                                {formatDurationSeconds(elapsed)} logged
                              </span>
                              <span className="text-[#666666]">
                                {estHours > 0 ? `Est. ${formatHoursCompact(estHours)}` : `${task.sessionCount ?? 0} sessions`}
                              </span>
                            </div>
                            {estHours > 0 && (
                              <div className="h-1.5 bg-[#EFEFEB] rounded-full overflow-hidden">
                                <div
                                  className={`h-full rounded-full transition-all ${
                                    elapsedHours > estHours ? 'bg-[#B91C1C]' : 'bg-[#FECD04]'
                                  }`}
                                  style={{ width: `${progressPct}%` }}
                                />
                              </div>
                            )}
                            {(task.lastCheckInTime || task.lastCheckOutTime) && (
                              <p className="text-[10px] text-[#666666] font-mono tabular-nums">
                                Last: {task.lastCheckInTime || '--:--'} →{' '}
                                {live ? 'Active' : task.lastCheckOutTime || '--:--'}
                                {live && task.checkedInByName ? ` (${task.checkedInByName})` : ''}
                              </p>
                            )}
                          </div>

                          {/* Meta Footer */}
                          <div className="flex items-center justify-between gap-2 text-[11px] text-[#525866]">
                            <span className="inline-flex items-center gap-1 truncate min-w-0">
                              <UserCheck className="w-3 h-3 shrink-0" />
                              <span className="truncate">
                                {task.assignedToName || 'Unassigned'}
                              </span>
                            </span>
                            {task.dueDate && (
                              <span
                                className={`inline-flex items-center gap-1 font-mono shrink-0 tabular-nums ${
                                  overdue ? 'text-[#B91C1C] font-semibold' : 'text-[#525866]'
                                }`}
                              >
                                <Calendar className="w-3 h-3" />
                                {task.dueDate}
                              </span>
                            )}
                          </div>

                          {/* Actions: Check In / Out + Status switcher */}
                          <div className="flex items-center justify-between gap-2 pt-2 border-t border-[#F0F1F4]">
                            {renderCheckInButton(task, true)}

                            {perms.canEdit ? (
                              <select
                                aria-label={`Change status for ${task.title}`}
                                value={task.status}
                                onChange={(e) =>
                                  void onUpdateStatus(task.id, e.target.value as TaskStatus)
                                }
                                className="px-2 py-1 text-[11px] font-semibold bg-[#F7F7F5] border border-[#E5E5E2] rounded text-[#0A0A0A]"
                              >
                                {TASK_STATUS_META.map((s) => (
                                  <option key={s.id} value={s.id}>
                                    {s.label}
                                  </option>
                                ))}
                              </select>
                            ) : (
                              <span
                                className={`px-2 py-0.5 text-[10px] font-semibold rounded ${
                                  STATUS_BADGE[task.status]
                                }`}
                              >
                                {TASK_STATUS_META.find((s) => s.id === task.status)?.label}
                              </span>
                            )}
                          </div>
                        </article>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      ) : (
        /* LIST VIEW */
        <div className="bg-white border border-[#E5E5E2] rounded-lg overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-[#F7F7F5] border-b border-[#E5E5E2] text-[11px] uppercase tracking-wider text-[#525866]">
                  <th className="py-3 pl-4 pr-2 w-10">
                    <input
                      type="checkbox"
                      aria-label="Select all visible tasks"
                      disabled={editableFilteredTaskIds.length === 0 || bulkBusy}
                      checked={selectAllState.allSelected}
                      ref={(el) => {
                        if (el) el.indeterminate = selectAllState.someSelected;
                      }}
                      onChange={toggleSelectAll}
                      className="w-4 h-4 rounded border-[#D0D5DD] accent-[#0A0A0A] cursor-pointer disabled:opacity-40"
                    />
                  </th>
                  <th className="py-3 px-4 font-semibold">Task</th>
                  <th className="py-3 px-3 font-semibold">Assignee / Team</th>
                  <th className="py-3 px-3 font-semibold">Status</th>
                  <th className="py-3 px-3 font-semibold">Due Date</th>
                  <th className="py-3 px-3 font-semibold">Logged Time</th>
                  <th className="py-3 px-3 font-semibold">Check In / Out</th>
                  <th className="py-3 px-4 font-semibold text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F0F1F4]">
                {filteredTasks.map((task) => {
                  const live = isTaskCheckedIn(task);
                  const elapsed = getTaskElapsedSeconds(task, nowMs);
                  const overdue =
                    task.status !== 'done' && Boolean(task.dueDate && task.dueDate < todayIso);
                  const project = task.linkedProjectId
                    ? projectMap.get(task.linkedProjectId)
                    : undefined;
                  const perms = getTaskPermissionsForCaller(task, {
                    uid: currentUserUid,
                    isCrmAdmin,
                    accessLevel,
                  });
                  const isSelected = selectedIds.has(task.id);

                  return (
                    <tr
                      key={task.id}
                      className={
                        isSelected
                          ? 'bg-[#FFFDF0]'
                          : live
                            ? 'bg-[#F0FDF4]'
                            : 'hover:bg-[#FAFAFA]'
                      }
                    >
                      <td className="py-3 pl-4 pr-2 w-10">
                        <input
                          type="checkbox"
                          aria-label={`Select task ${task.title}`}
                          disabled={!perms.canEdit || bulkBusy}
                          checked={isSelected}
                          onChange={() => toggleSelectOne(task.id)}
                          className="w-4 h-4 rounded border-[#D0D5DD] accent-[#0A0A0A] cursor-pointer disabled:opacity-30"
                        />
                      </td>
                      <td className="py-3 px-4 min-w-[240px]">
                        <div className="flex items-center gap-1.5 mb-0.5">
                          <span
                            className={`px-1.5 py-0.5 text-[10px] font-semibold uppercase rounded ${
                              PRIORITY_BADGE[task.priority]
                            }`}
                          >
                            {task.priority}
                          </span>
                          <span className="text-[10px] text-[#525866]">{task.category}</span>
                          {task.linkedActivityId && (
                            <span className="text-[10px] font-semibold text-[#15803D] bg-[#DCFCE7] px-1.5 py-0.5 rounded">
                              {t('myday.badge.activity')}
                            </span>
                          )}
                          {isTaskRecurring(task) && (
                            <span
                              title={formatRecurrenceSummary(task)}
                              className="inline-flex items-center gap-1 text-[10px] font-semibold text-[#8A6D00] bg-[#FFF8D6] px-1.5 py-0.5 rounded"
                            >
                              <Repeat className="w-2.5 h-2.5" />
                              {formatRecurrenceSummary(task, { compact: true })}
                            </span>
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={() => setViewingTask(task)}
                          className="font-semibold text-[#0A0A0A] text-left hover:underline"
                        >
                          {task.title}
                        </button>
                        {project && (
                          <p className="text-[11px] text-[#666666] mt-0.5">{project.name}</p>
                        )}
                      </td>

                      <td className="py-3 px-3 whitespace-nowrap">
                        <p className="font-medium text-[#0A0A0A]">
                          {task.assignedToName || 'Unassigned'}
                        </p>
                        <p className="text-[11px] text-[#666666]">
                          {task.functionalTeam
                            ? getFunctionalTeamMeta(task.functionalTeam).shortLabel
                            : 'General'}{' '}
                          · {task.businessUnit ?? 'ADCA'}
                        </p>
                      </td>

                      <td className="py-3 px-3 whitespace-nowrap">
                        {perms.canEdit ? (
                          <select
                            aria-label={`Status for ${task.title}`}
                            value={task.status}
                            onChange={(e) =>
                              void onUpdateStatus(task.id, e.target.value as TaskStatus)
                            }
                            className="px-2 py-1 text-[11px] font-semibold bg-[#F7F7F5] border border-[#E5E5E2] rounded text-[#0A0A0A]"
                          >
                            {TASK_STATUS_META.map((s) => (
                              <option key={s.id} value={s.id}>
                                {s.label}
                              </option>
                            ))}
                          </select>
                        ) : (
                          <span
                            className={`px-2 py-0.5 text-[10px] font-semibold rounded ${
                              STATUS_BADGE[task.status]
                            }`}
                          >
                            {TASK_STATUS_META.find((s) => s.id === task.status)?.label}
                          </span>
                        )}
                      </td>

                      <td
                        className={`py-3 px-3 whitespace-nowrap font-mono tabular-nums ${
                          overdue ? 'text-[#B91C1C] font-semibold' : 'text-[#525866]'
                        }`}
                      >
                        {task.dueDate || '—'}
                      </td>

                      <td className="py-3 px-3 whitespace-nowrap font-mono tabular-nums">
                        <p className="font-semibold text-[#0A0A0A]">
                          {formatDurationSeconds(elapsed)}
                        </p>
                        <p className="text-[10px] text-[#666666]">
                          {task.sessionCount ?? 0} session{(task.sessionCount ?? 0) === 1 ? '' : 's'}
                          {task.estimatedHours ? ` / ${formatHoursCompact(task.estimatedHours)}` : ''}
                        </p>
                      </td>

                      <td className="py-3 px-3 whitespace-nowrap">
                        {renderCheckInButton(task, true)}
                      </td>

                      <td className="py-3 px-4 whitespace-nowrap text-right">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => setViewingTask(task)}
                            title="View task details"
                            aria-label={`View ${task.title}`}
                            className="p-1.5 text-[#525866] hover:text-[#0A0A0A] rounded hover:bg-[#F2F2EE]"
                          >
                            <Eye className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setHistoryTask(task)}
                            title="Session history"
                            className="p-1.5 text-[#525866] hover:text-[#0A0A0A] rounded hover:bg-[#F2F2EE]"
                          >
                            <History className="w-3.5 h-3.5" />
                          </button>
                          {perms.canEdit && (
                            <button
                              type="button"
                              onClick={() => openEdit(task)}
                              title="Edit task"
                              aria-label={`Edit ${task.title}`}
                              className="p-1.5 text-[#525866] hover:text-[#0A0A0A] rounded hover:bg-[#F2F2EE]"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                          )}
                          {perms.canDelete && (
                            <button
                              type="button"
                              onClick={() => onDeleteTask(task)}
                              title="Delete task"
                              aria-label={`Delete ${task.title}`}
                              className="p-1.5 text-[#525866] hover:text-[#B91C1C] rounded hover:bg-[#FEF2F2]"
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
        </div>
      )}

      {/* CREATE / EDIT MODAL */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0A0A0A]/55 p-4">
          <div className="bg-white border border-[#E5E5E2] rounded-lg shadow-xl w-full max-w-xl max-h-[90vh] flex flex-col">
            <div className="px-5 py-4 border-b border-[#E5E5E2] flex items-center justify-between">
              <h2 className="text-base font-bold text-[#0A0A0A]">
                {editing ? 'Edit Task' : 'New Task'}
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                aria-label="Close modal"
                className="p-1 text-[#666666] hover:text-[#0A0A0A]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={(e) => void handleSubmit(e)} className="p-5 overflow-y-auto space-y-4">
              {formError && (
                <p className="text-xs font-medium text-[#B91C1C] bg-[#FEF2F2] border border-[#FECACA] rounded px-3 py-2">
                  {formError}
                </p>
              )}

              <div>
                <label className="block text-xs font-semibold text-[#0A0A0A] mb-1">
                  Task title *
                </label>
                <input
                  type="text"
                  required
                  value={form.title}
                  onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
                  placeholder="e.g. Deliver Q1 Instagram campaign reels"
                  className="w-full px-3 py-2 text-sm bg-[#F7F7F5] border border-[#E5E5E2] rounded-md text-[#0A0A0A]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#0A0A0A] mb-1">
                  Description / deliverables
                </label>
                <textarea
                  rows={3}
                  value={form.description}
                  onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
                  placeholder="Brief, checklist, or client requirements..."
                  className="w-full px-3 py-2 text-sm bg-[#F7F7F5] border border-[#E5E5E2] rounded-md text-[#0A0A0A]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-[#0A0A0A] mb-1">Status</label>
                  <select
                    value={form.status}
                    onChange={(e) => setForm((f) => ({ ...f, status: e.target.value as TaskStatus }))}
                    className="w-full px-2.5 py-2 text-xs bg-[#F7F7F5] border border-[#E5E5E2] rounded-md text-[#0A0A0A]"
                  >
                    {TASK_STATUS_META.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#0A0A0A] mb-1">Priority</label>
                  <select
                    value={form.priority}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, priority: e.target.value as TaskPriority }))
                    }
                    className="w-full px-2.5 py-2 text-xs bg-[#F7F7F5] border border-[#E5E5E2] rounded-md text-[#0A0A0A]"
                  >
                    {TASK_PRIORITY_META.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#0A0A0A] mb-1">Category</label>
                  <select
                    value={form.category}
                    onChange={(e) => setForm((f) => ({ ...f, category: e.target.value }))}
                    className="w-full px-2.5 py-2 text-xs bg-[#F7F7F5] border border-[#E5E5E2] rounded-md text-[#0A0A0A]"
                  >
                    {TASK_CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-[#0A0A0A] mb-1">
                    Assign to
                  </label>
                  <select
                    value={form.assignedToUid}
                    onChange={(e) => {
                      const picked = assignableUsers.find((u) => u.uid === e.target.value);
                      setForm((f) => ({
                        ...f,
                        assignedToUid: picked?.uid || '',
                        assignedToName: picked?.name || '',
                        assignedToEmail: picked?.email || '',
                      }));
                    }}
                    className="w-full px-2.5 py-2 text-xs bg-[#F7F7F5] border border-[#E5E5E2] rounded-md text-[#0A0A0A]"
                  >
                    <option value="">Unassigned (anyone can pick up)</option>
                    {assignableUsers.map((u) => (
                      <option key={u.uid} value={u.uid}>
                        {u.name} ({u.role})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#0A0A0A] mb-1">
                    Functional team
                  </label>
                  <select
                    value={form.functionalTeam}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, functionalTeam: e.target.value as FunctionalTeam }))
                    }
                    className="w-full px-2.5 py-2 text-xs bg-[#F7F7F5] border border-[#E5E5E2] rounded-md text-[#0A0A0A]"
                  >
                    {FUNCTIONAL_TEAMS.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-[#0A0A0A] mb-1">
                    Business unit
                  </label>
                  <select
                    value={form.businessUnit}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, businessUnit: e.target.value as BusinessUnit }))
                    }
                    className="w-full px-2.5 py-2 text-xs bg-[#F7F7F5] border border-[#E5E5E2] rounded-md text-[#0A0A0A]"
                  >
                    {BUSINESS_UNITS.map((u) => (
                      <option key={u.id} value={u.id}>
                        {u.id} — {u.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#0A0A0A] mb-1">Due date</label>
                  <input
                    type="date"
                    value={form.dueDate}
                    onChange={(e) => setForm((f) => ({ ...f, dueDate: e.target.value }))}
                    className="w-full px-2.5 py-2 text-xs bg-[#F7F7F5] border border-[#E5E5E2] rounded-md text-[#0A0A0A]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#0A0A0A] mb-1">
                    Est. hours
                  </label>
                  <input
                    type="number"
                    min="0"
                    max="1000"
                    step="0.5"
                    value={form.estimatedHours}
                    onChange={(e) => setForm((f) => ({ ...f, estimatedHours: e.target.value }))}
                    className="w-full px-2.5 py-2 text-xs font-mono bg-[#F7F7F5] border border-[#E5E5E2] rounded-md text-[#0A0A0A]"
                  />
                </div>
              </div>

              <TaskRecurrenceFields
                value={recurrenceForm}
                dueDate={form.dueDate}
                recurrenceCount={editing?.recurrenceCount}
                onChange={setRecurrenceForm}
              />

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-[#0A0A0A] mb-1">
                    Link to project (optional)
                  </label>
                  <select
                    value={form.linkedProjectId}
                    onChange={(e) => setForm((f) => ({ ...f, linkedProjectId: e.target.value }))}
                    className="w-full px-2.5 py-2 text-xs bg-[#F7F7F5] border border-[#E5E5E2] rounded-md text-[#0A0A0A]"
                  >
                    <option value="">No linked project</option>
                    {projects.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name} ({p.clientName})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#0A0A0A] mb-1">
                    Link to CRM lead (optional)
                  </label>
                  <select
                    value={form.linkedLeadId}
                    onChange={(e) => setForm((f) => ({ ...f, linkedLeadId: e.target.value }))}
                    className="w-full px-2.5 py-2 text-xs bg-[#F7F7F5] border border-[#E5E5E2] rounded-md text-[#0A0A0A]"
                  >
                    <option value="">No linked lead</option>
                    {leads.map((l) => (
                      <option key={l.id} value={l.id}>
                        {l.company} — {l.title}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {form.assignedToUid && form.assignedToUid !== currentUserUid && (
                <label className="flex items-center gap-2 text-xs text-[#0A0A0A] pt-1">
                  <input
                    type="checkbox"
                    checked={notifyAssignee}
                    onChange={(e) => setNotifyAssignee(e.target.checked)}
                    className="rounded border-[#D0D5DD]"
                  />
                  Send in-app notification to {form.assignedToName || 'assignee'}
                </label>
              )}

              <div className="pt-3 border-t border-[#E5E5E2] flex items-center justify-between gap-2">
                <div>
                  {editing &&
                    getTaskPermissionsForCaller(editing, {
                      uid: currentUserUid,
                      isCrmAdmin,
                      accessLevel,
                    }).canDelete && (
                      <button
                        type="button"
                        onClick={() => {
                          const target = editing;
                          setModalOpen(false);
                          onDeleteTask(target);
                        }}
                        className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-[#B91C1C] bg-[#FEF2F2] hover:bg-[#FEE2E2] rounded-md"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        Delete task
                      </button>
                    )}
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setModalOpen(false)}
                    className="px-4 py-2 text-xs font-semibold text-[#525866] hover:text-[#0A0A0A]"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={saving}
                    className="px-4 py-2 text-xs font-semibold text-[#0A0A0A] bg-[#FECD04] hover:bg-[#E5B800] rounded-md disabled:opacity-50"
                  >
                    {saving ? 'Saving...' : editing ? 'Save changes' : 'Create task'}
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* TASK DETAIL (READ) MODAL */}
      {viewingTask && (() => {
        const perms = getTaskPermissionsForCaller(viewingTask, {
          uid: currentUserUid,
          isCrmAdmin,
          accessLevel,
        });
        const live = isTaskCheckedIn(viewingTask);
        const elapsed = getTaskElapsedSeconds(viewingTask, nowMs);
        const overdue =
          viewingTask.status !== 'done' &&
          Boolean(viewingTask.dueDate && viewingTask.dueDate < todayIso);
        const project = viewingTask.linkedProjectId
          ? projectMap.get(viewingTask.linkedProjectId)
          : undefined;
        const lead = viewingTask.linkedLeadId ? leadMap.get(viewingTask.linkedLeadId) : undefined;

        return (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0A0A0A]/55 p-4">
            <div className="bg-white border border-[#E5E5E2] rounded-lg shadow-xl w-full max-w-xl max-h-[90vh] flex flex-col">
              <div className="px-5 py-4 border-b border-[#E5E5E2] flex items-start justify-between gap-3">
                <div className="min-w-0 space-y-1.5">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span
                      className={`px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide rounded ${
                        PRIORITY_BADGE[viewingTask.priority]
                      }`}
                    >
                      {viewingTask.priority}
                    </span>
                    <span
                      className={`px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide rounded ${
                        STATUS_BADGE[viewingTask.status]
                      }`}
                    >
                      {TASK_STATUS_META.find((s) => s.id === viewingTask.status)?.label ?? viewingTask.status}
                    </span>
                    <span className="text-[10px] font-medium text-[#525866] bg-[#F2F2EE] px-2 py-0.5 rounded">
                      {viewingTask.category}
                    </span>
                    {viewingTask.businessUnit && (
                      <span className="text-[10px] font-mono font-semibold text-[#0A0A0A] bg-[#F7F7F5] border border-[#E5E5E2] px-2 py-0.5 rounded">
                        {viewingTask.businessUnit}
                      </span>
                    )}
                    {viewingTask.linkedActivityId && (
                      <span className="text-[10px] font-semibold text-[#15803D] bg-[#DCFCE7] px-2 py-0.5 rounded">
                        {t('myday.badge.activity')}
                      </span>
                    )}
                    {isTaskRecurring(viewingTask) && (
                      <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-[#8A6D00] bg-[#FFF8D6] px-2 py-0.5 rounded">
                        <Repeat className="w-3 h-3" />
                        {formatRecurrenceSummary(viewingTask, { compact: true })}
                      </span>
                    )}
                  </div>
                  <h2 className="text-base font-semibold text-[#0A0A0A] leading-snug">
                    {viewingTask.title}
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => setViewingTask(null)}
                  className="p-1 text-[#666666] hover:text-[#0A0A0A] rounded hover:bg-[#F2F2EE] shrink-0"
                  aria-label="Close task details"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="p-5 overflow-y-auto space-y-4">
                <div>
                  <p className="text-[10px] font-semibold uppercase tracking-wide text-[#666666] mb-1">
                    Description
                  </p>
                  <p className="text-xs text-[#344054] whitespace-pre-wrap leading-relaxed bg-[#F7F7F5] border border-[#E5E5E2] rounded-md p-3">
                    {viewingTask.description?.trim() || 'No description added yet.'}
                  </p>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs">
                  <div className="bg-[#F7F7F5] rounded-md p-3">
                    <p className="text-[10px] font-semibold uppercase text-[#666666]">Assignee</p>
                    <p className="font-semibold text-[#0A0A0A] mt-1 truncate">
                      {viewingTask.assignedToName || 'Unassigned'}
                    </p>
                    {viewingTask.assignedToEmail && (
                      <p className="text-[10px] text-[#666666] truncate">
                        {viewingTask.assignedToEmail}
                      </p>
                    )}
                  </div>
                  <div className="bg-[#F7F7F5] rounded-md p-3">
                    <p className="text-[10px] font-semibold uppercase text-[#666666]">Due Date</p>
                    <p
                      className={`font-mono font-semibold mt-1 tabular-nums ${
                        overdue ? 'text-[#B91C1C]' : 'text-[#0A0A0A]'
                      }`}
                    >
                      {viewingTask.dueDate || '—'}
                    </p>
                    {overdue && (
                      <p className="text-[10px] font-semibold text-[#B91C1C]">Overdue</p>
                    )}
                  </div>
                  <div className="bg-[#F7F7F5] rounded-md p-3">
                    <p className="text-[10px] font-semibold uppercase text-[#666666]">Team</p>
                    <p className="font-semibold text-[#0A0A0A] mt-1">
                      {viewingTask.functionalTeam
                        ? getFunctionalTeamMeta(viewingTask.functionalTeam).shortLabel
                        : 'General'}
                    </p>
                  </div>
                  <div className="bg-[#F7F7F5] rounded-md p-3">
                    <p className="text-[10px] font-semibold uppercase text-[#666666]">
                      Time Logged
                    </p>
                    <p className="font-mono font-bold text-[#0A0A0A] mt-1 tabular-nums">
                      {formatDurationSeconds(elapsed)}
                    </p>
                  </div>
                  <div className="bg-[#F7F7F5] rounded-md p-3">
                    <p className="text-[10px] font-semibold uppercase text-[#666666]">Estimate</p>
                    <p className="font-mono font-semibold text-[#0A0A0A] mt-1 tabular-nums">
                      {viewingTask.estimatedHours
                        ? formatHoursCompact(viewingTask.estimatedHours)
                        : '—'}
                    </p>
                  </div>
                  <div className="bg-[#F7F7F5] rounded-md p-3">
                    <p className="text-[10px] font-semibold uppercase text-[#666666]">Sessions</p>
                    <p className="font-mono font-semibold text-[#0A0A0A] mt-1 tabular-nums">
                      {viewingTask.sessionCount ?? 0} {live ? '· Live' : ''}
                    </p>
                  </div>
                </div>

                {isTaskRecurring(viewingTask) && (
                  <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 bg-[#FFFDF2] border border-[#FECD04]/50 rounded-md text-xs">
                    <span className="inline-flex items-center gap-1.5 font-semibold text-[#0A0A0A]">
                      <Repeat className="w-3.5 h-3.5 text-[#8A6D00]" />
                      {formatRecurrenceSummary(viewingTask)}
                    </span>
                    <span className="font-mono text-[11px] text-[#525866] tabular-nums">
                      Occurrence #{Math.max(1, viewingTask.recurrenceCount || 1)}
                      {viewingTask.recurrenceNextSpawned ? ' · Next created' : ''}
                    </span>
                  </div>
                )}

                {(project || lead) && (
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    {project && (
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded bg-[#F7F7F5] border border-[#E5E5E2] text-[#0A0A0A]">
                        <Briefcase className="w-3.5 h-3.5 text-[#666666]" />
                        {project.name}
                      </span>
                    )}
                    {lead && (
                      <button
                        type="button"
                        onClick={() => {
                          setViewingTask(null);
                          onOpenLead?.(lead.id);
                        }}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded bg-[#FFF8D6] border border-[#FECD04]/60 text-[#0A0A0A] hover:bg-[#FECD04]/30"
                      >
                        {lead.company} — {lead.title}
                      </button>
                    )}
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#F0F1F4]">
                  {renderCheckInButton(viewingTask, false)}
                  {perms.canEdit && (
                    <div className="flex items-center gap-2">
                      <label htmlFor="detail-task-status" className="text-[11px] text-[#666666]">
                        Status
                      </label>
                      <select
                        id="detail-task-status"
                        value={viewingTask.status}
                        onChange={(e) =>
                          void onUpdateStatus(viewingTask.id, e.target.value as TaskStatus)
                        }
                        className="px-2.5 py-1.5 text-xs font-semibold bg-[#F7F7F5] border border-[#E5E5E2] rounded text-[#0A0A0A]"
                      >
                        <option value="todo">To Do</option>
                        <option value="in_progress">In Progress</option>
                        <option value="done">Done</option>
                      </select>
                    </div>
                  )}
                </div>
              </div>

              <div className="px-5 py-3.5 border-t border-[#E5E5E2] flex flex-wrap items-center justify-between gap-2 bg-[#FAFAFA] rounded-b-lg">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      const target = viewingTask;
                      setViewingTask(null);
                      setHistoryTask(target);
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#525866] bg-white border border-[#E5E5E2] hover:bg-[#F2F2EE] rounded-md"
                  >
                    <History className="w-3.5 h-3.5" />
                    History
                  </button>
                  {perms.canDelete && (
                    <button
                      type="button"
                      onClick={() => {
                        const target = viewingTask;
                        setViewingTask(null);
                        onDeleteTask(target);
                      }}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#B91C1C] bg-[#FEF2F2] hover:bg-[#FEE2E2] rounded-md"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      Delete
                    </button>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setViewingTask(null)}
                    className="px-3 py-1.5 text-xs font-semibold text-[#525866] hover:text-[#0A0A0A]"
                  >
                    Close
                  </button>
                  {perms.canEdit && (
                    <button
                      type="button"
                      onClick={() => {
                        const target = viewingTask;
                        setViewingTask(null);
                        openEdit(target);
                      }}
                      className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-[#0A0A0A] bg-[#FECD04] hover:bg-[#E5B800] rounded-md"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                      Edit task
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>
        );
      })()}

      {/* CHECK-IN / CHECK-OUT SESSION HISTORY MODAL */}
      {historyTask && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0A0A0A]/55 p-4">
          <div className="bg-white border border-[#E5E5E2] rounded-lg shadow-xl w-full max-w-lg max-h-[85vh] flex flex-col">
            <div className="px-5 py-4 border-b border-[#E5E5E2] flex items-start justify-between gap-3">
              <div className="min-w-0">
                <h2 className="text-base font-bold text-[#0A0A0A] truncate">
                  Check-In / Check-Out Log
                </h2>
                <p className="text-xs text-[#666666] truncate mt-0.5">{historyTask.title}</p>
              </div>
              <button
                type="button"
                onClick={() => setHistoryTask(null)}
                aria-label="Close session history"
                className="p-1 text-[#666666] hover:text-[#0A0A0A]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 overflow-y-auto space-y-4">
              <div className="grid grid-cols-3 gap-3">
                <div className="bg-[#F7F7F5] rounded-md p-3">
                  <p className="text-[10px] font-semibold uppercase text-[#666666]">Total Time</p>
                  <p className="font-mono text-sm font-bold text-[#0A0A0A] tabular-nums mt-0.5">
                    {formatDurationSeconds(getTaskElapsedSeconds(historyTask, nowMs))}
                  </p>
                </div>
                <div className="bg-[#F7F7F5] rounded-md p-3">
                  <p className="text-[10px] font-semibold uppercase text-[#666666]">Sessions</p>
                  <p className="font-mono text-sm font-bold text-[#0A0A0A] tabular-nums mt-0.5">
                    {historyTask.sessionCount ?? historySessions.length}
                  </p>
                </div>
                <div className="bg-[#F7F7F5] rounded-md p-3">
                  <p className="text-[10px] font-semibold uppercase text-[#666666]">Status</p>
                  <p className="text-xs font-semibold text-[#0A0A0A] mt-1">
                    {isTaskCheckedIn(historyTask) ? 'Checked In' : 'Idle'}
                  </p>
                </div>
              </div>

              {isTaskCheckedIn(historyTask) && (
                <div className="bg-[#DCFCE7] border border-[#86EFAC] rounded-md px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs text-[#0A0A0A]">
                  <div>
                    <p className="font-semibold">
                      Currently checked in ({historyTask.checkedInByName || 'Active'})
                    </p>
                    <p className="font-mono text-[11px] tabular-nums">
                      Started at {historyTask.lastCheckInTime || '--:--'}
                    </p>
                  </div>
                  {canEdit && (
                    <button
                      type="button"
                      disabled={busyTaskId === historyTask.id}
                      onClick={() => void handleToggleCheck(historyTask)}
                      className="px-2.5 py-1 bg-[#0A0A0A] text-white rounded text-[11px] font-semibold disabled:opacity-60"
                    >
                      Check Out
                    </button>
                  )}
                </div>
              )}

              {historySessions.length === 0 ? (
                <p className="text-xs text-[#666666] text-center py-6 border border-dashed border-[#D0D5DD] rounded-md">
                  No completed check-in/check-out sessions logged yet. When someone checks out of this task, the session appears here and in HRMS Timesheets.
                </p>
              ) : (
                <ul className="divide-y divide-[#F0F1F4] border border-[#E5E5E2] rounded-md overflow-hidden">
                  {historySessions.map((session) => (
                    <li
                      key={session.id}
                      className="px-3.5 py-2.5 flex items-center justify-between gap-3 text-xs"
                    >
                      <div className="min-w-0">
                        <p className="font-semibold text-[#0A0A0A] truncate">
                          {session.memberName}
                        </p>
                        <p className="font-mono text-[11px] text-[#666666] tabular-nums">
                          {session.date} · {session.checkInTime || '--:--'} →{' '}
                          {session.checkOutTime || '--:--'} · {session.workMode}
                        </p>
                      </div>
                      <div className="text-right shrink-0 space-y-0.5">
                        <p className="font-mono font-bold text-[#0A0A0A] tabular-nums">
                          {formatDurationSeconds(session.durationSeconds)}
                        </p>
                        <span
                          className={`inline-block px-1.5 py-0.5 text-[10px] font-semibold rounded capitalize ${
                            TIMESHEET_STATUS_BADGE[session.status]
                          }`}
                        >
                          {session.status}
                        </span>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Floating Bulk Action Toolbar for Selected Tasks */}
      {selectedTasksList.length > 0 && (
        <div
          role="region"
          aria-label="Bulk actions for selected tasks"
          className="fixed bottom-5 left-1/2 -translate-x-1/2 z-40 w-[calc(100vw-24px)] max-w-3xl bg-[#0A0A0A] text-white border border-[#2E2E2E] rounded-xl shadow-2xl px-4 py-3 flex flex-wrap items-center justify-between gap-3"
        >
          <div className="flex items-center gap-3 min-w-0">
            <span className="font-mono text-xs font-bold text-[#FECD04] tabular-nums whitespace-nowrap">
              {selectedTasksList.length} selected
            </span>
            {selectAllState.selectedCount < selectAllState.eligibleCount && (
              <button
                type="button"
                onClick={() => setSelectedIds(new Set(editableFilteredTaskIds))}
                className="text-xs text-[#D4D4D4] hover:text-white underline whitespace-nowrap"
              >
                Select all {selectAllState.eligibleCount}
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {TASK_STATUS_META.map((st) => (
              <button
                key={st.id}
                type="button"
                disabled={bulkBusy}
                onClick={() => void handleApplyBulkStatus(st.id)}
                className={`px-2.5 py-1.5 text-xs font-semibold rounded-md transition-colors disabled:opacity-60 whitespace-nowrap ${
                  st.id === 'done'
                    ? 'bg-[#FECD04] text-[#0A0A0A] hover:bg-[#E5B800]'
                    : 'bg-[#1A1A1A] text-white border border-[#3A3A3A] hover:bg-[#2A2A2A]'
                }`}
              >
                {st.label}
              </button>
            ))}

            <div className="hidden sm:flex items-center gap-1.5 pl-1 border-l border-[#2E2E2E]">
              <label htmlFor="task-bulk-priority-select" className="sr-only">
                Set priority for selected tasks
              </label>
              <select
                id="task-bulk-priority-select"
                value={bulkPriority}
                disabled={bulkBusy}
                onChange={(e) => setBulkPriority(e.target.value as TaskPriority)}
                className="px-2 py-1.5 text-xs bg-[#1A1A1A] text-white border border-[#3A3A3A] rounded-md focus:outline-none"
              >
                {TASK_PRIORITY_META.map((pr) => (
                  <option key={pr.id} value={pr.id}>
                    {pr.label}
                  </option>
                ))}
              </select>
              <button
                type="button"
                disabled={bulkBusy}
                onClick={() => void handleApplyBulkPriority(bulkPriority)}
                className="px-2.5 py-1.5 text-xs font-medium bg-white/10 text-white hover:bg-white/20 rounded-md transition-colors disabled:opacity-60 whitespace-nowrap"
              >
                Set priority
              </button>
            </div>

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
