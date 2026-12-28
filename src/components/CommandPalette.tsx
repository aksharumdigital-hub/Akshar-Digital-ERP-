import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  Clock,
  LayoutGrid,
  LogIn,
  LogOut,
  Plus,
  Search,
  Star,
  Target,
  UserCircle2,
  UserPlus,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import type { LauncherModuleItem } from './ModuleLauncher';
import { useInteractiveFx } from './InteractiveFxProvider';

interface CommandPaletteProps {
  open: boolean;
  onClose: () => void;
  modules: LauncherModuleItem[];
  pinnedIds: string[];
  recentIds: string[];
  activeModuleId: string;
  isCheckedIn: boolean;
  onSelectModule: (id: string) => void;
  onOpenLauncher: () => void;
  onOpenProfile: () => void;
  onToggleShift: () => void;
  onQuickCreateTask?: () => void;
  onQuickCreateLead?: () => void;
  onQuickCreateOpportunity?: () => void;
}

interface CommandEntry {
  key: string;
  label: string;
  subtitle: string;
  section: string;
  icon: LauncherModuleItem['icon'];
  iconBg: string;
  iconColor: string;
  badge?: string;
  run: () => void;
}

export function CommandPalette({
  open,
  onClose,
  modules,
  pinnedIds,
  recentIds,
  activeModuleId,
  isCheckedIn,
  onSelectModule,
  onOpenLauncher,
  onOpenProfile,
  onToggleShift,
  onQuickCreateTask,
  onQuickCreateLead,
  onQuickCreateOpportunity,
}: CommandPaletteProps) {
  const { soundEnabled, toggleSound, playSound } = useInteractiveFx();
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    setQuery('');
    setActiveIndex(0);
    const timer = window.setTimeout(() => inputRef.current?.focus(), 20);
    return () => window.clearTimeout(timer);
  }, [open]);

  const entries = useMemo<CommandEntry[]>(() => {
    const q = query.trim().toLowerCase();
    const byId = new Map(modules.map((m) => [m.id, m]));
    const pinnedSet = new Set(pinnedIds);

    const makeModEntry = (mod: LauncherModuleItem, section: string, badge?: string): CommandEntry => ({
      key: `${section}-${mod.id}`,
      label: mod.label,
      subtitle: mod.description,
      section,
      icon: mod.icon,
      iconBg: mod.iconBg,
      iconColor: mod.iconColor,
      badge: badge ?? (mod.id === activeModuleId ? 'Open' : undefined),
      run: () => {
        playSound('click');
        onSelectModule(mod.id);
        onClose();
      },
    });

    const allList: CommandEntry[] = [];

    if (!q) {
      for (const id of pinnedIds) {
        const mod = byId.get(id);
        if (mod) allList.push(makeModEntry(mod, 'Pinned', 'Pinned'));
      }
      for (const id of recentIds) {
        if (pinnedSet.has(id)) continue;
        const mod = byId.get(id);
        if (mod) allList.push(makeModEntry(mod, 'Recent', 'Recent'));
      }
    }

    const matchesQuery = (text: string) => !q || text.toLowerCase().includes(q);

    for (const mod of modules) {
      if (
        !q &&
        (pinnedSet.has(mod.id) || recentIds.includes(mod.id))
      ) {
        continue;
      }
      if (matchesQuery(`${mod.label} ${mod.description} ${mod.groupLabel} ${mod.id}`)) {
        allList.push(makeModEntry(mod, 'Modules'));
      }
    }

    const quickActions: CommandEntry[] = [
      {
        key: 'action-launcher',
        label: 'All Modules Hub (3D)',
        subtitle: 'Return to the full module launcher',
        section: 'Quick Actions',
        icon: LayoutGrid,
        iconBg: 'bg-[#FFF8D6]',
        iconColor: 'text-[#8A6D00]',
        run: () => {
          playSound('tab');
          onOpenLauncher();
          onClose();
        },
      },
      {
        key: 'action-shift',
        label: isCheckedIn ? 'Check out of shift' : 'Check in to shift',
        subtitle: isCheckedIn ? 'End your active shift timer' : 'Start tracking attendance today',
        section: 'Quick Actions',
        icon: isCheckedIn ? LogOut : LogIn,
        iconBg: isCheckedIn ? 'bg-[#FEE2E2]' : 'bg-[#DCFCE7]',
        iconColor: isCheckedIn ? 'text-[#B91C1C]' : 'text-[#15803D]',
        run: () => {
          playSound('success');
          onToggleShift();
          onClose();
        },
      },
      {
        key: 'action-profile',
        label: 'My Profile',
        subtitle: 'Account details, payslips, and language',
        section: 'Quick Actions',
        icon: UserCircle2,
        iconBg: 'bg-[#F4F4F1]',
        iconColor: 'text-[#0A0A0A]',
        run: () => {
          playSound('click');
          onOpenProfile();
          onClose();
        },
      },
      ...(onQuickCreateTask
        ? [
            {
              key: 'action-new-task',
              label: 'Create New Task',
              subtitle: 'Assign a task with due date and live check-in timer',
              section: 'Quick Actions',
              icon: Plus,
              iconBg: 'bg-[#E0E7FF]',
              iconColor: 'text-[#312E81]',
              run: () => {
                playSound('click');
                onQuickCreateTask();
                onClose();
              },
            },
          ]
        : []),
      ...(onQuickCreateLead
        ? [
            {
              key: 'action-new-lead',
              label: 'Create New Lead',
              subtitle: 'Capture a new prospect in CRM',
              section: 'Quick Actions',
              icon: UserPlus,
              iconBg: 'bg-[#DBEAFE]',
              iconColor: 'text-[#1E40AF]',
              run: () => {
                playSound('click');
                onQuickCreateLead();
                onClose();
              },
            },
          ]
        : []),
      ...(onQuickCreateOpportunity
        ? [
            {
              key: 'action-new-opp',
              label: 'Create New Opportunity',
              subtitle: 'Add a qualified deal to the CRM pipeline',
              section: 'Quick Actions',
              icon: Target,
              iconBg: 'bg-[#FFF8D6]',
              iconColor: 'text-[#8A6D00]',
              run: () => {
                playSound('click');
                onQuickCreateOpportunity();
                onClose();
              },
            },
          ]
        : []),
      {
        key: 'action-sound',
        label: soundEnabled ? 'Mute sound effects' : 'Enable sound effects',
        subtitle: 'Toggle tactile UI audio cues',
        section: 'Quick Actions',
        icon: soundEnabled ? VolumeX : Volume2,
        iconBg: 'bg-[#F4F4F1]',
        iconColor: 'text-[#525252]',
        run: () => {
          toggleSound();
          onClose();
        },
      },
    ];

    for (const act of quickActions) {
      if (matchesQuery(`${act.label} ${act.subtitle} quick action`)) {
        allList.push(act);
      }
    }

    return allList;
  }, [
    query,
    modules,
    pinnedIds,
    recentIds,
    activeModuleId,
    isCheckedIn,
    soundEnabled,
    onSelectModule,
    onOpenLauncher,
    onOpenProfile,
    onToggleShift,
    onQuickCreateTask,
    onQuickCreateLead,
    onQuickCreateOpportunity,
    toggleSound,
    playSound,
    onClose,
  ]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query]);

  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        setActiveIndex((prev) => (entries.length === 0 ? 0 : (prev + 1) % entries.length));
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setActiveIndex((prev) =>
          entries.length === 0 ? 0 : (prev - 1 + entries.length) % entries.length
        );
      } else if (e.key === 'Enter' && entries[activeIndex]) {
        e.preventDefault();
        entries[activeIndex].run();
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, entries, activeIndex, onClose]);

  if (!open) return null;

  const grouped = new Map<string, { entry: CommandEntry; index: number }[]>();
  entries.forEach((entry, index) => {
    const bucket = grouped.get(entry.section) ?? [];
    bucket.push({ entry, index });
    grouped.set(entry.section, bucket);
  });

  return (
    <div
      className="fixed inset-0 z-50 bg-black/45 flex items-start justify-center pt-[10vh] px-4 no-print"
      role="dialog"
      aria-modal="true"
      aria-label="Command palette"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-xl bg-white border border-[#E5E5E2] rounded-2xl shadow-2xl overflow-hidden animate-badge-pop">
        <div className="flex items-center gap-3 px-4 py-3.5 border-b border-[#E5E5E2]">
          <Search className="w-4 h-4 text-[#687080] shrink-0" aria-hidden="true" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Jump to any module or action..."
            aria-label="Search modules and actions"
            className="flex-1 text-sm text-[#0A0A0A] placeholder:text-[#8C8C8C] focus:outline-none bg-transparent"
          />
          <button
            type="button"
            onClick={onClose}
            aria-label="Close command palette"
            className="p-1 rounded-md text-[#687080] hover:text-[#0A0A0A] hover:bg-[#F7F7F5]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="max-h-[58vh] overflow-y-auto p-2 space-y-2">
          {entries.length === 0 ? (
            <div className="py-10 text-center text-xs text-[#687080]">
              No modules or actions match &ldquo;{query}&rdquo;.
            </div>
          ) : (
            Array.from(grouped.entries()).map(([sectionName, items]) => (
              <div key={sectionName}>
                <p className="px-3 py-1 text-[10px] font-semibold uppercase tracking-wider text-[#687080] flex items-center gap-1.5">
                  {sectionName === 'Pinned' && <Star className="w-3 h-3 text-[#D97706]" />}
                  {sectionName === 'Recent' && <Clock className="w-3 h-3" />}
                  {sectionName}
                </p>
                <div className="space-y-0.5">
                  {items.map(({ entry, index }) => {
                    const Icon = entry.icon;
                    const selected = index === activeIndex;
                    return (
                      <button
                        key={entry.key}
                        type="button"
                        onMouseEnter={() => setActiveIndex(index)}
                        onClick={entry.run}
                        className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-left transition-colors ${
                          selected ? 'bg-[#0A0A0A] text-white' : 'text-[#0A0A0A] hover:bg-[#F7F7F5]'
                        }`}
                      >
                        <span
                          className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                            selected ? 'bg-[#FECD04] text-[#0A0A0A]' : `${entry.iconBg} ${entry.iconColor}`
                          }`}
                        >
                          <Icon className="w-4 h-4" aria-hidden="true" />
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className="text-xs font-semibold truncate">{entry.label}</p>
                          <p
                            className={`text-[11px] truncate ${
                              selected ? 'text-[#A1A1AA]' : 'text-[#687080]'
                            }`}
                          >
                            {entry.subtitle}
                          </p>
                        </div>
                        {entry.badge && (
                          <span
                            className={`text-[10px] font-semibold px-2 py-0.5 rounded shrink-0 ${
                              selected
                                ? 'bg-white/15 text-[#FECD04]'
                                : 'bg-[#F2F2EE] text-[#525866]'
                            }`}
                          >
                            {entry.badge}
                          </span>
                        )}
                        <ArrowRight
                          className={`w-3.5 h-3.5 shrink-0 ${
                            selected ? 'text-[#FECD04]' : 'text-[#A1A1AA]'
                          }`}
                          aria-hidden="true"
                        />
                      </button>
                    );
                  })}
                </div>
              </div>
            ))
          )}
        </div>

        <div className="px-4 py-2.5 border-t border-[#E5E5E2] bg-[#FAF9F7] flex items-center justify-between text-[11px] text-[#687080]">
          <span>Use ↑ ↓ to navigate · Enter to open · Esc to close</span>
          <span className="font-mono font-semibold text-[#0A0A0A]">Ctrl / ⌘ + K</span>
        </div>
      </div>
    </div>
  );
}
