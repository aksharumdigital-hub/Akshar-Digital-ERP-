import assert from 'node:assert/strict';
import test from 'node:test';
import {
  canDropLeadToStage,
  collectUniqueLeadTags,
  computeSwimlaneMetrics,
  leadMatchesTagFilter,
  makeLeadTagId,
  MAX_LEAD_TAGS,
  normalizeLeadTagLabel,
  sanitizeLeadTags,
  toggleLeadTag,
} from './leadTags';

test('normalizeLeadTagLabel trims, collapses spaces, and caps length', () => {
  assert.equal(normalizeLeadTagLabel('  Solar   &   Energy  '), 'Solar & Energy');
  assert.equal(normalizeLeadTagLabel('A'.repeat(50)).length, 28);
});

test('makeLeadTagId produces clean URL-safe IDs', () => {
  assert.equal(makeLeadTagId('Medical & Diagnostics'), 'medical-diagnostics');
  assert.equal(makeLeadTagId('  Digital   Marketing  '), 'digital-marketing');
  assert.ok(makeLeadTagId('***').startsWith('tag-'));
});

test('sanitizeLeadTags deduplicates, clamps colors, removes invalid items, and caps at 10', () => {
  const raw = [
    { id: 'solar', label: 'Solar', color: 'amber' },
    { id: 'solar', label: 'Solar Duplicate', color: 'rose' },
    { id: 'bad color', label: 'Textile', color: 'rainbow' },
    null,
    { label: '   ' },
    ...Array.from({ length: 12 }, (_, i) => ({
      id: `extra-${i}`,
      label: `Tag ${i}`,
      color: 'blue',
    })),
  ];
  const result = sanitizeLeadTags(raw);
  assert.equal(result.length, MAX_LEAD_TAGS);
  assert.equal(result[0].id, 'solar');
  assert.equal(result[0].label, 'Solar');
  assert.equal(result[1].color, 'amber'); // invalid color falls back safely
  assert.equal(result[1].id, 'textile'); // invalid id regenerated from label
});

test('toggleLeadTag adds, removes, and honors max limit', () => {
  const t1 = { id: 'solar', label: 'Solar', color: 'amber' as const };
  const t2 = { id: 'seo', label: 'SEO', color: 'blue' as const };
  const added = toggleLeadTag([t1], t2);
  assert.equal(added.length, 2);
  const removed = toggleLeadTag(added, t1);
  assert.deepEqual(removed, [t2]);

  const full = Array.from({ length: MAX_LEAD_TAGS }, (_, i) => ({
    id: `t-${i}`,
    label: `T ${i}`,
    color: 'slate' as const,
  }));
  assert.equal(toggleLeadTag(full, { id: 'overflow', label: 'Overflow', color: 'rose' }).length, MAX_LEAD_TAGS);
});

test('collectUniqueLeadTags and leadMatchesTagFilter work accurately', () => {
  const leads = [
    { tags: [{ id: 'solar', label: 'Solar', color: 'amber' as const }] },
    { tags: [{ id: 'seo', label: 'SEO', color: 'blue' as const }, { id: 'solar', label: 'Solar', color: 'amber' as const }] },
    { tags: [] },
  ];
  const unique = collectUniqueLeadTags(leads);
  assert.deepEqual(
    unique.map((t) => t.id),
    ['seo', 'solar']
  );
  assert.equal(leadMatchesTagFilter(leads[0], 'all'), true);
  assert.equal(leadMatchesTagFilter(leads[0], 'solar'), true);
  assert.equal(leadMatchesTagFilter(leads[0], 'seo'), false);
  assert.equal(leadMatchesTagFilter(leads[2], 'untagged'), true);
  assert.equal(leadMatchesTagFilter(leads[0], 'untagged'), false);
});

test('computeSwimlaneMetrics and canDropLeadToStage compute accurate stage totals', () => {
  const metrics = computeSwimlaneMetrics(
    [
      { stage: 'proposal', expectedRevenue: 100000, probability: 50 },
      { stage: 'proposal', expectedRevenue: 50000, probability: 80 },
      { stage: 'won', expectedRevenue: 200000, probability: 100 },
    ],
    'proposal'
  );
  assert.deepEqual(metrics, {
    stage: 'proposal',
    count: 2,
    totalValue: 150000,
    weightedValue: 90000,
  });
  assert.equal(canDropLeadToStage('qualified', 'proposal'), true);
  assert.equal(canDropLeadToStage('proposal', 'proposal'), false);
});
