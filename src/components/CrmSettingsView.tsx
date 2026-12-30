import { useMemo, useState, type FormEvent } from 'react';
import {
  Check,
  ListChecks,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  Tag,
  Trash2,
  X,
} from 'lucide-react';
import {
  cloneDefaultActivityConfig,
  createActivityTitle,
  createActivityType,
  deleteActivityTitle,
  deleteActivityType,
  MAX_ACTIVITY_TITLE_LABEL_LEN,
  MAX_ACTIVITY_TITLES,
  MAX_ACTIVITY_TYPE_LABEL_LEN,
  MAX_ACTIVITY_TYPES,
  resolveActivityTypeLabel,
  updateActivityTitle,
  updateActivityType,
  type ActivityTitleConfig,
  type ActivityTypeConfig,
  type CrmActivityConfig,
} from '../lib/activityConfig';
import type { ConfirmDialogState } from './ConfirmModal';
import type { LeadActivityItem } from '../types/crm';

interface CrmSettingsViewProps {
  config: CrmActivityConfig;
  activities: LeadActivityItem[];
  saving?: boolean;
  onSaveConfig: (next: CrmActivityConfig, message: string) => Promise<void>;
  onRequestConfirm: (dialog: ConfirmDialogState) => void;
}

type SettingsTab = 'titles' | 'types';

export function CrmSettingsView({
  config,
  activities,
  saving = false,
  onSaveConfig,
  onRequestConfirm,
}: CrmSettingsViewProps) {
  const [activeTab, setActiveTab] = useState<SettingsTab>('titles');
  const [search, setSearch] = useState('');

  // Create form state — Types
  const [newTypeLabel, setNewTypeLabel] = useState('');
  const [typeFormError, setTypeFormError] = useState<string | null>(null);

  // Edit state — Types
  const [editingTypeId, setEditingTypeId] = useState<string | null>(null);
  const [editingTypeLabel, setEditingTypeLabel] = useState('');
  const [editingTypeError, setEditingTypeError] = useState<string | null>(null);

  // Create form state — Titles
  const [newTitleLabel, setNewTitleLabel] = useState('');
  const [newTitleTypeId, setNewTitleTypeId] = useState(config.types[0]?.id ?? 'call');
  const [titleFormError, setTitleFormError] = useState<string | null>(null);

  // Edit state — Titles
  const [editingTitleId, setEditingTitleId] = useState<string | null>(null);
  const [editingTitleLabel, setEditingTitleLabel] = useState('');
  const [editingTitleTypeId, setEditingTitleTypeId] = useState(config.types[0]?.id ?? 'call');
  const [editingTitleError, setEditingTitleError] = useState<string | null>(null);

  // Usage counts computed from live CRM activities
  const typeUsageMap = useMemo(() => {
    const map = new Map<string, number>();
    for (const a of activities) {
      const id = (a.activityType || '').trim();
      if (!id) continue;
      map.set(id, (map.get(id) ?? 0) + 1);
    }
    return map;
  }, [activities]);

  const titleUsageMap = useMemo(() => {
    const map = new Map<string, number>();
    for (const a of activities) {
      const key = (a.title || '').replace(/\s+/g, ' ').trim().toLowerCase();
      if (!key) continue;
      map.set(key, (map.get(key) ?? 0) + 1);
    }
    return map;
  }, [activities]);

  const linkedTitleCountByType = useMemo(() => {
    const map = new Map<string, number>();
    for (const t of config.titles) {
      map.set(t.defaultTypeId, (map.get(t.defaultTypeId) ?? 0) + 1);
    }
    return map;
  }, [config.titles]);

  const filteredTypes = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return config.types;
    return config.types.filter(
      (t) => t.label.toLowerCase().includes(q) || t.id.toLowerCase().includes(q)
    );
  }, [config.types, search]);

  const filteredTitles = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return config.titles;
    return config.titles.filter((t) => {
      const typeLabel = resolveActivityTypeLabel(t.defaultTypeId, config.types).toLowerCase();
      return (
        t.label.toLowerCase().includes(q) ||
        t.id.toLowerCase().includes(q) ||
        typeLabel.includes(q)
      );
    });
  }, [config.titles, config.types, search]);

  const effectiveNewTitleTypeId = config.types.some((t) => t.id === newTitleTypeId)
    ? newTitleTypeId
    : (config.types[0]?.id ?? 'call');

  // --- Type CRUD Handlers ---
  const handleAddType = async (e: FormEvent) => {
    e.preventDefault();
    setTypeFormError(null);
    const result = createActivityType(config, newTypeLabel);
    if (!result.ok) {
      setTypeFormError(result.error);
      return;
    }
    try {
      await onSaveConfig(result.config, `Added activity type "${newTypeLabel.trim()}".`);
      setNewTypeLabel('');
    } catch (err) {
      setTypeFormError(err instanceof Error ? err.message : 'Unable to save activity type.');
    }
  };

  const startEditType = (item: ActivityTypeConfig) => {
    setEditingTypeId(item.id);
    setEditingTypeLabel(item.label);
    setEditingTypeError(null);
  };

  const handleSaveEditType = async (typeId: string) => {
    setEditingTypeError(null);
    const result = updateActivityType(config, typeId, editingTypeLabel);
    if (!result.ok) {
      setEditingTypeError(result.error);
      return;
    }
    try {
      await onSaveConfig(result.config, `Updated activity type "${editingTypeLabel.trim()}".`);
      setEditingTypeId(null);
      setEditingTypeLabel('');
    } catch (err) {
      setEditingTypeError(err instanceof Error ? err.message : 'Unable to update activity type.');
    }
  };

  const handleRequestDeleteType = (item: ActivityTypeConfig) => {
    if (config.types.length <= 1) {
      setTypeFormError('At least one activity type is required.');
      return;
    }
    const usedActivities = typeUsageMap.get(item.id) ?? 0;
    const linkedTitles = linkedTitleCountByType.get(item.id) ?? 0;
    const details: string[] = [];
    if (usedActivities > 0) {
      details.push(
        `${usedActivities} existing activit${usedActivities === 1 ? 'y uses' : 'ies use'} this type (their records will stay intact).`
      );
    }
    if (linkedTitles > 0) {
      details.push(
        `${linkedTitles} configured title${linkedTitles === 1 ? '' : 's'} will switch to "${config.types.find((t) => t.id !== item.id)?.label ?? 'the first remaining type'}".`
      );
    }
    onRequestConfirm({
      title: `Delete activity type "${item.label}"?`,
      description:
        details.length > 0
          ? details.join(' ')
          : 'This activity type will be removed from dropdowns and filters.',
      confirmLabel: 'Delete type',
      destructive: true,
      onConfirm: async () => {
        const result = deleteActivityType(config, item.id);
        if (!result.ok) {
          setTypeFormError(result.error);
          return;
        }
        await onSaveConfig(result.config, `Deleted activity type "${item.label}".`);
        if (editingTypeId === item.id) {
          setEditingTypeId(null);
          setEditingTypeLabel('');
        }
      },
    });
  };

  // --- Title CRUD Handlers ---
  const handleAddTitle = async (e: FormEvent) => {
    e.preventDefault();
    setTitleFormError(null);
    const result = createActivityTitle(config, newTitleLabel, effectiveNewTitleTypeId);
    if (!result.ok) {
      setTitleFormError(result.error);
      return;
    }
    try {
      await onSaveConfig(result.config, `Added activity title "${newTitleLabel.trim()}".`);
      setNewTitleLabel('');
    } catch (err) {
      setTitleFormError(err instanceof Error ? err.message : 'Unable to save activity title.');
    }
  };

  const startEditTitle = (item: ActivityTitleConfig) => {
    setEditingTitleId(item.id);
    setEditingTitleLabel(item.label);
    setEditingTitleTypeId(
      config.types.some((t) => t.id === item.defaultTypeId)
        ? item.defaultTypeId
        : (config.types[0]?.id ?? 'call')
    );
    setEditingTitleError(null);
  };

  const handleSaveEditTitle = async (titleId: string) => {
    setEditingTitleError(null);
    const result = updateActivityTitle(config, titleId, editingTitleLabel, editingTitleTypeId);
    if (!result.ok) {
      setEditingTitleError(result.error);
      return;
    }
    try {
      await onSaveConfig(result.config, `Updated activity title "${editingTitleLabel.trim()}".`);
      setEditingTitleId(null);
      setEditingTitleLabel('');
    } catch (err) {
      setEditingTitleError(err instanceof Error ? err.message : 'Unable to update activity title.');
    }
  };

  const handleRequestDeleteTitle = (item: ActivityTitleConfig) => {
    const usedCount = titleUsageMap.get(item.label.replace(/\s+/g, ' ').trim().toLowerCase()) ?? 0;
    onRequestConfirm({
      title: `Delete activity title "${item.label}"?`,
      description:
        usedCount > 0
          ? `${usedCount} existing activit${usedCount === 1 ? 'y uses' : 'ies use'} this title. Existing records will keep their saved title, and this preset will be removed.`
          : 'This activity title preset will be removed from the quick-pick list.',
      confirmLabel: 'Delete title',
      destructive: true,
      onConfirm: async () => {
        const result = deleteActivityTitle(config, item.id);
        if (!result.ok) {
          setTitleFormError(result.error);
          return;
        }
        await onSaveConfig(result.config, `Deleted activity title "${item.label}".`);
        if (editingTitleId === item.id) {
          setEditingTitleId(null);
          setEditingTitleLabel('');
        }
      },
    });
  };

  const handleResetDefaults = () => {
    const isTitles = activeTab === 'titles';
    onRequestConfirm({
      title: isTitles ? 'Reset activity titles to defaults?' : 'Reset activity types to defaults?',
      description: isTitles
        ? 'Your current title presets will be replaced with the 22 built-in outreach activity titles. Existing logged activities will not be modified.'
        : 'Your current activity types will be replaced with the 11 built-in activity types. Existing logged activities will not be modified.',
      confirmLabel: 'Reset defaults',
      destructive: true,
      onConfirm: async () => {
        const defaults = cloneDefaultActivityConfig();
        if (isTitles) {
          const validIds = new Set(config.types.map((t) => t.id));
          const fallbackId = config.types[0]?.id ?? 'other';
          const nextTitles = defaults.titles.map((t) => ({
            ...t,
            defaultTypeId: validIds.has(t.defaultTypeId) ? t.defaultTypeId : fallbackId,
          }));
          await onSaveConfig(
            { ...config, titles: nextTitles },
            'Restored default activity titles.'
          );
          setEditingTitleId(null);
        } else {
          const validIds = new Set(defaults.types.map((t) => t.id));
          const fallbackId = defaults.types[0]?.id ?? 'other';
          const nextTitles = config.titles.map((t) => ({
            ...t,
            defaultTypeId: validIds.has(t.defaultTypeId) ? t.defaultTypeId : fallbackId,
          }));
          await onSaveConfig(
            { types: defaults.types, titles: nextTitles },
            'Restored default activity types.'
          );
          setEditingTypeId(null);
        }
      },
    });
  };

  return (
    <div className="space-y-6 min-w-0">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div className="min-w-0">
          <h1 className="font-display text-2xl font-semibold tracking-tight text-[#0A0A0A]">
            CRM Settings
          </h1>
          <p className="mt-1 text-sm text-[#687080]">
            Manage reusable Activity Titles and Activity Types synced across Leads, Opportunities, and Activities.
          </p>
        </div>
        <button
          type="button"
          disabled={saving}
          onClick={handleResetDefaults}
          className="inline-flex items-center justify-center gap-1.5 self-start md:self-auto px-3 py-2 text-xs font-semibold text-[#525866] hover:text-[#0A0A0A] bg-white border border-[#D0D5DD] hover:border-[#0A0A0A] rounded-md transition-colors whitespace-nowrap shrink-0 disabled:opacity-50"
        >
          <RotateCcw className="w-3.5 h-3.5 shrink-0" />
          Reset {activeTab === 'titles' ? 'titles' : 'types'}
        </button>
      </div>

      {/* Tabs + Search Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white border border-[#E5E5E2] rounded-xl p-2.5 min-w-0">
        <div
          role="tablist"
          aria-label="CRM settings categories"
          className="inline-flex items-center gap-1 p-1 bg-[#F2F2EE] rounded-md overflow-x-auto max-w-full no-scrollbar"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'titles'}
            onClick={() => {
              setActiveTab('titles');
              setSearch('');
            }}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded whitespace-nowrap shrink-0 transition-colors tabular-nums ${
              activeTab === 'titles'
                ? 'bg-[#0A0A0A] text-[#FECD04]'
                : 'text-[#525866] hover:text-[#0A0A0A]'
            }`}
          >
            <ListChecks className="w-3.5 h-3.5 shrink-0" />
            Activity Titles ({config.titles.length})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'types'}
            onClick={() => {
              setActiveTab('types');
              setSearch('');
            }}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded whitespace-nowrap shrink-0 transition-colors tabular-nums ${
              activeTab === 'types'
                ? 'bg-[#0A0A0A] text-[#FECD04]'
                : 'text-[#525866] hover:text-[#0A0A0A]'
            }`}
          >
            <Tag className="w-3.5 h-3.5 shrink-0" />
            Activity Types ({config.types.length})
          </button>
        </div>

        <div className="relative w-full sm:w-64 min-w-0">
          <Search className="w-4 h-4 text-[#687080] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            aria-label={activeTab === 'titles' ? 'Search activity titles' : 'Search activity types'}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={activeTab === 'titles' ? 'Search titles...' : 'Search types...'}
            className="w-full pl-9 pr-3 py-1.5 text-sm border border-[#D0D5DD] rounded-md focus:outline-none focus:ring-2 focus:ring-[#FECD04]/45"
          />
        </div>
      </div>

      {/* Activity Titles Tab */}
      {activeTab === 'titles' && (
        <div className="space-y-4">
          <form
            onSubmit={(e) => void handleAddTitle(e)}
            className="bg-white border border-[#E5E5E2] rounded-xl p-4 sm:p-5 space-y-3"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm font-semibold text-[#0A0A0A]">Add Activity Title</h2>
              <span className="font-mono text-[11px] text-[#687080] tabular-nums">
                {config.titles.length} / {MAX_ACTIVITY_TITLES}
              </span>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-[1fr_220px_auto] gap-2.5 items-end">
              <div className="min-w-0">
                <label
                  htmlFor="new-activity-title"
                  className="block text-[11px] font-medium text-[#525866] mb-1"
                >
                  Title preset *
                </label>
                <input
                  id="new-activity-title"
                  type="text"
                  maxLength={MAX_ACTIVITY_TITLE_LABEL_LEN}
                  value={newTitleLabel}
                  onChange={(e) => {
                    setNewTitleLabel(e.target.value);
                    if (titleFormError) setTitleFormError(null);
                  }}
                  placeholder="e.g., Discovery Call, Contract Review, Site Visit..."
                  className="w-full px-3 py-2 text-sm border border-[#D0D5DD] rounded-md focus:outline-none focus:ring-2 focus:ring-[#FECD04]/45"
                />
              </div>
              <div className="min-w-0">
                <label
                  htmlFor="new-activity-title-type"
                  className="block text-[11px] font-medium text-[#525866] mb-1"
                >
                  Default activity type
                </label>
                <select
                  id="new-activity-title-type"
                  value={effectiveNewTitleTypeId}
                  onChange={(e) => setNewTitleTypeId(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-white border border-[#D0D5DD] rounded-md focus:outline-none focus:ring-2 focus:ring-[#FECD04]/45"
                >
                  {config.types.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.label}
                    </option>
                  ))}
                </select>
              </div>
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center justify-center gap-1.5 px-4 py-2 text-sm font-semibold text-[#0A0A0A] bg-[#FECD04] hover:bg-[#E5B800] rounded-md transition-colors whitespace-nowrap shrink-0 disabled:opacity-50"
              >
                <Plus className="w-4 h-4 shrink-0" />
                Add title
              </button>
            </div>
            {titleFormError && (
              <p role="alert" className="text-xs text-[#DC2626]">
                {titleFormError}
              </p>
            )}
          </form>

          <div className="bg-white border border-[#E5E5E2] rounded-xl overflow-hidden">
            {filteredTitles.length === 0 ? (
              <div className="py-12 px-4 text-center">
                <ListChecks className="w-6 h-6 text-[#8A92A0] mx-auto" />
                <p className="mt-2 text-sm font-medium text-[#0A0A0A]">
                  {config.titles.length === 0
                    ? 'No activity titles configured'
                    : 'No matching activity titles'}
                </p>
                <p className="mt-1 text-xs text-[#687080]">
                  {config.titles.length === 0
                    ? 'Add a title above or click "Reset titles" to restore the built-in outreach list.'
                    : 'Try a different search query.'}
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm min-w-[540px]">
                  <thead className="bg-[#FAF9F7] border-b border-[#E5E5E2] text-[11px] font-semibold uppercase tracking-wider text-[#687080]">
                    <tr>
                      <th className="py-2.5 px-4">Activity Title</th>
                      <th className="py-2.5 px-4 w-52">Default Type</th>
                      <th className="py-2.5 px-4 w-28">Usage</th>
                      <th className="py-2.5 px-4 w-28 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EFEFEA]">
                    {filteredTitles.map((item) => {
                      const isEditing = editingTitleId === item.id;
                      const usage =
                        titleUsageMap.get(item.label.replace(/\s+/g, ' ').trim().toLowerCase()) ??
                        0;
                      const typeLabel = resolveActivityTypeLabel(item.defaultTypeId, config.types);

                      return (
                        <tr key={item.id} className="hover:bg-[#FAF9F7]/70">
                          <td className="py-3 px-4 align-middle">
                            {isEditing ? (
                              <div className="space-y-1">
                                <input
                                  type="text"
                                  aria-label={`Edit title ${item.label}`}
                                  maxLength={MAX_ACTIVITY_TITLE_LABEL_LEN}
                                  value={editingTitleLabel}
                                  autoFocus
                                  onChange={(e) => {
                                    setEditingTitleLabel(e.target.value);
                                    if (editingTitleError) setEditingTitleError(null);
                                  }}
                                  onKeyDown={(e) => {
                                    if (e.key === 'Enter') {
                                      e.preventDefault();
                                      void handleSaveEditTitle(item.id);
                                    } else if (e.key === 'Escape') {
                                      setEditingTitleId(null);
                                    }
                                  }}
                                  className="w-full px-2.5 py-1.5 text-sm border border-[#0A0A0A] rounded-md focus:outline-none focus:ring-2 focus:ring-[#FECD04]/50"
                                />
                                {editingTitleError && (
                                  <p role="alert" className="text-[11px] text-[#DC2626]">
                                    {editingTitleError}
                                  </p>
                                )}
                              </div>
                            ) : (
                              <p className="font-medium text-[#0A0A0A]">{item.label}</p>
                            )}
                          </td>
                          <td className="py-3 px-4 align-middle">
                            {isEditing ? (
                              <select
                                aria-label={`Default type for ${item.label}`}
                                value={editingTitleTypeId}
                                onChange={(e) => setEditingTitleTypeId(e.target.value)}
                                className="w-full px-2.5 py-1.5 text-xs bg-white border border-[#D0D5DD] rounded-md"
                              >
                                {config.types.map((t) => (
                                  <option key={t.id} value={t.id}>
                                    {t.label}
                                  </option>
                                ))}
                              </select>
                            ) : (
                              <span className="inline-flex items-center px-2 py-0.5 rounded bg-[#F2F2EE] text-xs font-medium text-[#525866]">
                                {typeLabel}
                              </span>
                            )}
                          </td>
                          <td className="py-3 px-4 align-middle font-mono text-xs text-[#687080] tabular-nums whitespace-nowrap">
                            {usage} {usage === 1 ? 'activity' : 'activities'}
                          </td>
                          <td className="py-3 px-4 align-middle text-right whitespace-nowrap">
                            {isEditing ? (
                              <div className="inline-flex items-center gap-1">
                                <button
                                  type="button"
                                  disabled={saving}
                                  aria-label={`Save title ${item.label}`}
                                  onClick={() => void handleSaveEditTitle(item.id)}
                                  className="p-1.5 rounded bg-[#0A0A0A] text-[#FECD04] hover:bg-[#222222] disabled:opacity-50"
                                >
                                  <Check className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  aria-label="Cancel editing title"
                                  onClick={() => {
                                    setEditingTitleId(null);
                                    setEditingTitleError(null);
                                  }}
                                  className="p-1.5 rounded border border-[#D0D5DD] text-[#525866] hover:text-[#0A0A0A]"
                                >
                                  <X className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            ) : (
                              <div className="inline-flex items-center gap-1">
                                <button
                                  type="button"
                                  aria-label={`Edit title ${item.label}`}
                                  onClick={() => startEditTitle(item)}
                                  className="p-1.5 rounded text-[#687080] hover:text-[#0A0A0A] hover:bg-[#F2F2EE]"
                                >
                                  <Pencil className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  disabled={saving}
                                  aria-label={`Delete title ${item.label}`}
                                  onClick={() => handleRequestDeleteTitle(item)}
                                  className="p-1.5 rounded text-[#687080] hover:text-[#DC2626] hover:bg-[#FEE2E2]/60 disabled:opacity-50"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            )}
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
      )}

      {/* Activity Types Tab */}
      {activeTab === 'types' && (
        <div className="space-y-4">
          <form
            onSubmit={(e) => void handleAddType(e)}
            className="bg-white border border-[#E5E5E2] rounded-xl p-4 sm:p-5 space-y-3"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm font-semibold text-[#0A0A0A]">Add Activity Type</h2>
              <span className="font-mono text-[11px] text-[#687080] tabular-nums">
                {config.types.length} / {MAX_ACTIVITY_TYPES}
              </span>
            </div>
            <div className="flex flex-col sm:flex-row gap-2.5 sm:items-end">
              <div className="flex-1 min-w-0">
                <label
                  htmlFor="new-activity-type"
                  className="block text-[11px] font-medium text-[#525866] mb-1"
                >
                  Type label *
                </label>
                <input
                  id="new-activity-type"
                  type="text"
                  maxLength={MAX_ACTIVITY_TYPE_LABEL_LEN}
                  value={newTypeLabel}
                  onChange={(e) => {
                    setNewTypeLabel(e.target.value);
                    if (typeFormError) setTypeFormError(null);
                  }}
                  placeholder="e.g., Site Visit, Product Demo, LinkedIn DM..."
                  className="w-full px-3 py-2 text-sm border border-[#D0D5DD] rounded-md focus:outline-none focus:ring-2 focus:ring-[#FECD04]/45"
                />
              </div>
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center justify-center gap-1.5 px-4 py-2 text-sm font-semibold text-[#0A0A0A] bg-[#FECD04] hover:bg-[#E5B800] rounded-md transition-colors whitespace-nowrap shrink-0 disabled:opacity-50"
              >
                <Plus className="w-4 h-4 shrink-0" />
                Add type
              </button>
            </div>
            {typeFormError && (
              <p role="alert" className="text-xs text-[#DC2626]">
                {typeFormError}
              </p>
            )}
          </form>

          <div className="bg-white border border-[#E5E5E2] rounded-xl overflow-hidden">
            {filteredTypes.length === 0 ? (
              <div className="py-12 px-4 text-center">
                <Tag className="w-6 h-6 text-[#8A92A0] mx-auto" />
                <p className="mt-2 text-sm font-medium text-[#0A0A0A]">No matching activity types</p>
                <p className="mt-1 text-xs text-[#687080]">Try a different search query.</p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm min-w-[520px]">
                  <thead className="bg-[#FAF9F7] border-b border-[#E5E5E2] text-[11px] font-semibold uppercase tracking-wider text-[#687080]">
                    <tr>
                      <th className="py-2.5 px-4">Type Label</th>
                      <th className="py-2.5 px-4 w-44">Key ID</th>
                      <th className="py-2.5 px-4 w-28">Usage</th>
                      <th className="py-2.5 px-4 w-28 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EFEFEA]">
                    {filteredTypes.map((item) => {
                      const isEditing = editingTypeId === item.id;
                      const usage = typeUsageMap.get(item.id) ?? 0;
                      const linkedTitles = linkedTitleCountByType.get(item.id) ?? 0;

                      return (
                        <tr key={item.id} className="hover:bg-[#FAF9F7]/70">
                          <td className="py-3 px-4 align-middle">
                            {isEditing ? (
                              <div className="space-y-1">
                                <input
                                  type="text"
                                  aria-label={`Edit type ${item.label}`}
                                  maxLength={MAX_ACTIVITY_TYPE_LABEL_LEN}
                                  value={editingTypeLabel}
                                  autoFocus
                                  onChange={(e) => {
                                    setEditingTypeLabel(e.target.value);
                                    if (editingTypeError) setEditingTypeError(null);
                                  }}
                                  onKeyDown={(e) => {
                                    if (e.key === 'Enter') {
                                      e.preventDefault();
                                      void handleSaveEditType(item.id);
                                    } else if (e.key === 'Escape') {
                                      setEditingTypeId(null);
                                    }
                                  }}
                                  className="w-full px-2.5 py-1.5 text-sm border border-[#0A0A0A] rounded-md focus:outline-none focus:ring-2 focus:ring-[#FECD04]/50"
                                />
                                {editingTypeError && (
                                  <p role="alert" className="text-[11px] text-[#DC2626]">
                                    {editingTypeError}
                                  </p>
                                )}
                              </div>
                            ) : (
                              <div>
                                <p className="font-medium text-[#0A0A0A]">{item.label}</p>
                                {linkedTitles > 0 && (
                                  <p className="text-[11px] text-[#687080]">
                                    Default for {linkedTitles} title{linkedTitles === 1 ? '' : 's'}
                                  </p>
                                )}
                              </div>
                            )}
                          </td>
                          <td className="py-3 px-4 align-middle font-mono text-xs text-[#687080]">
                            {item.id}
                          </td>
                          <td className="py-3 px-4 align-middle font-mono text-xs text-[#687080] tabular-nums whitespace-nowrap">
                            {usage} {usage === 1 ? 'activity' : 'activities'}
                          </td>
                          <td className="py-3 px-4 align-middle text-right whitespace-nowrap">
                            {isEditing ? (
                              <div className="inline-flex items-center gap-1">
                                <button
                                  type="button"
                                  disabled={saving}
                                  aria-label={`Save type ${item.label}`}
                                  onClick={() => void handleSaveEditType(item.id)}
                                  className="p-1.5 rounded bg-[#0A0A0A] text-[#FECD04] hover:bg-[#222222] disabled:opacity-50"
                                >
                                  <Check className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  aria-label="Cancel editing type"
                                  onClick={() => {
                                    setEditingTypeId(null);
                                    setEditingTypeError(null);
                                  }}
                                  className="p-1.5 rounded border border-[#D0D5DD] text-[#525866] hover:text-[#0A0A0A]"
                                >
                                  <X className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            ) : (
                              <div className="inline-flex items-center gap-1">
                                <button
                                  type="button"
                                  aria-label={`Edit type ${item.label}`}
                                  onClick={() => startEditType(item)}
                                  className="p-1.5 rounded text-[#687080] hover:text-[#0A0A0A] hover:bg-[#F2F2EE]"
                                >
                                  <Pencil className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  disabled={saving || config.types.length <= 1}
                                  title={
                                    config.types.length <= 1
                                      ? 'At least one activity type is required'
                                      : `Delete ${item.label}`
                                  }
                                  aria-label={`Delete type ${item.label}`}
                                  onClick={() => handleRequestDeleteType(item)}
                                  className="p-1.5 rounded text-[#687080] hover:text-[#DC2626] hover:bg-[#FEE2E2]/60 disabled:opacity-40"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            )}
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
      )}
    </div>
  );
}
