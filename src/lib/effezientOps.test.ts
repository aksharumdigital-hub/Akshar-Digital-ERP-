import test from 'node:test';
import assert from 'node:assert/strict';
import {
  appendStockDeductedMarker,
  buildFieldVisitsCsv,
  buildInventoryItemsCsv,
  buildMyDayOperationsSummary,
  buildSalesOrdersCsv,
  buildServiceTicketsCsv,
  calculateOperationsBiStats,
  computeGstInvoiceBreakdown,
  escapeCsvCell,
  isOrderStockDeducted,
  planStockDeductionForOrder,
  recordRecentModule,
  STOCK_DEDUCTED_MARKER,
  togglePinnedModule,
} from './effezientOps.ts';
import type { InventoryItem, SalesOrder } from '../types/crm';

const sampleInventory: InventoryItem[] = [
  {
    id: 'inv-1',
    sku: 'AK-MED-01',
    name: 'Diagnostic Reagent Kit',
    category: 'consumables',
    unit: 'box',
    unitPrice: 2500,
    currency: 'INR',
    stockQty: 10,
    reorderLevel: 6,
    warehouseBin: 'A-01',
    sector: 'medical_diagnostics',
    businessUnit: 'ADCA',
    notes: '',
    ownerId: 'u1',
    createdAt: 1,
    updatedAt: 1,
  },
  {
    id: 'inv-2',
    sku: 'AK-SOL-02',
    name: 'Solar Inverter 5kW',
    category: 'panels',
    unit: 'pcs',
    unitPrice: 40000,
    currency: 'INR',
    stockQty: 2,
    reorderLevel: 2,
    warehouseBin: 'B-04',
    sector: 'solar_renewable',
    businessUnit: 'SB',
    notes: '',
    ownerId: 'u1',
    createdAt: 1,
    updatedAt: 1,
  },
];

const sampleOrder: SalesOrder = {
  id: 'ord-1',
  orderNumber: 'SO-2612-01',
  leadId: '',
  clientName: 'Apex Hospital',
  clientEmail: 'billing@apex.in',
  status: 'draft',
  currency: 'INR',
  subtotal: 12500,
  discountPercent: 10,
  taxPercent: 18,
  total: 13275,
  lineItems: [
    { id: 'l1', description: 'AK-MED-01 - Diagnostic Reagent Kit', quantity: 5, unitPrice: 2500 },
    { id: 'l2', description: 'Installation Charge', quantity: 1, unitPrice: 0 },
  ],
  validUntil: '2027-01-15',
  driveFileId: '',
  notes: '',
  ownerId: 'u1',
  createdAt: 1,
  updatedAt: 1,
};

test('togglePinnedModule and recordRecentModule enforce limits and ordering', () => {
  let pins: string[] = [];
  pins = togglePinnedModule(pins, 'leads');
  pins = togglePinnedModule(pins, 'tasks');
  assert.deepEqual(pins, ['leads', 'tasks']);
  pins = togglePinnedModule(pins, 'leads');
  assert.deepEqual(pins, ['tasks']);

  for (const id of ['a', 'b', 'c', 'd', 'e', 'f']) {
    pins = togglePinnedModule(pins, id);
  }
  assert.equal(pins.length, 6);
  assert.equal(pins.includes('f'), true);

  let recents: string[] = [];
  recents = recordRecentModule(recents, 'leads');
  recents = recordRecentModule(recents, 'orders');
  recents = recordRecentModule(recents, 'leads');
  assert.deepEqual(recents, ['leads', 'orders']);
});

test('planStockDeductionForOrder matches SKUs, flags reorder, and is idempotent', () => {
  const plan = planStockDeductionForOrder(sampleOrder, sampleInventory);
  assert.equal(plan.alreadyDeducted, false);
  assert.equal(plan.deductions.length, 1);
  assert.equal(plan.deductions[0].sku, 'AK-MED-01');
  assert.equal(plan.deductions[0].prevQty, 10);
  assert.equal(plan.deductions[0].deductedQty, 5);
  assert.equal(plan.deductions[0].nextQty, 5);
  assert.equal(plan.deductions[0].crossesReorder, true);
  assert.deepEqual(plan.unmatchedLines, ['Installation Charge']);

  const markedNotes = appendStockDeductedMarker(sampleOrder.notes, '2026-12-27');
  assert.equal(markedNotes.includes(STOCK_DEDUCTED_MARKER), true);
  assert.equal(isOrderStockDeducted({ notes: markedNotes }), true);
  const rerun = planStockDeductionForOrder({ ...sampleOrder, notes: markedNotes }, sampleInventory);
  assert.equal(rerun.alreadyDeducted, true);
  assert.equal(rerun.deductions.length, 0);
});

test('computeGstInvoiceBreakdown splits CGST and SGST accurately', () => {
  const breakdown = computeGstInvoiceBreakdown(sampleOrder);
  assert.equal(breakdown.subtotal, 12500);
  assert.equal(breakdown.discountAmount, 1250);
  assert.equal(breakdown.taxableAmount, 11250);
  assert.equal(breakdown.cgstPercent, 9);
  assert.equal(breakdown.sgstPercent, 9);
  assert.equal(breakdown.cgstAmount, 1012.5);
  assert.equal(breakdown.sgstAmount, 1012.5);
  assert.equal(breakdown.totalTax, 2025);
  assert.equal(breakdown.grandTotal, 13275);
});

test('CSV builders escape quotes and guard against formula injection', () => {
  assert.equal(escapeCsvCell('=SUM(A1:A2)'), "'=SUM(A1:A2)");
  assert.equal(escapeCsvCell('Acme, "Labs"'), '"Acme, ""Labs"""');

  const ordersCsv = buildSalesOrdersCsv([sampleOrder]);
  assert.equal(ordersCsv.includes('SO-2612-01'), true);
  assert.equal(ordersCsv.includes('Apex Hospital'), true);

  const invCsv = buildInventoryItemsCsv(sampleInventory);
  assert.equal(invCsv.includes('AK-MED-01'), true);
  assert.equal(invCsv.includes('low_stock'), true);

  const visitsCsv = buildFieldVisitsCsv([]);
  assert.equal(visitsCsv.startsWith('Date,Client,'), true);

  const ticketsCsv = buildServiceTicketsCsv([]);
  assert.equal(ticketsCsv.startsWith('Ticket #,Title,'), true);
});

test('calculateOperationsBiStats and buildMyDayOperationsSummary aggregate accurately', () => {
  const todayIso = '2026-12-27';
  const bi = calculateOperationsBiStats({
    fieldVisits: [
      {
        id: 'v1', tourPlanId: '', leadId: '', clientId: '', clientName: 'Apex', locationLabel: 'Surat',
        latitude: null, longitude: null, visitDate: todayIso, checkInTime: '10:00', checkOutTime: '11:00',
        distanceKm: 20, ratePerKm: 10, travelAllowance: 200, expenseClaimed: true, outcome: 'order_taken',
        repUid: 'u1', repName: 'Raj', businessUnit: 'ADCA', notes: '', ownerId: 'u1', createdAt: 1, updatedAt: 1,
      },
    ],
    tourPlans: [],
    serviceTickets: [
      {
        id: 'tk1', ticketNumber: 'SRV-1', title: 'Leak', clientId: '', clientName: 'Apex',
        equipmentId: '', equipmentName: 'Pump', sector: 'medical_diagnostics', priority: 'high',
        status: 'open', engineerUid: 'u1', engineerName: 'Raj', slaHours: 4,
        slaDueIso: '2026-12-26T00:00:00.000Z', resolvedAtIso: '', visitNotes: '',
        businessUnit: 'ADCA', ownerId: 'u1', createdAt: 1, updatedAt: 1,
      },
    ],
    amcContracts: [
      {
        id: 'amc1', contractNumber: 'AMC-1', clientId: '', clientName: 'Apex', equipmentName: 'Analyzer',
        sector: 'medical_diagnostics', startDate: '2026-01-10', endDate: '2027-01-10',
        annualValue: 50000, currency: 'INR', visitsPerYear: 4, visitsCompleted: 2, status: 'active',
        businessUnit: 'ADCA', notes: '', ownerId: 'u1', createdAt: 1, updatedAt: 1,
      },
    ],
    equipmentAssets: [],
    salesOrders: [{ ...sampleOrder, status: 'confirmed' }],
    inventoryItems: sampleInventory,
    todayIso,
  });

  assert.equal(bi.totalVisits, 1);
  assert.equal(bi.totalDistanceKm, 20);
  assert.equal(bi.claimedAllowance, 200);
  assert.equal(bi.openTickets, 1);
  assert.equal(bi.breachedTickets, 1);
  assert.equal(bi.amcRenewingSoon, 1);
  assert.equal(bi.confirmedOrderValue, 13275);
  assert.equal(bi.lowStockSkus, 1);
  assert.equal(bi.stockValuation, 105000);

  const myDay = buildMyDayOperationsSummary({
    fieldVisits: [
      {
        id: 'v1', tourPlanId: '', leadId: '', clientId: '', clientName: 'Apex', locationLabel: 'Surat',
        latitude: null, longitude: null, visitDate: todayIso, checkInTime: '10:00', checkOutTime: '11:00',
        distanceKm: 20, ratePerKm: 10, travelAllowance: 200, expenseClaimed: false, outcome: 'interested',
        repUid: 'u1', repName: 'Raj', businessUnit: 'ADCA', notes: '', ownerId: 'u1', createdAt: 1, updatedAt: 1,
      },
    ],
    serviceTickets: [
      {
        id: 'tk1', ticketNumber: 'SRV-1', title: 'Leak', clientId: '', clientName: 'Apex',
        equipmentId: '', equipmentName: 'Pump', sector: 'medical_diagnostics', priority: 'high',
        status: 'open', engineerUid: 'u1', engineerName: 'Raj', slaHours: 4,
        slaDueIso: '2026-12-26T00:00:00.000Z', resolvedAtIso: '', visitNotes: '',
        businessUnit: 'ADCA', ownerId: 'u1', createdAt: 1, updatedAt: 1,
      },
    ],
    amcContracts: [
      {
        id: 'amc1', contractNumber: 'AMC-1', clientId: '', clientName: 'Apex', equipmentName: 'Analyzer',
        sector: 'medical_diagnostics', startDate: '2026-01-10', endDate: '2027-01-10',
        annualValue: 50000, currency: 'INR', visitsPerYear: 4, visitsCompleted: 2, status: 'active',
        businessUnit: 'ADCA', notes: '', ownerId: 'u1', createdAt: 1, updatedAt: 1,
      },
    ],
    inventoryItems: sampleInventory,
    salesOrders: [sampleOrder],
    uid: 'u1',
    isAdmin: false,
    todayIso,
  });

  assert.equal(myDay.visitsToday, 1);
  assert.equal(myDay.openTickets, 1);
  assert.equal(myDay.overdueTickets, 1);
  assert.equal(myDay.amcRenewingSoon, 1);
  assert.equal(myDay.lowStockAlerts, 1);
  assert.equal(myDay.activeOrders, 1);
});
