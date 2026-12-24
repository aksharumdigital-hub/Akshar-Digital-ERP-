import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  type Unsubscribe,
} from 'firebase/firestore';
import type { User } from 'firebase/auth';
import { db, handleFirestoreError, OperationType } from './firebase';
import {
  getDefaultProbabilityForStage,
  getPermissionPreset,
  PRIMARY_ADMIN_EMAIL,
  sanitizeEmployeeScreenshotPayload,
  sanitizeNotificationPayload,
  sanitizeTaskPayload,
  selectBestTeamMemberForUser,
  toTimestampMs,
} from './domain';
import type {
  AgencyMessage,
  AgencyTask,
  AppNotification,
  ApprovalItem,
  ApprovalStatus,
  AttendanceRecord,
  Client,
  CrmHistoryEntry,
  DirectMessage,
  EmployeeScreenshot,
  Expense,
  ExpenseStatus,
  HrDocument,
  HrHoliday,
  Invoice,
  InvoiceStatus,
  Lead,
  LeadActivityItem,
  LeadStage,
  LeaveRequest,
  LeaveStatus,
  MyDayShortcutId,
  PayrollRecord,
  PayrollStatus,
  Project,
  ProjectStatus,
  TaskStatus,
  TeamMember,
  TimesheetEntry,
  TimesheetStatus,
  WorkspaceUser,
} from '../types/crm';

// --- Live Subscriptions (bounded with limit, zero composite indexes needed) ---

export function subscribeCollection<T extends { id: string }>(
  collectionName: string,
  ownerId: string,
  onData: (items: T[]) => void,
  onError?: (err: Error) => void,
  maxDocs = 80
): Unsubscribe {
  const q = query(
    collection(db, collectionName),
    where('ownerId', '==', ownerId),
    limit(maxDocs)
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const rows = snapshot.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<T, 'id'>) }) as T);
      onData(rows);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, collectionName);
      } catch (wrapped) {
        onError?.(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );
}

/**
 * Subscribe to a workspace-visible directory collection (users, teamMembers, hrHolidays).
 */
export function subscribeDirectory<T extends { id: string }>(
  collectionName: string,
  onData: (items: T[]) => void,
  onError?: (err: Error) => void,
  maxDocs = 80
): Unsubscribe {
  const q = query(collection(db, collectionName), limit(maxDocs));
  return onSnapshot(
    q,
    (snapshot) => {
      const rows = snapshot.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<T, 'id'>) }) as T);
      onData(rows);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, collectionName);
      } catch (wrapped) {
        onError?.(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );
}

/**
 * Subscribe to records where user is either ownerId OR a secondary field (e.g. assignedToUid, recipientUid, memberUserId).
 * Merges and deduplicates two simple equality queries so no manual composite index is needed.
 */
export function subscribeOwnerOrShared<T extends { id: string }>(
  collectionName: string,
  userId: string,
  sharedField: string,
  onData: (items: T[]) => void,
  onError?: (err: Error) => void,
  maxDocs = 80
): Unsubscribe {
  let ownedRows: T[] = [];
  let sharedRows: T[] = [];

  const emitMerged = () => {
    const map = new Map<string, T>();
    for (const r of ownedRows) map.set(r.id, r);
    for (const r of sharedRows) map.set(r.id, r);
    onData(Array.from(map.values()));
  };

  const handleErr = (error: unknown) => {
    try {
      handleFirestoreError(error, OperationType.LIST, collectionName);
    } catch (wrapped) {
      onError?.(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
    }
  };

  const unsubOwned = onSnapshot(
    query(collection(db, collectionName), where('ownerId', '==', userId), limit(maxDocs)),
    (snapshot) => {
      ownedRows = snapshot.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<T, 'id'>) }) as T);
      emitMerged();
    },
    handleErr
  );

  const unsubShared = onSnapshot(
    query(collection(db, collectionName), where(sharedField, '==', userId), limit(maxDocs)),
    (snapshot) => {
      sharedRows = snapshot.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<T, 'id'>) }) as T);
      emitMerged();
    },
    handleErr
  );

  return () => {
    unsubOwned();
    unsubShared();
  };
}

/**
 * Subscribe to records where user matches ownerId OR any secondary UID field.
 * Merges simple single-field equality queries so no composite index is needed.
 */
export function subscribeOwnerOrSharedFields<T extends { id: string }>(
  collectionName: string,
  userId: string,
  sharedFields: string[],
  onData: (items: T[]) => void,
  onError?: (err: Error) => void,
  maxDocs = 80
): Unsubscribe {
  const buckets = new Map<string, T[]>();
  const fields = ['ownerId', ...sharedFields.filter((f) => f && f !== 'ownerId')];

  const emitMerged = () => {
    const map = new Map<string, T>();
    for (const rows of buckets.values()) {
      for (const r of rows) map.set(r.id, r);
    }
    onData(Array.from(map.values()));
  };

  const handleErr = (error: unknown) => {
    try {
      handleFirestoreError(error, OperationType.LIST, collectionName);
    } catch (wrapped) {
      onError?.(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
    }
  };

  const unsubs = fields.map((field) =>
    onSnapshot(
      query(collection(db, collectionName), where(field, '==', userId), limit(maxDocs)),
      (snapshot) => {
        buckets.set(
          field,
          snapshot.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<T, 'id'>) }) as T)
        );
        emitMerged();
      },
      handleErr
    )
  );

  return () => {
    for (const unsub of unsubs) unsub();
  };
}

/**
 * Subscribe only to teamMember records belonging to the caller (ownerId, linkedUserId, or matching lowercase email).
 */
export function subscribeOwnTeamMembers(
  userId: string,
  email: string,
  onData: (items: TeamMember[]) => void,
  onError?: (err: Error) => void,
  maxDocs = 40
): Unsubscribe {
  const emailLower = email.trim().toLowerCase();
  const buckets = new Map<string, TeamMember[]>();
  const filters: { key: string; field: string; value: string }[] = [
    { key: 'ownerId', field: 'ownerId', value: userId },
    { key: 'linkedUserId', field: 'linkedUserId', value: userId },
  ];
  if (emailLower) {
    filters.push({ key: 'email', field: 'email', value: emailLower });
  }

  const emitMerged = () => {
    const map = new Map<string, TeamMember>();
    for (const rows of buckets.values()) {
      for (const r of rows) map.set(r.id, r);
    }
    onData(Array.from(map.values()));
  };

  const handleErr = (error: unknown) => {
    try {
      handleFirestoreError(error, OperationType.LIST, 'teamMembers');
    } catch (wrapped) {
      onError?.(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
    }
  };

  const unsubs = filters.map((f) =>
    onSnapshot(
      query(collection(db, 'teamMembers'), where(f.field, '==', f.value), limit(maxDocs)),
      (snapshot) => {
        buckets.set(
          f.key,
          snapshot.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<TeamMember, 'id'>) }) as TeamMember)
        );
        emitMerged();
      },
      handleErr
    )
  );

  return () => {
    for (const unsub of unsubs) unsub();
  };
}

/**
 * Subscribe to workspace-wide admin_event notifications (admins only per firestore.rules).
 */
export function subscribeAdminNotifications(
  onData: (items: AppNotification[]) => void,
  onError?: (err: Error) => void,
  maxDocs = 200
): Unsubscribe {
  let cancelled = false;
  let activeUnsub: Unsubscribe = () => {};

  const emitSorted = (docs: { id: string; data: () => Record<string, unknown> }[]) => {
    const rows = docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<AppNotification, 'id'>) }) as AppNotification)
      .sort((a, b) => toTimestampMs(b.createdAt) - toTimestampMs(a.createdAt));
    onData(rows);
  };

  const reportError = (error: unknown) => {
    try {
      handleFirestoreError(error, OperationType.LIST, 'notifications');
    } catch (wrapped) {
      onError?.(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
    }
  };

  const startFallbackListener = () => {
    if (cancelled) return;
    const fallbackQuery = query(
      collection(db, 'notifications'),
      where('category', '==', 'admin_event'),
      limit(Math.max(maxDocs, 500))
    );
    activeUnsub = onSnapshot(
      fallbackQuery,
      (snapshot) => emitSorted(snapshot.docs),
      reportError
    );
  };

  const orderedQuery = query(
    collection(db, 'notifications'),
    where('category', '==', 'admin_event'),
    orderBy('createdAt', 'desc'),
    limit(maxDocs)
  );

  activeUnsub = onSnapshot(
    orderedQuery,
    (snapshot) => emitSorted(snapshot.docs),
    (error) => {
      const code =
        typeof error === 'object' && error !== null && 'code' in error
          ? String((error as { code?: unknown }).code)
          : '';
      if (code === 'failed-precondition') {
        startFallbackListener();
        return;
      }
      reportError(error);
    }
  );

  return () => {
    cancelled = true;
    activeUnsub();
  };
}

// --- User <-> Workforce Auto-Connection ---

export async function syncUserToWorkforce(user: User): Promise<string> {
  const displayName = (user.displayName || user.email?.split('@')[0] || 'Agency Member').trim();
  const email = (user.email || '').trim().toLowerCase();
  const userRef = doc(db, 'users', user.uid);

  let memberId = '';

  try {
    // 1. Query only teamMembers the caller is allowed to read (linkedUserId, ownerId, matching email).
    // Prefer an active CRM Admin record if duplicate profiles exist for the same person.
    const querySnaps = await Promise.all([
      getDocs(query(collection(db, 'teamMembers'), where('linkedUserId', '==', user.uid), limit(25))),
      getDocs(query(collection(db, 'teamMembers'), where('ownerId', '==', user.uid), limit(25))),
      ...(email
        ? [getDocs(query(collection(db, 'teamMembers'), where('email', '==', email), limit(25)))]
        : []),
    ]);
    const memberMap = new Map<
      string,
      {
        id: string;
        email: string;
        active: boolean;
        linkedUserId: string;
        permissions: TeamMember['permissions'];
        ownerId: string;
      }
    >();
    for (const snap of querySnaps) {
      for (const docSnap of snap.docs) {
        const d = docSnap.data();
        memberMap.set(docSnap.id, {
          id: docSnap.id,
          email: typeof d?.email === 'string' ? d.email : '',
          active: Boolean(d?.active),
          linkedUserId: typeof d?.linkedUserId === 'string' ? d.linkedUserId : '',
          permissions: d?.permissions,
          ownerId: typeof d?.ownerId === 'string' ? d.ownerId : '',
        });
      }
    }
    const candidateMembers = Array.from(memberMap.values());
    const matchedDoc = selectBestTeamMemberForUser(candidateMembers, user.uid, email);
    if (matchedDoc) {
      memberId = matchedDoc.id;
      if ((matchedDoc.ownerId === user.uid || !matchedDoc.linkedUserId) && matchedDoc.linkedUserId !== user.uid) {
        await updateDoc(doc(db, 'teamMembers', memberId), {
          linkedUserId: user.uid,
          updatedAt: serverTimestamp(),
        }).catch(() => {});
      }
    }

    // 2. Auto-create a connected Workforce profile if none exists yet
    const isPrimary = email === PRIMARY_ADMIN_EMAIL;
    if (!memberId) {
      const created = await addDoc(collection(db, 'teamMembers'), {
        name: displayName,
        email,
        role: isPrimary ? 'Admin' : 'Agency Member',
        department: isPrimary ? 'founding' : 'operation',
        employmentType: 'full_time',
        hourlyRate: 0,
        weeklyCapacityHours: 40,
        active: true,
        linkedUserId: user.uid,
        employeeCode: `EMP-${user.uid.slice(0, 4).toUpperCase()}`,
        managerName: '',
        joiningDate: new Date().toISOString().slice(0, 10),
        workMode: 'office',
        phone: '',
        monthlySalary: 0,
        notes: 'Connected automatically from Firebase account.',
        permissions: getPermissionPreset(isPrimary ? 'admin' : 'standard'),
        ownerId: user.uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      memberId = created.id;
    } else if (isPrimary) {
      const existingMemberSnap = await getDoc(doc(db, 'teamMembers', memberId));
      const existingMemberData = existingMemberSnap.data();
      if (existingMemberSnap.exists() && existingMemberData?.permissions?.crm !== 'admin') {
        await updateDoc(doc(db, 'teamMembers', memberId), {
          permissions: getPermissionPreset('admin'),
          updatedAt: serverTimestamp(),
        }).catch(() => {});
      }
    }

    // 4. Upsert /users/{uid} directory doc
    const existingUserSnap = await getDoc(userRef);
    if (existingUserSnap.exists()) {
      const prev = existingUserSnap.data();
      await updateDoc(userRef, {
        displayName: displayName || prev.displayName || 'Agency Member',
        email,
        memberId: memberId || prev.memberId || '',
        active: true,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(userRef, {
        uid: user.uid,
        displayName,
        email,
        role: 'Agency Member',
        functionalTeam: 'operation',
        businessUnit: 'ADCA',
        memberId,
        active: true,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (err) {
    console.warn('User-to-Workforce sync skipped:', err);
  }

  return memberId;
}

export async function linkUserAndMember(uid: string, memberId: string): Promise<void> {
  if (!uid || !memberId) return;
  await updateDoc(doc(db, 'teamMembers', memberId), {
    linkedUserId: uid,
    updatedAt: serverTimestamp(),
  });
  await updateDoc(doc(db, 'users', uid), {
    memberId,
    updatedAt: serverTimestamp(),
  });
}

export async function grantMemberCrmAdmin(
  member: TeamMember,
  matchedUid?: string
): Promise<void> {
  const nextPermissions = {
    ...getPermissionPreset('standard'),
    ...(member.permissions ?? {}),
    crm: 'admin' as const,
  };
  const nextLinkedUid = matchedUid || member.linkedUserId || '';
  await updateDoc(doc(db, 'teamMembers', member.id), {
    permissions: nextPermissions,
    linkedUserId: nextLinkedUid,
    active: true,
    updatedAt: serverTimestamp(),
  });
  if (nextLinkedUid) {
    await updateDoc(doc(db, 'users', nextLinkedUid), {
      memberId: member.id,
      updatedAt: serverTimestamp(),
    });
  }
}

export async function syncSelfMemberLink(uid: string, memberId: string): Promise<void> {
  if (!uid || !memberId) return;
  try {
    await updateDoc(doc(db, 'users', uid), {
      memberId,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `users/${uid}`);
  }
}

export async function syncAllDirectoryLinks(
  usersList: { uid: string; email: string; memberId?: string }[],
  membersList: TeamMember[]
): Promise<{ linkedCount: number; adminMissingCount: number }> {
  let linkedCount = 0;
  let adminMissingCount = 0;

  // Choose one canonical member per user (preferring active CRM Admin) so duplicates never overwrite users/{uid}.memberId.
  for (const u of usersList) {
    const bestMember = selectBestTeamMemberForUser(membersList, u.uid, u.email, u.memberId);
    if (!bestMember) continue;

    const needsMemberLink = bestMember.linkedUserId !== u.uid;
    const needsUserLink = u.memberId !== bestMember.id;
    if (needsMemberLink || needsUserLink) {
      if (needsMemberLink) {
        await updateDoc(doc(db, 'teamMembers', bestMember.id), {
          linkedUserId: u.uid,
          updatedAt: serverTimestamp(),
        });
      }
      if (needsUserLink) {
        await updateDoc(doc(db, 'users', u.uid), {
          memberId: bestMember.id,
          updatedAt: serverTimestamp(),
        });
      }
      linkedCount += 1;
    }
  }

  // Still attach linkedUserId on any extra unlinked duplicate matching a user's email
  for (const m of membersList) {
    const mEmail = (m.email || '').trim().toLowerCase();
    if (!m.linkedUserId && mEmail) {
      const matchedUser = usersList.find((u) => (u.email || '').trim().toLowerCase() === mEmail);
      if (matchedUser) {
        await updateDoc(doc(db, 'teamMembers', m.id), {
          linkedUserId: matchedUser.uid,
          updatedAt: serverTimestamp(),
        });
        linkedCount += 1;
      }
    }

    if (m.active && m.permissions?.crm !== 'admin') {
      const roleLower = (m.role || '').toLowerCase();
      if (roleLower.includes('admin') || roleLower.includes('founder') || roleLower.includes('owner')) {
        adminMissingCount += 1;
      }
    }
  }

  return { linkedCount, adminMissingCount };
}

// --- CRM Leads & Opportunities ---

export async function createLead(
  ownerId: string,
  data: Omit<Lead, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>
): Promise<string> {
  try {
    const ref = await addDoc(collection(db, 'leads'), {
      ...data,
      assignedToUid: data.assignedToUid ?? '',
      assignedToEmail: data.assignedToEmail ?? '',
      ownerId,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return ref.id;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, 'leads');
  }
}

export async function updateLead(
  leadId: string,
  data: Partial<Omit<Lead, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>>
): Promise<void> {
  try {
    await updateDoc(doc(db, 'leads', leadId), {
      ...data,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `leads/${leadId}`);
  }
}

export async function moveLeadStage(leadId: string, stage: LeadStage): Promise<void> {
  await updateLead(leadId, {
    stage,
    probability: getDefaultProbabilityForStage(stage),
  });
}

export async function deleteLead(leadId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'leads', leadId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `leads/${leadId}`);
  }
}

// --- Custom Lead Activities (Created per Lead, Assigned, Timed) ---

export async function createLeadActivity(
  ownerId: string,
  data: Omit<LeadActivityItem, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>
): Promise<string> {
  try {
    const ref = await addDoc(collection(db, 'leadActivities'), {
      ...data,
      ownerId,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return ref.id;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, 'leadActivities');
  }
}

export async function updateLeadActivity(
  activityId: string,
  data: Partial<Omit<LeadActivityItem, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>>
): Promise<void> {
  try {
    await updateDoc(doc(db, 'leadActivities', activityId), {
      ...data,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `leadActivities/${activityId}`);
  }
}

export async function deleteLeadActivity(activityId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'leadActivities', activityId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `leadActivities/${activityId}`);
  }
}

// --- CRM Audit History ---

export async function createCrmHistoryEntry(
  ownerId: string,
  data: Omit<CrmHistoryEntry, 'id' | 'ownerId' | 'createdAt'>
): Promise<string> {
  try {
    const ref = await addDoc(collection(db, 'crmHistory'), {
      ...data,
      entityLabel: data.entityLabel.trim().slice(0, 160) || 'CRM Record',
      summary: data.summary.trim().slice(0, 500) || 'Updated record.',
      actorName: data.actorName.trim().slice(0, 120) || 'Agency Member',
      actorEmail: (data.actorEmail || '').trim().toLowerCase(),
      assignedToUid: data.assignedToUid || '',
      leadId: data.leadId || '',
      ownerId,
      createdAt: serverTimestamp(),
    });
    return ref.id;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, 'crmHistory');
  }
}

// --- Notifications & Internal In-Mail ---

export async function createNotification(
  ownerId: string,
  data: Omit<AppNotification, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>
): Promise<string> {
  try {
    const clean = sanitizeNotificationPayload(ownerId, data);
    const ref = await addDoc(collection(db, 'notifications'), {
      ...clean,
      ownerId,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return ref.id;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, 'notifications');
  }
}

export async function markNotificationRead(notificationId: string, read: boolean): Promise<void> {
  try {
    await updateDoc(doc(db, 'notifications', notificationId), {
      read,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `notifications/${notificationId}`);
  }
}

export async function deleteNotification(notificationId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'notifications', notificationId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `notifications/${notificationId}`);
  }
}

// --- Check-In / Check-Out & Timesheets ---

export async function createTimesheetEntry(
  ownerId: string,
  data: Omit<TimesheetEntry, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>
): Promise<string> {
  try {
    const ref = await addDoc(collection(db, 'timesheets'), {
      ...data,
      ownerId,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return ref.id;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, 'timesheets');
  }
}

export async function updateTimesheetEntry(
  entryId: string,
  data: Partial<Omit<TimesheetEntry, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>>
): Promise<void> {
  try {
    await updateDoc(doc(db, 'timesheets', entryId), {
      ...data,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `timesheets/${entryId}`);
  }
}

export async function updateTimesheetStatus(entryId: string, status: TimesheetStatus): Promise<void> {
  await updateTimesheetEntry(entryId, { status });
}

export async function deleteTimesheetEntry(entryId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'timesheets', entryId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `timesheets/${entryId}`);
  }
}

// --- Workforce: Team Members ---

export async function createTeamMember(
  ownerId: string,
  data: Omit<TeamMember, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>
): Promise<string> {
  try {
    const { permissions, departments, ...rest } = data;
    const payload = {
      ...rest,
      email: (data.email || '').trim().toLowerCase(),
      ...(departments !== undefined ? { departments } : {}),
      ...(permissions !== undefined ? { permissions } : {}),
      linkedUserId: data.linkedUserId ?? '',
      ownerId,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    const ref = await addDoc(collection(db, 'teamMembers'), payload);
    return ref.id;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, 'teamMembers');
  }
}

export async function updateTeamMember(
  memberId: string,
  data: Omit<TeamMember, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>
): Promise<void> {
  try {
    const { permissions, departments, ...rest } = data;
    const trimmedLinkedUid = (data.linkedUserId ?? '').trim();
    const payload = {
      ...rest,
      email: (data.email || '').trim().toLowerCase(),
      ...(departments !== undefined ? { departments } : {}),
      ...(permissions !== undefined ? { permissions } : {}),
      linkedUserId: trimmedLinkedUid,
      updatedAt: serverTimestamp(),
    };
    await updateDoc(doc(db, 'teamMembers', memberId), payload);
    if (trimmedLinkedUid) {
      await updateDoc(doc(db, 'users', trimmedLinkedUid), {
        memberId,
        updatedAt: serverTimestamp(),
      }).catch(() => {});
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `teamMembers/${memberId}`);
  }
}

export async function toggleTeamMemberActive(memberId: string, active: boolean): Promise<void> {
  try {
    await updateDoc(doc(db, 'teamMembers', memberId), {
      active,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `teamMembers/${memberId}`);
  }
}

export async function updateTeamMemberDepartments(
  memberId: string,
  departments: TeamMember['departments'],
  nextPrimaryDepartment?: TeamMember['department']
): Promise<void> {
  try {
    const payload: Record<string, unknown> = {
      departments: departments ?? [],
      updatedAt: serverTimestamp(),
    };
    if (nextPrimaryDepartment !== undefined) {
      payload.department = nextPrimaryDepartment;
    }
    await updateDoc(doc(db, 'teamMembers', memberId), payload);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `teamMembers/${memberId}`);
  }
}

export async function deleteTeamMember(memberId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'teamMembers', memberId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `teamMembers/${memberId}`);
  }
}

// --- Workforce: Attendance ---

export async function createAttendanceRecord(
  ownerId: string,
  data: Omit<AttendanceRecord, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>
): Promise<string> {
  try {
    const ref = await addDoc(collection(db, 'attendance'), {
      ...data,
      memberUserId: data.memberUserId ?? '',
      ownerId,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return ref.id;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, 'attendance');
  }
}

export async function updateAttendanceRecord(
  recordId: string,
  data: Partial<
    Pick<
      AttendanceRecord,
      'status' | 'checkIn' | 'checkOut' | 'hoursWorked' | 'workMode' | 'calculatedFromShift' | 'notes'
    >
  >
): Promise<void> {
  try {
    await updateDoc(doc(db, 'attendance', recordId), {
      ...data,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `attendance/${recordId}`);
  }
}

export async function deleteAttendanceRecord(recordId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'attendance', recordId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `attendance/${recordId}`);
  }
}

// --- Workforce: Leave Requests ---

export async function createLeaveRequest(
  ownerId: string,
  data: Omit<LeaveRequest, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>
): Promise<string> {
  try {
    const ref = await addDoc(collection(db, 'leaveRequests'), {
      ...data,
      memberUserId: data.memberUserId ?? '',
      ownerId,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return ref.id;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, 'leaveRequests');
  }
}

export async function updateLeaveStatus(requestId: string, status: LeaveStatus): Promise<void> {
  try {
    await updateDoc(doc(db, 'leaveRequests', requestId), {
      status,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `leaveRequests/${requestId}`);
  }
}

export async function deleteLeaveRequest(requestId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'leaveRequests', requestId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `leaveRequests/${requestId}`);
  }
}

// --- HRMS: Payroll ---

export async function createPayrollRecord(
  ownerId: string,
  data: Omit<PayrollRecord, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>
): Promise<string> {
  try {
    const ref = await addDoc(collection(db, 'payrollRecords'), {
      ...data,
      ownerId,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return ref.id;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, 'payrollRecords');
  }
}

export async function updatePayrollStatus(recordId: string, status: PayrollStatus): Promise<void> {
  try {
    await updateDoc(doc(db, 'payrollRecords', recordId), {
      status,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `payrollRecords/${recordId}`);
  }
}

export async function deletePayrollRecord(recordId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'payrollRecords', recordId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `payrollRecords/${recordId}`);
  }
}

// --- HRMS: Holidays & Documents ---

export async function createHrHoliday(
  ownerId: string,
  data: Omit<HrHoliday, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>
): Promise<string> {
  try {
    const ref = await addDoc(collection(db, 'hrHolidays'), {
      ...data,
      ownerId,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return ref.id;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, 'hrHolidays');
  }
}

export async function deleteHrHoliday(holidayId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'hrHolidays', holidayId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `hrHolidays/${holidayId}`);
  }
}

export async function createHrDocument(
  ownerId: string,
  data: Omit<HrDocument, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>
): Promise<string> {
  try {
    const ref = await addDoc(collection(db, 'hrDocuments'), {
      ...data,
      ownerId,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return ref.id;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, 'hrDocuments');
  }
}

export async function deleteHrDocument(docId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'hrDocuments', docId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `hrDocuments/${docId}`);
  }
}

// --- Creative Agency ERP: Clients ---

export async function createClient(
  ownerId: string,
  data: Omit<Client, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>
): Promise<string> {
  try {
    const ref = await addDoc(collection(db, 'clients'), {
      ...data,
      ownerId,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return ref.id;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, 'clients');
  }
}

export async function updateClient(
  clientId: string,
  data: Partial<Omit<Client, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>>
): Promise<void> {
  try {
    await updateDoc(doc(db, 'clients', clientId), {
      ...data,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `clients/${clientId}`);
  }
}

export async function deleteClient(clientId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'clients', clientId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `clients/${clientId}`);
  }
}

// --- Creative Agency ERP: Projects ---

export async function createProject(
  ownerId: string,
  data: Omit<Project, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>
): Promise<string> {
  try {
    const ref = await addDoc(collection(db, 'projects'), {
      ...data,
      assignedToUid: data.assignedToUid ?? '',
      ownerId,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return ref.id;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, 'projects');
  }
}

export async function updateProject(
  projectId: string,
  data: Partial<Omit<Project, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>>
): Promise<void> {
  try {
    await updateDoc(doc(db, 'projects', projectId), {
      ...data,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `projects/${projectId}`);
  }
}

export async function updateProjectStatus(projectId: string, status: ProjectStatus): Promise<void> {
  await updateProject(projectId, { status });
}

export async function deleteProject(projectId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'projects', projectId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `projects/${projectId}`);
  }
}

// --- Creative Agency ERP: Team Discussions (Messages) ---

function appendOptionalChatFields(
  payload: Record<string, unknown>,
  data: {
    messageType?: AgencyMessage['messageType'];
    replyToId?: string;
    replyToAuthor?: string;
    replyToPreview?: string;
    forwarded?: boolean;
    poll?: AgencyMessage['poll'];
    attachment?: AgencyMessage['attachment'];
    contact?: AgencyMessage['contact'];
    location?: AgencyMessage['location'];
  }
) {
  if (data.messageType) payload.messageType = data.messageType;
  if (data.replyToId) {
    payload.replyToId = data.replyToId;
    if (data.replyToAuthor) payload.replyToAuthor = data.replyToAuthor.slice(0, 100);
    if (data.replyToPreview) payload.replyToPreview = data.replyToPreview.slice(0, 200);
  }
  if (data.forwarded === true) payload.forwarded = true;
  if (data.poll) {
    payload.poll = {
      question: data.poll.question.slice(0, 200),
      allowMultiple: Boolean(data.poll.allowMultiple),
      options: data.poll.options.slice(0, 8).map((o) => o.slice(0, 100)),
      votes: {},
    };
  }
  if (data.attachment) {
    payload.attachment = {
      kind: data.attachment.kind,
      title: data.attachment.title.slice(0, 120),
      url: data.attachment.url.slice(0, 500),
    };
  }
  if (data.contact) {
    const contactPayload: Record<string, unknown> = {
      name: data.contact.name.slice(0, 100),
      role: (data.contact.role ?? '').slice(0, 80),
      email: (data.contact.email ?? '').slice(0, 160),
      phone: (data.contact.phone ?? '').slice(0, 40),
    };
    if (data.contact.memberId) contactPayload.memberId = data.contact.memberId;
    payload.contact = contactPayload;
  }
  if (data.location) {
    payload.location = {
      label: data.location.label.slice(0, 120),
      address: (data.location.address ?? '').slice(0, 240),
      url: data.location.url.slice(0, 500),
    };
  }
}

export async function createAgencyMessage(
  ownerId: string,
  data: Omit<AgencyMessage, 'id' | 'ownerId' | 'createdAt'>
): Promise<string> {
  try {
    const payload: Record<string, unknown> = {
      channel: data.channel,
      body: data.body,
      authorName: data.authorName,
      authorEmail: data.authorEmail,
      linkedLeadId: data.linkedLeadId ?? '',
      linkedOrderId: data.linkedOrderId ?? '',
      ownerId,
      createdAt: serverTimestamp(),
    };
    appendOptionalChatFields(payload, data);
    const ref = await addDoc(collection(db, 'messages'), payload);
    return ref.id;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, 'messages');
  }
}

export async function updateAgencyMessageBody(messageId: string, body: string): Promise<void> {
  try {
    await updateDoc(doc(db, 'messages', messageId), {
      body: body.trim().slice(0, 2000),
      edited: true,
      editedAtMs: Date.now(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `messages/${messageId}`);
  }
}

export async function updateAgencyMessageReactions(
  messageId: string,
  nextReactions: Record<string, string>
): Promise<void> {
  try {
    await updateDoc(doc(db, 'messages', messageId), {
      reactions: nextReactions,
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `messages/${messageId}`);
  }
}

export async function setAgencyMessagePinned(messageId: string, pinned: boolean): Promise<void> {
  try {
    await updateDoc(doc(db, 'messages', messageId), { pinned });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `messages/${messageId}`);
  }
}

export async function updateAgencyMessagePoll(
  messageId: string,
  poll: NonNullable<AgencyMessage['poll']>
): Promise<void> {
  try {
    await updateDoc(doc(db, 'messages', messageId), { poll });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `messages/${messageId}`);
  }
}

export async function deleteAgencyMessage(messageId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'messages', messageId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `messages/${messageId}`);
  }
}

export async function createDirectMessage(
  ownerId: string,
  data: Omit<DirectMessage, 'id' | 'ownerId' | 'createdAt'>
): Promise<string> {
  try {
    const payload: Record<string, unknown> = {
      threadId: data.threadId,
      body: data.body,
      authorName: data.authorName,
      authorEmail: data.authorEmail,
      recipientUid: data.recipientUid,
      recipientName: data.recipientName,
      recipientEmail: data.recipientEmail ?? '',
      readByRecipient: false,
      ownerId,
      createdAt: serverTimestamp(),
    };
    if (data.linkedLeadId) payload.linkedLeadId = data.linkedLeadId;
    appendOptionalChatFields(payload, data);
    const ref = await addDoc(collection(db, 'directMessages'), payload);
    return ref.id;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, 'directMessages');
  }
}

export async function updateDirectMessageBody(dmId: string, body: string): Promise<void> {
  try {
    await updateDoc(doc(db, 'directMessages', dmId), {
      body: body.trim().slice(0, 2000),
      edited: true,
      editedAtMs: Date.now(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `directMessages/${dmId}`);
  }
}

export async function updateDirectMessageReactions(
  dmId: string,
  nextReactions: Record<string, string>
): Promise<void> {
  try {
    await updateDoc(doc(db, 'directMessages', dmId), {
      reactions: nextReactions,
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `directMessages/${dmId}`);
  }
}

export async function setDirectMessagePinned(dmId: string, pinned: boolean): Promise<void> {
  try {
    await updateDoc(doc(db, 'directMessages', dmId), { pinned });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `directMessages/${dmId}`);
  }
}

export async function updateDirectMessagePoll(
  dmId: string,
  poll: NonNullable<DirectMessage['poll']>
): Promise<void> {
  try {
    await updateDoc(doc(db, 'directMessages', dmId), { poll });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `directMessages/${dmId}`);
  }
}

export async function markDirectMessageRead(dmId: string): Promise<void> {
  try {
    await updateDoc(doc(db, 'directMessages', dmId), {
      readByRecipient: true,
      readAtMs: Date.now(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `directMessages/${dmId}`);
  }
}

export async function deleteDirectMessage(dmId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'directMessages', dmId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `directMessages/${dmId}`);
  }
}

// --- Creative Agency ERP: Finance (Invoices & Expenses) ---

export async function createInvoice(
  ownerId: string,
  data: Omit<Invoice, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>
): Promise<string> {
  try {
    const ref = await addDoc(collection(db, 'invoices'), {
      ...data,
      ownerId,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return ref.id;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, 'invoices');
  }
}

export async function updateInvoice(
  invoiceId: string,
  data: Partial<Omit<Invoice, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>>
): Promise<void> {
  try {
    await updateDoc(doc(db, 'invoices', invoiceId), {
      ...data,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `invoices/${invoiceId}`);
  }
}

export async function updateInvoiceStatus(
  invoiceId: string,
  status: InvoiceStatus,
  amountPaid?: number
): Promise<void> {
  const payload: Partial<Omit<Invoice, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>> = { status };
  if (typeof amountPaid === 'number') payload.amountPaid = amountPaid;
  await updateInvoice(invoiceId, payload);
}

export async function deleteInvoice(invoiceId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'invoices', invoiceId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `invoices/${invoiceId}`);
  }
}

export async function createExpense(
  ownerId: string,
  data: Omit<Expense, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>
): Promise<string> {
  try {
    const ref = await addDoc(collection(db, 'expenses'), {
      ...data,
      ownerId,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return ref.id;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, 'expenses');
  }
}

export async function updateExpenseStatus(expenseId: string, status: ExpenseStatus): Promise<void> {
  try {
    await updateDoc(doc(db, 'expenses', expenseId), {
      status,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `expenses/${expenseId}`);
  }
}

export async function deleteExpense(expenseId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'expenses', expenseId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `expenses/${expenseId}`);
  }
}

// --- Creative Agency ERP: Creative Approvals ---

export async function createApproval(
  ownerId: string,
  data: Omit<ApprovalItem, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>
): Promise<string> {
  try {
    const ref = await addDoc(collection(db, 'approvals'), {
      ...data,
      ownerId,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return ref.id;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, 'approvals');
  }
}

export async function updateApprovalStatus(
  approvalId: string,
  status: ApprovalStatus
): Promise<void> {
  try {
    await updateDoc(doc(db, 'approvals', approvalId), {
      status,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `approvals/${approvalId}`);
  }
}

export async function deleteApproval(approvalId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'approvals', approvalId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `approvals/${approvalId}`);
  }
}

// --- Creative Agency ERP: Task Management (with Check-In / Check-Out) ---

export async function createTask(
  ownerId: string,
  data: Omit<AgencyTask, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>
): Promise<string> {
  const clean = sanitizeTaskPayload(data);
  try {
    const ref = await addDoc(collection(db, 'tasks'), {
      ...clean,
      ownerId,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return ref.id;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, 'tasks');
  }
}

export async function updateTask(
  taskId: string,
  data: Partial<Omit<AgencyTask, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>>
): Promise<void> {
  try {
    await updateDoc(doc(db, 'tasks', taskId), {
      ...data,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `tasks/${taskId}`);
  }
}

export async function updateTaskStatus(taskId: string, status: TaskStatus): Promise<void> {
  await updateTask(taskId, { status });
}

export async function deleteTask(taskId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'tasks', taskId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `tasks/${taskId}`);
  }
}

// --- Per-User Preferences (Customized My Day Shortcuts) ---

export function subscribeUserPreferences(
  uid: string,
  onData: (shortcuts: MyDayShortcutId[] | null) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const ref = doc(db, 'userPreferences', uid);
  return onSnapshot(
    ref,
    (snap) => {
      if (!snap.exists()) {
        onData(null);
        return;
      }
      const data = snap.data();
      onData(Array.isArray(data?.myDayShortcuts) ? (data.myDayShortcuts as MyDayShortcutId[]) : null);
    },
    (err) => {
      if (onError) onError(err);
    }
  );
}

export async function saveUserMyDayShortcuts(
  uid: string,
  shortcuts: MyDayShortcutId[]
): Promise<void> {
  try {
    await setDoc(doc(db, 'userPreferences', uid), {
      uid,
      myDayShortcuts: shortcuts.slice(0, 14),
      ownerId: uid,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `userPreferences/${uid}`);
  }
}

// --- Employee Screen Captures (5-minute interval work monitoring) ---

export async function createEmployeeScreenshot(
  ownerId: string,
  data: Omit<EmployeeScreenshot, 'id' | 'ownerId' | 'createdAt'>
): Promise<string> {
  const clean = sanitizeEmployeeScreenshotPayload({
    ...data,
    userId: ownerId,
  });
  try {
    const ref = await addDoc(collection(db, 'employeeScreenshots'), {
      ...clean,
      ownerId,
      createdAt: serverTimestamp(),
    });
    return ref.id;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, 'employeeScreenshots');
  }
}

export async function deleteEmployeeScreenshot(shotId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'employeeScreenshots', shotId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `employeeScreenshots/${shotId}`);
  }
}

export type { WorkspaceUser };
