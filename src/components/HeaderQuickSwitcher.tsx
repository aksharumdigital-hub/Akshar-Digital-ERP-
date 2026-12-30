import { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronDown, Clock, LayoutGrid, Search, Star } from 'lucide-react';
import type { LauncherModuleItem } from './ModuleLauncher';
import { useInteractiveFx } from './InteractiveFxProvider';

interface HeaderQuickSwitcherProps {
  modules: LauncherModuleItem[];
  pinnedIds: string[];
  recentIds: string[];
  activeModuleId: string;
  onSelectModule: (id: string) => void;
  onOpenLauncher: () => void;
  onOpenCommandPalette: () => void;
}

export function HeaderQuickSwitcher({
  modules,
  pinnedIds,
  recentIds,
  activeModuleId,
  onSelectModule,
  onOpenLauncher,
  onOpenCommandPalette,
}: HeaderQuickSwitcherProps) {
  const { playSound } = useInteractiveFx();
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onOutside = (e: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onOutside);
    document.addEventListener('keydown', onEsc);
    return () => {
      document.removeEventListener('mousedown', onOutside);
      document.removeEventListener('keydown', onEsc);
    };
  }, [open]);

  const activeMod = useMemo(
    () => modules.find((m) => m.id === activeModuleId) ?? null,
    [modules, activeModuleId]
  );

  const pinnedModules = useMemo(() => {
    const byId = new Map(modules.map((m) => [m.id, m]));
    return pinnedIds.map((id) => byId.get(id)).filter((m): m is LauncherModuleItem => Boolean(m));
  }, [modules, pinnedIds]);

  const recentModules = useMemo(() => {
    const byId = new Map(modules.map((m) => [m.id, m]));
    const pinnedSet = new Set(pinnedIds);
    return recentIds
      .filter((id) => !pinnedSet.has(id))
      .map((id) => byId.get(id))
      .filter((m): m is LauncherModuleItem => Boolean(m))
      .slice(0, 4);
  }, [modules, pinnedIds, recentIds]);

  const groupedModules = useMemo(() => {
    const map = new Map<string, { label: string; items: LauncherModuleItem[] }>();
    for (const mod of modules) {
      const existing = map.get(mod.groupId);
      if (existing) existing.items.push(mod);
      else map.set(mod.groupId, { label: mod.groupLabel, items: [mod] });
    }
    return Array.from(map.values());
  }, [modules]);

  const handleSelect = (id: string) => {
    playSound('click');
    setOpen(false);
    onSelectModule(id);
  };

  return (
    <div ref={rootRef} className="relative flex items-center gap-1.5 min-w-0">
      <button
        type="button"
        onClick={() => {
          playSound('tab');
          setOpen((prev) => !prev);
        }}
        aria-haspopup="menu"
        aria-expanded={open}
        className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold text-[#0A0A0A] bg-[#F7F7F5] border border-[#E5E5E2] hover:border-[#0A0A0A] hover:bg-white rounded-md transition-colors whitespace-nowrap min-w-0 max-w-[190px] sm:max-w-[230px]"
      >
        <LayoutGrid className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        <span className="truncate">{activeMod ? activeMod.label : 'Switch App'}</span>
        <ChevronDown
          className={`w-3.5 h-3.5 shrink-0 text-[#687080] transition-transform ${open ? 'rotate-180' : ''}`}
          aria-hidden="true"
        />
      </button>

      <button
        type="button"
        onClick={() => {
          playSound('tab');
          onOpenCommandPalette();
        }}
        title="Quick search (Ctrl+K / ⌘K)"
        aria-label="Open command palette"
        className="hidden md:inline-flex items-center gap-1.5 px-2.5 py-1.5 text-[11px] font-medium text-[#687080] bg-[#F7F7F5] border border-[#E5E5E2] hover:border-[#0A0A0A] hover:text-[#0A0A0A] rounded-md transition-colors whitespace-nowrap shrink-0"
      >
        <Search className="w-3.5 h-3.5" aria-hidden="true" />
        <span>Jump…</span>
        <kbd className="font-mono text-[10px] px-1 py-0.5 rounded bg-white border border-[#E5E5E2] text-[#525866]">
          ⌘K
        </kbd>
      </button>

      {open && (
        <div
          role="menu"
          className="absolute left-0 top-full mt-2 w-[300px] sm:w-[340px] max-h-[72vh] overflow-y-auto bg-white border border-[#E5E5E2] rounded-xl shadow-2xl p-2 z-50 animate-popout-down"
        >
          <div className="flex items-center gap-1.5 pb-2 mb-2 border-b border-[#ECECE8]">
            <button
              type="button"
              onClick={() => {
                playSound('tab');
                setOpen(false);
                onOpenLauncher();
              }}
              className="flex-1 inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold rounded-lg bg-[#0A0A0A] text-[#FECD04] hover:bg-[#222222]"
            >
              <LayoutGrid className="w-3.5 h-3.5" aria-hidden="true" />
              All Apps
            </button>
            <button
              type="button"
              onClick={() => {
                playSound('tab');
                setOpen(false);
                onOpenCommandPalette();
              }}
              className="flex-1 inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold rounded-lg bg-[#F7F7F5] border border-[#E5E5E2] text-[#0A0A0A] hover:border-[#0A0A0A]"
            >
              <Search className="w-3.5 h-3.5" aria-hidden="true" />
              Search (⌘K)
            </button>
          </div>

          {pinnedModules.length > 0 && (
            <div className="mb-2">
              <p className="px-2 py-1 text-[10px] font-semibold uppercase tracking-wider text-[#687080] flex items-center gap-1">
                <Star className="w-3 h-3 text-[#D97706]" aria-hidden="true" />
                Pinned
              </p>
              <div className="grid grid-cols-2 gap-1">
                {pinnedModules.map((mod) => {
                  const Icon = mod.icon;
                  const active = mod.id === activeModuleId;
                  return (
                    <button
                      key={`pin-${mod.id}`}
                      type="button"
                      role="menuitem"
                      onClick={() => handleSelect(mod.id)}
                      className={`flex items-center gap-2 px-2 py-1.5 rounded-lg text-left text-xs font-medium transition-colors ${
                        active
                          ? 'bg-[#FFFBEB] text-[#0A0A0A] border border-[#FECD04]'
                          : 'hover:bg-[#F7F7F5] text-[#0A0A0A] border border-transparent'
                      }`}
                    >
                      <span className={`w-6 h-6 rounded-md flex items-center justify-center shrink-0 ${mod.iconBg} ${mod.iconColor}`}>
                        <Icon className="w-3.5 h-3.5" aria-hidden="true" />
                      </span>
                      <span className="truncate">{mod.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {recentModules.length > 0 && (
            <div className="mb-2">
              <p className="px-2 py-1 text-[10px] font-semibold uppercase tracking-wider text-[#687080] flex items-center gap-1">
                <Clock className="w-3 h-3" aria-hidden="true" />
                Recent
              </p>
              <div className="grid grid-cols-2 gap-1">
                {recentModules.map((mod) => {
                  const Icon = mod.icon;
                  const active = mod.id === activeModuleId;
                  return (
                    <button
                      key={`rec-${mod.id}`}
                      type="button"
                      role="menuitem"
                      onClick={() => handleSelect(mod.id)}
                      className={`flex items-center gap-2 px-2 py-1.5 rounded-lg text-left text-xs font-medium transition-colors ${
                        active
                          ? 'bg-[#FFFBEB] text-[#0A0A0A] border border-[#FECD04]'
                          : 'hover:bg-[#F7F7F5] text-[#0A0A0A] border border-transparent'
                      }`}
                    >
                      <span className={`w-6 h-6 rounded-md flex items-center justify-center shrink-0 ${mod.iconBg} ${mod.iconColor}`}>
                        <Icon className="w-3.5 h-3.5" aria-hidden="true" />
                      </span>
                      <span className="truncate">{mod.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <div className="space-y-2 border-t border-[#ECECE8] pt-2">
            {groupedModules.map((group) => (
              <div key={group.label}>
                <p className="px-2 py-1 text-[10px] font-semibold uppercase tracking-wider text-[#687080]">
                  {group.label}
                </p>
                <div className="space-y-0.5">
                  {group.items.map((mod) => {
                    const Icon = mod.icon;
                    const active = mod.id === activeModuleId;
                    return (
                      <button
                        key={mod.id}
                        type="button"
                        role="menuitem"
                        onClick={() => handleSelect(mod.id)}
                        className={`w-full flex items-center justify-between gap-2 px-2 py-1.5 rounded-lg text-left text-xs transition-colors ${
                          active
                            ? 'bg-[#0A0A0A] text-[#FECD04] font-semibold'
                            : 'text-[#0A0A0A] hover:bg-[#F7F7F5]'
                        }`}
                      >
                        <span className="flex items-center gap-2 min-w-0">
                          <span
                            className={`w-6 h-6 rounded-md flex items-center justify-center shrink-0 ${
                              active ? 'bg-[#FECD04] text-[#0A0A0A]' : `${mod.iconBg} ${mod.iconColor}`
                            }`}
                          >
                            <Icon className="w-3.5 h-3.5" aria-hidden="true" />
                          </span>
                          <span className="truncate">{mod.label}</span>
                        </span>
                        {typeof mod.count === 'number' && mod.count > 0 && (
                          <span className={`font-mono text-[10px] tabular-nums shrink-0 ${active ? 'text-[#FECD04]' : 'text-[#687080]'}`}>
                            {mod.count}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
