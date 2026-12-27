import { useMemo, useState } from 'react';
import {
  ArrowRight,
  LogIn,
  LogOut,
  Search,
  UserCircle2,
  X,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { AksharLogo } from './AksharLogo';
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

interface ModuleLauncherProps {
  userName: string;
  userRole: string;
  selectedUnit: 'ALL' | BusinessUnit;
  modules: LauncherModuleItem[];
  openShift: TimesheetEntry | null;
  shiftElapsedSeconds: number;
  onSelectModule: (id: string) => void;
  onOpenProfile: () => void;
  onToggleShift: () => void;
  onSignOut: () => void;
  onChangeUnit: (unit: 'ALL' | BusinessUnit) => void;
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
  onSelectModule,
  onOpenProfile,
  onToggleShift,
  onSignOut,
  onChangeUnit,
}: ModuleLauncherProps) {
  const [search, setSearch] = useState('');
  const [activeGroup, setActiveGroup] = useState<string>('ALL');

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

  return (
    <div className="min-h-screen bg-[#F7F7F5] text-[#0A0A0A] flex flex-col">
      {/* Top Bar */}
      <header className="h-16 bg-white/95 backdrop-blur-md border-b border-[#E5E5E2] px-4 sm:px-6 lg:px-10 flex items-center justify-between gap-4 sticky top-0 z-20">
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
            onChange={(e) => onChangeUnit(e.target.value as 'ALL' | BusinessUnit)}
            className="hidden sm:block px-2.5 py-1.5 text-xs font-mono font-semibold text-[#0A0A0A] bg-[#F7F7F5] border border-[#E5E5E2] rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FECD04]/60"
          >
            <option value="ALL">All units</option>
            <option value="ADCA">ADCA</option>
            <option value="SB">SB</option>
            <option value="SBS">SBS</option>
          </select>

          <button
            type="button"
            onClick={onToggleShift}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap min-h-[36px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FECD04] ${
              openShift
                ? 'bg-[#DC2626] text-white hover:bg-[#B91C1C]'
                : 'bg-[#0A0A0A] text-[#FECD04] hover:bg-[#222222]'
            }`}
          >
            {openShift ? (
              <>
                <LogOut className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span className="hidden sm:inline">Check out</span>
                <span className="font-mono tabular-nums text-[11px] sm:text-xs">
                  {formatDurationSeconds(shiftElapsedSeconds)}
                </span>
              </>
            ) : (
              <>
                <LogIn className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>Check in</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={onOpenProfile}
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
            onClick={onSignOut}
            aria-label="Sign out"
            title="Sign out"
            className="inline-flex items-center justify-center w-9 h-9 rounded-md border border-[#E5E5E2] bg-white text-[#525252] hover:text-[#0A0A0A] hover:border-[#0A0A0A] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FECD04]"
          >
            <LogOut className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      </header>

      {/* Main Launcher Canvas */}
      <main className="flex-1 w-full max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-10 py-10 sm:py-14 flex flex-col gap-10">
        {/* Heading + Search */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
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
              {greeting}, {firstName}. Choose a module.
            </h1>
            <p className="text-sm text-[#525866]">
              Select any icon below to open that workspace. You can return here anytime using the
              Apps button in the top bar.
            </p>
          </div>

          <div className="relative w-full md:w-72 shrink-0">
            <Search
              className="w-4 h-4 text-[#687080] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search modules..."
              aria-label="Search modules"
              className="w-full pl-10 pr-9 py-2.5 text-sm bg-white border border-[#E5E5E2] rounded-xl text-[#0A0A0A] placeholder:text-[#8C8C8C] focus-visible:outline-none focus-visible:border-[#0A0A0A] focus-visible:ring-2 focus-visible:ring-[#FECD04]/40 transition-colors"
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch('')}
                aria-label="Clear search"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-[#687080] hover:text-[#0A0A0A]"
              >
                <X className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            )}
          </div>
        </div>

        {/* Category Filter Tabs */}
        {groups.length > 1 && (
          <div className="flex flex-wrap items-center gap-1.5" role="tablist" aria-label="Module groups">
            <button
              type="button"
              role="tab"
              aria-selected={activeGroup === 'ALL'}
              onClick={() => setActiveGroup('ALL')}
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
                  onClick={() => setActiveGroup(group.id)}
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
                setSearch('');
                setActiveGroup('ALL');
              }}
              className="px-4 py-2 text-xs font-semibold bg-[#0A0A0A] text-white rounded-lg hover:bg-[#222222] transition-colors"
            >
              Show all modules
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4 sm:gap-5">
            {filteredModules.map((mod) => {
              const Icon = mod.icon;
              return (
                <button
                  key={mod.id}
                  type="button"
                  onClick={() => onSelectModule(mod.id)}
                  className="group relative bg-white border border-[#E5E5E2] hover:border-[#0A0A0A] rounded-2xl p-5 flex flex-col items-center text-center gap-3.5 transition-all duration-150 hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FECD04] min-h-[164px]"
                >
                  {typeof mod.count === 'number' && mod.count > 0 && (
                    <span className="absolute top-3.5 right-3.5 font-mono text-[11px] font-semibold text-[#525866] group-hover:text-[#0A0A0A] tabular-nums">
                      {mod.count}
                    </span>
                  )}

                  <span
                    className={`w-14 h-14 rounded-2xl flex items-center justify-center transition-transform duration-150 group-hover:scale-105 ${mod.iconBg} ${mod.iconColor}`}
                  >
                    <Icon className="w-7 h-7" strokeWidth={1.9} aria-hidden="true" />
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
                      className="w-3 h-3 transition-transform duration-150 group-hover:translate-x-0.5"
                      aria-hidden="true"
                    />
                  </span>
                </button>
              );
            })}

            {/* Profile Tile */}
            {(activeGroup === 'ALL' || search.trim().toLowerCase().includes('prof')) && (
              <button
                type="button"
                onClick={onOpenProfile}
                className="group relative bg-white border border-[#E5E5E2] hover:border-[#0A0A0A] rounded-2xl p-5 flex flex-col items-center text-center gap-3.5 transition-all duration-150 hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FECD04] min-h-[164px]"
              >
                <span className="w-14 h-14 rounded-2xl flex items-center justify-center transition-transform duration-150 group-hover:scale-105 bg-[#F4F4F1] text-[#0A0A0A]">
                  <UserCircle2 className="w-7 h-7" strokeWidth={1.9} aria-hidden="true" />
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
                    className="w-3 h-3 transition-transform duration-150 group-hover:translate-x-0.5"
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
        <span>Akshar Digital Creative Agency</span>
        <span>{modules.length} modules available for your role</span>
      </footer>
    </div>
  );
}
