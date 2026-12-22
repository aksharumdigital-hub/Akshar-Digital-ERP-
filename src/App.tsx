import { useCallback, useEffect, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  Briefcase,
  Building2,
  Calendar,
  CheckSquare,
  FileSpreadsheet,
  FolderKanban,
  FolderOpen,
  LogOut,
  Menu,
  MessageSquare,
  Receipt,
  Sun,
  Users,
  Workflow,
  X,
} from 'lucide-react';
import { ErrorBoundary } from './components/ErrorBoundary';
import { ConfirmModal, type ConfirmDialogState } from './components/ConfirmModal';
import { AksharLogo } from './components/AksharLogo';
import { SignedOutLanding } from './components/SignedOutLanding';
import { MyDayView } from './components/MyDayView';
import { CrmModule } from './components/CrmModule';
import { SalesModule } from './components/SalesModule';
import { ClientsModule } from './components/ClientsModule';
import { ProjectsModule, type ProjectPrefill } from './components/ProjectsModule';
import { ApprovalsModule } from './components/ApprovalsModule';
import { FinanceModule } from './components/FinanceModule';
import { TeamModule } from './components/TeamModule';
import { WorkflowModule } from './components/WorkflowModule';
import { MessagesModule } from './components/MessagesModule';
import { MeetingsModule } from './components/MeetingsModule';
import { WorkspaceHubModule } from './components/WorkspaceHubModule';
import {
  clearAccessToken,
  googleSignIn,
  initAuth,
  logout,
  testConnection,
} from './lib/firebase';
import {
  attachDriveFileToInvoice,
  attachDriveFileToOrder,
  createApproval,
  createClient,
  createExpense,
  createInvoice,
  createLead,
  createProject,
  createSalesOrder,
  createTask,
  createTeamMember,
  createWorkflowRule,
  deleteApproval,
  deleteClient,
  deleteExpense,
  deleteInvoice,
  deleteLead,
  deleteProject,
  deleteSalesOrder,
  deleteTask,
  deleteTeamMember,
  deleteWorkflowRule,
  moveLeadStage,
  postAgencyMessage,
  recordInvoicePayment,
  runMatchingWorkflows,
  subscribeCollection,
  toggleTeamMemberActive,
  toggleWorkflowRule,
  updateApproval,
  updateApprovalStatus,
  updateClient,
  updateExpenseStatus,
  updateInvoiceStatus,
  updateLead,
  updateProject,
  updateProjectStatus,
  updateSalesOrderStatus,
  updateTaskStatus,
  updateTeamMember,
} from './lib/firestoreService';
import { buildInvoiceDocumentText, buildQuotationDocumentText, STAGE_LABELS } from './lib/domain';
import {
  createCalendarMeeting,
  createMeetSpace,
  deleteCalendarEvent,
  listCalendarEvents,
  listDriveFiles,
  listGmailMessages,
  saveTextFileToDrive,
  sendGmailMessage,
  WorkspaceApiError,
} from './lib/workspaceApi';
import type {
  AgencyMessage,
  AgencyTask,
  AppModuleId,
  ApprovalItem,
  BusinessUnit,
  CalendarMeeting,
  Client,
  DriveFileItem,
  Expense,
  GmailSummary,
  Invoice,
  Lead,
  LeadStage,
  MeetSpaceResult,
  MessageChannel,
  Project,
  SalesOrder,
  SalesOrderStatus,
  TeamMember,
  WorkflowLog,
  WorkflowRule,
} from './types/crm';

const NAV_GROUPS: {
  label?: string;
  items: { id: AppModuleId; label: string; icon: typeof Sun }[];
}[] = [
  {
    items: [{ id: 'my-day', label: 'My Day', icon: Sun }],
  },
  {
    label: 'Growth',
    items: [
      { id: 'crm', label: 'CRM', icon: Briefcase },
      { id: 'sales', label: 'Sales', icon: FileSpreadsheet },
      { id: 'clients', label: 'Clients', icon: Building2 },
    ],
  },
  {
    label: 'Operations',
    items: [
      { id: 'projects', label: 'Projects', icon: FolderKanban },
      { id: 'approvals', label: 'Approvals', icon: CheckSquare },
      { id: 'workflows', label: 'Workflows', icon: Workflow },
    ],
  },
  {
    label: 'Finance',
    items: [{ id: 'finance', label: 'Accounting', icon: Receipt }],
  },
  {
    label: 'People & Workspace',
    items: [
      { id: 'team', label: 'Team', icon: Users },
      { id: 'messages', label: 'Messages', icon: MessageSquare },
      { id: 'meetings', label: 'Meetings', icon: Calendar },
      { id: 'workspace', label: 'Workspace', icon: FolderOpen },
    ],
  },
];

const MODULE_TITLES: Record<AppModuleId, string> = {
  'my-day': 'My Day',
  crm: 'CRM Pipeline',
  sales: 'Sales & Quotations',
  clients: 'Clients Directory',
  projects: 'Projects & Delivery',
  approvals: 'Approvals Queue',
  workflows: 'Workflow Automation',
  finance: 'Accounting & Finance',
  team: 'Organization & Teams',
  messages: 'Messages',
  meetings: 'Meetings',
  workspace: 'Google Workspace',
};

function WorkspaceApp() {
  const [isCheckingAuth, setIsCheckingAuth] = useState(true);
  const [needsAuth, setNeedsAuth] = useState(true);
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [isLoggingIn, setIsLoggingIn] = useState(false);
  const [authNotice, setAuthNotice] = useState<string | null>(null);

  const [activeModule, setActiveModule] = useState<AppModuleId>('my-day');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [toast, setToast] = useState<{ text: string; tone: 'info' | 'error' } | null>(null);

  const [confirmDialog, setConfirmDialog] = useState<ConfirmDialogState | null>(null);
  const [confirmBusy, setConfirmBusy] = useState(false);

  // Firestore collections
  const [leads, setLeads] = useState<Lead[]>([]);
  const [orders, setOrders] = useState<SalesOrder[]>([]);
  const [clients, setClients] = useState<Client[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [teamMembers, setTeamMembers] = useState<TeamMember[]>([]);
  const [approvals, setApprovals] = useState<ApprovalItem[]>([]);
  const [tasks, setTasks] = useState<AgencyTask[]>([]);
  const [workflows, setWorkflows] = useState<WorkflowRule[]>([]);
  const [workflowLogs, setWorkflowLogs] = useState<WorkflowLog[]>([]);
  const [chatterMessages, setChatterMessages] = useState<AgencyMessage[]>([]);
  const [selectedUnit, setSelectedUnit] = useState<'ALL' | BusinessUnit>('ALL');

  // Cross-module handoffs
  const [prefillQuoteLead, setPrefillQuoteLead] = useState<Lead | null>(null);
  const [prefillMeetLead, setPrefillMeetLead] = useState<Lead | null>(null);
  const [prefillClientLead, setPrefillClientLead] = useState<Lead | null>(null);
  const [prefillProject, setPrefillProject] = useState<ProjectPrefill | null>(null);
  const [prefillInvoiceOrder, setPrefillInvoiceOrder] = useState<SalesOrder | null>(null);

  // Live Google Workspace states
  const [meetings, setMeetings] = useState<CalendarMeeting[]>([]);
  const [meetingsLoading, setMeetingsLoading] = useState(false);
  const [meetingsError, setMeetingsError] = useState<string | null>(null);
  const [lastMeetSpace, setLastMeetSpace] = useState<MeetSpaceResult | null>(null);

  const [gmailMessages, setGmailMessages] = useState<GmailSummary[]>([]);
  const [gmailLoading, setGmailLoading] = useState(false);
  const [gmailError, setGmailError] = useState<string | null>(null);

  const [driveFiles, setDriveFiles] = useState<DriveFileItem[]>([]);
  const [driveLoading, setDriveLoading] = useState(false);
  const [driveError, setDriveError] = useState<string | null>(null);

  const showToast = useCallback((text: string, tone: 'info' | 'error' = 'info') => {
    setToast({ text, tone });
    window.setTimeout(() => {
      setToast((curr) => (curr?.text === text ? null : curr));
    }, 4200);
  }, []);

  useEffect(() => {
    void testConnection();
    const unsubscribe = initAuth(
      (signedInUser, accessToken) => {
        setUser(signedInUser);
        setToken(accessToken);
        setNeedsAuth(false);
        setIsCheckingAuth(false);
      },
      () => {
        setUser(null);
        setToken(null);
        setNeedsAuth(true);
        setIsCheckingAuth(false);
      }
    );
    return unsubscribe;
  }, []);

  const handleWorkspaceError = useCallback(
    (err: unknown, setter: (msg: string) => void) => {
      if (err instanceof WorkspaceApiError && err.status === 401) {
        clearAccessToken();
        setToken(null);
        setNeedsAuth(true);
        setAuthNotice('Your Google session expired. Please sign in again to refresh Workspace access.');
        return;
      }
      setter(err instanceof Error ? err.message : 'Unable to reach Google Workspace right now.');
    },
    []
  );

  const refreshCalendar = useCallback(
    async (overrideToken?: string) => {
      const t = overrideToken || token;
      if (!t) return;
      setMeetingsLoading(true);
      setMeetingsError(null);
      try {
        const items = await listCalendarEvents(t);
        setMeetings(items);
      } catch (err) {
        handleWorkspaceError(err, setMeetingsError);
      } finally {
        setMeetingsLoading(false);
      }
    },
    [token, handleWorkspaceError]
  );

  const refreshGmail = useCallback(
    async (query?: string, overrideToken?: string) => {
      const t = overrideToken || token;
      if (!t) return;
      setGmailLoading(true);
      setGmailError(null);
      try {
        const items = await listGmailMessages(t, { query });
        setGmailMessages(items);
      } catch (err) {
        handleWorkspaceError(err, setGmailError);
      } finally {
        setGmailLoading(false);
      }
    },
    [token, handleWorkspaceError]
  );

  const refreshDrive = useCallback(
    async (search?: string, mimeFilter?: string, overrideToken?: string) => {
      const t = overrideToken || token;
      if (!t) return;
      setDriveLoading(true);
      setDriveError(null);
      try {
        const items = await listDriveFiles(t, { search, mimeFilter });
        setDriveFiles(items);
      } catch (err) {
        handleWorkspaceError(err, setDriveError);
      } finally {
        setDriveLoading(false);
      }
    },
    [token, handleWorkspaceError]
  );

  // Subscribe to Firestore collections strictly after auth
  useEffect(() => {
    if (needsAuth || !user?.uid) return;
    const uid = user.uid;
    const onSubError = (err: Error) => showToast(`Data sync issue: ${err.message.slice(0, 120)}`, 'error');

    const unsubs = [
      subscribeCollection<Lead>('leads', uid, setLeads, onSubError),
      subscribeCollection<SalesOrder>('salesOrders', uid, setOrders, onSubError),
      subscribeCollection<Client>('clients', uid, setClients, onSubError),
      subscribeCollection<Project>('projects', uid, setProjects, onSubError),
      subscribeCollection<Invoice>('invoices', uid, setInvoices, onSubError),
      subscribeCollection<Expense>('expenses', uid, setExpenses, onSubError),
      subscribeCollection<TeamMember>('teamMembers', uid, setTeamMembers, onSubError),
      subscribeCollection<ApprovalItem>('approvals', uid, setApprovals, onSubError),
      subscribeCollection<AgencyTask>('tasks', uid, setTasks, onSubError),
      subscribeCollection<WorkflowRule>('workflows', uid, setWorkflows, onSubError),
      subscribeCollection<WorkflowLog>('workflowLogs', uid, setWorkflowLogs, onSubError),
      subscribeCollection<AgencyMessage>('messages', uid, setChatterMessages, onSubError),
    ];

    return () => {
      for (const unsub of unsubs) unsub();
    };
  }, [needsAuth, user?.uid, showToast]);

  // Initial Google Workspace sync on sign-in
  useEffect(() => {
    if (!token || needsAuth) return;
    void refreshCalendar(token);
    void refreshGmail('', token);
    void refreshDrive('', 'all', token);
  }, [token, needsAuth, refreshCalendar, refreshGmail, refreshDrive]);

  const handleLogin = async () => {
    setIsLoggingIn(true);
    setAuthNotice(null);
    try {
      const result = await googleSignIn();
      setUser(result.user);
      setToken(result.accessToken);
      setNeedsAuth(false);
    } catch {
      setAuthNotice('Sign-in was cancelled or blocked. Allow pop-ups and try again.');
    } finally {
      setIsLoggingIn(false);
    }
  };

  const handleLogout = async () => {
    await logout();
    setLeads([]);
    setOrders([]);
    setClients([]);
    setProjects([]);
    setInvoices([]);
    setExpenses([]);
    setTeamMembers([]);
    setApprovals([]);
    setTasks([]);
    setWorkflows([]);
    setWorkflowLogs([]);
    setChatterMessages([]);
    setMeetings([]);
    setGmailMessages([]);
    setDriveFiles([]);
    setLastMeetSpace(null);
  };

  const runConfirmAction = async (fn: () => Promise<void>) => {
    setConfirmBusy(true);
    try {
      await fn();
      setConfirmDialog(null);
    } catch (err) {
      if (err instanceof WorkspaceApiError && err.status === 401) {
        clearAccessToken();
        setToken(null);
        setNeedsAuth(true);
        setAuthNotice('Your Google session expired. Please reconnect.');
      } else {
        showToast(err instanceof Error ? err.message : 'Action failed.', 'error');
      }
    } finally {
      setConfirmBusy(false);
    }
  };

  // --- CRM Actions ---
  const handleCreateLead = async (data: Omit<Lead, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>) => {
    if (!user) return;
    const leadId = await createLead(user.uid, data);
    const executed = await runMatchingWorkflows({
      ownerId: user.uid,
      authorName: user.displayName || 'Agency User',
      authorEmail: user.email || '',
      workflows,
      trigger: 'lead_created',
      context: {
        title: data.title,
        company: data.company,
        stage: data.stage,
        source: data.source,
        expectedRevenue: data.expectedRevenue,
      },
      linkedLeadId: leadId,
    });
    showToast(
      executed > 0
        ? `Opportunity saved · ${executed} workflow${executed === 1 ? '' : 's'} ran.`
        : 'Opportunity added to pipeline.'
    );
  };

  const handleMoveStage = async (lead: Lead, nextStage: LeadStage) => {
    if (!user || lead.stage === nextStage) return;
    await moveLeadStage(lead.id, nextStage);
    const executed = await runMatchingWorkflows({
      ownerId: user.uid,
      authorName: user.displayName || 'Agency User',
      authorEmail: user.email || '',
      workflows,
      trigger: 'stage_changed',
      context: {
        title: lead.title,
        company: lead.company,
        stage: nextStage,
        source: lead.source,
        expectedRevenue: lead.expectedRevenue,
      },
      linkedLeadId: lead.id,
    });
    showToast(
      `Moved to ${STAGE_LABELS[nextStage]}${executed > 0 ? ` · ${executed} workflow ran` : ''}.`
    );
  };

  const handleDeleteLeadRequest = (lead: Lead) => {
    setConfirmDialog({
      title: `Delete "${lead.title}"?`,
      description: `This removes the opportunity for ${lead.company} from your CRM pipeline permanently.`,
      confirmLabel: 'Delete opportunity',
      destructive: true,
      onConfirm: () => runConfirmAction(async () => {
        await deleteLead(lead.id);
        showToast('Opportunity deleted.');
      }),
    });
  };

  // --- Sales Actions ---
  const handleCreateOrder = async (
    data: Pick<
      SalesOrder,
      | 'orderNumber'
      | 'leadId'
      | 'clientName'
      | 'clientEmail'
      | 'currency'
      | 'discountPercent'
      | 'taxPercent'
      | 'lineItems'
      | 'validUntil'
      | 'notes'
    >
  ) => {
    if (!user) return;
    await createSalesOrder(user.uid, data);
    showToast(`Quotation ${data.orderNumber} created.`);
  };

  const handleUpdateOrderStatus = async (order: SalesOrder, status: SalesOrderStatus) => {
    if (!user || order.status === status) return;
    await updateSalesOrderStatus(order.id, status);
    const trigger = status === 'sent' ? 'quote_sent' : status === 'confirmed' ? 'quote_confirmed' : null;
    if (trigger) {
      await runMatchingWorkflows({
        ownerId: user.uid,
        authorName: user.displayName || 'Agency User',
        authorEmail: user.email || '',
        workflows,
        trigger,
        context: {
          title: `${order.orderNumber} (${order.clientName})`,
          company: order.clientName,
          orderNumber: order.orderNumber,
          total: order.total,
        },
        linkedOrderId: order.id,
        linkedLeadId: order.leadId || undefined,
      });
    }
    showToast(`${order.orderNumber} marked as ${status}.`);
  };

  const handleExportOrderToDrive = (order: SalesOrder) => {
    if (!token) return;
    setConfirmDialog({
      title: `Save ${order.orderNumber} to Google Drive?`,
      description: `Creates a new Google Doc in your Drive containing the quotation details for ${order.clientName}.`,
      confirmLabel: 'Save to Drive',
      onConfirm: () =>
        runConfirmAction(async () => {
          const docText = buildQuotationDocumentText(order);
          const created = await saveTextFileToDrive(token, {
            name: `${order.orderNumber} — ${order.clientName}`,
            content: docText,
          });
          await attachDriveFileToOrder(order.id, created.id);
          void refreshDrive();
          showToast(`Saved "${created.name}" to Google Drive.`);
        }),
    });
  };

  const handleDeleteOrderRequest = (order: SalesOrder) => {
    setConfirmDialog({
      title: `Delete ${order.orderNumber}?`,
      description: `Removes the sales quotation for ${order.clientName}. This cannot be undone.`,
      confirmLabel: 'Delete order',
      destructive: true,
      onConfirm: () =>
        runConfirmAction(async () => {
          await deleteSalesOrder(order.id);
          showToast('Sales order deleted.');
        }),
    });
  };

  // --- Workflow Actions ---
  const handleInstallStarterWorkflows = async () => {
    if (!user) return;
    const starters: Omit<WorkflowRule, 'id' | 'ownerId' | 'runCount' | 'createdAt' | 'updatedAt'>[] = [
      {
        name: 'Discovery call for new high-value leads',
        description: 'Queues a high-priority My Day task whenever a lead >= $10,000 enters the pipeline.',
        triggerEvent: 'lead_created',
        conditionField: 'expectedRevenue',
        conditionOperator: 'gte',
        conditionValue: '10000',
        actionType: 'flag_priority',
        actionTitle: 'Schedule discovery with {{company}}',
        actionTemplate: '{{title}} entered pipeline with expected revenue ${{expectedRevenue}}.',
        enabled: true,
      },
      {
        name: 'Log proposal stage moves',
        description: 'Posts an automated update in the Automation chatter channel when deals hit Proposal.',
        triggerEvent: 'stage_changed',
        conditionField: 'stage',
        conditionOperator: 'equals',
        conditionValue: 'proposal',
        actionType: 'log_message',
        actionTitle: 'Proposal ready for {{company}}',
        actionTemplate: '{{title}} moved to Proposal stage — prepare quotation.',
        enabled: true,
      },
      {
        name: 'Kickoff checklist on confirmed sales order',
        description: 'Creates a project onboarding task as soon as a quotation is confirmed.',
        triggerEvent: 'quote_confirmed',
        conditionField: 'none',
        conditionOperator: 'always',
        conditionValue: '',
        actionType: 'create_task',
        actionTitle: 'Kickoff onboarding for {{orderNumber}}',
        actionTemplate: 'Order confirmed for {{company}}. Share Drive kickoff brief and book Google Meet.',
        enabled: true,
      },
    ];
    for (const rule of starters) {
      await createWorkflowRule(user.uid, rule);
    }
    showToast('3 starter workflow rules added.');
  };

  // --- Google Workspace Mutating Actions (ALL gated by ConfirmModal) ---
  const handleCreateInstantMeetRequest = () => {
    if (!token) return;
    setConfirmDialog({
      title: 'Create a Google Meet room?',
      description: 'Creates a new live meeting space under your connected Google account and gives you the link to join or share.',
      confirmLabel: 'Create Meet room',
      onConfirm: () =>
        runConfirmAction(async () => {
          const space = await createMeetSpace(token);
          setLastMeetSpace(space);
          setActiveModule('meetings');
          showToast('Google Meet room created.');
        }),
    });
  };

  const handleScheduleMeetingRequest = (input: {
    summary: string;
    description: string;
    startIso: string;
    endIso: string;
    attendeeEmails: string[];
    includeGoogleMeet: boolean;
    linkedLeadId?: string;
    linkedLeadTitle?: string;
  }) => {
    if (!token || !user) return;
    setConfirmDialog({
      title: 'Create Google Calendar event?',
      description: 'Adds this meeting to your primary Google Calendar and sends invites to listed guests.',
      details: [
        `Title: ${input.summary}`,
        `When: ${new Date(input.startIso).toLocaleString()}`,
        input.attendeeEmails.length > 0 ? `Guests: ${input.attendeeEmails.join(', ')}` : 'Guests: None',
        input.includeGoogleMeet ? 'Video: Google Meet link attached' : 'Video: No Meet link',
      ],
      confirmLabel: 'Create event',
      onConfirm: () =>
        runConfirmAction(async () => {
          const created = await createCalendarMeeting(token, input);
          await refreshCalendar();
          await runMatchingWorkflows({
            ownerId: user.uid,
            authorName: user.displayName || 'Agency User',
            authorEmail: user.email || '',
            workflows,
            trigger: 'meeting_scheduled',
            context: {
              title: input.linkedLeadTitle || input.summary,
              company: input.summary,
            },
            linkedLeadId: input.linkedLeadId,
          });
          showToast(`Meeting "${created.summary}" added to Calendar.`);
        }),
    });
  };

  const handleDeleteMeetingRequest = (meeting: CalendarMeeting) => {
    if (!token) return;
    setConfirmDialog({
      title: `Cancel "${meeting.summary}"?`,
      description: 'Deletes this event from your Google Calendar permanently.',
      confirmLabel: 'Cancel event',
      destructive: true,
      onConfirm: () =>
        runConfirmAction(async () => {
          await deleteCalendarEvent(token, meeting.id);
          await refreshCalendar();
          showToast('Calendar event deleted.');
        }),
    });
  };

  const handleSendEmailRequest = (input: {
    to: string;
    subject: string;
    body: string;
    threadId?: string;
  }) => {
    if (!token) return;
    setConfirmDialog({
      title: 'Send email via Gmail?',
      description: 'Sends this message immediately from your connected Google account.',
      details: [`To: ${input.to}`, `Subject: ${input.subject}`],
      confirmLabel: 'Send email',
      onConfirm: () =>
        runConfirmAction(async () => {
          await sendGmailMessage(token, input);
          void refreshGmail();
          showToast(`Email sent to ${input.to}.`);
        }),
    });
  };

  const handleCreateDriveDocRequest = (input: { name: string; content: string }) => {
    if (!token) return;
    setConfirmDialog({
      title: 'Create Google Doc in Drive?',
      description: `Saves "${input.name}" as a new Google Doc in your Drive.`,
      confirmLabel: 'Create document',
      onConfirm: () =>
        runConfirmAction(async () => {
          await saveTextFileToDrive(token, input);
          void refreshDrive();
          showToast(`Created "${input.name}" in Google Drive.`);
        }),
    });
  };

  const handlePostChatter = async (data: { channel: MessageChannel; body: string }) => {
    if (!user) return;
    await postAgencyMessage(user.uid, {
      channel: data.channel,
      body: data.body,
      authorName: user.displayName || 'Agency User',
      authorEmail: user.email || '',
    });
    showToast('Note posted.');
  };

  const handleLoadSheetSample = () => {
    if (!user) return;
    setConfirmDialog({
      title: 'Load Master Management sheet baseline?',
      description:
        'Adds 1 overdue sample task for ADCA so your live metrics match the uploaded summary CSV: 0.00% Task Completion Rate, 1 Overdue Task, 0 Pending Approvals, and $0 Outstanding Revenue.',
      confirmLabel: 'Load baseline',
      onConfirm: () =>
        runConfirmAction(async () => {
          const yesterday = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
          await createTask(user.uid, {
            title: 'Master OS follow-up (ADCA baseline)',
            description:
              'Imported from AKSHAR OS — MASTER MANAGEMENT DATABASE summary CSV (0.00% completion, 1 overdue task).',
            dueDate: yesterday,
            priority: 'high',
            status: 'todo',
            linkedLeadId: '',
            linkedOrderId: '',
            category: 'Operations',
            businessUnit: 'ADCA',
          });
          showToast('Sheet baseline loaded.');
        }),
    });
  };

  // --- ERP Drive Export ---
  const handleExportInvoiceToDrive = (invoice: Invoice) => {
    if (!token) return;
    setConfirmDialog({
      title: `Save ${invoice.invoiceNumber} to Google Drive?`,
      description: `Creates a new Google Doc in your Drive containing the invoice summary for ${invoice.clientName}.`,
      confirmLabel: 'Save to Drive',
      onConfirm: () =>
        runConfirmAction(async () => {
          const docText = buildInvoiceDocumentText(invoice);
          const created = await saveTextFileToDrive(token, {
            name: `${invoice.invoiceNumber} — ${invoice.clientName}`,
            content: docText,
          });
          await attachDriveFileToInvoice(invoice.id, created.id);
          void refreshDrive();
          showToast(`Saved "${created.name}" to Google Drive.`);
        }),
    });
  };

  if (isCheckingAuth) {
    return (
      <div className="min-h-screen bg-white flex flex-col items-center justify-center gap-3">
        <AksharLogo variant="mark-light" className="w-10 h-10" />
        <p className="text-sm text-[#525252]">Checking workspace session...</p>
      </div>
    );
  }

  if (needsAuth || !user) {
    return (
      <SignedOutLanding
        onSignIn={() => void handleLogin()}
        isSigningIn={isLoggingIn}
        notice={authNotice}
      />
    );
  }

  const sidebarContent = (
    <div className="flex flex-col h-full bg-black text-white">
      <div className="h-16 px-4 flex items-center justify-between border-b border-[#1F1F1F]">
        <AksharLogo variant="dark" className="w-[144px] h-[46px]" />
        <button
          type="button"
          onClick={() => setMobileNavOpen(false)}
          aria-label="Close navigation menu"
          className="lg:hidden p-1.5 text-[#A3A3A3] hover:text-white"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <nav aria-label="Workspace modules" className="flex-1 overflow-y-auto px-3 py-3 space-y-4">
        {NAV_GROUPS.map((group, gIdx) => (
          <div key={group.label || `group-${gIdx}`} className="space-y-0.5">
            {group.label && (
              <p className="px-3 pb-1 text-[10px] font-semibold uppercase tracking-wider text-[#666666]">
                {group.label}
              </p>
            )}
            {group.items.map((item) => {
              const Icon = item.icon;
              const active = activeModule === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setActiveModule(item.id);
                    setMobileNavOpen(false);
                  }}
                  aria-current={active ? 'page' : undefined}
                  className={`w-full flex items-center gap-3 px-3 py-2 text-sm rounded-md transition-colors whitespace-nowrap ${
                    active
                      ? 'bg-[#FECD04] text-[#0A0A0A] font-semibold'
                      : 'text-[#C4C4C4] hover:bg-[#171717] hover:text-white font-medium'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </div>
        ))}
      </nav>

      <div className="p-4 border-t border-[#1F1F1F] space-y-3">
        <div className="flex items-center gap-3 min-w-0">
          {user.photoURL ? (
            <img
              src={user.photoURL}
              alt={user.displayName || 'Signed in user'}
              referrerPolicy="no-referrer"
              className="w-8 h-8 rounded-full object-cover shrink-0 border border-[#333333]"
            />
          ) : (
            <div className="w-8 h-8 rounded-full bg-[#FECD04] text-[#0A0A0A] text-xs font-bold flex items-center justify-center shrink-0">
              {(user.displayName || user.email || 'A').slice(0, 1).toUpperCase()}
            </div>
          )}
          <div className="min-w-0">
            <p className="text-xs font-semibold text-white truncate">
              {user.displayName || 'Agency Member'}
            </p>
            <p className="text-[11px] text-[#9A9A9A] truncate">{user.email}</p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => void handleLogout()}
          className="w-full flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium text-[#D4D4D4] hover:text-white bg-[#111111] border border-[#2A2A2A] hover:bg-[#1C1C1C] rounded-md transition-colors"
        >
          <LogOut className="w-3.5 h-3.5" />
          Sign out
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#F7F7F5] flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-60 shrink-0 bg-black border-r border-[#1F1F1F] h-screen sticky top-0">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {mobileNavOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-[#0A0A0A]/55"
            onClick={() => setMobileNavOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative w-64 max-w-[80vw] bg-black h-full border-r border-[#1F1F1F]">
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="h-16 bg-white border-b border-[#E5E5E2] px-4 lg:px-8 flex items-center justify-between gap-4 sticky top-0 z-30">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              aria-label="Open navigation menu"
              className="lg:hidden p-2 -ml-2 text-[#525252] hover:text-[#0A0A0A]"
            >
              <Menu className="w-5 h-5" />
            </button>
            <AksharLogo variant="mark-light" className="lg:hidden w-6 h-6" />
            <p className="text-sm text-[#666666] truncate">
              <span className="hidden sm:inline">Akshar Digital / </span>
              <span className="font-semibold text-[#0A0A0A]">{MODULE_TITLES[activeModule]}</span>
            </p>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <label htmlFor="header-unit-select" className="sr-only">
              Filter business unit
            </label>
            <select
              id="header-unit-select"
              value={selectedUnit}
              onChange={(e) => setSelectedUnit(e.target.value as 'ALL' | BusinessUnit)}
              className="px-2.5 py-2 text-xs font-mono font-semibold text-[#0A0A0A] bg-[#F7F7F5] border border-[#E5E5E2] rounded-md focus:outline-none focus:ring-2 focus:ring-[#FECD04]/45"
            >
              <option value="ALL">All Units</option>
              <option value="ADCA">ADCA</option>
              <option value="SB">SB</option>
              <option value="SBS">SBS</option>
            </select>
            <button
              type="button"
              onClick={handleCreateInstantMeetRequest}
              className="px-3.5 py-2 text-xs font-semibold text-[#0A0A0A] bg-[#FECD04] hover:bg-[#E5B800] rounded-md transition-colors whitespace-nowrap shrink-0"
            >
              Quick Meet
            </button>
          </div>
        </header>

        <main className="flex-1 px-4 sm:px-6 lg:px-8 py-6 lg:py-8 max-w-[1440px] w-full mx-auto">
          {activeModule === 'my-day' && (
            <MyDayView
              userName={user.displayName || 'Team'}
              leads={leads}
              orders={orders}
              clients={clients}
              projects={projects}
              invoices={invoices}
              expenses={expenses}
              teamMembers={teamMembers}
              approvals={approvals}
              tasks={tasks}
              workflows={workflows}
              meetings={meetings}
              meetingsLoading={meetingsLoading}
              meetingsError={meetingsError}
              selectedUnit={selectedUnit}
              onSelectUnit={setSelectedUnit}
              onLoadSheetSample={handleLoadSheetSample}
              onRefreshMeetings={() => void refreshCalendar()}
              onCreateInstantMeet={handleCreateInstantMeetRequest}
              onCreateTask={async (data) => {
                await createTask(user.uid, data);
                showToast('Task added.');
              }}
              onToggleTaskDone={async (task) => {
                await updateTaskStatus(task.id, task.status === 'done' ? 'todo' : 'done');
              }}
              onDeleteTask={(task) =>
                setConfirmDialog({
                  title: `Delete "${task.title}"?`,
                  description: 'Removes this task from My Day.',
                  confirmLabel: 'Delete task',
                  destructive: true,
                  onConfirm: () =>
                    runConfirmAction(async () => {
                      await deleteTask(task.id);
                      showToast('Task deleted.');
                    }),
                })
              }
              onNavigate={setActiveModule}
              onReconnect={() => void handleLogin()}
            />
          )}

          {activeModule === 'crm' && (
            <CrmModule
              leads={leads}
              teamMembers={teamMembers}
              defaultOwnerName={user.displayName || user.email || ''}
              onCreateLead={handleCreateLead}
              onUpdateLead={async (id, data) => {
                await updateLead(id, data);
                if (data.recordType === 'opportunity' && data.convertedAt) {
                  showToast('Lead converted to Opportunity.');
                } else if (data.activities) {
                  showToast('Activity updated.');
                } else {
                  showToast('CRM record updated.');
                }
              }}
              onMoveStage={handleMoveStage}
              onDeleteLead={handleDeleteLeadRequest}
              onCreateQuoteForLead={(lead) => {
                setPrefillQuoteLead(lead);
                setActiveModule('sales');
              }}
              onScheduleMeetForLead={(lead) => {
                setPrefillMeetLead(lead);
                setActiveModule('meetings');
              }}
              onAddClientForLead={(lead) => {
                setPrefillClientLead(lead);
                setActiveModule('clients');
              }}
              onStartProjectForLead={(lead) => {
                setPrefillProject({
                  name: lead.title,
                  clientName: lead.company,
                  serviceType: lead.serviceType,
                  budget: lead.expectedRevenue,
                  notes: lead.notes,
                });
                setActiveModule('projects');
              }}
            />
          )}

          {activeModule === 'sales' && (
            <SalesModule
              orders={orders}
              leads={leads}
              prefillLead={prefillQuoteLead}
              onClearPrefill={() => setPrefillQuoteLead(null)}
              onCreateOrder={handleCreateOrder}
              onUpdateStatus={handleUpdateOrderStatus}
              onExportToDrive={handleExportOrderToDrive}
              onDeleteOrder={handleDeleteOrderRequest}
              onCreateInvoiceForOrder={(order) => {
                setPrefillInvoiceOrder(order);
                setActiveModule('finance');
              }}
              onStartProjectForOrder={(order) => {
                setPrefillProject({
                  name: `${order.clientName} Delivery (${order.orderNumber})`,
                  clientName: order.clientName,
                  orderId: order.id,
                  budget: order.total,
                  notes: order.notes,
                });
                setActiveModule('projects');
              }}
            />
          )}

          {activeModule === 'clients' && (
            <ClientsModule
              clients={clients}
              leads={leads}
              projects={projects}
              invoices={invoices}
              prefillLead={prefillClientLead}
              onClearPrefill={() => setPrefillClientLead(null)}
              onCreateClient={async (data) => {
                await createClient(user.uid, data);
                showToast('Client added.');
              }}
              onUpdateClient={async (id, data) => {
                await updateClient(id, data);
                showToast('Client updated.');
              }}
              onDeleteClient={(client) =>
                setConfirmDialog({
                  title: `Delete "${client.name}"?`,
                  description: 'Removes this client account from your directory.',
                  confirmLabel: 'Delete client',
                  destructive: true,
                  onConfirm: () =>
                    runConfirmAction(async () => {
                      await deleteClient(client.id);
                      showToast('Client deleted.');
                    }),
                })
              }
              onCreateProjectForClient={(client) => {
                setPrefillProject({
                  name: `${client.name} Campaign`,
                  clientName: client.name,
                  clientId: client.id,
                });
                setActiveModule('projects');
              }}
            />
          )}

          {activeModule === 'projects' && (
            <ProjectsModule
              projects={projects}
              clients={clients}
              orders={orders}
              teamMembers={teamMembers}
              prefill={prefillProject}
              onClearPrefill={() => setPrefillProject(null)}
              onCreateProject={async (data) => {
                await createProject(user.uid, data);
                showToast('Project created.');
              }}
              onUpdateProject={async (id, data) => {
                await updateProject(id, data);
                showToast('Project updated.');
              }}
              onUpdateStatus={async (project, status) => {
                await updateProjectStatus(project.id, status);
                showToast(`${project.name} moved to ${status.replace('_', ' ')}.`);
              }}
              onDeleteProject={(project) =>
                setConfirmDialog({
                  title: `Delete "${project.name}"?`,
                  description: `Removes the project for ${project.clientName}.`,
                  confirmLabel: 'Delete project',
                  destructive: true,
                  onConfirm: () =>
                    runConfirmAction(async () => {
                      await deleteProject(project.id);
                      showToast('Project deleted.');
                    }),
                })
              }
            />
          )}

          {activeModule === 'approvals' && (
            <ApprovalsModule
              approvals={approvals}
              defaultUnit={selectedUnit === 'ALL' ? 'ADCA' : selectedUnit}
              onCreateApproval={async (data) => {
                await createApproval(user.uid, data);
                showToast('Approval request created.');
              }}
              onUpdateApproval={async (id, data) => {
                await updateApproval(id, data);
                showToast('Approval request updated.');
              }}
              onUpdateStatus={async (item, status) => {
                await updateApprovalStatus(item.id, status);
                showToast(`${item.title} marked as ${status.replace('_', ' ')}.`);
              }}
              onDeleteApproval={(item) =>
                setConfirmDialog({
                  title: `Delete "${item.title}"?`,
                  description: `Removes this ${item.businessUnit} approval item permanently.`,
                  confirmLabel: 'Delete approval',
                  destructive: true,
                  onConfirm: () =>
                    runConfirmAction(async () => {
                      await deleteApproval(item.id);
                      showToast('Approval deleted.');
                    }),
                })
              }
            />
          )}

          {activeModule === 'finance' && (
            <FinanceModule
              invoices={invoices}
              expenses={expenses}
              orders={orders}
              prefillOrder={prefillInvoiceOrder}
              onClearPrefill={() => setPrefillInvoiceOrder(null)}
              onCreateInvoice={async (data) => {
                await createInvoice(user.uid, data);
                showToast(`Invoice ${data.invoiceNumber} created.`);
              }}
              onUpdateInvoiceStatus={async (inv, status) => {
                await updateInvoiceStatus(inv.id, status);
                showToast(`${inv.invoiceNumber} marked as ${status}.`);
              }}
              onRecordPayment={async (inv, nextPaid, nextStatus) => {
                await recordInvoicePayment(inv.id, nextPaid, nextStatus);
                showToast(`Payment recorded on ${inv.invoiceNumber}.`);
              }}
              onExportInvoiceToDrive={handleExportInvoiceToDrive}
              onDeleteInvoice={(inv) =>
                setConfirmDialog({
                  title: `Delete ${inv.invoiceNumber}?`,
                  description: `Removes the invoice for ${inv.clientName}.`,
                  confirmLabel: 'Delete invoice',
                  destructive: true,
                  onConfirm: () =>
                    runConfirmAction(async () => {
                      await deleteInvoice(inv.id);
                      showToast('Invoice deleted.');
                    }),
                })
              }
              onCreateExpense={async (data) => {
                await createExpense(user.uid, data);
                showToast('Expense logged.');
              }}
              onUpdateExpenseStatus={async (exp, status) => {
                await updateExpenseStatus(exp.id, status);
                showToast(`Expense marked as ${status}.`);
              }}
              onDeleteExpense={(exp) =>
                setConfirmDialog({
                  title: `Delete "${exp.title}"?`,
                  description: 'Removes this expense entry permanently.',
                  confirmLabel: 'Delete expense',
                  destructive: true,
                  onConfirm: () =>
                    runConfirmAction(async () => {
                      await deleteExpense(exp.id);
                      showToast('Expense deleted.');
                    }),
                })
              }
            />
          )}

          {activeModule === 'team' && (
            <TeamModule
              members={teamMembers}
              projects={projects}
              tasks={tasks}
              approvals={approvals}
              onCreateMember={async (data) => {
                await createTeamMember(user.uid, data);
                showToast('Team member added.');
              }}
              onUpdateMember={async (id, data) => {
                await updateTeamMember(id, data);
                showToast('Team member updated.');
              }}
              onToggleActive={async (member) => {
                await toggleTeamMemberActive(member.id, !member.active);
                showToast(member.active ? `${member.name} set inactive.` : `${member.name} reactivated.`);
              }}
              onDeleteMember={(member) =>
                setConfirmDialog({
                  title: `Remove ${member.name}?`,
                  description: 'Removes this member from your agency roster.',
                  confirmLabel: 'Remove member',
                  destructive: true,
                  onConfirm: () =>
                    runConfirmAction(async () => {
                      await deleteTeamMember(member.id);
                      showToast('Team member removed.');
                    }),
                })
              }
            />
          )}

          {activeModule === 'workflows' && (
            <WorkflowModule
              workflows={workflows}
              logs={workflowLogs}
              onCreateWorkflow={async (data) => {
                await createWorkflowRule(user.uid, data);
                showToast('Workflow rule saved.');
              }}
              onToggleWorkflow={async (wf) => {
                await toggleWorkflowRule(wf.id, !wf.enabled);
                showToast(wf.enabled ? 'Rule paused.' : 'Rule enabled.');
              }}
              onDeleteWorkflow={(wf) =>
                setConfirmDialog({
                  title: `Delete "${wf.name}"?`,
                  description: 'Stops this automation rule from running on future events.',
                  confirmLabel: 'Delete rule',
                  destructive: true,
                  onConfirm: () =>
                    runConfirmAction(async () => {
                      await deleteWorkflowRule(wf.id);
                      showToast('Workflow rule deleted.');
                    }),
                })
              }
              onInstallStarters={handleInstallStarterWorkflows}
            />
          )}

          {activeModule === 'messages' && (
            <MessagesModule
              gmailMessages={gmailMessages}
              gmailLoading={gmailLoading}
              gmailError={gmailError}
              onRefreshGmail={(q) => void refreshGmail(q)}
              onSendEmailRequest={handleSendEmailRequest}
              chatterMessages={chatterMessages}
              onPostChatter={handlePostChatter}
              onReconnect={() => void handleLogin()}
            />
          )}

          {activeModule === 'meetings' && (
            <MeetingsModule
              meetings={meetings}
              loading={meetingsLoading}
              error={meetingsError}
              lastMeetSpace={lastMeetSpace}
              prefillLead={prefillMeetLead}
              onClearPrefill={() => setPrefillMeetLead(null)}
              onRefresh={() => void refreshCalendar()}
              onCreateInstantMeet={handleCreateInstantMeetRequest}
              onScheduleMeetingRequest={handleScheduleMeetingRequest}
              onDeleteMeetingRequest={handleDeleteMeetingRequest}
              onReconnect={() => void handleLogin()}
            />
          )}

          {activeModule === 'workspace' && (
            <WorkspaceHubModule
              files={driveFiles}
              loading={driveLoading}
              error={driveError}
              onRefresh={(search, mime) => void refreshDrive(search, mime)}
              onCreateBriefRequest={handleCreateDriveDocRequest}
              onReconnect={() => void handleLogin()}
            />
          )}
        </main>
      </div>

      {/* Toast Feedback */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className={`fixed bottom-5 right-5 z-50 px-4 py-3 text-sm rounded-md border ${
            toast.tone === 'error'
              ? 'bg-[#FEF2F2] border-[#FECACA] text-[#B91C1C]'
              : 'bg-[#14161A] border-[#14161A] text-white'
          }`}
        >
          {toast.text}
        </div>
      )}

      <ConfirmModal
        dialog={confirmDialog}
        busy={confirmBusy}
        onClose={() => setConfirmDialog(null)}
      />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <WorkspaceApp />
    </ErrorBoundary>
  );
}
