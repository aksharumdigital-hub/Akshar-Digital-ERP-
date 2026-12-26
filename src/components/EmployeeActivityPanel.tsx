import { useMemo, useState } from 'react';
import {
  Activity,
  Clock,
  RefreshCw,
  Search,
  UserCheck,
  Users,
} from 'lucide-react';
import {
  getFunctionalTeamMeta,
  summarizeWorkActivities,
} from '../lib/domain';
import type {
  TeamMember,
  WorkActivityRecord,
  WorkActivityStatus,
} from '../types/crm';

interface EmployeeActivityPanelProps {
  activities: WorkActivityRecord[];
  members: TeamMember[];
  currentUserUid: string;
  isAdmin: boolean;
  isCheckedIn: boolean;
  myStatus: WorkActivityStatus;
  myActiveMinutesToday: number;
  myIdleMinutesToday: number;
  myActivityPercent: number;
  myIdleSeconds: number;
  myLastSyncedMs: number | null;
  loading?: boolean;
  onRefresh?: () => void;
  onMarkActive?: () => void;
}

const STATUS_META: Record<
  WorkActivityStatus,
  { label: string; dot: string; badge: string }
> = {
  active: {
    label: 'Active',
    dot: 'bg-[#16A34A]',
    badge: 'bg-[#DCFCE7] text-[#15803D] border-[#BBF7D0]',
  },
  idle: {
    label: 'Idle',
    dot: 'bg-[#D97706]',
    badge: 'bg-[#FEF3C7] text-[#B45309] border-[#FDE68A]',
  },
  away: {
    label: 'Away',
    dot: 'bg-[#64748B]',
    badge: 'bg-[#F1F5F9] text-[#475569] border-[#E2E8F0]',
  },
  offline: {
    label: 'Offline',
    dot: 'bg-[#A3A3A3]',
    badge: 'bg-[#F7F7F5] text-[#666666] border-[#E5E5E2]',
  },
};

function formatMinutesCompact(totalMinutes: number): string {
  const safe = Math.max(0, Math.round(totalMinutes || 0));
  if (safe < 60) return `${safe}m`;
  const h = Math.floor(safe / 60);
  const m = safe % 60;
  return m > 0 ? `${h}h ${m}m` : `${h}h`;
}

function formatRelativeTime(timestampMs: number, nowMs: number): string {
  if (!timestampMs || !Number.isFinite(timestampMs)) return 'No signal yet';
  const diffSec = Math.max(0, Math.floor((nowMs - timestampMs) / 1000));
  if (diffSec < 60) return 'Just now';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDay = Math.floor(diffHr / 24);
  return `${diffDay}d ago`;
}

export function EmployeeActivityPanel({
  activities,
  members,
  currentUserUid,
  isAdmin,
  isCheckedIn,
  myStatus,
  myActiveMinutesToday,
  myIdleMinutesToday,
  myActivityPercent,
  myIdleSeconds,
  myLastSyncedMs,
  loading = false,
  onRefresh,
  onMarkActive,
}: EmployeeActivityPanelProps) {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | WorkActivityStatus>('ALL');

  const todayIso = new Date().toISOString().slice(0, 10);
  const nowMs = Date.now();

  const mergedRows = useMemo(() => {
    const byUser = new Map<string, WorkActivityRecord>();
    for (const rec of activities) {
      const key = rec.userId || rec.ownerId || rec.id;
      if (!key) continue;
      if (rec.date === todayIso) {
        byUser.set(key, rec);
      } else if (!byUser.has(key)) {
        byUser.set(key, {
          ...rec,
          status: 'offline',
          isCheckedIn: false,
          activeMinutesToday: 0,
          idleMinutesToday: 0,
          activityPercent: 0,
        });
      }
    }

    // Ensure the signed-in user always reflects their live local state with 0 extra reads.
    const myExisting = byUser.get(currentUserUid);
    const myMember = members.find((m) => m.linkedUserId === currentUserUid);
    const myTeamMeta = getFunctionalTeamMeta(myMember?.department || myExisting?.functionalTeam || 'operation');
    byUser.set(currentUserUid, {
      id: currentUserUid,
      ownerId: currentUserUid,
      userId: currentUserUid,
      memberId: myMember?.id || myExisting?.memberId || currentUserUid,
      memberName: myMember?.name || myExisting?.memberName || 'You',
      date: todayIso,
      status: isCheckedIn ? myStatus : 'offline',
      isCheckedIn,
      lastActiveMs: isCheckedIn && myStatus === 'active' ? nowMs : myExisting?.lastActiveMs || nowMs,
      lastUpdatedMs: myLastSyncedMs || myExisting?.lastUpdatedMs || nowMs,
      activeMinutesToday: myActiveMinutesToday,
      idleMinutesToday: myIdleMinutesToday,
      activityPercent: myActivityPercent,
      businessUnit: myTeamMeta.businessUnit,
      functionalTeam: myTeamMeta.id,
    });

    // For admins, include active team members who have not checked in today as Offline.
    if (isAdmin) {
      for (const member of members) {
        if (!member.active) continue;
        const uid = member.linkedUserId || '';
        if (!uid || byUser.has(uid)) continue;
        const teamMeta = getFunctionalTeamMeta(member.department || 'operation');
        byUser.set(uid, {
          id: uid,
          ownerId: uid,
          userId: uid,
          memberId: member.id,
          memberName: member.name,
          date: todayIso,
          status: 'offline',
          isCheckedIn: false,
          lastActiveMs: 0,
          lastUpdatedMs: 0,
          activeMinutesToday: 0,
          idleMinutesToday: 0,
          activityPercent: 0,
          businessUnit: teamMeta.businessUnit,
          functionalTeam: teamMeta.id,
        });
      }
    }

    const statusRank: Record<WorkActivityStatus, number> = {
      active: 0,
      idle: 1,
      away: 2,
      offline: 3,
    };

    return Array.from(byUser.values()).sort((a, b) => {
      const rankDiff = statusRank[a.status] - statusRank[b.status];
      if (rankDiff !== 0) return rankDiff;
      return (b.activeMinutesToday || 0) - (a.activeMinutesToday || 0) || a.memberName.localeCompare(b.memberName);
    });
  }, [
    activities,
    members,
    currentUserUid,
    isAdmin,
    isCheckedIn,
    myStatus,
    myActiveMinutesToday,
    myIdleMinutesToday,
    myActivityPercent,
    myLastSyncedMs,
    todayIso,
    nowMs,
  ]);

  const summary = useMemo(
    () => summarizeWorkActivities(mergedRows, todayIso),
    [mergedRows, todayIso]
  );

  const filteredRows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return mergedRows.filter((row) => {
      if (statusFilter !== 'ALL' && row.status !== statusFilter) return false;
      if (!q) return true;
      const teamLabel = getFunctionalTeamMeta(row.functionalTeam).label.toLowerCase();
      return (
        row.memberName.toLowerCase().includes(q) ||
        teamLabel.includes(q) ||
        row.businessUnit.toLowerCase().includes(q)
      );
    });
  }, [mergedRows, search, statusFilter]);

  const myMeta = STATUS_META[isCheckedIn ? myStatus : 'offline'];

  return (
    <div className="space-y-5">
      {/* Live Self Status Strip */}
      <div className="bg-[#0A0A0A] text-white rounded-xl p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="inline-flex items-center gap-1.5 text-[11px] font-mono uppercase tracking-wider text-[#FECD04]">
              <Activity className="w-3.5 h-3.5" />
              Live Work Presence
            </span>
            <span className="inline-flex items-center gap-1.5 px-2 py-0.5 text-[11px] font-semibold rounded-md bg-white/10 text-white">
              <span className={`w-2 h-2 rounded-full ${myMeta.dot}`} />
              {myMeta.label}
            </span>
            {isCheckedIn && myIdleSeconds >= 60 && (
              <span className="text-[11px] font-mono text-[#D4D4D4]">
                Idle {Math.floor(myIdleSeconds / 60)}m
              </span>
            )}
          </div>
          <p className="text-sm text-[#E5E5E5]">
            {isCheckedIn
              ? `Today: ${formatMinutesCompact(myActiveMinutesToday)} active · ${formatMinutesCompact(myIdleMinutesToday)} idle · ${myActivityPercent}% active score`
              : 'Check in from My Day or Overview to start tracking active work time.'}
          </p>
          <p className="text-xs text-[#A3A3A3]">
            No screenshots or auto check-out. Presence updates only on status change or every 5 minutes to minimize database usage.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {isCheckedIn && myStatus !== 'active' && onMarkActive && (
            <button
              type="button"
              onClick={onMarkActive}
              className="px-3.5 py-2 text-xs font-semibold rounded-lg bg-[#FECD04] text-[#0A0A0A] hover:bg-[#E5B800] transition-colors"
            >
              I&apos;m active
            </button>
          )}
          {onRefresh && (
            <button
              type="button"
              onClick={onRefresh}
              disabled={loading}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg border border-white/20 text-white hover:bg-white/10 disabled:opacity-60 transition-colors"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              {loading ? 'Refreshing...' : 'Refresh'}
            </button>
          )}
        </div>
      </div>

      {/* KPI Row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="bg-white border border-[#E5E5E2] rounded-xl p-4">
          <div className="flex items-center justify-between text-[#687080]">
            <span className="text-[11px] font-mono uppercase tracking-wider">Active Now</span>
            <UserCheck className="w-4 h-4 text-[#16A34A]" />
          </div>
          <p className="mt-2 font-mono text-2xl font-semibold text-[#0A0A0A] tabular-nums">
            {summary.activeCount}
          </p>
          <p className="mt-0.5 text-xs text-[#687080]">
            of {summary.checkedInCount} checked in
          </p>
        </div>

        <div className="bg-white border border-[#E5E5E2] rounded-xl p-4">
          <div className="flex items-center justify-between text-[#687080]">
            <span className="text-[11px] font-mono uppercase tracking-wider">Idle / Away</span>
            <Clock className="w-4 h-4 text-[#D97706]" />
          </div>
          <p className="mt-2 font-mono text-2xl font-semibold text-[#0A0A0A] tabular-nums">
            {summary.idleCount + summary.awayCount}
          </p>
          <p className="mt-0.5 text-xs text-[#687080]">
            {summary.idleCount} idle · {summary.awayCount} away
          </p>
        </div>

        <div className="bg-white border border-[#E5E5E2] rounded-xl p-4">
          <div className="flex items-center justify-between text-[#687080]">
            <span className="text-[11px] font-mono uppercase tracking-wider">Avg Activity</span>
            <Activity className="w-4 h-4 text-[#0A0A0A]" />
          </div>
          <p className="mt-2 font-mono text-2xl font-semibold text-[#0A0A0A] tabular-nums">
            {summary.avgActivityPercent}%
          </p>
          <p className="mt-0.5 text-xs text-[#687080]">today across tracked</p>
        </div>

        <div className="bg-white border border-[#E5E5E2] rounded-xl p-4">
          <div className="flex items-center justify-between text-[#687080]">
            <span className="text-[11px] font-mono uppercase tracking-wider">Active Time</span>
            <Users className="w-4 h-4 text-[#0A0A0A]" />
          </div>
          <p className="mt-2 font-mono text-2xl font-semibold text-[#0A0A0A] tabular-nums">
            {formatMinutesCompact(summary.totalActiveMinutes)}
          </p>
          <p className="mt-0.5 text-xs text-[#687080]">logged today</p>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white border border-[#E5E5E2] rounded-xl overflow-hidden">
        <div className="p-4 border-b border-[#E5E5E2] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="relative flex-1 max-w-sm">
            <Search className="w-4 h-4 text-[#687080] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search employee or team..."
              className="w-full pl-9 pr-3 py-2 text-sm bg-[#F7F7F5] border border-[#E5E5E2] rounded-lg focus:outline-none focus:border-[#0A0A0A]"
            />
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {(['ALL', 'active', 'idle', 'away', 'offline'] as const).map((option) => {
              const active = statusFilter === option;
              const label = option === 'ALL' ? 'All' : STATUS_META[option].label;
              return (
                <button
                  key={option}
                  type="button"
                  onClick={() => setStatusFilter(option)}
                  className={`px-3 py-1.5 text-xs font-semibold rounded-lg border transition-colors ${
                    active
                      ? 'bg-[#0A0A0A] text-white border-[#0A0A0A]'
                      : 'bg-white text-[#525866] border-[#E5E5E2] hover:border-[#0A0A0A]'
                  }`}
                >
                  {label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Table */}
        {filteredRows.length === 0 ? (
          <div className="p-10 text-center text-sm text-[#687080]">
            No employees match the current filter.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-[#F7F7F5] border-b border-[#E5E5E2] text-[11px] font-mono uppercase tracking-wider text-[#687080]">
                  <th className="py-3 px-4 font-semibold">Employee</th>
                  <th className="py-3 px-4 font-semibold">Team / Unit</th>
                  <th className="py-3 px-4 font-semibold">Status</th>
                  <th className="py-3 px-4 font-semibold">Active vs Idle</th>
                  <th className="py-3 px-4 font-semibold">Activity %</th>
                  <th className="py-3 px-4 font-semibold text-right">Last Signal</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5E5E2] text-sm">
                {filteredRows.map((row) => {
                  const meta = STATUS_META[row.status];
                  const teamMeta = getFunctionalTeamMeta(row.functionalTeam);
                  const isMe = row.userId === currentUserUid;
                  return (
                    <tr key={row.userId} className="hover:bg-[#FAFAFA] transition-colors">
                      <td className="py-3 px-4">
                        <div className="font-semibold text-[#0A0A0A]">
                          {row.memberName}
                          {isMe && (
                            <span className="ml-2 text-[10px] font-mono uppercase px-1.5 py-0.5 rounded bg-[#FFF8D6] text-[#0A0A0A] border border-[#FECD04]">
                              You
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="py-3 px-4 text-xs text-[#525866]">
                        {teamMeta.shortLabel} · {row.businessUnit}
                      </td>
                      <td className="py-3 px-4">
                        <span
                          className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold rounded-md border ${meta.badge}`}
                        >
                          <span className={`w-1.5 h-1.5 rounded-full ${meta.dot}`} />
                          {meta.label}
                        </span>
                      </td>
                      <td className="py-3 px-4 font-mono text-xs text-[#0A0A0A] tabular-nums">
                        {formatMinutesCompact(row.activeMinutesToday)} active
                        <span className="text-[#687080]">
                          {' '}
                          / {formatMinutesCompact(row.idleMinutesToday)} idle
                        </span>
                      </td>
                      <td className="py-3 px-4 min-w-[140px]">
                        <div className="flex items-center gap-2.5">
                          <div className="flex-1 h-2 bg-[#F0F0ED] rounded-full overflow-hidden">
                            <div
                              className="h-full bg-[#FECD04] rounded-full transition-all"
                              style={{ width: `${Math.max(0, Math.min(100, row.activityPercent))}%` }}
                            />
                          </div>
                          <span className="font-mono text-xs font-semibold text-[#0A0A0A] w-9 text-right tabular-nums">
                            {row.activityPercent}%
                          </span>
                        </div>
                      </td>
                      <td className="py-3 px-4 text-right font-mono text-xs text-[#687080] tabular-nums">
                        {row.lastActiveMs > 0 ? formatRelativeTime(row.lastActiveMs, nowMs) : '—'}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
