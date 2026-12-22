import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  updateDoc,
  where,
  type Unsubscribe,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from './firebase';
import { getDefaultProbabilityForStage } from './domain';
import type {
  AttendanceRecord,
  Lead,
  LeadStage,
  LeaveRequest,
  LeaveStatus,
  TeamMember,
} from '../types/crm';

// --- Live Subscription (strictly owner-scoped & bounded with limit) ---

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

// --- CRM Leads & Opportunities ---

export async function createLead(
  ownerId: string,
  data: Omit<Lead, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>
): Promise<string> {
  try {
    const ref = await addDoc(collection(db, 'leads'), {
      ...data,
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

// --- Workforce: Team Members ---

export async function createTeamMember(
  ownerId: string,
  data: Omit<TeamMember, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>
): Promise<string> {
  try {
    const ref = await addDoc(collection(db, 'teamMembers'), {
      ...data,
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
  data: Pick<AttendanceRecord, 'status' | 'checkIn' | 'checkOut' | 'hoursWorked' | 'notes'>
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

