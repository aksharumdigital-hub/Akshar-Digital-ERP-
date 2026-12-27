import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import {
  Bell,
  Check,
  CheckCheck,
  ExternalLink,
  Inbox,
  Mail,
  Search,
  Send,
  ShieldAlert,
  Trash2,
  X,
} from 'lucide-react';
import { buildSafeMailtoUrl, canAutoDeleteNotification, toTimestampMs } from '../lib/domain';
import { notificationInputSchema } from '../lib/validation';
import type { AppNotification, NotificationCategory } from '../types/crm';

interface AssignableOption {
  uid: string;
  name: string;
  email: string;
}

interface NotificationsModuleProps {
  notifications: AppNotification[];
  assignableUsers: AssignableOption[];
  currentUserUid: string;
  currentUserName: string;
  currentUserEmail: string;
  isCrmAdmin?: boolean;
  onSendMessage: (
    data: Omit<AppNotification, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>
  ) => Promise<void>;
  onMarkRead: (item: AppNotification, read: boolean) => Promise<void>;
  onMarkAllRead: () => Promise<void>;
  onAutoDeleteItems?: (items: AppNotification[]) => Promise<void>;
  onDeleteNotification: (item: AppNotification) => void;
  onOpenLead?: (leadId: string) => void;
}

const CATEGORY_LABELS: Record<NotificationCategory, string> = {
  lead_assigned: 'Lead Assigned',
  activity_assigned: 'Activity Assigned',
  task_assigned: 'Task Assigned',
  leave_update: 'Leave Update',
  timesheet_update: 'Timesheet Update',
  payroll_update: 'Payroll Update',
  message: 'In-Mail',
  system: 'System',
  admin_event: 'Admin ERP Alert',
};

function formatAlertTime(value: unknown): string {
  const ms = toTimestampMs(value);
  if (!ms) return '';
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(ms));
}

export function NotificationsModule({
  notifications,
  assignableUsers,
  currentUserUid,
  currentUserName,
  currentUserEmail,
  isCrmAdmin = false,
  onSendMessage,
  onMarkRead,
  onMarkAllRead,
  onAutoDeleteItems,
  onDeleteNotification,
  onOpenLead,
}: NotificationsModuleProps) {
  const [tab, setTab] = useState<'alerts' | 'admin' | 'inbox' | 'sent'>(isCrmAdmin ? 'admin' : 'alerts');
  const userPickedTabRef = useRef(false);
  const autoDeleteRef = useRef(onAutoDeleteItems);
  autoDeleteRef.current = onAutoDeleteItems;

  useEffect(() => {
    if (isCrmAdmin && !userPickedTabRef.current) {
      setTab('admin');
    } else if (!isCrmAdmin && tab === 'admin') {
      setTab('alerts');
    }
  }, [isCrmAdmin, tab]);
  const [feedSearch, setFeedSearch] = useState('');
  const [showCompose, setShowCompose] = useState(false);
  const [recipientUid, setRecipientUid] = useState(
    assignableUsers.find((u) => u.uid !== currentUserUid)?.uid || assignableUsers[0]?.uid || ''
  );
  const [subject, setSubject] = useState('');
  const [body, setBody] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);

  const sortNewest = (items: AppNotification[]) =>
    [...items].sort((a, b) => toTimestampMs(b.createdAt) - toTimestampMs(a.createdAt));

  const alerts = useMemo(
    () =>
      sortNewest(
        notifications.filter(
          (n) =>
            n.channel === 'notification' &&
            n.category !== 'admin_event' &&
            (n.recipientUid === currentUserUid || n.ownerId === currentUserUid)
        )
      ),
    [notifications, currentUserUid]
  );

  const adminFeed = useMemo(() => {
    if (!isCrmAdmin) return [];
    const q = feedSearch.trim().toLowerCase();
    return sortNewest(
      notifications.filter((n) => {
        if (n.category !== 'admin_event') return false;
        if (!q) return true;
        return (
          n.title.toLowerCase().includes(q) ||
          n.body.toLowerCase().includes(q) ||
          n.senderName.toLowerCase().includes(q) ||
          n.senderEmail.toLowerCase().includes(q)
        );
      })
    );
  }, [notifications, isCrmAdmin, feedSearch]);

  const inboxMail = useMemo(
    () =>
      sortNewest(
        notifications.filter((n) => n.channel === 'inmail' && n.recipientUid === currentUserUid)
      ),
    [notifications, currentUserUid]
  );

  const sentMail = useMemo(
    () =>
      sortNewest(
        notifications.filter((n) => n.channel === 'inmail' && n.senderUid === currentUserUid)
      ),
    [notifications, currentUserUid]
  );

  const unreadPersonalCount = useMemo(
    () =>
      notifications.filter(
        (n) => !n.read && n.category !== 'admin_event' && n.recipientUid === currentUserUid
      ).length,
    [notifications, currentUserUid]
  );

  const unreadAdminCount = useMemo(
    () =>
      isCrmAdmin
        ? notifications.filter((n) => !n.read && n.category === 'admin_event').length
        : 0,
    [notifications, isCrmAdmin]
  );

  const unreadCount = unreadPersonalCount + unreadAdminCount;

  const activeList =
    tab === 'admin' ? adminFeed : tab === 'alerts' ? alerts : tab === 'inbox' ? inboxMail : sentMail;

  // Automatically read & permanently delete items currently viewed (never auto-deletes Sent In-Mail)
  useEffect(() => {
    if (tab === 'sent' || activeList.length === 0) return;
    const caller = { uid: currentUserUid, isCrmAdmin };
    const eligible = activeList.filter((item) => canAutoDeleteNotification(item, caller));
    if (eligible.length === 0) return;
    const timer = window.setTimeout(() => {
      if (autoDeleteRef.current) {
        void autoDeleteRef.current(eligible);
      } else {
        for (const item of eligible) {
          void onMarkRead(item, true);
        }
      }
    }, 3500);
    return () => window.clearTimeout(timer);
  }, [tab, activeList, currentUserUid, isCrmAdmin, onMarkRead]);

  const selectedRecipient = useMemo(
    () => assignableUsers.find((u) => u.uid === recipientUid) || null,
    [assignableUsers, recipientUid]
  );

  const composeMailto = useMemo(() => {
    if (!selectedRecipient?.email || !subject.trim()) return null;
    return buildSafeMailtoUrl({
      to: selectedRecipient.email,
      subject,
      body: `${body}\n\n— ${currentUserName} (${currentUserEmail})`,
    });
  }, [selectedRecipient, subject, body, currentUserName, currentUserEmail]);

  const handleComposeSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);
    const recipient = assignableUsers.find((u) => u.uid === recipientUid);
    if (!recipient) {
      setFormError('Select a recipient.');
      return;
    }

    const parsed = notificationInputSchema.safeParse({
      channel: 'inmail',
      category: 'message',
      title: subject,
      body,
      recipientUid: recipient.uid,
      recipientEmail: recipient.email,
      recipientName: recipient.name,
      linkedLeadId: '',
      linkedActivityId: '',
    });

    if (!parsed.success) {
      setFormError(parsed.error.issues[0]?.message || 'Check your message.');
      return;
    }

    setSending(true);
    try {
      await onSendMessage({
        ...parsed.data,
        senderUid: currentUserUid,
        senderName: currentUserName,
        senderEmail: currentUserEmail,
        read: false,
      });
      setSubject('');
      setBody('');
      setShowCompose(false);
      setTab('sent');
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight text-[#0A0A0A]">
            Notifications &amp; In-Mail
          </h1>
          <p className="mt-1 text-sm text-[#687080] tabular-nums">
            {unreadCount} active alert{unreadCount === 1 ? '' : 's'} · Auto-read &amp; deleted permanently once viewed
          </p>
        </div>
        <div className="flex items-center gap-2 self-start md:self-auto">
          {unreadCount > 0 && (
            <button
              type="button"
              onClick={() => void onMarkAllRead()}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-sm font-medium text-[#0A0A0A] bg-white border border-[#D0D5DD] hover:bg-[#F7F7F5] rounded-md"
            >
              <CheckCheck className="w-4 h-4" />
              Read &amp; clear all
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              setFormError(null);
              setShowCompose(true);
            }}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-[#0A0A0A] bg-[#FECD04] hover:bg-[#E5B800] rounded-md"
          >
            <Send className="w-4 h-4" />
            Compose In-Mail
          </button>
        </div>
      </div>

      {/* Info line for auto-delete lifecycle */}
      <p className="text-xs text-[#525866] flex items-center gap-2 border-b border-[#E5E5E2] pb-3">
        <Mail className="w-3.5 h-3.5 text-[#0A0A0A] shrink-0" />
        <span>
          Incoming alerts and In-Mail are marked read and permanently deleted 3.5 seconds after you view them. Sent In-Mail copies stay until the recipient reads them.
        </span>
      </p>

      {/* Tabs */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="inline-flex flex-wrap items-center p-1 bg-[#F2F2EE] rounded-md">
          {(
            [
              ...(isCrmAdmin
                ? ([['admin', 'Admin ERP Feed', unreadAdminCount, ShieldAlert]] as const)
                : []),
              ['alerts', 'Alerts', alerts.filter((a) => !a.read && a.recipientUid === currentUserUid).length, Bell],
              ['inbox', 'In-Mail Inbox', inboxMail.filter((a) => !a.read).length, Inbox],
              ['sent', 'Sent', sentMail.length, Send],
            ] as const
          ).map(([id, label, count, Icon]) => (
            <button
              key={id}
              type="button"
              onClick={() => {
                userPickedTabRef.current = true;
                setTab(id);
              }}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded transition-colors ${
                tab === id ? 'bg-[#0A0A0A] text-white' : 'text-[#525866] hover:text-[#0A0A0A]'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              {label}
              {count > 0 && (
                <span
                  className={`font-mono text-[10px] tabular-nums px-1.5 py-0.5 rounded ${
                    tab === id ? 'bg-[#FECD04] text-[#0A0A0A]' : 'bg-white text-[#0A0A0A]'
                  }`}
                >
                  {count}
                </span>
              )}
            </button>
          ))}
        </div>

        {tab === 'admin' && isCrmAdmin && (
          <div className="relative w-full sm:w-64">
            <Search className="w-3.5 h-3.5 text-[#687080] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={feedSearch}
              onChange={(e) => setFeedSearch(e.target.value)}
              placeholder="Filter ERP events, user, module..."
              className="w-full pl-8 pr-3 py-1.5 text-xs bg-white border border-[#D0D5DD] rounded-md focus:outline-none focus:ring-2 focus:ring-[#FECD04]/45"
            />
          </div>
        )}
      </div>

      {/* List */}
      {activeList.length === 0 ? (
        <div className="bg-white border border-[#E5E5E2] rounded-lg py-16 px-6 text-center">
          <Bell className="w-7 h-7 text-[#8A92A0] mx-auto" />
          <p className="mt-2 text-sm font-semibold text-[#0A0A0A]">Nothing here yet</p>
          <p className="mt-1 text-xs text-[#687080]">
            {tab === 'admin'
              ? 'Live activity notifications for every action across CRM, Tasks, Projects, Attendance, HRMS, Finance, and Discussions appear here.'
              : tab === 'alerts'
                ? 'Alerts appear when leads, activities, leaves, or payroll items are assigned or updated.'
                : tab === 'inbox'
                  ? 'Messages sent to you via In-Mail will appear here in real time.'
                  : 'Compose an In-Mail message to any connected user or team member.'}
          </p>
        </div>
      ) : (
        <ul className="divide-y divide-[#E5E5E2] bg-white border border-[#E5E5E2] rounded-xl overflow-hidden">
          {activeList.map((item) => {
            const isAdminEvent = item.category === 'admin_event';
            const canReadDelete =
              tab !== 'sent' &&
              canAutoDeleteNotification(item, { uid: currentUserUid, isCrmAdmin });
            const timeLabel = formatAlertTime(item.createdAt);
            const targetEmail =
              tab === 'sent'
                ? item.recipientEmail
                : isAdminEvent
                  ? item.senderEmail
                  : item.recipientEmail || item.senderEmail;
            const mailtoUrl = targetEmail
              ? buildSafeMailtoUrl({
                  to: targetEmail,
                  subject: item.title,
                  body: `${item.body}\n\n— Akshar Digital CRM`,
                })
              : null;

            return (
              <li
                key={item.id}
                className="p-4 hover:bg-[#FAF9F6] transition-colors"
              >
                <div className="flex items-start justify-between gap-4">
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-[#687080]">
                      <span
                        className={`font-mono font-semibold uppercase tracking-wider text-[10px] ${
                          isAdminEvent ? 'text-[#0A0A0A]' : 'text-[#525866]'
                        }`}
                      >
                        {CATEGORY_LABELS[item.category]}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>
                        {tab === 'sent'
                          ? `To ${item.recipientName || item.recipientEmail}`
                          : `By ${item.senderName || item.senderEmail}`}
                      </span>
                      {timeLabel && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono text-[#8A92A0] tabular-nums">{timeLabel}</span>
                        </>
                      )}
                    </div>
                    <h2 className="text-sm font-semibold text-[#0A0A0A]">{item.title}</h2>
                    <p className="text-sm text-[#525866] whitespace-pre-wrap leading-relaxed">
                      {item.body}
                    </p>
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    {item.linkedLeadId && onOpenLead && (
                      <button
                        type="button"
                        onClick={() => {
                          if (canReadDelete) void onMarkRead(item, true);
                          onOpenLead(item.linkedLeadId);
                        }}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-[#0A0A0A] bg-[#F7F7F5] border border-[#E5E5E2] rounded-md hover:bg-[#ECECE8]"
                      >
                        Open
                        <ExternalLink className="w-3 h-3" />
                      </button>
                    )}
                    {mailtoUrl && (
                      <a
                        href={mailtoUrl}
                        title="Send via Email client"
                        aria-label="Send via Email client"
                        className="p-1.5 text-[#525866] hover:text-[#0A0A0A] rounded-md border border-[#E5E5E2] hover:bg-white"
                      >
                        <Mail className="w-3.5 h-3.5" />
                      </a>
                    )}
                    {canReadDelete && (
                      <button
                        type="button"
                        onClick={() => void onMarkRead(item, true)}
                        title="Mark read & delete permanently"
                        aria-label={`Mark read and delete ${item.title}`}
                        className="p-1.5 text-[#0A0A0A] hover:bg-[#FECD04]/30 rounded-md border border-[#E5E5E2]"
                      >
                        <Check className="w-3.5 h-3.5" />
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => onDeleteNotification(item)}
                      aria-label={`Delete notification ${item.title}`}
                      className="p-1.5 text-[#687080] hover:text-[#DC2626] rounded-md"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {/* Compose In-Mail Modal */}
      {showCompose && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0A0A0A]/45 px-4 py-6"
        >
          <div className="w-full max-w-lg bg-white border border-[#E5E5E2] rounded-lg p-6">
            <div className="flex items-center justify-between pb-3 border-b border-[#E5E5E2]">
              <h2 className="text-base font-semibold text-[#0A0A0A]">Compose In-Mail</h2>
              <button
                type="button"
                onClick={() => setShowCompose(false)}
                className="p-1 text-[#687080] hover:text-[#0A0A0A]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={(e) => void handleComposeSubmit(e)} className="mt-4 space-y-3.5">
              <div>
                <label className="block text-xs font-medium text-[#525866] mb-1">To *</label>
                <select
                  value={recipientUid}
                  onChange={(e) => setRecipientUid(e.target.value)}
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
                <label className="block text-xs font-medium text-[#525866] mb-1">Subject *</label>
                <input
                  required
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  placeholder="e.g., Follow-up on Kiran Studio pitch"
                  className="w-full px-3 py-2 text-sm border border-[#D0D5DD] rounded-md"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#525866] mb-1">Message *</label>
                <textarea
                  required
                  rows={5}
                  value={body}
                  onChange={(e) => setBody(e.target.value)}
                  placeholder="Write your message..."
                  className="w-full px-3 py-2 text-sm border border-[#D0D5DD] rounded-md"
                />
              </div>
              {formError && <p className="text-xs text-[#DC2626]">{formError}</p>}
              <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
                {composeMailto ? (
                  <a
                    href={composeMailto}
                    className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-[#0A0A0A] border border-[#D0D5DD] rounded-md hover:bg-[#F7F7F5]"
                  >
                    <Mail className="w-3.5 h-3.5" />
                    Open in Email app
                  </a>
                ) : (
                  <span />
                )}
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setShowCompose(false)}
                    className="px-4 py-2 text-sm border border-[#D0D5DD] rounded-md"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={sending}
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-semibold text-white bg-[#0A0A0A] rounded-md disabled:opacity-60"
                  >
                    <Send className="w-3.5 h-3.5" />
                    {sending ? 'Sending...' : 'Send In-Mail'}
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
