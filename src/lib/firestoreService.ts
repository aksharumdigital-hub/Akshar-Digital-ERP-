import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  type Unsubscribe,
} from 'firebase/firestore';
import type { User } from 'firebase/auth';
import { db, handleFirestoreError, OperationType } from './firebase';
import { getDefaultProbabilityForStage } from './domain';
import type {
  AppNotification,
  AttendanceRecord,
  HrDocument,
  HrHoliday,
  Lead,
  LeadActivityItem,
  LeadStage,
  LeaveRequest,
  LeaveStatus,
  PayrollRecord,
  PayrollStatus,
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

// --- User <-> Workforce Auto-Connection ---

export async function syncUserToWorkforce(user: User): Promise<string> {
  const displayName = (user.displayName || user.email?.split('@')[0] || 'Agency Member').trim();
  const email = (user.email || '').trim().toLowerCase();
  const userRef = doc(db, 'users', user.uid);

  let memberId = '';

  try {
    // 1. Check if already linked by linkedUserId
    const byUidSnap = await getDocs(
      query(collection(db, 'teamMembers'), where('linkedUserId', '==', user.uid), limit(1))
    );
    if (!byUidSnap.empty) {
      memberId = byUidSnap.docs[0].id;
    } else if (email) {
      // 2. Check existing member by email (exact or case-insensitive fallback)
      const byEmailSnap = await getDocs(
        query(collection(db, 'teamMembers'), where('email', '==', email), limit(1))
      );
      let matchedDoc = byEmailSnap.empty ? null : byEmailSnap.docs[0];
      if (!matchedDoc) {
        const dirSnap = await getDocs(query(collection(db, 'teamMembers'), limit(80)));
        matchedDoc =
          dirSnap.docs.find((docSnap) => {
            const rawEmail = docSnap.data()?.email;
            return typeof rawEmail === 'string' && rawEmail.trim().toLowerCase() === email;
          }) ?? null;
      }
      if (matchedDoc) {
        memberId = matchedDoc.id;
        const d = matchedDoc.data();
        if (d.ownerId === user.uid || !d.linkedUserId) {
          await updateDoc(doc(db, 'teamMembers', memberId), {
            linkedUserId: user.uid,
            updatedAt: serverTimestamp(),
          }).catch(() => {});
        }
      }
    }

    // 3. Auto-create a connected Workforce profile if none exists yet
    if (!memberId) {
      const created = await addDoc(collection(db, 'teamMembers'), {
        name: displayName,
        email,
        role: 'Agency Member',
        department: 'operation',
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
        ownerId: user.uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      memberId = created.id;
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

// --- Notifications & Internal In-Mail ---

export async function createNotification(
  ownerId: string,
  data: Omit<AppNotification, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>
): Promise<string> {
  try {
    const ref = await addDoc(collection(db, 'notifications'), {
      ...data,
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
    const ref = await addDoc(collection(db, 'teamMembers'), {
      ...data,
      linkedUserId: data.linkedUserId ?? '',
      ownerId,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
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
    await updateDoc(doc(db, 'teamMembers', memberId), {
      ...data,
      linkedUserId: data.linkedUserId ?? '',
      updatedAt: serverTimestamp(),
    });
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

export type { WorkspaceUser };
