import { doc, getDoc, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore';
import { auth, db, handleFirestoreError, OperationType } from './firebase';
import { MAX_SETTING_PAYLOAD_CHARS, type WorkspaceSettingKey } from './workspaceSettingsPure';

export {
  DEFAULT_PROJECT_RATES,
  DEFAULT_SALES_PDF_TERMS,
  MAX_SETTING_PAYLOAD_CHARS,
  resolveProjectHourlyRate,
  sanitizeProjectRatesConfig,
  sanitizeQuotationTemplate,
  sanitizeSalesPdfTerms,
  type ProjectRatesConfig,
  type QuotationTemplate,
  type SalesPdfTermsConfig,
  type WorkspaceSettingKey,
} from './workspaceSettingsPure';

const sessionSettingCache = new Map<WorkspaceSettingKey, unknown>();
const knownExistingDocs = new Set<WorkspaceSettingKey>();
const migratedKeys = new Set<WorkspaceSettingKey>();
const inFlightLoads = new Map<WorkspaceSettingKey, Promise<unknown>>();
const inFlightSaves = new Map<WorkspaceSettingKey, Promise<void>>();

function getFirestoreErrorCode(err: unknown): string {
  if (typeof err === 'object' && err !== null && 'code' in err) {
    return String((err as { code?: unknown }).code);
  }
  return '';
}

function readLegacyLocalStorage<T>(storageKey?: string): { found: boolean; value: T | null } {
  if (!storageKey || typeof window === 'undefined') return { found: false, value: null };
  try {
    const raw = window.localStorage.getItem(storageKey);
    if (!raw) return { found: false, value: null };
    return { found: true, value: JSON.parse(raw) as T };
  } catch {
    return { found: false, value: null };
  }
}

/**
 * Lazy one-time fetch for shared workspace settings stored in Firestore (`workspaceSettings/{key}`).
 * Deduplicates concurrent in-flight loads (including React StrictMode double mounts) and reads
 * Firestore at most once per key per browser session unless `forceRefresh` is true.
 */
export async function loadWorkspaceSetting<T>(
  key: WorkspaceSettingKey,
  fallback: T,
  options?: { legacyLocalStorageKey?: string; currentUserUid?: string; forceRefresh?: boolean }
): Promise<T> {
  if (!options?.forceRefresh && sessionSettingCache.has(key)) {
    return sessionSettingCache.get(key) as T;
  }

  if (!options?.forceRefresh && inFlightLoads.has(key)) {
    return (await inFlightLoads.get(key)) as T;
  }

  const task = (async (): Promise<T> => {
    const actorUid = auth.currentUser?.uid || options?.currentUserUid || '';
    let firestoreChecked = false;
    let firestoreExists = false;

    if (actorUid && auth.currentUser) {
      try {
        const ref = doc(db, 'workspaceSettings', key);
        const snap = await getDoc(ref);
        firestoreChecked = true;
        if (snap.exists()) {
          firestoreExists = true;
          knownExistingDocs.add(key);
          const rawPayload = snap.data()?.payload;
          if (typeof rawPayload === 'string' && rawPayload.trim()) {
            const parsed = JSON.parse(rawPayload) as T;
            sessionSettingCache.set(key, parsed);
            return parsed;
          }
        }
      } catch {
        // Fall back safely if offline, rules propagating, or unauthenticated
      }
    }

    const legacy = readLegacyLocalStorage<T>(options?.legacyLocalStorageKey);
    if (legacy.found && legacy.value !== null) {
      if (firestoreChecked) {
        sessionSettingCache.set(key, legacy.value);
      }
      // Migrate once from localStorage ONLY after confirming Firestore has no document yet
      if (firestoreChecked && !firestoreExists && actorUid && !migratedKeys.has(key)) {
        migratedKeys.add(key);
        void saveWorkspaceSetting(key, legacy.value, actorUid).catch((err) => {
          migratedKeys.delete(key);
          console.warn(
            `Skipped background migration for workspaceSettings/${key}:`,
            err instanceof Error ? err.message : String(err)
          );
        });
      }
      return legacy.value;
    }

    if (firestoreChecked) {
      sessionSettingCache.set(key, fallback);
    }
    return fallback;
  })();

  inFlightLoads.set(key, task);
  try {
    return await task;
  } finally {
    inFlightLoads.delete(key);
  }
}

async function performSaveWorkspaceSetting<T>(
  key: WorkspaceSettingKey,
  value: T,
  currentUserUid: string
): Promise<void> {
  const actorUid = auth.currentUser?.uid || currentUserUid;
  if (!actorUid) return;

  const serialized = JSON.stringify(value);
  if (serialized.length > MAX_SETTING_PAYLOAD_CHARS) {
    throw new Error(`Setting "${key}" exceeds the ${MAX_SETTING_PAYLOAD_CHARS}-character sync limit.`);
  }

  sessionSettingCache.set(key, value);
  const ref = doc(db, 'workspaceSettings', key);
  let activeOp: OperationType = OperationType.GET;

  const runUpdate = async () => {
    activeOp = OperationType.UPDATE;
    await updateDoc(ref, {
      payload: serialized,
      updatedByUid: actorUid,
      updatedAt: serverTimestamp(),
    });
    knownExistingDocs.add(key);
  };

  const runCreate = async () => {
    activeOp = OperationType.CREATE;
    await setDoc(ref, {
      payload: serialized,
      ownerId: actorUid,
      updatedByUid: actorUid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    knownExistingDocs.add(key);
  };

  try {
    if (knownExistingDocs.has(key)) {
      try {
        await runUpdate();
        return;
      } catch (updateErr) {
        if (getFirestoreErrorCode(updateErr) !== 'not-found') {
          throw updateErr;
        }
        knownExistingDocs.delete(key);
        await runCreate();
        return;
      }
    }

    activeOp = OperationType.GET;
    const snap = await getDoc(ref);
    if (snap.exists()) {
      knownExistingDocs.add(key);
      await runUpdate();
    } else {
      try {
        await runCreate();
      } catch (createErr) {
        // Handle concurrent create from another tab/session: Firestore evaluates setDoc on an
        // existing document as an update, which rejects createdAt/ownerId changes.
        if (getFirestoreErrorCode(createErr) === 'permission-denied') {
          await runUpdate();
          return;
        }
        throw createErr;
      }
    }
  } catch (err) {
    handleFirestoreError(err, activeOp, `workspaceSettings/${key}`);
  }
}

export async function saveWorkspaceSetting<T>(
  key: WorkspaceSettingKey,
  value: T,
  currentUserUid: string
): Promise<void> {
  const prev = inFlightSaves.get(key) || Promise.resolve();
  const next = prev
    .catch(() => {})
    .then(() => performSaveWorkspaceSetting(key, value, currentUserUid));
  inFlightSaves.set(key, next);
  try {
    await next;
  } finally {
    if (inFlightSaves.get(key) === next) {
      inFlightSaves.delete(key);
    }
  }
}
