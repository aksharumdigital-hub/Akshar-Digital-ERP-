import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Bell,
  CheckCheck,
  Mail,
  ShieldAlert,
  X,
  ArrowRight,
  AlertCircle,
} from 'lucide-react';
import type { AppNotification, NotificationCategory } from '../types/crm';
import { toTimestampMs } from '../lib/domain';

const CATEGORY_LABELS: Record<NotificationCategory, string> = {
  lead_assigned: 'Lead Assigned',
  activity_assigned: 'Activity Assigned',
  task_assigned: 'Task Assigned',
  leave_update: 'Leave Update',
  timesheet_update: 'Timesheet Update',
  payroll_update: 'Payroll Update',
  message: 'In-Mail',
  system: 'System Alert',
  admin_event: 'Admin ERP Alert',
};

function formatShortTime(value: unknown): string {
  const ms = toTimestampMs(value);
  if (!ms) return 'Just now';
  const diffSec = Math.floor((Date.now() - ms) / 1000);
  if (diffSec < 60) return 'Just now';
  if (diffSec < 3600) return `${Math.floor(diffSec / 60)}m ago`;
  if (diffSec < 86400) return `${Math.floor(diffSec / 3600)}h ago`;
  const d = new Date(ms);
  return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

interface NotificationBellPopoverProps {
  currentUserUid: string;
  isCrmAdmin: boolean;
  notifications: AppNotification[];
  unreadCount: number;
  onMarkRead: (item: AppNotification, read: boolean) => Promise<void>;
  onMarkAllRead: () => Promise<void>;
  onAutoDeleteItems?: (items: AppNotification[]) => Promise<void>;
  onOpenLead: (leadId: string) => void;
  onOpenInbox: () => void;
}

export function NotificationBellPopover({
  currentUserUid,
  isCrmAdmin,
  notifications,
  unreadCount,
  onMarkRead,
  onMarkAllRead,
  onAutoDeleteItems,
  onOpenLead,
  onOpenInbox,
}: NotificationBellPopoverProps) {
  const [open, setOpen] = useState(false);
  const [filter, setFilter] = useState<'all' | 'personal' | 'admin'>('all');
  const containerRef = useRef<HTMLDivElement | null>(null);
  const autoDeleteRef = useRef(onAutoDeleteItems);
  autoDeleteRef.current = onAutoDeleteItems;

  useEffect(() => {
    if (!open) return;
    const handleClickOutside = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [open]);

  const sortedItems = useMemo(() => {
    const visible = notifications.filter((n) => {
      if (n.category === 'admin_event') {
        return isCrmAdmin && (filter === 'all' || filter === 'admin');
      }
      if (n.recipientUid !== currentUserUid) return false;
      return filter === 'all' || filter === 'personal';
    });
    return visible
      .sort((a, b) => toTimestampMs(b.createdAt) - toTimestampMs(a.createdAt))
      .slice(0, 8);
  }, [notifications, isCrmAdmin, currentUserUid, filter]);

  // Auto-read & permanently delete visible items shortly after viewing the popover
  useEffect(() => {
    if (!open || sortedItems.length === 0 || !autoDeleteRef.current) return;
    const idsToSweep = [...sortedItems];
    const timer = window.setTimeout(() => {
      void autoDeleteRef.current?.(idsToSweep);
    }, 3500);
    return () => window.clearTimeout(timer);
  }, [open, sortedItems]);

  const handleSelectItem = async (item: AppNotification) => {
    setOpen(false);
    void onMarkRead(item, true);
    if (item.linkedLeadId) {
      onOpenLead(item.linkedLeadId);
    } else {
      onOpenInbox();
    }
  };

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-label="Open notifications pop-out"
        aria-expanded={open}
        aria-haspopup="true"
        className={`relative p-2 rounded-md transition-colors ${
          open
            ? 'bg-[#0A0A0A] text-[#FECD04]'
            : 'text-[#525252] hover:text-[#0A0A0A] hover:bg-[#F7F7F5]'
        }`}
      >
        <Bell className="w-4 h-4" />
        {unreadCount > 0 && (
          <span className="absolute -top-0.5 -right-0.5 min-w-[16px] h-4 px-1 flex items-center justify-center text-[10px] font-bold bg-[#FECD04] text-[#0A0A0A] rounded-full tabular-nums">
            {unreadCount > 9 ? '9+' : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div
          role="dialog"
          aria-label="Notifications dropdown"
          className="animate-popout-down fixed sm:absolute right-3 sm:right-0 top-14 sm:top-full sm:mt-2 w-[calc(100vw-24px)] sm:w-[376px] max-w-[390px] bg-white border border-[#E5E5E2] rounded-xl shadow-2xl z-50 overflow-hidden"
        >
          {/* Header */}
          <div className="px-4 py-3 bg-[#0A0A0A] text-white flex items-center justify-between gap-2">
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <Bell className="w-3.5 h-3.5 text-[#FECD04] shrink-0" />
                <span className="text-xs font-semibold tracking-tight">Alerts &amp; Notifications</span>
                {unreadCount > 0 && (
                  <span className="text-[10px] font-mono font-semibold text-[#FECD04] tabular-nums">
                    · {unreadCount}
                  </span>
                )}
              </div>
              <p className="text-[10px] text-[#A3A3A3] mt-0.5">
                Auto-reads &amp; deletes permanently once viewed
              </p>
            </div>
            <div className="flex items-center gap-1">
              {sortedItems.length > 0 && (
                <button
                  type="button"
                  onClick={() => void onMarkAllRead()}
                  className="inline-flex items-center gap-1 px-2 py-1 text-[10px] font-medium text-[#FECD04] hover:bg-white/10 rounded transition-colors whitespace-nowrap"
                >
                  <CheckCheck className="w-3 h-3" />
                  Clear all
                </button>
              )}
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Close notifications"
                className="p-1 text-[#A3A3A3] hover:text-white hover:bg-white/10 rounded transition-colors"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* Filter Strip (shown to CRM Admins) */}
          {isCrmAdmin && (
            <div className="px-3 py-2 bg-[#F7F7F5] border-b border-[#E5E5E2] flex items-center gap-1">
              {(['all', 'admin', 'personal'] as const).map((tab) => {
                const active = filter === tab;
                return (
                  <button
                    key={tab}
                    type="button"
                    onClick={() => setFilter(tab)}
                    className={`px-2.5 py-1 text-[11px] font-semibold rounded-md transition-colors ${
                      active
                        ? 'bg-[#0A0A0A] text-white'
                        : 'text-[#525252] hover:bg-white hover:text-[#0A0A0A]'
                    }`}
                  >
                    {tab === 'all' ? 'All' : tab === 'admin' ? 'Admin ERP' : 'My Alerts'}
                  </button>
                );
              })}
            </div>
          )}

          {/* List */}
          <div className="max-h-[360px] overflow-y-auto divide-y divide-[#E5E5E2]">
            {sortedItems.length === 0 ? (
              <div className="px-4 py-10 text-center">
                <Bell className="w-5 h-5 text-[#A3A3A3] mx-auto mb-2" />
                <p className="text-xs font-medium text-[#0A0A0A]">Zero pending alerts</p>
                <p className="text-[11px] text-[#666666] mt-0.5">
                  Read alerts are removed permanently to keep your workspace clean.
                </p>
              </div>
            ) : (
              sortedItems.map((item) => {
                const isAdminAlert = item.category === 'admin_event';
                const isInMail = item.channel === 'inmail';
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => void handleSelectItem(item)}
                    className="w-full text-left px-4 py-3 flex items-start gap-3 hover:bg-[#F7F7F5] bg-white transition-colors"
                  >
                    <div
                      className={`w-7 h-7 rounded-md shrink-0 flex items-center justify-center mt-0.5 ${
                        isAdminAlert
                          ? 'bg-[#0A0A0A] text-[#FECD04]'
                          : isInMail
                            ? 'bg-[#FFF8D6] text-[#0A0A0A]'
                            : 'bg-[#F7F7F5] text-[#0A0A0A]'
                      }`}
                    >
                      {isAdminAlert ? (
                        <ShieldAlert className="w-3.5 h-3.5" />
                      ) : isInMail ? (
                        <Mail className="w-3.5 h-3.5" />
                      ) : (
                        <Bell className="w-3.5 h-3.5" />
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2 text-[10px] text-[#666666]">
                        <span className="font-mono uppercase tracking-wider truncate">
                          {CATEGORY_LABELS[item.category] || 'Alert'}
                        </span>
                        <span className="shrink-0 tabular-nums">
                          {formatShortTime(item.createdAt)}
                        </span>
                      </div>
                      <p className="text-xs font-semibold text-[#0A0A0A] truncate mt-0.5">
                        {item.title}
                      </p>
                      <p className="text-[11px] text-[#525252] line-clamp-2 mt-0.5">
                        {item.body}
                      </p>
                    </div>
                  </button>
                );
              })
            )}
          </div>

          {/* Footer */}
          <button
            type="button"
            onClick={() => {
              setOpen(false);
              onOpenInbox();
            }}
            className="w-full px-4 py-2.5 bg-[#F7F7F5] hover:bg-[#EFEFEB] border-t border-[#E5E5E2] flex items-center justify-center gap-1.5 text-xs font-semibold text-[#0A0A0A] transition-colors"
          >
            Open Discussions &amp; Alerts
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      )}
    </div>
  );
}

interface LiveNotificationStackProps {
  popouts: AppNotification[];
  toast: { text: string; tone: 'info' | 'error' } | null;
  assistantOpen?: boolean;
  onDismissPopout: (id: string) => void;
  onDismissToast: () => void;
  onOpenPopout: (item: AppNotification) => void;
}

export function LiveNotificationStack({
  popouts,
  toast,
  assistantOpen = false,
  onDismissPopout,
  onDismissToast,
  onOpenPopout,
}: LiveNotificationStackProps) {
  if (popouts.length === 0 && !toast) return null;

  return (
    <div
      aria-live="polite"
      className={`fixed z-[60] flex flex-col-reverse items-end gap-2 w-[calc(100vw-24px)] max-w-[390px] pointer-events-none transition-all duration-200 ${
        assistantOpen ? 'bottom-5 right-5 sm:right-[452px]' : 'bottom-20 right-5'
      }`}
    >
      {/* Bottom-Right Pop-Out Action Toast */}
      {toast && (
        <div
          role="status"
          className={`animate-popout-up pointer-events-auto w-full px-4 py-2.5 rounded-lg text-xs font-medium shadow-xl border flex items-center gap-2.5 ${
            toast.tone === 'error'
              ? 'bg-[#FEF2F2] text-[#B91C1C] border-[#FECACA]'
              : 'bg-[#0A0A0A] text-white border-[#FECD04]/70'
          }`}
        >
          {toast.tone === 'error' ? (
            <AlertCircle className="w-4 h-4 shrink-0" />
          ) : (
            <span className="w-2 h-2 rounded-full bg-[#FECD04] shrink-0" />
          )}
          <span className="flex-1 min-w-0">{toast.text}</span>
          <button
            type="button"
            onClick={onDismissToast}
            aria-label="Dismiss message"
            className="p-0.5 opacity-70 hover:opacity-100 rounded transition-opacity shrink-0"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Real-time Incoming Notification Cards */}
      {popouts.map((item) => {
        const isAdminAlert = item.category === 'admin_event';
        return (
          <div
            key={item.id}
            role="alert"
            className={`animate-popout-up pointer-events-auto w-full rounded-xl shadow-2xl border overflow-hidden ${
              isAdminAlert
                ? 'bg-[#0A0A0A] text-white border-[#FECD04]'
                : 'bg-white text-[#0A0A0A] border-[#E5E5E2]'
            }`}
          >
            <div className="px-3.5 py-3 flex items-start gap-3">
              <div
                className={`w-8 h-8 rounded-lg shrink-0 flex items-center justify-center ${
                  isAdminAlert
                    ? 'bg-[#FECD04] text-[#0A0A0A]'
                    : 'bg-[#FFF8D6] text-[#0A0A0A] border border-[#FECD04]/50'
                }`}
              >
                {isAdminAlert ? (
                  <ShieldAlert className="w-4 h-4" />
                ) : (
                  <Bell className="w-4 h-4" />
                )}
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={`text-[10px] font-mono font-bold uppercase tracking-wider ${
                      isAdminAlert ? 'text-[#FECD04]' : 'text-[#525252]'
                    }`}
                  >
                    {CATEGORY_LABELS[item.category] || 'Notification'}
                  </span>
                  <button
                    type="button"
                    onClick={() => onDismissPopout(item.id)}
                    aria-label="Dismiss notification"
                    className={`p-0.5 rounded transition-colors ${
                      isAdminAlert
                        ? 'text-[#A3A3A3] hover:text-white'
                        : 'text-[#666666] hover:text-[#0A0A0A]'
                    }`}
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
                <p className="text-xs font-semibold mt-0.5 truncate">{item.title}</p>
                <p
                  className={`text-[11px] mt-0.5 line-clamp-2 ${
                    isAdminAlert ? 'text-[#D4D4D4]' : 'text-[#525252]'
                  }`}
                >
                  {item.body}
                </p>
                <div className="mt-2 flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => onOpenPopout(item)}
                    className={`inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold rounded-md transition-colors ${
                      isAdminAlert
                        ? 'bg-[#FECD04] text-[#0A0A0A] hover:bg-[#E5B800]'
                        : 'bg-[#0A0A0A] text-white hover:bg-[#262626]'
                    }`}
                  >
                    {item.linkedLeadId ? 'Open record' : 'View inbox'}
                    <ArrowRight className="w-3 h-3" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onDismissPopout(item.id)}
                    className={`px-2 py-1 text-[11px] font-medium rounded-md transition-colors ${
                      isAdminAlert
                        ? 'text-[#A3A3A3] hover:text-white'
                        : 'text-[#525252] hover:text-[#0A0A0A]'
                    }`}
                  >
                    Dismiss
                  </button>
                </div>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
