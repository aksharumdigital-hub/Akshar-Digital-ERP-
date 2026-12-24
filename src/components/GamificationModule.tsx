import { useMemo, useState } from 'react';
import {
  Award,
  CheckCircle2,
  Crown,
  Flame,
  Medal,
  ShieldCheck,
  Sparkles,
  Target,
  Trophy,
  Zap,
} from 'lucide-react';
import {
  buildDailyQuests,
  calculateAgencyLeaderboard,
  calculateUserGamificationStats,
  GAMIFICATION_LEVELS,
  getDailyTargetHours,
  XP_RULES,
} from '../lib/domain';
import type {
  AgencyMessage,
  ApprovalItem,
  AttendanceRecord,
  Lead,
  LeadActivityItem,
  Project,
  TeamMember,
} from '../types/crm';

interface GamificationModuleProps {
  currentUserUid: string;
  currentUserName: string;
  linkedMember: TeamMember | null;
  members: TeamMember[];
  leads: Lead[];
  activities: LeadActivityItem[];
  attendance: AttendanceRecord[];
  projects: Project[];
  approvals: ApprovalItem[];
  messages: AgencyMessage[];
  onCelebrate?: () => void;
}

const BADGE_RARITY: Record<string, string> = {
  first_checkin: 'Starter',
  streak_5: 'Rare',
  lead_hunter: 'Rare',
  closer: 'Epic',
  timer_pro: 'Rare',
  project_shipper: 'Epic',
  team_voice: 'Starter',
  xp_1000: 'Legend',
};

export function GamificationModule({
  currentUserUid,
  currentUserName,
  linkedMember,
  members,
  leads,
  activities,
  attendance,
  projects,
  approvals,
  messages,
  onCelebrate,
}: GamificationModuleProps) {
  const todayIso = new Date().toISOString().slice(0, 10);
  const [badgeFilter, setBadgeFilter] = useState<'all' | 'earned' | 'progress'>('all');

  const myStats = useMemo(
    () =>
      calculateUserGamificationStats({
        userUid: currentUserUid,
        userName: linkedMember?.name || currentUserName,
        memberId: linkedMember?.id,
        leads,
        activities,
        attendance,
        projects,
        approvals,
        messages,
        todayIso,
      }),
    [currentUserUid, linkedMember, currentUserName, leads, activities, attendance, projects, approvals, messages, todayIso]
  );

  const leaderboard = useMemo(
    () =>
      calculateAgencyLeaderboard({
        members,
        leads,
        activities,
        attendance,
        projects,
        approvals,
        messages,
        todayIso,
      }),
    [members, leads, activities, attendance, projects, approvals, messages, todayIso]
  );

  const dailyQuests = useMemo(() => {
    const todayAtt = attendance.find(
      (a) =>
        a.date === todayIso &&
        (a.memberUserId === currentUserUid ||
          (Boolean(linkedMember?.id) && a.memberId === linkedMember?.id))
    );
    const hasCheckedInToday = Boolean(
      todayAtt && todayAtt.status !== 'absent' && todayAtt.status !== 'on_leave'
    );
    const leadsCreatedToday = leads.filter(
      (l) => l.ownerId === currentUserUid && (l.dateCreated || '').slice(0, 10) === todayIso
    ).length;
    const activitiesCompletedToday = activities.filter(
      (a) =>
        a.status === 'done' &&
        (a.assignedToUid === currentUserUid || a.ownerId === currentUserUid) &&
        (a.dueDate === todayIso || !a.dueDate)
    ).length;
    return buildDailyQuests({
      hasCheckedInToday,
      activitiesCompletedToday,
      leadsCreatedToday,
      workedHoursToday: todayAtt?.hoursWorked || 0,
      dailyTargetHours: getDailyTargetHours(linkedMember?.weeklyCapacityHours),
    });
  }, [attendance, leads, activities, currentUserUid, linkedMember?.id, linkedMember?.weeklyCapacityHours, todayIso]);

  const earnedBadgesCount = myStats.badges.filter((b) => b.earned).length;
  const myRank = leaderboard.findIndex((r) => r.uid === currentUserUid) + 1;

  const filteredBadges = useMemo(() => {
    if (badgeFilter === 'earned') return myStats.badges.filter((b) => b.earned);
    if (badgeFilter === 'progress') return myStats.badges.filter((b) => !b.earned);
    return myStats.badges;
  }, [myStats.badges, badgeFilter]);

  const topThree = leaderboard.slice(0, 3);
  const podiumOrder =
    topThree.length === 3
      ? [
          { row: topThree[1], rank: 2, height: 'h-24', accent: 'bg-[#E5E7EB] text-[#1F2937]' },
          { row: topThree[0], rank: 1, height: 'h-32', accent: 'bg-[#FECD04] text-[#0A0A0A]' },
          { row: topThree[2], rank: 3, height: 'h-20', accent: 'bg-[#FDE68A] text-[#78350F]' },
        ]
      : topThree.map((row, idx) => ({
          row,
          rank: idx + 1,
          height: idx === 0 ? 'h-32' : idx === 1 ? 'h-24' : 'h-20',
          accent:
            idx === 0
              ? 'bg-[#FECD04] text-[#0A0A0A]'
              : idx === 1
                ? 'bg-[#E5E7EB] text-[#1F2937]'
                : 'bg-[#FDE68A] text-[#78350F]',
        }));

  const xpRuleRows = [
    { label: 'Daily check-in / attendance', xp: XP_RULES.checkInDay, value: `${myStats.breakdown.attendanceDays} day(s)` },
    { label: 'Complete a lead activity', xp: XP_RULES.completedActivity, value: `${myStats.breakdown.completedActivities} done` },
    { label: 'Each focused timer hour', xp: XP_RULES.timerHour, value: `${myStats.breakdown.timerHours}h` },
    { label: 'Create a CRM lead', xp: XP_RULES.leadCreated, value: `${myStats.breakdown.leadsCreated} created` },
    { label: 'Close a Won deal', xp: XP_RULES.wonDeal, value: `${myStats.breakdown.wonDeals} won` },
    { label: 'Complete an agency project', xp: XP_RULES.completedProject, value: `${myStats.breakdown.completedProjects} shipped` },
    { label: 'Approved creative / request', xp: XP_RULES.approvedItem, value: `${myStats.breakdown.approvedItems} approved` },
    { label: 'Team Discussion post', xp: XP_RULES.discussionMessage, value: `${myStats.breakdown.discussionPosts} posts` },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight text-[#0A0A0A]">
            Rewards, XP &amp; Leaderboard
          </h1>
          <p className="mt-1 text-sm text-[#687080]">
            Every check-in, activity, deal, project, approval, and team post levels you up live.
          </p>
        </div>
        {onCelebrate && (
          <button
            type="button"
            onClick={onCelebrate}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-[#0A0A0A] bg-[#FECD04] hover:bg-[#E5B800] rounded-lg transition-all hover:scale-[1.02] active:scale-[0.98] self-start sm:self-auto"
          >
            <Sparkles className="w-3.5 h-3.5" />
            Celebrate progress
          </button>
        )}
      </div>

      {/* Hero XP Card */}
      <div className="animate-card-rise bg-[#0A0A0A] text-white rounded-2xl p-6 sm:p-7 grid grid-cols-1 lg:grid-cols-[1.5fr_1fr] gap-6 items-center">
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs font-mono">
            <span className="inline-flex items-center gap-1.5 font-bold text-[#FECD04] uppercase tracking-wider">
              <Zap className="w-3.5 h-3.5" />
              Level {myStats.level}
            </span>
            <span className="text-[#404040]">·</span>
            <span className="text-sm font-sans font-semibold text-white">{myStats.levelTitle}</span>
            {myRank > 0 && (
              <>
                <span className="text-[#404040]">·</span>
                <span className="text-[#A3A3A3] tabular-nums">
                  Rank #{myRank} of {leaderboard.length}
                </span>
              </>
            )}
          </div>

          <div>
            <p className="font-mono text-4xl sm:text-5xl font-bold tracking-tight tabular-nums text-[#FECD04]">
              {myStats.totalXp.toLocaleString()} <span className="text-lg text-[#A3A3A3]">XP</span>
            </p>
            <p className="text-xs text-[#A3A3A3] mt-1.5">
              {myStats.nextLevelXp
                ? `${Math.max(0, myStats.nextLevelXp - myStats.totalXp).toLocaleString()} XP to reach Level ${myStats.level + 1}`
                : 'Max rank reached — Akshar Legend!'}
            </p>
          </div>

          <div className="space-y-1.5">
            <div className="h-3 bg-[#1F1F1F] rounded-full overflow-hidden">
              <div
                className="h-full bg-[#FECD04] rounded-full transition-all duration-700 ease-out xp-bar-shimmer"
                style={{ width: `${Math.max(2, myStats.levelProgressPercent)}%` }}
              />
            </div>
            <div className="flex justify-between text-[11px] font-mono text-[#8C8C8C] tabular-nums">
              <span>{myStats.levelProgressPercent}% progress</span>
              <span>{myStats.nextLevelXp ? `Goal: ${myStats.nextLevelXp.toLocaleString()} XP` : 'MAX'}</span>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-3">
          <div className="bg-[#161616] rounded-xl p-4 text-center">
            <Flame
              className={`w-5 h-5 text-[#FECD04] mx-auto mb-1.5 ${
                myStats.attendanceStreak > 0 ? 'animate-streak-flicker' : ''
              }`}
            />
            <p className="font-mono text-2xl font-bold tabular-nums">{myStats.attendanceStreak}</p>
            <p className="text-[11px] text-[#A3A3A3]">Day streak</p>
          </div>
          <div className="bg-[#161616] rounded-xl p-4 text-center">
            <Award className="w-5 h-5 text-[#FECD04] mx-auto mb-1.5" />
            <p className="font-mono text-2xl font-bold tabular-nums">
              {earnedBadgesCount}/{myStats.badges.length}
            </p>
            <p className="text-[11px] text-[#A3A3A3]">Badges</p>
          </div>
          <div className="bg-[#161616] rounded-xl p-4 text-center">
            <Trophy className="w-5 h-5 text-[#FECD04] mx-auto mb-1.5 animate-trophy-float" />
            <p className="font-mono text-2xl font-bold tabular-nums">{myStats.breakdown.wonDeals}</p>
            <p className="text-[11px] text-[#A3A3A3]">Deals won</p>
          </div>
        </div>
      </div>

      {/* Top 3 Champions Podium + Daily Quests */}
      <div className="grid grid-cols-1 xl:grid-cols-[1.2fr_1fr] gap-6">
        <section className="animate-card-rise bg-white border border-[#E5E5E2] rounded-2xl p-6 space-y-5">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-base font-semibold text-[#0A0A0A] flex items-center gap-2">
              <Crown className="w-4 h-4 text-[#8A6D00]" />
              Champions Podium
            </h2>
            <span className="text-xs text-[#687080] tabular-nums">Top {Math.min(3, leaderboard.length)}</span>
          </div>

          {podiumOrder.length === 0 ? (
            <p className="py-10 text-center text-xs text-[#687080]">
              Add active team members to launch the live agency podium.
            </p>
          ) : (
            <div className="flex items-end justify-center gap-3 sm:gap-5 pt-4">
              {podiumOrder.map((slot, idx) => (
                <div
                  key={slot.row.memberId || `${slot.row.uid}-${slot.rank}`}
                  className="animate-badge-pop flex-1 max-w-[160px] flex flex-col items-center text-center"
                  style={{ animationDelay: `${idx * 90}ms` }}
                >
                  {slot.rank === 1 ? (
                    <Crown className="w-6 h-6 text-[#EAB308] mb-1 animate-trophy-float" />
                  ) : (
                    <Medal className="w-5 h-5 text-[#9CA3AF] mb-1" />
                  )}
                  <div
                    className={`w-11 h-11 rounded-full flex items-center justify-center text-sm font-bold mb-2 ${
                      slot.rank === 1
                        ? 'bg-[#FECD04] text-[#0A0A0A] ring-4 ring-[#FFF8D6]'
                        : 'bg-[#0A0A0A] text-white'
                    }`}
                  >
                    {(slot.row.name || 'A').slice(0, 1).toUpperCase()}
                  </div>
                  <p className="text-xs font-semibold text-[#0A0A0A] truncate w-full">
                    {slot.row.name}
                  </p>
                  <p className="font-mono text-[11px] font-semibold text-[#687080] tabular-nums mb-2">
                    {slot.row.totalXp.toLocaleString()} XP
                  </p>
                  <div
                    className={`w-full ${slot.height} ${slot.accent} rounded-t-xl flex flex-col items-center justify-center transition-all`}
                  >
                    <span className="font-mono text-xl font-bold">#{slot.rank}</span>
                    <span className="text-[10px] font-semibold opacity-80">L{slot.row.level}</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="animate-card-rise bg-white border border-[#E5E5E2] rounded-2xl p-6 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-display text-base font-semibold text-[#0A0A0A] flex items-center gap-2">
              <Target className="w-4 h-4 text-[#8A6D00]" />
              Today&apos;s Quests
            </h2>
            <span className="font-mono text-xs font-semibold text-[#15803D] tabular-nums">
              {dailyQuests.completedCount}/{dailyQuests.totalCount} done
            </span>
          </div>

          <div className="h-2 bg-[#F2F2EE] rounded-full overflow-hidden">
            <div
              className="h-full bg-[#15803D] rounded-full transition-all duration-500 xp-bar-shimmer"
              style={{
                width: `${Math.round((dailyQuests.completedCount / dailyQuests.totalCount) * 100)}%`,
              }}
            />
          </div>

          <ul className="divide-y divide-[#F2F2EE]">
            {dailyQuests.quests.map((q) => (
              <li key={q.id} className="py-3 flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <CheckCircle2
                    className={`w-4.5 h-4.5 shrink-0 transition-transform ${
                      q.completed ? 'text-[#15803D] animate-badge-pop' : 'text-[#D4D4CF]'
                    }`}
                  />
                  <div className="min-w-0">
                    <p
                      className={`text-sm font-medium truncate ${
                        q.completed ? 'text-[#687080] line-through' : 'text-[#0A0A0A]'
                      }`}
                    >
                      {q.title}
                    </p>
                    <p className="text-xs text-[#687080] tabular-nums">
                      {q.description} · {q.progress}/{q.target}
                    </p>
                  </div>
                </div>
                <span
                  className={`font-mono text-xs font-bold tabular-nums shrink-0 ${
                    q.completed ? 'text-[#15803D]' : 'text-[#8A6D00]'
                  }`}
                >
                  +{q.xpReward} XP
                </span>
              </li>
            ))}
          </ul>
        </section>
      </div>

      {/* Connected Level Ladder */}
      <section className="animate-card-rise bg-white border border-[#E5E5E2] rounded-2xl p-6 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-base font-semibold text-[#0A0A0A]">Level Journey</h2>
          <span className="font-mono text-xs text-[#687080] tabular-nums">
            Level {myStats.level} of {GAMIFICATION_LEVELS.length}
          </span>
        </div>
        <div className="overflow-x-auto pb-1">
          <div className="flex items-center gap-2 min-w-[640px]">
            {GAMIFICATION_LEVELS.map((lvl, idx) => {
              const reached = myStats.level >= lvl.level;
              const isCurrent = myStats.level === lvl.level;
              return (
                <div key={lvl.level} className="flex items-center flex-1 min-w-0">
                  <div
                    className={`flex-1 rounded-xl p-3 text-center transition-all ${
                      isCurrent
                        ? 'bg-[#0A0A0A] text-[#FECD04] ring-2 ring-[#FECD04]'
                        : reached
                          ? 'bg-[#FFF8D6] text-[#0A0A0A]'
                          : 'bg-[#F7F7F5] text-[#687080]'
                    }`}
                  >
                    <p className="font-mono text-xs font-bold">L{lvl.level}</p>
                    <p className="text-[11px] font-medium truncate mt-0.5">{lvl.title}</p>
                    <p className="font-mono text-[10px] opacity-75 tabular-nums">{lvl.minXp}+ XP</p>
                  </div>
                  {idx < GAMIFICATION_LEVELS.length - 1 && (
                    <div
                      className={`h-0.5 w-3 shrink-0 ${
                        myStats.level > lvl.level ? 'bg-[#FECD04]' : 'bg-[#E5E5E2]'
                      }`}
                    />
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Badges & XP Rules */}
      <div className="grid grid-cols-1 xl:grid-cols-[1.5fr_1fr] gap-6">
        <div className="bg-white border border-[#E5E5E2] rounded-2xl p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-display text-base font-semibold text-[#0A0A0A] flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-[#8A6D00]" />
              Achievement Badges
            </h2>
            <div className="inline-flex items-center gap-1 p-0.5 bg-[#F2F2EE] rounded-lg">
              {(['all', 'earned', 'progress'] as const).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => setBadgeFilter(mode)}
                  className={`px-2.5 py-1 text-[11px] font-semibold rounded-md transition-colors ${
                    badgeFilter === mode ? 'bg-[#0A0A0A] text-white' : 'text-[#525866] hover:text-[#0A0A0A]'
                  }`}
                >
                  {mode === 'all' ? 'All' : mode === 'earned' ? `Earned (${earnedBadgesCount})` : 'Locked'}
                </button>
              ))}
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {filteredBadges.map((badge, idx) => (
              <div
                key={badge.id}
                className={`animate-badge-pop p-4 rounded-xl border space-y-2.5 transition-transform duration-150 hover:-translate-y-0.5 ${
                  badge.earned
                    ? 'bg-[#FFFDF0] border-[#FECD04]'
                    : 'bg-[#FAF9F6] border-[#E5E5E2]'
                }`}
                style={{ animationDelay: `${idx * 45}ms` }}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-[#0A0A0A] truncate">{badge.title}</p>
                    <p className="text-xs text-[#687080] mt-0.5">{badge.description}</p>
                  </div>
                  <span
                    className={`font-mono text-[10px] font-semibold shrink-0 ${
                      badge.earned ? 'text-[#15803D]' : 'text-[#687080]'
                    }`}
                  >
                    {badge.earned ? `Earned · ${BADGE_RARITY[badge.id] || 'Badge'}` : `${badge.progress}/${badge.target}`}
                  </span>
                </div>
                <div className="h-1.5 bg-[#E5E5E2] rounded-full overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all duration-500 ${
                      badge.earned ? 'bg-[#15803D] xp-bar-shimmer' : 'bg-[#0A0A0A]'
                    }`}
                    style={{ width: `${Math.round((badge.progress / Math.max(1, badge.target)) * 100)}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="bg-white border border-[#E5E5E2] rounded-2xl p-6 space-y-4">
          <h2 className="font-display text-base font-semibold text-[#0A0A0A] flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-[#8A6D00]" />
            How to Earn XP
          </h2>
          <div className="divide-y divide-[#F2F2EE]">
            {xpRuleRows.map((row) => (
              <div key={row.label} className="py-2.5 flex items-center justify-between gap-2 text-xs">
                <div>
                  <p className="font-medium text-[#0A0A0A]">{row.label}</p>
                  <p className="text-[#687080] tabular-nums">{row.value}</p>
                </div>
                <span className="font-mono font-bold text-[#8A6D00] tabular-nums shrink-0">
                  +{row.xp} XP
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Live Agency Leaderboard */}
      <div className="bg-white border border-[#E5E5E2] rounded-2xl overflow-hidden">
        <div className="px-5 py-4 border-b border-[#E5E5E2] flex items-center justify-between">
          <h2 className="font-display text-base font-semibold text-[#0A0A0A] flex items-center gap-2">
            <Trophy className="w-4 h-4 text-[#8A6D00]" />
            Agency Leaderboard
          </h2>
          <span className="text-xs text-[#687080] tabular-nums">{leaderboard.length} active member(s)</span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[680px]">
            <thead>
              <tr className="bg-[#F7F7F5] border-b border-[#E5E5E2] text-[11px] uppercase tracking-wider text-[#687080]">
                <th className="py-3 px-4 font-semibold">Rank</th>
                <th className="py-3 px-4 font-semibold">Member</th>
                <th className="py-3 px-4 font-semibold">Level</th>
                <th className="py-3 px-4 font-semibold text-right">Activities</th>
                <th className="py-3 px-4 font-semibold text-right">Deals Won</th>
                <th className="py-3 px-4 font-semibold text-right">Projects</th>
                <th className="py-3 px-4 font-semibold text-right">Badges</th>
                <th className="py-3 px-4 font-semibold text-right">Total XP</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F2F2EE] text-sm">
              {leaderboard.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-10 text-center text-sm text-[#687080]">
                    No active employees found yet.
                  </td>
                </tr>
              ) : (
                leaderboard.map((row, idx) => {
                  const isMe = row.uid === currentUserUid;
                  return (
                    <tr
                      key={row.memberId || `${row.uid}-${idx}`}
                      className={`transition-colors ${isMe ? 'bg-[#FFFDF0]' : 'hover:bg-[#FAF9F6]'}`}
                    >
                      <td className="py-3 px-4 font-mono font-bold text-[#0A0A0A] tabular-nums">
                        #{idx + 1}
                      </td>
                      <td className="py-3 px-4">
                        <p className="font-semibold text-[#0A0A0A]">
                          {row.name} {isMe && <span className="text-[11px] text-[#8A6D00]">(You)</span>}
                        </p>
                        <p className="text-xs text-[#687080]">
                          {row.role} · {row.teamLabel}
                        </p>
                      </td>
                      <td className="py-3 px-4 text-xs font-medium text-[#0A0A0A]">
                        L{row.level} · {row.levelTitle}
                      </td>
                      <td className="py-3 px-4 font-mono text-xs text-right tabular-nums">
                        {row.completedActivities}
                      </td>
                      <td className="py-3 px-4 font-mono text-xs text-right tabular-nums">
                        {row.wonDeals}
                      </td>
                      <td className="py-3 px-4 font-mono text-xs text-right tabular-nums">
                        {row.completedProjects}
                      </td>
                      <td className="py-3 px-4 font-mono text-xs text-right tabular-nums">
                        {row.badgesEarned}
                      </td>
                      <td className="py-3 px-4 font-mono text-sm font-bold text-right text-[#0A0A0A] tabular-nums">
                        {row.totalXp.toLocaleString()} XP
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
