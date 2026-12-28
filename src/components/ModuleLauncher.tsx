import { useMemo, useState } from 'react';
import {
  ArrowRight,
  Clock,
  Flame,
  LogIn,
  LogOut,
  Search,
  Star,
  Trophy,
  UserCircle2,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { AksharLogo } from './AksharLogo';
import { CommandConstellation3D } from './three/CommandConstellation3D';
import { useInteractiveFx } from './InteractiveFxProvider';
import type { BusinessUnit, TimesheetEntry } from '../types/crm';
import { formatDurationSeconds } from '../lib/domain';

export interface LauncherModuleItem {
  id: string;
  label: string;
  description: string;
  groupId: string;
  groupLabel: string;
  icon: LucideIcon;
  count?: number;
  iconBg: string;
  iconColor: string;
}

interface ModuleLauncherPulseStats {
  leadCount?: number;
  openTasksCount?: number;
  pendingApprovalsCount?: number;
  unreadAlertsCount?: number;
  atRiskProjectsCount?: number;
}

export interface ModuleLauncherGamification {
  level: number;
  totalXp: number;
  levelProgressPercent: number;
  levelTitle: string;
  attendanceStreak: number;
  badgesEarned: number;
}

interface ModuleLauncherProps {
  userName: string;
  userRole: string;
  selectedUnit: 'ALL' | BusinessUnit;
  modules: LauncherModuleItem[];
  openShift: TimesheetEntry | null;
  shiftElapsedSeconds: number;
  pulseStats?: ModuleLauncherPulseStats;
  gamification?: ModuleLauncherGamification;
  onOpenRewards?: () => void;
  onSelectModule: (id: string) => void;
  onOpenProfile: () => void;
  onToggleShift: () => void;
  onSignOut: () => void;
  onChangeUnit: (unit: 'ALL' | BusinessUnit) => void;
  pinnedIds?: string[];
  recentIds?: string[];
  onTogglePin?: (moduleId: string) => void;
  onOpenCommandPalette?: () => void;
}

function getTimeGreeting(hour: number): string {
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

export function ModuleLauncher({
  userName,
  userRole,
  selectedUnit,
  modules,
  openShift,
  shiftElapsedSeconds,
  pulseStats,
  gamification,
  onOpenRewards,
  onSelectModule,
  onOpenProfile,
  onToggleShift,
  onSignOut,
  onChangeUnit,
  pinnedIds = [],
  recentIds = [],
  onTogglePin,
  onOpenCommandPalette,
}: ModuleLauncherProps) {
  const { soundEnabled, toggleSound, playSound } = useInteractiveFx();
  const [search, setSearch] = useState('');
  const [activeGroup, setActiveGroup] = useState<string>('ALL');
  const [pulseToken, setPulseToken] = useState(0);

  const firstName = (userName || 'Team Member').trim().split(/\s+/)[0];
  const greeting = getTimeGreeting(new Date().getHours());
  const formattedDate = useMemo(() => {
    try {
      return new Intl.DateTimeFormat('en-IN', {
        weekday: 'long',
        day: 'numeric',
        month: 'long',
      }).format(new Date());
    } catch {
      return new Date().toISOString().slice(0, 10);
    }
  }, []);

  const groups = useMemo(() => {
    const map = new Map<string, string>();
    for (const mod of modules) {
      if (!map.has(mod.groupId)) {
        map.set(mod.groupId, mod.groupLabel);
      }
    }
    return Array.from(map.entries()).map(([id, label]) => ({ id, label }));
  }, [modules]);

  const filteredModules = useMemo(() => {
    const q = search.trim().toLowerCase();
    return modules.filter((mod) => {
      if (activeGroup !== 'ALL' && mod.groupId !== activeGroup) return false;
      if (!q) return true;
      return (
        mod.label.toLowerCase().includes(q) ||
        mod.description.toLowerCase().includes(q) ||
        mod.groupLabel.toLowerCase().includes(q)
      );
    });
  }, [modules, search, activeGroup]);

  const constellationNodes = useMemo(
    () =>
      filteredModules.map((mod) => ({
        id: mod.id,
        label: mod.label,
        groupId: mod.groupId,
      })),
    [filteredModules]
  );

  const pinnedSet = useMemo(() => new Set(pinnedIds), [pinnedIds]);

  const pinnedModules = useMemo(() => {
    const byId = new Map(modules.map((m) => [m.id, m]));
    return pinnedIds.map((id) => byId.get(id)).filter((m): m is LauncherModuleItem => Boolean(m));
  }, [modules, pinnedIds]);

  const recentModules = useMemo(() => {
    const byId = new Map(modules.map((m) => [m.id, m]));
    return recentIds
      .filter((id) => !pinnedSet.has(id))
      .map((id) => byId.get(id))
      .filter((m): m is LauncherModuleItem => Boolean(m))
      .slice(0, 5);
  }, [modules, recentIds, pinnedSet]);

  const triggerPulse = () => setPulseToken((prev) => prev + 1);

  return (
    <div className="min-h-screen bg-[#F7F7F5] text-[#0A0A0A] flex flex-col">
      {/* Top Bar (solid white — no backdrop-filter near WebGL) */}
      <header className="h-16 bg-white border-b border-[#E5E5E2] px-4 sm:px-6 lg:px-10 flex items-center justify-between gap-4 sticky top-0 z-20">
        <div className="flex items-center gap-3 min-w-0">
          <AksharLogo variant="light" className="w-[128px] sm:w-[144px] h-[40px] shrink-0" />
        </div>

        <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
          <label htmlFor="launcher-unit-select" className="sr-only">
            Filter business unit
          </label>
          <select
            id="launcher-unit-select"
            value={selectedUnit}
            onChange={(e) => {
              playSound('tab');
              triggerPulse();
              onChangeUnit(e.target.value as 'ALL' | BusinessUnit);
            }}
            className="hidden sm:block px-2.5 py-1.5 text-xs font-mono font-semibold text-[#0A0A0A] bg-[#F7F7F5] border border-[#E5E5E2] rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FECD04]/60"
          >
            <option value="ALL">All units</option>
            <option value="ADCA">ADCA</option>
            <option value="SB">SB</option>
            <option value="SBS">SBS</option>
          </select>

          <button
            type="button"
            onClick={toggleSound}
            aria-label={soundEnabled ? 'Mute sound effects' : 'Enable sound effects'}
            title={soundEnabled ? 'Mute sound effects' : 'Enable sound effects'}
            className="inline-flex items-center justify-center w-9 h-9 rounded-md border border-[#E5E5E2] bg-white text-[#525252] hover:text-[#0A0A0A] hover:border-[#0A0A0A] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FECD04]"
          >
            {soundEnabled ? (
              <Volume2 className="w-4 h-4 fx-icon-anim" aria-hidden="true" />
            ) : (
              <VolumeX className="w-4 h-4" aria-hidden="true" />
            )}
          </button>

          <button
            type="button"
            onClick={() => {
              playSound('success');
              triggerPulse();
              onToggleShift();
            }}
            className={`fx-btn-primary inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap min-h-[36px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FECD04] ${
              openShift
                ? 'bg-[#DC2626] text-white hover:bg-[#B91C1C]'
                : 'bg-[#0A0A0A] text-[#FECD04] hover:bg-[#222222]'
            }`}
          >
            {openShift ? (
              <>
                <LogOut className="w-3.5 h-3.5 shrink-0 fx-icon-anim" aria-hidden="true" />
                <span className="hidden sm:inline">Check out</span>
                <span className="font-mono tabular-nums text-[11px] sm:text-xs">
                  {formatDurationSeconds(shiftElapsedSeconds)}
                </span>
              </>
            ) : (
              <>
                <LogIn className="w-3.5 h-3.5 shrink-0 fx-icon-anim" aria-hidden="true" />
                <span>Check in</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={() => {
              playSound('click');
              onOpenProfile();
            }}
            className="hidden md:inline-flex items-center gap-2 pl-1.5 pr-3 py-1 rounded-md border border-[#E5E5E2] bg-white hover:border-[#0A0A0A] transition-colors min-h-[36px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FECD04]"
            title="Open profile"
          >
            <span className="w-6 h-6 rounded-full bg-[#FECD04] text-[#0A0A0A] text-[11px] font-bold flex items-center justify-center shrink-0">
              {(userName || 'A').slice(0, 1).toUpperCase()}
            </span>
            <span className="text-xs font-semibold text-[#0A0A0A] max-w-[130px] truncate">
              {userName}
            </span>
          </button>

          <button
            type="button"
            onClick={() => {
              playSound('click');
              onSignOut();
            }}
            aria-label="Sign out"
            title="Sign out"
            className="inline-flex items-center justify-center w-9 h-9 rounded-md border border-[#E5E5E2] bg-white text-[#525252] hover:text-[#0A0A0A] hover:border-[#0A0A0A] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FECD04]"
          >
            <LogOut className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      </header>

      {/* Main Launcher Canvas */}
      <main className="flex-1 w-full max-w-[1240px] mx-auto px-4 sm:px-6 lg:px-10 py-8 sm:py-10 flex flex-col gap-8">
        {/* Heading + Search */}
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
          <div className="space-y-2 max-w-xl">
            <p className="text-xs font-medium text-[#666666]">
              <span>{formattedDate}</span>
              <span aria-hidden="true" className="mx-1.5">
                ·
              </span>
              <span>{userRole}</span>
              {selectedUnit !== 'ALL' && (
                <>
                  <span aria-hidden="true" className="mx-1.5">
                    ·
                  </span>
                  <span className="font-mono">{selectedUnit}</span>
                </>
              )}
            </p>
            <h1 className="font-display text-3xl sm:text-4xl font-semibold tracking-tight text-[#0A0A0A] text-balance">
              {greeting}, {firstName}.
            </h1>
            <p className="text-xs sm:text-sm text-[#525866] flex flex-wrap items-center gap-x-2 gap-y-1 tabular-nums">
              {pulseStats && (
                <>
                  <span>
                    <strong className="font-semibold text-[#0A0A0A]">{pulseStats.leadCount ?? 0}</strong> leads
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>
                    <strong className="font-semibold text-[#0A0A0A]">{pulseStats.openTasksCount ?? 0}</strong> open tasks
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>
                    <strong className="font-semibold text-[#0A0A0A]">{pulseStats.pendingApprovalsCount ?? 0}</strong> approvals
                  </span>
                  {(pulseStats.atRiskProjectsCount ?? 0) > 0 && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="text-[#B91C1C] font-semibold">
                        {pulseStats.atRiskProjectsCount} at-risk{' '}
                        {pulseStats.atRiskProjectsCount === 1 ? 'project' : 'projects'}
                      </span>
                    </>
                  )}
                  {(pulseStats.unreadAlertsCount ?? 0) > 0 && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span>
                        <strong className="font-semibold text-[#0A0A0A]">{pulseStats.unreadAlertsCount}</strong> alerts
                      </span>
                    </>
                  )}
                  <span aria-hidden="true">·</span>
                </>
              )}
              <span>{openShift ? 'Checked in' : 'Not checked in'}</span>
            </p>
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 w-full lg:w-auto">
            {gamification && (
              <button
                type="button"
                onClick={() => {
                  playSound('levelup');
                  triggerPulse();
                  onOpenRewards?.();
                }}
                className="fx-tile group bg-[#0A0A0A] text-white border border-[#232326] rounded-xl px-4 py-2.5 flex items-center gap-3.5 text-left min-w-[240px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FECD04]"
                title="Open Rewards & XP"
              >
                <span className="w-10 h-10 rounded-lg bg-[#FECD04] text-[#0A0A0A] flex items-center justify-center shrink-0">
                  <Trophy className="w-5 h-5 fx-icon-anim" strokeWidth={2.1} aria-hidden="true" />
                </span>
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-semibold text-white truncate">
                      Lv.{gamification.level} · {gamification.levelTitle}
                    </span>
                    <span className="font-mono text-[#FECD04] tabular-nums shrink-0">
                      {gamification.totalXp} XP
                    </span>
                  </div>
                  <div className="h-1.5 w-full rounded-full bg-[#242428] overflow-hidden">
                    <div
                      className="h-full rounded-full bg-[#FECD04] xp-bar-shimmer transition-all duration-300"
                      style={{ width: `${Math.max(4, Math.min(100, gamification.levelProgressPercent))}%` }}
                    />
                  </div>
                  <div className="flex items-center gap-3 text-[11px] text-[#A1A1AA] tabular-nums">
                    <span className="inline-flex items-center gap-1">
                      <Flame className="w-3 h-3 text-[#F59E0B]" aria-hidden="true" />
                      {gamification.attendanceStreak}d streak
                    </span>
                    <span>{gamification.badgesEarned} badges</span>
                  </div>
                </div>
              </button>
            )}

            <div className="flex items-center gap-2 shrink-0">
              <div className="relative w-full sm:w-60 shrink-0">
                <Search
                  className="w-4 h-4 text-[#687080] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => {
                    setSearch(e.target.value);
                    triggerPulse();
                  }}
                  placeholder="Search modules..."
                  aria-label="Search modules"
                  className="w-full pl-10 pr-9 py-2.5 text-sm bg-white border border-[#E5E5E2] rounded-xl text-[#0A0A0A] placeholder:text-[#8C8C8C] focus-visible:outline-none focus-visible:border-[#0A0A0A] focus-visible:ring-2 focus-visible:ring-[#FECD04]/40 transition-colors"
                />
                {search && (
                  <button
                    type="button"
                    onClick={() => {
                      playSound('tab');
                      setSearch('');
                      triggerPulse();
                    }}
                    aria-label="Clear search"
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-[#687080] hover:text-[#0A0A0A]"
                  >
                    <X className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                )}
              </div>
              {onOpenCommandPalette && (
                <button
                  type="button"
                  onClick={() => {
                    playSound('tab');
                    onOpenCommandPalette();
                  }}
                  title="Open quick command palette (Ctrl+K / ⌘K)"
                  className="hidden sm:inline-flex items-center gap-1 px-3 py-2.5 text-xs font-mono font-semibold bg-white border border-[#E5E5E2] hover:border-[#0A0A0A] text-[#0A0A0A] rounded-xl transition-colors whitespace-nowrap"
                >
                  ⌘K
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Interactive 3D Command Constellation */}
        <CommandConstellation3D
          nodes={constellationNodes}
          level={gamification?.level ?? 1}
          xpPercent={gamification?.levelProgressPercent ?? 12}
          pulseToken={pulseToken}
          onSelectNode={(id) => {
            playSound('success');
            onSelectModule(id);
          }}
        />

        {/* Pinned Favorites & Recent Apps */}
        {(pinnedModules.length > 0 || recentModules.length > 0) && !search.trim() && activeGroup === 'ALL' && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {pinnedModules.length > 0 && (
              <section className="bg-white border border-[#E5E5E2] rounded-2xl p-4 space-y-3" aria-label="Pinned favorites">
                <div className="flex items-center justify-between">
                  <h2 className="text-xs font-semibold uppercase tracking-wider text-[#0A0A0A] flex items-center gap-1.5">
                    <Star className="w-3.5 h-3.5 text-[#D97706] fill-[#FECD04]" aria-hidden="true" />
                    Pinned Favorites
                  </h2>
                  <span className="text-[11px] font-mono text-[#687080] tabular-nums">{pinnedModules.length}/6</span>
                </div>
                <div className="flex flex-wrap gap-2">
                  {pinnedModules.map((mod) => {
                    const Icon = mod.icon;
                    return (
                      <div
                        key={`fav-${mod.id}`}
                        className="inline-flex items-center gap-1.5 pl-1.5 pr-1 py-1 rounded-xl border border-[#E5E5E2] bg-[#FAF9F7] hover:border-[#0A0A0A] transition-colors"
                      >
                        <button
                          type="button"
                          onClick={() => {
                            playSound('click');
                            onSelectModule(mod.id);
                          }}
                          className="inline-flex items-center gap-2 pr-1 text-xs font-semibold text-[#0A0A0A]"
                        >
                          <span className={`w-6 h-6 rounded-lg flex items-center justify-center ${mod.iconBg} ${mod.iconColor}`}>
                            <Icon className="w-3.5 h-3.5" aria-hidden="true" />
                          </span>
                          <span>{mod.label}</span>
                        </button>
                        {onTogglePin && (
                          <button
                            type="button"
                            onClick={() => {
                              playSound('tab');
                              onTogglePin(mod.id);
                            }}
                            aria-label={`Unpin ${mod.label}`}
                            title={`Unpin ${mod.label}`}
                            className="p-1 text-[#D97706] hover:text-[#0A0A0A] rounded"
                          >
                            <X className="w-3 h-3" aria-hidden="true" />
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              </section>
            )}

            {recentModules.length > 0 && (
              <section className={`bg-white border border-[#E5E5E2] rounded-2xl p-4 space-y-3 ${pinnedModules.length === 0 ? 'lg:col-span-2' : ''}`} aria-label="Recent apps">
                <h2 className="text-xs font-semibold uppercase tracking-wider text-[#687080] flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                  Recent Apps
                </h2>
                <div className="flex flex-wrap gap-2">
                  {recentModules.map((mod) => {
                    const Icon = mod.icon;
                    return (
                      <button
                        key={`rec-${mod.id}`}
                        type="button"
                        onClick={() => {
                          playSound('click');
                          onSelectModule(mod.id);
                        }}
                        className="inline-flex items-center gap-2 pl-1.5 pr-3 py-1 rounded-xl border border-[#E5E5E2] bg-white hover:border-[#0A0A0A] hover:bg-[#FFFBEB] text-xs font-semibold text-[#0A0A0A] transition-colors"
                      >
                        <span className={`w-6 h-6 rounded-lg flex items-center justify-center ${mod.iconBg} ${mod.iconColor}`}>
                          <Icon className="w-3.5 h-3.5" aria-hidden="true" />
                        </span>
                        <span>{mod.label}</span>
                      </button>
                    );
                  })}
                </div>
              </section>
            )}
          </div>
        )}

        {/* Category Filter Tabs */}
        {groups.length > 1 && (
          <div className="flex flex-wrap items-center gap-1.5" role="tablist" aria-label="Module groups">
            <button
              type="button"
              role="tab"
              aria-selected={activeGroup === 'ALL'}
              onClick={() => {
                playSound('tab');
                setActiveGroup('ALL');
                triggerPulse();
              }}
              className={`px-3.5 py-2 text-xs font-semibold rounded-lg transition-colors min-h-[36px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FECD04] ${
                activeGroup === 'ALL'
                  ? 'bg-[#0A0A0A] text-[#FECD04]'
                  : 'bg-white text-[#525866] border border-[#E5E5E2] hover:text-[#0A0A0A] hover:border-[#0A0A0A]'
              }`}
            >
              All apps
              <span className="ml-1.5 font-mono opacity-75 tabular-nums">{modules.length}</span>
            </button>
            {groups.map((group) => {
              const active = activeGroup === group.id;
              return (
                <button
                  key={group.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => {
                    playSound('tab');
                    setActiveGroup(group.id);
                    triggerPulse();
                  }}
                  className={`px-3.5 py-2 text-xs font-semibold rounded-lg transition-colors min-h-[36px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FECD04] ${
                    active
                      ? 'bg-[#0A0A0A] text-[#FECD04]'
                      : 'bg-white text-[#525866] border border-[#E5E5E2] hover:text-[#0A0A0A] hover:border-[#0A0A0A]'
                  }`}
                >
                  {group.label}
                </button>
              );
            })}
          </div>
        )}

        {/* App Icon Grid */}
        {filteredModules.length === 0 ? (
          <div className="py-16 text-center space-y-3 border-t border-[#E5E5E2]">
            <p className="text-sm font-medium text-[#0A0A0A]">No modules match &ldquo;{search}&rdquo;.</p>
            <button
              type="button"
              onClick={() => {
                playSound('tab');
                setSearch('');
                setActiveGroup('ALL');
                triggerPulse();
              }}
              className="fx-btn-primary px-4 py-2 text-xs font-semibold bg-[#0A0A0A] text-white rounded-lg hover:bg-[#222222] transition-colors"
            >
              Show all modules
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4 sm:gap-5">
            {filteredModules.map((mod) => {
              const Icon = mod.icon;
              const isPinned = pinnedSet.has(mod.id);
              return (
                <div
                  key={mod.id}
                  className="fx-tile group relative bg-white border border-[#E5E5E2] hover:border-[#0A0A0A] rounded-2xl flex flex-col min-h-[164px]"
                >
                  {onTogglePin && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        playSound('tab');
                        onTogglePin(mod.id);
                      }}
                      aria-label={isPinned ? `Unpin ${mod.label}` : `Pin ${mod.label}`}
                      title={isPinned ? 'Unpin favorite' : 'Pin to favorites'}
                      className={`absolute top-2.5 left-2.5 z-10 p-1.5 rounded-lg transition-all ${
                        isPinned
                          ? 'text-[#D97706] opacity-100'
                          : 'text-[#A1A1AA] opacity-0 group-hover:opacity-100 hover:text-[#0A0A0A]'
                      }`}
                    >
                      <Star className={`w-3.5 h-3.5 ${isPinned ? 'fill-[#FECD04]' : ''}`} aria-hidden="true" />
                    </button>
                  )}
                  {typeof mod.count === 'number' && mod.count > 0 && (
                    <span className="absolute top-3.5 right-3.5 font-mono text-[11px] font-semibold text-[#525866] group-hover:text-[#0A0A0A] tabular-nums pointer-events-none">
                      {mod.count}
                    </span>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      playSound('click');
                      onSelectModule(mod.id);
                    }}
                    className="flex-1 p-5 flex flex-col items-center text-center gap-3.5 rounded-2xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FECD04]"
                  >
                    <span
                      className={`w-14 h-14 rounded-2xl flex items-center justify-center transition-transform duration-150 group-hover:scale-110 ${mod.iconBg} ${mod.iconColor}`}
                    >
                      <Icon className="w-7 h-7 fx-icon-anim" strokeWidth={1.9} aria-hidden="true" />
                    </span>

                    <div className="space-y-1 min-w-0 w-full">
                      <p className="text-sm font-semibold text-[#0A0A0A] truncate">{mod.label}</p>
                      <p className="text-xs text-[#687080] leading-snug line-clamp-2">
                        {mod.description}
                      </p>
                    </div>

                    <span className="mt-auto inline-flex items-center gap-1 text-[11px] font-medium text-[#687080] group-hover:text-[#0A0A0A] transition-colors">
                      Open
                      <ArrowRight
                        className="w-3 h-3 transition-transform duration-150 group-hover:translate-x-1"
                        aria-hidden="true"
                      />
                    </span>
                  </button>
                </div>
              );
            })}

            {/* Profile Tile */}
            {(activeGroup === 'ALL' || search.trim().toLowerCase().includes('prof')) && (
              <button
                type="button"
                onClick={() => {
                  playSound('click');
                  onOpenProfile();
                }}
                className="fx-tile group relative bg-white border border-[#E5E5E2] hover:border-[#0A0A0A] rounded-2xl p-5 flex flex-col items-center text-center gap-3.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FECD04] min-h-[164px]"
              >
                <span className="w-14 h-14 rounded-2xl flex items-center justify-center transition-transform duration-150 group-hover:scale-110 bg-[#F4F4F1] text-[#0A0A0A]">
                  <UserCircle2 className="w-7 h-7 fx-icon-anim" strokeWidth={1.9} aria-hidden="true" />
                </span>
                <div className="space-y-1 min-w-0 w-full">
                  <p className="text-sm font-semibold text-[#0A0A0A] truncate">My Profile</p>
                  <p className="text-xs text-[#687080] leading-snug line-clamp-2">
                    Account details, payslips &amp; language
                  </p>
                </div>
                <span className="mt-auto inline-flex items-center gap-1 text-[11px] font-medium text-[#687080] group-hover:text-[#0A0A0A] transition-colors">
                  Open
                  <ArrowRight
                    className="w-3 h-3 transition-transform duration-150 group-hover:translate-x-1"
                    aria-hidden="true"
                  />
                </span>
              </button>
            )}
          </div>
        )}
      </main>

      {/* Quiet Footer */}
      <footer className="border-t border-[#E5E5E2] bg-white px-4 sm:px-6 lg:px-10 py-4 text-xs text-[#687080] flex flex-wrap items-center justify-between gap-2">
        <span>Akshar Group of Companies · Unified Operations Suite</span>
        <span>{modules.length} modules available for your role</span>
      </footer>
    </div>
  );
}
