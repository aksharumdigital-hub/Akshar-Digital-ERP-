import test from 'node:test';
import assert from 'node:assert/strict';
import { buildEntityRelationships } from './relationships';

test('buildEntityRelationships connects Clients, Leads, Projects, Tasks, Finance, and Workforce bidirectionally', () => {
  const graph = buildEntityRelationships({
    clients: [
      {
        id: 'c1',
        name: 'Kiran Studio',
        primaryContact: 'Kiran Patel',
        email: 'kiran@studio.in',
        phone: '+91 99999 00000',
        industry: 'Design',
        retainerTier: 'growth',
        taxId: '',
        billingAddress: 'Surat',
        status: 'active',
        notes: '',
        ownerId: 'u-admin',
      },
    ],
    leads: [
      {
        id: 'l1',
        title: 'Growth Retainer',
        company: 'Kiran Studio',
        contactName: 'Kiran Patel',
        contactEmail: 'kiran@studio.in',
        contactPhone: '+91 99999 00000',
        expectedRevenue: 120000,
        probability: 85,
        stage: 'negotiation',
        source: 'Referral',
        serviceType: 'Social Media',
        expectedCloseDate: '2026-12-31',
        businessUnit: 'ADCA',
        recordType: 'opportunity',
        leadCode: 'LD-001',
        assignedToUid: 'u1',
        notes: '',
        ownerId: 'u-admin',
      },
    ],
    leadActivities: [
      {
        id: 'a1',
        leadId: 'l1',
        leadCode: 'LD-001',
        company: 'Kiran Studio',
        leadTitle: 'Growth Retainer',
        title: 'Pitch Review Call',
        activityType: 'call',
        status: 'done',
        assignedToUid: 'u1',
        assignedToName: 'Riddhi',
        assignedToEmail: 'riddhi@akshar.in',
        dueDate: '2026-12-20',
        notes: '',
        timerStartedAtMs: null,
        accumulatedSeconds: 3600,
        businessUnit: 'ADCA',
        ownerId: 'u1',
      },
    ],
    projects: [
      {
        id: 'p1',
        name: 'Kiran Launch Campaign',
        clientName: 'Kiran Studio',
        clientId: 'c1',
        orderId: '',
        serviceType: 'Campaign',
        status: 'in_progress',
        assigneeName: 'Riddhi',
        assignedToUid: 'u1',
        dueDate: '2027-01-15',
        budget: 120000,
        hoursBudgeted: 40,
        hoursLogged: 12,
        progress: 45,
        businessUnit: 'ADCA',
        notes: '',
        ownerId: 'u-admin',
      },
    ],
    tasks: [
      {
        id: 't1',
        title: 'Design Instagram Carousels',
        description: '',
        dueDate: '2026-12-29',
        priority: 'high',
        status: 'in_progress',
        linkedLeadId: 'l1',
        linkedOrderId: '',
        linkedProjectId: 'p1',
        linkedActivityId: 'a1',
        assignedToUid: 'u1',
        assignedToName: 'Riddhi',
        assignedToEmail: 'riddhi@akshar.in',
        estimatedHours: 4,
        accumulatedSeconds: 1800,
        category: 'Design',
        businessUnit: 'ADCA',
        functionalTeam: 'design',
        ownerId: 'u1',
      },
    ],
    invoices: [
      {
        id: 'inv1',
        invoiceNumber: 'INV-101',
        orderId: '',
        clientName: 'Kiran Studio',
        clientEmail: 'kiran@studio.in',
        status: 'paid',
        currency: 'INR',
        amount: 60000,
        amountPaid: 60000,
        issueDate: '2026-12-01',
        dueDate: '2026-12-10',
        driveFileId: '',
        businessUnit: 'ADCA',
        notes: '',
        ownerId: 'u-admin',
      },
    ],
    expenses: [
      {
        id: 'exp1',
        title: 'Stock Footage Pack',
        vendor: 'Envato',
        category: 'production',
        currency: 'INR',
        amount: 5000,
        date: '2026-12-05',
        status: 'approved',
        billable: true,
        clientName: 'kiran studio', // case-insensitive legacy name fallback
        businessUnit: 'ADCA',
        notes: '',
        ownerId: 'u-admin',
      },
    ],
    approvals: [
      {
        id: 'ap1',
        title: 'Campaign Budget Sign-off',
        businessUnit: 'ADCA',
        category: 'budget',
        requestedBy: 'Riddhi',
        approverName: 'Akshar',
        amount: 25000,
        currency: 'INR',
        dueDate: '2026-12-28',
        status: 'pending',
        notes: '',
        ownerId: 'u1',
      },
    ],
    users: [
      {
        id: 'u1',
        uid: 'u1',
        displayName: 'Riddhi',
        email: 'riddhi@akshar.in',
        role: 'Designer',
        functionalTeam: 'design',
        businessUnit: 'ADCA',
        memberId: 'm1',
        active: true,
      },
    ],
    teamMembers: [
      {
        id: 'm1',
        name: 'Riddhi',
        email: 'riddhi@akshar.in',
        role: 'Designer',
        department: 'design',
        employmentType: 'full_time',
        hourlyRate: 800,
        weeklyCapacityHours: 40,
        active: true,
        linkedUserId: 'u1',
        ownerId: 'u-admin',
      },
    ],
    attendance: [
      {
        id: 'att1',
        memberId: 'm1',
        memberName: 'Riddhi',
        memberUserId: 'u1',
        date: '2026-12-27',
        status: 'present',
        checkIn: '09:30',
        checkOut: '18:30',
        hoursWorked: 9,
        businessUnit: 'ADCA',
        functionalTeam: 'design',
        notes: '',
        ownerId: 'u1',
      },
    ],
    timesheets: [
      {
        id: 'ts1',
        userId: 'u1',
        memberId: 'm1',
        memberName: 'Riddhi',
        date: '2026-12-27',
        source: 'activity_timer',
        workMode: 'office',
        checkInIso: '2026-12-27T04:00:00Z',
        checkOutIso: '2026-12-27T05:00:00Z',
        checkInTime: '09:30',
        checkOutTime: '10:30',
        durationSeconds: 3600,
        hours: 1,
        status: 'submitted',
        linkedLeadId: 'l1',
        linkedActivityId: 'a1',
        activityTitle: 'Pitch Review Call',
        businessUnit: 'ADCA',
        functionalTeam: 'design',
        notes: '',
        ownerId: 'u1',
      },
    ],
    leaveRequests: [
      {
        id: 'lv1',
        memberId: 'm1',
        memberName: 'Riddhi',
        memberUserId: 'u1',
        leaveType: 'casual',
        startDate: '2027-01-02',
        endDate: '2027-01-02',
        days: 1,
        status: 'approved',
        businessUnit: 'ADCA',
        functionalTeam: 'design',
        reason: 'Personal',
        ownerId: 'u1',
      },
    ],
    payrollRecords: [
      {
        id: 'pr1',
        memberId: 'm1',
        memberName: 'Riddhi',
        employeeUid: 'u1',
        month: '2026-12',
        currency: 'INR',
        baseSalary: 40000,
        workingDays: 22,
        presentDays: 21,
        paidLeaveDays: 1,
        unpaidLeaveDays: 0,
        absentDays: 0,
        overtimeHours: 0,
        allowances: 2000,
        deductions: 1000,
        netPay: 41000,
        status: 'processed',
        businessUnit: 'ADCA',
        functionalTeam: 'design',
        notes: '',
        ownerId: 'u-admin',
      },
    ],
    workActivities: [
      {
        id: 'u1',
        userId: 'u1',
        memberId: 'm1',
        memberName: 'Riddhi',
        date: '2026-12-27',
        status: 'active',
        isCheckedIn: true,
        lastActiveMs: 5000,
        lastUpdatedMs: 5000,
        activeMinutesToday: 45,
        idleMinutesToday: 5,
        activityPercent: 90,
        businessUnit: 'ADCA',
        functionalTeam: 'design',
        ownerId: 'u1',
      },
    ],
  });

  const clientNode = graph.getNode('client', 'c1');
  assert.ok(clientNode);
  assert.equal(clientNode.links.some((l) => l.kind === 'project' && l.id === 'p1'), true);
  assert.equal(clientNode.links.some((l) => l.kind === 'invoice' && l.id === 'inv1'), true);
  assert.equal(clientNode.links.some((l) => l.kind === 'expense' && l.id === 'exp1'), true);
  assert.equal(clientNode.links.some((l) => l.kind === 'lead' && l.id === 'l1'), true);
  assert.equal(clientNode.stats.find((s) => s.label === 'Billed')?.value, '₹60,000');
  assert.equal(clientNode.stats.find((s) => s.label === 'Expenses')?.value, '₹5,000');
  assert.equal(clientNode.stats.find((s) => s.label === 'Projects')?.value, '1');

  const leadNode = graph.getNode('lead', 'l1');
  assert.ok(leadNode);
  assert.equal(leadNode.links.some((l) => l.kind === 'activity' && l.id === 'a1'), true);
  assert.equal(leadNode.links.some((l) => l.kind === 'task' && l.id === 't1'), true);
  assert.equal(leadNode.links.some((l) => l.kind === 'project' && l.id === 'p1'), true);
  assert.equal(leadNode.links.some((l) => l.kind === 'timesheet' && l.id === 'ts1'), true);
  assert.equal(leadNode.stats.find((s) => s.label === 'Hours')?.value, '2.5h');

  const memberNode = graph.getNode('member', 'm1');
  assert.ok(memberNode);
  assert.equal(memberNode.links.some((l) => l.kind === 'project' && l.id === 'p1'), true);
  assert.equal(memberNode.links.some((l) => l.kind === 'task' && l.id === 't1'), true);
  assert.equal(memberNode.links.some((l) => l.kind === 'approval' && l.id === 'ap1'), true);
  assert.equal(memberNode.links.some((l) => l.kind === 'leave' && l.id === 'lv1'), true);
  assert.equal(memberNode.links.some((l) => l.kind === 'payroll' && l.id === 'pr1'), true);
  assert.equal(memberNode.links.some((l) => l.kind === 'attendance' && l.id === 'att1'), true);
  assert.equal(memberNode.stats.find((s) => s.label === 'Open Tasks')?.value, '1');
  assert.equal(memberNode.stats.find((s) => s.label === 'Presence')?.value, 'active');

  for (const cov of graph.coverage) {
    assert.equal(cov.percent, 100, `${cov.label} should be 100% linked`);
  }
  assert.ok(graph.totalEntities >= 13);
  assert.ok(graph.totalLinks >= 15);
});
