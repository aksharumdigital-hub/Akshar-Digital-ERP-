import { useEffect, useMemo, useState, type DragEvent, type FormEvent } from 'react';
import {
  Columns3,
  GanttChartSquare,
  GripVertical,
  List,
  Pause,
  Play,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import {
  formatDurationSeconds,
  getTaskElapsedSeconds,
  isTaskCheckedIn,
} from '../lib/domain';
import type {
  AgencyTask,
  BusinessUnit,
  Project,
  TaskPriority,
  TaskStatus,
  TeamMember,
} from '../types/crm';

interface TasksModuleProps {
  tasks: AgencyTask[];
  projects: Project[];
  teamMembers: TeamMember[];
  defaultUnit: BusinessUnit;
  currentUserName: string;
  canEdit: boolean;
  initialProjectFilter?: string | null;
  onClearInitialProjectFilter?: () => void;
  onCreateTask: (
    data: Omit<AgencyTask, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>
  ) => Promise<void>;
  onUpdateTaskStatus: (task: AgencyTask, status: TaskStatus) => Promise<void>;
  onToggleTaskTimer: (task: AgencyTask) => Promise<void>;
  onDeleteTask: (task: AgencyTask) => void;
}

const TASK_COLS: { id: TaskStatus; label: string }[] = [
  { id: 'todo', label: 'To Do' },
  { id: 'in_progress', label: 'In Progress' },
  { id: 'done', label: 'Completed' },
];

export function TasksModule({
  tasks,
  projects,
  teamMembers,
  defaultUnit,
  currentUserName,
  canEdit,
  initialProjectFilter,
  onClearInitialProjectFilter,
  onCreateTask,
  onUpdateTaskStatus,
  onToggleTaskTimer,
  onDeleteTask,
}: TasksModuleProps) {
  const [taskView, setTaskView] = useState<'kanban' | 'list' | 'gantt'>('kanban');
  const [projectFilter, setProjectFilter] = useState<string>(initialProjectFilter || 'ALL');
  const [billingFilter, setBillingFilter] = useState<'all' | 'billable' | 'internal'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [taskModal, setTaskModal] = useState(false);
  const [draggingTaskId, setDraggingTaskId] = useState<string | null>(null);
  const [dragOverCol, setDragOverCol] = useState<TaskStatus | null>(null);
  const [movingTaskId, setMovingTaskId] = useState<string | null>(null);
  const [pulsedCol, setPulsedCol] = useState<{ status: TaskStatus; nonce: number } | null>(null);

  const [tForm, setTForm] = useState({
    title: '',
    description: '',
    dueDate: new Date().toISOString().slice(0, 10),
    priority: 'medium' as TaskPriority,
    linkedProjectId: initialProjectFilter || '',
    assignedToName: currentUserName,
    estimatedHours: 4,
    category: 'billable',
  });

  useEffect(() => {
    if (initialProjectFilter) {
      setProjectFilter(initialProjectFilter);
      setTForm((prev) => ({ ...prev, linkedProjectId: initialProjectFilter }));
      onClearInitialProjectFilter?.();
    }
  }, [initialProjectFilter, onClearInitialProjectFilter]);

  const hasRunningTask = useMemo(() => tasks.some((t) => isTaskCheckedIn(t)), [tasks]);
  useEffect(() => {
    if (!hasRunningTask) return;
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [hasRunningTask]);

  const projectById = useMemo(() => {
    const map = new Map<string, Project>();
    for (const p of projects) map.set(p.id, p);
    return map;
  }, [projects]);

  const filteredTasks = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return tasks.filter((t) => {
      if (projectFilter === 'NONE' && t.linkedProjectId) return false;
      if (
        projectFilter !== 'ALL' &&
        projectFilter !== 'NONE' &&
        t.linkedProjectId !== projectFilter
      ) {
        return false;
      }
      if (billingFilter === 'billable' && t.category !== 'billable') return false;
      if (billingFilter === 'internal' && t.category === 'billable') return false;
      if (q) {
        const projName = t.linkedProjectId ? projectById.get(t.linkedProjectId)?.name || '' : '';
        const haystack = `${t.title} ${t.description} ${t.assignedToName || ''} ${projName}`.toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });
  }, [tasks, projectFilter, billingFilter, searchQuery, projectById]);

  const billableCount = useMemo(
    () => filteredTasks.filter((t) => t.category === 'billable').length,
    [filteredTasks]
  );
  const nonBillableCount = filteredTasks.length - billableCount;
  const openCount = useMemo(
    () => filteredTasks.filter((t) => t.status !== 'done').length,
    [filteredTasks]
  );
  const doneCount = filteredTasks.length - openCount;

  const ganttDays = useMemo(() => {
    const start = new Date();
    start.setDate(start.getDate() - 3);
    return Array.from({ length: 28 }, (_, i) => {
      const d = new Date(start);
      d.setDate(start.getDate() + i);
      return d.toISOString().slice(0, 10);
    });
  }, []);

  const openNewTaskModal = () => {
    setTForm({
      title: '',
      description: '',
      dueDate: new Date().toISOString().slice(0, 10),
      priority: 'medium',
      linkedProjectId: projectFilter !== 'ALL' && projectFilter !== 'NONE' ? projectFilter : '',
      assignedToName: currentUserName,
      estimatedHours: 4,
      category: 'billable',
    });
    setTaskModal(true);
  };

  const handleCreateTaskSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!tForm.title.trim()) return;
    const member = teamMembers.find((m) => m.name === tForm.assignedToName);
    await onCreateTask({
      title: tForm.title.trim(),
      description: tForm.description.trim(),
      dueDate: tForm.dueDate,
      priority: tForm.priority,
      status: 'todo',
      linkedLeadId: '',
      linkedOrderId: '',
      linkedProjectId: tForm.linkedProjectId || '',
      assignedToUid: member?.linkedUserId || '',
      assignedToName: tForm.assignedToName,
      assignedToEmail: member?.email || '',
      estimatedHours: Math.max(0, Number(tForm.estimatedHours) || 0),
      category: tForm.category,
      businessUnit: defaultUnit,
    });
    setTaskModal(false);
  };

  const activeProjectName =
    projectFilter !== 'ALL' && projectFilter !== 'NONE'
      ? projectById.get(projectFilter)?.name || 'Selected project'
      : null;

  const draggingTask = useMemo(
    () => (draggingTaskId ? tasks.find((t) => t.id === draggingTaskId) ?? null : null),
    [draggingTaskId, tasks]
  );

  const handleTaskDragStart = (e: DragEvent<HTMLElement>, task: AgencyTask) => {
    setDraggingTaskId(task.id);
    e.dataTransfer.setData('text/plain', task.id);
    e.dataTransfer.effectAllowed = 'move';
  };

  const handleTaskDragEnd = () => {
    setDraggingTaskId(null);
    setDragOverCol(null);
  };

  const handleColDragOver = (e: DragEvent<HTMLElement>, status: TaskStatus) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    if (dragOverCol !== status) setDragOverCol(status);
  };

  const handleColDragLeave = (e: DragEvent<HTMLElement>, status: TaskStatus) => {
    const related = e.relatedTarget as Node | null;
    if (related && e.currentTarget.contains(related)) return;
    if (dragOverCol === status) setDragOverCol(null);
  };

  const handleColDrop = async (e: DragEvent<HTMLElement>, targetStatus: TaskStatus) => {
    e.preventDefault();
    const taskId = e.dataTransfer.getData('text/plain') || draggingTaskId;
    setDraggingTaskId(null);
    setDragOverCol(null);
    if (!taskId) return;
    const task = tasks.find((t) => t.id === taskId);
    if (!task || task.status === targetStatus || movingTaskId === task.id) return;
    setMovingTaskId(task.id);
    try {
      await onUpdateTaskStatus(task, targetStatus);
      setPulsedCol({ status: targetStatus, nonce: Date.now() });
    } finally {
      setMovingTaskId(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-[#0A0A0A]">Tasks</h1>
          <p className="mt-1 text-sm text-[#525252]">
            Manage deliverables across Kanban, List, and Gantt timelines with live billable timers.
          </p>
        </div>
        {canEdit && (
          <button
            type="button"
            onClick={openNewTaskModal}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-[#FECD04] hover:bg-[#E5B800] text-[#0A0A0A] rounded-md w-fit"
          >
            <Plus className="w-3.5 h-3.5" /> New Task
          </button>
        )}
      </div>

      {/* Filters & View Switcher */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1 p-1 bg-[#EFEFEA] rounded-md">
            {(
              [
                ['kanban', 'Kanban', Columns3],
                ['list', 'List', List],
                ['gantt', 'Gantt Timeline', GanttChartSquare],
              ] as const
            ).map(([id, label, Icon]) => (
              <button
                key={id}
                type="button"
                onClick={() => setTaskView(id)}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded whitespace-nowrap transition-colors ${
                  taskView === id
                    ? 'bg-white text-[#0A0A0A] shadow-sm'
                    : 'text-[#525252] hover:text-[#0A0A0A]'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {label}
              </button>
            ))}
          </div>

          <select
            aria-label="Filter tasks by project"
            value={projectFilter}
            onChange={(e) => setProjectFilter(e.target.value)}
            className="text-xs font-medium bg-white border border-[#E5E5E2] rounded-md px-2.5 py-2 text-[#0A0A0A]"
          >
            <option value="ALL">All Projects ({tasks.length})</option>
            <option value="NONE">Standalone Tasks</option>
            {projects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter tasks by billing type"
            value={billingFilter}
            onChange={(e) => setBillingFilter(e.target.value as 'all' | 'billable' | 'internal')}
            className="text-xs font-medium bg-white border border-[#E5E5E2] rounded-md px-2.5 py-2 text-[#0A0A0A]"
          >
            <option value="all">All Types</option>
            <option value="billable">Billable</option>
            <option value="internal">Non-billable</option>
          </select>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-[#666666] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search tasks..."
              className="pl-8 pr-3 py-1.5 text-xs bg-white border border-[#E5E5E2] rounded-md w-48 focus:outline-none focus:border-[#0A0A0A]"
            />
          </div>
          <p className="text-xs text-[#666666] tabular-nums whitespace-nowrap">
            {openCount} open · {doneCount} done · {billableCount} billable · {nonBillableCount} non-billable
          </p>
        </div>
      </div>

      {activeProjectName && (
        <div className="flex items-center justify-between gap-2 bg-[#FFF8D6] border border-[#FECD04]/60 rounded-md px-3.5 py-2 text-xs text-[#0A0A0A]">
          <span>
            Showing tasks for <span className="font-semibold">{activeProjectName}</span>
          </span>
          <button
            type="button"
            onClick={() => setProjectFilter('ALL')}
            className="font-semibold underline hover:opacity-80"
          >
            Clear filter
          </button>
        </div>
      )}

      {/* KANBAN */}
      {taskView === 'kanban' && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {TASK_COLS.map((col) => {
            const colTasks = filteredTasks.filter((t) => t.status === col.id);
            const isDropActive =
              dragOverCol === col.id && (!draggingTask || draggingTask.status !== col.id);
            const isColPulsed = pulsedCol?.status === col.id;
            return (
              <section
                key={col.id}
                aria-label={`${col.label} column`}
                onDragOver={(e) => handleColDragOver(e, col.id)}
                onDragLeave={(e) => handleColDragLeave(e, col.id)}
                onDrop={(e) => void handleColDrop(e, col.id)}
                className={`rounded-lg p-3 space-y-2.5 min-h-[260px] flex flex-col border-2 transition-all duration-200 ${
                  isDropActive
                    ? 'bg-[#FFFBEB] border-dashed border-[#D97706] ring-2 ring-[#FECD04]/60 shadow-[0_12px_28px_-14px_rgba(217,119,6,0.45)] -translate-y-0.5'
                    : 'bg-[#EFEFEA]/70 border-[#E5E5E2]'
                }`}
              >
                <div className="flex items-center justify-between px-1">
                  <h3 className="text-xs font-semibold text-[#0A0A0A]">{col.label}</h3>
                  <span
                    key={isColPulsed ? `bump-${pulsedCol?.nonce}` : 'static'}
                    className={`font-mono text-xs text-[#666666] tabular-nums transition-transform ${
                      isColPulsed ? 'scale-125 text-[#0A0A0A] font-semibold' : ''
                    }`}
                  >
                    {colTasks.length}
                  </span>
                </div>
                {isDropActive && colTasks.length > 0 && (
                  <div className="rounded-md border-2 border-dashed border-[#D97706] bg-[#FEF3C7]/60 px-3 py-2.5 text-center text-[11px] font-semibold text-[#92400E]">
                    Drop to move into {col.label}
                  </div>
                )}
                <div className="space-y-2.5 flex-1">
                  {colTasks.length === 0 ? (
                    <div
                      className={`text-xs text-center py-8 rounded-md ${
                        isDropActive
                          ? 'border-2 border-dashed border-[#D97706] bg-[#FEF3C7]/50 text-[#92400E] font-semibold'
                          : 'text-[#666666]'
                      }`}
                    >
                      {isDropActive ? `Drop to move into ${col.label}` : 'No tasks'}
                    </div>
                  ) : (
                    colTasks.map((t) => {
                      const running = isTaskCheckedIn(t);
                      const elapsed = getTaskElapsedSeconds(t, nowMs);
                      const isDragging = draggingTaskId === t.id;
                      const isMoving = movingTaskId === t.id;
                      const projectName = t.linkedProjectId
                        ? projectById.get(t.linkedProjectId)?.name
                        : undefined;
                      return (
                        <article
                          key={t.id}
                          draggable={!isMoving}
                          onDragStart={(e) => handleTaskDragStart(e, t)}
                          onDragEnd={handleTaskDragEnd}
                          className={`group bg-white border border-[#E5E5E2] rounded-md p-3 space-y-2 transition-all cursor-grab active:cursor-grabbing ${
                            isDragging
                              ? 'opacity-45 scale-[0.98] ring-2 ring-[#FECD04]/80'
                              : isMoving
                                ? 'opacity-60 pointer-events-none'
                                : 'hover:border-[#0A0A0A]/30 hover:shadow-sm'
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="flex items-start gap-1.5 min-w-0">
                              <GripVertical
                                className="w-3.5 h-3.5 text-[#A3A3A3] group-hover:text-[#525252] shrink-0 mt-0.5"
                                aria-hidden="true"
                              />
                              <div className="min-w-0">
                                {projectName && (
                                  <p className="text-[10px] font-mono text-[#666666] truncate">
                                    {projectName}
                                  </p>
                                )}
                                <p className="text-sm font-medium text-[#0A0A0A] leading-snug">
                                  {t.title}
                                </p>
                              </div>
                            </div>
                            <span
                              className={`text-[10px] font-semibold uppercase shrink-0 ${
                                t.priority === 'high'
                                  ? 'text-[#DC2626]'
                                  : t.priority === 'medium'
                                    ? 'text-[#D97706]'
                                    : 'text-[#666666]'
                              }`}
                            >
                              {t.priority}
                            </span>
                          </div>
                          <p className="text-[11px] text-[#666666] pl-5">
                            {t.assignedToName || 'Unassigned'} · {t.dueDate || 'No date'} ·{' '}
                            {t.category === 'billable' ? 'Billable' : 'Non-billable'}
                          </p>
                          <div className="flex items-center justify-between gap-2 pt-2 border-t border-[#EFEFEA]">
                            <button
                              type="button"
                              onClick={() => void onToggleTaskTimer(t)}
                              className={`inline-flex items-center gap-1 px-2 py-1 text-[11px] font-mono font-semibold rounded border cursor-pointer ${
                                running
                                  ? 'bg-[#FFF8D6] border-[#FECD04] text-[#0A0A0A]'
                                  : 'bg-[#F7F7F5] border-[#E5E5E2] text-[#525252]'
                              }`}
                            >
                              {running ? <Pause className="w-3 h-3" /> : <Play className="w-3 h-3" />}
                              {formatDurationSeconds(elapsed)}
                            </button>
                            <div className="flex items-center gap-1">
                              <select
                                aria-label={`Move task ${t.title}`}
                                value={t.status}
                                onChange={(e) =>
                                  void onUpdateTaskStatus(t, e.target.value as TaskStatus)
                                }
                                className="text-[11px] border border-[#E5E5E2] rounded px-1.5 py-1 bg-white cursor-pointer"
                              >
                                <option value="todo">To Do</option>
                                <option value="in_progress">In Progress</option>
                                <option value="done">Done</option>
                              </select>
                              {canEdit && (
                                <button
                                  type="button"
                                  aria-label={`Delete task ${t.title}`}
                                  onClick={() => onDeleteTask(t)}
                                  className="p-1 text-[#666666] hover:text-[#DC2626] cursor-pointer"
                                >
                                  <Trash2 className="w-3 h-3" />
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
      )}

      {/* LIST */}
      {taskView === 'list' && (
        <div className="bg-white border border-[#E5E5E2] rounded-lg overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[820px] text-sm">
            <thead>
              <tr className="border-b border-[#E5E5E2] text-xs font-medium text-[#666666]">
                <th className="py-3 px-4">Task</th>
                <th className="py-3 px-4">Project</th>
                <th className="py-3 px-4">Assignee</th>
                <th className="py-3 px-4">Billing</th>
                <th className="py-3 px-4">Due</th>
                <th className="py-3 px-4">Timer</th>
                <th className="py-3 px-4">Status</th>
                {canEdit && <th className="py-3 px-4 text-right">Actions</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E5E5E2]">
              {filteredTasks.length === 0 ? (
                <tr>
                  <td
                    colSpan={canEdit ? 8 : 7}
                    className="py-10 text-center text-xs text-[#666666]"
                  >
                    No tasks match the current filter.
                  </td>
                </tr>
              ) : (
                filteredTasks.map((t) => {
                  const running = isTaskCheckedIn(t);
                  const elapsed = getTaskElapsedSeconds(t, nowMs);
                  const projectName = t.linkedProjectId
                    ? projectById.get(t.linkedProjectId)?.name
                    : undefined;
                  return (
                    <tr key={t.id} className="hover:bg-[#F7F7F5]">
                      <td className="py-3 px-4 font-medium text-[#0A0A0A]">{t.title}</td>
                      <td className="py-3 px-4 text-xs text-[#525252]">{projectName || '—'}</td>
                      <td className="py-3 px-4 text-xs text-[#525252]">
                        {t.assignedToName || '—'}
                      </td>
                      <td className="py-3 px-4 text-xs text-[#525252]">
                        {t.category === 'billable' ? 'Billable' : 'Non-billable'}
                      </td>
                      <td className="py-3 px-4 font-mono text-xs text-[#525252] tabular-nums">
                        {t.dueDate || '—'}
                      </td>
                      <td className="py-3 px-4">
                        <button
                          type="button"
                          onClick={() => void onToggleTaskTimer(t)}
                          className={`inline-flex items-center gap-1 px-2 py-1 text-xs font-mono rounded border ${
                            running
                              ? 'bg-[#FFF8D6] border-[#FECD04]'
                              : 'bg-[#F7F7F5] border-[#E5E5E2]'
                          }`}
                        >
                          {running ? <Pause className="w-3 h-3" /> : <Play className="w-3 h-3" />}
                          {formatDurationSeconds(elapsed)}
                        </button>
                      </td>
                      <td className="py-3 px-4">
                        <select
                          aria-label={`Status for task ${t.title}`}
                          value={t.status}
                          onChange={(e) =>
                            void onUpdateTaskStatus(t, e.target.value as TaskStatus)
                          }
                          className="text-xs border border-[#E5E5E2] rounded px-2 py-1 bg-white"
                        >
                          <option value="todo">To Do</option>
                          <option value="in_progress">In Progress</option>
                          <option value="done">Done</option>
                        </select>
                      </td>
                      {canEdit && (
                        <td className="py-3 px-4 text-right">
                          <button
                            type="button"
                            aria-label={`Delete task ${t.title}`}
                            onClick={() => onDeleteTask(t)}
                            className="p-1 text-[#666666] hover:text-[#DC2626]"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      )}
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      )}

      {/* GANTT TIMELINE */}
      {taskView === 'gantt' && (
        <div className="bg-white border border-[#E5E5E2] rounded-lg overflow-x-auto p-4">
          <p className="text-xs text-[#666666] mb-3">
            4-week production timeline (horizontal bars reflect estimated hours leading into due date).
          </p>
          <div className="min-w-[820px]">
            <div className="grid grid-cols-[200px_1fr] border-b border-[#E5E5E2] pb-2 text-[10px] font-mono text-[#666666]">
              <div>Deliverable / Task</div>
              <div className="grid grid-cols-7 text-center">
                <span>{ganttDays[0]?.slice(5)}</span>
                <span>{ganttDays[4]?.slice(5)}</span>
                <span>{ganttDays[8]?.slice(5)}</span>
                <span>{ganttDays[12]?.slice(5)}</span>
                <span>{ganttDays[16]?.slice(5)}</span>
                <span>{ganttDays[20]?.slice(5)}</span>
                <span>{ganttDays[27]?.slice(5)}</span>
              </div>
            </div>
            <div className="divide-y divide-[#EFEFEA]">
              {filteredTasks.length === 0 ? (
                <p className="py-8 text-center text-xs text-[#666666]">
                  Add tasks with due dates to populate the Gantt timeline.
                </p>
              ) : (
                filteredTasks.map((t) => {
                  const dueIdx = ganttDays.indexOf(t.dueDate);
                  const endIdx = dueIdx >= 0 ? dueIdx : 8;
                  const spanDays = Math.max(
                    2,
                    Math.min(8, Math.ceil((t.estimatedHours || 8) / 4))
                  );
                  const startIdx = Math.max(0, endIdx - spanDays + 1);
                  const leftPct = (startIdx / ganttDays.length) * 100;
                  const widthPct = ((endIdx - startIdx + 1) / ganttDays.length) * 100;
                  const projectName = t.linkedProjectId
                    ? projectById.get(t.linkedProjectId)?.name
                    : undefined;
                  return (
                    <div
                      key={t.id}
                      className="grid grid-cols-[200px_1fr] items-center py-2.5"
                    >
                      <div className="pr-3 truncate">
                        <p className="text-xs font-medium text-[#0A0A0A] truncate">{t.title}</p>
                        <p className="text-[10px] text-[#666666] truncate">
                          {projectName ? `${projectName} · ` : ''}
                          {t.assignedToName || 'Unassigned'}
                        </p>
                      </div>
                      <div className="relative h-6 bg-[#F7F7F5] rounded">
                        <div
                          title={`${t.title} (${t.dueDate || 'unscheduled'})`}
                          className={`absolute top-1 bottom-1 rounded px-2 flex items-center text-[10px] font-semibold truncate ${
                            t.status === 'done'
                              ? 'bg-[#DCFCE7] text-[#15803D]'
                              : t.priority === 'high'
                                ? 'bg-[#0A0A0A] text-[#FECD04]'
                                : 'bg-[#FECD04] text-[#0A0A0A]'
                          }`}
                          style={{ left: `${leftPct}%`, width: `${Math.max(8, widthPct)}%` }}
                        >
                          {t.status === 'done' ? 'Done' : t.dueDate?.slice(5) || 'Plan'}
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}

      {/* New Task Modal */}
      {taskModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="bg-white border border-[#E5E5E2] rounded-xl w-full max-w-lg p-6">
            <div className="flex justify-between items-center mb-4">
              <h2 className="text-base font-semibold">New Task</h2>
              <button
                type="button"
                aria-label="Close modal"
                onClick={() => setTaskModal(false)}
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleCreateTaskSubmit} className="space-y-3">
              <input
                required
                placeholder="Task title"
                value={tForm.title}
                onChange={(e) => setTForm({ ...tForm, title: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-[#E5E5E2] rounded-md"
              />
              <textarea
                rows={2}
                placeholder="Brief details or acceptance notes (optional)"
                value={tForm.description}
                onChange={(e) => setTForm({ ...tForm, description: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-[#E5E5E2] rounded-md"
              />
              <div className="grid grid-cols-2 gap-3">
                <select
                  value={tForm.linkedProjectId}
                  onChange={(e) => setTForm({ ...tForm, linkedProjectId: e.target.value })}
                  className="px-3 py-2 text-sm border border-[#E5E5E2] rounded-md bg-white"
                >
                  <option value="">No linked project</option>
                  {projects.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
                <select
                  value={tForm.category}
                  onChange={(e) => setTForm({ ...tForm, category: e.target.value })}
                  className="px-3 py-2 text-sm border border-[#E5E5E2] rounded-md bg-white"
                >
                  <option value="billable">Billable</option>
                  <option value="internal">Non-billable</option>
                </select>
                <input
                  type="date"
                  value={tForm.dueDate}
                  onChange={(e) => setTForm({ ...tForm, dueDate: e.target.value })}
                  className="px-3 py-2 text-sm border border-[#E5E5E2] rounded-md"
                />
                <select
                  value={tForm.priority}
                  onChange={(e) =>
                    setTForm({ ...tForm, priority: e.target.value as TaskPriority })
                  }
                  className="px-3 py-2 text-sm border border-[#E5E5E2] rounded-md bg-white"
                >
                  <option value="low">Low priority</option>
                  <option value="medium">Medium priority</option>
                  <option value="high">High priority</option>
                </select>
                <input
                  type="number"
                  min="0"
                  placeholder="Est. hours"
                  value={tForm.estimatedHours}
                  onChange={(e) =>
                    setTForm({ ...tForm, estimatedHours: Number(e.target.value) })
                  }
                  className="px-3 py-2 text-sm font-mono border border-[#E5E5E2] rounded-md"
                />
                <input
                  list="task-assignees"
                  placeholder="Assignee name"
                  value={tForm.assignedToName}
                  onChange={(e) => setTForm({ ...tForm, assignedToName: e.target.value })}
                  className="px-3 py-2 text-sm border border-[#E5E5E2] rounded-md"
                />
                <datalist id="task-assignees">
                  {teamMembers.map((m) => (
                    <option key={m.id} value={m.name} />
                  ))}
                </datalist>
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setTaskModal(false)}
                  className="px-3 py-2 text-xs text-[#525252]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-xs font-semibold bg-[#FECD04] text-[#0A0A0A] rounded-md"
                >
                  Create Task
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
