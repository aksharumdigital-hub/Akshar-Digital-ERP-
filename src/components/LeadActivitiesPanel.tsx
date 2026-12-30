import { useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  ArrowRight,
  Check,
  Clock,
  Mail,
  Pause,
  Pencil,
  Play,
  Plus,
  Trash2,
  UserCheck,
} from 'lucide-react';
import {
  buildSafeMailtoUrl,
  CUSTOM_ACTIVITY_STATUSES,
  formatDurationSeconds,
  getActivityElapsedSeconds,
} from '../lib/domain';
import {
  DEFAULT_CRM_ACTIVITY_CONFIG,
  findActivityTitleMatch,
  mergeActivityTypeOptions,
  resolveActivityTypeLabel,
  type CrmActivityConfig,
} from '../lib/activityConfig';
import { leadActivityItemInputSchema } from '../lib/validation';
import type {
  CustomActivityStatus,
  CustomActivityType,
  Lead,
  LeadActivityItem,
  TeamMember,
} from '../types/crm';

interface AssignableOption {
  uid: string;
  name: string;
  email: string;
  role?: string;
}

interface LeadActivitiesPanelProps {
  lead: Lead;
  isLeadRecord: boolean;
  activities: LeadActivityItem[];
  assignableUsers: AssignableOption[];
  currentUserUid: string;
  currentUserName: string;
  isCrmAdmin?: boolean;
  teamMembers?: TeamMember[];
  activityConfig?: CrmActivityConfig;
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
  onReassignActivity: (
    item: LeadActivityItem,
    assignee: AssignableOption
  ) => Promise<void>;
  onDeleteActivity: (item: LeadActivityItem) => void;
  onConvertToOpportunity?: (lead: Lead) => Promise<void>;
}

export function LeadActivitiesPanel({
  lead,
  isLeadRecord,
  activities,
  assignableUsers,
  currentUserUid,
  currentUserName,
  isCrmAdmin = false,
  activityConfig = DEFAULT_CRM_ACTIVITY_CONFIG,
  onCreateActivity,
  onUpdateActivity,
  onUpdateActivityStatus,
  onStartTimer,
  onStopTimer,
  onReassignActivity,
  onDeleteActivity,
  onConvertToOpportunity,
}: LeadActivitiesPanelProps) {
  const defaultTypeId = activityConfig.types[0]?.id ?? 'call';
  const [showForm, setShowForm] = useState(false);
  const [editingItem, setEditingItem] = useState<LeadActivityItem | null>(null);
  const [title, setTitle] = useState('');
  const [activityType, setActivityType] = useState<CustomActivityType>(defaultTypeId);
  const [editStatus, setEditStatus] = useState<CustomActivityStatus>('todo');
  const [assignedToUid, setAssignedToUid] = useState(lead.assignedToUid || currentUserUid);
  const [dueDate, setDueDate] = useState(new Date().toISOString().slice(0, 10));
  const [notes, setNotes] = useState('');
  const [notifyAssignee, setNotifyAssignee] = useState(true);
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [nowMs, setNowMs] = useState(() => Date.now());

  const hasRunningTimer = useMemo(
    () => activities.some((a) => typeof a.timerStartedAtMs === 'number' && a.timerStartedAtMs > 0),
    [activities]
  );

  useEffect(() => {
    if (!hasRunningTimer) return;
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [hasRunningTimer]);

  const sortedActivities = useMemo(
    () =>
      [...activities].sort((a, b) => {
        const aRunning = a.timerStartedAtMs ? 1 : 0;
        const bRunning = b.timerStartedAtMs ? 1 : 0;
        if (aRunning !== bRunning) return bRunning - aRunning;
        const rank: Record<CustomActivityStatus, number> = {
          in_progress: 0,
          todo: 1,
          done: 2,
          cancelled: 3,
        };
        return rank[a.status] - rank[b.status] || (a.dueDate || '9999').localeCompare(b.dueDate || '9999');
      }),
    [activities]
  );

  const typeOptions = useMemo(
    () =>
      mergeActivityTypeOptions(
        activityConfig.types,
        editingItem ? [editingItem.activityType] : []
      ),
    [activityConfig.types, editingItem]
  );

  const summary = useMemo(() => {
    const done = activities.filter((a) => a.status === 'done').length;
    const totalSeconds = activities.reduce(
      (sum, a) => sum + getActivityElapsedSeconds(a, nowMs),
      0
    );
    const percent = activities.length > 0 ? Math.round((done / activities.length) * 100) : 0;
    return { done, total: activities.length, totalSeconds, percent };
  }, [activities, nowMs]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);
    const assignee = assignableUsers.find((u) => u.uid === assignedToUid) ?? {
      uid: currentUserUid,
      name: currentUserName,
      email: '',
    };

    const parsed = leadActivityItemInputSchema.safeParse({
      leadId: lead.id,
      leadCode: lead.leadCode || '',
      company: lead.company,
      leadTitle: lead.title,
      title,
      activityType,
      status: 'todo',
      assignedToUid: assignee.uid,
      assignedToName: assignee.name,
      assignedToEmail: assignee.email,
      dueDate,
      notes,
      businessUnit: lead.businessUnit ?? 'ADCA',
    });

    if (!parsed.success) {
      setFormError(parsed.error.issues[0]?.message || 'Check activity details.');
      return;
    }

    setSaving(true);
    try {
      if (editingItem && onUpdateActivity) {
        await onUpdateActivity(editingItem, {
          ...parsed.data,
          status: editStatus,
        });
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
      setTitle('');
      setNotes('');
      setEditingItem(null);
      setShowForm(false);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Unable to save activity.');
    } finally {
      setSaving(false);
    }
  };

  const startEditItem = (item: LeadActivityItem) => {
    setFormError(null);
    setEditingItem(item);
    setTitle(item.title);
    setActivityType(item.activityType);
    setEditStatus(item.status);
    setAssignedToUid(item.assignedToUid || currentUserUid);
    setDueDate(item.dueDate || '');
    setNotes(item.notes || '');
    setShowForm(true);
  };

  return (
    <div className="space-y-4">
      {/* Progress & Logged Time Summary */}
      <div className="bg-[#FAF9F7] border border-[#E5E5E2] rounded-lg p-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-xs font-medium text-[#525866]">Lead activities &amp; time logged</p>
            <p className="mt-0.5 flex flex-wrap items-baseline gap-x-2 font-mono text-lg font-semibold text-[#0A0A0A] tabular-nums">
              <span>
                {summary.done} / {summary.total} done
              </span>
              <span className="text-xs font-normal text-[#687080]">
                ({formatDurationSeconds(summary.totalSeconds)})
              </span>
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              if (showForm) {
                setShowForm(false);
                setEditingItem(null);
              } else {
                setEditingItem(null);
                setTitle('');
                setActivityType(defaultTypeId);
                setNotes('');
                setFormError(null);
                setShowForm(true);
              }
            }}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#0A0A0A] bg-[#FECD04] hover:bg-[#E5B800] rounded-md transition-colors whitespace-nowrap shrink-0"
          >
            <Plus className="w-3.5 h-3.5 shrink-0" />
            {showForm ? 'Close form' : 'Add activity'}
          </button>
        </div>
        {summary.total > 0 && (
          <div className="mt-2.5 h-1.5 w-full bg-[#E5E5E2] rounded-full overflow-hidden">
            <div
              className="h-full bg-[#FECD04] transition-all"
              style={{ width: `${summary.percent}%` }}
            />
          </div>
        )}
      </div>

      {isLeadRecord && onConvertToOpportunity && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-[#FFF8D6]/55 border border-[#FECD04] rounded-lg px-4 py-3">
          <div>
            <p className="text-xs font-semibold text-[#0A0A0A]">Ready to move into pipeline?</p>
            <p className="text-[11px] text-[#525866]">
              Convert this lead to an Opportunity to track it across Kanban stages.
            </p>
          </div>
          <button
            type="button"
            onClick={() => void onConvertToOpportunity(lead)}
            className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-[#0A0A0A] hover:bg-[#222222] rounded-md transition-colors whitespace-nowrap shrink-0"
          >
            Convert to Opportunity
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Create New Activity Form */}
      {showForm && (
        <form
          onSubmit={(e) => void handleSubmit(e)}
          className="bg-white border border-[#D0D5DD] rounded-lg p-4 space-y-3"
        >
          <p className="text-xs font-semibold text-[#0A0A0A]">
            {editingItem ? `Edit activity — ${editingItem.title}` : `Create activity for ${lead.company}`}
          </p>
          <div className="space-y-2">
            {activityConfig.titles.length > 0 && (
              <div>
                <label
                  htmlFor="act-title-preset"
                  className="block text-[11px] font-medium text-[#525866] mb-1"
                >
                  Quick-pick preset title (optional)
                </label>
                <select
                  id="act-title-preset"
                  value=""
                  onChange={(e) => {
                    const picked = activityConfig.titles.find((t) => t.id === e.target.value);
                    if (!picked) return;
                    setTitle(picked.label);
                    if (picked.defaultTypeId) setActivityType(picked.defaultTypeId);
                  }}
                  className="w-full px-3 py-2 text-sm bg-[#FAF9F7] border border-[#D0D5DD] rounded-md focus:outline-none focus:ring-2 focus:ring-[#FECD04]/45"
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
              <label htmlFor="act-title" className="block text-[11px] font-medium text-[#525866] mb-1">
                Activity title * (pick a preset or type custom)
              </label>
              <input
                id="act-title"
                list="lead-activity-templates"
                type="text"
                required
                value={title}
                onChange={(e) => {
                  const nextTitle = e.target.value;
                  setTitle(nextTitle);
                  const matched = findActivityTitleMatch(activityConfig.titles, nextTitle);
                  if (matched && !editingItem) {
                    setActivityType(matched.defaultTypeId);
                  }
                }}
                placeholder="e.g., Outreach on WhatsApp, Prepare a Quote..."
                className="w-full px-3 py-2 text-sm border border-[#D0D5DD] rounded-md focus:outline-none focus:ring-2 focus:ring-[#FECD04]/45"
              />
              <datalist id="lead-activity-templates">
                {activityConfig.titles.map((step) => (
                  <option key={step.id} value={step.label} />
                ))}
              </datalist>
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="act-type" className="block text-[11px] font-medium text-[#525866] mb-1">
                Type
              </label>
              <select
                id="act-type"
                value={activityType}
                onChange={(e) => setActivityType(e.target.value as CustomActivityType)}
                className="w-full px-3 py-2 text-sm bg-white border border-[#D0D5DD] rounded-md"
              >
                {typeOptions.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="act-due" className="block text-[11px] font-medium text-[#525866] mb-1">
                Due date
              </label>
              <input
                id="act-due"
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="w-full px-3 py-2 text-sm tabular-nums border border-[#D0D5DD] rounded-md"
              />
            </div>
            <div className="sm:col-span-2">
              <label htmlFor="act-assignee" className="block text-[11px] font-medium text-[#525866] mb-1">
                Assign to user / team member
              </label>
              <select
                id="act-assignee"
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
            <div className="sm:col-span-2">
              <label htmlFor="act-notes" className="block text-[11px] font-medium text-[#525866] mb-1">
                Notes / Brief
              </label>
              <textarea
                id="act-notes"
                rows={2}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Context, scripts, or next steps..."
                className="w-full px-3 py-2 text-sm border border-[#D0D5DD] rounded-md"
              />
            </div>
            {editingItem && (
              <div className="sm:col-span-2">
                <label htmlFor="act-status" className="block text-[11px] font-medium text-[#525866] mb-1">
                  Status
                </label>
                <select
                  id="act-status"
                  value={editStatus}
                  onChange={(e) => setEditStatus(e.target.value as CustomActivityStatus)}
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
          </div>
          {!editingItem && (
            <label className="flex items-center gap-2 text-xs text-[#525866] cursor-pointer">
              <input
                type="checkbox"
                checked={notifyAssignee}
                onChange={(e) => setNotifyAssignee(e.target.checked)}
                className="rounded border-[#D0D5DD]"
              />
              Send in-app notification &amp; prepare email alert for assignee
            </label>
          )}
          {formError && <p className="text-xs text-[#DC2626]">{formError}</p>}
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => {
                setShowForm(false);
                setEditingItem(null);
              }}
              className="px-3 py-1.5 text-xs font-medium text-[#0A0A0A] border border-[#D0D5DD] rounded-md hover:bg-[#F7F7F5]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-3 py-1.5 text-xs font-semibold text-white bg-[#0A0A0A] hover:bg-[#222222] rounded-md disabled:opacity-60"
            >
              {saving ? 'Saving...' : editingItem ? 'Save changes' : 'Create activity'}
            </button>
          </div>
        </form>
      )}

      {/* Activity List */}
      {sortedActivities.length === 0 ? (
        <div className="bg-white border border-dashed border-[#D0D5DD] rounded-lg py-10 px-4 text-center">
          <Clock className="w-6 h-6 text-[#8A92A0] mx-auto" />
          <p className="mt-2 text-sm font-medium text-[#0A0A0A]">No activities created yet</p>
          <p className="mt-1 text-xs text-[#687080]">
            Activities are created per lead (not pre-assigned). Add an activity to assign it to a teammate and track time with the built-in timer.
          </p>
        </div>
      ) : (
        <ul className="space-y-2.5">
          {sortedActivities.map((item) => {
            const isRunning =
              typeof item.timerStartedAtMs === 'number' && item.timerStartedAtMs > 0;
            const elapsed = getActivityElapsedSeconds(item, nowMs);
            const isDone = item.status === 'done';
            const statusMeta =
              CUSTOM_ACTIVITY_STATUSES.find((s) => s.id === item.status) ??
              CUSTOM_ACTIVITY_STATUSES[0];
            const typeLabel = resolveActivityTypeLabel(item.activityType, activityConfig.types);
            const mailtoUrl = item.assignedToEmail
              ? buildSafeMailtoUrl({
                  to: item.assignedToEmail,
                  subject: `Activity Assigned: ${item.title} (${item.company})`,
                  body: `Hi ${item.assignedToName},\n\nYou have an activity assigned in Akshar Digital CRM:\n- Lead: ${item.company} (${item.leadCode || item.leadTitle})\n- Activity: ${item.title}\n- Due: ${item.dueDate || 'Not set'}\n- Status: ${statusMeta.label}\n${item.notes ? `\nNotes: ${item.notes}` : ''}\n`,
                })
              : null;

            return (
              <li
                key={item.id}
                className={`bg-white border rounded-lg p-3.5 transition-colors ${
                  isRunning ? 'border-[#FECD04] bg-[#FFFDF2]' : 'border-[#E5E5E2]'
                }`}
              >
                <div className="flex items-start justify-between gap-2.5">
                  <div className="flex items-start gap-2.5 min-w-0">
                    <button
                      type="button"
                      disabled={busyId === item.id}
                      onClick={async () => {
                        setBusyId(item.id);
                        try {
                          await onUpdateActivityStatus(item, isDone ? 'todo' : 'done');
                        } finally {
                          setBusyId(null);
                        }
                      }}
                      aria-label={isDone ? `Reopen ${item.title}` : `Complete ${item.title}`}
                      className={`mt-0.5 w-5 h-5 shrink-0 rounded border flex items-center justify-center transition-colors ${
                        isDone
                          ? 'bg-[#16A34A] border-[#16A34A] text-white'
                          : 'bg-white border-[#D0D5DD] hover:border-[#0A0A0A]'
                      }`}
                    >
                      {isDone && <Check className="w-3.5 h-3.5" />}
                    </button>
                    <div className="min-w-0">
                      <p
                        className={`text-sm font-medium ${
                          isDone ? 'line-through text-[#687080]' : 'text-[#0A0A0A]'
                        }`}
                      >
                        {item.title}
                      </p>
                      <p className="text-[11px] text-[#687080] mt-0.5">
                        {typeLabel}
                        {item.dueDate ? ` · Due ${item.dueDate}` : ''}
                      </p>
                      {item.notes && (
                        <p className="text-xs text-[#525866] mt-1 whitespace-pre-wrap">
                          {item.notes}
                        </p>
                      )}
                    </div>
                  </div>
                  <span
                    className={`shrink-0 px-2 py-0.5 text-[10px] font-semibold rounded ${statusMeta.bgClass} ${statusMeta.textClass}`}
                  >
                    {statusMeta.label}
                  </span>
                </div>

                {/* Assignee + Live Timer Controls */}
                <div className="mt-3 pt-2.5 border-t border-[#F0F1F4] flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 min-w-0 flex-1 sm:flex-none">
                    <UserCheck className="w-3.5 h-3.5 text-[#687080] shrink-0" />
                    <label htmlFor={`reassign-${item.id}`} className="sr-only">
                      Assignee for {item.title}
                    </label>
                    <select
                      id={`reassign-${item.id}`}
                      value={item.assignedToUid}
                      onChange={(e) => {
                        const found = assignableUsers.find((u) => u.uid === e.target.value);
                        if (found) void onReassignActivity(item, found);
                      }}
                      className="text-xs text-[#0A0A0A] bg-[#F7F7F5] border border-[#E5E5E2] rounded px-2 py-1 min-w-0 flex-1 sm:flex-none sm:max-w-[160px] truncate"
                    >
                      {assignableUsers.map((u) => (
                        <option key={u.uid} value={u.uid}>
                          {u.name}
                        </option>
                      ))}
                      {!assignableUsers.some((u) => u.uid === item.assignedToUid) && (
                        <option value={item.assignedToUid}>{item.assignedToName || 'Assigned'}</option>
                      )}
                    </select>
                    {mailtoUrl && (
                      <a
                        href={mailtoUrl}
                        title={`Email ${item.assignedToName}`}
                        className="p-1.5 text-[#687080] hover:text-[#0A0A0A] rounded shrink-0"
                      >
                        <Mail className="w-3.5 h-3.5" />
                      </a>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    <span
                      className={`font-mono text-xs font-semibold tabular-nums px-2 py-1 rounded ${
                        isRunning
                          ? 'bg-[#FECD04] text-[#0A0A0A]'
                          : 'bg-[#F2F2EE] text-[#525866]'
                      }`}
                    >
                      {formatDurationSeconds(elapsed)}
                    </span>
                    {!isDone && (
                      <button
                        type="button"
                        disabled={busyId === item.id}
                        onClick={async () => {
                          setBusyId(item.id);
                          try {
                            if (isRunning) {
                              await onStopTimer(item);
                            } else {
                              await onStartTimer(item);
                            }
                          } finally {
                            setBusyId(null);
                          }
                        }}
                        className={`inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold rounded whitespace-nowrap transition-colors ${
                          isRunning
                            ? 'bg-[#0A0A0A] text-white hover:bg-[#222222]'
                            : 'bg-white border border-[#D0D5DD] text-[#0A0A0A] hover:bg-[#F7F7F5]'
                        }`}
                      >
                        {isRunning ? (
                          <>
                            <Pause className="w-3 h-3 shrink-0" />
                            Stop &amp; Log
                          </>
                        ) : (
                          <>
                            <Play className="w-3 h-3 shrink-0" />
                            Start
                          </>
                        )}
                      </button>
                    )}
                    {onUpdateActivity && (
                      <button
                        type="button"
                        onClick={() => startEditItem(item)}
                        aria-label={`Edit activity ${item.title}`}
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
                        aria-label={`Delete activity ${item.title}`}
                        title="Delete activity"
                        className="p-1.5 text-[#687080] hover:text-[#DC2626] rounded"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
