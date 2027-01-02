import { useMemo, useState, type FormEvent } from 'react';
import {
  AlertTriangle,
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
import {
  cloneDefaultLostReasons,
  createLostReason,
  deleteLostReason,
  extractLostReason,
  MAX_LOST_REASON_LEN,
  MAX_LOST_REASONS,
  updateLostReason,
} from '../lib/odooSuite';
import type { ConfirmDialogState } from './ConfirmModal';
import type { Lead, LeadActivityItem } from '../types/crm';

interface CrmSettingsViewProps {
  config: CrmActivityConfig;
  activities: LeadActivityItem[];
  leads?: Lead[];
  lostReasons?: string[];
  lostReasonsSaving?: boolean;
  onSaveLostReasons?: (next: string[], message: string) => Promise<void>;
  saving?: boolean;
  onSaveConfig: (next: CrmActivityConfig, message: string) => Promise<void>;
  onRequestConfirm: (dialog: ConfirmDialogState) => void;
  initialTab?: 'titles' | 'types' | 'lost_reasons';
}

type SettingsTab = 'titles' | 'types' | 'lost_reasons';

export function CrmSettingsView({
  config,
  activities,
  leads = [],
  lostReasons = [],
  lostReasonsSaving = false,
  onSaveLostReasons,
  saving = false,
  onSaveConfig,
  onRequestConfirm,
  initialTab = 'titles',
}: CrmSettingsViewProps) {
  const [activeTab, setActiveTab] = useState<SettingsTab>(initialTab);
  const [search, setSearch] = useState('');
  const isBusy = saving || lostReasonsSaving;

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

  // Create & Edit state — Lost Reasons
  const [newLostReasonLabel, setNewLostReasonLabel] = useState('');
  const [lostReasonFormError, setLostReasonFormError] = useState<string | null>(null);
  const [editingLostIndex, setEditingLostIndex] = useState<number | null>(null);
  const [editingLostLabel, setEditingLostLabel] = useState('');
  const [editingLostError, setEditingLostError] = useState<string | null>(null);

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

  const lostReasonUsageMap = useMemo(() => {
    const map = new Map<string, number>();
    for (const lead of leads) {
      if (lead.stage !== 'lost') continue;
      const reason = extractLostReason(lead.notes);
      if (!reason) continue;
      const key = reason.trim().toLowerCase();
      map.set(key, (map.get(key) ?? 0) + 1);
    }
    return map;
  }, [leads]);

  const filteredLostReasons = useMemo(() => {
    const q = search.trim().toLowerCase();
    return lostReasons
      .map((label, index) => ({ label, index }))
      .filter((item) => !q || item.label.toLowerCase().includes(q));
  }, [lostReasons, search]);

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

  // --- Lost Reason CRUD Handlers ---
  const handleAddLostReason = async (e: FormEvent) => {
    e.preventDefault();
    if (!onSaveLostReasons) return;
    setLostReasonFormError(null);
    const result = createLostReason(lostReasons, newLostReasonLabel);
    if (!result.ok) {
      setLostReasonFormError(result.error);
      return;
    }
    try {
      await onSaveLostReasons(result.reasons, `Added lost reason "${result.value}".`);
      setNewLostReasonLabel('');
    } catch (err) {
      setLostReasonFormError(err instanceof Error ? err.message : 'Unable to save lost reason.');
    }
  };

  const startEditLostReason = (index: number, label: string) => {
    setEditingLostIndex(index);
    setEditingLostLabel(label);
    setEditingLostError(null);
  };

  const handleSaveEditLostReason = async (index: number) => {
    if (!onSaveLostReasons) return;
    setEditingLostError(null);
    const result = updateLostReason(lostReasons, index, editingLostLabel);
    if (!result.ok) {
      setEditingLostError(result.error);
      return;
    }
    try {
      await onSaveLostReasons(result.reasons, `Updated lost reason "${result.value}".`);
      setEditingLostIndex(null);
      setEditingLostLabel('');
    } catch (err) {
      setEditingLostError(err instanceof Error ? err.message : 'Unable to update lost reason.');
    }
  };

  const handleRequestDeleteLostReason = (index: number, label: string) => {
    if (!onSaveLostReasons) return;
    if (lostReasons.length <= 1) {
      setLostReasonFormError('At least one lost reason is required.');
      return;
    }
    const usedCount = lostReasonUsageMap.get(label.trim().toLowerCase()) ?? 0;
    onRequestConfirm({
      title: `Delete lost reason "${label}"?`,
      description:
        usedCount > 0
          ? `${usedCount} lost deal${usedCount === 1 ? ' uses' : 's use'} this reason. Existing deal records will keep their saved reason, and it will be removed from dropdowns.`
          : 'This lost reason will be removed from the CRM catalog and dropdowns.',
      confirmLabel: 'Delete reason',
      destructive: true,
      onConfirm: async () => {
        const result = deleteLostReason(lostReasons, index);
        if (!result.ok) {
          setLostReasonFormError(result.error);
          return;
        }
        await onSaveLostReasons(result.reasons, `Deleted lost reason "${label}".`);
        if (editingLostIndex === index) {
          setEditingLostIndex(null);
          setEditingLostLabel('');
        }
      },
    });
  };

  const handleResetDefaults = () => {
    if (activeTab === 'lost_reasons') {
      if (!onSaveLostReasons) return;
      onRequestConfirm({
        title: 'Reset lost reasons to defaults?',
        description:
          'Your current lost reasons catalog will be replaced with the 7 built-in reasons. Existing lost deals will keep their saved reason.',
        confirmLabel: 'Reset defaults',
        destructive: true,
        onConfirm: async () => {
          await onSaveLostReasons(cloneDefaultLostReasons(), 'Restored default lost reasons.');
          setEditingLostIndex(null);
          setEditingLostLabel('');
        },
      });
      return;
    }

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
            Manage reusable Activity Titles, Activity Types, and Lost Reasons synced across Leads, Opportunities, and Activities.
          </p>
        </div>
        <button
          type="button"
          disabled={isBusy}
          onClick={handleResetDefaults}
          className="inline-flex items-center justify-center gap-1.5 self-start md:self-auto px-3 py-2 text-xs font-semibold text-[#525866] hover:text-[#0A0A0A] bg-white border border-[#D0D5DD] hover:border-[#0A0A0A] rounded-md transition-colors whitespace-nowrap shrink-0 disabled:opacity-50"
        >
          <RotateCcw className="w-3.5 h-3.5 shrink-0" />
          Reset{' '}
          {activeTab === 'titles'
            ? 'titles'
            : activeTab === 'types'
              ? 'types'
              : 'lost reasons'}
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
          {onSaveLostReasons && (
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'lost_reasons'}
              onClick={() => {
                setActiveTab('lost_reasons');
                setSearch('');
              }}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded whitespace-nowrap shrink-0 transition-colors tabular-nums ${
                activeTab === 'lost_reasons'
                  ? 'bg-[#0A0A0A] text-[#FECD04]'
                  : 'text-[#525866] hover:text-[#0A0A0A]'
              }`}
            >
              <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
              Lost Reasons ({lostReasons.length})
            </button>
          )}
        </div>

        <div className="relative w-full sm:w-64 min-w-0">
          <Search className="w-4 h-4 text-[#687080] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            aria-label={
              activeTab === 'titles'
                ? 'Search activity titles'
                : activeTab === 'types'
                  ? 'Search activity types'
                  : 'Search lost reasons'
            }
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={
              activeTab === 'titles'
                ? 'Search titles...'
                : activeTab === 'types'
                  ? 'Search types...'
                  : 'Search lost reasons...'
            }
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
      {/* Lost Reasons Tab */}
      {activeTab === 'lost_reasons' && onSaveLostReasons && (
        <div className="space-y-4">
          <form
            onSubmit={(e) => void handleAddLostReason(e)}
            className="bg-white border border-[#E5E5E2] rounded-xl p-4 sm:p-5 space-y-3"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm font-semibold text-[#0A0A0A]">Add Lost Reason</h2>
              <span className="font-mono text-[11px] text-[#687080] tabular-nums">
                {lostReasons.length} / {MAX_LOST_REASONS}
              </span>
            </div>
            <div className="flex flex-col sm:flex-row gap-2.5 sm:items-end">
              <div className="flex-1 min-w-0">
                <label
                  htmlFor="new-lost-reason"
                  className="block text-[11px] font-medium text-[#525866] mb-1"
                >
                  Reason label *
                </label>
                <input
                  id="new-lost-reason"
                  type="text"
                  maxLength={MAX_LOST_REASON_LEN}
                  value={newLostReasonLabel}
                  onChange={(e) => {
                    setNewLostReasonLabel(e.target.value);
                    if (lostReasonFormError) setLostReasonFormError(null);
                  }}
                  placeholder="e.g., Price too high, Chose competitor, Budget freeze..."
                  className="w-full px-3 py-2 text-sm border border-[#D0D5DD] rounded-md focus:outline-none focus:ring-2 focus:ring-[#FECD04]/45"
                />
              </div>
              <button
                type="submit"
                disabled={lostReasonsSaving}
                className="inline-flex items-center justify-center gap-1.5 px-4 py-2 text-sm font-semibold text-[#0A0A0A] bg-[#FECD04] hover:bg-[#E5B800] rounded-md transition-colors whitespace-nowrap shrink-0 disabled:opacity-50"
              >
                <Plus className="w-4 h-4 shrink-0" />
                Add reason
              </button>
            </div>
            {lostReasonFormError && (
              <p role="alert" className="text-xs text-[#DC2626]">
                {lostReasonFormError}
              </p>
            )}
          </form>

          <div className="bg-white border border-[#E5E5E2] rounded-xl overflow-hidden">
            {filteredLostReasons.length === 0 ? (
              <div className="py-12 px-4 text-center">
                <AlertTriangle className="w-6 h-6 text-[#8A92A0] mx-auto" />
                <p className="mt-2 text-sm font-medium text-[#0A0A0A]">
                  {lostReasons.length === 0
                    ? 'No lost reasons configured'
                    : 'No matching lost reasons'}
                </p>
                <p className="mt-1 text-xs text-[#687080]">
                  {lostReasons.length === 0
                    ? 'Add a reason above or click "Reset lost reasons" to restore defaults.'
                    : 'Try a different search query.'}
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm min-w-[460px]">
                  <thead className="bg-[#FAF9F7] border-b border-[#E5E5E2] text-[11px] font-semibold uppercase tracking-wider text-[#687080]">
                    <tr>
                      <th className="py-2.5 px-4">Lost Reason</th>
                      <th className="py-2.5 px-4 w-32">Usage</th>
                      <th className="py-2.5 px-4 w-28 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EFEFEA]">
                    {filteredLostReasons.map(({ label, index }) => {
                      const isEditing = editingLostIndex === index;
                      const usage = lostReasonUsageMap.get(label.trim().toLowerCase()) ?? 0;

                      return (
                        <tr key={`${index}-${label}`} className="hover:bg-[#FAF9F7]/70">
                          <td className="py-3 px-4 align-middle">
                            {isEditing ? (
                              <div className="space-y-1">
                                <input
                                  type="text"
                                  aria-label={`Edit lost reason ${label}`}
                                  maxLength={MAX_LOST_REASON_LEN}
                                  value={editingLostLabel}
                                  autoFocus
                                  onChange={(e) => {
                                    setEditingLostLabel(e.target.value);
                                    if (editingLostError) setEditingLostError(null);
                                  }}
                                  onKeyDown={(e) => {
                                    if (e.key === 'Enter') {
                                      e.preventDefault();
                                      void handleSaveEditLostReason(index);
                                    } else if (e.key === 'Escape') {
                                      setEditingLostIndex(null);
                                      setEditingLostError(null);
                                    }
                                  }}
                                  className="w-full px-2.5 py-1.5 text-sm border border-[#0A0A0A] rounded-md focus:outline-none focus:ring-2 focus:ring-[#FECD04]/50"
                                />
                                {editingLostError && (
                                  <p role="alert" className="text-[11px] text-[#DC2626]">
                                    {editingLostError}
                                  </p>
                                )}
                              </div>
                            ) : (
                              <p className="font-medium text-[#0A0A0A]">{label}</p>
                            )}
                          </td>
                          <td className="py-3 px-4 align-middle font-mono text-xs text-[#687080] tabular-nums whitespace-nowrap">
                            {usage} {usage === 1 ? 'deal' : 'deals'}
                          </td>
                          <td className="py-3 px-4 align-middle text-right whitespace-nowrap">
                            {isEditing ? (
                              <div className="inline-flex items-center gap-1">
                                <button
                                  type="button"
                                  disabled={lostReasonsSaving}
                                  aria-label={`Save lost reason ${label}`}
                                  onClick={() => void handleSaveEditLostReason(index)}
                                  className="p-1.5 rounded bg-[#0A0A0A] text-[#FECD04] hover:bg-[#222222] disabled:opacity-50"
                                >
                                  <Check className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  aria-label="Cancel editing lost reason"
                                  onClick={() => {
                                    setEditingLostIndex(null);
                                    setEditingLostError(null);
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
                                  aria-label={`Edit lost reason ${label}`}
                                  onClick={() => startEditLostReason(index, label)}
                                  className="p-1.5 rounded text-[#687080] hover:text-[#0A0A0A] hover:bg-[#F2F2EE]"
                                >
                                  <Pencil className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  disabled={lostReasonsSaving || lostReasons.length <= 1}
                                  title={
                                    lostReasons.length <= 1
                                      ? 'At least one lost reason is required'
                                      : `Delete ${label}`
                                  }
                                  aria-label={`Delete lost reason ${label}`}
                                  onClick={() => handleRequestDeleteLostReason(index, label)}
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
