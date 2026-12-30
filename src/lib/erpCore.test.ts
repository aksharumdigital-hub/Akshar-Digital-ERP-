import assert from 'node:assert/strict';
import test from 'node:test';
import {
  appendAuditEntry,
  applyProofRevisionRequest,
  buildInvoiceFromRetainer,
  calculateGstBreakdown,
  calculateQuotationTotals,
  canRoleAccessSection,
  computeErpProfitabilityAndKpis,
  ERP_ROLES,
  generateNextOrderNumber,
  inferErpRoleForUser,
  runGlobalErpSearch,
} from './erpCore';

test('7-role RBAC enforces exact access boundaries', () => {
  assert.equal(ERP_ROLES.length, 7);
  assert.equal(canRoleAccessSection('super_admin', 'my_day'), true);
  assert.equal(canRoleAccessSection('super_admin', 'finance'), true);
  assert.equal(canRoleAccessSection('super_admin', 'settings'), true);
  assert.equal(canRoleAccessSection('client', 'my_day'), false);
  assert.equal(canRoleAccessSection('client', 'client_portal'), true);
  assert.equal(canRoleAccessSection('client', 'finance'), false);
  assert.equal(canRoleAccessSection('client', 'tasks'), false);
  assert.equal(canRoleAccessSection('freelancer', 'my_day'), true);
  assert.equal(canRoleAccessSection('freelancer', 'projects'), true);
  assert.equal(canRoleAccessSection('freelancer', 'tasks'), true);
  assert.equal(canRoleAccessSection('freelancer', 'workforce'), true);
  assert.equal(canRoleAccessSection('freelancer', 'finance'), false);
  assert.equal(canRoleAccessSection('finance', 'my_day'), true);
  assert.equal(canRoleAccessSection('finance', 'finance'), true);
  assert.equal(canRoleAccessSection('finance', 'leads'), false);
  assert.equal(
    inferErpRoleForUser({ isPrimaryAdmin: true }),
    'super_admin'
  );
  assert.equal(
    inferErpRoleForUser({
      isPrimaryAdmin: false,
      member: { role: 'Freelance Video Editor', employmentType: 'contractor' },
    }),
    'freelancer'
  );
  assert.equal(
    inferErpRoleForUser({
      isPrimaryAdmin: false,
      member: { role: 'Creative Director', employmentType: 'full_time' },
    }),
    'creative_director'
  );
});

test('Quotation, GST breakdown, and retainer invoice generation compute accurately', () => {
  const qt = calculateQuotationTotals({
    lineItems: [
      { quantity: 2, unitPrice: 50000 },
      { quantity: 1, unitPrice: 20000 },
    ],
    discountPercent: 10,
    taxPercent: 18,
  });
  assert.equal(qt.subtotal, 120000);
  assert.equal(qt.discountAmount, 12000);
  assert.equal(qt.taxableAmount, 108000);
  assert.equal(qt.taxAmount, 19440);
  assert.equal(qt.total, 127440);

  assert.equal(generateNextOrderNumber([{ orderNumber: 'QT-2026-004' }], 2026), 'QT-2026-005');

  const intra = calculateGstBreakdown(118000, 18, 'intra_state');
  assert.equal(intra.baseAmount, 100000);
  assert.equal(intra.cgst, 9000);
  assert.equal(intra.sgst, 9000);
  assert.equal(intra.igst, 0);

  const inter = calculateGstBreakdown(118000, 18, 'inter_state');
  assert.equal(inter.igst, 18000);
  assert.equal(inter.cgst, 0);

  const inv = buildInvoiceFromRetainer(
    {
      id: 'ret_1',
      clientId: 'c1',
      clientName: 'Surat Textiles',
      clientEmail: 'billing@surat.example',
      planName: 'Growth Retainer',
      monthlyAmount: 50000,
      currency: 'INR',
      gstPercent: 18,
      billingDay: 1,
      nextBillDate: '2027-01-01',
      businessUnit: 'ADCA',
      status: 'active',
      deliverables: '12 Reels + Ads',
    },
    'INV-2026-010',
    '2026-12-30'
  );
  assert.equal(inv.amount, 59000);
  assert.equal(inv.dueDate, '2027-01-13');
});

test('Proofing revision limits enforce cap cleanly', () => {
  const base = {
    id: 'p1',
    title: 'Hero Banner',
    projectId: 'pr1',
    projectName: 'Diwali Launch',
    clientName: 'Acme',
    assetType: 'design' as const,
    status: 'in_review' as const,
    maxRevisions: 2,
    revisionsUsed: 1,
    currentVersion: 2,
    versions: [],
    clientFeedback: '',
    dueDate: '2026-12-31',
    updatedAt: '2026-12-30',
  };
  const r1 = applyProofRevisionRequest(base, 'Tweak CTA contrast', '2026-12-30');
  assert.equal(r1.allowed, true);
  assert.equal(r1.updated.revisionsUsed, 2);
  assert.equal(r1.updated.status, 'revision_requested');

  const r2 = applyProofRevisionRequest(r1.updated, 'Another round', '2026-12-30');
  assert.equal(r2.allowed, false);
  assert.ok(r2.reason?.includes('Revision limit reached'));
});

test('P&L, MRR, churn risk, audit cap, and global search operate accurately', () => {
  const kpis = computeErpProfitabilityAndKpis({
    clients: [
      {
        id: 'c1',
        name: 'Kiran Studio',
        primaryContact: 'Kiran',
        email: 'k@example.com',
        phone: '',
        industry: 'Fashion',
        retainerTier: 'growth',
        taxId: '',
        billingAddress: '',
        status: 'active',
        notes: '',
        ownerId: 'u1',
      },
    ],
    projects: [
      {
        id: 'pr1',
        name: 'Q1 Performance Ads',
        clientName: 'Kiran Studio',
        clientId: 'c1',
        orderId: '',
        serviceType: 'Ads',
        status: 'on_hold',
        assigneeName: 'Akshar',
        dueDate: '2027-01-20',
        budget: 100000,
        hoursBudgeted: 40,
        hoursLogged: 20,
        progress: 50,
        notes: '',
        ownerId: 'u1',
      },
    ],
    invoices: [
      {
        id: 'i1',
        invoiceNumber: 'INV-2026-001',
        orderId: '',
        clientName: 'Kiran Studio',
        clientEmail: 'k@example.com',
        status: 'overdue',
        currency: 'INR',
        amount: 60000,
        amountPaid: 10000,
        issueDate: '2026-11-01',
        dueDate: '2026-11-15',
        driveFileId: '',
        notes: '',
        ownerId: 'u1',
      },
    ],
    expenses: [
      {
        id: 'e1',
        title: 'Stock Footage',
        vendor: 'Envato',
        category: 'production',
        currency: 'INR',
        amount: 5000,
        date: '2026-12-01',
        status: 'approved',
        billable: true,
        clientName: 'Kiran Studio',
        notes: '',
        ownerId: 'u1',
      },
    ],
    retainers: [
      {
        id: 'r1',
        clientId: 'c1',
        clientName: 'Kiran Studio',
        clientEmail: 'k@example.com',
        planName: 'Growth',
        monthlyAmount: 50000,
        currency: 'INR',
        gstPercent: 18,
        billingDay: 1,
        nextBillDate: '2027-01-01',
        businessUnit: 'ADCA',
        status: 'active',
        deliverables: '',
      },
    ],
    teamMembers: [
      {
        id: 'm1',
        name: 'Akshar',
        email: 'a@example.com',
        role: 'Director',
        department: 'founding',
        employmentType: 'full_time',
        hourlyRate: 1000,
        weeklyCapacityHours: 40,
        active: true,
        ownerId: 'u1',
      },
    ],
    timesheets: [],
    proofs: [],
  });

  assert.equal(kpis.mrrInr, 50000);
  assert.equal(kpis.overdueReceivablesInr, 50000);
  assert.equal(kpis.churnRiskClients[0]?.riskLevel, 'high');
  assert.equal(kpis.clientPnl[0]?.laborCostInr, 20000);
  assert.equal(kpis.clientPnl[0]?.netProfitInr, 35000);

  const hits = runGlobalErpSearch(
    'kiran',
    {
      leads: [],
      clients: [
        {
          id: 'c1',
          name: 'Kiran Studio',
          primaryContact: 'Kiran',
          email: '',
          phone: '',
          industry: '',
          retainerTier: 'growth',
          taxId: '',
          billingAddress: '',
          status: 'active',
          notes: '',
          ownerId: 'u1',
        },
      ],
      projects: [],
      tasks: [],
      invoices: [],
      salesOrders: [],
      teamMembers: [],
    },
    ['clients']
  );
  assert.equal(hits.length, 1);

  const taskHits = runGlobalErpSearch(
    'banner',
    {
      leads: [],
      clients: [],
      projects: [],
      tasks: [
        {
          id: 't1',
          title: 'Design launch banner',
          description: '',
          dueDate: '2027-01-10',
          priority: 'high',
          status: 'todo',
          linkedLeadId: '',
          linkedOrderId: '',
          linkedProjectId: 'pr1',
          assignedToUid: '',
          assignedToName: 'Akshar',
          assignedToEmail: '',
          estimatedHours: 4,
          category: 'billable',
          businessUnit: 'ADCA',
          ownerId: 'u1',
        },
      ],
      invoices: [],
      salesOrders: [],
      teamMembers: [],
    },
    ['tasks']
  );
  assert.equal(taskHits.length, 1);
  assert.equal(taskHits[0]?.section, 'tasks');

  let log = appendAuditEntry([], {
    module: 'finance',
    action: 'invoice_created',
    summary: 'Created INV-2026-001',
    actorName: 'Admin',
    actorRole: 'super_admin',
  });
  assert.equal(log.length, 1);
  assert.equal(log[0]?.module, 'finance');
});
