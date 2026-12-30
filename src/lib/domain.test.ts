import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ATTENDANCE_CSV_HEADERS,
  bucketTasksByDate,
  buildActivityPatchFromTaskUpdate,
  buildAttendanceCsv,
  buildDailyQuests,
  buildDailyTeamAttendanceRoster,
  buildErpAssistantContext,
  buildInvoiceDocumentText,
  buildLeadRepairFields,
  isFirestoreTimestampLike,
  prepareLeadRepairSetDocPayload,
  buildLeadsCsv,
  buildMimeEmail,
  buildSafeMailtoUrl,
  buildTaskPatchFromActivityUpdate,
  buildTaskPayloadFromActivity,
  buildTimesheetsCsv,
  buildUnifiedMyDayItems,
  calculateAttendanceFromCheckInOut,
  calculateAgencyLeaderboard,
  calculateBiDashboardStats,
  calculateCrmOverviewStats,
  calculateExecutiveSummary,
  calculateFinanceSummary,
  calculateLeadActivityProgress,
  calculateLeaveBalances,
  calculateLeaveDays,
  calculateMemberCrmWorkload,
  calculateOrderTotals,
  calculatePayrollBreakdown,
  calculatePipelineSummary,
  calculateProjectStats,
  calculateTaskCheckOutPayload,
  calculateTaskSummary,
  calculateTeamStructureSummary,
  calculateTeamWorkload,
  calculateUserGamificationStats,
  calculateWorkforceSummary,
  canAutoDeleteNotification,
  computeSelectAllState,
  computeShiftDurationSeconds,
  computeScreenFrameChange,
  countAccessibleModules,
  countUnreadDirectMessages,
  countUnreadGroupMessages,
  CRM_CSV_HEADERS,
  DEFAULT_MY_DAY_SHORTCUTS,
  detectCaptureCapability,
  detectIncomingNotifications,
  evaluateWorkflowCondition,
  extractSafeUrlsFromText,
  findActiveOpenShift,
  findEmployeesMissingCheckIn,
  findUnsyncedActivitiesForTasks,
  formatCurrency,
  formatDurationSeconds,
  FUNCTIONAL_TEAMS,
  generateNextInvoiceNumber,
  generateNextLeadCode,
  generateNextOrderNumber,
  getActivityElapsedSeconds,
  getAutoDeletableReadNotifications,
  getDefaultProbabilityForStage,
  getDirectChatThreadId,
  getFunctionalTeamMeta,
  getLeadRecordType,
  getLocalDateIso,
  getMatchingWorkflows,
  getMemberTeams,
  getMyDaySnapshot,
  getPermissionPreset,
  getReadableNotificationsForDelete,
  getSafeHttpUrl,
  getTaskElapsedSeconds,
  getTeamRemovalUpdate,
  hasModuleAccess,
  isCrmAdminMember,
  isCrmAdminSyncedForCaller,
  isEntireScreenDisplaySurface,
  isTaskCheckedIn,
  getTaskPermissionsForCaller,
  isTeamMemberVisibleToCaller,
  isTerminalInvoiceStatus,
  isWorkforceAdminSyncedForCaller,
  filterOwnedOrSharedRecords,
  LEAD_ACTIVITIES,
  mapActivityStatusToTaskStatus,
  mapTaskStatusToActivityStatus,
  memberBelongsToTeam,
  normalizeFunctionalTeam,
  normalizeMyDayShortcuts,
  PRIMARY_ADMIN_EMAIL,
  pruneBulkSelection,
  reorderMyDayShortcuts,
  sanitizeAttendancePayload,
  sanitizeAttendanceUpdatePayload,
  sanitizeTaskPayload,
  selectBestTeamMemberForUser,
  renderWorkflowTemplate,
  resolveUserPermissions,
  formatUserFacingFirestoreError,
  sanitizeLeadActivityUpdatePayload,
  sanitizeLeadCreatePayload,
  sanitizeLeadUpdatePayload,
  sanitizeNotificationPayload,
  sanitizeTeamMemberWritePayload,
  sanitizeTimesheetPayload,
  sanitizeTimesheetUpdatePayload,
  toggleBulkSelectionId,
  toggleMemberTeam,
  togglePollVote,
  toggleReactionMap,
  tokenizeWhatsAppText,
  summarizeDailyShiftSessions,
  summarizePoll,
  summarizeReactions,
  calculateActivityPercent,
  evaluateIdleState,
  IDLE_AUTO_CHECKOUT_SECONDS,
  IDLE_WARNING_SECONDS,
  ACTIVITY_AWAY_THRESHOLD_SECONDS,
  ACTIVITY_HEARTBEAT_INTERVAL_MS,
  ACTIVITY_IDLE_THRESHOLD_SECONDS,
  ACTIVITY_STATUS_CHANGE_DEBOUNCE_MS,
  calculatePresenceActivityPercent,
  evaluateWorkPresence,
  sanitizeWorkActivityPayload,
  shouldSyncPresenceHeartbeat,
  summarizeWorkActivities,
  SCREENSHOT_INTERVAL_MS,
  shouldCaptureScreenshot,
  shouldShowMobileCaptureReminder,
  collectUniqueSortedOptions,
  compareDateStrings,
  isActivityForMyDayUser,
  isLeadForMyDayUser,
  isTaskForMyDayUser,
  pruneUndefinedFields,
  chunkArray,
  shouldUpdateUserDirectoryDoc,
  SCREENSHOT_RETENTION_DAYS,
  SCREENSHOT_RETENTION_MS,
  SCREENSHOT_CLEANUP_INTERVAL_MS,
  SCREENSHOT_PAGE_SIZE_ADMIN,
  SCREENSHOT_PAGE_SIZE_USER,
  computeScreenshotExpiryDate,
  isScreenshotExpired,
  findExpiredScreenshots,
  shouldRunScreenshotCleanup,
  isFirestoreQuotaError,
  matchesDueDateBucket,
  sortActivities,
  sortLeads,
  sortProjects,
  sortTasks,
  TIMESHEET_CSV_HEADERS,
  toDateIso,
  toTimestampMs,
  XP_RULES,
} from './domain';
import { leadInputSchema } from './validation';
import type {
  AgencyTask,
  ApprovalItem,
  AttendanceRecord,
  Expense,
  Invoice,
  Lead,
  LeadActivityItem,
  LeaveRequest,
  Project,
  TeamMember,
  WorkflowRule,
} from '../types/crm';

function makeLead(overrides: Partial<Lead>): Lead {
  return {
    id: 'l1',
    title: 'Brand Refresh',
    company: 'Kiran Studio',
    contactName: 'Riya Patel',
    contactEmail: 'riya@kiran.studio',
    contactPhone: '',
    expectedRevenue: 10000,
    probability: 50,
    stage: 'proposal',
    source: 'Referral',
    serviceType: 'Brand Identity & Strategy',
    expectedCloseDate: '2026-12-30',
    notes: '',
    ownerId: 'u1',
    ...overrides,
  };
}

test('calculatePipelineSummary computes open, weighted, won, and win rate accurately', () => {
  const leads: Lead[] = [
    makeLead({ id: '1', stage: 'proposal', expectedRevenue: 10000, probability: 60 }),
    makeLead({ id: '2', stage: 'negotiation', expectedRevenue: 20000, probability: 80 }),
    makeLead({ id: '3', stage: 'won', expectedRevenue: 15000, probability: 100 }),
    makeLead({ id: '4', stage: 'lost', expectedRevenue: 8000, probability: 0 }),
  ];

  const summary = calculatePipelineSummary(leads);
  assert.equal(summary.totalDeals, 4);
  assert.equal(summary.openDeals, 2);
  assert.equal(summary.wonDeals, 1);
  assert.equal(summary.lostDeals, 1);
  assert.equal(summary.totalPipelineValue, 30000);
  assert.equal(summary.weightedForecast, 22000);
  assert.equal(summary.wonValue, 15000);
  assert.equal(summary.winRatePercent, 50);
});

test('getDefaultProbabilityForStage maps terminal and active stages', () => {
  assert.equal(getDefaultProbabilityForStage('won'), 100);
  assert.equal(getDefaultProbabilityForStage('lost'), 0);
  assert.equal(getDefaultProbabilityForStage('new'), 15);
  assert.equal(getDefaultProbabilityForStage('negotiation'), 85);
});

test('calculateOrderTotals applies discount before tax and rounds cleanly', () => {
  const totals = calculateOrderTotals(
    [
      { quantity: 2, unitPrice: 1500 },
      { quantity: 1, unitPrice: 2000 },
    ],
    10,
    18
  );
  assert.equal(totals.subtotal, 5000);
  assert.equal(totals.discountAmount, 500);
  assert.equal(totals.taxableAmount, 4500);
  assert.equal(totals.taxAmount, 810);
  assert.equal(totals.total, 5310);
});

test('generateNextOrderNumber increments highest existing sequence for year', () => {
  assert.equal(generateNextOrderNumber([], 2026), 'SO-2026-001');
  assert.equal(
    generateNextOrderNumber(
      [{ orderNumber: 'SO-2026-001' }, { orderNumber: 'SO-2026-009' }, { orderNumber: 'SO-2025-040' }],
      2026
    ),
    'SO-2026-010'
  );
});

test('workflow condition evaluation and template rendering work accurately', () => {
  const baseRule: WorkflowRule = {
    id: 'wf1',
    name: 'High value follow-up',
    description: '',
    triggerEvent: 'lead_created',
    conditionField: 'expectedRevenue',
    conditionOperator: 'gte',
    conditionValue: '15000',
    actionType: 'create_task',
    actionTitle: 'Schedule discovery with {{company}}',
    actionTemplate: 'Deal {{title}} worth {{expectedRevenue}} moved to {{stage}}.',
    enabled: true,
    runCount: 0,
    ownerId: 'u1',
  };

  assert.equal(evaluateWorkflowCondition(baseRule, { title: 'Website', expectedRevenue: 20000 }), true);
  assert.equal(evaluateWorkflowCondition(baseRule, { title: 'Logo', expectedRevenue: 5000 }), false);
  assert.equal(
    getMatchingWorkflows([{ ...baseRule, enabled: false }], 'lead_created', { title: 'X', expectedRevenue: 50000 }).length,
    0
  );
  assert.equal(
    renderWorkflowTemplate(baseRule.actionTemplate, {
      title: 'Web Redesign',
      company: 'Kiran Studio',
      expectedRevenue: 20000,
      stage: 'proposal',
    }),
    'Deal Web Redesign worth 20000 moved to Proposal.'
  );
});

test('bucketTasksByDate separates overdue, today, upcoming, and completed sorted by priority', () => {
  const tasks: AgencyTask[] = [
    { id: '1', title: 'Low today', description: '', dueDate: '2026-12-22', priority: 'low', status: 'todo', linkedLeadId: '', linkedOrderId: '', category: 'Follow-up', ownerId: 'u1' },
    { id: '2', title: 'High today', description: '', dueDate: '2026-12-22', priority: 'high', status: 'todo', linkedLeadId: '', linkedOrderId: '', category: 'Call', ownerId: 'u1' },
    { id: '3', title: 'Overdue', description: '', dueDate: '2026-12-20', priority: 'medium', status: 'in_progress', linkedLeadId: '', linkedOrderId: '', category: 'Proposal', ownerId: 'u1' },
    { id: '4', title: 'Upcoming', description: '', dueDate: '2026-12-29', priority: 'high', status: 'todo', linkedLeadId: '', linkedOrderId: '', category: 'Review', ownerId: 'u1' },
    { id: '5', title: 'Done', description: '', dueDate: '2026-12-20', priority: 'high', status: 'done', linkedLeadId: '', linkedOrderId: '', category: 'Admin', ownerId: 'u1' },
  ];

  const buckets = bucketTasksByDate(tasks, '2026-12-22');
  assert.deepEqual(buckets.overdue.map((t) => t.id), ['3']);
  assert.deepEqual(buckets.today.map((t) => t.id), ['2', '1']);
  assert.deepEqual(buckets.upcoming.map((t) => t.id), ['4']);
  assert.deepEqual(buckets.completed.map((t) => t.id), ['5']);
});

test('buildMimeEmail encodes safe base64url RFC 2822 headers without CRLF injection', () => {
  const encoded = buildMimeEmail({
    to: 'client@example.com\r\nBcc: evil@attacker.test',
    subject: 'Proposal Ready\nFollow-up',
    body: 'Hello from Akshar Digital',
  });
  const padded = encoded.replace(/-/g, '+').replace(/_/g, '/');
  const decoded = Buffer.from(padded, 'base64').toString('utf8');
  assert.ok(decoded.startsWith('To: client@example.com Bcc: evil@attacker.test\r\n'));
  assert.ok(decoded.includes('Subject: Proposal Ready Follow-up\r\n'));
  assert.ok(decoded.endsWith('\r\n\r\nHello from Akshar Digital'));
});

test('generateNextInvoiceNumber and isTerminalInvoiceStatus behave accurately', () => {
  assert.equal(generateNextInvoiceNumber([], 2026), 'INV-2026-001');
  assert.equal(
    generateNextInvoiceNumber(
      [{ invoiceNumber: 'INV-2026-002' }, { invoiceNumber: 'INV-2026-014' }, { invoiceNumber: 'INV-2025-099' }],
      2026
    ),
    'INV-2026-015'
  );
  assert.equal(isTerminalInvoiceStatus('paid'), true);
  assert.equal(isTerminalInvoiceStatus('void'), true);
  assert.equal(isTerminalInvoiceStatus('partial'), false);
  assert.equal(isTerminalInvoiceStatus('sent'), false);
});

test('calculateFinanceSummary excludes void invoices and computes net profit and margin', () => {
  const invoices: Invoice[] = [
    { id: '1', invoiceNumber: 'INV-2026-001', orderId: '', clientName: 'Acme', clientEmail: '', status: 'paid', currency: 'USD', amount: 10000, amountPaid: 10000, issueDate: '2026-12-01', dueDate: '2026-12-15', driveFileId: '', notes: '', ownerId: 'u1' },
    { id: '2', invoiceNumber: 'INV-2026-002', orderId: '', clientName: 'Beta', clientEmail: '', status: 'partial', currency: 'USD', amount: 6000, amountPaid: 2000, issueDate: '2026-12-05', dueDate: '2026-12-20', driveFileId: '', notes: '', ownerId: 'u1' },
    { id: '3', invoiceNumber: 'INV-2026-003', orderId: '', clientName: 'Gamma', clientEmail: '', status: 'overdue', currency: 'USD', amount: 4000, amountPaid: 0, issueDate: '2026-11-01', dueDate: '2026-11-15', driveFileId: '', notes: '', ownerId: 'u1' },
    { id: '4', invoiceNumber: 'INV-2026-004', orderId: '', clientName: 'VoidCo', clientEmail: '', status: 'void', currency: 'USD', amount: 5000, amountPaid: 0, issueDate: '2026-12-01', dueDate: '2026-12-15', driveFileId: '', notes: '', ownerId: 'u1' },
  ];
  const expenses: Expense[] = [
    { id: 'e1', title: 'Figma', vendor: 'Figma Inc', category: 'software', currency: 'USD', amount: 1500, date: '2026-12-02', status: 'approved', billable: false, clientName: '', notes: '', ownerId: 'u1' },
    { id: 'e2', title: 'Video editor', vendor: 'Freelancer', category: 'freelancers', currency: 'USD', amount: 2500, date: '2026-12-08', status: 'reimbursed', billable: true, clientName: 'Acme', notes: '', ownerId: 'u1' },
  ];

  const summary = calculateFinanceSummary(invoices, expenses);
  assert.equal(summary.totalInvoiced, 20000);
  assert.equal(summary.totalCollected, 12000);
  assert.equal(summary.outstandingReceivables, 8000);
  assert.equal(summary.overdueAmount, 4000);
  assert.equal(summary.totalExpenses, 4000);
  assert.equal(summary.billableExpenses, 2500);
  assert.equal(summary.netProfit, 8000);
  assert.equal(summary.profitMarginPercent, 67);
  assert.equal(summary.paidCount, 1);
  assert.equal(summary.overdueCount, 1);
});

test('calculateProjectStats and calculateTeamWorkload ignore completed/on_hold for active workload', () => {
  const projects: Project[] = [
    { id: 'p1', name: 'Website', clientName: 'Acme', clientId: '', orderId: '', serviceType: 'Web', status: 'in_progress', assigneeName: 'Aarav Shah', dueDate: '2026-12-30', budget: 15000, hoursBudgeted: 80, hoursLogged: 30, progress: 50, notes: '', ownerId: 'u1' },
    { id: 'p2', name: 'Brand Kit', clientName: 'Beta', clientId: '', orderId: '', serviceType: 'Brand', status: 'review', assigneeName: 'aarav shah', dueDate: '2026-12-28', budget: 5000, hoursBudgeted: 20, hoursLogged: 15, progress: 90, notes: '', ownerId: 'u1' },
    { id: 'p3', name: 'Old Site', clientName: 'Gamma', clientId: '', orderId: '', serviceType: 'Web', status: 'completed', assigneeName: 'Aarav Shah', dueDate: '2026-11-10', budget: 10000, hoursBudgeted: 40, hoursLogged: 40, progress: 100, notes: '', ownerId: 'u1' },
  ];

  const stats = calculateProjectStats(projects);
  assert.equal(stats.totalProjects, 3);
  assert.equal(stats.activeProjects, 2);
  assert.equal(stats.completedProjects, 1);
  assert.equal(stats.totalBudget, 30000);
  assert.equal(stats.totalHoursBudgeted, 140);
  assert.equal(stats.totalHoursLogged, 85);
  assert.equal(stats.averageProgressPercent, 80);

  const workload = calculateTeamWorkload([{ id: 'm1', name: 'Aarav Shah', active: true }], projects);
  assert.equal(workload.m1.activeProjectCount, 2);
  assert.equal(workload.m1.assignedHoursBudgeted, 100);
  assert.equal(workload.m1.assignedHoursLogged, 45);
  assert.equal(workload.m1.remainingHours, 55);
});

test('buildInvoiceDocumentText includes invoice number, client, balance, and notes', () => {
  const text = buildInvoiceDocumentText({
    id: 'i1',
    invoiceNumber: 'INV-2026-007',
    orderId: 'o1',
    clientName: 'Kiran Studio',
    clientEmail: 'billing@kiran.studio',
    status: 'sent',
    currency: 'USD',
    amount: 5000,
    amountPaid: 1500,
    issueDate: '2026-12-01',
    dueDate: '2026-12-15',
    driveFileId: '',
    notes: 'Wire transfer Net 14',
    ownerId: 'u1',
  });
  assert.ok(text.includes('INV-2026-007'));
  assert.ok(text.includes('Kiran Studio'));
  assert.ok(text.includes('Balance Due: $3,500'));
  assert.ok(text.includes('Wire transfer Net 14'));
});

test('calculateExecutiveSummary matches Akshar OS CSV baseline and groups by ADCA, SB, SBS', () => {
  const baseline = calculateExecutiveSummary({
    tasks: [
      { status: 'todo', dueDate: '2026-12-20', businessUnit: 'ADCA' },
    ],
    approvals: [],
    invoices: [],
    todayIso: '2026-12-22',
  });
  assert.equal(baseline.overall.taskCompletionRate, 0);
  assert.equal(baseline.overall.overdueTasks, 1);
  assert.equal(baseline.overall.pendingApprovals, 0);
  assert.equal(baseline.overall.outstandingRevenue, 0);
  assert.equal(baseline.byUnit.ADCA.completedTasks, 0);
  assert.equal(baseline.byUnit.SB.completedTasks, 0);
  assert.equal(baseline.byUnit.SBS.completedTasks, 0);

  const approvals: Pick<ApprovalItem, 'status' | 'businessUnit'>[] = [
    { status: 'pending', businessUnit: 'ADCA' },
    { status: 'revision_requested', businessUnit: 'SB' },
    { status: 'approved', businessUnit: 'SBS' },
  ];
  const populated = calculateExecutiveSummary({
    tasks: [
      { status: 'done', dueDate: '2026-12-20', businessUnit: 'ADCA' },
      { status: 'todo', dueDate: '2026-12-19', businessUnit: 'SB' },
      { status: 'done', dueDate: '2026-12-22', businessUnit: 'SBS' },
    ],
    approvals,
    invoices: [
      { status: 'sent', amount: 10000, amountPaid: 2500, businessUnit: 'ADCA' },
      { status: 'paid', amount: 5000, amountPaid: 5000, businessUnit: 'SB' },
      { status: 'void', amount: 9000, amountPaid: 0, businessUnit: 'SBS' },
    ],
    todayIso: '2026-12-22',
  });
  assert.equal(populated.overall.completedTasks, 2);
  assert.equal(populated.overall.totalTasks, 3);
  assert.equal(populated.overall.taskCompletionRate, 66.67);
  assert.equal(populated.overall.overdueTasks, 1);
  assert.equal(populated.overall.pendingApprovals, 2);
  assert.equal(populated.overall.outstandingRevenue, 7500);
  assert.equal(populated.byUnit.ADCA.outstandingRevenue, 7500);
  assert.equal(populated.byUnit.SB.overdueTasks, 1);
  assert.equal(populated.byUnit.SBS.completedTasks, 1);
});

test('FUNCTIONAL_TEAMS defines all 12 Akshar OS teams and calculates org summary accurately', () => {
  assert.equal(FUNCTIONAL_TEAMS.length, 12);
  assert.deepEqual(
    FUNCTIONAL_TEAMS.map((t) => t.label),
    [
      'Founding Team',
      'Operation Team',
      'Marketing Team',
      'Ads Team',
      'Sales Team',
      'Content Team',
      'Video Team',
      'Photo Team',
      'Design Team',
      'Finance Team',
      'SurtieBhaiyo Team',
      'SurtieBhaiyo Studios Team',
    ]
  );
  assert.equal(getFunctionalTeamMeta('surtiebhaiyo').businessUnit, 'SB');
  assert.equal(getFunctionalTeamMeta('surtiebhaiyo_studios').businessUnit, 'SBS');
  assert.equal(getFunctionalTeamMeta('video').businessUnit, 'ADCA');

  // Legacy department normalization
  assert.equal(normalizeFunctionalTeam('creative'), 'design');
  assert.equal(normalizeFunctionalTeam('strategy'), 'founding');
  assert.equal(normalizeFunctionalTeam('accounts'), 'sales');
  assert.equal(normalizeFunctionalTeam('operations'), 'operation');

  const summary = calculateTeamStructureSummary({
    members: [
      { department: 'creative', active: true, weeklyCapacityHours: 40 },
      { department: 'video', active: true, weeklyCapacityHours: 35 },
      { department: 'surtiebhaiyo', active: false, weeklyCapacityHours: 40 },
    ],
    tasks: [
      { status: 'todo', dueDate: '2026-12-20', functionalTeam: 'ads', businessUnit: 'ADCA' },
      { status: 'todo', dueDate: '2026-12-25', businessUnit: 'SBS' },
      { status: 'done', dueDate: '2026-12-20', functionalTeam: 'design', businessUnit: 'ADCA' },
    ],
    projects: [
      { status: 'in_progress', functionalTeam: 'photo', businessUnit: 'ADCA' },
      { status: 'completed', functionalTeam: 'photo', businessUnit: 'ADCA' },
    ],
    approvals: [
      { status: 'pending', functionalTeam: 'finance', businessUnit: 'ADCA' },
      { status: 'revision_requested', businessUnit: 'SB' },
    ],
    todayIso: '2026-12-22',
  });

  assert.equal(summary.design.activeMemberCount, 1);
  assert.equal(summary.design.openTaskCount, 0);
  assert.equal(summary.video.weeklyCapacityHours, 35);
  assert.equal(summary.ads.openTaskCount, 1);
  assert.equal(summary.ads.overdueTaskCount, 1);
  assert.equal(summary.surtiebhaiyo_studios.openTaskCount, 1);
  assert.equal(summary.photo.activeProjectCount, 1);
  assert.equal(summary.finance.pendingApprovalCount, 1);
  assert.equal(summary.surtiebhaiyo.pendingApprovalCount, 1);
  assert.equal(summary.surtiebhaiyo.memberCount, 1);
  assert.equal(summary.surtiebhaiyo.activeMemberCount, 0);
});

test('CRM leads support all 22 activities, code generation, conversion defaulting, and safe links', () => {
  assert.equal(LEAD_ACTIVITIES.length, 22);
  assert.equal(LEAD_ACTIVITIES[0].label, 'Lead Data Gathering & Verification');
  assert.equal(LEAD_ACTIVITIES[21].label, 'Prepare Invoice & Collect Payment');

  assert.equal(
    generateNextLeadCode([{ leadCode: 'LD-2026-004' }, { leadCode: 'LD-2026-011' }]),
    'LD-2026-012'
  );
  assert.equal(getLeadRecordType({ recordType: 'lead' }), 'lead');
  assert.equal(getLeadRecordType({}), 'opportunity');

  const prog = calculateLeadActivityProgress({
    data_gathering: 'done',
    outreach_whatsapp: 'done',
    outreach_facebook: 'na',
  });
  assert.equal(prog.total, 22);
  assert.equal(prog.done, 2);
  assert.equal(prog.na, 1);
  assert.equal(prog.pending, 19);
  assert.equal(prog.nextPendingLabel, 'Outreach on Instagram');

  assert.equal(getSafeHttpUrl('example.com'), 'https://example.com/');
  assert.equal(getSafeHttpUrl('https://instagram.com/akshar'), 'https://instagram.com/akshar');
  assert.equal(getSafeHttpUrl('javascript:alert(1)'), null);
  assert.equal(getSafeHttpUrl('@akshar_digital'), null);
});

test('buildLeadsCsv exports all 39 headers with RFC 4180 quoting and formula neutralization', () => {
  assert.equal(CRM_CSV_HEADERS.length, 39);
  assert.equal(CRM_CSV_HEADERS[0], 'Lead ID');
  assert.equal(CRM_CSV_HEADERS[16], 'Pipeline Stage');
  assert.equal(CRM_CSV_HEADERS[17], 'Lead Data Gathering & Verification');
  assert.equal(CRM_CSV_HEADERS[38], 'Prepare Invoice & Collect Payment');

  const csv = buildLeadsCsv([
    makeLead({
      leadCode: 'LD-2026-001',
      dateCreated: '2026-12-22',
      leadOwner: 'Meet Shah',
      company: '=SUM(A1:A2), "Studio"',
      contactName: 'Riya Patel',
      contactPhone: '+91 9876543210',
      secondaryPhone: '',
      website: 'https://kiran.studio',
      socialIg: '@kiran',
      stage: 'proposal',
      expectedRevenue: 12500,
      activities: {
        data_gathering: 'done',
        outreach_whatsapp: 'na',
      },
      activityDates: {
        data_gathering: '2026-12-22',
      },
    }),
  ]);

  const lines = csv.split('\r\n');
  assert.equal(lines.length, 2);
  assert.ok(lines[0].startsWith('Lead ID,Date Created,Lead Owner,Business Name,'));
  assert.ok(lines[1].includes('"\'=SUM(A1:A2), ""Studio"""'));
  assert.ok(lines[1].includes("'+91 9876543210"));
  assert.ok(lines[1].includes("'@kiran"));
  assert.ok(lines[1].includes('Done (2026-12-22)'));
  assert.ok(lines[1].includes('N/A'));
  assert.ok(lines[1].includes('Pending'));
});

test('calculateCrmOverviewStats computes leads/opps split, unit breakdown, and activity funnel', () => {
  const leads: Lead[] = [
    makeLead({
      id: 'l1',
      recordType: 'lead',
      businessUnit: 'ADCA',
      stage: 'new',
      expectedRevenue: 5000,
      activities: {
        data_gathering: 'done',
        outreach_whatsapp: 'done',
        outreach_facebook: 'na',
      },
    }),
    makeLead({
      id: 'o1',
      recordType: 'opportunity',
      businessUnit: 'SB',
      stage: 'proposal',
      expectedRevenue: 10000,
      probability: 60,
      activities: {
        data_gathering: 'done',
      },
    }),
    makeLead({
      id: 'o2',
      recordType: 'opportunity',
      businessUnit: 'SBS',
      stage: 'won',
      expectedRevenue: 20000,
      probability: 100,
    }),
  ];

  const stats = calculateCrmOverviewStats(leads);
  assert.equal(stats.totalRecords, 3);
  assert.equal(stats.totalLeads, 1);
  assert.equal(stats.totalOpportunities, 2);
  assert.equal(stats.conversionRatePercent, 67);
  assert.equal(stats.pipeline.openDeals, 1);
  assert.equal(stats.pipeline.totalPipelineValue, 10000);
  assert.equal(stats.pipeline.weightedForecast, 6000);
  assert.equal(stats.pipeline.wonValue, 20000);
  assert.equal(stats.totalDoneSteps, 3);
  assert.equal(stats.totalPendingSteps, 62);
  assert.equal(stats.byUnit.ADCA.leads, 1);
  assert.equal(stats.byUnit.SB.openPipelineValue, 10000);
  assert.equal(stats.byUnit.SBS.wonValue, 20000);
  assert.equal(stats.activityFunnel.length, 4);
  assert.equal(stats.activityFunnel[0].label, 'Verification & Outreach');
  assert.equal(stats.activityFunnel[0].doneChecks, 3);
  assert.equal(stats.activityFunnel[0].naChecks, 1);
});

test('calculateLeaveDays counts inclusive date spans and defaults invalid or reversed ranges to 1', () => {
  assert.equal(calculateLeaveDays('2026-12-22', '2026-12-22'), 1);
  assert.equal(calculateLeaveDays('2026-12-20', '2026-12-24'), 5);
  assert.equal(calculateLeaveDays('2026-12-24', '2026-12-20'), 1);
  assert.equal(calculateLeaveDays('', '2026-12-20'), 1);
  assert.equal(calculateLeaveDays('not-a-date', '2026-12-20'), 1);
});

test('calculateMemberCrmWorkload matches leadOwner case-insensitively and excludes won/lost from open pipeline', () => {
  const members = [
    { id: 'm1', name: 'Meet Shah' },
    { id: 'm2', name: 'Priya Mehta' },
  ];
  const leads: Lead[] = [
    makeLead({
      id: 'l1',
      leadOwner: 'meet shah',
      recordType: 'lead',
      stage: 'new',
      expectedRevenue: 5000,
      activities: { data_gathering: 'done', outreach_whatsapp: 'done' },
    }),
    makeLead({
      id: 'o1',
      leadOwner: 'Meet Shah',
      recordType: 'opportunity',
      stage: 'proposal',
      expectedRevenue: 15000,
      activities: { data_gathering: 'done' },
    }),
    makeLead({
      id: 'o2',
      leadOwner: 'MEET SHAH',
      recordType: 'opportunity',
      stage: 'won',
      expectedRevenue: 25000,
    }),
    makeLead({
      id: 'o3',
      leadOwner: 'Meet Shah',
      recordType: 'opportunity',
      stage: 'lost',
      expectedRevenue: 9000,
    }),
  ];

  const workload = calculateMemberCrmWorkload(members, leads);
  assert.equal(workload.m1.leadsCount, 1);
  assert.equal(workload.m1.opportunitiesCount, 3);
  assert.equal(workload.m1.openPipelineValue, 15000);
  assert.equal(workload.m1.pendingActivities, 85);
  assert.equal(workload.m2.leadsCount, 0);
  assert.equal(workload.m2.opportunitiesCount, 0);
  assert.equal(workload.m2.openPipelineValue, 0);
});

test('calculateWorkforceSummary aggregates headcount, 12-team capacity, today attendance, and leave counts', () => {
  const members: TeamMember[] = [
    { id: 'm1', name: 'Meet Shah', email: 'meet@akshar.test', role: 'Founder', department: 'founding', employmentType: 'full_time', hourlyRate: 80, weeklyCapacityHours: 40, active: true, ownerId: 'u1' },
    { id: 'm2', name: 'Riya Patel', email: 'riya@akshar.test', role: 'Video Lead', department: 'video', employmentType: 'full_time', hourlyRate: 50, weeklyCapacityHours: 35, active: true, ownerId: 'u1' },
    { id: 'm3', name: 'Dev Joshi', email: 'dev@akshar.test', role: 'Designer', department: 'creative', employmentType: 'contractor', hourlyRate: 40, weeklyCapacityHours: 20, active: false, ownerId: 'u1' },
  ];
  const attendance: AttendanceRecord[] = [
    { id: 'a1', memberId: 'm1', memberName: 'Meet Shah', functionalTeam: 'founding', businessUnit: 'ADCA', date: '2026-12-22', status: 'present', checkIn: '09:30', checkOut: '18:00', hoursWorked: 8.5, notes: '', ownerId: 'u1' },
    { id: 'a2', memberId: 'm2', memberName: 'Riya Patel', functionalTeam: 'video', businessUnit: 'ADCA', date: '2026-12-22', status: 'remote', checkIn: '10:00', checkOut: '17:30', hoursWorked: 7.5, notes: '', ownerId: 'u1' },
    { id: 'a3', memberId: 'm1', memberName: 'Meet Shah', functionalTeam: 'founding', businessUnit: 'ADCA', date: '2026-12-21', status: 'absent', checkIn: '', checkOut: '', hoursWorked: 0, notes: '', ownerId: 'u1' },
  ];
  const leaveRequests: LeaveRequest[] = [
    { id: 'lv1', memberId: 'm2', memberName: 'Riya Patel', functionalTeam: 'video', businessUnit: 'ADCA', leaveType: 'casual', startDate: '2026-12-28', endDate: '2026-12-29', days: 2, reason: 'Family', status: 'pending', ownerId: 'u1' },
    { id: 'lv2', memberId: 'm1', memberName: 'Meet Shah', functionalTeam: 'founding', businessUnit: 'ADCA', leaveType: 'annual', startDate: '2026-12-30', endDate: '2026-12-31', days: 2, reason: 'Year end', status: 'approved', ownerId: 'u1' },
  ];

  const summary = calculateWorkforceSummary({
    members,
    attendance,
    leaveRequests,
    todayIso: '2026-12-22',
  });

  assert.equal(summary.totalMembers, 3);
  assert.equal(summary.activeMembers, 2);
  assert.equal(summary.inactiveMembers, 1);
  assert.equal(summary.weeklyCapacityHours, 75);
  assert.equal(summary.presentToday, 1);
  assert.equal(summary.remoteToday, 1);
  assert.equal(summary.absentToday, 0);
  assert.equal(summary.onLeaveToday, 0);
  assert.equal(summary.hoursLoggedToday, 16);
  assert.equal(summary.pendingLeaves, 1);
  assert.equal(summary.approvedLeaves, 1);
  assert.equal(summary.capacityByTeam.length, 12);
  assert.equal(summary.capacityByTeam.find((t) => t.teamId === 'founding')?.weeklyCapacityHours, 40);
  assert.equal(summary.capacityByTeam.find((t) => t.teamId === 'video')?.activeMembers, 1);
  assert.equal(summary.capacityByTeam.find((t) => t.teamId === 'design')?.activeMembers, 0);
});

test('buildAttendanceCsv exports 9 headers with RFC 4180 escaping and formula neutralization', () => {
  assert.equal(ATTENDANCE_CSV_HEADERS.length, 9);
  assert.deepEqual(ATTENDANCE_CSV_HEADERS, [
    'Date',
    'Member Name',
    'Functional Team',
    'Business Unit',
    'Status',
    'Check In',
    'Check Out',
    'Hours Worked',
    'Notes',
  ]);

  const csv = buildAttendanceCsv([
    {
      id: 'a1',
      memberId: 'm1',
      memberName: '=CMD|calc',
      functionalTeam: 'surtiebhaiyo_studios',
      businessUnit: 'SBS',
      date: '2026-12-22',
      status: 'half_day',
      checkIn: '09:30',
      checkOut: '13:30',
      hoursWorked: 4,
      notes: 'Shoot, "Outdoor"',
      ownerId: 'u1',
    },
  ]);

  const lines = csv.split('\r\n');
  assert.equal(lines.length, 2);
  assert.ok(lines[0].startsWith('Date,Member Name,Functional Team,'));
  assert.ok(lines[1].includes("'=CMD|calc"));
  assert.ok(lines[1].includes('SurtieBhaiyo Studios Team'));
  assert.ok(lines[1].includes('Half day'));
  assert.ok(lines[1].includes('"Shoot, ""Outdoor"""'));
});

test('calculateAttendanceFromCheckInOut classifies open shift, absent, half_day, remote, late, and present accurately', () => {
  // Active open shift before grace cutoff
  const openOnTime = calculateAttendanceFromCheckInOut({
    checkInTime: '09:45',
    checkOutTime: '',
    workMode: 'office',
  });
  assert.equal(openOnTime.status, 'present');
  assert.equal(openOnTime.isLate, false);

  // Active open shift after 10:00 AM grace cutoff
  const openLate = calculateAttendanceFromCheckInOut({
    checkInTime: '10:20',
    checkOutTime: '',
    workMode: 'office',
  });
  assert.equal(openLate.status, 'late');
  assert.equal(openLate.isLate, true);

  // Very short shift (< 0.25h) -> absent
  const shortShift = calculateAttendanceFromCheckInOut({
    checkInTime: '09:30',
    checkOutTime: '09:35',
    workMode: 'office',
    durationSeconds: 300,
  });
  assert.equal(shortShift.status, 'absent');

  // Half day (< 7.5h)
  const halfDay = calculateAttendanceFromCheckInOut({
    checkInTime: '09:30',
    checkOutTime: '14:00',
    workMode: 'office',
  });
  assert.equal(halfDay.status, 'half_day');
  assert.equal(halfDay.hoursWorked, 4.5);

  // Remote full day (>= 7.5h)
  const remoteFull = calculateAttendanceFromCheckInOut({
    checkInTime: '10:30',
    checkOutTime: '18:30',
    workMode: 'remote',
  });
  assert.equal(remoteFull.status, 'remote');
  assert.equal(remoteFull.hoursWorked, 8);
  assert.equal(remoteFull.isLate, true);

  // Office full day late
  const lateFull = calculateAttendanceFromCheckInOut({
    checkInTime: '10:15',
    checkOutTime: '18:15',
    workMode: 'office',
  });
  assert.equal(lateFull.status, 'late');
  assert.equal(lateFull.hoursWorked, 8);

  // Office full day on time
  const presentFull = calculateAttendanceFromCheckInOut({
    checkInTime: '09:30',
    checkOutTime: '17:30',
    workMode: 'office',
  });
  assert.equal(presentFull.status, 'present');
  assert.equal(presentFull.hoursWorked, 8);
  assert.equal(presentFull.isLate, false);
});

test('formatDurationSeconds and getActivityElapsedSeconds calculate live elapsed time cleanly', () => {
  assert.equal(formatDurationSeconds(0), '00:00:00');
  assert.equal(formatDurationSeconds(3665), '01:01:05');
  assert.equal(formatDurationSeconds(-12), '00:00:00');

  assert.equal(getActivityElapsedSeconds({ accumulatedSeconds: 120, timerStartedAtMs: null }, 50000), 120);
  assert.equal(getActivityElapsedSeconds({ accumulatedSeconds: 60, timerStartedAtMs: 10000 }, 25000), 75);
});

test('calculateLeaveBalances deducts only approved non-unpaid leave requests for the member', () => {
  const requests: LeaveRequest[] = [
    { id: '1', memberId: 'm1', memberName: 'Meet', functionalTeam: 'sales', businessUnit: 'ADCA', leaveType: 'annual', startDate: '2026-12-01', endDate: '2026-12-03', days: 3, reason: 'Trip', status: 'approved', ownerId: 'u1' },
    { id: '2', memberId: 'm1', memberName: 'Meet', functionalTeam: 'sales', businessUnit: 'ADCA', leaveType: 'annual', startDate: '2026-12-10', endDate: '2026-12-11', days: 2, reason: 'Pending', status: 'pending', ownerId: 'u1' },
    { id: '3', memberId: 'm1', memberName: 'Meet', functionalTeam: 'sales', businessUnit: 'ADCA', leaveType: 'sick', startDate: '2026-12-05', endDate: '2026-12-05', days: 1, reason: 'Flu', status: 'rejected', ownerId: 'u1' },
    { id: '4', memberId: 'm1', memberName: 'Meet', functionalTeam: 'sales', businessUnit: 'ADCA', leaveType: 'unpaid', startDate: '2026-12-06', endDate: '2026-12-06', days: 1, reason: 'Personal', status: 'approved', ownerId: 'u1' },
    { id: '5', memberId: 'm2', memberName: 'Riya', functionalTeam: 'video', businessUnit: 'ADCA', leaveType: 'casual', startDate: '2026-12-07', endDate: '2026-12-07', days: 1, reason: 'Errand', status: 'approved', ownerId: 'u1' },
  ];

  const balances = calculateLeaveBalances('m1', requests);
  assert.equal(balances.annual.used, 3);
  assert.equal(balances.annual.remaining, 15);
  assert.equal(balances.sick.used, 0);
  assert.equal(balances.casual.used, 0);
});

test('calculatePayrollBreakdown prorates unpaid/absent days and applies overtime, allowances, and deductions', () => {
  const result = calculatePayrollBreakdown({
    baseSalary: 22000,
    workingDays: 22,
    unpaidLeaveDays: 1,
    absentDays: 1,
    overtimeHours: 5,
    hourlyRate: 200,
    allowances: 1500,
    deductions: 500,
  });
  assert.equal(result.proratedDeduction, 2000);
  assert.equal(result.overtimePay, 1000);
  assert.equal(result.netPay, 22000);
});

test('buildSafeMailtoUrl encodes safely, strips CRLF, and rejects invalid emails', () => {
  assert.equal(buildSafeMailtoUrl({ to: 'not-an-email', subject: 'Hi', body: 'Test' }), null);
  assert.equal(buildSafeMailtoUrl({ to: '', subject: 'Hi', body: 'Test' }), null);

  const url = buildSafeMailtoUrl({
    to: 'team@akshardigital.com\r\n',
    subject: 'Lead\r\nAssigned',
    body: 'Line 1\r\nLine 2',
  });
  assert.ok(url?.startsWith('mailto:team%40akshardigital.com?subject=Lead%20Assigned&body=Line%201%0ALine%202'));
});

test('buildTimesheetsCsv exports 11 headers with formula neutralization', () => {
  assert.equal(TIMESHEET_CSV_HEADERS.length, 11);
  const csv = buildTimesheetsCsv([
    {
      date: '2026-12-22',
      memberName: '=SUM(1,2)',
      functionalTeam: 'ads',
      source: 'activity_timer',
      workMode: 'remote',
      checkInTime: '10:00',
      checkOutTime: '12:30',
      hours: 2.5,
      status: 'submitted',
      activityTitle: 'Follow-Up, "Urgent"',
      notes: '',
    },
  ]);
  const lines = csv.split('\r\n');
  assert.equal(lines.length, 2);
  assert.ok(lines[0].startsWith('Date,Member Name,Functional Team,Source,'));
  assert.ok(lines[1].includes("'=SUM(1,2)"));
  assert.ok(lines[1].includes('Ads Team'));
  assert.ok(lines[1].includes('"Follow-Up, ""Urgent"""'));
});

test('toDateIso handles strings, Date, Firestore Timestamp-like objects, and invalid values', () => {
  assert.equal(toDateIso('2026-12-22T14:30:00Z'), '2026-12-22');
  assert.equal(toDateIso('2026-12-22'), '2026-12-22');
  assert.equal(toDateIso(new Date('2026-12-21T08:00:00Z')), '2026-12-21');
  assert.equal(toDateIso({ toDate: () => new Date('2026-12-20T05:00:00Z') }), '2026-12-20');
  assert.equal(toDateIso({ seconds: 1797897600 }), '2026-12-22');
  assert.equal(toDateIso(null), '');
  assert.equal(toDateIso('not-a-date'), '');
});

test('getMyDaySnapshot surfaces today check-in, tasks, leads created, deadlines, and overdue items', () => {
  const leads: Lead[] = [
    makeLead({ id: 'l1', recordType: 'lead', dateCreated: '2026-12-22', expectedRevenue: 4000, expectedCloseDate: '2026-12-22', stage: 'new' }),
    makeLead({ id: 'l2', recordType: 'opportunity', dateCreated: '2026-12-10', expectedRevenue: 12000, expectedCloseDate: '2026-12-18', stage: 'proposal' }),
    makeLead({ id: 'l3', recordType: 'opportunity', dateCreated: '2026-12-10', expectedRevenue: 9000, expectedCloseDate: '2026-12-22', stage: 'won' }),
  ];

  const snapshot = getMyDaySnapshot({
    leads,
    activities: [
      { id: 'a1', leadId: 'l1', company: 'Kiran Studio', title: 'Cold Call', activityType: 'call', status: 'todo', assignedToUid: 'u1', assignedToName: 'Meet', ownerId: 'u1', dueDate: '2026-12-22', timerStartedAtMs: null, accumulatedSeconds: 0 },
      { id: 'a2', leadId: 'l2', company: 'Beta Co', title: 'Follow-up Quote', activityType: 'quote', status: 'done', assignedToUid: 'u1', assignedToName: 'Meet', ownerId: 'u1', dueDate: '2026-12-22', timerStartedAtMs: null, accumulatedSeconds: 600 },
      { id: 'a3', leadId: 'l2', company: 'Beta Co', title: 'Late Task', activityType: 'task', status: 'todo', assignedToUid: 'u1', assignedToName: 'Meet', ownerId: 'u1', dueDate: '2026-12-19', timerStartedAtMs: null, accumulatedSeconds: 0 },
    ],
    attendance: [
      { id: 'at1', memberId: 'm1', memberUserId: 'u1', memberName: 'Meet', functionalTeam: 'sales', businessUnit: 'ADCA', date: '2026-12-22', status: 'present', checkIn: '09:30', checkOut: '17:30', hoursWorked: 8, notes: '', ownerId: 'u1' },
    ],
    timesheets: [
      { id: 'ts1', userId: 'u1', memberId: 'm1', date: '2026-12-22', source: 'shift', workMode: 'office', checkInTime: '09:30', checkOutTime: '17:30', hours: 8, status: 'submitted' },
      { id: 'ts2', userId: 'u1', memberId: 'm1', date: '2026-12-22', source: 'activity_timer', workMode: 'office', checkInTime: '11:00', checkOutTime: '11:30', hours: 0.5, status: 'submitted' },
      { id: 'ts3', userId: 'u1', memberId: 'm1', date: '2026-12-22', source: 'task_timer', workMode: 'office', checkInTime: '12:00', checkOutTime: '13:00', hours: 1, status: 'submitted' },
    ],
    currentUserUid: 'u1',
    linkedMemberId: 'm1',
    weeklyCapacityHours: 40,
    todayIso: '2026-12-22',
  });

  assert.equal(snapshot.todayAttendance?.status, 'present');
  assert.equal(snapshot.shiftHoursToday, 8);
  assert.equal(snapshot.activityTimerHoursToday, 0.5);
  assert.equal(snapshot.taskTimerHoursToday, 1);
  assert.equal(snapshot.timerHoursToday, 1.5);
  // 8h attendance/shift (not double-counted!) + 1.5h timers = 9.5h total worked
  assert.equal(snapshot.totalWorkedHoursToday, 9.5);
  assert.equal(snapshot.weeklyTargetHours, 40);
  assert.equal(snapshot.dailyTargetHours, 8);
  assert.equal(snapshot.remainingHoursToday, 0);
  assert.equal(snapshot.overtimeHoursToday, 1.5);
  assert.equal(snapshot.targetProgressPercent, 100);
  assert.equal(snapshot.todayTasks.length, 3);
  assert.equal(snapshot.completedTasksToday, 1);
  assert.equal(snapshot.todayLeadsCreated.length, 1);
  assert.equal(snapshot.todayLeadsValue, 4000);
  // Deadlines today: deal l1 + activity a1 (won deal l3 and done activity a2 excluded!)
  assert.equal(snapshot.todayDeadlines.length, 2);
  // Overdue deadlines: deal l2 + activity a3
  assert.equal(snapshot.overdueDeadlines.length, 2);
});

test('calculateBiDashboardStats aggregates sales funnel, source conversion, activity time, and HRMS metrics', () => {
  const leads: Lead[] = [
    makeLead({ id: '1', recordType: 'lead', source: 'Instagram', serviceType: 'Ads', expectedRevenue: 5000, businessUnit: 'ADCA' }),
    makeLead({ id: '2', recordType: 'opportunity', source: 'Instagram', serviceType: 'Ads', stage: 'proposal', expectedRevenue: 15000, probability: 50, businessUnit: 'ADCA' }),
    makeLead({ id: '3', recordType: 'opportunity', source: 'Referral', serviceType: 'Branding', stage: 'won', expectedRevenue: 20000, probability: 100, businessUnit: 'SB' }),
  ];

  const stats = calculateBiDashboardStats({
    leads,
    activities: [
      { activityType: 'call', status: 'done', assignedToUid: 'u1', assignedToName: 'Meet', accumulatedSeconds: 3600, timerStartedAtMs: null },
      { activityType: 'whatsapp', status: 'todo', assignedToUid: 'u1', assignedToName: 'Meet', accumulatedSeconds: 1800, timerStartedAtMs: null },
    ],
    timesheets: [
      { source: 'shift', hours: 8, functionalTeam: 'sales' },
      { source: 'activity_timer', hours: 1.5, functionalTeam: 'sales' },
    ],
    attendance: [
      { id: 'a1', memberId: 'm1', memberName: 'Meet', functionalTeam: 'sales', businessUnit: 'ADCA', date: '2026-12-22', status: 'present', checkIn: '09:30', checkOut: '17:30', hoursWorked: 8, notes: '', ownerId: 'u1' },
      { id: 'a2', memberId: 'm2', memberName: 'Riya', functionalTeam: 'video', businessUnit: 'ADCA', date: '2026-12-22', status: 'absent', checkIn: '', checkOut: '', hoursWorked: 0, notes: '', ownerId: 'u1' },
    ],
    leaveRequests: [
      { id: 'lv1', memberId: 'm1', memberName: 'Meet', functionalTeam: 'sales', businessUnit: 'ADCA', leaveType: 'annual', startDate: '2026-12-25', endDate: '2026-12-26', days: 2, reason: 'Holiday', status: 'approved', ownerId: 'u1' },
    ],
    payrollRecords: [
      { status: 'paid', netPay: 50000 },
      { status: 'draft', netPay: 30000 },
    ],
    members: [
      { id: 'm1', name: 'Meet', email: 'm@akshar.test', role: 'Sales', department: 'sales', employmentType: 'full_time', hourlyRate: 0, weeklyCapacityHours: 40, active: true, ownerId: 'u1' },
    ],
    nowMs: Date.parse('2026-12-22T12:00:00Z'),
  });

  assert.equal(stats.sales.avgDealSize, 15000);
  const ig = stats.sales.bySource.find((s) => s.source === 'Instagram');
  assert.equal(ig?.leads, 1);
  assert.equal(ig?.opportunities, 1);
  assert.equal(ig?.conversionRatePercent, 50);
  assert.equal(stats.activity.totalActivities, 2);
  assert.equal(stats.activity.completionRatePercent, 50);
  assert.equal(stats.activity.totalLoggedHours, 9.5);
  assert.equal(stats.activity.byAssignee[0].loggedHours, 1.5);
  assert.equal(stats.hrms.attendanceRatePercent, 50);
  assert.equal(stats.hrms.payrollSummary.paidNetPay, 50000);
  assert.equal(stats.hrms.payrollSummary.draftNetPay, 30000);
  assert.equal(stats.hrms.capacityByTeam.find((t) => t.teamId === 'sales')?.timesheetHours, 9.5);
});

test('permission helpers default unset modules to admin, enforce levels, and return presets', () => {
  const defaultPerms = resolveUserPermissions(null);
  assert.equal(countAccessibleModules(defaultPerms), 12);
  assert.equal(hasModuleAccess(defaultPerms, 'finance', 'admin'), true);
  assert.equal(hasModuleAccess(defaultPerms, 'tasks', 'admin'), true);

  const restricted = resolveUserPermissions({
    permissions: {
      finance: 'none',
      projects: 'view',
      crm: 'edit',
    },
  });
  assert.equal(countAccessibleModules(restricted), 11);
  assert.equal(hasModuleAccess(restricted, 'finance', 'view'), false);
  assert.equal(hasModuleAccess(restricted, 'projects', 'view'), true);
  assert.equal(hasModuleAccess(restricted, 'projects', 'edit'), false);
  assert.equal(hasModuleAccess(restricted, 'crm', 'edit'), true);
  assert.equal(hasModuleAccess(restricted, 'crm', 'admin'), false);
  assert.equal(hasModuleAccess(restricted, 'discussions', 'admin'), true);

  const standardPreset = getPermissionPreset('standard');
  assert.equal(standardPreset.finance, 'none');
  assert.equal(standardPreset.projects, 'edit');
  assert.equal(standardPreset.tasks, 'edit');
  assert.equal(standardPreset.bi, 'view');
  assert.equal(countAccessibleModules(standardPreset), 11);

  const viewerPreset = getPermissionPreset('viewer');
  assert.equal(viewerPreset.workforce, 'none');
  assert.equal(viewerPreset.finance, 'none');
  assert.equal(viewerPreset.crm, 'view');
  assert.equal(viewerPreset.tasks, 'view');
  assert.equal(countAccessibleModules(viewerPreset), 10);

  const adminPreset = getPermissionPreset('admin');
  assert.equal(countAccessibleModules(adminPreset), 12);
  assert.equal(hasModuleAccess(adminPreset, 'workforce', 'admin'), true);
});

test('calculateUserGamificationStats computes XP, levels, attendance streak, and badges accurately', () => {
  const stats = calculateUserGamificationStats({
    userUid: 'u1',
    userName: 'Meet Shah',
    memberId: 'm1',
    leads: [
      { ownerId: 'u1', assignedToUid: 'u1', stage: 'won' },
      { ownerId: 'u1', assignedToUid: 'u1', stage: 'new' },
      { ownerId: 'u2', assignedToUid: 'u2', stage: 'won' },
    ],
    activities: [
      { ownerId: 'u1', assignedToUid: 'u1', status: 'done', accumulatedSeconds: 7200, timerStartedAtMs: null },
      { ownerId: 'u1', assignedToUid: 'u1', status: 'done', accumulatedSeconds: 3600, timerStartedAtMs: null },
      { ownerId: 'u1', assignedToUid: 'u1', status: 'todo', accumulatedSeconds: 0, timerStartedAtMs: null },
    ],
    attendance: [
      { memberId: 'm1', memberUserId: 'u1', ownerId: 'u1', date: '2026-12-22', status: 'present' },
      { memberId: 'm1', memberUserId: 'u1', ownerId: 'u1', date: '2026-12-21', status: 'remote' },
      { memberId: 'm1', memberUserId: 'u1', ownerId: 'u1', date: '2026-12-20', status: 'late' },
      { memberId: 'm1', memberUserId: 'u1', ownerId: 'u1', date: '2026-12-20', status: 'present' },
      { memberId: 'm1', memberUserId: 'u1', ownerId: 'u1', date: '2026-12-19', status: 'absent' },
    ],
    projects: [
      { ownerId: 'u2', assignedToUid: 'u1', assigneeName: 'Meet Shah', status: 'completed' },
      { ownerId: 'u1', assignedToUid: 'u1', assigneeName: 'Meet Shah', status: 'in_progress' },
    ],
    approvals: [
      { ownerId: 'u1', status: 'approved', requestedBy: 'Meet Shah' },
      { ownerId: 'u1', status: 'pending', requestedBy: 'Meet Shah' },
    ],
    messages: [{ ownerId: 'u1' }, { ownerId: 'u1' }, { ownerId: 'u2' }],
    todayIso: '2026-12-22',
    nowMs: Date.parse('2026-12-22T12:00:00Z'),
  });

  const expectedXp =
    3 * XP_RULES.checkInDay +
    2 * XP_RULES.completedActivity +
    3 * XP_RULES.timerHour +
    2 * XP_RULES.leadCreated +
    1 * XP_RULES.wonDeal +
    1 * XP_RULES.completedProject +
    1 * XP_RULES.approvedItem +
    2 * XP_RULES.discussionMessage;

  assert.equal(stats.breakdown.attendanceDays, 3);
  assert.equal(stats.breakdown.completedActivities, 2);
  assert.equal(stats.breakdown.timerHours, 3);
  assert.equal(stats.breakdown.leadsCreated, 2);
  assert.equal(stats.breakdown.wonDeals, 1);
  assert.equal(stats.breakdown.completedProjects, 1);
  assert.equal(stats.breakdown.approvedItems, 1);
  assert.equal(stats.breakdown.discussionPosts, 2);
  assert.equal(stats.totalXp, expectedXp);
  assert.equal(stats.attendanceStreak, 3);
  assert.equal(stats.level, 3);
  assert.equal(stats.levelTitle, 'Campaign Builder');
  assert.equal(stats.nextLevelXp, 800);

  assert.equal(stats.badges.find((b) => b.id === 'first_checkin')?.earned, true);
  assert.equal(stats.badges.find((b) => b.id === 'closer')?.earned, true);
  assert.equal(stats.badges.find((b) => b.id === 'project_shipper')?.earned, true);
  assert.equal(stats.badges.find((b) => b.id === 'streak_5')?.earned, false);
});

test('calculateAgencyLeaderboard filters active members and sorts descending by XP', () => {
  const members: TeamMember[] = [
    { id: 'm1', name: 'Aarav', linkedUserId: 'u1', email: 'a@akshar.test', role: 'Designer', department: 'design', employmentType: 'full_time', hourlyRate: 0, weeklyCapacityHours: 40, active: true, ownerId: 'u1' },
    { id: 'm1-admin', name: 'Aarav Admin', linkedUserId: 'u1', email: 'a@akshar.test', role: 'Admin', department: 'founding', employmentType: 'full_time', hourlyRate: 0, weeklyCapacityHours: 40, active: true, permissions: { crm: 'admin' }, ownerId: 'u1' },
    { id: 'm2', name: 'Riya', linkedUserId: 'u2', email: 'r@akshar.test', role: 'Sales Lead', department: 'sales', employmentType: 'full_time', hourlyRate: 0, weeklyCapacityHours: 40, active: true, ownerId: 'u2' },
    { id: 'm3', name: 'Inactive User', linkedUserId: 'u3', email: 'i@akshar.test', role: 'Video', department: 'video', employmentType: 'contractor', hourlyRate: 0, weeklyCapacityHours: 20, active: false, ownerId: 'u3' },
  ];

  const board = calculateAgencyLeaderboard({
    members,
    leads: [{ ownerId: 'u2', assignedToUid: 'u2', stage: 'won' }],
    activities: [],
    attendance: [{ memberId: 'm1-admin', memberUserId: 'u1', ownerId: 'u1', date: '2026-12-22', status: 'present' }],
    projects: [],
    approvals: [],
    messages: [{ ownerId: 'u3' }],
    todayIso: '2026-12-22',
  });

  assert.equal(board.length, 2);
  assert.equal(board[0].name, 'Riya');
  assert.equal(board[0].memberId, 'm2');
  assert.equal(board[0].totalXp, XP_RULES.leadCreated + XP_RULES.wonDeal);
  assert.equal(board[1].name, 'Aarav Admin');
  assert.equal(board[1].memberId, 'm1-admin');
  assert.equal(board[1].totalXp, XP_RULES.checkInDay);
});

test('task check-in/check-out helpers calculate elapsed seconds, session logs, and summaries accurately', () => {
  const startMs = Date.parse('2026-12-22T09:00:00Z');
  const nowMs = Date.parse('2026-12-22T10:30:00Z'); // +5400s (1.5h)

  const activeTask: AgencyTask = {
    id: 't1',
    title: 'Design social launch carousel',
    description: '',
    dueDate: '2026-12-22',
    priority: 'high',
    status: 'in_progress',
    linkedLeadId: '',
    linkedOrderId: '',
    category: 'Design',
    estimatedHours: 4,
    checkedInAtMs: startMs,
    accumulatedSeconds: 1800, // 0.5h previous session
    sessionCount: 1,
    ownerId: 'u1',
  };

  const overdueTask: AgencyTask = {
    id: 't2',
    title: 'Upload shoot selects',
    description: '',
    dueDate: '2026-12-19',
    priority: 'medium',
    status: 'todo',
    linkedLeadId: '',
    linkedOrderId: '',
    category: 'Video & Photo',
    estimatedHours: 2,
    checkedInAtMs: null,
    accumulatedSeconds: 0,
    sessionCount: 0,
    ownerId: 'u1',
  };

  const doneTask: AgencyTask = {
    id: 't3',
    title: 'Finalize invoice PDF',
    description: '',
    dueDate: '2026-12-18',
    priority: 'low',
    status: 'done',
    linkedLeadId: '',
    linkedOrderId: '',
    category: 'Operations',
    estimatedHours: 1,
    checkedInAtMs: null,
    accumulatedSeconds: 3600,
    sessionCount: 2,
    ownerId: 'u1',
  };

  assert.equal(isTaskCheckedIn(activeTask), true);
  assert.equal(isTaskCheckedIn(overdueTask), false);
  assert.equal(getTaskElapsedSeconds(activeTask, nowMs), 7200);
  assert.equal(getTaskElapsedSeconds(doneTask, nowMs), 3600);

  const checkout = calculateTaskCheckOutPayload(activeTask, nowMs);
  assert.equal(checkout.deltaSeconds, 5400);
  assert.equal(checkout.nextAccumulatedSeconds, 7200);
  assert.equal(checkout.nextSessionCount, 2);
  assert.equal(checkout.hours, 1.5);
  assert.equal(checkout.date, '2026-12-22');

  const summary = calculateTaskSummary([activeTask, overdueTask, doneTask], '2026-12-22', nowMs);
  assert.equal(summary.total, 3);
  assert.equal(summary.todo, 1);
  assert.equal(summary.inProgress, 1);
  assert.equal(summary.done, 1);
  assert.equal(summary.overdue, 1);
  assert.equal(summary.checkedInCount, 1);
  assert.equal(summary.totalLoggedHours, 3);
  assert.equal(summary.totalEstimatedHours, 7);
  assert.equal(summary.totalSessions, 3);
});

test('isCrmAdminMember identifies primary admin and active CRM admin members only', () => {
  assert.equal(isCrmAdminMember(PRIMARY_ADMIN_EMAIL, null), true);
  assert.equal(isCrmAdminMember('AKSHARUMDIGITAL@GMAIL.COM', { active: false, permissions: { crm: 'none' } }), true);
  assert.equal(isCrmAdminMember('emp@akshar.test', { active: true, permissions: { crm: 'admin' } }), true);
  assert.equal(isCrmAdminMember('emp@akshar.test', { active: false, permissions: { crm: 'admin' } }), false);
  assert.equal(isCrmAdminMember('emp@akshar.test', { active: true, permissions: { crm: 'edit' } }), false);
  assert.equal(isCrmAdminMember('emp@akshar.test', { active: true, permissions: { crm: 'view' } }), false);
  assert.equal(isCrmAdminMember('emp@akshar.test', { active: true }), false);
  assert.equal(isCrmAdminMember('emp@akshar.test', null), false);
});

test('selectBestTeamMemberForUser prefers active CRM Admin profile over duplicate stale docs', () => {
  const members = [
    {
      id: 'm-stale',
      email: 'akshar@adca.test',
      active: true,
      linkedUserId: 'u-akshar',
      permissions: { crm: 'edit' as const },
    },
    {
      id: 'm-admin',
      email: 'akshar@adca.test',
      active: true,
      linkedUserId: 'u-akshar',
      permissions: { crm: 'admin' as const },
    },
    {
      id: 'm-inactive-admin',
      email: 'akshar@adca.test',
      active: false,
      linkedUserId: 'u-akshar',
      permissions: { crm: 'admin' as const },
    },
  ];

  // Even if preferredMemberId points to m-stale, the active CRM Admin profile must win.
  assert.equal(
    selectBestTeamMemberForUser(members, 'u-akshar', 'AKSHAR@ADCA.TEST', 'm-stale')?.id,
    'm-admin'
  );
  // If no admin profile exists, keep preferredMemberId to avoid churning user links.
  assert.equal(
    selectBestTeamMemberForUser(
      [
        { id: 'm1', email: 'a@test.com', active: true, linkedUserId: 'u1', permissions: { crm: 'edit' as const } },
        { id: 'm2', email: 'a@test.com', active: true, linkedUserId: 'u1', permissions: { crm: 'edit' as const } },
      ],
      'u1',
      'a@test.com',
      'm2'
    )?.id,
    'm2'
  );
  assert.equal(selectBestTeamMemberForUser(members, 'other', 'other@test.com'), null);
});

test('isCrmAdminSyncedForCaller mirrors Firestore isCrmAdmin() strictly', () => {
  const members = [
    { id: 'm-stale', active: true, linkedUserId: 'u-akshar', permissions: { crm: 'edit' as const } },
    { id: 'm-admin', active: true, linkedUserId: 'u-akshar', permissions: { crm: 'admin' as const } },
    { id: 'm-unlinked', active: true, linkedUserId: '', permissions: { crm: 'admin' as const } },
    { id: 'm-inactive', active: false, linkedUserId: 'u-akshar', permissions: { crm: 'admin' as const } },
  ];

  // Primary admin always bypasses member link check.
  assert.equal(
    isCrmAdminSyncedForCaller({
      userEmail: PRIMARY_ADMIN_EMAIL,
      userUid: 'u-primary',
      userMemberId: '',
      members: [],
    }),
    true
  );
  // Non-primary admin requires userMemberId pointing to an active, linked CRM Admin doc.
  assert.equal(
    isCrmAdminSyncedForCaller({
      userEmail: 'akshar@adca.test',
      userUid: 'u-akshar',
      userMemberId: 'm-admin',
      members,
    }),
    true
  );
  assert.equal(
    isCrmAdminSyncedForCaller({
      userEmail: 'akshar@adca.test',
      userUid: 'u-akshar',
      userMemberId: 'm-stale',
      members,
    }),
    false
  );
  assert.equal(
    isCrmAdminSyncedForCaller({
      userEmail: 'akshar@adca.test',
      userUid: 'u-akshar',
      userMemberId: 'm-unlinked',
      members,
    }),
    false
  );
  assert.equal(
    isCrmAdminSyncedForCaller({
      userEmail: 'akshar@adca.test',
      userUid: 'u-akshar',
      userMemberId: 'm-inactive',
      members,
    }),
    false
  );
  assert.equal(
    isCrmAdminSyncedForCaller({
      userEmail: 'akshar@adca.test',
      userUid: 'u-akshar',
      userMemberId: '',
      members,
    }),
    false
  );
});

test('sanitizeTeamMemberWritePayload omits permissions on non-admin edits and caps crm admin on non-admin creates', () => {
  const base = {
    name: 'Riddhi Chavda',
    phone: '9999999999',
    permissions: { crm: 'admin' as const, finance: 'none' as const },
  };

  // Non-admin editing own profile must omit permissions completely so Firestore rules allow the save.
  const editedByStaff = sanitizeTeamMemberWritePayload(base, {
    isEditing: true,
    canManagePermissions: false,
  });
  assert.equal('permissions' in editedByStaff, false);
  assert.equal(editedByStaff.phone, '9999999999');

  // Non-admin creating a profile cannot assign crm: 'admin'.
  const createdByStaff = sanitizeTeamMemberWritePayload(base, {
    isEditing: false,
    canManagePermissions: false,
  });
  assert.equal(createdByStaff.permissions?.crm, 'edit');
  assert.equal(createdByStaff.permissions?.finance, 'none');

  // Non-admin creating with missing permissions gets standard preset.
  const withoutPermsInput: {
    name: string;
    permissions?: { crm?: 'admin' | 'edit' | 'view' | 'none'; finance?: 'admin' | 'edit' | 'view' | 'none' };
  } = { name: 'New Staff' };
  const createdWithoutPerms = sanitizeTeamMemberWritePayload(withoutPermsInput, {
    isEditing: false,
    canManagePermissions: false,
  });
  assert.equal(createdWithoutPerms.permissions?.crm, 'edit');
  assert.equal(createdWithoutPerms.permissions?.finance, 'none');

  // Admin edits and creates keep permissions verbatim.
  const editedByAdmin = sanitizeTeamMemberWritePayload(base, {
    isEditing: true,
    canManagePermissions: true,
  });
  assert.equal(editedByAdmin.permissions?.crm, 'admin');
});

test('normalizeMyDayShortcuts and reorderMyDayShortcuts sanitize, filter by permission, and reorder safely', () => {
  // Non-array falls back to defaults filtered by allowed module IDs.
  const fallback = normalizeMyDayShortcuts(null, ['leads', 'tasks', 'finance']);
  assert.deepEqual(fallback, ['leads', 'tasks']);

  // Deduplicates, strips unknown/forbidden IDs, and keeps user order.
  const cleaned = normalizeMyDayShortcuts(
    ['finance', 'tasks', 'unknown', 'tasks', 'leads', 123],
    ['leads', 'tasks', 'projects']
  );
  assert.deepEqual(cleaned, ['tasks', 'leads']);

  // Explicit empty array stays empty (user cleared shortcuts).
  assert.deepEqual(normalizeMyDayShortcuts([], ['leads', 'tasks']), []);

  // Reordering moves adjacent items and clamps at boundaries.
  assert.deepEqual(reorderMyDayShortcuts(['leads', 'tasks', 'bi'], 'tasks', 'prev'), [
    'tasks',
    'leads',
    'bi',
  ]);
  assert.deepEqual(reorderMyDayShortcuts(['leads', 'tasks', 'bi'], 'tasks', 'next'), [
    'leads',
    'bi',
    'tasks',
  ]);
  assert.deepEqual(reorderMyDayShortcuts(['leads', 'tasks'], 'leads', 'prev'), ['leads', 'tasks']);
  assert.deepEqual(reorderMyDayShortcuts(['leads', 'tasks'], 'tasks', 'next'), ['leads', 'tasks']);
  assert.ok(DEFAULT_MY_DAY_SHORTCUTS.length > 0);
});

test('toTimestampMs parses numbers, Date, ISO strings, Firestore Timestamp-like objects, and rejects invalid values', () => {
  const iso = '2026-12-22T09:30:00.000Z';
  const expected = Date.parse(iso);
  assert.equal(toTimestampMs(expected), expected);
  assert.equal(toTimestampMs(new Date(iso)), expected);
  assert.equal(toTimestampMs(iso), expected);
  assert.equal(toTimestampMs({ toDate: () => new Date(iso) }), expected);
  assert.equal(toTimestampMs({ seconds: Math.floor(expected / 1000), nanoseconds: 500_000_000 }), Math.floor(expected / 1000) * 1000 + 500);
  assert.equal(toTimestampMs(null), 0);
  assert.equal(toTimestampMs('not-a-timestamp'), 0);
  assert.equal(toTimestampMs(Number.NaN), 0);
});

test('summarizeDailyShiftSessions aggregates multiple daily check-ins without overwriting prior sessions', () => {
  // Two closed sessions + one open 3rd session on the same day
  const multi = summarizeDailyShiftSessions([
    {
      id: 's2',
      checkInIso: '2026-12-22T13:30:00.000Z',
      checkOutIso: '2026-12-22T17:30:00.000Z',
      checkInTime: '13:30',
      checkOutTime: '17:30',
      durationSeconds: 14400, // 4h
      hours: 4,
      workMode: 'office',
      status: 'submitted',
    },
    {
      id: 's1',
      checkInIso: '2026-12-22T09:30:00.000Z',
      checkOutIso: '2026-12-22T12:30:00.000Z',
      checkInTime: '09:30',
      checkOutTime: '12:30',
      durationSeconds: 10800, // 3h
      hours: 3,
      workMode: 'office',
      status: 'submitted',
    },
    {
      id: 's3',
      checkInIso: '2026-12-22T18:00:00.000Z',
      checkOutIso: '',
      checkInTime: '18:00',
      checkOutTime: '',
      durationSeconds: 0,
      hours: 0,
      workMode: 'remote',
      status: 'open',
    },
  ]);

  assert.equal(multi.sessionCount, 3);
  assert.equal(multi.closedSessionCount, 2);
  assert.equal(multi.openShift?.id, 's3');
  assert.equal(multi.firstCheckInTime, '09:30');
  assert.equal(multi.lastCheckOutTime, '17:30');
  assert.equal(multi.totalShiftSeconds, 25200);
  assert.equal(multi.totalShiftHours, 7);
  assert.equal(multi.isLate, false);

  // Late first check-in with two closed sessions totaling 8h
  const lateClosed = summarizeDailyShiftSessions([
    {
      id: 'l1',
      checkInIso: '2026-12-22T10:25:00.000Z',
      checkOutIso: '2026-12-22T14:25:00.000Z',
      checkInTime: '10:25',
      checkOutTime: '14:25',
      durationSeconds: 14400,
      hours: 4,
      workMode: 'office',
      status: 'submitted',
    },
    {
      id: 'l2',
      checkInIso: '2026-12-22T15:00:00.000Z',
      checkOutIso: '2026-12-22T19:00:00.000Z',
      checkInTime: '15:00',
      checkOutTime: '19:00',
      durationSeconds: 14400,
      hours: 4,
      workMode: 'office',
      status: 'submitted',
    },
  ]);
  assert.equal(lateClosed.openShift, null);
  assert.equal(lateClosed.totalShiftHours, 8);
  assert.equal(lateClosed.firstCheckInTime, '10:25');
  assert.equal(lateClosed.lastCheckOutTime, '19:00');
  assert.equal(lateClosed.isLate, true);
  assert.equal(lateClosed.attendanceStatus, 'late');
});

test('summarizeDailyShiftSessions handles a single open shift without marking absent', () => {
  const onlyOpen = summarizeDailyShiftSessions([
    {
      id: 'o1',
      checkInIso: '2026-12-22T09:45:00.000Z',
      checkOutIso: '',
      checkInTime: '09:45',
      checkOutTime: '',
      durationSeconds: 0,
      hours: 0,
      workMode: 'office',
      status: 'open',
    },
  ]);
  assert.equal(onlyOpen.sessionCount, 1);
  assert.equal(onlyOpen.closedSessionCount, 0);
  assert.equal(onlyOpen.openShift?.id, 'o1');
  assert.equal(onlyOpen.totalShiftHours, 0);
  assert.equal(onlyOpen.attendanceStatus, 'present');
  assert.equal(onlyOpen.isLate, false);
});

test('detectIncomingNotifications suppresses initial snapshot and returns only new unseen unread alerts sorted newest-first', () => {
  const initialItems = [
    { id: 'n1', read: false, createdAt: '2026-12-22T09:00:00Z' },
    { id: 'n2', read: true, createdAt: '2026-12-22T09:05:00Z' },
  ];
  const firstPass = detectIncomingNotifications(initialItems, new Set(), true, 3);
  assert.equal(firstPass.incoming.length, 0);
  assert.deepEqual([...firstPass.nextSeenIds].sort(), ['n1', 'n2']);

  // Subsequent snapshot adds 4 new items (1 already read, 3 unread) + keeps old n1
  const secondItems = [
    ...initialItems,
    { id: 'n3', read: true, createdAt: '2026-12-22T09:10:00Z' },
    { id: 'n4', read: false, createdAt: '2026-12-22T09:11:00Z' },
    { id: 'n5', read: false, createdAt: '2026-12-22T09:13:00Z' },
    { id: 'n6', read: false, createdAt: '2026-12-22T09:12:00Z' },
  ];
  const secondPass = detectIncomingNotifications(secondItems, firstPass.nextSeenIds, false, 2);
  assert.deepEqual(
    secondPass.incoming.map((n) => n.id),
    ['n5', 'n6']
  );
  assert.equal(secondPass.nextSeenIds.has('n3'), true);
  assert.equal(secondPass.nextSeenIds.has('n4'), true);

  // Third pass with same items emits nothing new
  const thirdPass = detectIncomingNotifications(secondItems, secondPass.nextSeenIds, false, 2);
  assert.equal(thirdPass.incoming.length, 0);
});

test('buildErpAssistantContext computes cross-module BI snapshot accurately and scopes admin alerts by role', () => {
  const baseInput = {
    userName: 'Akshar Admin',
    userEmail: 'admin@akshar.test',
    userUid: 'u1',
    linkedMemberId: 'm1',
    userRole: 'Founder',
    isCrmAdmin: true,
    accessibleModules: ['overview', 'leads', 'finance'],
    activeModule: 'overview',
    selectedUnit: 'ALL',
    todayIso: '2026-12-22',
    weeklyCapacityHours: 40,
    leads: [
      {
        id: 'l1',
        title: 'Social Retainer',
        company: 'Acme Studio',
        recordType: 'opportunity' as const,
        stage: 'proposal' as const,
        expectedRevenue: 50000,
        probability: 60,
        source: 'Referral',
        serviceType: 'Ads',
        expectedCloseDate: '2026-12-25',
        leadOwner: 'Meet',
        businessUnit: 'ADCA' as const,
        dateCreated: '2026-12-22',
        ownerId: 'u1',
      },
    ],
    activities: [
      {
        id: 'a1',
        leadId: 'l1',
        company: 'Acme Studio',
        title: 'Follow-up call',
        activityType: 'call',
        status: 'todo',
        dueDate: '2026-12-20',
        assignedToUid: 'u1',
        assignedToName: 'Meet',
        ownerId: 'u1',
        accumulatedSeconds: 1800,
        timerStartedAtMs: null,
        businessUnit: 'ADCA' as const,
      },
    ],
    crmHistory: [],
    members: [
      {
        id: 'm1',
        name: 'Meet',
        email: 'meet@akshar.test',
        role: 'Lead',
        department: 'sales',
        employmentType: 'full_time',
        hourlyRate: 50,
        weeklyCapacityHours: 40,
        active: true,
        ownerId: 'u1',
      },
    ],
    attendance: [
      {
        id: 'att1',
        memberId: 'm1',
        memberUserId: 'u1',
        memberName: 'Meet',
        functionalTeam: 'sales' as const,
        businessUnit: 'ADCA' as const,
        date: '2026-12-22',
        status: 'present' as const,
        checkIn: '09:30',
        checkOut: '17:30',
        hoursWorked: 8,
        notes: '',
        ownerId: 'u1',
      },
    ],
    timesheets: [],
    leaveRequests: [],
    payrollRecords: [{ status: 'paid' as const, netPay: 40000 }],
    holidaysCount: 2,
    projects: [],
    tasks: [],
    clients: [{ name: 'Acme Studio', company: 'Acme', status: 'active', businessUnit: 'ADCA' as const }],
    invoices: [
      {
        invoiceNumber: 'INV-2026-001',
        clientName: 'Acme Studio',
        status: 'overdue' as const,
        currency: 'INR' as const,
        amount: 25000,
        amountPaid: 5000,
        dueDate: '2026-12-10',
        businessUnit: 'ADCA' as const,
      },
    ],
    expenses: [],
    approvals: [{ title: 'Ad Budget', category: 'budget', status: 'pending' as const, businessUnit: 'ADCA' as const }],
    messagesCount: 4,
    notifications: [
      { category: 'admin_event', title: '[Leads] Created', body: 'New lead', senderName: 'Hishita', read: false, recipientUid: 'ALL_ADMINS', createdAt: '2026-12-22T10:00:00Z' },
      { category: 'lead_assigned', title: 'Assigned', body: 'Check Acme', read: false, recipientUid: 'u1', createdAt: '2026-12-22T09:00:00Z' },
    ],
    nowMs: Date.parse('2026-12-22T12:00:00Z'),
  };

  const adminCtx = buildErpAssistantContext(baseInput);
  assert.equal(adminCtx.crm.totalOpportunities, 1);
  assert.equal(adminCtx.crm.overdueActivitiesCount, 1);
  assert.equal(adminCtx.finance.summary.outstandingReceivables, 20000);
  assert.equal(adminCtx.workforce.presentToday, 1);
  assert.equal(adminCtx.myDay.totalWorkedHoursToday, 8);
  assert.equal(adminCtx.approvals.pendingCount, 1);
  assert.equal(adminCtx.activity.unreadAdminAlerts, 1);
  assert.equal(adminCtx.activity.recentAdminEvents.length, 1);
  assert.equal(adminCtx.activity.unreadPersonalNotifications, 1);

  const staffCtx = buildErpAssistantContext({ ...baseInput, isCrmAdmin: false });
  assert.equal(staffCtx.activity.unreadAdminAlerts, 0);
  assert.equal(staffCtx.activity.recentAdminEvents.length, 0);
  assert.equal(staffCtx.activity.unreadPersonalNotifications, 1);
});

test('multi-team assignment helpers normalize, preserve primary team, and support membership checks', () => {
  const member = { department: 'marketing', departments: ['ads', 'marketing', 'design', 'ads'] };
  assert.deepEqual(getMemberTeams(member), ['marketing', 'ads', 'design']);
  assert.equal(memberBelongsToTeam(member, 'marketing'), true);
  assert.equal(memberBelongsToTeam(member, 'ads'), true);
  assert.equal(memberBelongsToTeam(member, 'finance'), false);

  // Legacy member without departments array falls back to primary department
  assert.deepEqual(getMemberTeams({ department: 'video' }), ['video']);

  // Cannot remove primary team; can add and remove secondary teams
  assert.deepEqual(toggleMemberTeam(['marketing', 'ads'], 'marketing', 'marketing'), [
    'marketing',
    'ads',
  ]);
  assert.deepEqual(toggleMemberTeam(['marketing', 'ads'], 'ads', 'marketing'), ['marketing']);
  assert.deepEqual(toggleMemberTeam(['marketing'], 'sales', 'marketing'), ['marketing', 'sales']);
});

test('getDirectChatThreadId returns deterministic order-independent thread IDs', () => {
  const t1 = getDirectChatThreadId('userB_123', 'userA_456');
  const t2 = getDirectChatThreadId('userA_456', 'userB_123');
  assert.equal(t1, t2);
  assert.equal(t1, 'dm_userA_456__userB_123');
  assert.equal(getDirectChatThreadId('', 'userA'), '');
});

test('WhatsApp chat helpers summarize/toggle reactions and polls accurately', () => {
  const r1 = toggleReactionMap(undefined, 'u1', '👍');
  assert.deepEqual(r1, { u1: '👍' });
  const r2 = toggleReactionMap(r1, 'u2', '👍');
  const r3 = toggleReactionMap(r2, 'u3', '❤️');
  const summary = summarizeReactions(r3, 'u1');
  assert.equal(summary[0].emoji, '👍');
  assert.equal(summary[0].count, 2);
  assert.equal(summary[0].mine, true);
  assert.equal(summary[1].emoji, '❤️');
  assert.equal(summary[1].mine, false);
  // Toggling same emoji removes user reaction
  assert.deepEqual(toggleReactionMap(r3, 'u1', '👍'), { u2: '👍', u3: '❤️' });

  const singlePoll = { options: ['Option A', 'Option B'], allowMultiple: false, votes: { u1: [0] } };
  assert.deepEqual(togglePollVote(singlePoll, 'u1', 1), [1]);
  assert.deepEqual(togglePollVote(singlePoll, 'u1', 0), []);
  const multiPoll = { options: ['A', 'B', 'C'], allowMultiple: true, votes: { u1: [0], u2: [0, 2] } };
  assert.deepEqual(togglePollVote(multiPoll, 'u1', 2), [0, 2]);
  const tally = summarizePoll(multiPoll, 'u1');
  assert.equal(tally.totalVoters, 2);
  assert.equal(tally.options[0].votes, 2);
  assert.equal(tally.options[0].percent, 100);
  assert.equal(tally.options[2].votes, 1);
  assert.equal(tally.options[2].percent, 50);
  assert.equal(tally.options[0].selectedByMe, true);
  assert.equal(tally.options[2].selectedByMe, false);
});

test('tokenizeWhatsAppText and extractSafeUrlsFromText handle formatting, mentions, and safe URLs', () => {
  const tokens = tokenizeWhatsAppText('Hey @all *launch* _now_ ~old~ `v2` https://example.com/deck.');
  assert.equal(tokens.some((t) => t.type === 'mention' && t.value === '@all'), true);
  assert.equal(tokens.some((t) => t.type === 'bold' && t.value === 'launch'), true);
  assert.equal(tokens.some((t) => t.type === 'italic' && t.value === 'now'), true);
  assert.equal(tokens.some((t) => t.type === 'strike' && t.value === 'old'), true);
  assert.equal(tokens.some((t) => t.type === 'code' && t.value === 'v2'), true);
  assert.equal(tokens.some((t) => t.type === 'url' && t.value === 'https://example.com/deck'), true);

  const urls = extractSafeUrlsFromText('Check https://a.com and http://b.org, ignore javascript:alert(1)');
  assert.deepEqual(urls, ['https://a.com/', 'http://b.org/']);
});

test('unread counters ignore own messages and respect read receipts / lastReadMs', () => {
  assert.equal(
    countUnreadGroupMessages(
      [
        { ownerId: 'me', createdAt: '2026-12-23T10:00:00Z' },
        { ownerId: 'other', createdAt: '2026-12-23T09:00:00Z' },
        { ownerId: 'other', createdAt: '2026-12-23T11:00:00Z' },
      ],
      'me',
      Date.parse('2026-12-23T10:00:00Z')
    ),
    1
  );
  assert.equal(
    countUnreadDirectMessages(
      [
        { ownerId: 'other', recipientUid: 'me', readByRecipient: false },
        { ownerId: 'other', recipientUid: 'me', readByRecipient: true },
        { ownerId: 'me', recipientUid: 'other', readByRecipient: false },
      ],
      'me'
    ),
    1
  );
});

test('getTeamRemovalUpdate promotes next team when removing primary and prevents removing last team', () => {
  const onlyOne = getTeamRemovalUpdate({ department: 'sales', departments: ['sales'] }, 'sales');
  assert.equal(onlyOne, null);

  const promote = getTeamRemovalUpdate(
    { department: 'sales', departments: ['sales', 'marketing', 'video'] },
    'sales'
  );
  assert.deepEqual(promote, { departments: ['marketing', 'video'], nextPrimary: 'marketing' });

  const secondary = getTeamRemovalUpdate(
    { department: 'sales', departments: ['sales', 'marketing'] },
    'marketing'
  );
  assert.deepEqual(secondary, { departments: ['sales'], nextPrimary: undefined });
});

test('buildDailyTeamAttendanceRoster and findEmployeesMissingCheckIn track every active employee', () => {
  const members = [
    { id: 'm1', linkedUserId: 'u1', name: 'Aarav', email: 'a@x.com', role: 'Sales', department: 'sales' as const, employmentType: 'full_time' as const, hourlyRate: 0, weeklyCapacityHours: 40, active: true, ownerId: 'admin' },
    { id: 'm2', linkedUserId: 'u2', name: 'Diya', email: 'd@x.com', role: 'Design', department: 'design' as const, employmentType: 'full_time' as const, hourlyRate: 0, weeklyCapacityHours: 40, active: true, ownerId: 'admin' },
    { id: 'm3', linkedUserId: 'u3', name: 'Kabir', email: 'k@x.com', role: 'Video', department: 'video' as const, employmentType: 'full_time' as const, hourlyRate: 0, weeklyCapacityHours: 40, active: true, ownerId: 'admin' },
    { id: 'm4', linkedUserId: 'u4', name: 'Meera', email: 'm@x.com', role: 'Ops', department: 'operation' as const, employmentType: 'full_time' as const, hourlyRate: 0, weeklyCapacityHours: 40, active: true, ownerId: 'admin' },
    { id: 'm5', linkedUserId: 'u5', name: 'Old Staff', email: 'o@x.com', role: 'Ops', department: 'operation' as const, employmentType: 'full_time' as const, hourlyRate: 0, weeklyCapacityHours: 40, active: false, ownerId: 'admin' },
  ];

  const attendance = [
    { id: 'at1', memberId: 'm1', memberUserId: 'u1', memberName: 'Aarav', functionalTeam: 'sales' as const, businessUnit: 'ADCA' as const, date: '2026-12-24', status: 'present' as const, checkIn: '09:30', checkOut: '18:00', hoursWorked: 8.5, notes: '', ownerId: 'u1' },
  ];
  const timesheets = [
    {
      id: 'ts1',
      userId: 'u2',
      memberId: 'm2',
      memberName: 'Diya',
      date: '2026-12-24',
      source: 'shift' as const,
      status: 'open' as const,
      workMode: 'remote' as const,
      checkInIso: '2026-12-24T10:00:00.000Z',
      checkOutIso: '',
      checkInTime: '10:00',
      checkOutTime: '',
      durationSeconds: 0,
      hours: 0,
      linkedLeadId: '',
      linkedActivityId: '',
      activityTitle: '',
      businessUnit: 'ADCA' as const,
      functionalTeam: 'design' as const,
      notes: '',
      ownerId: 'u2',
    },
  ];
  const leaveRequests = [
    { id: 'lv1', memberId: 'm3', memberUserId: 'u3', memberName: 'Kabir', functionalTeam: 'video' as const, businessUnit: 'ADCA' as const, leaveType: 'annual' as const, startDate: '2026-12-24', endDate: '2026-12-25', days: 2, reason: 'Trip', status: 'approved' as const, ownerId: 'u3' },
  ];

  const roster = buildDailyTeamAttendanceRoster({
    members,
    attendance,
    timesheets,
    leaveRequests,
    dateIso: '2026-12-24',
  });
  assert.equal(roster.length, 4); // inactive m5 excluded
  assert.equal(roster.find((r) => r.member.id === 'm1')?.status, 'present');
  assert.equal(roster.find((r) => r.member.id === 'm1')?.hoursWorked, 8.5);
  assert.equal(roster.find((r) => r.member.id === 'm2')?.status, 'checked_in');
  assert.equal(roster.find((r) => r.member.id === 'm2')?.isOpenShift, true);
  assert.equal(roster.find((r) => r.member.id === 'm3')?.status, 'on_leave');
  assert.equal(roster.find((r) => r.member.id === 'm4')?.status, 'not_checked_in');

  const missing = findEmployeesMissingCheckIn({
    members,
    attendance,
    timesheets,
    leaveRequests,
    dateIso: '2026-12-24',
  });
  assert.deepEqual(
    missing.map((m) => m.id),
    ['m4']
  );
});

test('sanitizeNotificationPayload enforces firestore.rules field bounds, emails, IDs, and strips extra keys', () => {
  const dirty = {
    channel: 'notification' as const,
    category: 'admin_event' as const,
    title: `  [Attendance] ${'A'.repeat(200)}`,
    body: `  ${'B'.repeat(2100)}`,
    recipientUid: 'ALL_ADMINS',
    recipientEmail: '  AKSHARUMDIGITAL@GMAIL.COM ',
    recipientName: `Admins ${'X'.repeat(120)}`,
    senderUid: 'invalid uid with spaces',
    senderName: `Riddhi Chavda ${'Y'.repeat(120)}`,
    senderEmail: 'not-an-email',
    linkedLeadId: 'bad/id',
    linkedActivityId: 'valid_act-123',
    read: false,
    extraField: 'should-be-stripped',
  };

  const result = sanitizeNotificationPayload(
    'riddhiUid123',
    dirty as unknown as Parameters<typeof sanitizeNotificationPayload>[1]
  );

  assert.equal(Object.keys(result).length, 13);
  assert.equal('extraField' in result, false);
  assert.equal(result.title.length, 160);
  assert.equal(result.body.length, 2000);
  assert.equal(result.recipientUid, 'ALL_ADMINS');
  assert.equal(result.recipientEmail, 'aksharumdigital@gmail.com');
  assert.equal(result.recipientName.length, 100);
  assert.equal(result.senderUid, 'riddhiUid123');
  assert.equal(result.senderName.length, 100);
  assert.equal(result.senderEmail, '');
  assert.equal(result.linkedLeadId, '');
  assert.equal(result.linkedActivityId, 'valid_act-123');
  assert.equal(result.read, false);

  const fallback = sanitizeNotificationPayload('u99', {
    channel: 'notification',
    category: 'admin_event',
    title: '   ',
    body: '   ',
    recipientUid: 'ALL_ADMINS',
    recipientEmail: 'aksharumdigital@gmail.com',
    recipientName: 'Admins',
    senderUid: 'u99',
    senderName: '   ',
    senderEmail: 'riddhi@example.com',
    linkedLeadId: 'lead_123',
    linkedActivityId: '',
    read: false,
  });

  assert.equal(fallback.title, 'ERP Notification');
  assert.equal(fallback.body, 'ERP Notification');
  assert.equal(fallback.senderName, 'Team Member');
  assert.equal(fallback.senderEmail, 'riddhi@example.com');
  assert.equal(fallback.linkedLeadId, 'lead_123');
});

test('formatCurrency defaults to INR with rupee symbol', () => {
  const formatted = formatCurrency(1000);
  assert.equal(formatted.includes('₹'), true);
  assert.equal(formatted.includes('$'), false);
});

test('activity <-> task sync helpers map statuses, build payloads, and dedupe unsynced items', () => {
  assert.equal(mapActivityStatusToTaskStatus('todo'), 'todo');
  assert.equal(mapActivityStatusToTaskStatus('in_progress'), 'in_progress');
  assert.equal(mapActivityStatusToTaskStatus('done'), 'done');
  assert.equal(mapActivityStatusToTaskStatus('cancelled'), 'todo');

  assert.equal(mapTaskStatusToActivityStatus('todo'), 'todo');
  assert.equal(mapTaskStatusToActivityStatus('in_progress'), 'in_progress');
  assert.equal(mapTaskStatusToActivityStatus('done'), 'done');

  const payload = buildTaskPayloadFromActivity(
    {
      id: 'act-1',
      leadId: 'lead-1',
      company: 'Acme Studio',
      title: 'Discovery Call',
      activityType: 'call',
      status: 'in_progress',
      assignedToUid: 'u1',
      assignedToName: 'Riddhi',
      assignedToEmail: 'riddhi@example.com',
      dueDate: '2026-12-24',
      notes: 'Confirm ad budget',
      businessUnit: 'ADCA',
    },
    'sales'
  );
  assert.equal(payload.linkedActivityId, 'act-1');
  assert.equal(payload.linkedLeadId, 'lead-1');
  assert.equal(payload.status, 'in_progress');
  assert.equal(payload.functionalTeam, 'sales');
  assert.equal(payload.category, 'Lead Activity');

  const activities = [
    { id: 'act-1', leadId: 'lead-1', title: 'Discovery Call', status: 'todo' as const },
    { id: 'act-2', leadId: 'lead-1', title: 'Legacy Follow-up', status: 'todo' as const },
    { id: 'act-3', leadId: 'lead-2', title: 'Cancelled Call', status: 'cancelled' as const },
    { id: 'act-4', leadId: 'lead-2', title: 'Send Proposal', status: 'in_progress' as const },
  ];
  const tasks = [
    { linkedActivityId: 'act-1', linkedLeadId: 'lead-1', title: 'Discovery Call' },
    { linkedLeadId: 'lead-1', title: 'legacy follow-up' },
  ];
  const unsynced = findUnsyncedActivitiesForTasks(activities, tasks);
  assert.deepEqual(
    unsynced.map((a) => a.id),
    ['act-4']
  );
});

test('buildUnifiedMyDayItems merges synced pairs, keeps standalone tasks/activities, and computes counts', () => {
  const result = buildUnifiedMyDayItems({
    activities: [
      {
        id: 'act-1',
        leadId: 'lead-1',
        company: 'Acme Studio',
        title: 'Discovery Call',
        status: 'todo',
        assignedToUid: 'u1',
        assignedToName: 'Riddhi',
        ownerId: 'u1',
        dueDate: '2026-12-24',
        timerStartedAtMs: null,
        accumulatedSeconds: 120,
      },
      {
        id: 'act-2',
        leadId: 'lead-2',
        company: 'Beta Co',
        title: 'Overdue Follow-up',
        status: 'todo',
        assignedToUid: 'u1',
        assignedToName: 'Riddhi',
        ownerId: 'u1',
        dueDate: '2026-12-20',
        timerStartedAtMs: null,
        accumulatedSeconds: 0,
      },
      {
        id: 'act-3',
        leadId: 'lead-2',
        company: 'Beta Co',
        title: 'Cancelled Item',
        status: 'cancelled',
        assignedToUid: 'u1',
        assignedToName: 'Riddhi',
        ownerId: 'u1',
        dueDate: '2026-12-24',
        timerStartedAtMs: null,
        accumulatedSeconds: 0,
      },
    ],
    tasks: [
      {
        id: 'task-1',
        title: 'Discovery Call',
        description: '',
        dueDate: '2026-12-24',
        priority: 'medium',
        status: 'done',
        linkedLeadId: 'lead-1',
        linkedOrderId: '',
        linkedProjectId: '',
        linkedActivityId: 'act-1',
        assignedToUid: 'u1',
        assignedToName: 'Riddhi',
        assignedToEmail: 'riddhi@example.com',
        estimatedHours: 1,
        checkedInAtMs: null,
        checkedInByUid: '',
        checkedInByName: '',
        accumulatedSeconds: 600,
        sessionCount: 1,
        lastCheckInTime: '',
        lastCheckOutTime: '',
        category: 'Lead Activity',
        businessUnit: 'ADCA',
        functionalTeam: 'sales',
        ownerId: 'u1',
      },
      {
        id: 'task-2',
        title: 'Design Deck',
        description: '',
        dueDate: '2026-12-24',
        priority: 'high',
        status: 'in_progress',
        linkedLeadId: '',
        linkedOrderId: '',
        linkedProjectId: '',
        assignedToUid: 'u1',
        assignedToName: 'Riddhi',
        assignedToEmail: 'riddhi@example.com',
        estimatedHours: 2,
        checkedInAtMs: Date.parse('2026-12-24T10:00:00Z'),
        checkedInByUid: 'u1',
        checkedInByName: 'Riddhi',
        accumulatedSeconds: 300,
        sessionCount: 1,
        lastCheckInTime: '10:00',
        lastCheckOutTime: '',
        category: 'Design',
        businessUnit: 'ADCA',
        functionalTeam: 'design',
        ownerId: 'u1',
      },
    ],
    leads: [
      { id: 'lead-1', company: 'Acme Studio' },
      { id: 'lead-2', company: 'Beta Co' },
    ],
    currentUserUid: 'u1',
    todayIso: '2026-12-24',
    nowMs: Date.parse('2026-12-24T10:05:00Z'),
  });

  assert.equal(result.totalCount, 3);
  assert.equal(result.completedCount, 1);
  assert.equal(result.openCount, 2);

  // Active standalone task sorts first
  assert.equal(result.items[0].key, 'task:task-2');
  assert.equal(result.items[0].kind, 'task');
  assert.equal(result.items[0].isActive, true);
  assert.equal(result.items[0].elapsedSeconds, 600);

  // Overdue activity sorts before done synced pair
  const overdueAct = result.items.find((i) => i.key === 'act:act-2');
  assert.equal(overdueAct?.kind, 'activity');
  assert.equal(overdueAct?.isOverdue, true);

  // Synced pair merges into 1 item with done status and max elapsed time
  const synced = result.items.find((i) => i.key === 'act:act-1');
  assert.equal(synced?.kind, 'synced');
  assert.equal(synced?.status, 'done');
  assert.equal(synced?.elapsedSeconds, 600);
});

test('sanitizeTaskPayload enforces firestore.rules isValidTask bounds, emails, IDs, and strips extra keys', () => {
  const dirty = {
    title: `  ${'T'.repeat(220)}`,
    description: 'D'.repeat(1500),
    dueDate: '2026-12-24-EXTRA-CHARS-LONG-STRING-OVER-32-CHARS',
    priority: 'urgent',
    status: 'unknown',
    linkedLeadId: 'bad lead id',
    linkedOrderId: 'ord_1',
    linkedProjectId: 'bad/proj',
    linkedActivityId: 'LVBhTVjxtPnxNuugvpD7',
    assignedToUid: 'uid with spaces',
    assignedToName: 'N'.repeat(140),
    assignedToEmail: '  not-an-email  ',
    estimatedHours: 99999,
    checkedInAtMs: -5,
    checkedInByUid: 'bad uid',
    checkedInByName: 'C'.repeat(120),
    accumulatedSeconds: -10,
    sessionCount: 9999999,
    lastCheckInTime: '09:00:00 EXTRA TIME TEXT',
    lastCheckOutTime: '',
    category: 'C'.repeat(80),
    businessUnit: 'INVALID',
    functionalTeam: 'legacy_unknown_team',
    extraKey: 'must-be-dropped',
  };

  const clean = sanitizeTaskPayload(
    dirty as unknown as Parameters<typeof sanitizeTaskPayload>[0]
  );

  assert.equal('extraKey' in clean, false);
  assert.equal(clean.title.length, 180);
  assert.equal(clean.description.length, 1200);
  assert.equal(clean.dueDate.length, 32);
  assert.equal(clean.priority, 'medium');
  assert.equal(clean.status, 'todo');
  assert.equal(clean.linkedLeadId, '');
  assert.equal(clean.linkedOrderId, 'ord_1');
  assert.equal(clean.linkedProjectId, '');
  assert.equal(clean.linkedActivityId, 'LVBhTVjxtPnxNuugvpD7');
  assert.equal(clean.assignedToUid, '');
  assert.equal(clean.assignedToName?.length, 100);
  assert.equal(clean.assignedToEmail, '');
  assert.equal(clean.estimatedHours, 1000);
  assert.equal(clean.checkedInAtMs, null);
  assert.equal(clean.checkedInByUid, '');
  assert.equal(clean.checkedInByName?.length, 100);
  assert.equal(clean.accumulatedSeconds, 0);
  assert.equal(clean.sessionCount, 100000);
  assert.equal(clean.lastCheckInTime?.length, 16);
  assert.equal(clean.category.length, 40);
  assert.equal(clean.businessUnit, 'ADCA');
  assert.equal(clean.functionalTeam, 'operation');
});

test('evaluateIdleState warns at 5 minutes and triggers auto check-out at 10 minutes', () => {
  assert.equal(IDLE_WARNING_SECONDS, 300);
  assert.equal(IDLE_AUTO_CHECKOUT_SECONDS, 600);

  const active = evaluateIdleState(120);
  assert.equal(active.phase, 'active');
  assert.equal(active.shouldWarn, false);
  assert.equal(active.shouldAutoCheckOut, false);
  assert.equal(active.remainingSecondsUntilCheckout, 480);

  const warn = evaluateIdleState(300);
  assert.equal(warn.phase, 'warning');
  assert.equal(warn.shouldWarn, true);
  assert.equal(warn.shouldAutoCheckOut, false);
  assert.equal(warn.warningElapsedSeconds, 0);
  assert.equal(warn.remainingSecondsUntilCheckout, 300);

  const warnLate = evaluateIdleState(599);
  assert.equal(warnLate.phase, 'warning');
  assert.equal(warnLate.remainingSecondsUntilCheckout, 1);

  const checkout = evaluateIdleState(600);
  assert.equal(checkout.phase, 'auto_checkout');
  assert.equal(checkout.shouldWarn, true);
  assert.equal(checkout.shouldAutoCheckOut, true);
  assert.equal(checkout.remainingSecondsUntilCheckout, 0);
});

test('shouldCaptureScreenshot and calculateActivityPercent handle intervals and edge cases', () => {
  assert.equal(SCREENSHOT_INTERVAL_MS, 300000);
  assert.equal(shouldCaptureScreenshot(null, 1000), true);
  assert.equal(shouldCaptureScreenshot(1000, 1000 + 299999), false);
  assert.equal(shouldCaptureScreenshot(1000, 1000 + 300000), true);
  assert.equal(shouldCaptureScreenshot(1000, 0), false);

  assert.equal(calculateActivityPercent(0, 0), 100);
  assert.equal(calculateActivityPercent(3, 4), 75);
  assert.equal(calculateActivityPercent(10, 4), 100);
  assert.equal(calculateActivityPercent(-2, 5), 0);
});

test('lightweight work presence helpers evaluate status, throttle heartbeats, sanitize, and summarize', () => {
  assert.equal(ACTIVITY_IDLE_THRESHOLD_SECONDS, 180);
  assert.equal(ACTIVITY_AWAY_THRESHOLD_SECONDS, 120);
  assert.equal(ACTIVITY_HEARTBEAT_INTERVAL_MS, 300_000);
  assert.equal(ACTIVITY_STATUS_CHANGE_DEBOUNCE_MS, 60_000);

  assert.equal(
    evaluateWorkPresence({ isCheckedIn: false, idleSeconds: 0, isHidden: false, hiddenSeconds: 0 }),
    'offline'
  );
  assert.equal(
    evaluateWorkPresence({ isCheckedIn: true, idleSeconds: 60, isHidden: false, hiddenSeconds: 0 }),
    'active'
  );
  assert.equal(
    evaluateWorkPresence({ isCheckedIn: true, idleSeconds: 180, isHidden: false, hiddenSeconds: 0 }),
    'idle'
  );
  assert.equal(
    evaluateWorkPresence({ isCheckedIn: true, idleSeconds: 30, isHidden: true, hiddenSeconds: 120 }),
    'away'
  );

  // Heartbeat throttling: initial sync writes, rapid flips wait 60s, steady status waits 5m, force bypasses
  assert.equal(
    shouldSyncPresenceHeartbeat({
      lastSyncMs: null,
      lastSyncedStatus: null,
      nextStatus: 'active',
      nowMs: 1000,
    }),
    true
  );
  assert.equal(
    shouldSyncPresenceHeartbeat({
      lastSyncMs: 1000,
      lastSyncedStatus: 'active',
      nextStatus: 'idle',
      nowMs: 30_000,
    }),
    false
  );
  assert.equal(
    shouldSyncPresenceHeartbeat({
      lastSyncMs: 1000,
      lastSyncedStatus: 'active',
      nextStatus: 'idle',
      nowMs: 62_000,
    }),
    true
  );
  assert.equal(
    shouldSyncPresenceHeartbeat({
      lastSyncMs: 1000,
      lastSyncedStatus: 'active',
      nextStatus: 'active',
      nowMs: 250_000,
    }),
    false
  );
  assert.equal(
    shouldSyncPresenceHeartbeat({
      lastSyncMs: 1000,
      lastSyncedStatus: 'active',
      nextStatus: 'active',
      nowMs: 302_000,
    }),
    true
  );
  assert.equal(
    shouldSyncPresenceHeartbeat({
      lastSyncMs: 1000,
      lastSyncedStatus: 'active',
      nextStatus: 'offline',
      nowMs: 5_000,
      force: true,
    }),
    true
  );

  assert.equal(calculatePresenceActivityPercent(0, 0), 100);
  assert.equal(calculatePresenceActivityPercent(90, 10), 90);

  const clean = sanitizeWorkActivityPayload({
    userId: 'uid_1',
    memberId: 'bad id with spaces',
    memberName: '  Riddhi Chavda  ',
    date: 'bad-date',
    status: 'active',
    isCheckedIn: true,
    lastActiveMs: 1798106400000,
    lastUpdatedMs: 1798106400000,
    activeMinutesToday: 1800,
    idleMinutesToday: -5,
    activityPercent: 0,
    businessUnit: 'ADCA',
    functionalTeam: 'design',
  });
  assert.equal(clean.memberId, 'uid_1');
  assert.equal(clean.memberName, 'Riddhi Chavda');
  assert.match(clean.date, /^\d{4}-\d{2}-\d{2}$/);
  assert.equal(clean.activeMinutesToday, 1440);
  assert.equal(clean.idleMinutesToday, 0);
  assert.equal(clean.activityPercent, 100);

  const summary = summarizeWorkActivities(
    [
      { date: '2026-12-24', status: 'active', isCheckedIn: true, activeMinutesToday: 120, activityPercent: 90 },
      { date: '2026-12-24', status: 'idle', isCheckedIn: true, activeMinutesToday: 60, activityPercent: 70 },
      { date: '2026-12-24', status: 'away', isCheckedIn: true, activeMinutesToday: 30, activityPercent: 50 },
      { date: '2026-12-24', status: 'offline', isCheckedIn: false, activeMinutesToday: 10, activityPercent: 100 },
      { date: '2026-12-23', status: 'active', isCheckedIn: true, activeMinutesToday: 99, activityPercent: 99 },
    ],
    '2026-12-24'
  );
  assert.equal(summary.totalTracked, 4);
  assert.equal(summary.checkedInCount, 3);
  assert.equal(summary.activeCount, 1);
  assert.equal(summary.idleCount, 1);
  assert.equal(summary.awayCount, 1);
  assert.equal(summary.offlineCount, 1);
  assert.equal(summary.totalActiveMinutes, 220);
  assert.equal(summary.avgActivityPercent, 78);
});

test('buildDailyQuests computes completion counts, XP rewards, and clamped progress', () => {
  const empty = buildDailyQuests({
    hasCheckedInToday: false,
    activitiesCompletedToday: 0,
    leadsCreatedToday: 0,
    workedHoursToday: -2,
    dailyTargetHours: 0,
  });
  assert.equal(empty.totalCount, 4);
  assert.equal(empty.completedCount, 0);
  assert.equal(empty.earnedQuestXp, 0);
  assert.ok(empty.totalQuestXp > 0);
  assert.equal(empty.quests.find((q) => q.id === 'focus_hours')?.target, 1);
  assert.equal(empty.quests.find((q) => q.id === 'focus_hours')?.progress, 0);

  const partial = buildDailyQuests({
    hasCheckedInToday: true,
    activitiesCompletedToday: 3,
    leadsCreatedToday: 0,
    workedHoursToday: 4.5,
    dailyTargetHours: 8,
  });
  assert.equal(partial.completedCount, 2);
  assert.equal(partial.quests.find((q) => q.id === 'activity')?.progress, 1);
  assert.equal(partial.quests.find((q) => q.id === 'focus_hours')?.completed, false);

  const full = buildDailyQuests({
    hasCheckedInToday: true,
    activitiesCompletedToday: 1,
    leadsCreatedToday: 2,
    workedHoursToday: 9.5,
    dailyTargetHours: 8,
  });
  assert.equal(full.completedCount, 4);
  assert.equal(full.earnedQuestXp, full.totalQuestXp);
  assert.equal(full.quests.find((q) => q.id === 'focus_hours')?.progress, 8);
});

test('buildErpAssistantContext includes organization directory, missing check-ins, screenshotsSummary, and recentLeads', () => {
  const ctx = buildErpAssistantContext({
    userName: 'Akshar Admin',
    userEmail: 'admin@akshar.test',
    userUid: 'u1',
    linkedMemberId: 'm1',
    userRole: 'Founder',
    isCrmAdmin: true,
    accessibleModules: ['overview', 'leads', 'workforce', 'rewards'],
    activeModule: 'overview',
    selectedUnit: 'ALL',
    todayIso: '2026-12-24',
    weeklyCapacityHours: 40,
    leads: [
      makeLead({
        id: 'lead-1',
        company: 'Surat Gems',
        recordType: 'lead',
        stage: 'new',
        expectedRevenue: 75000,
      }),
    ],
    activities: [],
    crmHistory: [],
    members: [
      {
        id: 'm1',
        name: 'Akshar Admin',
        email: 'admin@akshar.test',
        role: 'Founder',
        department: 'founding',
        employmentType: 'full_time',
        hourlyRate: 1500,
        weeklyCapacityHours: 40,
        active: true,
        ownerId: 'u1',
      },
      {
        id: 'm2',
        name: 'Riddhi Chavda',
        email: 'riddhi@akshar.test',
        role: 'Executive',
        department: 'sales',
        employmentType: 'full_time',
        hourlyRate: 600,
        weeklyCapacityHours: 40,
        active: true,
        ownerId: 'u1',
      },
    ],
    attendance: [
      {
        id: 'att-1',
        memberId: 'm1',
        memberName: 'Akshar Admin',
        functionalTeam: 'founding',
        businessUnit: 'ADCA',
        date: '2026-12-24',
        status: 'present',
        checkIn: '09:30',
        checkOut: '',
        hoursWorked: 3,
        notes: '',
        ownerId: 'u1',
      },
    ],
    timesheets: [],
    leaveRequests: [],
    payrollRecords: [],
    holidaysCount: 10,
    projects: [],
    tasks: [],
    clients: [],
    invoices: [],
    expenses: [],
    approvals: [],
    messagesCount: 5,
    notifications: [],
    gamification: {
      totalXp: 420,
      level: 3,
      levelTitle: 'Momentum Builder',
      attendanceStreak: 4,
      badgesEarned: 2,
      leaderboardTop: [
        {
          name: 'Akshar Admin',
          role: 'Founder',
          teamLabel: 'Founding',
          level: 3,
          totalXp: 420,
          wonDeals: 1,
          completedActivities: 5,
        },
      ],
    },
    screenshotsSummary: {
      total: 12,
      todayCount: 4,
      averageActivityPercent: 88,
      uniqueMembersToday: 1,
    },
  });

  assert.equal(ctx.organization.functionalTeams.length, 12);
  assert.equal(ctx.organization.teamDirectory.length, 2);
  assert.ok(ctx.organization.defaultCurrency.includes('INR'));
  assert.equal(ctx.crm.recentLeads.length, 1);
  assert.equal(ctx.crm.recentLeads[0].company, 'Surat Gems');
  assert.ok(ctx.workforce.missingCheckInToday.includes('Riddhi Chavda'));
  assert.equal(ctx.workforce.screenshotsSummary?.todayCount, 4);
  assert.equal(ctx.viewer.gamification?.attendanceStreak, 4);
  assert.equal(ctx.viewer.gamification?.leaderboardTop?.[0].name, 'Akshar Admin');
});

test('detectCaptureCapability classifies desktop, Android, iPhone, and iPad accurately', () => {
  const desktop = detectCaptureCapability({
    userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/130.0.0.0',
    maxTouchPoints: 0,
    hasDisplayMedia: true,
    isStandalone: false,
  });
  assert.equal(desktop.isMobileDevice, false);
  assert.equal(desktop.supportsDisplayMedia, true);
  assert.equal(desktop.recommendedMode, 'display_media');

  const iphone = detectCaptureCapability({
    userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) Safari/604.1',
    maxTouchPoints: 5,
    hasDisplayMedia: true, // even if polyfilled, iOS blocks getDisplayMedia
    isStandalone: true,
  });
  assert.equal(iphone.isMobileDevice, true);
  assert.equal(iphone.isIOS, true);
  assert.equal(iphone.supportsDisplayMedia, false);
  assert.equal(iphone.isStandalonePwa, true);
  assert.equal(iphone.recommendedMode, 'mobile_upload');

  const ipadDesktopUa = detectCaptureCapability({
    userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Version/18.0 Safari/605.1.15',
    maxTouchPoints: 5,
    hasDisplayMedia: false,
  });
  assert.equal(ipadDesktopUa.isIOS, true);
  assert.equal(ipadDesktopUa.isMobileDevice, true);
  assert.equal(ipadDesktopUa.recommendedMode, 'mobile_upload');

  const android = detectCaptureCapability({
    userAgent: 'Mozilla/5.0 (Linux; Android 15; Pixel 9) Chrome/130.0.0.0 Mobile Safari/537.36',
    maxTouchPoints: 5,
    hasDisplayMedia: false,
  });
  assert.equal(android.isAndroid, true);
  assert.equal(android.isMobileDevice, true);
  assert.equal(android.supportsDisplayMedia, false);
  assert.equal(android.recommendedMode, 'mobile_upload');
});

test('shouldShowMobileCaptureReminder triggers after 5 minutes only when checked in on mobile without screen share', () => {
  const start = 1_000_000;
  assert.equal(
    shouldShowMobileCaptureReminder({
      isCheckedIn: false,
      isSharingScreen: false,
      isMobileOrFallback: true,
      lastCaptureAtMs: null,
      shiftStartedAtMs: start,
      nowMs: start + 400_000,
    }),
    false
  );
  assert.equal(
    shouldShowMobileCaptureReminder({
      isCheckedIn: true,
      isSharingScreen: true,
      isMobileOrFallback: true,
      lastCaptureAtMs: null,
      shiftStartedAtMs: start,
      nowMs: start + 400_000,
    }),
    false
  );
  assert.equal(
    shouldShowMobileCaptureReminder({
      isCheckedIn: true,
      isSharingScreen: false,
      isMobileOrFallback: true,
      lastCaptureAtMs: null,
      shiftStartedAtMs: start,
      nowMs: start + 299_999,
    }),
    false
  );
  assert.equal(
    shouldShowMobileCaptureReminder({
      isCheckedIn: true,
      isSharingScreen: false,
      isMobileOrFallback: true,
      lastCaptureAtMs: null,
      shiftStartedAtMs: start,
      nowMs: start + 300_000,
    }),
    true
  );
  assert.equal(
    shouldShowMobileCaptureReminder({
      isCheckedIn: true,
      isSharingScreen: false,
      isMobileOrFallback: true,
      lastCaptureAtMs: start + 250_000,
      shiftStartedAtMs: start,
      nowMs: start + 400_000,
    }),
    false
  );
});

test('isEntireScreenDisplaySurface accepts only full monitor captures or unspecified surfaces', () => {
  assert.equal(isEntireScreenDisplaySurface('monitor'), true);
  assert.equal(isEntireScreenDisplaySurface('MONITOR'), true);
  assert.equal(isEntireScreenDisplaySurface(undefined), true);
  assert.equal(isEntireScreenDisplaySurface('window'), false);
  assert.equal(isEntireScreenDisplaySurface('browser'), false);
  assert.equal(isEntireScreenDisplaySurface('application'), false);
});

test('computeScreenFrameChange detects entire-system activity while ignoring Windows and macOS clock areas', () => {
  const w = 64;
  const h = 36;
  const base = new Uint8Array(w * h).fill(120);

  // Identical frame -> idle
  const same = computeScreenFrameChange(base, new Uint8Array(base));
  assert.equal(same.isActive, false);
  assert.equal(same.changedRatio, 0);

  // Windows bottom-right taskbar clock tick only -> ignored
  const winClock = new Uint8Array(base);
  for (let y = Math.floor(h * 0.9); y < h; y++) {
    for (let x = Math.floor(w * 0.84); x < w; x++) {
      winClock[y * w + x] = 240;
    }
  }
  assert.equal(computeScreenFrameChange(base, winClock).isActive, false);

  // macOS top-right menu-bar clock tick only -> ignored
  const macClock = new Uint8Array(base);
  for (let y = 0; y < Math.ceil(h * 0.08); y++) {
    for (let x = Math.floor(w * 0.78); x < w; x++) {
      macClock[y * w + x] = 240;
    }
  }
  assert.equal(computeScreenFrameChange(base, macClock).isActive, false);

  // Real work in Figma / VS Code / Excel (small 8x8 region changes) -> active!
  const appWork = new Uint8Array(base);
  for (let y = 10; y < 18; y++) {
    for (let x = 15; x < 23; x++) {
      appWork[y * w + x] = 190;
    }
  }
  const activeResult = computeScreenFrameChange(base, appWork);
  assert.equal(activeResult.isActive, true);
  assert.ok(activeResult.changedRatio > 0.02);

  // Mismatched / short buffer -> safely inactive
  assert.equal(computeScreenFrameChange(base, new Uint8Array(10)).isActive, false);
});

test('matchesDueDateBucket and collectUniqueSortedOptions handle buckets, done state, and deduping', () => {
  const today = '2026-12-24';
  assert.equal(matchesDueDateBucket('2026-12-20', 'overdue', today, false), true);
  assert.equal(matchesDueDateBucket('2026-12-20', 'overdue', today, true), false);
  assert.equal(matchesDueDateBucket('2026-12-24', 'today', today), true);
  assert.equal(matchesDueDateBucket('2026-12-24T10:30:00Z', 'today', today), true);
  assert.equal(matchesDueDateBucket('2026-12-28', 'upcoming', today), true);
  assert.equal(matchesDueDateBucket('', 'no_date', today), true);
  assert.equal(matchesDueDateBucket('   ', 'no_date', today), true);
  assert.equal(matchesDueDateBucket('2026-12-20', 'no_date', today), false);
  assert.equal(matchesDueDateBucket('', 'all', today), true);

  assert.deepEqual(
    collectUniqueSortedOptions(['  Meta Ads ', 'referral', 'META ADS', '', null, undefined, 'Direct']),
    ['Direct', 'Meta Ads', 'referral']
  );

  // Empty dates always sort last regardless of direction
  assert.equal(compareDateStrings('', '2026-12-20', 'asc'), 1);
  assert.equal(compareDateStrings('', '2026-12-20', 'desc'), 1);
  assert.equal(compareDateStrings('2026-12-20', '', 'desc'), -1);
  assert.equal(compareDateStrings('2026-12-10', '2026-12-20', 'asc') < 0, true);
  assert.equal(compareDateStrings('2026-12-10', '2026-12-20', 'desc') > 0, true);
});

test('sortLeads, sortActivities, sortProjects, and sortTasks sort dynamically in both directions', () => {
  const leads: Lead[] = [
    makeLead({ id: 'l1', company: 'Zebra Co', expectedRevenue: 10000, probability: 20, stage: 'new', dateCreated: '2026-12-01', expectedCloseDate: '' }),
    makeLead({ id: 'l2', company: 'Alpha Co', expectedRevenue: 50000, probability: 80, stage: 'negotiation', dateCreated: '2026-12-20', expectedCloseDate: '2026-12-30' }),
    makeLead({ id: 'l3', company: 'Middle Co', expectedRevenue: 25000, probability: 50, stage: 'proposal', dateCreated: '2026-12-10', expectedCloseDate: '2026-12-25' }),
  ];

  assert.deepEqual(sortLeads(leads, 'expectedRevenue', 'desc').map((l) => l.id), ['l2', 'l3', 'l1']);
  assert.deepEqual(sortLeads(leads, 'expectedRevenue', 'asc').map((l) => l.id), ['l1', 'l3', 'l2']);
  assert.deepEqual(sortLeads(leads, 'company', 'asc').map((l) => l.id), ['l2', 'l3', 'l1']);
  assert.deepEqual(sortLeads(leads, 'expectedCloseDate', 'asc').map((l) => l.id), ['l3', 'l2', 'l1']);
  assert.deepEqual(sortLeads(leads, 'expectedCloseDate', 'desc').map((l) => l.id), ['l2', 'l3', 'l1']);
  assert.deepEqual(
    sortLeads(leads, 'activityTime', 'desc', new Map([['l1', 900], ['l3', 300]])).map((l) => l.id),
    ['l1', 'l3', 'l2']
  );

  const activities: LeadActivityItem[] = [
    {
      id: 'a1',
      leadId: 'l1',
      leadCode: 'LD-1',
      company: 'Zebra Co',
      leadTitle: 'T1',
      title: 'Send Deck',
      activityType: 'email',
      status: 'todo',
      assignedToUid: 'u1',
      assignedToName: 'Riddhi',
      assignedToEmail: '',
      dueDate: '2026-12-28',
      timerStartedAtMs: null,
      accumulatedSeconds: 120,
      notes: '',
      businessUnit: 'ADCA',
      ownerId: 'u1',
    },
    {
      id: 'a2',
      leadId: 'l2',
      leadCode: 'LD-2',
      company: 'Alpha Co',
      leadTitle: 'T2',
      title: 'Discovery Call',
      activityType: 'call',
      status: 'in_progress',
      assignedToUid: 'u2',
      assignedToName: 'Akshar',
      assignedToEmail: '',
      dueDate: '2026-12-22',
      timerStartedAtMs: 1000,
      accumulatedSeconds: 60,
      notes: '',
      businessUnit: 'ADCA',
      ownerId: 'u2',
    },
    {
      id: 'a3',
      leadId: 'l3',
      leadCode: 'LD-3',
      company: 'Middle Co',
      leadTitle: 'T3',
      title: 'Proposal Review',
      activityType: 'meeting',
      status: 'done',
      assignedToUid: 'u1',
      assignedToName: 'Riddhi',
      assignedToEmail: '',
      dueDate: '',
      timerStartedAtMs: null,
      accumulatedSeconds: 600,
      notes: '',
      businessUnit: 'ADCA',
      ownerId: 'u1',
    },
  ];
  // Running timer pinned first by default
  assert.equal(sortActivities(activities, 'elapsed', 'desc', 1000 + 30_000)[0].id, 'a2');
  // Without pinning, pure elapsed sort puts a3 (600s) first
  assert.deepEqual(
    sortActivities(activities, 'elapsed', 'desc', 1000 + 30_000, false).map((a) => a.id),
    ['a3', 'a1', 'a2']
  );
  assert.deepEqual(
    sortActivities(activities, 'dueDate', 'asc', 1000, false).map((a) => a.id),
    ['a2', 'a1', 'a3']
  );

  const projects: Project[] = [
    {
      id: 'p1',
      name: 'Brand Refresh',
      clientName: 'Zebra',
      clientId: '',
      orderId: '',
      serviceType: 'Design',
      status: 'planning',
      assigneeName: 'Riddhi',
      dueDate: '2026-12-30',
      budget: 80000,
      hoursBudgeted: 40,
      hoursLogged: 10,
      progress: 25,
      notes: '',
      ownerId: 'u1',
    },
    {
      id: 'p2',
      name: 'Ad Launch',
      clientName: 'Alpha',
      clientId: '',
      orderId: '',
      serviceType: 'Ads',
      status: 'in_progress',
      assigneeName: 'Akshar',
      dueDate: '2026-12-20',
      budget: 150000,
      hoursBudgeted: 60,
      hoursLogged: 45,
      progress: 75,
      notes: '',
      ownerId: 'u1',
    },
  ];
  assert.deepEqual(sortProjects(projects, 'progress', 'desc').map((p) => p.id), ['p2', 'p1']);
  assert.deepEqual(sortProjects(projects, 'budget', 'asc').map((p) => p.id), ['p1', 'p2']);
  assert.deepEqual(sortProjects(projects, 'client', 'asc').map((p) => p.id), ['p2', 'p1']);
  assert.deepEqual(sortProjects(projects, 'dueDate', 'asc').map((p) => p.id), ['p2', 'p1']);

  const tasks: AgencyTask[] = [
    {
      id: 't1',
      title: 'Zeta task',
      description: '',
      dueDate: '2026-12-29',
      priority: 'low',
      status: 'todo',
      linkedLeadId: '',
      linkedOrderId: '',
      linkedProjectId: '',
      assignedToUid: 'u1',
      assignedToName: 'Riddhi',
      assignedToEmail: '',
      estimatedHours: 5,
      checkedInAtMs: null,
      checkedInByUid: '',
      checkedInByName: '',
      accumulatedSeconds: 1800,
      sessionCount: 1,
      lastCheckInTime: '',
      lastCheckOutTime: '',
      category: 'General',
      businessUnit: 'ADCA',
      functionalTeam: 'operation',
      ownerId: 'u1',
    },
    {
      id: 't2',
      title: 'Alpha task',
      description: '',
      dueDate: '2026-12-21',
      priority: 'high',
      status: 'in_progress',
      linkedLeadId: '',
      linkedOrderId: '',
      linkedProjectId: '',
      assignedToUid: 'u2',
      assignedToName: 'Akshar',
      assignedToEmail: '',
      estimatedHours: 2,
      checkedInAtMs: 1000,
      checkedInByUid: 'u2',
      checkedInByName: 'Akshar',
      accumulatedSeconds: 100,
      sessionCount: 1,
      lastCheckInTime: '10:00',
      lastCheckOutTime: '',
      category: 'Design',
      businessUnit: 'ADCA',
      functionalTeam: 'design',
      ownerId: 'u2',
    },
  ];
  assert.deepEqual(sortTasks(tasks, 'priority', 'asc', 5000).map((t) => t.id), ['t2', 't1']);
  assert.deepEqual(sortTasks(tasks, 'estimatedHours', 'desc', 5000, false).map((t) => t.id), ['t1', 't2']);
  assert.deepEqual(sortTasks(tasks, 'title', 'asc', 5000, false).map((t) => t.id), ['t2', 't1']);
  assert.deepEqual(sortTasks(tasks, 'loggedTime', 'desc', 5000, false).map((t) => t.id), ['t1', 't2']);
});

test('My Day strictly scopes leads, activities, tasks, deadlines, and hours to target user unless scopeMode is all', () => {
  const leads: Lead[] = [
    makeLead({ id: 'l-u1', ownerId: 'u1', assignedToUid: 'u1', dateCreated: '2026-12-24', expectedCloseDate: '2026-12-24', expectedRevenue: 10000, stage: 'proposal' }),
    makeLead({ id: 'l-u2', ownerId: 'u2', assignedToUid: 'u2', dateCreated: '2026-12-24', expectedCloseDate: '2026-12-24', expectedRevenue: 25000, stage: 'negotiation' }),
    makeLead({ id: 'l-created-by-u1-assigned-u2', ownerId: 'u1', assignedToUid: 'u2', dateCreated: '2026-12-24', expectedCloseDate: '2026-12-24', expectedRevenue: 5000, stage: 'new' }),
  ];

  assert.equal(isLeadForMyDayUser(leads[0], 'u1', 'm1', 'assigned'), true);
  assert.equal(isLeadForMyDayUser(leads[1], 'u1', 'm1', 'assigned'), false);
  // Lead created by u1 but assigned to u2 shows in u1's created_or_assigned, NOT u1's assigned deadlines
  assert.equal(isLeadForMyDayUser(leads[2], 'u1', 'm1', 'created_or_assigned'), true);
  assert.equal(isLeadForMyDayUser(leads[2], 'u1', 'm1', 'assigned'), false);

  const activities = [
    { id: 'a-u1', leadId: 'l-u1', company: 'C1', title: 'U1 Call', activityType: 'call', status: 'todo' as const, assignedToUid: 'u1', assignedToName: 'Akshar', ownerId: 'u1', dueDate: '2026-12-24', timerStartedAtMs: null, accumulatedSeconds: 0 },
    { id: 'a-u2-run', leadId: 'l-u2', company: 'C2', title: 'U2 Live Call', activityType: 'call', status: 'in_progress' as const, assignedToUid: 'u2', assignedToName: 'Riddhi', ownerId: 'u2', dueDate: '2026-12-24', timerStartedAtMs: 1000, accumulatedSeconds: 60 },
  ];
  assert.equal(isActivityForMyDayUser(activities[0], 'u1', 'm1'), true);
  assert.equal(isActivityForMyDayUser(activities[1], 'u1', 'm1'), false);

  const tasks: AgencyTask[] = [
    {
      id: 't-u1',
      title: 'U1 Design',
      description: '',
      dueDate: '2026-12-24',
      priority: 'medium',
      status: 'todo',
      linkedLeadId: '',
      linkedOrderId: '',
      linkedProjectId: '',
      assignedToUid: 'u1',
      assignedToName: 'Akshar',
      assignedToEmail: '',
      estimatedHours: 2,
      checkedInAtMs: null,
      checkedInByUid: '',
      checkedInByName: '',
      accumulatedSeconds: 0,
      sessionCount: 0,
      lastCheckInTime: '',
      lastCheckOutTime: '',
      category: 'Design',
      businessUnit: 'ADCA',
      functionalTeam: 'design',
      ownerId: 'u1',
    },
    {
      id: 't-u2',
      title: 'U2 Reel',
      description: '',
      dueDate: '2026-12-24',
      priority: 'high',
      status: 'in_progress',
      linkedLeadId: '',
      linkedOrderId: '',
      linkedProjectId: '',
      assignedToUid: 'u2',
      assignedToName: 'Riddhi',
      assignedToEmail: '',
      estimatedHours: 3,
      checkedInAtMs: 2000,
      checkedInByUid: 'u2',
      checkedInByName: 'Riddhi',
      accumulatedSeconds: 120,
      sessionCount: 1,
      lastCheckInTime: '10:00',
      lastCheckOutTime: '',
      category: 'Video',
      businessUnit: 'ADCA',
      functionalTeam: 'video',
      ownerId: 'u2',
    },
  ];
  assert.equal(isTaskForMyDayUser(tasks[0], 'u1', 'm1'), true);
  assert.equal(isTaskForMyDayUser(tasks[1], 'u1', 'm1'), false);

  const attendance: AttendanceRecord[] = [
    { id: 'at1', memberId: 'm1', memberUserId: 'u1', memberName: 'Akshar', functionalTeam: 'founding', businessUnit: 'ADCA', date: '2026-12-24', status: 'present', checkIn: '09:30', checkOut: '', hoursWorked: 4, notes: '', ownerId: 'u1' },
    { id: 'at2', memberId: 'm2', memberUserId: 'u2', memberName: 'Riddhi', functionalTeam: 'sales', businessUnit: 'ADCA', date: '2026-12-24', status: 'present', checkIn: '10:00', checkOut: '', hoursWorked: 6, notes: '', ownerId: 'u2' },
  ];
  const timesheets = [
    { id: 'ts1', userId: 'u1', memberId: 'm1', date: '2026-12-24', source: 'shift' as const, workMode: 'office' as const, checkInTime: '09:30', checkOutTime: '', hours: 4, status: 'open' as const },
    { id: 'ts2', userId: 'u2', memberId: 'm2', date: '2026-12-24', source: 'shift' as const, workMode: 'remote' as const, checkInTime: '10:00', checkOutTime: '', hours: 6, status: 'open' as const },
  ];

  // Default user mode: u1 sees ONLY u1's data (u2's running activity & task excluded!)
  const u1Snap = getMyDaySnapshot({
    leads,
    activities,
    attendance,
    timesheets,
    currentUserUid: 'u1',
    linkedMemberId: 'm1',
    weeklyCapacityHours: 40,
    todayIso: '2026-12-24',
  });
  assert.equal(u1Snap.totalWorkedHoursToday, 4);
  assert.deepEqual(u1Snap.todayTasks.map((a) => a.id), ['a-u1']);
  assert.deepEqual(u1Snap.todayLeadsCreated.map((l) => l.id).sort(), ['l-created-by-u1-assigned-u2', 'l-u1']);
  assert.deepEqual(u1Snap.todayDeadlines.map((d) => d.id).sort(), ['act-a-u1', 'deal-l-u1']);

  const u1Unified = buildUnifiedMyDayItems({
    activities,
    tasks,
    leads,
    currentUserUid: 'u1',
    linkedMemberId: 'm1',
    todayIso: '2026-12-24',
    nowMs: 5000,
  });
  assert.deepEqual(u1Unified.items.map((i) => i.key).sort(), ['act:a-u1', 'task:t-u1']);

  // Admin All Users mode: sees everyone combined
  const allSnap = getMyDaySnapshot({
    leads,
    activities,
    attendance,
    timesheets,
    currentUserUid: '',
    weeklyCapacityHours: 80,
    todayIso: '2026-12-24',
    scopeMode: 'all',
  });
  assert.equal(allSnap.todayAttendance, null);
  assert.equal(allSnap.totalWorkedHoursToday, 10);
  assert.equal(allSnap.todayTasks.length, 2);
  assert.equal(allSnap.todayLeadsCreated.length, 3);
  assert.equal(allSnap.todayDeadlines.length, 5);

  const allUnified = buildUnifiedMyDayItems({
    activities,
    tasks,
    leads,
    currentUserUid: '',
    scopeMode: 'all',
    todayIso: '2026-12-24',
    nowMs: 5000,
  });
  assert.equal(allUnified.totalCount, 4);
});

test('isWorkforceAdminSyncedForCaller, isTeamMemberVisibleToCaller, and filterOwnedOrSharedRecords enforce strict isolation', () => {
  const members = [
    {
      id: 'm1',
      active: true,
      linkedUserId: 'u-hr',
      ownerId: 'admin-1',
      email: 'hr@akshar.test',
      permissions: { workforce: 'admin' as const, crm: 'edit' as const },
    },
    {
      id: 'm2',
      active: true,
      linkedUserId: 'u-staff',
      ownerId: 'admin-1',
      email: 'staff@akshar.test',
      permissions: { workforce: 'view' as const, crm: 'edit' as const },
    },
    {
      id: 'm3',
      active: false,
      linkedUserId: 'u-inactive-hr',
      ownerId: 'admin-1',
      email: 'oldhr@akshar.test',
      permissions: { workforce: 'admin' as const },
    },
  ];

  // Primary admin always passes
  assert.equal(
    isWorkforceAdminSyncedForCaller({
      userEmail: PRIMARY_ADMIN_EMAIL,
      userUid: 'any-uid',
      members,
    }),
    true
  );
  // Active linked workforce admin passes
  assert.equal(
    isWorkforceAdminSyncedForCaller({
      userEmail: 'hr@akshar.test',
      userUid: 'u-hr',
      userMemberId: 'm1',
      members,
    }),
    true
  );
  // Standard user and inactive workforce admin do not pass
  assert.equal(
    isWorkforceAdminSyncedForCaller({
      userEmail: 'staff@akshar.test',
      userUid: 'u-staff',
      userMemberId: 'm2',
      members,
    }),
    false
  );
  assert.equal(
    isWorkforceAdminSyncedForCaller({
      userEmail: 'oldhr@akshar.test',
      userUid: 'u-inactive-hr',
      userMemberId: 'm3',
      members,
    }),
    false
  );

  // Team member visibility: staff sees only own linked/owned/matching-email profile
  assert.equal(
    isTeamMemberVisibleToCaller(members[1], {
      uid: 'u-staff',
      email: 'staff@akshar.test',
      isAdmin: false,
    }),
    true
  );
  assert.equal(
    isTeamMemberVisibleToCaller(members[0], {
      uid: 'u-staff',
      email: 'staff@akshar.test',
      isAdmin: false,
    }),
    false
  );
  assert.equal(
    isTeamMemberVisibleToCaller(
      { ownerId: 'admin-1', linkedUserId: '', email: 'Staff@Akshar.test' },
      { uid: 'u-staff', email: 'staff@akshar.test', isAdmin: false }
    ),
    true
  );
  assert.equal(
    isTeamMemberVisibleToCaller(members[0], {
      uid: 'u-staff',
      email: 'staff@akshar.test',
      isAdmin: true,
    }),
    true
  );

  // Generic owner/shared filtering
  const records = [
    { id: 'r1', ownerId: 'u1', assignedToUid: 'u1' },
    { id: 'r2', ownerId: 'u2', assignedToUid: 'u1' },
    { id: 'r3', ownerId: 'u2', assignedToUid: 'u2' },
  ];
  assert.deepEqual(
    filterOwnedOrSharedRecords(
      records,
      { uid: 'u1', isAdmin: false },
      (r, uid) => r.assignedToUid === uid
    ).map((r) => r.id),
    ['r1', 'r2']
  );
  assert.deepEqual(
    filterOwnedOrSharedRecords(records, { uid: 'u1', isAdmin: false }).map((r) => r.id),
    ['r1']
  );
  assert.deepEqual(
    filterOwnedOrSharedRecords(records, { uid: 'u1', isAdmin: true }).map((r) => r.id),
    ['r1', 'r2', 'r3']
  );
  assert.deepEqual(
    filterOwnedOrSharedRecords(records, { uid: '', isAdmin: false }),
    []
  );
});

test('getTaskPermissionsForCaller mirrors Firestore task CRUD permissions across roles', () => {
  const task = {
    ownerId: 'u-creator',
    assignedToUid: 'u-assignee',
    checkedInByUid: 'u-checkedin',
  };

  // Standard edit-level creator can view, edit, and delete their own task
  assert.deepEqual(
    getTaskPermissionsForCaller(task, { uid: 'u-creator', accessLevel: 'edit' }),
    { canView: true, canEdit: true, canDelete: true }
  );

  // View-only creator can view, not edit or delete
  assert.deepEqual(
    getTaskPermissionsForCaller(task, { uid: 'u-creator', accessLevel: 'view' }),
    { canView: true, canEdit: false, canDelete: false }
  );

  // Assignee can view and edit, not delete someone else's task
  assert.deepEqual(
    getTaskPermissionsForCaller(task, { uid: 'u-assignee', accessLevel: 'edit' }),
    { canView: true, canEdit: true, canDelete: false }
  );

  // Checked-in user can view and edit, not delete
  assert.deepEqual(
    getTaskPermissionsForCaller(task, { uid: 'u-checkedin', accessLevel: 'edit' }),
    { canView: true, canEdit: true, canDelete: false }
  );

  // Unrelated non-admin has no access
  assert.deepEqual(
    getTaskPermissionsForCaller(task, { uid: 'u-other', accessLevel: 'edit' }),
    { canView: false, canEdit: false, canDelete: false }
  );

  // CRM admin has full CRUD on any task regardless of owner or accessLevel
  assert.deepEqual(
    getTaskPermissionsForCaller(task, { uid: 'u-admin', isCrmAdmin: true, accessLevel: 'view' }),
    { canView: true, canEdit: true, canDelete: true }
  );
});

test('sanitizeLeadCreatePayload and sanitizeLeadUpdatePayload enforce firestore.rules isValidLead bounds', () => {
  const dirtyCreate = {
    title: '  ' + 'T'.repeat(200),
    company: '  ' + 'C'.repeat(160),
    contactName: '  ' + 'P'.repeat(140),
    contactEmail: '  Client@Example.COM  ',
    contactPhone: '1'.repeat(60),
    expectedRevenue: 2_000_000_000,
    probability: -10,
    stage: 'invalid_stage',
    source: 'S'.repeat(90),
    serviceType: 'V'.repeat(100),
    expectedCloseDate: '2026-12-31'.padEnd(50, 'x'),
    businessUnit: 'UNKNOWN',
    recordType: 'weird',
    leadCode: 'L'.repeat(60),
    dateCreated: '2026-01-01'.padEnd(40, 'z'),
    leadOwner: 'O'.repeat(140),
    assignedToUid: ' bad uid with spaces ',
    assignedToEmail: '  bad-email  ',
    secondaryPhone: '2'.repeat(60),
    website: 'https://example.com/' + 'a'.repeat(320),
    notes: 'N'.repeat(2500),
    activities: { data_gathering: 'done', bogus_key: 'done', outreach_mail: 'invalid' },
    activityDates: { data_gathering: ' 2026-01-02 ', bogus_key: '2026-01-02' },
    extraUnknownKey: 'drop-me',
  };

  const created = sanitizeLeadCreatePayload(
    dirtyCreate as unknown as Parameters<typeof sanitizeLeadCreatePayload>[0]
  );
  assert.equal('extraUnknownKey' in created, false);
  assert.equal(created.title.length, 140);
  assert.equal(created.company.length, 120);
  assert.equal(created.contactName.length, 100);
  assert.equal(created.contactEmail, 'client@example.com');
  assert.equal(created.contactPhone.length, 40);
  assert.equal(created.expectedRevenue, 1_000_000_000);
  assert.equal(created.probability, 0);
  assert.equal(created.stage, 'new');
  assert.equal(created.businessUnit, 'ADCA');
  assert.equal(created.recordType, 'lead');
  assert.equal(created.assignedToUid, '');
  assert.equal(created.assignedToEmail, '');
  assert.equal(created.website?.length, 300);
  assert.equal(created.notes.length, 2000);
  assert.deepEqual(created.activities, { data_gathering: 'done' });
  assert.deepEqual(created.activityDates, { data_gathering: '2026-01-02' });

  const updated = sanitizeLeadUpdatePayload({
    title: '   ',
    company: '  Acme Studio  ',
    contactEmail: '  OWNER@ACME.IO ',
    assignedToUid: undefined,
    expectedRevenue: '1,25,000' as unknown as number,
    probability: NaN,
    stage: 'proposal',
    notes: undefined,
    extraField: 'drop-me',
  } as unknown as Parameters<typeof sanitizeLeadUpdatePayload>[0]);

  assert.equal('title' in updated, false);
  assert.equal('assignedToUid' in updated, false);
  assert.equal('notes' in updated, false);
  assert.equal('extraField' in updated, false);
  assert.equal(updated.company, 'Acme Studio');
  assert.equal(updated.contactEmail, 'owner@acme.io');
  assert.equal(updated.expectedRevenue, 125000);
  assert.equal(updated.stage, 'proposal');
  assert.equal(updated.probability, 65);
});

test('buildLeadRepairFields fixes only broken legacy fields and leaves valid leads untouched', () => {
  const healthy = {
    id: 'lead-1',
    title: 'Retainer Proposal',
    company: 'Acme Co',
    contactName: 'Riya Patel',
    contactEmail: 'riya@acme.co',
    contactPhone: '+91 9876543210',
    expectedRevenue: 50000,
    probability: 30,
    stage: 'qualified' as const,
    source: 'Referral',
    serviceType: 'Social Media',
    expectedCloseDate: '2026-05-01',
    businessUnit: 'ADCA' as const,
    recordType: 'opportunity' as const,
    assignedToUid: 'uid_123',
    assignedToEmail: 'owner@agency.co',
    notes: 'Warm lead.',
    activities: { data_gathering: 'done' as const },
    activityDates: { data_gathering: '2026-04-01' },
    ownerId: 'uid_123',
  };
  assert.deepEqual(buildLeadRepairFields(healthy), {});

  const legacy = {
    ...healthy,
    contactEmail: '  RIYA@ACME.CO ',
    expectedCloseDate: null as unknown as string,
    notes: null as unknown as string,
    website: null as unknown as string,
    assignedToUid: 'bad uid!',
    activities: { data_gathering: 'done', old_removed_key: 'done' } as unknown as typeof healthy.activities,
    probability: NaN,
  };
  const repair = buildLeadRepairFields(legacy);
  assert.equal(repair.contactEmail, 'riya@acme.co');
  assert.equal(repair.expectedCloseDate, '');
  assert.equal(repair.notes, '');
  assert.equal(repair.website, '');
  assert.equal(repair.assignedToUid, '');
  assert.deepEqual(repair.activities, { data_gathering: 'done' });
  assert.equal(repair.probability, 30);
  assert.equal('company' in repair, false);
});

test('prepareLeadRepairSetDocPayload preserves valid timestamps, repairs missing/invalid createdAt, and strips extra keys', () => {
  const sentinel = { __serverTimestamp: true };
  const validTs = { toMillis: () => 1700000000000 };

  assert.equal(isFirestoreTimestampLike(validTs), true);
  assert.equal(isFirestoreTimestampLike('2026-01-01'), false);
  assert.equal(isFirestoreTimestampLike(null), false);

  assert.equal(prepareLeadRepairSetDocPayload({ ownerId: '' }, { stage: 'qualified' }, sentinel), null);
  assert.equal(prepareLeadRepairSetDocPayload({ ownerId: 'bad uid!' }, { stage: 'qualified' }, sentinel), null);

  const preserved = prepareLeadRepairSetDocPayload(
    {
      ownerId: 'owner_1',
      createdAt: validTs,
      company: 'Acme',
      contactName: 'Riya',
      legacyShadowField: 'drop-me',
      assignedToEmail: '  AksharGandhi.ADCA@Gmail.com ',
    },
    { stage: 'proposal', probability: 60 },
    sentinel
  );
  assert.ok(preserved);
  assert.equal(preserved.ownerId, 'owner_1');
  assert.equal(preserved.createdAt, validTs);
  assert.equal(preserved.updatedAt, sentinel);
  assert.equal(preserved.stage, 'proposal');
  assert.equal(preserved.probability, 60);
  assert.equal(preserved.assignedToEmail, 'akshargandhi.adca@gmail.com');
  assert.equal('legacyShadowField' in preserved, false);

  const repairedBadTs = prepareLeadRepairSetDocPayload(
    {
      ownerId: 'owner_1',
      createdAt: '2025-12-01T00:00:00Z',
      company: '',
      contactName: null,
    },
    { stage: 'qualified' },
    sentinel
  );
  assert.ok(repairedBadTs);
  assert.equal(repairedBadTs.createdAt, sentinel);
  assert.equal(repairedBadTs.company, 'Unnamed Business');
  assert.equal(repairedBadTs.contactName, 'Unnamed Business');
});

test('leadInputSchema trims and lowercases emails/IDs and formatUserFacingFirestoreError unwraps JSON errors', () => {
  const parsed = leadInputSchema.safeParse({
    title: 'Brand Launch',
    company: 'Nova Labs',
    contactName: 'Kiran',
    contactEmail: '  Kiran@Nova.IO  ',
    contactPhone: '',
    expectedRevenue: 10000,
    probability: 20,
    stage: 'new',
    source: 'Website',
    serviceType: 'Branding',
    expectedCloseDate: '',
    assignedToUid: '  uid_99  ',
    assignedToEmail: '  Sales@Agency.IN  ',
    notes: '',
  });
  assert.equal(parsed.success, true);
  if (parsed.success) {
    assert.equal(parsed.data.contactEmail, 'kiran@nova.io');
    assert.equal(parsed.data.assignedToUid, 'uid_99');
    assert.equal(parsed.data.assignedToEmail, 'sales@agency.in');
  }

  const wrappedPerm = new Error(
    JSON.stringify({
      error: 'Missing or insufficient permissions.',
      operationType: 'update',
      path: 'leads/abc',
    })
  );
  assert.match(formatUserFacingFirestoreError(wrappedPerm), /permission to update/i);

  const wrappedUndef = new Error(
    'Function updateDoc() called with invalid data. Unsupported field value: undefined'
  );
  assert.match(formatUserFacingFirestoreError(wrappedUndef), /missing or invalid/i);
});

test('pruneUndefinedFields removes undefined keys while preserving falsy valid values', () => {
  const input = {
    title: 'Sprint Review',
    notes: '',
    count: 0,
    active: false,
    assignee: null,
    optionalField: undefined,
    anotherOmitted: undefined,
  };
  const result = pruneUndefinedFields(input);
  assert.deepEqual(result, {
    title: 'Sprint Review',
    notes: '',
    count: 0,
    active: false,
    assignee: null,
  });
  assert.equal('optionalField' in result, false);
  assert.equal('anotherOmitted' in result, false);
});

test('chunkArray splits large arrays safely below Firestore 500-op batch limits', () => {
  assert.deepEqual(chunkArray([], 400), []);
  assert.deepEqual(chunkArray([1, 2, 3], 0), [[1], [2], [3]]);
  assert.deepEqual(chunkArray([1, 2, 3, 4, 5], 2), [[1, 2], [3, 4], [5]]);
  const large = Array.from({ length: 850 }, (_, i) => i);
  const chunks = chunkArray(large, 400);
  assert.equal(chunks.length, 3);
  assert.equal(chunks[0].length, 400);
  assert.equal(chunks[1].length, 400);
  assert.equal(chunks[2].length, 50);
});

test('shouldUpdateUserDirectoryDoc skips redundant writes when user fields match', () => {
  const desired = {
    displayName: 'Akshar Admin',
    email: 'aksharumdigital@gmail.com',
    memberId: 'mem_1',
    active: true,
  };
  assert.equal(shouldUpdateUserDirectoryDoc(undefined, desired), true);
  assert.equal(shouldUpdateUserDirectoryDoc({ ...desired }, desired), false);
  assert.equal(
    shouldUpdateUserDirectoryDoc({ ...desired, displayName: 'Old Name' }, desired),
    true
  );
  assert.equal(
    shouldUpdateUserDirectoryDoc({ ...desired, email: 'other@example.com' }, desired),
    true
  );
  assert.equal(
    shouldUpdateUserDirectoryDoc({ ...desired, memberId: 'mem_2' }, desired),
    true
  );
  assert.equal(
    shouldUpdateUserDirectoryDoc({ ...desired, active: false }, desired),
    true
  );
});

test('screenshot 7-day retention helpers compute expiry, detect expired items, and throttle cleanup', () => {
  assert.equal(SCREENSHOT_RETENTION_DAYS, 7);
  assert.equal(SCREENSHOT_RETENTION_MS, 7 * 24 * 60 * 60 * 1000);

  const baseMs = Date.UTC(2026, 11, 1, 12, 0, 0);
  const expiry = computeScreenshotExpiryDate(baseMs);
  assert.equal(expiry.getTime(), baseMs + SCREENSHOT_RETENTION_MS);

  assert.equal(isScreenshotExpired(0, baseMs), false);
  assert.equal(isScreenshotExpired(baseMs, baseMs + SCREENSHOT_RETENTION_MS - 1), false);
  assert.equal(isScreenshotExpired(baseMs, baseMs + SCREENSHOT_RETENTION_MS), true);
  assert.equal(isScreenshotExpired(baseMs, baseMs + SCREENSHOT_RETENTION_MS + 60_000), true);

  const items = [
    { id: 'old_1', capturedAtMs: baseMs },
    { id: 'fresh_1', capturedAtMs: baseMs + 24 * 60 * 60 * 1000 },
    { id: 'old_2', capturedAtMs: baseMs - 60_000 },
  ];
  const expired = findExpiredScreenshots(items, baseMs + SCREENSHOT_RETENTION_MS);
  assert.deepEqual(
    expired.map((x) => x.id),
    ['old_1', 'old_2']
  );

  assert.equal(shouldRunScreenshotCleanup(null, baseMs), true);
  assert.equal(shouldRunScreenshotCleanup(0, baseMs), true);
  assert.equal(
    shouldRunScreenshotCleanup(baseMs, baseMs + SCREENSHOT_CLEANUP_INTERVAL_MS - 1),
    false
  );
  assert.equal(
    shouldRunScreenshotCleanup(baseMs, baseMs + SCREENSHOT_CLEANUP_INTERVAL_MS),
    true
  );
  assert.equal(SCREENSHOT_CLEANUP_INTERVAL_MS, 24 * 60 * 60 * 1000);
  assert.equal(SCREENSHOT_PAGE_SIZE_ADMIN, 16);
  assert.equal(SCREENSHOT_PAGE_SIZE_USER, 10);
});

test('isFirestoreQuotaError detects raw SDK codes and wrapped quota-exceeded messages', () => {
  assert.equal(isFirestoreQuotaError(null), false);
  assert.equal(isFirestoreQuotaError(new Error('Permission denied')), false);
  assert.equal(isFirestoreQuotaError({ code: 'resource-exhausted' }), true);
  assert.equal(
    isFirestoreQuotaError(new Error('Quota exceeded for quota metric Free daily read units')),
    true
  );
  assert.equal(
    isFirestoreQuotaError(
      new Error(
        JSON.stringify({
          error: 'Quota exceeded.',
          operationType: 'list',
          path: 'leads',
        })
      )
    ),
    true
  );
});

test('notification auto-delete helpers protect sender In-Mail and scope admin_event deletes to CRM admins', () => {
  const base = {
    title: 'Alert',
    body: 'Body',
    recipientEmail: 'r@example.com',
    recipientName: 'Riddhi',
    senderUid: 'sender-1',
    senderName: 'Sender',
    senderEmail: 's@example.com',
    linkedLeadId: '',
    linkedActivityId: '',
  };

  const personalForRecipient = {
    ...base,
    id: 'n1',
    channel: 'notification' as const,
    category: 'lead_assigned' as const,
    ownerId: 'sender-1',
    recipientUid: 'rec-1',
    read: false,
  };
  const personalOwnerOnly = {
    ...base,
    id: 'n2',
    channel: 'notification' as const,
    category: 'system' as const,
    ownerId: 'rec-1',
    recipientUid: '',
    read: true,
  };
  const inmailForRecipient = {
    ...base,
    id: 'n3',
    channel: 'inmail' as const,
    category: 'message' as const,
    ownerId: 'sender-1',
    recipientUid: 'rec-1',
    read: true,
  };
  const adminEvent = {
    ...base,
    id: 'n4',
    channel: 'notification' as const,
    category: 'admin_event' as const,
    ownerId: 'rec-1',
    recipientUid: 'ALL_ADMINS',
    read: false,
  };

  // Sender must NOT auto-delete recipient's personal notification or sent In-Mail
  assert.equal(canAutoDeleteNotification(personalForRecipient, { uid: 'sender-1', isCrmAdmin: false }), false);
  assert.equal(canAutoDeleteNotification(inmailForRecipient, { uid: 'sender-1', isCrmAdmin: false }), false);
  // Recipient CAN auto-delete their own incoming notifications and In-Mail
  assert.equal(canAutoDeleteNotification(personalForRecipient, { uid: 'rec-1', isCrmAdmin: false }), true);
  assert.equal(canAutoDeleteNotification(personalOwnerOnly, { uid: 'rec-1', isCrmAdmin: false }), true);
  assert.equal(canAutoDeleteNotification(inmailForRecipient, { uid: 'rec-1', isCrmAdmin: false }), true);
  // Only CRM admins can auto-delete admin_event alerts
  assert.equal(canAutoDeleteNotification(adminEvent, { uid: 'rec-1', isCrmAdmin: false }), false);
  assert.equal(canAutoDeleteNotification(adminEvent, { uid: 'admin-1', isCrmAdmin: true }), true);

  const all = [personalForRecipient, personalOwnerOnly, inmailForRecipient, adminEvent];
  assert.deepEqual(
    getAutoDeletableReadNotifications(all, { uid: 'rec-1', isCrmAdmin: false }).map((n) => n.id),
    ['n2', 'n3']
  );
  assert.deepEqual(
    getReadableNotificationsForDelete(all, { uid: 'rec-1', isCrmAdmin: false }, { tab: 'alerts' }).map((n) => n.id),
    ['n1', 'n2']
  );
  assert.deepEqual(
    getReadableNotificationsForDelete(all, { uid: 'rec-1', isCrmAdmin: false }, { tab: 'inbox' }).map((n) => n.id),
    ['n3']
  );
  assert.deepEqual(
    getReadableNotificationsForDelete(all, { uid: 'admin-1', isCrmAdmin: true }, { tab: 'admin' }).map((n) => n.id),
    ['n4']
  );
  assert.deepEqual(
    getReadableNotificationsForDelete(all, { uid: 'sender-1', isCrmAdmin: false }),
    []
  );
});

test('bulk selection helpers toggle IDs, prune filtered items, and compute indeterminate select-all state', () => {
  const s0 = new Set<string>();
  const s1 = toggleBulkSelectionId(s0, 'a');
  assert.deepEqual(Array.from(s1), ['a']);
  assert.equal(s0.size, 0); // immutable

  const s2 = toggleBulkSelectionId(s1, 'b');
  const s3 = toggleBulkSelectionId(s2, 'a');
  assert.deepEqual(Array.from(s3), ['b']);

  assert.deepEqual(
    computeSelectAllState(s0, ['a', 'b', 'c']),
    { selectedCount: 0, eligibleCount: 3, allSelected: false, someSelected: false }
  );
  assert.deepEqual(
    computeSelectAllState(s2, ['a', 'b', 'c']),
    { selectedCount: 2, eligibleCount: 3, allSelected: false, someSelected: true }
  );
  assert.deepEqual(
    computeSelectAllState(new Set(['a', 'b', 'c']), ['a', 'b', 'c']),
    { selectedCount: 3, eligibleCount: 3, allSelected: true, someSelected: false }
  );
  assert.deepEqual(
    computeSelectAllState(s2, []),
    { selectedCount: 0, eligibleCount: 0, allSelected: false, someSelected: false }
  );

  const pruned = pruneBulkSelection(new Set(['a', 'b', 'gone']), ['a', 'c']);
  assert.deepEqual(Array.from(pruned), ['a']);
});

test('calculateTaskCheckOutPayload clamps accumulatedSeconds, sessionCount, and handles clock skew', () => {
  const nowMs = Date.UTC(2026, 11, 28, 12, 0, 0);
  const clamped = calculateTaskCheckOutPayload(
    {
      checkedInAtMs: nowMs - 100_000_000, // > 24h
      accumulatedSeconds: 35_999_000,
      sessionCount: 99_999,
    },
    nowMs
  );
  assert.equal(clamped.deltaSeconds, 86400);
  assert.equal(clamped.hours, 24);
  assert.equal(clamped.nextAccumulatedSeconds, 36000000);
  assert.equal(clamped.nextSessionCount, 100000);

  const skewed = calculateTaskCheckOutPayload(
    {
      checkedInAtMs: nowMs + 60_000,
      accumulatedSeconds: 120,
      sessionCount: 2,
    },
    nowMs
  );
  assert.equal(skewed.deltaSeconds, 0);
  assert.equal(skewed.hours, 0);
  assert.equal(skewed.nextAccumulatedSeconds, 120);
  assert.equal(skewed.nextSessionCount, 3);
});

test('sanitizeTimesheetPayload and sanitizeTimesheetUpdatePayload enforce firestore.rules bounds', () => {
  const clean = sanitizeTimesheetPayload('owner_123', {
    userId: 'bad uid with spaces',
    memberId: 'invalid/member',
    memberName: '   ',
    date: '2026-12-28-extra-date-value-exceeding-32-chars',
    source: 'task_timer',
    workMode: 'invalid' as 'office',
    checkInIso: '2026-12-28T10:00:00.000Z-extra-characters-padding',
    checkOutIso: '2026-12-28T11:00:00.000Z',
    checkInTime: '10:00:00 EXTRA CLOCK TEXT',
    checkOutTime: '11:00',
    durationSeconds: 999999,
    hours: 48,
    status: 'bogus' as 'submitted',
    linkedLeadId: 'bad lead',
    linkedActivityId: 'task_abc-123',
    activityTitle: 'A'.repeat(200),
    businessUnit: 'ALL' as 'ADCA',
    functionalTeam: 'creative' as 'design',
    notes: 'N'.repeat(700),
  });

  assert.equal(clean.userId, '');
  assert.equal(clean.memberId, 'owner_123');
  assert.equal(clean.memberName, 'Team Member');
  assert.equal(clean.date.length, 32);
  assert.equal(clean.source, 'task_timer');
  assert.equal(clean.workMode, 'office');
  assert.equal(clean.checkInIso.length, 40);
  assert.equal(clean.checkInTime.length, 16);
  assert.equal(clean.durationSeconds, 86400);
  assert.equal(clean.hours, 24);
  assert.equal(clean.status, 'submitted');
  assert.equal(clean.linkedLeadId, '');
  assert.equal(clean.linkedActivityId, 'task_abc-123');
  assert.equal(clean.activityTitle.length, 160);
  assert.equal(clean.businessUnit, 'ADCA');
  assert.equal(clean.functionalTeam, 'design');
  assert.equal(clean.notes.length, 600);

  const patch = sanitizeTimesheetUpdatePayload({
    memberName: '   ',
    hours: 30,
    durationSeconds: -50,
    workMode: 'remote',
    functionalTeam: 'operations' as 'operation',
  });
  assert.equal('memberName' in patch, false);
  assert.equal(patch.hours, 24);
  assert.equal(patch.durationSeconds, 0);
  assert.equal(patch.workMode, 'remote');
  assert.equal(patch.functionalTeam, 'operation');
});

test('activity <-> task sync patch builders sanitize fields and skip invalid/empty values', () => {
  const taskPatch = buildTaskPatchFromActivityUpdate({
    title: '   ',
    dueDate: '2026-12-30',
    status: 'done',
    assignedToUid: 'uid with space',
    assignedToName: 'R'.repeat(120),
    assignedToEmail: '  USER@EXAMPLE.COM ',
    businessUnit: 'INVALID' as 'ADCA',
  });
  assert.equal('title' in taskPatch, false);
  assert.equal(taskPatch.dueDate, '2026-12-30');
  assert.equal(taskPatch.status, 'done');
  assert.equal(taskPatch.assignedToUid, '');
  assert.equal(taskPatch.assignedToName?.length, 100);
  assert.equal(taskPatch.assignedToEmail, 'user@example.com');
  assert.equal('businessUnit' in taskPatch, false);

  const actPatch = buildActivityPatchFromTaskUpdate(
    {
      title: 'Updated Follow-up',
      dueDate: '2026-12-31',
      status: 'in_progress',
      assignedToUid: 'uid_2',
      assignedToName: 'Alex',
      assignedToEmail: 'not-valid-email',
      businessUnit: 'SB',
    },
    {
      title: 'Old Follow-up',
      dueDate: '2026-12-28',
      status: 'todo',
      assignedToUid: 'uid_1',
      assignedToName: 'Sam',
      assignedToEmail: 'sam@example.com',
      businessUnit: 'ADCA',
    }
  );
  assert.deepEqual(actPatch, {
    title: 'Updated Follow-up',
    dueDate: '2026-12-31',
    status: 'in_progress',
    assignedToUid: 'uid_2',
    assignedToName: 'Alex',
    assignedToEmail: '',
    businessUnit: 'SB',
  });

  const cleanActUpdate = sanitizeLeadActivityUpdatePayload({
    title: '  ',
    accumulatedSeconds: 50_000_000,
    timerStartedAtMs: -1,
  });
  assert.equal('title' in cleanActUpdate, false);
  assert.equal(cleanActUpdate.accumulatedSeconds, 36000000);
  assert.equal(cleanActUpdate.timerStartedAtMs, null);
});

test('getLocalDateIso, findActiveOpenShift, and computeShiftDurationSeconds handle rollover and fallback', () => {
  const sample = new Date(2026, 11, 29, 0, 15, 0); // 12:15 AM local
  assert.equal(getLocalDateIso(sample), '2026-12-29');

  const shifts = [
    {
      id: 'old-closed',
      date: '2026-12-28',
      source: 'shift' as const,
      status: 'submitted' as const,
      userId: 'u1',
      memberId: 'm1',
      checkInIso: '2026-12-28T03:00:00.000Z',
      checkInTime: '08:30',
    },
    {
      id: 'yesterday-open',
      date: '2026-12-28',
      source: 'shift' as const,
      status: 'open' as const,
      userId: 'u1',
      memberId: 'm1',
      checkInIso: '2026-12-28T17:00:00.000Z',
      checkInTime: '22:30',
    },
    {
      id: 'other-user-open',
      date: '2026-12-29',
      source: 'shift' as const,
      status: 'open' as const,
      userId: 'u2',
      memberId: 'm2',
      checkInIso: '2026-12-29T04:00:00.000Z',
      checkInTime: '09:30',
    },
  ];

  // Cross-midnight open shift is still recoverable
  assert.equal(findActiveOpenShift(shifts, 'u1', 'm1', '2026-12-29')?.id, 'yesterday-open');

  // When a today open shift also exists, it takes priority
  const withToday = [
    ...shifts,
    {
      id: 'today-open',
      date: '2026-12-29',
      source: 'shift' as const,
      status: 'open' as const,
      userId: 'u1',
      memberId: 'm1',
      checkInIso: '2026-12-29T04:30:00.000Z',
      checkInTime: '10:00',
    },
  ];
  assert.equal(findActiveOpenShift(withToday, 'u1', 'm1', '2026-12-29')?.id, 'today-open');

  // Duration clamps at 86400s and falls back to date + checkInTime
  const now = new Date(2026, 11, 29, 10, 30, 0).getTime();
  assert.equal(
    computeShiftDurationSeconds(
      { date: '2026-12-29', checkInIso: '', checkInTime: '09:00' },
      now
    ),
    5400
  );
  assert.equal(
    computeShiftDurationSeconds(
      { date: '2026-12-20', checkInIso: new Date(2026, 11, 20, 9, 0, 0).toISOString(), checkInTime: '09:00' },
      now
    ),
    86400
  );
});

test('sanitizeAttendancePayload and sanitizeAttendanceUpdatePayload enforce firestore.rules bounds', () => {
  const clean = sanitizeAttendancePayload('owner_1', {
    memberId: 'bad id!',
    memberName: '   ',
    memberUserId: 'uid with spaces',
    date: '2026-12-29',
    status: 'invalid' as 'present',
    checkIn: '09:00:00 EXTRA LONG',
    checkOut: '18:00',
    hoursWorked: 36,
    workMode: 'bogus' as 'office',
    calculatedFromShift: true,
    businessUnit: 'ALL' as 'ADCA',
    functionalTeam: 'operations' as 'operation',
    notes: 'X'.repeat(600),
  });

  assert.equal(clean.memberId, 'owner_1');
  assert.equal(clean.memberName, 'Team Member');
  assert.equal(clean.memberUserId, '');
  assert.equal(clean.status, 'present');
  assert.equal(clean.checkIn.length, 16);
  assert.equal(clean.hoursWorked, 24);
  assert.equal(clean.workMode, 'office');
  assert.equal(clean.businessUnit, 'ADCA');
  assert.equal(clean.functionalTeam, 'operation');
  assert.equal(clean.notes.length, 500);

  const patch = sanitizeAttendanceUpdatePayload({
    hoursWorked: -5,
    notes: 'Y'.repeat(550),
    workMode: 'hybrid',
  });
  assert.equal(patch.hoursWorked, 0);
  assert.equal(patch.notes?.length, 500);
  assert.equal(patch.workMode, 'hybrid');
});



