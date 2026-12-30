import test from 'node:test';
import assert from 'node:assert/strict';
import {
  cloneDefaultActivityConfig,
  createActivityTitle,
  createActivityType,
  deleteActivityTitle,
  deleteActivityType,
  findActivityTitleMatch,
  isValidActivityTypeId,
  makeUniqueActivityConfigId,
  mergeActivityTypeOptions,
  resolveActivityTypeLabel,
  sanitizeActivityConfig,
  updateActivityTitle,
  updateActivityType,
} from './activityConfig';

test('activityConfig CRUD for types handles create, rename, duplicates, and last-item guard', () => {
  const initial = cloneDefaultActivityConfig();
  assert.ok(initial.types.length >= 11);

  const created = createActivityType(initial, '  Site   Visit  ');
  assert.equal(created.ok, true);
  if (!created.ok) return;
  assert.equal(created.createdId, 'site_visit');
  assert.equal(isValidActivityTypeId(created.createdId!), true);
  assert.equal(created.config.types.at(-1)?.label, 'Site Visit');

  // Duplicate case-insensitive rejected
  const dup = createActivityType(created.config, 'site visit');
  assert.equal(dup.ok, false);

  // Empty rejected
  const empty = createActivityType(created.config, '   ');
  assert.equal(empty.ok, false);

  // Update preserves ID while updating label
  const updated = updateActivityType(created.config, 'site_visit', 'Client Site Visit');
  assert.equal(updated.ok, true);
  if (!updated.ok) return;
  assert.equal(updated.config.types.find((t) => t.id === 'site_visit')?.label, 'Client Site Visit');

  // Deleting a type referenced by a title reassigns defaultTypeId to first remaining type
  const withLinkedTitle = createActivityTitle(updated.config, 'On-site Inspection', 'site_visit');
  assert.equal(withLinkedTitle.ok, true);
  if (!withLinkedTitle.ok) return;

  const afterDelete = deleteActivityType(withLinkedTitle.config, 'site_visit');
  assert.equal(afterDelete.ok, true);
  if (!afterDelete.ok) return;
  assert.equal(
    afterDelete.config.types.some((t) => t.id === 'site_visit'),
    false
  );
  const titleAfter = afterDelete.config.titles.find((t) => t.label === 'On-site Inspection');
  assert.equal(titleAfter?.defaultTypeId, afterDelete.config.types[0].id);

  // Last remaining type cannot be deleted
  const singleTypeConfig = { types: [{ id: 'call', label: 'Call' }], titles: [] };
  const blocked = deleteActivityType(singleTypeConfig, 'call');
  assert.equal(blocked.ok, false);
});

test('activityConfig CRUD for titles handles create, update, delete, and lookup', () => {
  const initial = cloneDefaultActivityConfig();

  const created = createActivityTitle(initial, 'Quarterly Review Call', 'call');
  assert.equal(created.ok, true);
  if (!created.ok) return;
  assert.equal(created.createdId, 'quarterly_review_call');

  const dup = createActivityTitle(created.config, 'quarterly review call', 'email');
  assert.equal(dup.ok, false);

  const updated = updateActivityTitle(
    created.config,
    created.createdId!,
    'QBR Strategy Meeting',
    'meeting'
  );
  assert.equal(updated.ok, true);
  if (!updated.ok) return;

  const match = findActivityTitleMatch(updated.config.titles, '  qbr strategy meeting ');
  assert.equal(match?.defaultTypeId, 'meeting');

  const deleted = deleteActivityTitle(updated.config, created.createdId!);
  assert.equal(deleted.ok, true);
  if (!deleted.ok) return;
  assert.equal(findActivityTitleMatch(deleted.config.titles, 'QBR Strategy Meeting'), null);
});

test('sanitizeActivityConfig repairs malformed data and preserves unique valid IDs', () => {
  const sanitized = sanitizeActivityConfig({
    types: [
      { id: 'BAD ID!!', label: 'Demo Call' },
      { id: 'demo_call', label: 'demo call' }, // duplicate label
      { id: '', label: 'Webinar' },
    ],
    titles: [
      { id: 't1', label: 'Product Demo', defaultTypeId: 'deleted_type' },
      { id: 't2', label: '   ', defaultTypeId: 'webinar' },
    ],
  });

  assert.equal(sanitized.types.length, 2);
  assert.equal(sanitized.types[0].id, 'demo_call');
  assert.equal(sanitized.types[1].id, 'webinar');
  assert.equal(sanitized.titles.length, 1);
  assert.equal(sanitized.titles[0].defaultTypeId, 'demo_call');

  const fallback = sanitizeActivityConfig({ types: [] });
  assert.ok(fallback.types.length >= 11);
  assert.ok(fallback.titles.length >= 22);
});

test('makeUniqueActivityConfigId, resolveActivityTypeLabel, and mergeActivityTypeOptions work safely', () => {
  const id = makeUniqueActivityConfigId('Site Visit!', ['site_visit', 'site_visit_2'], 'type');
  assert.equal(id, 'site_visit_3');

  const customTypes = [{ id: 'demo', label: 'Live Demo' }];
  assert.equal(resolveActivityTypeLabel('demo', customTypes), 'Live Demo');
  assert.equal(resolveActivityTypeLabel('whatsapp', customTypes), 'WhatsApp');
  assert.equal(resolveActivityTypeLabel('site_survey', customTypes), 'Site Survey');

  const merged = mergeActivityTypeOptions(customTypes, ['demo', 'site_survey']);
  assert.equal(merged.length, 2);
  assert.equal(merged[1].label, 'Site Survey');
});
