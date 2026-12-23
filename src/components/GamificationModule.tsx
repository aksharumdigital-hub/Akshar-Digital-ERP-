import { useMemo } from 'react';
import { Award, Flame, ShieldCheck, Sparkles, Trophy, Zap } from 'lucide-react';
import {
  calculateAgencyLeaderboard,
  calculateUserGamificationStats,
  GAMIFICATION_LEVELS,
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
}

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
}: GamificationModuleProps) {
  const todayIso = new Date().toISOString().slice(0, 10);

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

  const earnedBadgesCount = myStats.badges.filter((b) => b.earned).length;
  const myRank = leaderboard.findIndex((r) => r.uid === currentUserUid) + 1;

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
      <div>
        <h1 className="font-display text-2xl font-semibold tracking-tight text-[#0A0A0A]">
          Rewards, XP &amp; Leaderboard
        </h1>
        <p className="mt-1 text-sm text-[#687080]">
          Live agency gamification powered directly by check-ins, completed activities, timer hours, won deals, projects, approvals, and discussions.
        </p>
      </div>

      {/* Hero XP Card */}
      <div className="bg-[#0A0A0A] text-white rounded-xl p-6 grid grid-cols-1 lg:grid-cols-[1.5fr_1fr] gap-6 items-center">
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-bold bg-[#FECD04] text-[#0A0A0A] rounded">
              <Zap className="w-3.5 h-3.5" />
              LEVEL {myStats.level}
            </span>
            <span className="text-sm font-semibold text-[#FECD04]">{myStats.levelTitle}</span>
            {myRank > 0 && (
              <span className="text-xs text-[#A3A3A3] font-mono">
                Rank #{myRank} of {leaderboard.length}
              </span>
            )}
          </div>

          <div>
            <p className="font-mono text-4xl font-bold tracking-tight tabular-nums">
              {myStats.totalXp.toLocaleString()} <span className="text-lg text-[#A3A3A3]">XP</span>
            </p>
            <p className="text-xs text-[#A3A3A3] mt-1">
              {myStats.nextLevelXp
                ? `${Math.max(0, myStats.nextLevelXp - myStats.totalXp).toLocaleString()} XP to Level ${myStats.level + 1}`
                : 'Max rank reached — Akshar Legend!'}
            </p>
          </div>

          <div className="space-y-1.5">
            <div className="h-3 bg-[#1F1F1F] rounded-full overflow-hidden">
              <div
                className="h-full bg-[#FECD04] rounded-full transition-all"
                style={{ width: `${myStats.levelProgressPercent}%` }}
              />
            </div>
            <div className="flex justify-between text-[11px] font-mono text-[#8C8C8C]">
              <span>{myStats.levelProgressPercent}% progress</span>
              <span>{myStats.nextLevelXp ? `Goal: ${myStats.nextLevelXp} XP` : 'MAX'}</span>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-3">
          <div className="bg-[#161616] border border-[#262626] rounded-lg p-3.5 text-center">
            <Flame className="w-5 h-5 text-[#FECD04] mx-auto mb-1" />
            <p className="font-mono text-xl font-bold tabular-nums">{myStats.attendanceStreak}</p>
            <p className="text-[11px] text-[#A3A3A3]">Day streak</p>
          </div>
          <div className="bg-[#161616] border border-[#262626] rounded-lg p-3.5 text-center">
            <Award className="w-5 h-5 text-[#FECD04] mx-auto mb-1" />
            <p className="font-mono text-xl font-bold tabular-nums">
              {earnedBadgesCount}/{myStats.badges.length}
            </p>
            <p className="text-[11px] text-[#A3A3A3]">Badges</p>
          </div>
          <div className="bg-[#161616] border border-[#262626] rounded-lg p-3.5 text-center">
            <Trophy className="w-5 h-5 text-[#FECD04] mx-auto mb-1" />
            <p className="font-mono text-xl font-bold tabular-nums">{myStats.breakdown.wonDeals}</p>
            <p className="text-[11px] text-[#A3A3A3]">Deals won</p>
          </div>
        </div>
      </div>

      {/* Badges & XP Rules */}
      <div className="grid grid-cols-1 xl:grid-cols-[1.5fr_1fr] gap-6">
        <div className="bg-white border border-[#E5E5E2] rounded-xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-base font-semibold text-[#0A0A0A] flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-[#8A6D00]" />
              Achievement Badges
            </h2>
            <span className="font-mono text-xs text-[#687080]">
              {earnedBadgesCount} unlocked
            </span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {myStats.badges.map((badge) => (
              <div
                key={badge.id}
                className={`p-3.5 rounded-lg border space-y-2 ${
                  badge.earned
                    ? 'bg-[#FFFDF0] border-[#FECD04]'
                    : 'bg-[#FAF9F6] border-[#E5E5E2] opacity-80'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-sm font-semibold text-[#0A0A0A]">{badge.title}</p>
                    <p className="text-xs text-[#687080] mt-0.5">{badge.description}</p>
                  </div>
                  {badge.earned ? (
                    <span className="text-[10px] font-bold bg-[#FECD04] text-[#0A0A0A] px-2 py-0.5 rounded shrink-0">
                      EARNED
                    </span>
                  ) : (
                    <span className="font-mono text-[10px] text-[#687080] shrink-0">
                      {badge.progress}/{badge.target}
                    </span>
                  )}
                </div>
                <div className="h-1.5 bg-[#E5E5E2] rounded-full overflow-hidden">
                  <div
                    className={`h-full rounded-full ${badge.earned ? 'bg-[#15803D]' : 'bg-[#0A0A0A]'}`}
                    style={{ width: `${Math.round((badge.progress / Math.max(1, badge.target)) * 100)}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="bg-white border border-[#E5E5E2] rounded-xl p-5 space-y-4">
          <h2 className="font-display text-base font-semibold text-[#0A0A0A] flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-[#8A6D00]" />
            How to Earn XP
          </h2>
          <div className="divide-y divide-[#F2F2EE]">
            {xpRuleRows.map((row) => (
              <div key={row.label} className="py-2.5 flex items-center justify-between gap-2 text-xs">
                <div>
                  <p className="font-medium text-[#0A0A0A]">{row.label}</p>
                  <p className="text-[#687080]">{row.value}</p>
                </div>
                <span className="font-mono font-bold text-[#0A0A0A] bg-[#FFF8D6] border border-[#FECD04]/60 px-2 py-0.5 rounded shrink-0">
                  +{row.xp} XP
                </span>
              </div>
            ))}
          </div>
          <div className="pt-2 border-t border-[#E5E5E2]">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-[#687080] mb-2">
              Level Ladder
            </p>
            <div className="flex flex-wrap gap-1.5">
              {GAMIFICATION_LEVELS.map((lvl) => (
                <span
                  key={lvl.level}
                  className={`text-[10px] font-mono px-2 py-0.5 rounded ${
                    myStats.level >= lvl.level
                      ? 'bg-[#0A0A0A] text-[#FECD04]'
                      : 'bg-[#F2F2EE] text-[#687080]'
                  }`}
                >
                  L{lvl.level} {lvl.minXp}+
                </span>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Live Agency Leaderboard */}
      <div className="bg-white border border-[#E5E5E2] rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-[#E5E5E2] flex items-center justify-between">
          <h2 className="font-display text-base font-semibold text-[#0A0A0A] flex items-center gap-2">
            <Trophy className="w-4 h-4 text-[#8A6D00]" />
            Agency Leaderboard
          </h2>
          <span className="text-xs text-[#687080]">{leaderboard.length} active member(s)</span>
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
                      className={isMe ? 'bg-[#FFFDF0]' : 'hover:bg-[#FAF9F6]'}
                    >
                      <td className="py-3 px-4 font-mono font-bold text-[#0A0A0A]">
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
                      <td className="py-3 px-4">
                        <span className="inline-block text-[11px] font-semibold bg-[#0A0A0A] text-[#FECD04] px-2 py-0.5 rounded">
                          L{row.level} · {row.levelTitle}
                        </span>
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
