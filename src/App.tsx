import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  BarChart3,
  Building2,
  CheckSquare,
  Download,
  FileText,
  FolderKanban,
  LayoutDashboard,
  ListTodo,
  LogOut,
  Menu,
  Pause,
  ReceiptIndianRupee,
  ScrollText,
  Search,
  Settings,
  ShieldCheck,
  Sun,
  Target,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import { ErrorBoundary } from './components/ErrorBoundary';
import { ConfirmModal, type ConfirmDialogState } from './components/ConfirmModal';
import { SignedOutLanding } from './components/SignedOutLanding';
import { MyDayModule } from './components/MyDayModule';
import { ErpDashboardView } from './components/ErpDashboardView';
import { CrmOverview } from './components/CrmOverview';
import { CrmModule, type AssignableUserOption } from './components/CrmModule';
import { CrmOdooSuiteBar, type CrmSuiteTab } from './components/CrmOdooSuiteBar';
import { CrmActivitiesView } from './components/CrmActivitiesView';
import { ClientsModule } from './components/ClientsModule';
import { ProposalsModule } from './components/ProposalsModule';
import { ClientPortalView } from './components/ClientPortalView';
import { ProjectsModule } from './components/ProjectsModule';
import { TasksModule } from './components/TasksModule';
import { WorkforceModule } from './components/WorkforceModule';
import { FinanceModule } from './components/FinanceModule';
import { AuditLogsView, ErpSettingsView, GlobalSearchModal } from './components/ErpSystemViews';
import { LiveNotificationStack, NotificationBellPopover } from './components/NotificationPopout';
import { LoadingScreen } from './components/LoadingScreen';
import { LanguageSelector, useLanguage } from './lib/i18n';
import {
  cloneDefaultActivityConfig,
  sanitizeActivityConfig,
  type CrmActivityConfig,
} from './lib/activityConfig';
import { cloneDefaultLostReasons, sanitizeLostReasons } from './lib/odooSuite';
import { loadWorkspaceSetting, saveWorkspaceSetting } from './lib/workspaceSettings';
import {
  appendAuditEntry,
  applyProofRevisionRequest,
  canRoleAccessSection,
  DEFAULT_ERP_INTEGRATIONS,
  getErpRoleMeta,
  inferErpRoleForUser,
  sanitizeAuditLog,
  sanitizeClientContracts,
  sanitizeCreativeProofs,
  sanitizeErpIntegrations,
  sanitizeRetainerPlans,
  type ClientContract,
  type CreativeProof,
  type ErpAuditEntry,
  type ErpIntegrationConfig,
  type ErpRoleId,
  type ErpSectionId,
  type RetainerPlan,
} from './lib/erpCore';
import {
  emailSignIn,
  emailSignUp,
  formatAuthError,
  initAuth,
  logout,
  sendResetEmail,
  testConnection,
} from './lib/firebase';
import {
  batchMoveLeadsStage,
  createApproval,
  createAttendanceRecord,
  createClient,
  createCrmHistoryEntry,
  createExpense,
  createHrDocument,
  createInvoice,
  createLead,
  createLeadActivity,
  createLeaveRequest,
  createNotification,
  createPayrollRecord,
  createProject,
  createSalesOrder,
  createTask,
  createTeamMember,
  createTimesheetEntry,
  deleteApproval,
  deleteClient,
  deleteExpense,
  deleteHrDocument,
  deleteInvoice,
  deleteLead,
  deleteLeadActivity,
  deleteNotificationsBatch,
  deleteProject,
  deleteSalesOrder,
  deleteTask,
  deleteTeamMember,
  fetchCollectionOnce,
  fetchDirectoryOnce,
  fetchOwnerOrSharedFieldsOnce,
  fetchOwnerOrSharedOnce,
  moveLeadStage,
  subscribeDirectory,
  subscribeOwnerOrShared,
  subscribeOwnTeamMembers,
  syncUserToWorkforce,
  updateApprovalStatus,
  updateAttendanceRecord,
  updateClient,
  updateExpenseStatus,
  updateInvoiceStatus,
  updateLead,
  updateLeadActivity,
  updateLeaveStatus,
  updatePayrollStatus,
  updateProject,
  updateSalesOrderStatus,
  updateTask,
  updateTaskStatus,
  updateTeamMember,
  updateTimesheetEntry,
} from './lib/firestoreService';
import {
  buildShiftBreakEndPatch,
  buildShiftBreakStartPatch,
  buildShiftCheckOutPatch,
  findTodayAttendanceForUser,
  formatCompactDuration,
  formatLocalTimeHHMM,
  getTodayShiftSessions,
  isShiftOnBreak,
  summarizeDailyAttendanceFromSessions,
} from './lib/attendance';
import {
  buildLeadRepairFields,
  buildLeadsCsv,
  calculateLeadTimerStartPayload,
  calculateLeadTimerStopPayload,
  calculateTaskCheckOutPayload,
  canAutoDeleteNotification,
  detectIncomingNotifications,
  filterOwnedOrSharedRecords,
  formatCurrency,
  formatDurationSeconds,
  formatUserFacingFirestoreError,
  generateNextInvoiceNumber,
  getActivityElapsedSeconds,
  getAutoDeletableReadNotifications,
  getLeadElapsedSeconds,
  getLeadRecordType,
  getLocalDateIso,
  getReadableNotificationsForDelete,
  isCrmAdminSyncedForCaller,
  isFirestoreQuotaError,
  isTaskCheckedIn,
  isTeamMemberVisibleToCaller,
  PRIMARY_ADMIN_EMAIL,
  resolveUserPermissions,
  selectBestTeamMemberForUser,
  STAGE_LABELS,
} from './lib/domain';
import type {
  AgencyTask,
  AppNotification,
  ApprovalItem,
  ApprovalStatus,
  AttendanceRecord,
  BusinessUnit,
  Client,
  CrmHistoryEntry,
  CustomActivityStatus,
  Expense,
  ExpenseStatus,
  HrDocument,
  Invoice,
  InvoiceStatus,
  Lead,
  LeadActivityItem,
  LeadStage,
  LeaveRequest,
  LeaveStatus,
  PayrollRecord,
  PayrollStatus,
  Project,
  SalesOrder,
  SalesOrderStatus,
  TaskStatus,
  TeamMember,
  TimesheetEntry,
  WorkMode,
  WorkspaceUser,
} from './types/crm';

interface NavItemDef {
  id: ErpSectionId;
  label: string;
  icon: typeof Users;
}

interface NavGroupDef {
  label: string;
  items: NavItemDef[];
}

const NAV_GROUPS: NavGroupDef[] = [
  {
    label: 'Home',
    items: [
      { id: 'my_day', label: 'My Day', icon: Sun },
      { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
    ],
  },
  {
    label: 'CRM & Clients',
    items: [
      { id: 'crm_overview', label: 'CRM Overview', icon: BarChart3 },
      { id: 'leads', label: 'Leads', icon: Users },
      { id: 'opportunities', label: 'Opportunities', icon: Target },
      { id: 'activities', label: 'Activities', icon: CheckSquare },
      { id: 'clients', label: 'Accounts', icon: Building2 },
      { id: 'proposals', label: 'Proposals & Quotes', icon: FileText },
      { id: 'client_portal', label: 'Client Portal', icon: UserCheck },
    ],
  },
  {
    label: 'Production',
    items: [
      { id: 'projects', label: 'Projects', icon: FolderKanban },
      { id: 'tasks', label: 'Tasks', icon: ListTodo },
    ],
  },
  {
    label: 'Resource & HR',
    items: [{ id: 'workforce', label: 'Team, HR & Payroll', icon: Users }],
  },
  {
    label: 'Finance & Billing',
    items: [{ id: 'finance', label: 'Finance & GST', icon: ReceiptIndianRupee }],
  },
  {
    label: 'System',
    items: [
      { id: 'audit_logs', label: 'Audit Logs', icon: ScrollText },
      { id: 'settings', label: 'Settings & API', icon: Settings },
    ],
  },
];

const SECTION_TITLE_MAP: Record<ErpSectionId, string> = {
  my_day: 'My Day',
  dashboard: 'Executive Dashboard',
  crm_overview: 'CRM Overview',
  leads: 'Leads',
  opportunities: 'Opportunities',
  activities: 'Activities',
  clients: 'Accounts',
  proposals: 'Proposals & Quotes',
  client_portal: 'Client Portal',
  projects: 'Projects',
  tasks: 'Tasks',
  workforce: 'Team, HR & Payroll',
  finance: 'Finance & GST',
  audit_logs: 'Audit Logs',
  settings: 'Settings & API',
};

function AksharErpApp() {
  const { t } = useLanguage();
  const [isCheckingAuth, setIsCheckingAuth] = useState(true);
  const [needsAuth, setNeedsAuth] = useState(true);
  const [user, setUser] = useState<User | null>(null);
  const [isLoggingIn, setIsLoggingIn] = useState(false);
  const [authNotice, setAuthNotice] = useState<string | null>(null);
  const [authSuccess, setAuthSuccess] = useState<string | null>(null);

  const [activeSection, setActiveSection] = useState<ErpSectionId>('my_day');
  const [crmSuiteTab, setCrmSuiteTab] = useState<CrmSuiteTab>('workspace');
  const [selectedUnit, setSelectedUnit] = useState<'ALL' | BusinessUnit>('ALL');
  const [autoOpenCreate, setAutoOpenCreate] = useState<'lead' | 'opportunity' | null>(null);
  const [focusLeadId, setFocusLeadId] = useState<string | null>(null);
  const [focusProjectId, setFocusProjectId] = useState<string | null>(null);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [previewRole, setPreviewRole] = useState<ErpRoleId | null>(null);

  const [toast, setToast] = useState<{ text: string; tone: 'info' | 'error' } | null>(null);
  const [livePopouts, setLivePopouts] = useState<AppNotification[]>([]);
  const [confirmDialog, setConfirmDialog] = useState<ConfirmDialogState | null>(null);
  const [confirmBusy, setConfirmBusy] = useState(false);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [quotaExceeded, setQuotaExceeded] = useState(false);

  // Core Firestore collections
  const [leads, setLeads] = useState<Lead[]>([]);
  const [leadActivities, setLeadActivities] = useState<LeadActivityItem[]>([]);
  const [crmHistory, setCrmHistory] = useState<CrmHistoryEntry[]>([]);
  const [clients, setClients] = useState<Client[]>([]);
  const [salesOrders, setSalesOrders] = useState<SalesOrder[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);
  const [tasks, setTasks] = useState<AgencyTask[]>([]);
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [approvals, setApprovals] = useState<ApprovalItem[]>([]);
  const [attendance, setAttendance] = useState<AttendanceRecord[]>([]);
  const [leaveRequests, setLeaveRequests] = useState<LeaveRequest[]>([]);
  const [timesheets, setTimesheets] = useState<TimesheetEntry[]>([]);
  const [payrollRecords, setPayrollRecords] = useState<PayrollRecord[]>([]);
  const [hrDocuments, setHrDocuments] = useState<HrDocument[]>([]);
  const [personalNotifications, setPersonalNotifications] = useState<AppNotification[]>([]);
  const [users, setUsers] = useState<WorkspaceUser[]>([]);
  const [teamMembers, setTeamMembers] = useState<TeamMember[]>([]);

  // Workspace Settings
  const [activityConfig, setActivityConfig] = useState<CrmActivityConfig>(() =>
    cloneDefaultActivityConfig()
  );
  const [activityConfigSaving, setActivityConfigSaving] = useState(false);
  const [lostReasons, setLostReasons] = useState<string[]>(() => cloneDefaultLostReasons());
  const [lostReasonsSaving, setLostReasonsSaving] = useState(false);
  const [settingsCrmTab, setSettingsCrmTab] = useState<'titles' | 'types' | 'lost_reasons'>('titles');
  const [proofs, setProofs] = useState<CreativeProof[]>([]);
  const [contracts, setContracts] = useState<ClientContract[]>([]);
  const [retainers, setRetainers] = useState<RetainerPlan[]>([]);
  const [erpAuditLog, setErpAuditLog] = useState<ErpAuditEntry[]>([]);
  const [integrations, setIntegrations] = useState<ErpIntegrationConfig>(() => ({
    ...DEFAULT_ERP_INTEGRATIONS,
  }));

  const loadedLazyKeysRef = useRef<Set<string>>(new Set());
  const quotaNotifiedRef = useRef(false);
  const activityTimerBusyRef = useRef<Set<string>>(new Set());
  const leadTimerBusyRef = useRef<Set<string>>(new Set());
  const taskTimerBusyRef = useRef<Set<string>>(new Set());
  const personalSeenIdsRef = useRef<Set<string>>(new Set());
  const personalInitRef = useRef(false);
  const popoutTimersRef = useRef<Map<string, number>>(new Map());
  const inFlightDeleteNotifIdsRef = useRef<Set<string>>(new Set());
  const deletedNotifIdsRef = useRef<Set<string>>(new Set());
  const autoDeletePopoutByIdRef = useRef<(id: string) => void>(() => {});

  const showToast = useCallback((text: string, tone: 'info' | 'error' = 'info') => {
    setToast({ text, tone });
    window.setTimeout(() => {
      setToast((curr) => (curr?.text === text ? null : curr));
    }, 4000);
  }, []);

  const handleSyncError = useCallback(
    (err: unknown) => {
      if (isFirestoreQuotaError(err)) {
        setQuotaExceeded(true);
        if (!quotaNotifiedRef.current) {
          quotaNotifiedRef.current = true;
          showToast(
            'Daily database read limit reached. Showing cached data until quota resets.',
            'error'
          );
        }
        return;
      }
      const msg = err instanceof Error ? err.message : String(err);
      showToast(`Data sync issue: ${msg.slice(0, 120)}`, 'error');
    },
    [showToast]
  );

  // Cmd+K / Ctrl+K Global Search shortcut
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOpen((prev) => !prev);
      } else if (e.key === 'Escape') {
        setSearchOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const dismissPopout = useCallback((id: string) => {
    const timer = popoutTimersRef.current.get(id);
    if (timer) {
      window.clearTimeout(timer);
      popoutTimersRef.current.delete(id);
    }
    setLivePopouts((prev) => prev.filter((item) => item.id !== id));
    autoDeletePopoutByIdRef.current(id);
  }, []);

  const enqueuePopouts = useCallback(
    (incoming: AppNotification[]) => {
      if (incoming.length === 0) return;
      setLivePopouts((prev) => {
        const map = new Map<string, AppNotification>();
        for (const item of incoming) map.set(item.id, item);
        for (const item of prev) {
          if (!map.has(item.id)) map.set(item.id, item);
        }
        return Array.from(map.values()).slice(0, 3);
      });
      for (const item of incoming) {
        const existingTimer = popoutTimersRef.current.get(item.id);
        if (existingTimer) window.clearTimeout(existingTimer);
        const timer = window.setTimeout(() => {
          dismissPopout(item.id);
        }, 6500);
        popoutTimersRef.current.set(item.id, timer);
      }
    },
    [dismissPopout]
  );

  useEffect(() => {
    const timers = popoutTimersRef.current;
    return () => {
      for (const timer of timers.values()) window.clearTimeout(timer);
      timers.clear();
    };
  }, []);

  useEffect(() => {
    void testConnection();
    const unsubscribe = initAuth(
      (signedInUser) => {
        setUser(signedInUser);
        setNeedsAuth(false);
        setIsCheckingAuth(false);
        void syncUserToWorkforce(signedInUser);
      },
      () => {
        setUser(null);
        setNeedsAuth(true);
        setIsCheckingAuth(false);
        loadedLazyKeysRef.current.clear();
        setQuotaExceeded(false);
        quotaNotifiedRef.current = false;
        setUsers([]);
        setTeamMembers([]);
        setLeads([]);
        setLeadActivities([]);
        setCrmHistory([]);
        setClients([]);
        setSalesOrders([]);
        setProjects([]);
        setTasks([]);
        setInvoices([]);
        setExpenses([]);
        setApprovals([]);
        setAttendance([]);
        setLeaveRequests([]);
        setTimesheets([]);
        setPayrollRecords([]);
        setHrDocuments([]);
        setPersonalNotifications([]);
        setProofs([]);
        setContracts([]);
        setRetainers([]);
        setErpAuditLog([]);
        setIntegrations({ ...DEFAULT_ERP_INTEGRATIONS });
        setPreviewRole(null);
        inFlightDeleteNotifIdsRef.current.clear();
        deletedNotifIdsRef.current.clear();
      }
    );
    return unsubscribe;
  }, []);

  const currentUserName = user?.displayName || user?.email?.split('@')[0] || 'Agency Member';
  const currentUserEmail = (user?.email || '').trim().toLowerCase();

  const currentUserDoc = useMemo(
    () => (user?.uid ? users.find((u) => u.uid === user.uid) || null : null),
    [users, user?.uid]
  );

  const linkedMember = useMemo(
    () =>
      user?.uid
        ? selectBestTeamMemberForUser(
            teamMembers,
            user.uid,
            currentUserEmail,
            currentUserDoc?.memberId
          )
        : null,
    [teamMembers, user?.uid, currentUserEmail, currentUserDoc?.memberId]
  );

  const userPermissions = useMemo(
    () => resolveUserPermissions(linkedMember),
    [linkedMember]
  );

  const isPrimaryAdmin = currentUserEmail === PRIMARY_ADMIN_EMAIL;

  const isCrmAdmin = useMemo(
    () =>
      isPrimaryAdmin ||
      isCrmAdminSyncedForCaller({
        userEmail: currentUserEmail,
        userUid: user?.uid || '',
        userMemberId: currentUserDoc?.memberId,
        members: teamMembers,
      }),
    [isPrimaryAdmin, currentUserEmail, user?.uid, currentUserDoc?.memberId, teamMembers]
  );

  // 7-Role RBAC resolution with live preview switcher for Super Admin
  const actualRole = useMemo<ErpRoleId>(
    () => inferErpRoleForUser({ isPrimaryAdmin: isPrimaryAdmin || isCrmAdmin, member: linkedMember }),
    [isPrimaryAdmin, isCrmAdmin, linkedMember]
  );
  const effectiveRole: ErpRoleId = (isPrimaryAdmin || isCrmAdmin) && previewRole ? previewRole : actualRole;
  const effectiveRoleMeta = useMemo(() => getErpRoleMeta(effectiveRole), [effectiveRole]);

  // Ensure activeSection stays within effectiveRole permissions when previewing roles
  useEffect(() => {
    if (!canRoleAccessSection(effectiveRole, activeSection)) {
      const firstAllowed = effectiveRoleMeta.allowedSections[0] ?? 'crm_overview';
      setActiveSection(firstAllowed);
    }
  }, [effectiveRole, effectiveRoleMeta, activeSection]);

  const appendErpAudit = useCallback(
    (module: ErpAuditEntry['module'], action: string, summary: string) => {
      if (!user?.uid) return;
      setErpAuditLog((prev) => {
        const next = appendAuditEntry(prev, {
          module,
          action,
          summary,
          actorName: linkedMember?.name || currentUserName,
          actorRole: actualRole,
        });
        void saveWorkspaceSetting('erp_audit_log', next, user.uid).catch(() => {});
        return next;
      });
    },
    [user?.uid, linkedMember?.name, currentUserName, actualRole]
  );

  // Core live subscriptions: directory, notifications, leads, leadActivities
  useEffect(() => {
    if (needsAuth || !user?.uid) return;
    const uid = user.uid;

    const unsubs = [
      subscribeDirectory<WorkspaceUser>('users', setUsers, handleSyncError, 60),
      isCrmAdmin
        ? subscribeDirectory<TeamMember>('teamMembers', setTeamMembers, handleSyncError, 80)
        : subscribeOwnTeamMembers(
            uid,
            currentUserEmail,
            (items) =>
              setTeamMembers(
                items.filter((m) =>
                  isTeamMemberVisibleToCaller(m, {
                    uid,
                    email: currentUserEmail,
                    isAdmin: false,
                  })
                )
              ),
            handleSyncError,
            15
          ),
      subscribeOwnerOrShared<AppNotification>(
        'notifications',
        uid,
        'recipientUid',
        (items) => {
          setPersonalNotifications(items);
          const recipientItems = items.filter(
            (n) => n.recipientUid === uid && n.category !== 'admin_event'
          );
          const { incoming, nextSeenIds } = detectIncomingNotifications(
            recipientItems,
            personalSeenIdsRef.current,
            !personalInitRef.current,
            3
          );
          personalSeenIdsRef.current = nextSeenIds;
          personalInitRef.current = true;
          enqueuePopouts(incoming);
        },
        handleSyncError,
        40
      ),
    ];

    return () => {
      for (const unsub of unsubs) unsub();
      personalInitRef.current = false;
      personalSeenIdsRef.current = new Set();
    };
  }, [needsAuth, user?.uid, currentUserEmail, isCrmAdmin, handleSyncError, enqueuePopouts]);

  useEffect(() => {
    if (needsAuth || !user?.uid) return;
    const uid = user.uid;

    const unsubs = isCrmAdmin
      ? [
          subscribeDirectory<Lead>('leads', setLeads, handleSyncError, 120),
          subscribeDirectory<LeadActivityItem>('leadActivities', setLeadActivities, handleSyncError, 120),
        ]
      : [
          subscribeOwnerOrShared<Lead>(
            'leads',
            uid,
            'assignedToUid',
            (items) =>
              setLeads(
                filterOwnedOrSharedRecords(
                  items,
                  { uid, isAdmin: false },
                  (l, id) => l.assignedToUid === id
                )
              ),
            handleSyncError,
            80
          ),
          subscribeOwnerOrShared<LeadActivityItem>(
            'leadActivities',
            uid,
            'assignedToUid',
            (items) =>
              setLeadActivities(
                filterOwnedOrSharedRecords(
                  items,
                  { uid, isAdmin: false },
                  (a, id) => a.assignedToUid === id
                )
              ),
            handleSyncError,
            80
          ),
        ];

    return () => {
      for (const unsub of unsubs) unsub();
    };
  }, [needsAuth, user?.uid, isCrmAdmin, handleSyncError]);

  // One-time load of workspace settings (CRM Activity CRUD + ERP proofs/contracts/retainers/audit/integrations)
  useEffect(() => {
    if (needsAuth || !user?.uid) return;
    let active = true;
    const uid = user.uid;
    void Promise.all([
      loadWorkspaceSetting<CrmActivityConfig>('crm_activity_config', cloneDefaultActivityConfig(), { currentUserUid: uid }),
      loadWorkspaceSetting<string[]>('crm_lost_reasons', cloneDefaultLostReasons(), {
        legacyLocalStorageKey: `akshar_crm_lost_reasons_${uid}`,
        currentUserUid: uid,
      }),
      loadWorkspaceSetting<CreativeProof[]>('erp_creative_proofs', [], { currentUserUid: uid }),
      loadWorkspaceSetting<ClientContract[]>('erp_contracts', [], { currentUserUid: uid }),
      loadWorkspaceSetting<RetainerPlan[]>('erp_retainers', [], { currentUserUid: uid }),
      loadWorkspaceSetting<ErpAuditEntry[]>('erp_audit_log', [], { currentUserUid: uid }),
      loadWorkspaceSetting<ErpIntegrationConfig>('erp_integrations', DEFAULT_ERP_INTEGRATIONS, { currentUserUid: uid }),
    ]).then(([actCfg, reasons, pfs, ctrs, rets, aud, ints]) => {
      if (!active) return;
      setActivityConfig(sanitizeActivityConfig(actCfg));
      setLostReasons(sanitizeLostReasons(reasons));
      setProofs(sanitizeCreativeProofs(pfs));
      setContracts(sanitizeClientContracts(ctrs));
      setRetainers(sanitizeRetainerPlans(rets));
      setErpAuditLog(sanitizeAuditLog(aud));
      setIntegrations(sanitizeErpIntegrations(ints));
    });
    return () => {
      active = false;
    };
  }, [needsAuth, user?.uid]);

  // Quota-conscious session-cached one-time fetches per ERP section
  useEffect(() => {
    if (needsAuth || !user?.uid) return;
    const uid = user.uid;
    const roleTag = isCrmAdmin ? 'admin' : 'user';
    const loaded = loadedLazyKeysRef.current;

    const loadOnce = <T extends { id: string }>(
      suffix: string,
      fetcher: () => Promise<T[]>,
      setter: (rows: T[]) => void
    ) => {
      const key = `${uid}:${roleTag}:${suffix}`;
      if (loaded.has(key)) return;
      loaded.add(key);
      void fetcher()
        .then(setter)
        .catch((err) => {
          loaded.delete(key);
          handleSyncError(err);
        });
    };

    const needsDashboardData = activeSection === 'dashboard' || searchOpen;
    const needsMyDayData = activeSection === 'my_day';
    const needsClientsData =
      needsDashboardData ||
      activeSection === 'clients' ||
      activeSection === 'client_portal' ||
      activeSection === 'projects' ||
      activeSection === 'finance';
    const needsProjectsData =
      needsDashboardData ||
      needsMyDayData ||
      activeSection === 'projects' ||
      activeSection === 'tasks' ||
      activeSection === 'client_portal' ||
      activeSection === 'workforce' ||
      activeSection === 'finance';
    const needsTasksData =
      needsDashboardData ||
      needsMyDayData ||
      activeSection === 'projects' ||
      activeSection === 'tasks';
    const needsOrdersData = activeSection === 'proposals' || searchOpen;
    const needsFinanceData =
      needsDashboardData || activeSection === 'finance' || activeSection === 'client_portal';
    const needsApprovalsData = activeSection === 'projects';
    const needsWorkforceData =
      needsDashboardData ||
      needsMyDayData ||
      activeSection === 'workforce' ||
      activeSection === 'finance';
    const needsCrmHistory =
      activeSection === 'leads' ||
      activeSection === 'opportunities' ||
      activeSection === 'activities' ||
      activeSection === 'audit_logs';

    if (needsCrmHistory) {
      loadOnce(
        'crmHistory',
        () =>
          isCrmAdmin
            ? fetchDirectoryOnce<CrmHistoryEntry>('crmHistory', 80)
            : fetchOwnerOrSharedFieldsOnce<CrmHistoryEntry>(
                'crmHistory',
                uid,
                ['assignedToUid', 'actorUid'],
                40
              ).then((rows) =>
                filterOwnedOrSharedRecords(
                  rows,
                  { uid, isAdmin: false },
                  (h, id) => h.assignedToUid === id || h.actorUid === id
                )
              ),
        setCrmHistory
      );
    }

    if (needsClientsData) {
      loadOnce(
        'clients',
        () =>
          isCrmAdmin
            ? fetchDirectoryOnce<Client>('clients', 80)
            : fetchCollectionOnce<Client>('clients', uid, 60),
        setClients
      );
    }

    if (needsOrdersData) {
      loadOnce(
        'salesOrders',
        () =>
          isCrmAdmin
            ? fetchDirectoryOnce<SalesOrder>('salesOrders', 80)
            : fetchCollectionOnce<SalesOrder>('salesOrders', uid, 60),
        setSalesOrders
      );
    }

    if (needsProjectsData) {
      loadOnce(
        'projects',
        () =>
          isCrmAdmin
            ? fetchDirectoryOnce<Project>('projects', 80)
            : fetchOwnerOrSharedOnce<Project>('projects', uid, 'assignedToUid', 60),
        setProjects
      );
    }

    if (needsTasksData) {
      loadOnce(
        'tasks',
        () =>
          isCrmAdmin
            ? fetchDirectoryOnce<AgencyTask>('tasks', 120)
            : fetchOwnerOrSharedFieldsOnce<AgencyTask>(
                'tasks',
                uid,
                ['assignedToUid', 'checkedInByUid'],
                80
              ),
        setTasks
      );
    }

    if (needsFinanceData) {
      loadOnce(
        'invoices',
        () =>
          isCrmAdmin
            ? fetchDirectoryOnce<Invoice>('invoices', 100)
            : fetchCollectionOnce<Invoice>('invoices', uid, 60),
        setInvoices
      );
      loadOnce(
        'expenses',
        () =>
          isCrmAdmin
            ? fetchDirectoryOnce<Expense>('expenses', 100)
            : fetchCollectionOnce<Expense>('expenses', uid, 60),
        setExpenses
      );
    }

    if (needsApprovalsData) {
      loadOnce(
        'approvals',
        () =>
          isCrmAdmin
            ? fetchDirectoryOnce<ApprovalItem>('approvals', 80)
            : fetchCollectionOnce<ApprovalItem>('approvals', uid, 50),
        setApprovals
      );
    }

    if (needsWorkforceData) {
      loadOnce(
        'timesheets',
        () =>
          isCrmAdmin
            ? fetchDirectoryOnce<TimesheetEntry>('timesheets', 120)
            : fetchOwnerOrSharedOnce<TimesheetEntry>('timesheets', uid, 'userId', 60),
        setTimesheets
      );
      if (needsMyDayData || activeSection === 'workforce') {
        loadOnce(
          'attendance',
          () =>
            isCrmAdmin
              ? fetchDirectoryOnce<AttendanceRecord>('attendance', 100)
              : fetchOwnerOrSharedOnce<AttendanceRecord>('attendance', uid, 'memberUserId', 50),
          setAttendance
        );
      }
      if (activeSection === 'workforce') {
        loadOnce(
          'leaveRequests',
          () =>
            isCrmAdmin
              ? fetchDirectoryOnce<LeaveRequest>('leaveRequests', 80)
              : fetchOwnerOrSharedOnce<LeaveRequest>('leaveRequests', uid, 'memberUserId', 50),
          setLeaveRequests
        );
        loadOnce(
          'payrollRecords',
          () =>
            isCrmAdmin
              ? fetchDirectoryOnce<PayrollRecord>('payrollRecords', 80)
              : fetchOwnerOrSharedOnce<PayrollRecord>('payrollRecords', uid, 'employeeUid', 40),
          setPayrollRecords
        );
        loadOnce(
          'hrDocuments',
          () =>
            isCrmAdmin
              ? fetchDirectoryOnce<HrDocument>('hrDocuments', 80)
              : fetchOwnerOrSharedOnce<HrDocument>('hrDocuments', uid, 'employeeUid', 40),
          setHrDocuments
        );
      }
    }
  }, [needsAuth, user?.uid, isCrmAdmin, activeSection, searchOpen, handleSyncError]);

  const notifications = useMemo(() => {
    const map = new Map<string, AppNotification>();
    const deletedIds = deletedNotifIdsRef.current;
    for (const n of personalNotifications) {
      if (!deletedIds.has(n.id) && n.category !== 'admin_event') map.set(n.id, n);
    }
    return Array.from(map.values());
  }, [personalNotifications]);

  const deleteNotificationsPermanently = useCallback(
    async (items: AppNotification[], options?: { showClearedToast?: boolean }) => {
      if (!user?.uid || quotaExceeded || items.length === 0) return;
      const caller = { uid: user.uid, isCrmAdmin };
      const eligibleIds = Array.from(
        new Set(
          items
            .filter((item) => canAutoDeleteNotification(item, caller))
            .map((item) => item.id)
            .filter(
              (id) =>
                Boolean(id) &&
                !inFlightDeleteNotifIdsRef.current.has(id) &&
                !deletedNotifIdsRef.current.has(id)
            )
        )
      );
      if (eligibleIds.length === 0) return;
      const idSet = new Set(eligibleIds);
      for (const id of eligibleIds) inFlightDeleteNotifIdsRef.current.add(id);

      setPersonalNotifications((prev) => prev.filter((n) => !idSet.has(n.id)));
      setLivePopouts((prev) => prev.filter((n) => !idSet.has(n.id)));

      try {
        await deleteNotificationsBatch(eligibleIds);
        for (const id of eligibleIds) {
          if (deletedNotifIdsRef.current.size >= 500) {
            const oldest = deletedNotifIdsRef.current.values().next().value;
            if (oldest) deletedNotifIdsRef.current.delete(oldest);
          }
          deletedNotifIdsRef.current.add(id);
        }
        if (options?.showClearedToast) {
          showToast(
            `Cleared ${eligibleIds.length} notification${eligibleIds.length === 1 ? '' : 's'}.`
          );
        }
      } catch (err) {
        if (isFirestoreQuotaError(err)) setQuotaExceeded(true);
      } finally {
        for (const id of eligibleIds) inFlightDeleteNotifIdsRef.current.delete(id);
      }
    },
    [user?.uid, isCrmAdmin, quotaExceeded, showToast]
  );

  useEffect(() => {
    autoDeletePopoutByIdRef.current = (id: string) => {
      const target = notifications.find((n) => n.id === id);
      if (target) void deleteNotificationsPermanently([target]);
    };
  }, [notifications, deleteNotificationsPermanently]);

  useEffect(() => {
    if (!user?.uid || quotaExceeded || notifications.length === 0) return;
    const alreadyRead = getAutoDeletableReadNotifications(notifications, {
      uid: user.uid,
      isCrmAdmin,
    });
    if (alreadyRead.length > 0) void deleteNotificationsPermanently(alreadyRead);
  }, [user?.uid, isCrmAdmin, quotaExceeded, notifications, deleteNotificationsPermanently]);

  const assignableUsers = useMemo<AssignableUserOption[]>(() => {
    const map = new Map<string, AssignableUserOption>();
    if (user?.uid) {
      map.set(user.uid, {
        uid: user.uid,
        name: linkedMember?.name || currentUserName,
        email: currentUserEmail,
        role: linkedMember?.role || 'Sales Rep',
      });
    }
    for (const u of users) {
      if (!u.active) continue;
      const uid = u.uid || u.id;
      if (!uid || map.has(uid)) continue;
      map.set(uid, {
        uid,
        name: u.displayName || u.email || 'Team Member',
        email: (u.email || '').trim().toLowerCase(),
        role: u.role,
      });
    }
    for (const m of teamMembers) {
      if (!m.active || !m.linkedUserId || map.has(m.linkedUserId)) continue;
      map.set(m.linkedUserId, {
        uid: m.linkedUserId,
        name: m.name,
        email: (m.email || '').trim().toLowerCase(),
        role: m.role,
      });
    }
    return Array.from(map.values());
  }, [user?.uid, linkedMember, currentUserName, currentUserEmail, users, teamMembers]);

  const suggestedOwners = useMemo(() => assignableUsers.map((u) => u.name), [assignableUsers]);

  // Live timers for Activities & Leads/Opportunities
  const runningActivity = useMemo(() => {
    if (!user?.uid) return null;
    return (
      leadActivities.find(
        (a) =>
          typeof a.timerStartedAtMs === 'number' &&
          a.timerStartedAtMs > 0 &&
          (a.assignedToUid === user.uid || a.ownerId === user.uid)
      ) || null
    );
  }, [leadActivities, user?.uid]);

  const runningLead = useMemo(() => {
    if (!user?.uid) return null;
    const emailLower = (currentUserEmail || '').toLowerCase();
    return (
      leads.find(
        (l) =>
          typeof l.timerStartedAtMs === 'number' &&
          l.timerStartedAtMs > 0 &&
          (l.assignedToUid === user.uid ||
            l.ownerId === user.uid ||
            (!l.assignedToUid &&
              emailLower &&
              (l.assignedToEmail || '').toLowerCase() === emailLower))
      ) || null
    );
  }, [leads, user?.uid, currentUserEmail]);

  const hasRunningTaskTimer = useMemo(() => tasks.some((t) => isTaskCheckedIn(t)), [tasks]);
  const hasActiveAttendanceShift = useMemo(() => {
    if (!user?.uid) return false;
    const todayIso = getLocalDateIso(nowMs);
    const sessions = getTodayShiftSessions(
      timesheets,
      todayIso,
      user.uid,
      linkedMember?.name || currentUserName,
      linkedMember?.id
    );
    return sessions.some((s) => s.status === 'open');
  }, [timesheets, user?.uid, linkedMember?.id, linkedMember?.name, currentUserName, nowMs]);

  useEffect(() => {
    if (!runningActivity && !runningLead && !hasRunningTaskTimer && !hasActiveAttendanceShift) return;
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [runningActivity, runningLead, hasRunningTaskTimer, hasActiveAttendanceShift]);

  const activityElapsedSeconds = useMemo(
    () => (runningActivity ? getActivityElapsedSeconds(runningActivity, nowMs) : 0),
    [runningActivity, nowMs]
  );
  const leadElapsedSeconds = useMemo(
    () => (runningLead ? getLeadElapsedSeconds(runningLead, nowMs) : 0),
    [runningLead, nowMs]
  );

  // Unit-scoped views
  const scopedLeads = useMemo(
    () => (selectedUnit === 'ALL' ? leads : leads.filter((l) => (l.businessUnit ?? 'ADCA') === selectedUnit)),
    [leads, selectedUnit]
  );
  const scopedActivities = useMemo(
    () =>
      selectedUnit === 'ALL'
        ? leadActivities
        : leadActivities.filter((a) => (a.businessUnit ?? 'ADCA') === selectedUnit),
    [leadActivities, selectedUnit]
  );
  const scopedHistory = useMemo(
    () =>
      selectedUnit === 'ALL'
        ? crmHistory
        : crmHistory.filter((h) => !h.businessUnit || h.businessUnit === selectedUnit),
    [crmHistory, selectedUnit]
  );
  const scopedProjects = useMemo(
    () =>
      selectedUnit === 'ALL'
        ? projects
        : projects.filter((p) => (p.businessUnit ?? 'ADCA') === selectedUnit),
    [projects, selectedUnit]
  );
  const scopedInvoices = useMemo(
    () =>
      selectedUnit === 'ALL'
        ? invoices
        : invoices.filter((i) => (i.businessUnit ?? 'ADCA') === selectedUnit),
    [invoices, selectedUnit]
  );
  const scopedExpenses = useMemo(
    () =>
      selectedUnit === 'ALL'
        ? expenses
        : expenses.filter((e) => (e.businessUnit ?? 'ADCA') === selectedUnit),
    [expenses, selectedUnit]
  );

  const leadCount = useMemo(
    () => scopedLeads.filter((l) => getLeadRecordType(l) === 'lead').length,
    [scopedLeads]
  );
  const oppCount = useMemo(
    () => scopedLeads.filter((l) => getLeadRecordType(l) === 'opportunity').length,
    [scopedLeads]
  );
  const openActivityCount = useMemo(
    () => scopedActivities.filter((a) => a.status !== 'done' && a.status !== 'cancelled').length,
    [scopedActivities]
  );
  const unreadCount = useMemo(() => {
    if (!user?.uid) return 0;
    return personalNotifications.filter(
      (n) => !n.read && n.category !== 'admin_event' && n.recipientUid === user.uid
    ).length;
  }, [personalNotifications, user?.uid]);

  const defaultUnit: BusinessUnit = selectedUnit === 'ALL' ? 'ADCA' : selectedUnit;
  const clientAccessLevel = isCrmAdmin ? 'admin' : userPermissions.clients === 'none' ? 'edit' : userPermissions.clients;
  const canEditFinance = ['super_admin', 'finance'].includes(effectiveRole);
  const canEditProjects = ['super_admin', 'creative_director', 'account_manager', 'team_member', 'freelancer'].includes(effectiveRole);
  const canEditProposals = ['super_admin', 'account_manager', 'finance'].includes(effectiveRole);
  const canAdminWorkforce = ['super_admin', 'finance'].includes(effectiveRole);

  // --- Auth Handlers ---
  const handleEmailSignIn = async (email: string, password: string) => {
    setIsLoggingIn(true);
    setAuthNotice(null);
    setAuthSuccess(null);
    try {
      const result = await emailSignIn(email, password);
      setUser(result.user);
      setNeedsAuth(false);
    } catch (err) {
      setAuthNotice(formatAuthError(err));
    } finally {
      setIsLoggingIn(false);
    }
  };

  const handleEmailSignUp = async (fullName: string, email: string, password: string) => {
    setIsLoggingIn(true);
    setAuthNotice(null);
    setAuthSuccess(null);
    try {
      const result = await emailSignUp(fullName, email, password);
      setUser(result.user);
      setNeedsAuth(false);
    } catch (err) {
      setAuthNotice(formatAuthError(err));
    } finally {
      setIsLoggingIn(false);
    }
  };

  const handleResetPassword = async (email: string) => {
    setIsLoggingIn(true);
    setAuthNotice(null);
    setAuthSuccess(null);
    try {
      await sendResetEmail(email);
      setAuthSuccess(`Password reset link sent to ${email}. Check your inbox.`);
    } catch (err) {
      setAuthNotice(formatAuthError(err));
    } finally {
      setIsLoggingIn(false);
    }
  };

  const handleLogout = async () => {
    await logout();
    setLeads([]);
    setLeadActivities([]);
    setCrmHistory([]);
    setClients([]);
    setSalesOrders([]);
    setProjects([]);
    setTasks([]);
    setInvoices([]);
    setExpenses([]);
    setApprovals([]);
    setAttendance([]);
    setLeaveRequests([]);
    setTimesheets([]);
    setPayrollRecords([]);
    setHrDocuments([]);
    setPersonalNotifications([]);
    setLivePopouts([]);
    setUsers([]);
    setTeamMembers([]);
    setFocusLeadId(null);
    setPreviewRole(null);
    setActiveSection('my_day');
    setCrmSuiteTab('workspace');
    personalInitRef.current = false;
    personalSeenIdsRef.current = new Set();
    for (const timer of popoutTimersRef.current.values()) window.clearTimeout(timer);
    popoutTimersRef.current.clear();
  };

  const runConfirmAction = async (fn: () => Promise<void>) => {
    setConfirmBusy(true);
    try {
      await fn();
      setConfirmDialog(null);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Action failed.', 'error');
    } finally {
      setConfirmBusy(false);
    }
  };

  const sendSystemNotification = useCallback(
    async (params: {
      recipientUid: string;
      recipientName: string;
      recipientEmail: string;
      category: AppNotification['category'];
      title: string;
      body: string;
      linkedLeadId?: string;
      linkedActivityId?: string;
    }) => {
      if (!user?.uid || !params.recipientUid) return;
      try {
        await createNotification(user.uid, {
          channel: 'notification',
          category: params.category,
          title: params.title.slice(0, 160),
          body: params.body.slice(0, 2000),
          recipientUid: params.recipientUid,
          recipientEmail: params.recipientEmail || '',
          recipientName: params.recipientName || 'Team Member',
          senderUid: user.uid,
          senderName: currentUserName,
          senderEmail: currentUserEmail,
          linkedLeadId: params.linkedLeadId || '',
          linkedActivityId: params.linkedActivityId || '',
          read: false,
        });
      } catch (err) {
        console.warn('Notification dispatch skipped:', err);
      }
    },
    [user?.uid, currentUserName, currentUserEmail]
  );

  // --- CRM History ---
  const logCrmHistory = useCallback(
    async (
      entry: Omit<
        CrmHistoryEntry,
        'id' | 'ownerId' | 'createdAt' | 'actorUid' | 'actorName' | 'actorEmail'
      >
    ) => {
      if (!user?.uid) return;
      try {
        const fullEntry = {
          ...entry,
          actorUid: user.uid,
          actorName: linkedMember?.name || currentUserName,
          actorEmail: currentUserEmail,
        };
        const historyId = await createCrmHistoryEntry(user.uid, fullEntry);
        setCrmHistory((prev) => [
          { id: historyId, ownerId: user.uid, createdAt: Date.now(), ...fullEntry },
          ...prev,
        ]);
      } catch (err) {
        console.warn('CRM history log skipped:', err);
      }
    },
    [user?.uid, linkedMember?.name, currentUserName, currentUserEmail]
  );

  // --- Lead & Opportunity Handlers ---
  const handleCreateLead = async (
    data: Omit<Lead, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>
  ) => {
    if (!user) return;
    let newId: string;
    try {
      newId = await createLead(user.uid, data);
    } catch (err) {
      showToast(formatUserFacingFirestoreError(err, 'Could not save lead.'), 'error');
      throw err;
    }
    const entityType = data.recordType === 'opportunity' ? 'opportunity' : 'lead';
    void logCrmHistory({
      entityType,
      entityId: newId,
      leadId: newId,
      entityLabel: data.company,
      action: 'created',
      summary: `Created ${entityType} "${data.title}" (${STAGE_LABELS[data.stage] ?? data.stage}).`,
      assignedToUid: data.assignedToUid || '',
      businessUnit: data.businessUnit || 'ADCA',
    });
    if (data.assignedToUid && data.assignedToUid !== user.uid) {
      void sendSystemNotification({
        recipientUid: data.assignedToUid,
        recipientName: data.leadOwner || 'Team Member',
        recipientEmail: data.assignedToEmail || '',
        category: 'lead_assigned',
        title: `New ${entityType} assigned: ${data.company}`,
        body: `${currentUserName} assigned "${data.title}" (${data.company}) to you.`,
        linkedLeadId: newId,
      });
    }
    showToast(data.recordType === 'lead' ? 'Lead saved.' : 'Opportunity added to pipeline.');
  };

  const handleUpdateLead = async (
    id: string,
    data: Partial<Omit<Lead, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>>
  ) => {
    const previous = leads.find((l) => l.id === id);
    const previousType = previous ? getLeadRecordType(previous) : null;
    const mergedPayload = { ...buildLeadRepairFields(previous), ...data };
    try {
      await updateLead(id, mergedPayload);
    } catch (err) {
      showToast(formatUserFacingFirestoreError(err, 'Could not update lead.'), 'error');
      throw err;
    }
    const nextEntityType = (data.recordType ?? previousType ?? 'lead') === 'opportunity' ? 'opportunity' : 'lead';
    const label = data.company || previous?.company || 'CRM Record';
    void logCrmHistory({
      entityType: nextEntityType,
      entityId: id,
      leadId: id,
      entityLabel: label,
      action: data.recordType === 'opportunity' && data.convertedAt ? 'converted' : 'updated',
      summary: `Updated ${nextEntityType} "${data.title || previous?.title || label}".`,
      assignedToUid: data.assignedToUid ?? previous?.assignedToUid ?? '',
      businessUnit: data.businessUnit ?? previous?.businessUnit ?? 'ADCA',
    });
    showToast(
      data.recordType === 'opportunity' && data.convertedAt
        ? 'Lead converted to Opportunity.'
        : nextEntityType === 'lead'
          ? 'Lead updated.'
          : 'Opportunity updated.'
    );
  };

  const handleMoveStage = async (lead: Lead, nextStage: LeadStage) => {
    if (!user || lead.stage === nextStage) return;
    try {
      await moveLeadStage(lead.id, nextStage, buildLeadRepairFields(lead));
    } catch (err) {
      showToast(formatUserFacingFirestoreError(err, 'Could not move stage.'), 'error');
      throw err;
    }
    void logCrmHistory({
      entityType: getLeadRecordType(lead),
      entityId: lead.id,
      leadId: lead.id,
      entityLabel: lead.company,
      action: 'stage_changed',
      summary: `Stage changed: ${STAGE_LABELS[lead.stage] ?? lead.stage} → ${STAGE_LABELS[nextStage] ?? nextStage}.`,
      assignedToUid: lead.assignedToUid || '',
      businessUnit: lead.businessUnit || 'ADCA',
    });
    showToast(`Moved to ${STAGE_LABELS[nextStage] ?? nextStage}.`);
  };

  const handleBulkMoveStage = async (targetLeads: Lead[], nextStage: LeadStage) => {
    if (!user) return;
    const toUpdate = targetLeads.filter((l) => l.stage !== nextStage);
    if (toUpdate.length === 0) return;
    try {
      await batchMoveLeadsStage(
        toUpdate.map((lead) => ({
          id: lead.id,
          stage: nextStage,
          repairFields: buildLeadRepairFields(lead),
        }))
      );
    } catch (err) {
      showToast(formatUserFacingFirestoreError(err, 'Could not update selected records.'), 'error');
      throw err;
    }
    showToast(`Moved ${toUpdate.length} record${toUpdate.length === 1 ? '' : 's'} to ${STAGE_LABELS[nextStage] ?? nextStage}.`);
  };

  const handleDeleteLeadRequest = (lead: Lead) => {
    if (!user || (lead.ownerId !== user.uid && !isCrmAdmin)) {
      showToast('Only the creator or a CRM Admin can delete this record.', 'error');
      return;
    }
    const isLead = getLeadRecordType(lead) === 'lead';
    setConfirmDialog({
      title: `Delete "${lead.company}"?`,
      description: `This removes the ${isLead ? 'lead' : 'opportunity'} "${lead.title}" permanently.`,
      confirmLabel: isLead ? 'Delete lead' : 'Delete opportunity',
      destructive: true,
      onConfirm: () =>
        runConfirmAction(async () => {
          await deleteLead(lead.id);
          void logCrmHistory({
            entityType: isLead ? 'lead' : 'opportunity',
            entityId: lead.id,
            leadId: lead.id,
            entityLabel: lead.company,
            action: 'deleted',
            summary: `Deleted ${isLead ? 'lead' : 'opportunity'} "${lead.title}".`,
            assignedToUid: lead.assignedToUid || '',
            businessUnit: lead.businessUnit || 'ADCA',
          });
          showToast(isLead ? 'Lead deleted.' : 'Opportunity deleted.');
        }),
    });
  };

  // --- CRM Activity & Timer Handlers ---
  const handleCreateActivity = async (
    data: Omit<LeadActivityItem, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>,
    notifyAssignee: boolean
  ) => {
    if (!user) return;
    const activityId = await createLeadActivity(user.uid, data);
    void logCrmHistory({
      entityType: 'activity',
      entityId: activityId,
      leadId: data.leadId,
      entityLabel: `${data.company} · ${data.title}`,
      action: 'created',
      summary: `Created activity "${data.title}".`,
      assignedToUid: data.assignedToUid || '',
      businessUnit: data.businessUnit || 'ADCA',
    });
    if (notifyAssignee && data.assignedToUid && data.assignedToUid !== user.uid) {
      await sendSystemNotification({
        recipientUid: data.assignedToUid,
        recipientName: data.assignedToName || 'Team Member',
        recipientEmail: data.assignedToEmail || '',
        category: 'activity_assigned',
        title: `Activity assigned: ${data.title}`,
        body: `${currentUserName} assigned "${data.title}" on ${data.company}.`,
        linkedLeadId: data.leadId,
        linkedActivityId: activityId,
      });
    }
    showToast('Activity created.');
  };

  const handleUpdateActivity = async (
    item: LeadActivityItem,
    data: Partial<Omit<LeadActivityItem, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>>
  ) => {
    await updateLeadActivity(item.id, data);
    void logCrmHistory({
      entityType: 'activity',
      entityId: item.id,
      leadId: item.leadId,
      entityLabel: `${item.company} · ${data.title || item.title}`,
      action: 'updated',
      summary: `Updated activity "${data.title || item.title}".`,
      assignedToUid: data.assignedToUid || item.assignedToUid || '',
      businessUnit: data.businessUnit || item.businessUnit || 'ADCA',
    });
    showToast('Activity updated.');
  };

  const handleUpdateActivityStatus = async (item: LeadActivityItem, status: CustomActivityStatus) => {
    await updateLeadActivity(item.id, { status });
    void logCrmHistory({
      entityType: 'activity',
      entityId: item.id,
      leadId: item.leadId,
      entityLabel: `${item.company} · ${item.title}`,
      action: 'status_changed',
      summary: `Status changed to ${status.replace('_', ' ')}.`,
      assignedToUid: item.assignedToUid || '',
      businessUnit: item.businessUnit || 'ADCA',
    });
    showToast(`Activity marked ${status.replace('_', ' ')}.`);
  };

  const handleReassignActivity = async (item: LeadActivityItem, assignee: AssignableUserOption) => {
    await updateLeadActivity(item.id, {
      assignedToUid: assignee.uid,
      assignedToName: assignee.name,
      assignedToEmail: assignee.email,
    });
    showToast(`Assigned to ${assignee.name}.`);
  };

  const handleStartLeadTimer = async (lead: Lead) => {
    if (!user || leadTimerBusyRef.current.has(lead.id)) return;
    const liveLead = leads.find((l) => l.id === lead.id) || lead;
    if (typeof liveLead.timerStartedAtMs === 'number' && liveLead.timerStartedAtMs > 0) return;
    leadTimerBusyRef.current.add(liveLead.id);
    try {
      await updateLead(liveLead.id, {
        ...buildLeadRepairFields(liveLead),
        ...calculateLeadTimerStartPayload(Date.now()),
      });
      showToast(`Timer started for "${liveLead.title}".`);
    } catch (err) {
      showToast(formatUserFacingFirestoreError(err, 'Could not start timer.'), 'error');
    } finally {
      leadTimerBusyRef.current.delete(liveLead.id);
    }
  };

  const handleStopLeadTimer = async (lead: Lead) => {
    if (!user || leadTimerBusyRef.current.has(lead.id)) return;
    const liveLead = leads.find((l) => l.id === lead.id) || lead;
    if (!(typeof liveLead.timerStartedAtMs === 'number' && liveLead.timerStartedAtMs > 0)) return;
    leadTimerBusyRef.current.add(liveLead.id);
    try {
      const { timerStartedAtMs, accumulatedSeconds, deltaSeconds } =
        calculateLeadTimerStopPayload(liveLead, Date.now());
      await updateLead(liveLead.id, {
        ...buildLeadRepairFields(liveLead),
        timerStartedAtMs,
        accumulatedSeconds,
      });
      showToast(
        deltaSeconds >= 1
          ? `Timer stopped (+${formatDurationSeconds(deltaSeconds)} recorded).`
          : 'Timer stopped.'
      );
    } catch (err) {
      showToast(formatUserFacingFirestoreError(err, 'Could not stop timer.'), 'error');
    } finally {
      leadTimerBusyRef.current.delete(liveLead.id);
    }
  };

  const handleStartTimer = async (item: LeadActivityItem) => {
    await updateLeadActivity(item.id, {
      timerStartedAtMs: Date.now(),
      status: item.status === 'todo' ? 'in_progress' : item.status,
    });
    showToast(`Timer started for "${item.title}".`);
  };

  const handleStopTimer = async (item: LeadActivityItem) => {
    if (!user || activityTimerBusyRef.current.has(item.id)) return;
    const liveItem = leadActivities.find((a) => a.id === item.id) || item;
    if (!(typeof liveItem.timerStartedAtMs === 'number' && liveItem.timerStartedAtMs > 0)) return;
    activityTimerBusyRef.current.add(liveItem.id);
    try {
      const deltaSeconds = Math.max(0, Math.min(86400, Math.floor((Date.now() - liveItem.timerStartedAtMs) / 1000)));
      const nextAccumulated = Math.min(36000000, Math.max(0, (liveItem.accumulatedSeconds || 0) + deltaSeconds));
      await updateLeadActivity(liveItem.id, { timerStartedAtMs: null, accumulatedSeconds: nextAccumulated });
      showToast(deltaSeconds >= 1 ? `Timer stopped (+${formatDurationSeconds(deltaSeconds)} recorded).` : 'Timer stopped.');
    } catch (err) {
      showToast(formatUserFacingFirestoreError(err, 'Could not stop timer.'), 'error');
    } finally {
      activityTimerBusyRef.current.delete(liveItem.id);
    }
  };

  const handleDeleteActivityRequest = (item: LeadActivityItem) => {
    if (!user || (item.ownerId !== user.uid && !isCrmAdmin)) {
      showToast('Only the creator or a CRM Admin can delete this activity.', 'error');
      return;
    }
    setConfirmDialog({
      title: `Delete "${item.title}"?`,
      description: `This removes the activity from ${item.company}.`,
      confirmLabel: 'Delete activity',
      destructive: true,
      onConfirm: () =>
        runConfirmAction(async () => {
          await deleteLeadActivity(item.id);
          showToast('Activity deleted.');
        }),
    });
  };

  // --- Accounts / Clients Handlers ---
  const handleCreateClient = async (data: Omit<Client, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>) => {
    if (!user?.uid) return;
    const clientId = await createClient(user.uid, data);
    setClients((prev) => [{ id: clientId, ownerId: user.uid, createdAt: Date.now(), updatedAt: Date.now(), ...data }, ...prev]);
    appendErpAudit('crm', 'client_created', `Added client account "${data.name}".`);
    showToast(`Added account "${data.name}".`);
  };

  const handleUpdateClient = async (clientId: string, data: Partial<Omit<Client, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>>) => {
    await updateClient(clientId, data);
    setClients((prev) => prev.map((item) => (item.id === clientId ? { ...item, ...data, updatedAt: Date.now() } : item)));
    showToast('Account updated.');
  };

  const handleDeleteClientRequest = (client: Client) => {
    if (!user?.uid || (client.ownerId !== user.uid && !isCrmAdmin)) return;
    setConfirmDialog({
      title: `Delete account "${client.name}"?`,
      description: 'Removes this account permanently from the ERP.',
      confirmLabel: 'Delete account',
      destructive: true,
      onConfirm: () =>
        runConfirmAction(async () => {
          await deleteClient(client.id);
          setClients((prev) => prev.filter((item) => item.id !== client.id));
          appendErpAudit('crm', 'client_deleted', `Deleted client "${client.name}".`);
          showToast('Account deleted.');
        }),
    });
  };

  // --- Proposals & Quotations Handlers ---
  const handleCreateOrder = async (data: Omit<SalesOrder, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>) => {
    if (!user?.uid) return;
    const id = await createSalesOrder(user.uid, data);
    setSalesOrders((prev) => [{ id, ownerId: user.uid, createdAt: Date.now(), updatedAt: Date.now(), ...data }, ...prev]);
    appendErpAudit('crm', 'proposal_created', `Created proposal ${data.orderNumber} for ${data.clientName}.`);
    showToast(`Proposal ${data.orderNumber} saved.`);
  };

  const handleUpdateOrderStatus = async (order: SalesOrder, status: SalesOrderStatus) => {
    await updateSalesOrderStatus(order.id, status);
    setSalesOrders((prev) => prev.map((o) => (o.id === order.id ? { ...o, status } : o)));
    appendErpAudit('crm', 'proposal_status', `Proposal ${order.orderNumber} marked ${status}.`);
    showToast(`Proposal marked ${status}.`);
  };

  const handleDeleteOrderRequest = (order: SalesOrder) => {
    setConfirmDialog({
      title: `Delete proposal ${order.orderNumber}?`,
      description: `Removes the quotation for ${order.clientName}.`,
      confirmLabel: 'Delete proposal',
      destructive: true,
      onConfirm: () =>
        runConfirmAction(async () => {
          await deleteSalesOrder(order.id);
          setSalesOrders((prev) => prev.filter((o) => o.id !== order.id));
          showToast('Proposal deleted.');
        }),
    });
  };

  const handleConvertOrderToInvoice = async (order: SalesOrder) => {
    if (!user?.uid) return;
    const invNum = generateNextInvoiceNumber(invoices, new Date().getFullYear());
    const todayIso = new Date().toISOString().slice(0, 10);
    const due = new Date();
    due.setDate(due.getDate() + 14);
    const payload: Omit<Invoice, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'> = {
      invoiceNumber: invNum,
      orderId: order.id,
      clientName: order.clientName,
      clientEmail: order.clientEmail,
      status: 'sent',
      currency: order.currency,
      amount: order.total,
      amountPaid: 0,
      issueDate: todayIso,
      dueDate: due.toISOString().slice(0, 10),
      driveFileId: '',
      businessUnit: defaultUnit,
      notes: `Converted from Proposal ${order.orderNumber}`,
    };
    const invId = await createInvoice(user.uid, payload);
    setInvoices((prev) => [{ id: invId, ownerId: user.uid, createdAt: Date.now(), updatedAt: Date.now(), ...payload }, ...prev]);
    await updateSalesOrderStatus(order.id, 'invoiced');
    setSalesOrders((prev) => prev.map((o) => (o.id === order.id ? { ...o, status: 'invoiced' } : o)));
    appendErpAudit('finance', 'proposal_invoiced', `Converted ${order.orderNumber} into invoice ${invNum}.`);
    showToast(`Created invoice ${invNum} from ${order.orderNumber}.`);
  };

  const handleAutoOnboardClient = async (order: SalesOrder) => {
    if (!user?.uid) return;
    let clientId = clients.find((c) => c.name.toLowerCase() === order.clientName.toLowerCase())?.id || '';
    if (!clientId) {
      const clientPayload: Omit<Client, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'> = {
        name: order.clientName,
        industry: 'Agency Client',
        primaryContact: order.clientName,
        email: order.clientEmail,
        phone: '',
        status: 'active',
        retainerTier: 'project',
        taxId: '',
        billingAddress: '',
        notes: `Auto-onboarded from Proposal ${order.orderNumber}.`,
      };
      clientId = await createClient(user.uid, clientPayload);
      setClients((prev) => [
        { id: clientId, ownerId: user.uid, createdAt: Date.now(), updatedAt: Date.now(), ...clientPayload },
        ...prev,
      ]);
      appendErpAudit('crm', 'client_created', `Auto-onboarded client "${order.clientName}".`);
    }
    const projPayload: Omit<Project, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'> = {
      name: `${order.clientName} — Onboarding Campaign`,
      clientName: order.clientName,
      clientId,
      orderId: order.id,
      serviceType: 'campaign',
      status: 'planning',
      assigneeName: currentUserName,
      assignedToUid: user.uid,
      dueDate: order.validUntil || new Date().toISOString().slice(0, 10),
      budget: order.total,
      hoursBudgeted: 40,
      hoursLogged: 0,
      progress: 10,
      businessUnit: defaultUnit,
      notes: `Kickoff project auto-created from Proposal ${order.orderNumber}.`,
    };
    const pId = await createProject(user.uid, projPayload);
    setProjects((prev) => [{ id: pId, ownerId: user.uid, createdAt: Date.now(), updatedAt: Date.now(), ...projPayload }, ...prev]);
    appendErpAudit('crm', 'client_onboarded', `Auto-onboarded ${order.clientName} with kickoff project.`);
    showToast(`Onboarded ${order.clientName} & created kickoff project.`);
  };

  // --- Workspace Settings Persistence Helpers ---
  const handleSaveProofs = async (next: CreativeProof[]) => {
    if (!user?.uid) return;
    const sanitized = sanitizeCreativeProofs(next);
    await saveWorkspaceSetting('erp_creative_proofs', sanitized, user.uid);
    setProofs(sanitized);
    appendErpAudit('projects', 'proofs_updated', `Updated creative asset proofs (${sanitized.length} total).`);
  };

  const handleApproveProof = async (proof: CreativeProof) => {
    const todayIso = new Date().toISOString().slice(0, 10);
    const next = proofs.map((p) => (p.id === proof.id ? { ...p, status: 'approved' as const, updatedAt: todayIso } : p));
    await handleSaveProofs(next);
    appendErpAudit('portal', 'proof_approved', `Approved deliverable "${proof.title}" (v${proof.currentVersion}).`);
    showToast(`Approved "${proof.title}".`);
  };

  const handleRequestProofRevision = async (proof: CreativeProof, feedback: string) => {
    const todayIso = new Date().toISOString().slice(0, 10);
    const res = applyProofRevisionRequest(proof, feedback, todayIso);
    if (!res.allowed) {
      showToast(res.reason || 'Revision limit reached.', 'error');
      return;
    }
    const next = proofs.map((p) => (p.id === proof.id ? res.updated : p));
    await handleSaveProofs(next);
    appendErpAudit('portal', 'revision_requested', `Revision requested on "${proof.title}" (${res.updated.revisionsUsed}/${res.updated.maxRevisions}).`);
    showToast(`Revision requested (${res.updated.revisionsUsed}/${res.updated.maxRevisions}).`);
  };

  const handleSaveContracts = async (next: ClientContract[]) => {
    if (!user?.uid) return;
    const sanitized = sanitizeClientContracts(next);
    await saveWorkspaceSetting('erp_contracts', sanitized, user.uid);
    setContracts(sanitized);
    appendErpAudit('portal', 'contracts_updated', `Updated contracts vault (${sanitized.length} files).`);
    showToast('Contracts updated.');
  };

  const handleSaveRetainers = async (next: RetainerPlan[]) => {
    if (!user?.uid) return;
    const sanitized = sanitizeRetainerPlans(next);
    await saveWorkspaceSetting('erp_retainers', sanitized, user.uid);
    setRetainers(sanitized);
    appendErpAudit('finance', 'retainers_updated', `Updated retainer plans (${sanitized.length} plans).`);
    showToast('Retainer plans saved.');
  };

  const handleSaveIntegrations = async (next: ErpIntegrationConfig) => {
    if (!user?.uid) return;
    const sanitized = sanitizeErpIntegrations(next);
    await saveWorkspaceSetting('erp_integrations', sanitized, user.uid);
    setIntegrations(sanitized);
    appendErpAudit('system', 'integrations_updated', `Updated connectors (${sanitized.paymentGateway}, ${sanitized.cloudStorage}).`);
    showToast('Integration settings saved.');
  };

  const handleSaveActivityConfig = useCallback(
    async (next: CrmActivityConfig, message: string) => {
      if (!user) return;
      const sanitized = sanitizeActivityConfig(next);
      setActivityConfigSaving(true);
      try {
        await saveWorkspaceSetting('crm_activity_config', sanitized, user.uid);
        setActivityConfig(sanitized);
        showToast(message);
      } catch (err) {
        const msg = formatUserFacingFirestoreError(err, 'Could not save activity settings.');
        showToast(msg, 'error');
        throw new Error(msg);
      } finally {
        setActivityConfigSaving(false);
      }
    },
    [user, showToast]
  );

  const handleSaveLostReasons = useCallback(
    async (next: string[], message: string) => {
      if (!user) return;
      const sanitized = sanitizeLostReasons(next);
      setLostReasonsSaving(true);
      try {
        await saveWorkspaceSetting('crm_lost_reasons', sanitized, user.uid);
        setLostReasons(sanitized);
        appendErpAudit('crm', 'lost_reasons_updated', message);
        showToast(message);
      } catch (err) {
        const msg = formatUserFacingFirestoreError(err, 'Could not save lost reasons.');
        showToast(msg, 'error');
        throw new Error(msg);
      } finally {
        setLostReasonsSaving(false);
      }
    },
    [user, showToast, appendErpAudit]
  );

  // --- Projects, Tasks & Approvals Handlers ---
  const handleCreateProject = async (data: Omit<Project, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>) => {
    if (!user?.uid) return;
    const id = await createProject(user.uid, data);
    setProjects((prev) => [{ id, ownerId: user.uid, createdAt: Date.now(), updatedAt: Date.now(), ...data }, ...prev]);
    appendErpAudit('projects', 'project_created', `Created project "${data.name}" for ${data.clientName}.`);
    showToast(`Created project "${data.name}".`);
  };

  const handleUpdateProject = async (id: string, data: Partial<Omit<Project, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>>) => {
    await updateProject(id, data);
    setProjects((prev) => prev.map((p) => (p.id === id ? { ...p, ...data } : p)));
    showToast('Project updated.');
  };

  const handleDeleteProjectRequest = (project: Project) => {
    setConfirmDialog({
      title: `Delete project "${project.name}"?`,
      description: 'Removes this project record permanently.',
      confirmLabel: 'Delete project',
      destructive: true,
      onConfirm: () =>
        runConfirmAction(async () => {
          await deleteProject(project.id);
          setProjects((prev) => prev.filter((p) => p.id !== project.id));
          showToast('Project deleted.');
        }),
    });
  };

  const handleCreateTask = async (data: Omit<AgencyTask, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>) => {
    if (!user?.uid) return;
    const id = await createTask(user.uid, data);
    setTasks((prev) => [{ id, ownerId: user.uid, createdAt: Date.now(), updatedAt: Date.now(), ...data }, ...prev]);
    showToast(`Task "${data.title}" added.`);
  };

  const handleUpdateTaskStatus = async (task: AgencyTask, status: TaskStatus) => {
    try {
      await updateTaskStatus(task.id, status);
      setTasks((prev) => prev.map((tk) => (tk.id === task.id ? { ...tk, status } : tk)));
      showToast(`Task moved to ${status.replace('_', ' ')}.`);
    } catch (err) {
      showToast(formatUserFacingFirestoreError(err, 'Could not update task status.'), 'error');
    }
  };

  const handleToggleTaskTimer = async (task: AgencyTask) => {
    if (!user?.uid) return;
    if (taskTimerBusyRef.current.has(task.id)) return;
    const liveTask = tasks.find((tk) => tk.id === task.id) || task;
    const isCheckedIn = typeof liveTask.checkedInAtMs === 'number' && liveTask.checkedInAtMs > 0;
    const now = Date.now();
    const safeName = (linkedMember?.name || currentUserName || 'Team Member').trim().slice(0, 100);

    taskTimerBusyRef.current.add(liveTask.id);
    try {
      if (!isCheckedIn) {
        const nextStatus: TaskStatus = liveTask.status === 'todo' ? 'in_progress' : liveTask.status;
        const timeStr = new Date(now).toTimeString().slice(0, 5);
        await updateTask(liveTask.id, {
          checkedInAtMs: now,
          checkedInByName: safeName,
          checkedInByUid: user.uid,
          lastCheckInTime: timeStr,
          status: nextStatus,
        });
        setTasks((prev) =>
          prev.map((tk) =>
            tk.id === liveTask.id
              ? {
                  ...tk,
                  checkedInAtMs: now,
                  checkedInByName: safeName,
                  checkedInByUid: user.uid,
                  lastCheckInTime: timeStr,
                  status: nextStatus,
                }
              : tk
          )
        );
        showToast(`Checked into "${liveTask.title}".`);
      } else {
        const comp = calculateTaskCheckOutPayload(liveTask, now);
        await updateTask(liveTask.id, {
          checkedInAtMs: null,
          accumulatedSeconds: comp.nextAccumulatedSeconds,
          sessionCount: comp.nextSessionCount,
          lastCheckOutTime: comp.checkOutTime,
        });
        setTasks((prev) =>
          prev.map((tk) =>
            tk.id === liveTask.id
              ? {
                  ...tk,
                  checkedInAtMs: null,
                  accumulatedSeconds: comp.nextAccumulatedSeconds,
                  sessionCount: comp.nextSessionCount,
                  lastCheckOutTime: comp.checkOutTime,
                }
              : tk
          )
        );
        showToast(`Checked out (+${formatDurationSeconds(comp.deltaSeconds)} logged).`);
      }
    } catch (err) {
      showToast(formatUserFacingFirestoreError(err, 'Could not update task timer.'), 'error');
    } finally {
      taskTimerBusyRef.current.delete(liveTask.id);
    }
  };

  const handleDeleteTaskRequest = (task: AgencyTask) => {
    setConfirmDialog({
      title: `Delete task "${task.title}"?`,
      description: 'Removes this task permanently.',
      confirmLabel: 'Delete task',
      destructive: true,
      onConfirm: () =>
        runConfirmAction(async () => {
          await deleteTask(task.id);
          setTasks((prev) => prev.filter((tk) => tk.id !== task.id));
          showToast('Task deleted.');
        }),
    });
  };

  const handleCreateApproval = async (data: Omit<ApprovalItem, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>) => {
    if (!user?.uid) return;
    const id = await createApproval(user.uid, data);
    setApprovals((prev) => [{ id, ownerId: user.uid, createdAt: Date.now(), updatedAt: Date.now(), ...data }, ...prev]);
    showToast('Approval request created.');
  };

  const handleUpdateApprovalStatus = async (item: ApprovalItem, status: ApprovalStatus) => {
    await updateApprovalStatus(item.id, status);
    setApprovals((prev) => prev.map((a) => (a.id === item.id ? { ...a, status } : a)));
    showToast(`Approval marked ${status}.`);
  };

  const handleDeleteApprovalRequest = (item: ApprovalItem) => {
    setConfirmDialog({
      title: `Delete approval "${item.title}"?`,
      description: 'Removes this approval item.',
      confirmLabel: 'Delete',
      destructive: true,
      onConfirm: () =>
        runConfirmAction(async () => {
          await deleteApproval(item.id);
          setApprovals((prev) => prev.filter((a) => a.id !== item.id));
          showToast('Approval deleted.');
        }),
    });
  };

  // --- Workforce, HR & Payroll Handlers ---
  const handleCreateMember = async (data: Omit<TeamMember, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>) => {
    if (!user?.uid) return;
    const id = await createTeamMember(user.uid, data);
    setTeamMembers((prev) => [{ id, ownerId: user.uid, createdAt: Date.now(), updatedAt: Date.now(), ...data }, ...prev]);
    appendErpAudit('workforce', 'member_added', `Added ${data.employmentType === 'contractor' ? 'freelancer' : 'team member'} "${data.name}".`);
    showToast(`Added "${data.name}" to directory.`);
  };

  const handleUpdateMember = async (id: string, data: Partial<Omit<TeamMember, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>>) => {
    const existing = teamMembers.find((m) => m.id === id);
    if (!existing) return;
    const merged: Omit<TeamMember, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'> = {
      name: data.name ?? existing.name,
      email: data.email ?? existing.email,
      role: data.role ?? existing.role,
      department: data.department ?? existing.department,
      departments: data.departments ?? existing.departments,
      employmentType: data.employmentType ?? existing.employmentType,
      hourlyRate: data.hourlyRate ?? existing.hourlyRate,
      weeklyCapacityHours: data.weeklyCapacityHours ?? existing.weeklyCapacityHours,
      active: data.active ?? existing.active,
      linkedUserId: data.linkedUserId ?? existing.linkedUserId,
      employeeCode: data.employeeCode ?? existing.employeeCode,
      managerName: data.managerName ?? existing.managerName,
      joiningDate: data.joiningDate ?? existing.joiningDate,
      workMode: data.workMode ?? existing.workMode,
      phone: data.phone ?? existing.phone,
      monthlySalary: data.monthlySalary ?? existing.monthlySalary,
      notes: data.notes ?? existing.notes,
      permissions: data.permissions ?? existing.permissions,
    };
    await updateTeamMember(id, merged);
    setTeamMembers((prev) => prev.map((m) => (m.id === id ? { ...m, ...merged } : m)));
    showToast('Team member updated.');
  };

  const handleDeleteMemberRequest = (member: TeamMember) => {
    setConfirmDialog({
      title: `Remove "${member.name}"?`,
      description: 'Removes this profile from the team directory.',
      confirmLabel: 'Remove',
      destructive: true,
      onConfirm: () =>
        runConfirmAction(async () => {
          await deleteTeamMember(member.id);
          setTeamMembers((prev) => prev.filter((m) => m.id !== member.id));
          showToast('Member removed.');
        }),
    });
  };

  const syncDailyAttendanceSummary = async (
    nextTimesheets: TimesheetEntry[],
    todayIso: string,
    fallbackMode: WorkMode,
    nowMsValue: number
  ) => {
    if (!user?.uid) return;
    const memberName = linkedMember?.name || currentUserName;
    const sessions = getTodayShiftSessions(
      nextTimesheets,
      todayIso,
      user.uid,
      memberName,
      linkedMember?.id
    );
    if (sessions.length === 0) return;

    const summary = summarizeDailyAttendanceFromSessions(sessions, nowMsValue, fallbackMode);
    const existing = findTodayAttendanceForUser(
      attendance,
      todayIso,
      user.uid,
      memberName,
      linkedMember?.id
    );

    if (existing) {
      const patch = {
        checkIn: summary.firstCheckInTime || existing.checkIn,
        checkOut: summary.activeShift ? '' : summary.lastCheckOutTime,
        hoursWorked: summary.totalHoursWorked,
        workMode: summary.workMode,
        status: summary.status,
        calculatedFromShift: true,
        notes: summary.summaryNote || existing.notes,
      };
      await updateAttendanceRecord(existing.id, patch);
      setAttendance((prev) =>
        prev.map((a) => (a.id === existing.id ? { ...a, ...patch, updatedAt: nowMsValue } : a))
      );
      return;
    }

    const attPayload: Omit<AttendanceRecord, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'> = {
      memberId: linkedMember?.id || '',
      memberName,
      memberUserId: user.uid,
      date: todayIso,
      status: summary.status,
      checkIn: summary.firstCheckInTime,
      checkOut: summary.activeShift ? '' : summary.lastCheckOutTime,
      hoursWorked: summary.totalHoursWorked,
      workMode: summary.workMode,
      calculatedFromShift: true,
      businessUnit: defaultUnit,
      functionalTeam:
        linkedMember?.department === 'founding' ||
        linkedMember?.department === 'marketing' ||
        linkedMember?.department === 'ads'
          ? linkedMember.department
          : 'operation',
      notes: summary.summaryNote,
    };
    const attId = await createAttendanceRecord(user.uid, attPayload);
    setAttendance((prev) => [
      { id: attId, ownerId: user.uid, createdAt: nowMsValue, updatedAt: nowMsValue, ...attPayload },
      ...prev,
    ]);
  };

  const handleAttendanceCheckIn = async (options?: { workMode?: WorkMode; notes?: string }) => {
    if (!user?.uid) return;
    const now = new Date();
    const nowMsValue = now.getTime();
    const today = getLocalDateIso(now);
    const memberName = linkedMember?.name || currentUserName;
    const existingSessions = getTodayShiftSessions(
      timesheets,
      today,
      user.uid,
      memberName,
      linkedMember?.id
    );
    const openShift = existingSessions.find((s) => s.status === 'open');
    if (openShift) {
      showToast(`Already checked in since ${openShift.checkInTime || 'today'}.`);
      return;
    }
    const workMode: WorkMode = options?.workMode ?? 'office';
    const timeStr = formatLocalTimeHHMM(now);
    const sessionNumber = existingSessions.length + 1;
    const payload: Omit<TimesheetEntry, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'> = {
      userId: user.uid,
      memberId: linkedMember?.id || '',
      memberName,
      date: today,
      source: 'shift',
      workMode,
      checkInIso: now.toISOString(),
      checkOutIso: '',
      checkInTime: timeStr,
      checkOutTime: '',
      durationSeconds: 0,
      hours: 0,
      breakStartedAtMs: 0,
      breakSeconds: 0,
      breakCount: 0,
      breakLabel: '',
      status: 'open',
      linkedLeadId: '',
      linkedActivityId: '',
      activityTitle: `Attendance Session #${sessionNumber}`,
      businessUnit: defaultUnit,
      functionalTeam:
        linkedMember?.department === 'founding' ||
        linkedMember?.department === 'marketing' ||
        linkedMember?.department === 'ads'
          ? linkedMember.department
          : 'operation',
      notes: (options?.notes || '').trim(),
    };
    const id = await createTimesheetEntry(user.uid, payload);
    const created: TimesheetEntry = {
      id,
      ownerId: user.uid,
      createdAt: nowMsValue,
      updatedAt: nowMsValue,
      ...payload,
    };
    const nextTimesheets = [created, ...timesheets];
    setTimesheets(nextTimesheets);
    setNowMs(nowMsValue);
    await syncDailyAttendanceSummary(nextTimesheets, today, workMode, nowMsValue);
    appendErpAudit(
      'workforce',
      'attendance.check_in',
      `${memberName} checked in (session #${sessionNumber}) at ${timeStr} (${workMode})`
    );
    showToast(`Checked in at ${timeStr} · Session #${sessionNumber} (${workMode}).`);
  };

  const handleStartBreak = async (shift: TimesheetEntry, label: string) => {
    if (!user?.uid || !shift.id || shift.status !== 'open') return;
    if (isShiftOnBreak(shift)) return;
    const nowMsValue = Date.now();
    const patch = buildShiftBreakStartPatch(shift, label, nowMsValue);
    await updateTimesheetEntry(shift.id, patch);
    setTimesheets((prev) =>
      prev.map((t) => (t.id === shift.id ? { ...t, ...patch, updatedAt: nowMsValue } : t))
    );
    setNowMs(nowMsValue);
    appendErpAudit(
      'workforce',
      'attendance.break_start',
      `${shift.memberName} started ${patch.breakLabel || 'break'}`
    );
    showToast(`Break started (${patch.breakLabel}).`);
  };

  const handleEndBreak = async (shift: TimesheetEntry) => {
    if (!user?.uid || !shift.id || !isShiftOnBreak(shift)) return;
    const nowMsValue = Date.now();
    const patch = buildShiftBreakEndPatch(shift, nowMsValue);
    await updateTimesheetEntry(shift.id, patch);
    const nextTimesheets = timesheets.map((t) =>
      t.id === shift.id ? { ...t, ...patch, updatedAt: nowMsValue } : t
    );
    setTimesheets(nextTimesheets);
    setNowMs(nowMsValue);
    await syncDailyAttendanceSummary(nextTimesheets, shift.date, shift.workMode, nowMsValue);
    appendErpAudit(
      'workforce',
      'attendance.break_end',
      `${shift.memberName} resumed work (total break ${formatCompactDuration(patch.breakSeconds || 0)})`
    );
    showToast(`Welcome back! Break total: ${formatCompactDuration(patch.breakSeconds || 0)}.`);
  };

  const handleAttendanceCheckOut = async (
    shift: TimesheetEntry,
    options?: { notes?: string }
  ) => {
    if (!user?.uid || !shift.id || shift.status !== 'open') return;
    const nowMsValue = Date.now();
    const wasOnBreak = isShiftOnBreak(shift);
    const patch = buildShiftCheckOutPatch(shift, nowMsValue, options?.notes || '');
    await updateTimesheetEntry(shift.id, patch);
    const nextTimesheets = timesheets.map((t) =>
      t.id === shift.id ? { ...t, ...patch, updatedAt: nowMsValue } : t
    );
    setTimesheets(nextTimesheets);
    setNowMs(nowMsValue);
    await syncDailyAttendanceSummary(nextTimesheets, shift.date, shift.workMode, nowMsValue);
    appendErpAudit(
      'workforce',
      'attendance.check_out',
      `${shift.memberName} checked out at ${patch.checkOutTime} (${patch.hours.toFixed(2)}h net${wasOnBreak ? ', break auto-closed' : ''})`
    );
    const totalBreakSec = patch.breakSeconds ?? 0;
    showToast(
      `Checked out at ${patch.checkOutTime} · ${patch.hours.toFixed(2)}h net${
        totalBreakSec > 0 ? ` (${formatCompactDuration(totalBreakSec)} break)` : ''
      }.`
    );
  };

  const handleCreateLeave = async (data: Omit<LeaveRequest, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>) => {
    if (!user?.uid) return;
    const id = await createLeaveRequest(user.uid, data);
    setLeaveRequests((prev) => [{ id, ownerId: user.uid, createdAt: Date.now(), updatedAt: Date.now(), ...data }, ...prev]);
    showToast('Leave request submitted.');
  };

  const handleUpdateLeaveStatus = async (id: string, status: LeaveStatus) => {
    await updateLeaveStatus(id, status);
    setLeaveRequests((prev) => prev.map((l) => (l.id === id ? { ...l, status } : l)));
    showToast(`Leave marked ${status}.`);
  };

  const handleCreateTimesheet = async (data: Omit<TimesheetEntry, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>) => {
    if (!user?.uid) return;
    const id = await createTimesheetEntry(user.uid, data);
    setTimesheets((prev) => [{ id, ownerId: user.uid, createdAt: Date.now(), updatedAt: Date.now(), ...data }, ...prev]);
    showToast(`Logged ${data.hours}h.`);
  };

  const handleCreatePayroll = async (data: Omit<PayrollRecord, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>) => {
    if (!user?.uid) return;
    const id = await createPayrollRecord(user.uid, data);
    setPayrollRecords((prev) => [{ id, ownerId: user.uid, createdAt: Date.now(), updatedAt: Date.now(), ...data }, ...prev]);
    appendErpAudit('workforce', 'payroll_created', `Generated payroll ${data.month} for ${data.memberName}.`);
    showToast(`Payroll record created for ${data.memberName}.`);
  };

  const handleUpdatePayrollStatus = async (id: string, status: PayrollStatus) => {
    await updatePayrollStatus(id, status);
    setPayrollRecords((prev) => prev.map((p) => (p.id === id ? { ...p, status } : p)));
    showToast(`Payroll marked ${status}.`);
  };

  const handleCreateHrDocument = async (data: Omit<HrDocument, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>) => {
    if (!user?.uid) return;
    const id = await createHrDocument(user.uid, data);
    setHrDocuments((prev) => [{ id, ownerId: user.uid, createdAt: Date.now(), updatedAt: Date.now(), ...data }, ...prev]);
    showToast('HR document saved.');
  };

  const handleDeleteHrDocument = (id: string) => {
    setConfirmDialog({
      title: 'Delete HR document?',
      description: 'Removes this document link permanently.',
      confirmLabel: 'Delete',
      destructive: true,
      onConfirm: () =>
        runConfirmAction(async () => {
          await deleteHrDocument(id);
          setHrDocuments((prev) => prev.filter((d) => d.id !== id));
          showToast('Document deleted.');
        }),
    });
  };

  // --- Finance & Billing Handlers ---
  const handleCreateInvoice = async (data: Omit<Invoice, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>) => {
    if (!user?.uid) return;
    const id = await createInvoice(user.uid, data);
    setInvoices((prev) => [{ id, ownerId: user.uid, createdAt: Date.now(), updatedAt: Date.now(), ...data }, ...prev]);
    appendErpAudit('finance', 'invoice_created', `Issued invoice ${data.invoiceNumber} (${formatCurrency(data.amount, data.currency)}) to ${data.clientName}.`);
    showToast(`Invoice ${data.invoiceNumber} issued.`);
  };

  const handleUpdateInvoiceStatus = async (inv: Invoice, status: InvoiceStatus, amountPaid?: number) => {
    await updateInvoiceStatus(inv.id, status, amountPaid);
    setInvoices((prev) =>
      prev.map((i) => (i.id === inv.id ? { ...i, status, amountPaid: amountPaid ?? i.amountPaid } : i))
    );
    appendErpAudit('finance', 'invoice_status', `Invoice ${inv.invoiceNumber} marked ${status}.`);
    showToast(`Invoice ${inv.invoiceNumber} marked ${status}.`);
  };

  const handlePayPortalInvoice = async (inv: Invoice) => {
    await handleUpdateInvoiceStatus(inv, 'paid', inv.amount);
  };

  const handleDeleteInvoiceRequest = (inv: Invoice) => {
    setConfirmDialog({
      title: `Delete invoice ${inv.invoiceNumber}?`,
      description: `Removes the invoice for ${inv.clientName}.`,
      confirmLabel: 'Delete invoice',
      destructive: true,
      onConfirm: () =>
        runConfirmAction(async () => {
          await deleteInvoice(inv.id);
          setInvoices((prev) => prev.filter((i) => i.id !== inv.id));
          showToast('Invoice deleted.');
        }),
    });
  };

  const handleSendInvoiceReminder = async (inv: Invoice) => {
    if (!user?.uid) return;
    const balance = Math.max(0, inv.amount - (inv.amountPaid || 0));
    await sendSystemNotification({
      recipientUid: user.uid,
      recipientName: currentUserName,
      recipientEmail: currentUserEmail,
      category: 'admin_event',
      title: `Payment Reminder Logged: ${inv.invoiceNumber}`,
      body: `Reminder sent to ${inv.clientName} (${inv.clientEmail || 'no email'}) for ${formatCurrency(balance, inv.currency)} due ${inv.dueDate}.`,
    });
    appendErpAudit('finance', 'payment_reminder', `Sent payment reminder for ${inv.invoiceNumber} to ${inv.clientName}.`);
    showToast(`Payment reminder logged for ${inv.invoiceNumber}.`);
  };

  const handleCreateExpense = async (data: Omit<Expense, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>) => {
    if (!user?.uid) return;
    const id = await createExpense(user.uid, data);
    setExpenses((prev) => [{ id, ownerId: user.uid, createdAt: Date.now(), updatedAt: Date.now(), ...data }, ...prev]);
    appendErpAudit('finance', 'expense_created', `Logged expense "${data.title}" (${formatCurrency(data.amount, data.currency)}).`);
    showToast('Expense logged.');
  };

  const handleUpdateExpenseStatus = async (expense: Expense, status: ExpenseStatus) => {
    await updateExpenseStatus(expense.id, status);
    setExpenses((prev) => prev.map((e) => (e.id === expense.id ? { ...e, status } : e)));
    showToast(`Expense marked ${status}.`);
  };

  const handleDeleteExpenseRequest = (expense: Expense) => {
    setConfirmDialog({
      title: `Delete expense "${expense.title}"?`,
      description: `Removes vendor expense from ${expense.vendor}.`,
      confirmLabel: 'Delete expense',
      destructive: true,
      onConfirm: () =>
        runConfirmAction(async () => {
          await deleteExpense(expense.id);
          setExpenses((prev) => prev.filter((e) => e.id !== expense.id));
          showToast('Expense deleted.');
        }),
    });
  };

  // --- Notifications ---
  const handleMarkNotificationRead = async (item: AppNotification, read: boolean) => {
    if (!read) return;
    await deleteNotificationsPermanently([item]);
  };

  const handleMarkAllNotificationsRead = async () => {
    if (!user) return;
    const deletable = getReadableNotificationsForDelete(notifications, { uid: user.uid, isCrmAdmin });
    if (deletable.length === 0) return;
    await deleteNotificationsPermanently(deletable, { showClearedToast: true });
  };

  const handleOpenLeadFromNotification = (leadId: string) => {
    const target = leads.find((l) => l.id === leadId);
    setFocusLeadId(leadId);
    setCrmSuiteTab('workspace');
    setActiveSection(target && getLeadRecordType(target) === 'opportunity' ? 'opportunities' : 'leads');
  };

  const handleExportCsv = () => {
    if (scopedLeads.length === 0) {
      showToast('No records to export yet.', 'error');
      return;
    }
    const csv = buildLeadsCsv(scopedLeads);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    const dateStamp = new Date().toISOString().slice(0, 10);
    link.href = url;
    link.download = `akshar-crm-${selectedUnit === 'ALL' ? 'all' : selectedUnit.toLowerCase()}-${dateStamp}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    showToast(`Exported ${scopedLeads.length} CRM record${scopedLeads.length === 1 ? '' : 's'} to CSV.`);
  };

  const handleQuickCreate = (type: 'lead' | 'opportunity') => {
    setCrmSuiteTab('workspace');
    setActiveSection(type === 'lead' ? 'leads' : 'opportunities');
    setAutoOpenCreate(type);
  };

  const getBadgeCount = (id: ErpSectionId): number => {
    if (id === 'my_day') {
      const todayIso = new Date().toISOString().slice(0, 10);
      const dueTasks = canRoleAccessSection(effectiveRole, 'tasks')
        ? tasks.filter((t) => t.status !== 'done' && Boolean(t.dueDate) && t.dueDate <= todayIso)
            .length
        : 0;
      const dueActs = canRoleAccessSection(effectiveRole, 'activities')
        ? leadActivities.filter(
            (a) =>
              a.status !== 'done' &&
              a.status !== 'cancelled' &&
              Boolean(a.dueDate) &&
              a.dueDate <= todayIso
          ).length
        : 0;
      return dueTasks + dueActs;
    }
    if (id === 'leads') return leadCount;
    if (id === 'opportunities') return oppCount;
    if (id === 'activities') return openActivityCount;
    if (id === 'projects') return projects.length;
    if (id === 'tasks') return tasks.filter((t) => t.status !== 'done').length;
    return 0;
  };

  if (isCheckingAuth) {
    return <LoadingScreen message={t('auth.loading')} />;
  }

  if (needsAuth || !user) {
    return (
      <SignedOutLanding
        onSignIn={handleEmailSignIn}
        onSignUp={handleEmailSignUp}
        onResetPassword={handleResetPassword}
        isSubmitting={isLoggingIn}
        notice={authNotice}
        successNotice={authSuccess}
        onClearNotices={() => {
          setAuthNotice(null);
          setAuthSuccess(null);
        }}
      />
    );
  }

  const visibleGroups = NAV_GROUPS.map((g) => ({
    ...g,
    items: g.items.filter((i) => canRoleAccessSection(effectiveRole, i.id)),
  })).filter((g) => g.items.length > 0);

  return (
    <div className="min-h-screen bg-[#F7F7F5] text-[#0A0A0A] flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-60 lg:shrink-0 bg-[#0A0A0A] text-white sticky top-0 h-screen overflow-y-auto no-print">
        <div className="h-16 px-4 flex items-center border-b border-white/10 shrink-0">
          <div className="min-w-0 flex flex-col">
            <span className="font-display text-base font-bold tracking-tight leading-none text-white">
              Akshar <span className="text-[#FECD04]">Sutra</span>
            </span>
            <span className="mt-1 font-mono text-[10px] tracking-[0.12em] uppercase text-white/55">
              {effectiveRoleMeta.shortLabel}
            </span>
          </div>
        </div>

        <nav aria-label="ERP navigation" className="flex-1 py-4 px-3 space-y-5 overflow-y-auto">
          {visibleGroups.map((group) => (
            <div key={group.label}>
              <p className="px-2.5 mb-1.5 font-mono text-[10px] uppercase tracking-[0.14em] text-white/40">
                {group.label}
              </p>
              <div className="space-y-0.5">
                {group.items.map((item) => {
                  const Icon = item.icon;
                  const active = activeSection === item.id;
                  const count = getBadgeCount(item.id);
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        setActiveSection(item.id);
                        if (item.id === 'leads' || item.id === 'opportunities') {
                          setCrmSuiteTab('workspace');
                        }
                      }}
                      className={`w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-md text-xs font-medium transition-colors ${
                        active
                          ? 'bg-[#FECD04] text-[#0A0A0A] font-semibold'
                          : 'text-white/75 hover:bg-white/10 hover:text-white'
                      }`}
                    >
                      <span className="flex items-center gap-2.5 min-w-0">
                        <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                        <span className="truncate">{item.label}</span>
                      </span>
                      {count > 0 && (
                        <span
                          className={`font-mono text-[10px] tabular-nums ${
                            active ? 'text-[#0A0A0A]/80 font-bold' : 'text-white/50'
                          }`}
                        >
                          {count}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>

        <div className="p-3 border-t border-white/10 text-[11px] text-white/60 shrink-0">
          <p className="font-medium text-white truncate">{linkedMember?.name || currentUserName}</p>
          <p className="truncate text-[10px]">{currentUserEmail}</p>
        </div>
      </aside>

      {/* Mobile Slide-Over Sidebar */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-50 lg:hidden bg-black/50 flex no-print"
          onClick={() => setSidebarOpen(false)}
        >
          <aside
            className="w-64 max-w-[82vw] h-full bg-[#0A0A0A] text-white flex flex-col overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="h-16 px-4 flex items-center justify-between border-b border-white/10">
              <div className="flex flex-col">
                <span className="font-display text-base font-bold tracking-tight leading-none text-white">
                  Akshar <span className="text-[#FECD04]">Sutra</span>
                </span>
                <span className="mt-1 font-mono text-[10px] tracking-[0.12em] uppercase text-white/55">
                  {effectiveRoleMeta.shortLabel}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setSidebarOpen(false)}
                aria-label="Close navigation menu"
                className="text-white/70 hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <nav aria-label="Mobile ERP navigation" className="flex-1 py-4 px-3 space-y-5">
              {visibleGroups.map((group) => (
                <div key={`mob-${group.label}`}>
                  <p className="px-2.5 mb-1.5 font-mono text-[10px] uppercase tracking-[0.14em] text-white/40">
                    {group.label}
                  </p>
                  <div className="space-y-0.5">
                    {group.items.map((item) => {
                      const Icon = item.icon;
                      const active = activeSection === item.id;
                      const count = getBadgeCount(item.id);
                      return (
                        <button
                          key={`mob-${item.id}`}
                          type="button"
                          onClick={() => {
                            setActiveSection(item.id);
                            if (item.id === 'leads' || item.id === 'opportunities') {
                              setCrmSuiteTab('workspace');
                            }
                            setSidebarOpen(false);
                          }}
                          className={`w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-md text-xs font-medium ${
                            active
                              ? 'bg-[#FECD04] text-[#0A0A0A] font-semibold'
                              : 'text-white/80 hover:bg-white/10'
                          }`}
                        >
                          <span className="flex items-center gap-2.5">
                            <Icon className="w-4 h-4 shrink-0" />
                            <span>{item.label}</span>
                          </span>
                          {count > 0 && (
                            <span className="font-mono text-[10px] tabular-nums">{count}</span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
            </nav>
          </aside>
        </div>
      )}

      {/* Right Column: Top Header + Main Content */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="h-16 bg-white border-b border-[#E5E5E2] sticky top-0 z-30 px-3 sm:px-5 lg:px-8 flex items-center justify-between gap-2 no-print">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open navigation menu"
              className="lg:hidden inline-flex items-center justify-center w-9 h-9 rounded-md border border-[#E5E5E2] text-[#0A0A0A] shrink-0"
            >
              <Menu className="w-4 h-4" />
            </button>
            <div className="min-w-0">
              <p className="font-display text-sm font-semibold text-[#0A0A0A] truncate">
                {SECTION_TITLE_MAP[activeSection]}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setSearchOpen(true)}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border border-[#E5E5E2] bg-[#F7F7F5] text-xs text-[#525252] hover:text-[#0A0A0A] hover:border-[#0A0A0A] transition-colors shrink-0"
              aria-label="Global search"
            >
              <Search className="w-3.5 h-3.5" />
              <span className="hidden md:inline">Search ERP</span>
              <span className="hidden xl:inline font-mono text-[10px] text-[#737373]">⌘K</span>
            </button>

            {previewRole && (
              <button
                type="button"
                onClick={() => setPreviewRole(null)}
                className="hidden sm:inline-flex items-center gap-1 px-2 py-1.5 rounded-md bg-[#FFF8D6] border border-[#FECD04] text-[11px] font-semibold text-[#0A0A0A] shrink-0"
                title="Exit role preview"
              >
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>{effectiveRoleMeta.shortLabel}</span>
                <X className="w-3 h-3" />
              </button>
            )}

            {runningActivity && (
              <button
                type="button"
                onClick={() => void handleStopTimer(runningActivity)}
                title={`Stop activity timer for ${runningActivity.title}`}
                className="hidden md:inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-mono font-semibold text-[#0A0A0A] bg-[#FFF8D6] border border-[#FECD04] rounded-md shrink-0"
              >
                <Pause className="w-3.5 h-3.5" />
                <span className="tabular-nums">{formatDurationSeconds(activityElapsedSeconds)}</span>
              </button>
            )}
            {runningLead && (
              <button
                type="button"
                onClick={() => void handleStopLeadTimer(runningLead)}
                title={`Stop timer for ${runningLead.company || runningLead.title}`}
                className="hidden md:inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-mono font-semibold text-[#0A0A0A] bg-[#FFF8D6] border border-[#FECD04] rounded-md shrink-0"
              >
                <Pause className="w-3.5 h-3.5" />
                <span className="tabular-nums">{formatDurationSeconds(leadElapsedSeconds)}</span>
              </button>
            )}

            <label htmlFor="header-unit-select" className="sr-only">
              Filter business unit
            </label>
            <select
              id="header-unit-select"
              value={selectedUnit}
              onChange={(e) => setSelectedUnit(e.target.value as 'ALL' | BusinessUnit)}
              className="px-2 py-1.5 text-xs font-mono font-semibold text-[#0A0A0A] bg-[#F7F7F5] border border-[#E5E5E2] rounded-md shrink-0"
            >
              <option value="ALL">{t('action.allUnits')}</option>
              <option value="ADCA">ADCA</option>
              <option value="SB">SB</option>
              <option value="SBS">SBS</option>
            </select>

            {(activeSection === 'leads' || activeSection === 'opportunities' || activeSection === 'crm_overview') && (
              <button
                type="button"
                onClick={handleExportCsv}
                disabled={scopedLeads.length === 0}
                className="hidden xl:inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#0A0A0A] bg-[#FECD04] hover:bg-[#E5B800] rounded-md disabled:opacity-50 shrink-0"
              >
                <Download className="w-3.5 h-3.5" />
                {t('action.exportCsv')}
              </button>
            )}

            <NotificationBellPopover
              currentUserUid={user.uid}
              isCrmAdmin={isCrmAdmin}
              notifications={notifications}
              unreadCount={unreadCount}
              onMarkRead={handleMarkNotificationRead}
              onMarkAllRead={handleMarkAllNotificationsRead}
              onAutoDeleteItems={deleteNotificationsPermanently}
              onOpenLead={handleOpenLeadFromNotification}
              onOpenInbox={() => setActiveSection('activities')}
            />

            <div className="hidden sm:block">
              <LanguageSelector compact />
            </div>

            <button
              type="button"
              onClick={() => void handleLogout()}
              aria-label={t('action.signOut')}
              title={t('action.signOut')}
              className="inline-flex items-center justify-center w-8 h-8 rounded-md border border-[#E5E5E2] bg-white text-[#525252] hover:text-[#0A0A0A] hover:border-[#0A0A0A] shrink-0"
            >
              <LogOut className="w-3.5 h-3.5" />
            </button>
          </div>
        </header>

        <main className="flex-1 min-w-0 px-3 sm:px-6 lg:px-8 py-5 sm:py-6 lg:py-8 max-w-[1440px] w-full mx-auto">
          {quotaExceeded && (
            <div
              role="alert"
              className="mb-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border border-[#F59E0B]/40 bg-[#FFFBEB] px-4 py-3 text-xs text-[#92400E]"
            >
              <p>
                <strong className="font-semibold text-[#78350F]">Daily database read limit reached:</strong>{' '}
                Showing cached records until quota resets at midnight Pacific.
              </p>
              <button
                type="button"
                onClick={() => setQuotaExceeded(false)}
                className="shrink-0 rounded-md border border-[#F59E0B]/40 bg-white px-2.5 py-1 text-[11px] font-semibold text-[#78350F]"
              >
                Dismiss
              </button>
            </div>
          )}

          {activeSection === 'my_day' && (
            <MyDayModule
              currentUserUid={user.uid}
              currentUserName={linkedMember?.name || currentUserName}
              currentMemberId={linkedMember?.id}
              roleLabel={effectiveRoleMeta.label}
              defaultUnit={defaultUnit}
              allowedSections={effectiveRoleMeta.allowedSections}
              nowMs={nowMs}
              tasks={tasks}
              projects={scopedProjects}
              leads={scopedLeads}
              activities={leadActivities}
              attendance={attendance}
              shiftTimesheets={timesheets}
              notifications={personalNotifications}
              canEditTasks={canEditProjects}
              canTrackAttendance={effectiveRoleMeta.id !== 'client'}
              onNavigate={setActiveSection}
              onOpenLead={handleOpenLeadFromNotification}
              onCreateTask={handleCreateTask}
              onUpdateTaskStatus={handleUpdateTaskStatus}
              onToggleTaskTimer={handleToggleTaskTimer}
              onUpdateActivityStatus={handleUpdateActivityStatus}
              onStartActivityTimer={handleStartTimer}
              onStopActivityTimer={handleStopTimer}
              onStopLeadTimer={handleStopLeadTimer}
              onCheckIn={handleAttendanceCheckIn}
              onCheckOut={handleAttendanceCheckOut}
              onStartBreak={handleStartBreak}
              onEndBreak={handleEndBreak}
              onMarkNotificationRead={handleMarkNotificationRead}
            />
          )}

          {activeSection === 'dashboard' && (
            <ErpDashboardView
              selectedUnit={selectedUnit}
              leads={scopedLeads}
              clients={clients}
              projects={scopedProjects}
              tasks={tasks}
              invoices={scopedInvoices}
              expenses={scopedExpenses}
              retainers={retainers}
              teamMembers={teamMembers}
              timesheets={timesheets}
              proofs={proofs}
              onNavigate={setActiveSection}
            />
          )}

          {activeSection === 'crm_overview' && (
            <CrmOverview
              leads={scopedLeads}
              selectedUnit={selectedUnit}
              onNavigate={(section) => {
                setActiveSection(section === 'overview' ? 'crm_overview' : section);
                if (section === 'leads' || section === 'opportunities') {
                  setCrmSuiteTab('workspace');
                }
              }}
              onQuickCreate={handleQuickCreate}
              onExportCsv={handleExportCsv}
            />
          )}

          {(activeSection === 'leads' || activeSection === 'opportunities') && (
            <>
              <CrmOdooSuiteBar
                activeTab={crmSuiteTab}
                onChangeTab={setCrmSuiteTab}
                leads={scopedLeads}
                lostReasons={lostReasons}
                onManageLostReasons={
                  canRoleAccessSection(effectiveRole, 'settings')
                    ? () => {
                        setSettingsCrmTab('lost_reasons');
                        setActiveSection('settings');
                      }
                    : undefined
                }
              />
              {crmSuiteTab === 'workspace' && (
                <CrmModule
                  leads={scopedLeads}
                  allLeads={leads}
                  leadActivities={leadActivities}
                  crmHistory={scopedHistory}
                  assignableUsers={assignableUsers}
                  currentUserUid={user.uid}
                  currentUserName={linkedMember?.name || currentUserName}
                  isCrmAdmin={isCrmAdmin}
                  activityConfig={activityConfig}
                  lostReasons={lostReasons}
                  activeView={activeSection}
                  onChangeView={(view) => setActiveSection(view)}
                  defaultUnit={defaultUnit}
                  defaultOwnerName={linkedMember?.name || currentUserName}
                  suggestedOwners={suggestedOwners}
                  autoOpenCreate={autoOpenCreate}
                  onClearAutoOpen={() => setAutoOpenCreate(null)}
                  focusLeadId={focusLeadId}
                  onClearFocusLead={() => setFocusLeadId(null)}
                  onExportCsv={handleExportCsv}
                  onCreateLead={handleCreateLead}
                  onUpdateLead={handleUpdateLead}
                  onMoveStage={handleMoveStage}
                  onBulkMoveStage={handleBulkMoveStage}
                  onDeleteLead={handleDeleteLeadRequest}
                  onCreateActivity={handleCreateActivity}
                  onUpdateActivity={handleUpdateActivity}
                  onUpdateActivityStatus={handleUpdateActivityStatus}
                  onStartTimer={handleStartTimer}
                  onStopTimer={handleStopTimer}
                  onStartLeadTimer={handleStartLeadTimer}
                  onStopLeadTimer={handleStopLeadTimer}
                  onReassignActivity={handleReassignActivity}
                  onDeleteActivity={handleDeleteActivityRequest}
                />
              )}
            </>
          )}

          {activeSection === 'activities' && (
            <CrmActivitiesView
              leads={scopedLeads}
              activities={scopedActivities}
              crmHistory={scopedHistory}
              assignableUsers={assignableUsers}
              currentUserUid={user.uid}
              currentUserName={linkedMember?.name || currentUserName}
              isCrmAdmin={isCrmAdmin}
              activityConfig={activityConfig}
              onOpenSettings={() => setActiveSection('settings')}
              onCreateActivity={handleCreateActivity}
              onUpdateActivity={handleUpdateActivity}
              onUpdateActivityStatus={handleUpdateActivityStatus}
              onStartTimer={handleStartTimer}
              onStopTimer={handleStopTimer}
              onDeleteActivity={handleDeleteActivityRequest}
            />
          )}

          {activeSection === 'clients' && (
            <ClientsModule
              clients={clients}
              currentUserUid={user.uid}
              accessLevel={clientAccessLevel}
              onCreateClient={handleCreateClient}
              onUpdateClient={handleUpdateClient}
              onDeleteClient={handleDeleteClientRequest}
            />
          )}

          {activeSection === 'proposals' && (
            <ProposalsModule
              salesOrders={salesOrders}
              leads={scopedLeads}
              canEdit={canEditProposals}
              onCreateOrder={handleCreateOrder}
              onUpdateOrderStatus={handleUpdateOrderStatus}
              onDeleteOrder={handleDeleteOrderRequest}
              onConvertToInvoice={handleConvertOrderToInvoice}
              onOnboardClient={handleAutoOnboardClient}
            />
          )}

          {activeSection === 'client_portal' && (
            <ClientPortalView
              clients={clients}
              projects={scopedProjects}
              invoices={scopedInvoices}
              proofs={proofs}
              contracts={contracts}
              activeRole={effectiveRole}
              onApproveProof={handleApproveProof}
              onRequestProofRevision={handleRequestProofRevision}
              onPayInvoice={handlePayPortalInvoice}
              onSaveContracts={handleSaveContracts}
            />
          )}

          {activeSection === 'projects' && (
            <ProjectsModule
              projects={scopedProjects}
              tasks={tasks}
              clients={clients}
              proofs={proofs}
              approvals={approvals}
              defaultUnit={defaultUnit}
              currentUserName={linkedMember?.name || currentUserName}
              canEdit={canEditProjects}
              onOpenProjectTasks={(projectId) => {
                setFocusProjectId(projectId);
                setActiveSection('tasks');
              }}
              onCreateProject={handleCreateProject}
              onUpdateProject={handleUpdateProject}
              onDeleteProject={handleDeleteProjectRequest}
              onSaveProofs={handleSaveProofs}
              onApproveProof={handleApproveProof}
              onRequestProofRevision={handleRequestProofRevision}
              onCreateApproval={handleCreateApproval}
              onUpdateApprovalStatus={handleUpdateApprovalStatus}
              onDeleteApproval={handleDeleteApprovalRequest}
            />
          )}

          {activeSection === 'tasks' && (
            <TasksModule
              tasks={tasks}
              projects={scopedProjects}
              teamMembers={teamMembers}
              defaultUnit={defaultUnit}
              currentUserName={linkedMember?.name || currentUserName}
              canEdit={canEditProjects}
              initialProjectFilter={focusProjectId}
              onClearInitialProjectFilter={() => setFocusProjectId(null)}
              onCreateTask={handleCreateTask}
              onUpdateTaskStatus={handleUpdateTaskStatus}
              onToggleTaskTimer={handleToggleTaskTimer}
              onDeleteTask={handleDeleteTaskRequest}
            />
          )}

          {activeSection === 'workforce' && (
            <WorkforceModule
              teamMembers={teamMembers}
              projects={scopedProjects}
              attendance={attendance}
              leaveRequests={leaveRequests}
              timesheets={timesheets}
              payrollRecords={payrollRecords}
              hrDocuments={hrDocuments}
              currentUserUid={user.uid}
              currentUserName={linkedMember?.name || currentUserName}
              defaultUnit={defaultUnit}
              canAdmin={canAdminWorkforce}
              onCreateMember={handleCreateMember}
              onUpdateMember={handleUpdateMember}
              onDeleteMember={handleDeleteMemberRequest}
              onCreateLeave={handleCreateLeave}
              onUpdateLeaveStatus={handleUpdateLeaveStatus}
              onCreateTimesheet={handleCreateTimesheet}
              onCreatePayroll={handleCreatePayroll}
              onUpdatePayrollStatus={handleUpdatePayrollStatus}
              onCreateHrDocument={handleCreateHrDocument}
              onDeleteHrDocument={handleDeleteHrDocument}
            />
          )}

          {activeSection === 'finance' && (
            <FinanceModule
              invoices={scopedInvoices}
              expenses={scopedExpenses}
              retainers={retainers}
              clients={clients}
              projects={scopedProjects}
              teamMembers={teamMembers}
              timesheets={timesheets}
              proofs={proofs}
              defaultUnit={defaultUnit}
              canEdit={canEditFinance}
              onCreateInvoice={handleCreateInvoice}
              onUpdateInvoiceStatus={handleUpdateInvoiceStatus}
              onDeleteInvoice={handleDeleteInvoiceRequest}
              onSendReminder={handleSendInvoiceReminder}
              onCreateExpense={handleCreateExpense}
              onUpdateExpenseStatus={handleUpdateExpenseStatus}
              onDeleteExpense={handleDeleteExpenseRequest}
              onSaveRetainers={handleSaveRetainers}
            />
          )}

          {activeSection === 'audit_logs' && (
            <AuditLogsView erpAuditLog={erpAuditLog} crmHistory={scopedHistory} />
          )}

          {activeSection === 'settings' && (
            <ErpSettingsView
              activityConfig={activityConfig}
              activities={leadActivities}
              leads={leads}
              activityConfigSaving={activityConfigSaving}
              onSaveActivityConfig={handleSaveActivityConfig}
              lostReasons={lostReasons}
              lostReasonsSaving={lostReasonsSaving}
              onSaveLostReasons={handleSaveLostReasons}
              initialCrmTab={settingsCrmTab}
              onRequestConfirm={(dialog) =>
                setConfirmDialog({
                  ...dialog,
                  onConfirm: () =>
                    runConfirmAction(async () => {
                      await dialog.onConfirm();
                    }),
                })
              }
              isPrimaryAdmin={isPrimaryAdmin || isCrmAdmin}
              actualRole={actualRole}
              previewRole={previewRole}
              onPreviewRoleChange={setPreviewRole}
              integrations={integrations}
              onSaveIntegrations={handleSaveIntegrations}
            />
          )}
        </main>
      </div>

      {/* Global Search Modal (Cmd+K) */}
      <GlobalSearchModal
        open={searchOpen}
        onClose={() => setSearchOpen(false)}
        onNavigate={setActiveSection}
        allowedSections={effectiveRoleMeta.allowedSections}
        leads={leads}
        clients={clients}
        projects={projects}
        tasks={tasks}
        invoices={invoices}
        salesOrders={salesOrders}
        teamMembers={teamMembers}
      />

      {/* Confirmation Modal */}
      <ConfirmModal
        dialog={confirmDialog}
        busy={confirmBusy}
        onClose={() => !confirmBusy && setConfirmDialog(null)}
      />

      {/* Notification Pop-outs & Toast */}
      <LiveNotificationStack
        popouts={livePopouts}
        toast={toast}
        onDismissPopout={dismissPopout}
        onDismissToast={() => setToast(null)}
        onOpenPopout={(item) => {
          dismissPopout(item.id);
          if (!item.read) void handleMarkNotificationRead(item, true);
          if (item.linkedLeadId) {
            handleOpenLeadFromNotification(item.linkedLeadId);
          } else {
            setActiveSection('activities');
          }
        }}
      />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AksharErpApp />
    </ErrorBoundary>
  );
}
