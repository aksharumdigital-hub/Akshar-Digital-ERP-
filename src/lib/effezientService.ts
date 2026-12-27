import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  runTransaction,
  serverTimestamp,
  updateDoc,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from './firebase';
import { pruneUndefinedFields } from './domain';
import {
  appendStockDeductedMarker,
  STOCK_DEDUCTED_MARKER,
  type PlannedStockDeduction,
} from './effezientOps';
import {
  fetchCollectionOnce,
  fetchDirectoryOnce,
  fetchOwnerOrSharedOnce,
} from './firestoreService';
import type {
  AmcContract,
  EquipmentAsset,
  FieldVisit,
  InventoryItem,
  SalesOrder,
  SalesOrderStatus,
  ServiceTicket,
  ServiceTicketStatus,
  TourPlan,
  TourPlanStatus,
} from '../types/crm';

// --- One-Time Lazy Loaders (free-tier quota friendly) ---

export async function fetchTourPlansOnce(isAdmin: boolean, uid: string): Promise<TourPlan[]> {
  return isAdmin
    ? fetchDirectoryOnce<TourPlan>('tourPlans', 60)
    : fetchOwnerOrSharedOnce<TourPlan>('tourPlans', uid, 'repUid', 40);
}

export async function fetchFieldVisitsOnce(isAdmin: boolean, uid: string): Promise<FieldVisit[]> {
  return isAdmin
    ? fetchDirectoryOnce<FieldVisit>('fieldVisits', 80)
    : fetchOwnerOrSharedOnce<FieldVisit>('fieldVisits', uid, 'repUid', 40);
}

export async function fetchServiceTicketsOnce(isAdmin: boolean, uid: string): Promise<ServiceTicket[]> {
  return isAdmin
    ? fetchDirectoryOnce<ServiceTicket>('serviceTickets', 80)
    : fetchOwnerOrSharedOnce<ServiceTicket>('serviceTickets', uid, 'engineerUid', 40);
}

export async function fetchAmcContractsOnce(isAdmin: boolean, uid: string): Promise<AmcContract[]> {
  return isAdmin
    ? fetchDirectoryOnce<AmcContract>('amcContracts', 60)
    : fetchCollectionOnce<AmcContract>('amcContracts', uid, 40);
}

export async function fetchEquipmentAssetsOnce(isAdmin: boolean, uid: string): Promise<EquipmentAsset[]> {
  return isAdmin
    ? fetchDirectoryOnce<EquipmentAsset>('equipmentAssets', 80)
    : fetchCollectionOnce<EquipmentAsset>('equipmentAssets', uid, 40);
}

export async function fetchInventoryItemsOnce(isAdmin: boolean, uid: string): Promise<InventoryItem[]> {
  return isAdmin
    ? fetchDirectoryOnce<InventoryItem>('inventoryItems', 100)
    : fetchCollectionOnce<InventoryItem>('inventoryItems', uid, 60);
}

export async function fetchSalesOrdersOnce(isAdmin: boolean, uid: string): Promise<SalesOrder[]> {
  return isAdmin
    ? fetchDirectoryOnce<SalesOrder>('salesOrders', 80)
    : fetchCollectionOnce<SalesOrder>('salesOrders', uid, 40);
}

// --- Tour Plans CRUD ---

export async function createTourPlan(
  ownerId: string,
  payload: Omit<TourPlan, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>
): Promise<string> {
  try {
    const clean = pruneUndefinedFields({
      ...payload,
      title: payload.title.trim().slice(0, 140),
      territory: payload.territory.trim().slice(0, 100),
      repName: payload.repName.trim().slice(0, 100),
      notes: (payload.notes || '').trim().slice(0, 1000),
      ownerId,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    const ref = await addDoc(collection(db, 'tourPlans'), clean);
    return ref.id;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, 'tourPlans');
  }
}

export async function updateTourPlanStatus(id: string, status: TourPlanStatus): Promise<void> {
  try {
    await updateDoc(doc(db, 'tourPlans', id), { status, updatedAt: serverTimestamp() });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `tourPlans/${id}`);
  }
}

export async function incrementTourPlanVisits(id: string, nextCount: number): Promise<void> {
  try {
    await updateDoc(doc(db, 'tourPlans', id), {
      completedVisits: Math.max(0, Math.round(nextCount)),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `tourPlans/${id}`);
  }
}

export async function deleteTourPlan(id: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'tourPlans', id));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `tourPlans/${id}`);
  }
}

// --- Field Visits CRUD ---

export async function createFieldVisit(
  ownerId: string,
  payload: Omit<FieldVisit, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>
): Promise<string> {
  try {
    const clean = pruneUndefinedFields({
      ...payload,
      clientName: payload.clientName.trim().slice(0, 120),
      locationLabel: payload.locationLabel.trim().slice(0, 180),
      repName: payload.repName.trim().slice(0, 100),
      notes: (payload.notes || '').trim().slice(0, 1200),
      ownerId,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    const ref = await addDoc(collection(db, 'fieldVisits'), clean);
    return ref.id;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, 'fieldVisits');
  }
}

export async function markFieldVisitExpenseClaimed(id: string): Promise<void> {
  try {
    await updateDoc(doc(db, 'fieldVisits', id), {
      expenseClaimed: true,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `fieldVisits/${id}`);
  }
}

export async function deleteFieldVisit(id: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'fieldVisits', id));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `fieldVisits/${id}`);
  }
}

// --- Field Service Tickets CRUD ---

export async function createServiceTicket(
  ownerId: string,
  payload: Omit<ServiceTicket, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>
): Promise<string> {
  try {
    const clean = pruneUndefinedFields({
      ...payload,
      ticketNumber: payload.ticketNumber.trim().slice(0, 40),
      title: payload.title.trim().slice(0, 160),
      clientName: payload.clientName.trim().slice(0, 120),
      equipmentName: payload.equipmentName.trim().slice(0, 120),
      engineerName: payload.engineerName.trim().slice(0, 100),
      visitNotes: (payload.visitNotes || '').trim().slice(0, 1200),
      ownerId,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    const ref = await addDoc(collection(db, 'serviceTickets'), clean);
    return ref.id;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, 'serviceTickets');
  }
}

export async function updateServiceTicketStatus(
  id: string,
  status: ServiceTicketStatus,
  resolvedAtIso = ''
): Promise<void> {
  try {
    await updateDoc(doc(db, 'serviceTickets', id), {
      status,
      resolvedAtIso,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `serviceTickets/${id}`);
  }
}

export async function deleteServiceTicket(id: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'serviceTickets', id));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `serviceTickets/${id}`);
  }
}

// --- AMC Contracts CRUD ---

export async function createAmcContract(
  ownerId: string,
  payload: Omit<AmcContract, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>
): Promise<string> {
  try {
    const clean = pruneUndefinedFields({
      ...payload,
      contractNumber: payload.contractNumber.trim().slice(0, 40),
      clientName: payload.clientName.trim().slice(0, 120),
      equipmentName: payload.equipmentName.trim().slice(0, 120),
      notes: (payload.notes || '').trim().slice(0, 1000),
      ownerId,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    const ref = await addDoc(collection(db, 'amcContracts'), clean);
    return ref.id;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, 'amcContracts');
  }
}

export async function logAmcPreventiveVisit(id: string, nextCompleted: number): Promise<void> {
  try {
    await updateDoc(doc(db, 'amcContracts', id), {
      visitsCompleted: Math.max(0, Math.round(nextCompleted)),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `amcContracts/${id}`);
  }
}

export async function deleteAmcContract(id: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'amcContracts', id));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `amcContracts/${id}`);
  }
}

// --- Equipment Assets CRUD ---

export async function createEquipmentAsset(
  ownerId: string,
  payload: Omit<EquipmentAsset, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>
): Promise<string> {
  try {
    const clean = pruneUndefinedFields({
      ...payload,
      serialNumber: payload.serialNumber.trim().slice(0, 60),
      name: payload.name.trim().slice(0, 120),
      model: payload.model.trim().slice(0, 100),
      clientName: payload.clientName.trim().slice(0, 120),
      notes: (payload.notes || '').trim().slice(0, 1000),
      ownerId,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    const ref = await addDoc(collection(db, 'equipmentAssets'), clean);
    return ref.id;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, 'equipmentAssets');
  }
}

export async function deleteEquipmentAsset(id: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'equipmentAssets', id));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `equipmentAssets/${id}`);
  }
}

// --- Inventory SKUs CRUD ---

export async function createInventoryItem(
  ownerId: string,
  payload: Omit<InventoryItem, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>
): Promise<string> {
  try {
    const clean = pruneUndefinedFields({
      ...payload,
      sku: payload.sku.trim().slice(0, 40),
      name: payload.name.trim().slice(0, 140),
      unit: payload.unit.trim().slice(0, 24),
      warehouseBin: (payload.warehouseBin || '').trim().slice(0, 40),
      notes: (payload.notes || '').trim().slice(0, 800),
      ownerId,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    const ref = await addDoc(collection(db, 'inventoryItems'), clean);
    return ref.id;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, 'inventoryItems');
  }
}

export async function adjustInventoryStock(id: string, nextQty: number): Promise<void> {
  try {
    await updateDoc(doc(db, 'inventoryItems', id), {
      stockQty: Math.max(0, Math.round(nextQty)),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `inventoryItems/${id}`);
  }
}

export async function deleteInventoryItem(id: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'inventoryItems', id));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `inventoryItems/${id}`);
  }
}

// --- Sales Orders CRUD (uses existing /salesOrders collection & rules) ---

export async function createSalesOrder(
  ownerId: string,
  payload: Omit<SalesOrder, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>
): Promise<string> {
  try {
    const clean = pruneUndefinedFields({
      ...payload,
      orderNumber: payload.orderNumber.trim().replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, 40),
      clientName: payload.clientName.trim().slice(0, 120),
      notes: (payload.notes || '').trim().slice(0, 2000),
      driveFileId: payload.driveFileId || '',
      lineItems: payload.lineItems.slice(0, 20),
      ownerId,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    const ref = await addDoc(collection(db, 'salesOrders'), clean);
    return ref.id;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, 'salesOrders');
  }
}

export async function updateSalesOrderStatus(id: string, status: SalesOrderStatus): Promise<void> {
  try {
    await updateDoc(doc(db, 'salesOrders', id), {
      status,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `salesOrders/${id}`);
  }
}

export async function confirmOrderWithStockDeduction(
  orderId: string,
  deductions: PlannedStockDeduction[],
  todayIso: string = new Date().toISOString().slice(0, 10)
): Promise<{
  appliedDeductions: { itemId: string; sku: string; prevQty: number; nextQty: number; deductedQty: number; crossesReorder: boolean }[];
  nextNotes: string;
  alreadyDeducted: boolean;
}> {
  try {
    return await runTransaction(db, async (tx) => {
      const orderRef = doc(db, 'salesOrders', orderId);
      const orderSnap = await tx.get(orderRef);
      if (!orderSnap.exists()) {
        throw new Error('Sales order not found.');
      }
      const orderData = orderSnap.data() as SalesOrder;
      const existingNotes = typeof orderData.notes === 'string' ? orderData.notes : '';
      const alreadyDeducted = existingNotes.includes(STOCK_DEDUCTED_MARKER);

      const appliedDeductions: {
        itemId: string;
        sku: string;
        prevQty: number;
        nextQty: number;
        deductedQty: number;
        crossesReorder: boolean;
      }[] = [];

      if (!alreadyDeducted && deductions.length > 0) {
        // Read all affected SKU docs before any writes (Firestore transaction requirement)
        const skuSnaps = await Promise.all(
          deductions.map((d) => tx.get(doc(db, 'inventoryItems', d.itemId)))
        );

        for (let i = 0; i < deductions.length; i++) {
          const plan = deductions[i];
          const snap = skuSnaps[i];
          if (!snap.exists()) continue;
          const itemData = snap.data() as InventoryItem;
          const currentQty = Math.max(0, Math.round(Number(itemData.stockQty) || 0));
          const deductedQty = Math.min(currentQty, Math.max(0, Math.round(plan.requestedQty)));
          const nextQty = Math.max(0, currentQty - deductedQty);
          const reorder = Math.max(0, Math.round(Number(itemData.reorderLevel) || 0));
          tx.update(doc(db, 'inventoryItems', plan.itemId), {
            stockQty: nextQty,
            updatedAt: serverTimestamp(),
          });
          appliedDeductions.push({
            itemId: plan.itemId,
            sku: plan.sku,
            prevQty: currentQty,
            nextQty,
            deductedQty,
            crossesReorder: nextQty <= reorder,
          });
        }
      }

      const nextNotes =
        !alreadyDeducted && appliedDeductions.length > 0
          ? appendStockDeductedMarker(existingNotes, todayIso)
          : existingNotes;

      if (nextNotes !== existingNotes) {
        tx.update(orderRef, {
          status: 'confirmed',
          notes: nextNotes,
          updatedAt: serverTimestamp(),
        });
      } else {
        tx.update(orderRef, {
          status: 'confirmed',
          updatedAt: serverTimestamp(),
        });
      }

      return { appliedDeductions, nextNotes, alreadyDeducted };
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `salesOrders/${orderId}`);
  }
}

export async function deleteSalesOrder(id: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'salesOrders', id));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `salesOrders/${id}`);
  }
}
