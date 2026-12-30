import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Check, Plus, Tag as TagIcon, X } from 'lucide-react';
import type { LeadTag, LeadTagColor } from '../types/crm';
import {
  DEFAULT_INDUSTRY_SERVICE_TAGS,
  LEAD_TAG_COLORS,
  MAX_LEAD_TAGS,
  MAX_TAG_LABEL_LENGTH,
  getLeadTagColorStyle,
  makeLeadTagId,
  normalizeLeadTagLabel,
  sanitizeLeadTags,
  toggleLeadTag,
} from '../lib/leadTags';

interface LeadTagBadgeProps {
  tag: LeadTag;
  size?: 'xs' | 'sm';
  onRemove?: () => void;
  onClick?: (e: React.MouseEvent) => void;
  className?: string;
}

export const LeadTagBadge: React.FC<LeadTagBadgeProps> = ({
  tag,
  size = 'xs',
  onRemove,
  onClick,
  className = '',
}) => {
  const style = getLeadTagColorStyle(tag.color);
  const sizeClass =
    size === 'sm' ? 'px-2 py-0.5 text-[11px] gap-1.5' : 'px-1.5 py-0.5 text-[10px] gap-1';

  return (
    <span
      onClick={onClick}
      className={`inline-flex items-center rounded border font-semibold leading-none whitespace-nowrap max-w-[160px] transition-colors ${style.bg} ${style.text} ${style.border} ${sizeClass} ${onClick ? 'cursor-pointer hover:brightness-95' : ''} ${className}`}
      title={tag.label}
    >
      <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${style.dot}`} />
      <span className="truncate">{tag.label}</span>
      {onRemove && (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onRemove();
          }}
          className="ml-0.5 -mr-0.5 rounded p-0.5 opacity-70 hover:opacity-100 transition-opacity"
          aria-label={`Remove tag ${tag.label}`}
        >
          <X className="h-2.5 w-2.5" />
        </button>
      )}
    </span>
  );
};

interface LeadTagListProps {
  tags?: LeadTag[];
  catalog: LeadTag[];
  maxVisible?: number;
  disabled?: boolean;
  onUpdateTags?: (nextTags: LeadTag[]) => void | Promise<void>;
  onFilterByTag?: (tagId: string) => void;
  size?: 'xs' | 'sm';
  addLabel?: string;
  showEmptyAdd?: boolean;
}

export const LeadTagList: React.FC<LeadTagListProps> = ({
  tags,
  catalog,
  maxVisible = 3,
  disabled = false,
  onUpdateTags,
  onFilterByTag,
  size = 'xs',
  addLabel = 'Tag',
  showEmptyAdd = true,
}) => {
  const cleanTags = useMemo(() => sanitizeLeadTags(tags), [tags]);
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [newColor, setNewColor] = useState<LeadTagColor>('amber');
  const [saving, setSaving] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    const handleOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleEsc);
    };
  }, [open]);

  useEffect(() => {
    if (open && inputRef.current) {
      inputRef.current.focus();
    }
  }, [open]);

  const normalizedQuery = normalizeLeadTagLabel(search).toLowerCase();
  const mergedCatalog = useMemo(() => {
    const map = new Map<string, LeadTag>();
    for (const item of catalog) map.set(item.id, item);
    for (const item of cleanTags) map.set(item.id, item);
    return Array.from(map.values());
  }, [catalog, cleanTags]);

  const filteredCatalog = useMemo(() => {
    if (!normalizedQuery) return mergedCatalog;
    return mergedCatalog.filter((t) => t.label.toLowerCase().includes(normalizedQuery));
  }, [mergedCatalog, normalizedQuery]);

  const canCreateNew = useMemo(() => {
    if (!normalizedQuery) return false;
    const candidateId = makeLeadTagId(search);
    return !mergedCatalog.some(
      (t) => t.id === candidateId || t.label.toLowerCase() === normalizedQuery
    );
  }, [mergedCatalog, normalizedQuery, search]);

  const commitTags = async (next: LeadTag[]) => {
    if (!onUpdateTags || saving) return;
    setSaving(true);
    try {
      await onUpdateTags(next);
    } finally {
      setSaving(false);
    }
  };

  const handleToggle = (tag: LeadTag) => {
    const next = toggleLeadTag(cleanTags, tag);
    void commitTags(next);
  };

  const handleCreateCustom = () => {
    const label = normalizeLeadTagLabel(search);
    if (!label || cleanTags.length >= MAX_LEAD_TAGS) return;
    const created: LeadTag = {
      id: makeLeadTagId(label),
      label,
      color: newColor,
    };
    const next = toggleLeadTag(cleanTags, created);
    setSearch('');
    void commitTags(next);
  };

  const visibleTags = cleanTags.slice(0, maxVisible);
  const overflowCount = cleanTags.length - visibleTags.length;

  if (cleanTags.length === 0 && (!onUpdateTags || !showEmptyAdd || disabled)) {
    return null;
  }

  return (
    <div
      ref={containerRef}
      className="relative flex flex-wrap items-center gap-1"
      onClick={(e) => e.stopPropagation()}
    >
      {visibleTags.map((tag) => (
        <LeadTagBadge
          key={tag.id}
          tag={tag}
          size={size}
          onClick={onFilterByTag ? () => onFilterByTag(tag.id) : undefined}
          onRemove={
            onUpdateTags && !disabled
              ? () => void commitTags(cleanTags.filter((t) => t.id !== tag.id))
              : undefined
          }
        />
      ))}
      {overflowCount > 0 && (
        <button
          type="button"
          onClick={() => onUpdateTags && !disabled && setOpen((prev) => !prev)}
          className="inline-flex items-center rounded border border-[#E5E5E2] bg-[#F5F5F3] px-1.5 py-0.5 text-[10px] font-semibold text-[#525866] hover:border-[#0A0A0A] hover:text-[#0A0A0A]"
          title={cleanTags.slice(maxVisible).map((t) => t.label).join(', ')}
        >
          +{overflowCount}
        </button>
      )}
      {onUpdateTags && !disabled && (
        <button
          type="button"
          onClick={() => setOpen((prev) => !prev)}
          disabled={saving}
          className={`inline-flex items-center gap-1 rounded border border-dashed border-[#D6D6D1] bg-white px-1.5 py-0.5 text-[10px] font-semibold text-[#6E6E6A] hover:border-[#0A0A0A] hover:bg-[#FFFBEB] hover:text-[#0A0A0A] transition-colors ${saving ? 'opacity-50' : ''}`}
          aria-label="Add or edit tags"
        >
          <Plus className="h-2.5 w-2.5" />
          {cleanTags.length === 0 && <span>{addLabel}</span>}
        </button>
      )}

      {open && onUpdateTags && (
        <div
          className="absolute left-0 top-full z-40 mt-1.5 w-64 max-w-[calc(100vw-2rem)] rounded-lg border border-[#E5E5E2] bg-white p-2.5 shadow-xl"
          role="dialog"
          aria-label="Manage tags"
        >
          <div className="mb-2 flex items-center justify-between">
            <span className="inline-flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wider text-[#6E6E6A]">
              <TagIcon className="h-3 w-3" />
              Industry &amp; Service Tags
            </span>
            <span className="text-[10px] font-medium text-[#6E6E6A]">
              {cleanTags.length}/{MAX_LEAD_TAGS}
            </span>
          </div>

          <input
            ref={inputRef}
            type="text"
            value={search}
            maxLength={MAX_TAG_LABEL_LENGTH}
            onChange={(e) => setSearch(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && canCreateNew) {
                e.preventDefault();
                handleCreateCustom();
              }
            }}
            placeholder="Search or create tag…"
            className="mb-2 w-full rounded border border-[#E5E5E2] bg-[#FAF9F7] px-2.5 py-1.5 text-xs text-[#0A0A0A] placeholder:text-[#9CA3AF] focus:border-[#0A0A0A] focus:bg-white focus:outline-none"
          />

          <div className="mb-2 flex flex-wrap items-center gap-1.5">
            {LEAD_TAG_COLORS.map((color) => {
              const selected = newColor === color.id;
              return (
                <button
                  key={color.id}
                  type="button"
                  onClick={() => setNewColor(color.id)}
                  className={`h-4 w-4 rounded-full transition-transform ${selected ? 'scale-110 ring-2 ring-[#0A0A0A] ring-offset-1' : 'hover:scale-105'}`}
                  style={{ backgroundColor: color.swatchHex }}
                  title={`Color: ${color.label}`}
                  aria-label={`Select ${color.label} tag color`}
                />
              );
            })}
          </div>

          {canCreateNew && (
            <button
              type="button"
              disabled={cleanTags.length >= MAX_LEAD_TAGS || saving}
              onClick={handleCreateCustom}
              className="mb-2 flex w-full items-center justify-between rounded border border-[#0A0A0A] bg-[#0A0A0A] px-2.5 py-1.5 text-left text-xs font-semibold text-[#FECD04] hover:bg-[#1A1A1A] disabled:opacity-40"
            >
              <span className="inline-flex items-center gap-1.5 truncate">
                <span
                  className="h-2 w-2 shrink-0 rounded-full"
                  style={{ backgroundColor: getLeadTagColorStyle(newColor).swatchHex }}
                />
                Create &ldquo;{normalizeLeadTagLabel(search)}&rdquo;
              </span>
              <Plus className="h-3.5 w-3.5 shrink-0" />
            </button>
          )}

          <div className="max-h-44 space-y-0.5 overflow-y-auto pr-0.5">
            {filteredCatalog.map((tag) => {
              const active = cleanTags.some((t) => t.id === tag.id);
              const style = getLeadTagColorStyle(tag.color);
              const limitReached = !active && cleanTags.length >= MAX_LEAD_TAGS;
              return (
                <button
                  key={tag.id}
                  type="button"
                  disabled={limitReached || saving}
                  onClick={() => handleToggle(tag)}
                  className={`flex w-full items-center justify-between rounded px-2 py-1.5 text-left text-xs transition-colors ${active ? 'bg-[#FFFBEB] text-[#0A0A0A]' : 'text-[#374151] hover:bg-[#F5F5F3]'} disabled:opacity-40`}
                >
                  <span className="inline-flex items-center gap-2 truncate">
                    <span className={`h-2 w-2 shrink-0 rounded-full ${style.dot}`} />
                    <span className="truncate font-medium">{tag.label}</span>
                  </span>
                  {active && <Check className="h-3.5 w-3.5 shrink-0 text-[#0A0A0A]" />}
                </button>
              );
            })}
            {filteredCatalog.length === 0 && !canCreateNew && (
              <p className="py-2 text-center text-[11px] text-[#6E6E6A]">No matching tags.</p>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

interface LeadTagEditorFieldProps {
  value: LeadTag[];
  catalog: LeadTag[];
  onChange: (nextTags: LeadTag[]) => void;
}

export const LeadTagEditorField: React.FC<LeadTagEditorFieldProps> = ({
  value,
  catalog,
  onChange,
}) => {
  const [label, setLabel] = useState('');
  const [color, setColor] = useState<LeadTagColor>('amber');
  const cleanTags = useMemo(() => sanitizeLeadTags(value), [value]);

  const availablePresets = useMemo(() => {
    const map = new Map<string, LeadTag>();
    for (const preset of DEFAULT_INDUSTRY_SERVICE_TAGS) map.set(preset.id, preset);
    for (const item of catalog) map.set(item.id, item);
    return Array.from(map.values());
  }, [catalog]);

  const handleAddCustom = () => {
    const normalized = normalizeLeadTagLabel(label);
    if (!normalized || cleanTags.length >= MAX_LEAD_TAGS) return;
    const tag: LeadTag = {
      id: makeLeadTagId(normalized),
      label: normalized,
      color,
    };
    const next = cleanTags.some((t) => t.id === tag.id)
      ? cleanTags
      : [...cleanTags, tag];
    onChange(next);
    setLabel('');
  };

  return (
    <div className="space-y-2.5 rounded-lg border border-[#E5E5E2] bg-[#FAF9F7] p-3">
      <div className="flex items-center justify-between">
        <label className="text-[11px] font-semibold uppercase tracking-wider text-[#6E6E6A]">
          Custom Color-Coded Tags
        </label>
        <span className="text-[11px] font-medium text-[#6E6E6A]">
          {cleanTags.length}/{MAX_LEAD_TAGS}
        </span>
      </div>

      {cleanTags.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {cleanTags.map((tag) => (
            <LeadTagBadge
              key={tag.id}
              tag={tag}
              size="sm"
              onRemove={() => onChange(cleanTags.filter((t) => t.id !== tag.id))}
            />
          ))}
        </div>
      )}

      <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
        <input
          type="text"
          value={label}
          maxLength={MAX_TAG_LABEL_LENGTH}
          onChange={(e) => setLabel(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              handleAddCustom();
            }
          }}
          placeholder="New industry or service tag…"
          className="h-9 flex-1 rounded border border-[#E5E5E2] bg-white px-3 text-xs text-[#0A0A0A] placeholder:text-[#9CA3AF] focus:border-[#0A0A0A] focus:outline-none"
        />
        <div className="flex flex-wrap items-center gap-2">
          {LEAD_TAG_COLORS.map((swatch) => {
            const active = color === swatch.id;
            return (
              <button
                key={swatch.id}
                type="button"
                onClick={() => setColor(swatch.id)}
                className={`h-5 w-5 rounded-full transition-transform ${active ? 'scale-110 ring-2 ring-[#0A0A0A] ring-offset-1' : 'hover:scale-105'}`}
                style={{ backgroundColor: swatch.swatchHex }}
                title={swatch.label}
                aria-label={`Choose ${swatch.label} color`}
              />
            );
          })}
        </div>
        <button
          type="button"
          onClick={handleAddCustom}
          disabled={!normalizeLeadTagLabel(label) || cleanTags.length >= MAX_LEAD_TAGS}
          className="inline-flex h-9 items-center justify-center gap-1 rounded bg-[#0A0A0A] px-3 text-xs font-semibold text-[#FECD04] hover:bg-[#1A1A1A] disabled:opacity-40"
        >
          <Plus className="h-3.5 w-3.5" />
          Add
        </button>
      </div>

      <div className="flex flex-wrap gap-1.5 pt-1">
        {availablePresets.map((preset) => {
          const active = cleanTags.some((t) => t.id === preset.id);
          const style = getLeadTagColorStyle(preset.color);
          const disabled = !active && cleanTags.length >= MAX_LEAD_TAGS;
          return (
            <button
              key={preset.id}
              type="button"
              disabled={disabled}
              onClick={() => onChange(toggleLeadTag(cleanTags, preset))}
              className={`inline-flex items-center gap-1 rounded border px-2 py-0.5 text-[10px] font-semibold transition-all disabled:opacity-40 ${
                active
                  ? `${style.bg} ${style.text} ${style.border} ring-1 ring-[#0A0A0A]/30`
                  : 'border-[#E5E5E2] bg-white text-[#525866] hover:border-[#0A0A0A] hover:text-[#0A0A0A]'
              }`}
            >
              <span className={`h-1.5 w-1.5 rounded-full ${style.dot}`} />
              <span>{preset.label}</span>
              {active && <Check className="h-2.5 w-2.5" />}
            </button>
          );
        })}
      </div>
    </div>
  );
};
