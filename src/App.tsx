import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  Briefcase,
  Building2,
  CheckSquare,
  ClipboardCheck,
  Clock,
  Compass,
  Download,
  Flame,
  Kanban,
  LayoutGrid,
  ListTodo,
  LogIn,
  LogOut,
  Megaphone,
  MessageSquare,
  Network,
  Pause,
  ShoppingCart,
  Sparkles,
  Sun,
  Trophy,
  UserCog,
  Users,
  Wallet,
  Wrench,
  X,
  Zap,
} from 'lucide-react';
import { ErrorBoundary } from './components/ErrorBoundary';
import { ConfirmModal, type ConfirmDialogState } from './components/ConfirmModal';
import { AksharLogo } from './components/AksharLogo';
import { SignedOutLanding } from './components/SignedOutLanding';
import type { CrmSection } from './components/CrmOverview';
import { MyDayView, type MyDayShortcutOption } from './components/MyDayView';
import { CrmModule, type AssignableUserOption } from './components/CrmModule';
import { CrmOdooSuiteBar, type CrmSuiteTab } from './components/CrmOdooSuiteBar';
import { HrmsOdooExtensions } from './components/HrmsOdooExtensions';
import { ProjectsOdooExtensions } from './components/ProjectsOdooExtensions';
import { SalesOdooExtensions } from './components/SalesOdooExtensions';
import { TimesheetsModule } from './components/TimesheetsModule';
import { SocialMarketingModule } from './components/SocialMarketingModule';
import { computeProjectHealthBadge } from './lib/agencyErpInsights';
import { CrmActivitiesView } from './components/CrmActivitiesView';
import { LiveNotificationStack, NotificationBellPopover } from './components/NotificationPopout';
import { ErpAssistantBot } from './components/ErpAssistantBot';
import { HrmsModule } from './components/HrmsModule';
import { ProjectsModule } from './components/ProjectsModule';
import { DiscussionsModule } from './components/DiscussionsModule';
import { GamificationModule } from './components/GamificationModule';
import {
  LevelUpOverlay,
  XpGainBanner,
  type LevelUpCelebration,
  type XpGainBurst,
} from './components/GamificationEffects';
import { ClientsModule } from './components/ClientsModule';
import { FinanceModule } from './components/FinanceModule';
import { ApprovalsModule } from './components/ApprovalsModule';
import { TasksModule } from './components/TasksModule';
import { ProfileModule } from './components/ProfileModule';
import { RelationshipsModule } from './components/RelationshipsModule';
import { ModuleLauncher, type LauncherModuleItem } from './components/ModuleLauncher';
import { CommandPalette } from './components/CommandPalette';
import { HeaderQuickSwitcher } from './components/HeaderQuickSwitcher';
import { LoadingScreen } from './components/LoadingScreen';
import { FieldSalesModule } from './components/FieldSalesModule';
import { FieldServiceModule } from './components/FieldServiceModule';
import { OrdersInventoryModule } from './components/OrdersInventoryModule';
import { useInteractiveFx } from './components/InteractiveFxProvider';
import { LanguageSelector, useLanguage } from './lib/i18n';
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
  batchUpdateLeadActivitiesStatus,
  batchUpdateTasks,
  createAgencyMessage,
  createApproval,
  createAttendanceRecord,
  createClient,
  createCrmHistoryEntry,
  createDirectMessage,
  createExpense,
  createHrDocument,
  createHrHoliday,
  createInvoice,
  createLead,
  createLeadActivity,
  createLeaveRequest,
  createNotification,
  createPayrollRecord,
  createProject,
  createTask,
  createTeamMember,
  createTimesheetEntry,
  deleteAgencyMessage,
  deleteApproval,
  deleteAttendanceRecord,
  deleteClient,
  deleteDirectMessage,
  deleteExpense,
  deleteHrDocument,
  deleteHrHoliday,
  deleteInvoice,
  deleteLead,
  deleteLeadActivity,
  deleteLeaveRequest,
  deleteNotification,
  deleteNotificationsBatch,
  deletePayrollRecord,
  deleteProject,
  deleteTask,
  deleteTeamMember,
  deleteTimesheetEntry,
  fetchCollectionOnce,
  fetchDirectoryOnce,
  fetchOwnerOrSharedFieldsOnce,
  fetchOwnerOrSharedOnce,
  grantMemberCrmAdmin,
  markDirectMessageRead,
  moveLeadStage,
  saveUserMyDayShortcuts,
  setAgencyMessagePinned,
  setDirectMessagePinned,
  subscribeCollection,
  subscribeDirectory,
  subscribeDirectoryOrdered,
  subscribeOwnerOrShared,
  subscribeOwnerOrSharedFields,
  subscribeOwnTeamMembers,
  subscribeUserPreferences,
  syncAllDirectoryLinks,
  syncSelfMemberLink,
  syncUserToWorkforce,
  toggleTeamMemberActive,
  updateAgencyMessageBody,
  updateAgencyMessagePoll,
  updateAgencyMessageReactions,
  updateApprovalStatus,
  updateAttendanceRecord,
  updateClient,
  updateDirectMessageBody,
  updateDirectMessagePoll,
  updateDirectMessageReactions,
  updateExpenseStatus,
  updateInvoiceStatus,
  updateLead,
  updateLeadActivity,
  updateLeaveStatus,
  updatePayrollStatus,
  updateProject,
  updateProjectStatus,
  updateTask,
  updateTaskStatus,
  updateTeamMember,
  updateTeamMemberDepartments,
  updateTimesheetEntry,
  updateTimesheetStatus,
} from './lib/firestoreService';
import {
  adjustInventoryStock,
  createAmcContract,
  createEquipmentAsset,
  createFieldVisit,
  createInventoryItem,
  createSalesOrder,
  createServiceTicket,
  createTourPlan,
  deleteAmcContract,
  deleteEquipmentAsset,
  deleteFieldVisit,
  deleteInventoryItem,
  deleteSalesOrder,
  deleteServiceTicket,
  deleteTourPlan,
  fetchAmcContractsOnce,
  fetchEquipmentAssetsOnce,
  fetchFieldVisitsOnce,
  fetchInventoryItemsOnce,
  fetchSalesOrdersOnce,
  fetchServiceTicketsOnce,
  fetchTourPlansOnce,
  incrementTourPlanVisits,
  logAmcPreventiveVisit,
  markFieldVisitExpenseClaimed,
  confirmOrderWithStockDeduction,
  updateSalesOrderStatus,
  updateServiceTicketStatus,
  updateTourPlanStatus,
} from './lib/effezientService';
import { calculateEffezientBonusXp, generateDocCode } from './lib/effezientDomain';
import {
  planStockDeductionForOrder,
  recordRecentModule,
  togglePinnedModule,
} from './lib/effezientOps';
import {
  buildNextRecurringTaskPayload,
  formatRecurrenceSummary,
  isTaskRecurring,
  shouldSpawnNextOccurrence,
} from './lib/taskRecurrence';
import {
  ADMIN_ALERT_RECIPIENT_UID,
  buildActivityPatchFromTaskUpdate,
  buildErpAssistantContext,
  buildLeadRepairFields,
  buildLeadsCsv,
  buildTaskPatchFromActivityUpdate,
  buildTaskPayloadFromActivity,
  calculateAgencyLeaderboard,
  calculateTaskCheckOutPayload,
  calculateUserGamificationStats,
  canAutoDeleteNotification,
  computeShiftDurationSeconds,
  DEFAULT_MY_DAY_SHORTCUTS,
  detectIncomingNotifications,
  findActiveOpenShift,
  findEmployeesMissingCheckIn,
  findUnsyncedActivitiesForTasks,
  formatDurationSeconds,
  formatHoursCompact,
  formatUserFacingFirestoreError,
  getActivityElapsedSeconds,
  getAutoDeletableReadNotifications,
  getDailyTargetHours,
  getFunctionalTeamMeta,
  getLeadRecordType,
  getLocalDateIso,
  getReadableNotificationsForDelete,
  getTaskElapsedSeconds,
  hasModuleAccess,
  isCrmAdminSyncedForCaller,
  isFirestoreQuotaError,
  isTaskCheckedIn,
  isTeamMemberVisibleToCaller,
  isWorkforceAdminSyncedForCaller,
  filterOwnedOrSharedRecords,
  mapActivityStatusToTaskStatus,
  mapTaskStatusToActivityStatus,
  normalizeFunctionalTeam,
  normalizeMyDayShortcuts,
  PRIMARY_ADMIN_EMAIL,
  resolveUserPermissions,
  selectBestTeamMemberForUser,
  STAGE_LABELS,
  summarizeDailyShiftSessions,
} from './lib/domain';
import type {
  AgencyMessage,
  AgencyTask,
  AppNotification,
  ApprovalItem,
  ApprovalStatus,
  AttendanceRecord,
  BusinessUnit,
  ChatPoll,
  Client,
  CrmHistoryEntry,
  CustomActivityStatus,
  DirectMessage,
  ErpPermissionModule,
  Expense,
  ExpenseStatus,
  FunctionalTeam,
  HrDocument,
  HrHoliday,
  Invoice,
  InvoiceStatus,
  Lead,
  LeadActivityItem,
  LeadStage,
  LeaveRequest,
  LeaveStatus,
  MessageChannel,
  MyDayShortcutId,
  PayrollRecord,
  PayrollStatus,
  Project,
  ProjectStatus,
  TaskStatus,
  TaskPriority,
  TeamMember,
  TimesheetEntry,
  TimesheetStatus,
  WorkMode,
  WorkspaceUser,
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
} from './types/crm';

type AppSection =
  | CrmSection
  | 'rewards'
  | 'clients'
  | 'tasks'
  | 'projects'
  | 'timesheets'
  | 'socials'
  | 'approvals'
  | 'discussions'
  | 'finance'
  | 'notifications'
  | 'workforce'
  | 'relationships'
  | 'field-sales'
  | 'field-service'
  | 'orders'
  | 'profile';

const SECTION_TITLE_KEYS: Record<AppSection, string> = {
  overview: 'section.overview',
  rewards: 'section.rewards',
  leads: 'section.leads',
  opportunities: 'section.opportunities',
  activities: 'section.activities',
  clients: 'section.clients',
  tasks: 'section.tasksFull',
  projects: 'section.projects',
  timesheets: 'section.workforce',
  socials: 'section.discussions',
  approvals: 'section.approvals',
  discussions: 'section.discussionsFull',
  finance: 'section.finance',
  notifications: 'section.discussionsFull',
  workforce: 'section.workforce',
  relationships: 'section.relationships',
  'field-sales': 'section.fieldSales',
  'field-service': 'section.fieldService',
  orders: 'section.orders',
  profile: 'section.profile',
};

const SECTION_PERMISSION_MAP: Record<AppSection, ErpPermissionModule> = {
  overview: 'my_day',
  rewards: 'rewards',
  leads: 'crm',
  opportunities: 'crm',
  activities: 'crm',
  clients: 'clients',
  tasks: 'tasks',
  projects: 'projects',
  timesheets: 'workforce',
  socials: 'crm',
  approvals: 'approvals',
  discussions: 'discussions',
  finance: 'finance',
  notifications: 'notifications',
  workforce: 'workforce',
  relationships: 'my_day',
  'field-sales': 'crm',
  'field-service': 'projects',
  orders: 'finance',
  profile: 'my_day',
};

function formatTimeHHMM(date: Date): string {
  return `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;
}

function CrmApp() {
  const { t } = useLanguage();
  const { playSound } = useInteractiveFx();
  const [isCheckingAuth, setIsCheckingAuth] = useState(true);
  const [needsAuth, setNeedsAuth] = useState(true);
  const [user, setUser] = useState<User | null>(null);
  const [isLoggingIn, setIsLoggingIn] = useState(false);
  const [authNotice, setAuthNotice] = useState<string | null>(null);
  const [authSuccess, setAuthSuccess] = useState<string | null>(null);

  const [activeSection, setActiveSection] = useState<AppSection>('leads');
  const [showLauncher, setShowLauncher] = useState(true);
  const [crmSuiteTab, setCrmSuiteTab] = useState<CrmSuiteTab>('workspace');
  const [commandPaletteOpen, setCommandPaletteOpen] = useState(false);
  const [pinnedModuleIds, setPinnedModuleIds] = useState<string[]>([]);
  const [recentModuleIds, setRecentModuleIds] = useState<string[]>([]);
  const [discussionsInitialTab, setDiscussionsInitialTab] = useState<'chats' | 'alerts'>('chats');
  const [discussionsTabToken, setDiscussionsTabToken] = useState(0);
  const [selectedUnit, setSelectedUnit] = useState<'ALL' | BusinessUnit>('ALL');
  const [autoOpenCreate, setAutoOpenCreate] = useState<'lead' | 'opportunity' | null>(null);
  const [focusLeadId, setFocusLeadId] = useState<string | null>(null);
  const [autoOpenCreateTask, setAutoOpenCreateTask] = useState(false);
  const [focusTaskRequest, setFocusTaskRequest] = useState<{
    taskId: string;
    mode: 'view' | 'edit';
  } | null>(null);

  // Persist pinned favorite & recent launcher modules per user in localStorage (zero extra reads).
  useEffect(() => {
    const uidKey = user?.uid || 'anon';
    try {
      const savedPins = localStorage.getItem(`akshar_pinned_modules_${uidKey}`);
      const savedRecent = localStorage.getItem(`akshar_recent_modules_${uidKey}`);
      setPinnedModuleIds(savedPins ? JSON.parse(savedPins) : []);
      setRecentModuleIds(savedRecent ? JSON.parse(savedRecent) : []);
    } catch {
      setPinnedModuleIds([]);
      setRecentModuleIds([]);
    }
  }, [user?.uid]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCommandPaletteOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const handleTogglePinModule = useCallback(
    (moduleId: string) => {
      setPinnedModuleIds((prev) => {
        const next = togglePinnedModule(prev, moduleId);
        try {
          localStorage.setItem(`akshar_pinned_modules_${user?.uid || 'anon'}`, JSON.stringify(next));
        } catch {
          // Ignore storage quota issues.
        }
        return next;
      });
    },
    [user?.uid]
  );

  const openModuleFromNav = useCallback(
    (id: string) => {
      const section = id as AppSection;
      setActiveSection(section);
      setShowLauncher(false);
      setRecentModuleIds((prev) => {
        const next = recordRecentModule(prev, id);
        try {
          localStorage.setItem(`akshar_recent_modules_${user?.uid || 'anon'}`, JSON.stringify(next));
        } catch {
          // Ignore storage quota issues.
        }
        return next;
      });
    },
    [user?.uid]
  );

  const openDiscussionsTab = useCallback(
    (tab: 'chats' | 'alerts') => {
      setDiscussionsInitialTab(tab);
      setDiscussionsTabToken((n) => n + 1);
      openModuleFromNav('discussions');
    },
    [openModuleFromNav]
  );
  const [userShortcuts, setUserShortcuts] = useState<MyDayShortcutId[]>(DEFAULT_MY_DAY_SHORTCUTS);
  const [toast, setToast] = useState<{ text: string; tone: 'info' | 'error' } | null>(null);
  const [livePopouts, setLivePopouts] = useState<AppNotification[]>([]);
  const [assistantOpen, setAssistantOpen] = useState(false);
  const [assistantHidden, setAssistantHidden] = useState(false);
  const [xpBurst, setXpBurst] = useState<XpGainBurst | null>(null);
  const [levelUpCelebration, setLevelUpCelebration] = useState<LevelUpCelebration | null>(null);
  const xpHydratedRef = useRef(false);
  const prevXpRef = useRef(0);
  const prevLevelRef = useRef(1);
  const personalSeenIdsRef = useRef<Set<string>>(new Set());
  const personalInitRef = useRef(false);
  const popoutTimersRef = useRef<Map<string, number>>(new Map());
  const inFlightDeleteNotifIdsRef = useRef<Set<string>>(new Set());
  const deletedNotifIdsRef = useRef<Set<string>>(new Set());
  const autoDeletePopoutByIdRef = useRef<(id: string) => void>(() => {});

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

  const [confirmDialog, setConfirmDialog] = useState<ConfirmDialogState | null>(null);
  const [confirmBusy, setConfirmBusy] = useState(false);
  const [nowMs, setNowMs] = useState(() => Date.now());

  // Bounded live Firestore collections (free-tier friendly, zero composite indexes needed)
  const [leads, setLeads] = useState<Lead[]>([]);
  const [leadActivities, setLeadActivities] = useState<LeadActivityItem[]>([]);
  const [crmHistory, setCrmHistory] = useState<CrmHistoryEntry[]>([]);
  const [personalNotifications, setPersonalNotifications] = useState<AppNotification[]>([]);
  const [timesheets, setTimesheets] = useState<TimesheetEntry[]>([]);
  const [users, setUsers] = useState<WorkspaceUser[]>([]);
  const [teamMembers, setTeamMembers] = useState<TeamMember[]>([]);
  const [attendance, setAttendance] = useState<AttendanceRecord[]>([]);
  const [leaveRequests, setLeaveRequests] = useState<LeaveRequest[]>([]);
  const [payrollRecords, setPayrollRecords] = useState<PayrollRecord[]>([]);
  const [hrHolidays, setHrHolidays] = useState<HrHoliday[]>([]);
  const [hrDocuments, setHrDocuments] = useState<HrDocument[]>([]);
  const [clients, setClients] = useState<Client[]>([]);
  const [tasks, setTasks] = useState<AgencyTask[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);
  const [agencyMessages, setAgencyMessages] = useState<AgencyMessage[]>([]);
  const [directMessages, setDirectMessages] = useState<DirectMessage[]>([]);
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [approvals, setApprovals] = useState<ApprovalItem[]>([]);
  const [tourPlans, setTourPlans] = useState<TourPlan[]>([]);
  const [fieldVisits, setFieldVisits] = useState<FieldVisit[]>([]);
  const [serviceTickets, setServiceTickets] = useState<ServiceTicket[]>([]);
  const [amcContracts, setAmcContracts] = useState<AmcContract[]>([]);
  const [equipmentAssets, setEquipmentAssets] = useState<EquipmentAsset[]>([]);
  const [salesOrders, setSalesOrders] = useState<SalesOrder[]>([]);
  const [inventoryItems, setInventoryItems] = useState<InventoryItem[]>([]);
  const loadedLazyKeysRef = useRef<Set<string>>(new Set());
  const [quotaExceeded, setQuotaExceeded] = useState(false);
  const quotaNotifiedRef = useRef(false);
  const taskCheckInOutBusyRef = useRef<Set<string>>(new Set());
  const activityTimerBusyRef = useRef<Set<string>>(new Set());
  const syncActivitiesBusyRef = useRef(false);
  const shiftBusyRef = useRef(false);
  const [shiftBusy, setShiftBusy] = useState(false);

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
        setTimesheets([]);
        setAttendance([]);
        setLeaveRequests([]);
        setPayrollRecords([]);
        setHrHolidays([]);
        setHrDocuments([]);
        setClients([]);
        setProjects([]);
        setTasks([]);
        setInvoices([]);
        setExpenses([]);
        setApprovals([]);
        setAgencyMessages([]);
        setDirectMessages([]);
        setTourPlans([]);
        setFieldVisits([]);
        setServiceTickets([]);
        setAmcContracts([]);
        setEquipmentAssets([]);
        setSalesOrders([]);
        setInventoryItems([]);
        setPersonalNotifications([]);
        inFlightDeleteNotifIdsRef.current.clear();
        deletedNotifIdsRef.current.clear();
      }
    );
    return unsubscribe;
  }, []);

  useEffect(() => {
    if (needsAuth || !user?.uid) return;
    const uid = user.uid;
    const onSubError = handleSyncError;

    const unsubs = [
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
        onSubError,
        40
      ),
      subscribeDirectory<WorkspaceUser>('users', setUsers, onSubError, 40),
      subscribeDirectory<AgencyMessage>('messages', setAgencyMessages, onSubError, 40),
      subscribeOwnerOrShared<DirectMessage>(
        'directMessages',
        uid,
        'recipientUid',
        setDirectMessages,
        onSubError,
        50
      ),
      subscribeUserPreferences(
        uid,
        (remoteShortcuts) => {
          if (remoteShortcuts !== null) {
            const normalized = normalizeMyDayShortcuts(remoteShortcuts);
            setUserShortcuts(normalized);
            try {
              window.localStorage.setItem(`akshar_myday_shortcuts_${uid}`, JSON.stringify(normalized));
            } catch {
              // Ignore storage errors
            }
            return;
          }
          try {
            const cached = window.localStorage.getItem(`akshar_myday_shortcuts_${uid}`);
            if (cached) {
              setUserShortcuts(normalizeMyDayShortcuts(JSON.parse(cached)));
              return;
            }
          } catch {
            // Ignore malformed cache
          }
          setUserShortcuts(DEFAULT_MY_DAY_SHORTCUTS);
        },
        onSubError
      ),
    ];

    return () => {
      for (const unsub of unsubs) unsub();
      personalInitRef.current = false;
      personalSeenIdsRef.current = new Set();
    };
  }, [needsAuth, user?.uid, handleSyncError, enqueuePopouts]);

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
      isCrmAdminSyncedForCaller({
        userEmail: currentUserEmail,
        userUid: user?.uid || '',
        userMemberId: currentUserDoc?.memberId,
        members: teamMembers,
      }),
    [currentUserEmail, user?.uid, currentUserDoc?.memberId, teamMembers]
  );

  const isWorkforceAdmin = useMemo(
    () =>
      isCrmAdmin ||
      isWorkforceAdminSyncedForCaller({
        userEmail: currentUserEmail,
        userUid: user?.uid || '',
        userMemberId: currentUserDoc?.memberId,
        members: teamMembers,
      }),
    [isCrmAdmin, currentUserEmail, user?.uid, currentUserDoc?.memberId, teamMembers]
  );

  const hasUnsyncedSelfAdmin = Boolean(
    !isPrimaryAdmin &&
      !isCrmAdmin &&
      linkedMember &&
      linkedMember.active &&
      linkedMember.permissions?.crm === 'admin'
  );

  const needsPayroll =
    (!showLauncher &&
      (activeSection === 'workforce' ||
        activeSection === 'profile' ||
        activeSection === 'relationships')) ||
    assistantOpen;
  const needsHrDocs =
    !showLauncher &&
    (activeSection === 'workforce' ||
      activeSection === 'profile' ||
      activeSection === 'relationships');
  const needsHolidays =
    (!showLauncher && (activeSection === 'workforce' || activeSection === 'overview')) ||
    assistantOpen;
  const needsCrmHistory =
    (!showLauncher &&
      (activeSection === 'leads' ||
        activeSection === 'opportunities' ||
        activeSection === 'activities' ||
        activeSection === 'relationships')) ||
    assistantOpen;
  const needsFinance =
    (!showLauncher &&
      (activeSection === 'finance' || activeSection === 'relationships')) ||
    assistantOpen;
  const needsClients =
    (!showLauncher &&
      (activeSection === 'clients' ||
        activeSection === 'finance' ||
        activeSection === 'projects' ||
        activeSection === 'field-sales' ||
        activeSection === 'field-service' ||
        activeSection === 'orders' ||
        activeSection === 'relationships')) ||
    assistantOpen;
  const needsFieldSales =
    !showLauncher &&
    (activeSection === 'field-sales' ||
      activeSection === 'relationships' ||
      activeSection === 'overview');
  const needsFieldService =
    !showLauncher &&
    (activeSection === 'field-service' ||
      activeSection === 'relationships' ||
      activeSection === 'overview');
  const needsOrders =
    !showLauncher &&
    (activeSection === 'orders' ||
      activeSection === 'relationships' ||
      activeSection === 'overview');

  // Core workforce collections (tightly bounded, kept mounted once for RBAC, Check-In, My Day).
  useEffect(() => {
    if (needsAuth || !user?.uid) return;
    const uid = user.uid;
    const onSubError = handleSyncError;

    const unsubs = isWorkforceAdmin
      ? [
          subscribeDirectory<TeamMember>('teamMembers', setTeamMembers, onSubError, 80),
          subscribeDirectoryOrdered<TimesheetEntry>(
            'timesheets',
            'date',
            'desc',
            setTimesheets,
            onSubError,
            150
          ),
          subscribeDirectoryOrdered<AttendanceRecord>(
            'attendance',
            'date',
            'desc',
            setAttendance,
            onSubError,
            120
          ),
          subscribeDirectory<LeaveRequest>('leaveRequests', setLeaveRequests, onSubError, 60),
        ]
      : [
          subscribeOwnTeamMembers(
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
            onSubError,
            15
          ),
          subscribeOwnerOrShared<TimesheetEntry>(
            'timesheets',
            uid,
            'userId',
            (items) =>
              setTimesheets(
                filterOwnedOrSharedRecords(items, { uid, isAdmin: false }, (t, id) => t.userId === id)
                  .sort((a, b) => (b.date || '').localeCompare(a.date || '') || (b.checkInIso || '').localeCompare(a.checkInIso || ''))
              ),
            onSubError,
            150
          ),
          subscribeOwnerOrShared<AttendanceRecord>(
            'attendance',
            uid,
            'memberUserId',
            (items) =>
              setAttendance(
                filterOwnedOrSharedRecords(
                  items,
                  { uid, isAdmin: false },
                  (a, id) => a.memberUserId === id
                ).sort((a, b) => (b.date || '').localeCompare(a.date || ''))
              ),
            onSubError,
            120
          ),
          subscribeOwnerOrShared<LeaveRequest>(
            'leaveRequests',
            uid,
            'memberUserId',
            (items) =>
              setLeaveRequests(
                filterOwnedOrSharedRecords(
                  items,
                  { uid, isAdmin: false },
                  (lv, id) => lv.memberUserId === id
                )
              ),
            onSubError,
            30
          ),
        ];

    return () => {
      for (const unsub of unsubs) unsub();
    };
  }, [needsAuth, user?.uid, currentUserEmail, isWorkforceAdmin, handleSyncError]);

  // One-time session-cached HRMS fetches (switching tabs never re-reads collections!).
  useEffect(() => {
    if (needsAuth || !user?.uid) return;
    if (!needsPayroll && !needsHrDocs && !needsHolidays) return;
    const uid = user.uid;
    const roleTag = isWorkforceAdmin ? 'admin' : 'user';
    const loaded = loadedLazyKeysRef.current;

    if (needsHolidays) {
      const key = `${uid}:${roleTag}:hrHolidays`;
      if (!loaded.has(key)) {
        loaded.add(key);
        void fetchDirectoryOnce<HrHoliday>('hrHolidays', 40)
          .then(setHrHolidays)
          .catch((err) => {
            loaded.delete(key);
            handleSyncError(err);
          });
      }
    }
    if (needsPayroll) {
      const key = `${uid}:${roleTag}:payrollRecords`;
      if (!loaded.has(key)) {
        loaded.add(key);
        const promise = isWorkforceAdmin
          ? fetchDirectoryOnce<PayrollRecord>('payrollRecords', 40)
          : fetchOwnerOrSharedOnce<PayrollRecord>('payrollRecords', uid, 'employeeUid', 20).then(
              (items) =>
                filterOwnedOrSharedRecords(
                  items,
                  { uid, isAdmin: false },
                  (p, id) => p.employeeUid === id
                )
            );
        void promise
          .then(setPayrollRecords)
          .catch((err) => {
            loaded.delete(key);
            handleSyncError(err);
          });
      }
    }
    if (needsHrDocs) {
      const key = `${uid}:${roleTag}:hrDocuments`;
      if (!loaded.has(key)) {
        loaded.add(key);
        const promise = isWorkforceAdmin
          ? fetchDirectoryOnce<HrDocument>('hrDocuments', 40)
          : fetchOwnerOrSharedOnce<HrDocument>('hrDocuments', uid, 'employeeUid', 20).then(
              (items) =>
                filterOwnedOrSharedRecords(
                  items,
                  { uid, isAdmin: false },
                  (d, id) => d.employeeUid === id
                )
            );
        void promise
          .then(setHrDocuments)
          .catch((err) => {
            loaded.delete(key);
            handleSyncError(err);
          });
      }
    }
  }, [
    needsAuth,
    user?.uid,
    isWorkforceAdmin,
    needsPayroll,
    needsHrDocs,
    needsHolidays,
    handleSyncError,
  ]);

  // Core business collections (tightly bounded live sync for My Day, CRM, Gamification).
  useEffect(() => {
    if (needsAuth || !user?.uid) return;
    const uid = user.uid;
    const onSubError = handleSyncError;

    const unsubs = isCrmAdmin
      ? [
          subscribeDirectory<Lead>('leads', setLeads, onSubError, 80),
          subscribeDirectory<LeadActivityItem>('leadActivities', setLeadActivities, onSubError, 80),
          subscribeDirectory<AgencyTask>('tasks', setTasks, onSubError, 80),
          subscribeDirectory<Project>('projects', setProjects, onSubError, 60),
          subscribeDirectory<ApprovalItem>('approvals', setApprovals, onSubError, 50),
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
            onSubError,
            50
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
            onSubError,
            50
          ),
          subscribeOwnerOrSharedFields<AgencyTask>(
            'tasks',
            uid,
            ['assignedToUid', 'checkedInByUid'],
            (items) =>
              setTasks(
                filterOwnedOrSharedRecords(
                  items,
                  { uid, isAdmin: false },
                  (tk, id) => tk.assignedToUid === id || tk.checkedInByUid === id
                )
              ),
            onSubError,
            50
          ),
          subscribeOwnerOrShared<Project>(
            'projects',
            uid,
            'assignedToUid',
            (items) =>
              setProjects(
                filterOwnedOrSharedRecords(
                  items,
                  { uid, isAdmin: false },
                  (p, id) => p.assignedToUid === id
                )
              ),
            onSubError,
            40
          ),
          subscribeCollection<ApprovalItem>(
            'approvals',
            uid,
            (items) => setApprovals(filterOwnedOrSharedRecords(items, { uid, isAdmin: false })),
            onSubError,
            30
          ),
        ];

    return () => {
      for (const unsub of unsubs) unsub();
    };
  }, [needsAuth, user?.uid, isCrmAdmin, handleSyncError, enqueuePopouts]);

  // One-time session-cached business fetches (history, clients, invoices, expenses).
  useEffect(() => {
    if (needsAuth || !user?.uid) return;
    if (!needsCrmHistory && !needsFinance && !needsClients) return;
    const uid = user.uid;
    const roleTag = isCrmAdmin ? 'admin' : 'user';
    const loaded = loadedLazyKeysRef.current;

    if (needsCrmHistory) {
      const key = `${uid}:${roleTag}:crmHistory`;
      if (!loaded.has(key)) {
        loaded.add(key);
        const promise = isCrmAdmin
          ? fetchDirectoryOnce<CrmHistoryEntry>('crmHistory', 50)
          : fetchOwnerOrSharedFieldsOnce<CrmHistoryEntry>(
              'crmHistory',
              uid,
              ['assignedToUid', 'actorUid'],
              30
            ).then((items) =>
              filterOwnedOrSharedRecords(
                items,
                { uid, isAdmin: false },
                (h, id) => h.assignedToUid === id || h.actorUid === id
              )
            );
        void promise
          .then(setCrmHistory)
          .catch((err) => {
            loaded.delete(key);
            handleSyncError(err);
          });
      }
    }
    if (needsClients) {
      const key = `${uid}:${roleTag}:clients`;
      if (!loaded.has(key)) {
        loaded.add(key);
        const promise = isCrmAdmin
          ? fetchDirectoryOnce<Client>('clients', 60)
          : fetchCollectionOnce<Client>('clients', uid, 40).then((items) =>
              filterOwnedOrSharedRecords(items, { uid, isAdmin: false })
            );
        void promise
          .then(setClients)
          .catch((err) => {
            loaded.delete(key);
            handleSyncError(err);
          });
      }
    }
    if (needsFinance) {
      const invKey = `${uid}:${roleTag}:invoices`;
      if (!loaded.has(invKey)) {
        loaded.add(invKey);
        const promise = isCrmAdmin
          ? fetchDirectoryOnce<Invoice>('invoices', 60)
          : fetchCollectionOnce<Invoice>('invoices', uid, 40).then((items) =>
              filterOwnedOrSharedRecords(items, { uid, isAdmin: false })
            );
        void promise
          .then(setInvoices)
          .catch((err) => {
            loaded.delete(invKey);
            handleSyncError(err);
          });
      }
      const expKey = `${uid}:${roleTag}:expenses`;
      if (!loaded.has(expKey)) {
        loaded.add(expKey);
        const promise = isCrmAdmin
          ? fetchDirectoryOnce<Expense>('expenses', 60)
          : fetchCollectionOnce<Expense>('expenses', uid, 40).then((items) =>
              filterOwnedOrSharedRecords(items, { uid, isAdmin: false })
            );
        void promise
          .then(setExpenses)
          .catch((err) => {
            loaded.delete(expKey);
            handleSyncError(err);
          });
      }
    }
  }, [needsAuth, user?.uid, isCrmAdmin, needsCrmHistory, needsFinance, needsClients, handleSyncError]);

  // Lazy one-time fetches for Effezient Field Sales, Field Service & Orders/Inventory modules.
  useEffect(() => {
    if (needsAuth || !user?.uid) return;
    if (!needsFieldSales && !needsFieldService && !needsOrders) return;
    const uid = user.uid;
    const roleTag = isCrmAdmin ? 'admin' : 'user';
    const loaded = loadedLazyKeysRef.current;

    const loadOnce = <T,>(suffix: string, loader: () => Promise<T>, setter: (val: T) => void) => {
      const key = `${uid}:${roleTag}:${suffix}`;
      if (loaded.has(key)) return;
      loaded.add(key);
      void loader()
        .then(setter)
        .catch((err) => {
          loaded.delete(key);
          handleSyncError(err);
        });
    };

    if (needsFieldSales) {
      loadOnce('tourPlans', () => fetchTourPlansOnce(isCrmAdmin, uid), setTourPlans);
      loadOnce('fieldVisits', () => fetchFieldVisitsOnce(isCrmAdmin, uid), setFieldVisits);
    }
    if (needsFieldService) {
      loadOnce('serviceTickets', () => fetchServiceTicketsOnce(isCrmAdmin, uid), setServiceTickets);
      loadOnce('amcContracts', () => fetchAmcContractsOnce(isCrmAdmin, uid), setAmcContracts);
      loadOnce('equipmentAssets', () => fetchEquipmentAssetsOnce(isCrmAdmin, uid), setEquipmentAssets);
    }
    if (needsOrders) {
      loadOnce('salesOrders', () => fetchSalesOrdersOnce(isCrmAdmin, uid), setSalesOrders);
      loadOnce('inventoryItems', () => fetchInventoryItemsOnce(isCrmAdmin, uid), setInventoryItems);
    }
  }, [needsAuth, user?.uid, isCrmAdmin, needsFieldSales, needsFieldService, needsOrders, handleSyncError]);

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
            `Read & deleted ${eligibleIds.length} notification${eligibleIds.length === 1 ? '' : 's'} permanently.`
          );
        }
      } catch (err) {
        if (isFirestoreQuotaError(err)) {
          setQuotaExceeded(true);
        }
      } finally {
        for (const id of eligibleIds) inFlightDeleteNotifIdsRef.current.delete(id);
      }
    },
    [user?.uid, isCrmAdmin, quotaExceeded, showToast]
  );

  useEffect(() => {
    autoDeletePopoutByIdRef.current = (id: string) => {
      const target = notifications.find((n) => n.id === id);
      if (target) {
        void deleteNotificationsPermanently([target]);
      }
    };
  }, [notifications, deleteNotificationsPermanently]);

  // Sweep any previously marked-read notifications/alerts permanently from Firestore
  useEffect(() => {
    if (!user?.uid || quotaExceeded || notifications.length === 0) return;
    const alreadyRead = getAutoDeletableReadNotifications(notifications, {
      uid: user.uid,
      isCrmAdmin,
    });
    if (alreadyRead.length > 0) {
      void deleteNotificationsPermanently(alreadyRead);
    }
  }, [user?.uid, isCrmAdmin, quotaExceeded, notifications, deleteNotificationsPermanently]);

  const userGamification = useMemo(() => {
    if (!user?.uid) {
      return {
        totalXp: 0,
        level: 1,
        levelTitle: 'Rookie Creator',
        levelProgressPercent: 0,
        attendanceStreak: 0,
        badges: [],
      };
    }
    const base = calculateUserGamificationStats({
      userUid: user.uid,
      userName: linkedMember?.name || currentUserName,
      memberId: linkedMember?.id,
      leads,
      activities: leadActivities,
      attendance,
      projects,
      approvals,
      messages: agencyMessages,
    });
    const bonusXp = calculateEffezientBonusXp({
      visits: fieldVisits,
      tickets: serviceTickets,
      orders: salesOrders,
    });
    const combinedXp = base.totalXp + bonusXp;
    const derivedLevel = Math.max(1, Math.floor(combinedXp / 250) + 1);
    return {
      ...base,
      totalXp: combinedXp,
      level: Math.max(base.level, derivedLevel),
      levelProgressPercent: bonusXp > 0 ? Math.min(100, Math.round((combinedXp % 250) / 2.5)) : base.levelProgressPercent,
    };
  }, [
    user?.uid,
    linkedMember,
    currentUserName,
    leads,
    leadActivities,
    attendance,
    projects,
    approvals,
    agencyMessages,
    fieldVisits,
    serviceTickets,
    salesOrders,
  ]);

  useEffect(() => {
    if (!user?.uid) {
      xpHydratedRef.current = false;
      prevXpRef.current = 0;
      prevLevelRef.current = 1;
      return;
    }
    if (!xpHydratedRef.current) {
      if (
        leads.length > 0 ||
        leadActivities.length > 0 ||
        attendance.length > 0 ||
        projects.length > 0 ||
        approvals.length > 0 ||
        agencyMessages.length > 0
      ) {
        xpHydratedRef.current = true;
        prevXpRef.current = userGamification.totalXp;
        prevLevelRef.current = userGamification.level;
      }
      return;
    }

    const delta = userGamification.totalXp - prevXpRef.current;
    if (delta > 0) {
      playSound(userGamification.level > prevLevelRef.current ? 'levelup' : 'success');
      setXpBurst({
        id: Date.now(),
        amount: delta,
        label: userGamification.level > prevLevelRef.current ? 'Level up bonus!' : 'Great momentum',
      });
    }
    if (userGamification.level > prevLevelRef.current) {
      setLevelUpCelebration({
        id: Date.now() + 1,
        level: userGamification.level,
        levelTitle: userGamification.levelTitle,
      });
    }
    prevXpRef.current = userGamification.totalXp;
    prevLevelRef.current = userGamification.level;
  }, [
    user?.uid,
    userGamification.totalXp,
    userGamification.level,
    userGamification.levelTitle,
    leads.length,
    leadActivities.length,
    attendance.length,
    projects.length,
    approvals.length,
    agencyMessages.length,
    playSound,
  ]);

  const agencyLeaderboardTop = useMemo(() => {
    if (!assistantOpen) return [];
    return calculateAgencyLeaderboard({
      members: teamMembers,
      leads,
      activities: leadActivities,
      attendance,
      projects,
      approvals,
      messages: agencyMessages,
    })
      .slice(0, 8)
      .map((row) => ({
        name: row.name,
        role: row.role,
        teamLabel: row.teamLabel,
        level: row.level,
        totalXp: row.totalXp,
        wonDeals: row.wonDeals,
        completedActivities: row.completedActivities,
      }));
  }, [
    assistantOpen,
    teamMembers,
    leads,
    leadActivities,
    attendance,
    projects,
    approvals,
    agencyMessages,
  ]);

  const assignableUsers = useMemo<AssignableUserOption[]>(() => {
    const map = new Map<string, AssignableUserOption>();
    if (user?.uid) {
      map.set(user.uid, {
        uid: user.uid,
        name: linkedMember?.name || currentUserName,
        email: currentUserEmail,
        role: linkedMember?.role || 'Agency Member',
      });
    }
    for (const u of users) {
      if (!u.active) continue;
      const uid = u.uid || u.id;
      if (!uid) continue;
      if (!map.has(uid)) {
        map.set(uid, {
          uid,
          name: u.displayName || u.email || 'Agency Member',
          email: (u.email || '').trim().toLowerCase(),
          role: u.role,
        });
      }
    }
    for (const m of teamMembers) {
      if (!m.active) continue;
      const uid = m.linkedUserId || m.id;
      if (!uid) continue;
      if (!map.has(uid)) {
        map.set(uid, {
          uid,
          name: m.name,
          email: (m.email || '').trim().toLowerCase(),
          role: m.role,
        });
      }
    }
    return Array.from(map.values());
  }, [user?.uid, linkedMember, currentUserName, currentUserEmail, users, teamMembers]);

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

  const runningTask = useMemo(() => {
    if (!user?.uid) return null;
    return (
      tasks.find(
        (t) =>
          isTaskCheckedIn(t) &&
          (t.checkedInByUid === user.uid ||
            (!t.checkedInByUid && (t.assignedToUid === user.uid || t.ownerId === user.uid)))
      ) || null
    );
  }, [tasks, user?.uid]);

  const todayIsoForAttendance = getLocalDateIso(nowMs);

  const openShift = useMemo(() => {
    if (!user?.uid) return null;
    return findActiveOpenShift(timesheets, user.uid, linkedMember?.id, todayIsoForAttendance);
  }, [timesheets, user?.uid, linkedMember?.id, todayIsoForAttendance]);

  useEffect(() => {
    if (!runningActivity && !runningTask && !openShift) return;
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [runningActivity, runningTask, openShift]);

  const shiftElapsedSeconds = useMemo(() => {
    if (!openShift) return 0;
    return computeShiftDurationSeconds(openShift, nowMs);
  }, [openShift, nowMs]);

  const activityElapsedSeconds = useMemo(() => {
    if (!runningActivity) return 0;
    return getActivityElapsedSeconds(runningActivity, nowMs);
  }, [runningActivity, nowMs]);

  const taskElapsedSeconds = useMemo(() => {
    if (!runningTask) return 0;
    return getTaskElapsedSeconds(runningTask, nowMs);
  }, [runningTask, nowMs]);

  const scopedLeads = useMemo(() => {
    if (selectedUnit === 'ALL') return leads;
    return leads.filter((l) => (l.businessUnit ?? 'ADCA') === selectedUnit);
  }, [leads, selectedUnit]);

  const scopedActivities = useMemo(() => {
    if (selectedUnit === 'ALL') return leadActivities;
    return leadActivities.filter((a) => (a.businessUnit ?? 'ADCA') === selectedUnit);
  }, [leadActivities, selectedUnit]);

  const scopedHistory = useMemo(() => {
    if (selectedUnit === 'ALL') return crmHistory;
    return crmHistory.filter((h) => !h.businessUnit || h.businessUnit === selectedUnit);
  }, [crmHistory, selectedUnit]);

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
  const dailyTargetHours = getDailyTargetHours(linkedMember?.weeklyCapacityHours);
  const todayCheckInStatus = useMemo(() => {
    if (!user?.uid) {
      return { hasCheckedInToday: false, workedHours: 0 };
    }
    const myShifts = timesheets.filter(
      (t) =>
        t.date === todayIsoForAttendance &&
        t.source === 'shift' &&
        (t.userId === user.uid || (linkedMember && t.memberId === linkedMember.id))
    );
    const myAtt = attendance.filter(
      (a) =>
        a.date === todayIsoForAttendance &&
        a.status !== 'absent' &&
        a.status !== 'on_leave' &&
        (a.memberUserId === user.uid || (linkedMember && a.memberId === linkedMember.id))
    );
    const shiftSummary =
      myShifts.length > 0
        ? summarizeDailyShiftSessions(myShifts, linkedMember?.workMode || 'office')
        : null;
    const completedHours = Math.max(
      shiftSummary?.totalShiftHours ?? 0,
      myAtt[0]?.hoursWorked ?? 0
    );
    const liveHours = openShift ? shiftElapsedSeconds / 3600 : 0;
    return {
      hasCheckedInToday: myShifts.length > 0 || myAtt.length > 0,
      workedHours: Math.round((completedHours + liveHours) * 100) / 100,
    };
  }, [user?.uid, linkedMember, timesheets, attendance, todayIsoForAttendance, openShift, shiftElapsedSeconds]);
  const notCheckedInMembers = useMemo(() => {
    if (!isCrmAdmin) return [];
    return findEmployeesMissingCheckIn({
      members: teamMembers,
      attendance,
      timesheets,
      leaveRequests,
      dateIso: todayIsoForAttendance,
    });
  }, [isCrmAdmin, teamMembers, attendance, timesheets, leaveRequests, todayIsoForAttendance]);
  const activeMemberCount = useMemo(
    () => teamMembers.filter((m) => m.active).length,
    [teamMembers]
  );
  const suggestedOwners = useMemo(
    () => assignableUsers.map((u) => u.name),
    [assignableUsers]
  );

  // --- Auth Handlers ---

  const handleEmailSignIn = async (email: string, password: string) => {
    setIsLoggingIn(true);
    setAuthNotice(null);
    setAuthSuccess(null);
    try {
      const result = await emailSignIn(email, password);
      setUser(result.user);
      setNeedsAuth(false);
      setShowLauncher(true);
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
      setShowLauncher(true);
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
    setPersonalNotifications([]);
    setLivePopouts([]);
    setAssistantOpen(false);
    personalInitRef.current = false;
    personalSeenIdsRef.current = new Set();
    for (const timer of popoutTimersRef.current.values()) window.clearTimeout(timer);
    popoutTimersRef.current.clear();
    setTimesheets([]);
    setUsers([]);
    setTeamMembers([]);
    setAttendance([]);
    setLeaveRequests([]);
    setPayrollRecords([]);
    setHrHolidays([]);
    setHrDocuments([]);
    setClients([]);
    setTasks([]);
    setProjects([]);
    setAgencyMessages([]);
    setDirectMessages([]);
    setInvoices([]);
    setExpenses([]);
    setApprovals([]);
    setTourPlans([]);
    setFieldVisits([]);
    setServiceTickets([]);
    setAmcContracts([]);
    setEquipmentAssets([]);
    setSalesOrders([]);
    setInventoryItems([]);
    setFocusLeadId(null);
    setActiveSection('overview');
    setShowLauncher(true);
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

  // Admin ERP Alerts feature removed per user request (kept as a no-op stub for handler compatibility).
  const notifyAdmins = useCallback(
    async (_params: {
      module: string;
      title: string;
      body: string;
      linkedLeadId?: string;
      linkedActivityId?: string;
    }) => {
      return;
    },
    []
  );

  // --- Multi-Session Daily Check-In / Check-Out Handlers ---

  const handleCheckIn = async (workMode: WorkMode) => {
    if (!user?.uid || shiftBusyRef.current) return;
    const now = new Date();
    const todayIso = getLocalDateIso(now);
    const existingOpen = findActiveOpenShift(timesheets, user.uid, linkedMember?.id, todayIso);
    if (existingOpen) {
      const whenLabel =
        existingOpen.date && existingOpen.date !== todayIso
          ? `${existingOpen.date} at ${existingOpen.checkInTime}`
          : existingOpen.checkInTime;
      showToast(`You already have an active shift started ${whenLabel}. Check out first.`, 'error');
      return;
    }

    shiftBusyRef.current = true;
    setShiftBusy(true);
    try {
      const checkInTime = formatTimeHHMM(now);
      const memberId = linkedMember?.id || user.uid;
      const memberName = (linkedMember?.name || currentUserName || 'Team Member').trim().slice(0, 100);
      const teamMeta = getFunctionalTeamMeta(linkedMember?.department || 'operation');

      const priorTodayShifts = timesheets.filter(
        (t) =>
          t.date === todayIso &&
          t.source === 'shift' &&
          (t.userId === user.uid || (Boolean(linkedMember?.id) && t.memberId === linkedMember?.id))
      );
      const sessionNumber = priorTodayShifts.length + 1;

      await createTimesheetEntry(user.uid, {
        userId: user.uid,
        memberId,
        memberName,
        date: todayIso,
        source: 'shift',
        workMode,
        checkInIso: now.toISOString(),
        checkOutIso: '',
        checkInTime,
        checkOutTime: '',
        durationSeconds: 0,
        hours: 0,
        status: 'open',
        linkedLeadId: '',
        linkedActivityId: '',
        activityTitle: `Shift Session #${sessionNumber}`,
        businessUnit: teamMeta.businessUnit,
        functionalTeam: teamMeta.id,
        notes: `Check-in session #${sessionNumber} (${workMode}).`,
      });

      const summary = summarizeDailyShiftSessions(
        [
          ...priorTodayShifts,
          {
            id: 'pending-open',
            checkInIso: now.toISOString(),
            checkOutIso: '',
            checkInTime,
            checkOutTime: '',
            durationSeconds: 0,
            hours: 0,
            workMode,
            status: 'open' as const,
          },
        ],
        workMode
      );

      const existingAttendance = attendance.find(
        (a) =>
          a.date === todayIso &&
          (a.memberUserId === user.uid ||
            (Boolean(linkedMember?.id) && a.memberId === linkedMember?.id))
      );

      let attendanceSynced = true;
      try {
        if (existingAttendance) {
          await updateAttendanceRecord(existingAttendance.id, {
            status: summary.attendanceStatus,
            checkIn: summary.firstCheckInTime || checkInTime,
            hoursWorked: summary.totalShiftHours,
            workMode,
            calculatedFromShift: true,
            notes: `${summary.sessionCount} shift session${summary.sessionCount === 1 ? '' : 's'} · active session #${sessionNumber} started at ${checkInTime}.`.slice(0, 500),
          });
        } else {
          await createAttendanceRecord(user.uid, {
            memberId,
            memberName,
            memberUserId: user.uid,
            date: todayIso,
            status: summary.attendanceStatus,
            checkIn: checkInTime,
            checkOut: '',
            hoursWorked: 0,
            workMode,
            calculatedFromShift: true,
            businessUnit: teamMeta.businessUnit,
            functionalTeam: teamMeta.id,
            notes: `Shift session #${sessionNumber} started at ${checkInTime}.`.slice(0, 500),
          });
        }
      } catch (err) {
        attendanceSynced = false;
        console.error('Attendance summary sync failed during check-in:', err);
      }

      void notifyAdmins({
        module: 'Attendance',
        title: `${memberName} checked in (Session #${sessionNumber})`,
        body: `Checked in at ${checkInTime} (${workMode}). ${priorTodayShifts.length > 0 ? `Prior hours today: ${formatHoursCompact(summary.totalShiftHours)}.` : 'First session of the day.'}`,
      });
      showToast(
        attendanceSynced
          ? `Checked in (Session #${sessionNumber}) at ${checkInTime} (${workMode}).`
          : `Checked in (Session #${sessionNumber}) at ${checkInTime}, but daily attendance summary could not update.`,
        attendanceSynced ? 'info' : 'error'
      );
    } catch (err) {
      console.error('Check-in failed:', err);
      showToast(formatUserFacingFirestoreError(err, 'Could not check in. Please try again.'), 'error');
    } finally {
      shiftBusyRef.current = false;
      setShiftBusy(false);
    }
  };

  const handleCheckOut = async (shift: TimesheetEntry) => {
    if (!user?.uid || shiftBusyRef.current) return;
    const liveShift = timesheets.find((t) => t.id === shift.id) || shift;
    if (liveShift.status !== 'open') {
      showToast('This shift is already checked out.', 'info');
      return;
    }

    shiftBusyRef.current = true;
    setShiftBusy(true);
    try {
      const now = new Date();
      const shiftDate = liveShift.date || getLocalDateIso(now);
      const checkOutTime = formatTimeHHMM(now);
      const durationSeconds = computeShiftDurationSeconds(liveShift, now.getTime());
      const hours = Math.min(24, Math.round((durationSeconds / 3600) * 100) / 100);
      const memberId = liveShift.memberId || linkedMember?.id || user.uid;
      const memberName = (liveShift.memberName || linkedMember?.name || currentUserName || 'Team Member').trim().slice(0, 100);
      const teamMeta = getFunctionalTeamMeta(liveShift.functionalTeam || linkedMember?.department || 'operation');
      const checkOutIso = now.toISOString();

      await updateTimesheetEntry(liveShift.id, {
        checkOutIso,
        checkOutTime,
        durationSeconds,
        hours,
        status: 'submitted',
      });

      const dayShiftsAfter = timesheets
        .filter(
          (t) =>
            t.date === shiftDate &&
            t.source === 'shift' &&
            (t.userId === user.uid || (Boolean(linkedMember?.id) && t.memberId === linkedMember?.id))
        )
        .map((t) =>
          t.id === liveShift.id
            ? {
                ...t,
                checkOutIso,
                checkOutTime,
                durationSeconds,
                hours,
                status: 'submitted' as const,
              }
            : t
        );

      // Ensure the checked-out shift is always included even if local list hadn't refreshed yet
      if (!dayShiftsAfter.some((t) => t.id === liveShift.id)) {
        dayShiftsAfter.push({
          ...liveShift,
          checkOutIso,
          checkOutTime,
          durationSeconds,
          hours,
          status: 'submitted' as const,
        });
      }

      const summary = summarizeDailyShiftSessions(dayShiftsAfter, liveShift.workMode || 'office');

      const existingAttendance = attendance.find(
        (a) =>
          a.date === shiftDate &&
          (a.memberUserId === user.uid ||
            (Boolean(linkedMember?.id) && a.memberId === linkedMember?.id))
      );

      const sessionNote = `${summary.sessionCount} session${summary.sessionCount === 1 ? '' : 's'} · total ${formatHoursCompact(summary.totalShiftHours)} (${summary.firstCheckInTime || liveShift.checkInTime} → ${checkOutTime}).`.slice(0, 500);

      let attendanceSynced = true;
      try {
        if (existingAttendance) {
          await updateAttendanceRecord(existingAttendance.id, {
            status: summary.attendanceStatus,
            checkIn: summary.firstCheckInTime || liveShift.checkInTime,
            checkOut: summary.lastCheckOutTime || checkOutTime,
            hoursWorked: summary.totalShiftHours,
            workMode: liveShift.workMode || 'office',
            calculatedFromShift: true,
            notes: sessionNote,
          });
        } else {
          await createAttendanceRecord(user.uid, {
            memberId,
            memberName,
            memberUserId: user.uid,
            date: shiftDate,
            status: summary.attendanceStatus,
            checkIn: summary.firstCheckInTime || liveShift.checkInTime,
            checkOut: summary.lastCheckOutTime || checkOutTime,
            hoursWorked: summary.totalShiftHours,
            workMode: liveShift.workMode || 'office',
            calculatedFromShift: true,
            businessUnit: teamMeta.businessUnit,
            functionalTeam: teamMeta.id,
            notes: sessionNote,
          });
        }
      } catch (err) {
        attendanceSynced = false;
        console.error('Attendance summary sync failed during check-out:', err);
      }

      void notifyAdmins({
        module: 'Attendance',
        title: `${memberName} checked out (${formatHoursCompact(hours)})`,
        body: `Checked out at ${checkOutTime} (${liveShift.workMode}). Session: ${formatDurationSeconds(durationSeconds)}. Total across ${summary.sessionCount} session${summary.sessionCount === 1 ? '' : 's'} on ${shiftDate}: ${formatHoursCompact(summary.totalShiftHours)}.`,
      });
      const dayLabel = shiftDate === getLocalDateIso(now) ? 'today' : `for ${shiftDate}`;
      showToast(
        attendanceSynced
          ? `Checked out at ${checkOutTime} (+${formatDurationSeconds(durationSeconds)}). Total ${dayLabel}: ${formatHoursCompact(summary.totalShiftHours)}.`
          : `Checked out at ${checkOutTime} (+${formatDurationSeconds(durationSeconds)}), but daily attendance summary could not update.`,
        attendanceSynced ? 'info' : 'error'
      );
    } catch (err) {
      console.error('Check-out failed:', err);
      showToast(formatUserFacingFirestoreError(err, 'Could not check out. Please try again.'), 'error');
    } finally {
      shiftBusyRef.current = false;
      setShiftBusy(false);
    }
  };

  // --- CRM Lead & Opportunity Handlers ---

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
      summary: `Created ${entityType} "${data.title}" (${STAGE_LABELS[data.stage] ?? data.stage})${data.leadOwner ? ` · Owner: ${data.leadOwner}` : ''}.`,
      assignedToUid: data.assignedToUid || '',
      businessUnit: data.businessUnit || 'ADCA',
    });
    void notifyAdmins({
      module: entityType === 'opportunity' ? 'Opportunities' : 'Leads',
      title: `Created ${entityType}: ${data.company}`,
      body: `Created ${entityType} "${data.title}" (${STAGE_LABELS[data.stage] ?? data.stage})${data.leadOwner ? ` · Owner: ${data.leadOwner}` : ''}.`,
      linkedLeadId: newId,
    });
    if (data.assignedToUid && data.assignedToUid !== user.uid) {
      void sendSystemNotification({
        recipientUid: data.assignedToUid,
        recipientName: data.leadOwner || 'Team Member',
        recipientEmail: data.assignedToEmail || '',
        category: 'lead_assigned',
        title: `New ${data.recordType === 'lead' ? 'lead' : 'opportunity'} assigned: ${data.company}`,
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
    const repairFields = buildLeadRepairFields(previous);
    const mergedPayload = { ...repairFields, ...data };
    try {
      await updateLead(id, mergedPayload);
    } catch (err) {
      showToast(formatUserFacingFirestoreError(err, 'Could not update lead.'), 'error');
      throw err;
    }

    const nextEntityType =
      (data.recordType ?? previousType ?? 'lead') === 'opportunity' ? 'opportunity' : 'lead';
    const label = data.company || previous?.company || 'CRM Record';
    const assignedToUid = data.assignedToUid ?? previous?.assignedToUid ?? '';
    const businessUnit = data.businessUnit ?? previous?.businessUnit ?? 'ADCA';

    if (data.recordType === 'opportunity' && data.convertedAt) {
      void logCrmHistory({
        entityType: 'opportunity',
        entityId: id,
        leadId: id,
        entityLabel: label,
        action: 'converted',
        summary: `Converted lead "${previous?.title || data.title || label}" to Opportunity (${STAGE_LABELS[data.stage || 'qualified'] ?? data.stage ?? 'Qualified'}).`,
        assignedToUid,
        businessUnit,
      });
    } else if (data.recordType === 'lead' && previousType === 'opportunity') {
      void logCrmHistory({
        entityType: 'lead',
        entityId: id,
        leadId: id,
        entityLabel: label,
        action: 'stage_changed',
        summary: `Moved opportunity "${previous?.title || label}" back to Leads.`,
        assignedToUid,
        businessUnit,
      });
    } else {
      const changed: string[] = [];
      if (data.title && previous && data.title !== previous.title) changed.push('title');
      if (data.company && previous && data.company !== previous.company) changed.push('company');
      if (data.stage && previous && data.stage !== previous.stage) {
        changed.push(
          `stage (${STAGE_LABELS[previous.stage] ?? previous.stage} → ${STAGE_LABELS[data.stage] ?? data.stage})`
        );
      }
      if (
        typeof data.expectedRevenue === 'number' &&
        previous &&
        data.expectedRevenue !== previous.expectedRevenue
      ) {
        changed.push(`value (${previous.expectedRevenue} → ${data.expectedRevenue})`);
      }
      if (data.leadOwner !== undefined && previous && data.leadOwner !== previous.leadOwner) {
        changed.push(`owner (${previous.leadOwner || 'Unassigned'} → ${data.leadOwner || 'Unassigned'})`);
      }
      if (data.contactName && previous && data.contactName !== previous.contactName) {
        changed.push('contact');
      }
      if (data.notes !== undefined && previous && data.notes !== previous.notes) changed.push('notes');
      if (data.tags !== undefined) {
        const prevTagKey = (previous?.tags ?? []).map((t) => `${t.id}:${t.color}`).sort().join(',');
        const nextTagKey = data.tags.map((t) => `${t.id}:${t.color}`).sort().join(',');
        if (prevTagKey !== nextTagKey) {
          changed.push(`tags (${data.tags.length})`);
        }
      }
      void logCrmHistory({
        entityType: nextEntityType,
        entityId: id,
        leadId: id,
        entityLabel: label,
        action:
          data.assignedToUid && previous && data.assignedToUid !== previous.assignedToUid
            ? 'reassigned'
            : 'updated',
        summary:
          changed.length > 0
            ? `Updated ${changed.join(', ')}.`
            : `Updated ${nextEntityType} details.`,
        assignedToUid,
        businessUnit,
      });
    }

    if (
      user &&
      data.assignedToUid &&
      data.assignedToUid !== previous?.assignedToUid &&
      data.assignedToUid !== user.uid
    ) {
      void sendSystemNotification({
        recipientUid: data.assignedToUid,
        recipientName: data.leadOwner || 'Team Member',
        recipientEmail: data.assignedToEmail || '',
        category: 'lead_assigned',
        title: `Lead assigned: ${data.company || previous?.company || 'CRM Record'}`,
        body: `${currentUserName} reassigned "${data.title || previous?.title || 'Record'}" to you.`,
        linkedLeadId: id,
      });
    }

    const adminTitle =
      data.recordType === 'opportunity' && data.convertedAt
        ? `Converted lead to opportunity: ${label}`
        : data.recordType === 'lead' && previousType === 'opportunity'
          ? `Moved opportunity back to leads: ${label}`
          : `Updated ${nextEntityType}: ${label}`;
    void notifyAdmins({
      module: nextEntityType === 'opportunity' ? 'Opportunities' : 'Leads',
      title: adminTitle,
      body:
        data.recordType === 'opportunity' && data.convertedAt
          ? `Converted "${previous?.title || data.title || label}" to Opportunity (${STAGE_LABELS[data.stage || 'qualified'] ?? data.stage ?? 'Qualified'}).`
          : `Updated "${data.title || previous?.title || label}".`,
      linkedLeadId: id,
    });

    const isTagsOnlyUpdate =
      Object.keys(data).length === 1 && Object.prototype.hasOwnProperty.call(data, 'tags');
    if (data.recordType === 'opportunity' && data.convertedAt) {
      showToast('Lead converted to Opportunity.');
    } else if (data.recordType === 'lead' && previousType === 'opportunity') {
      showToast('Moved back to Leads.');
    } else if (data.activities) {
      showToast('Activity updated.');
    } else if (isTagsOnlyUpdate) {
      showToast('Tags updated.');
    } else {
      showToast(nextEntityType === 'lead' ? 'Lead updated.' : 'Opportunity updated.');
    }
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
      summary: `Stage changed: ${STAGE_LABELS[lead.stage] ?? lead.stage} → ${STAGE_LABELS[nextStage] ?? nextStage} ("${lead.title}").`,
      assignedToUid: lead.assignedToUid || '',
      businessUnit: lead.businessUnit || 'ADCA',
    });
    void notifyAdmins({
      module: getLeadRecordType(lead) === 'opportunity' ? 'Opportunities' : 'Leads',
      title: `Stage changed: ${lead.company}`,
      body: `Moved "${lead.title}" from ${STAGE_LABELS[lead.stage] ?? lead.stage} to ${STAGE_LABELS[nextStage] ?? nextStage}.`,
      linkedLeadId: lead.id,
    });
    showToast(`Moved to ${STAGE_LABELS[nextStage] ?? nextStage}.`);
  };

  const handleBulkMoveStage = async (targetLeads: Lead[], nextStage: LeadStage) => {
    if (!user) return;
    const toUpdate = targetLeads.filter((l) => l.stage !== nextStage);
    if (toUpdate.length === 0) {
      showToast(`Selected records are already in ${STAGE_LABELS[nextStage] ?? nextStage}.`);
      return;
    }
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
    void notifyAdmins({
      module: 'Leads',
      title: `Bulk stage update (${toUpdate.length} records)`,
      body: `${currentUserName} moved ${toUpdate.length} record${toUpdate.length === 1 ? '' : 's'} to ${STAGE_LABELS[nextStage] ?? nextStage}.`,
    });
    showToast(
      `Moved ${toUpdate.length} record${toUpdate.length === 1 ? '' : 's'} to ${STAGE_LABELS[nextStage] ?? nextStage}.`
    );
  };

  const handleDeleteLeadRequest = (lead: Lead) => {
    if (!user || (lead.ownerId !== user.uid && !isCrmAdmin)) {
      showToast('Only the creator or a CRM Admin can delete this record.', 'error');
      return;
    }
    const isLead = getLeadRecordType(lead) === 'lead';
    setConfirmDialog({
      title: `Delete "${lead.company}"?`,
      description: `This removes the ${isLead ? 'lead' : 'opportunity'} "${lead.title}" permanently from your CRM.`,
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
          void notifyAdmins({
            module: isLead ? 'Leads' : 'Opportunities',
            title: `Deleted ${isLead ? 'lead' : 'opportunity'}: ${lead.company}`,
            body: `Deleted "${lead.title}" permanently.`,
          });
          showToast(isLead ? 'Lead deleted.' : 'Opportunity deleted.');
        }),
    });
  };

  // --- Custom Lead Activity & Timer Handlers ---

  const handleCreateActivity = async (
    data: Omit<LeadActivityItem, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>,
    notifyAssignee: boolean
  ) => {
    if (!user) return;
    const activityId = await createLeadActivity(user.uid, data);
    // Automatically mirror the new activity as a synced task in Task Management & My Day
    let taskSynced = false;
    try {
      const taskPayload = buildTaskPayloadFromActivity(
        {
          id: activityId,
          leadId: data.leadId,
          company: data.company,
          title: data.title,
          activityType: data.activityType,
          status: data.status,
          assignedToUid: data.assignedToUid || '',
          assignedToName: data.assignedToName || '',
          assignedToEmail: data.assignedToEmail || '',
          dueDate: data.dueDate || '',
          notes: data.notes || '',
          businessUnit: data.businessUnit || 'ADCA',
        },
        linkedMember?.department || 'sales'
      );
      await createTask(user.uid, taskPayload);
      taskSynced = true;
    } catch (err) {
      console.error('Failed to auto-sync new activity to tasks:', err);
    }
    void logCrmHistory({
      entityType: 'activity',
      entityId: activityId,
      leadId: data.leadId,
      entityLabel: `${data.company} · ${data.title}`,
      action: 'created',
      summary: `Created activity "${data.title}"${data.assignedToName ? ` · Assigned to ${data.assignedToName}` : ''}${data.dueDate ? ` · Due ${data.dueDate}` : ''}.`,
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
        body: `${currentUserName} assigned "${data.title}" on ${data.company}${data.dueDate ? ` (due ${data.dueDate})` : ''}.`,
        linkedLeadId: data.leadId,
        linkedActivityId: activityId,
      });
    }
    void notifyAdmins({
      module: 'Activities',
      title: `Created activity: ${data.title}`,
      body: `Added activity on ${data.company}${data.assignedToName ? ` · Assigned to ${data.assignedToName}` : ''}${data.dueDate ? ` · Due ${data.dueDate}` : ''}.`,
      linkedLeadId: data.leadId,
      linkedActivityId: activityId,
    });
    if (taskSynced) {
      showToast('Activity created & synced to Tasks.');
    } else {
      showToast('Activity created, but syncing to Tasks failed. Use Sync in Tasks to retry.', 'error');
    }
  };

  const handleUpdateActivity = async (
    item: LeadActivityItem,
    data: Partial<Omit<LeadActivityItem, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>>
  ) => {
    await updateLeadActivity(item.id, data);
    const linkedTask = tasks.find((tk) => tk.linkedActivityId === item.id);
    let taskSyncFailed = false;
    if (linkedTask) {
      const taskPatch = buildTaskPatchFromActivityUpdate(data);
      const mergedTask = { ...linkedTask, ...taskPatch } as AgencyTask;
      const spawnCheck =
        taskPatch.status === 'done' && linkedTask.status !== 'done'
          ? shouldSpawnNextOccurrence(mergedTask, 'done')
          : { spawn: false, nextDueDate: null };
      const finalPatch =
        spawnCheck.spawn && spawnCheck.nextDueDate
          ? { ...taskPatch, recurrenceNextSpawned: true }
          : taskPatch;
      if (Object.keys(finalPatch).length > 0) {
        try {
          await updateTask(linkedTask.id, finalPatch);
          if (spawnCheck.spawn && spawnCheck.nextDueDate) {
            try {
              await spawnNextRecurringTask(mergedTask, spawnCheck.nextDueDate);
            } catch (spawnErr) {
              console.error('Failed to spawn next recurring task from activity update:', spawnErr);
            }
          }
        } catch (err) {
          taskSyncFailed = true;
          console.error('Failed to sync activity update to linked task:', err);
        }
      }
    }
    const changes: string[] = [];
    if (data.title && data.title !== item.title) changes.push(`title ("${data.title}")`);
    if (data.activityType && data.activityType !== item.activityType) changes.push('type');
    if (data.status && data.status !== item.status) {
      changes.push(`status (${item.status.replace('_', ' ')} → ${data.status.replace('_', ' ')})`);
    }
    if (data.dueDate !== undefined && data.dueDate !== item.dueDate) {
      changes.push(`due date (${data.dueDate || 'none'})`);
    }
    if (data.assignedToUid && data.assignedToUid !== item.assignedToUid) {
      changes.push(`assignee (${data.assignedToName || 'updated'})`);
    }
    if (data.notes !== undefined && data.notes !== item.notes) changes.push('notes');
    void logCrmHistory({
      entityType: 'activity',
      entityId: item.id,
      leadId: item.leadId,
      entityLabel: `${item.company} · ${data.title || item.title}`,
      action:
        data.assignedToUid && data.assignedToUid !== item.assignedToUid
          ? 'reassigned'
          : data.status && data.status !== item.status && changes.length === 1
            ? 'status_changed'
            : 'updated',
      summary: changes.length > 0 ? `Updated ${changes.join(', ')}.` : 'Updated activity details.',
      assignedToUid: data.assignedToUid || item.assignedToUid || '',
      businessUnit: data.businessUnit || item.businessUnit || 'ADCA',
    });
    if (user && data.assignedToUid && data.assignedToUid !== item.assignedToUid && data.assignedToUid !== user.uid) {
      await sendSystemNotification({
        recipientUid: data.assignedToUid,
        recipientName: data.assignedToName || 'Team Member',
        recipientEmail: data.assignedToEmail || '',
        category: 'activity_assigned',
        title: `Activity reassigned: ${data.title || item.title}`,
        body: `${currentUserName} reassigned "${data.title || item.title}" (${item.company}) to you.`,
        linkedLeadId: item.leadId,
        linkedActivityId: item.id,
      });
    }
    void notifyAdmins({
      module: 'Activities',
      title: `Updated activity: ${data.title || item.title}`,
      body: `${changes.length > 0 ? `Updated ${changes.join(', ')}` : 'Updated details'} on ${item.company}.`,
      linkedLeadId: item.leadId,
      linkedActivityId: item.id,
    });
    if (taskSyncFailed) {
      showToast('Activity updated, but syncing changes to its linked task failed.', 'error');
    } else {
      showToast('Activity updated.');
    }
  };

  const handleUpdateActivityStatus = async (
    item: LeadActivityItem,
    status: CustomActivityStatus
  ) => {
    await updateLeadActivity(item.id, { status });
    const linkedTask = tasks.find((tk) => tk.linkedActivityId === item.id);
    let taskSyncFailed = false;
    if (linkedTask) {
      const nextTaskStatus = mapActivityStatusToTaskStatus(status);
      const spawnCheck =
        nextTaskStatus === 'done' && linkedTask.status !== 'done'
          ? shouldSpawnNextOccurrence(linkedTask, 'done')
          : { spawn: false, nextDueDate: null };
      try {
        if (spawnCheck.spawn && spawnCheck.nextDueDate) {
          await updateTask(linkedTask.id, { status: nextTaskStatus, recurrenceNextSpawned: true });
          try {
            await spawnNextRecurringTask(linkedTask, spawnCheck.nextDueDate);
          } catch (spawnErr) {
            console.error('Failed to spawn next recurring task from activity status sync:', spawnErr);
          }
        } else {
          await updateTaskStatus(linkedTask.id, nextTaskStatus);
        }
      } catch (err) {
        taskSyncFailed = true;
        console.error('Failed to sync activity status to linked task:', err);
      }
    }
    void logCrmHistory({
      entityType: 'activity',
      entityId: item.id,
      leadId: item.leadId,
      entityLabel: `${item.company} · ${item.title}`,
      action: 'status_changed',
      summary: `Status changed: ${item.status.replace('_', ' ')} → ${status.replace('_', ' ')}.`,
      assignedToUid: item.assignedToUid || '',
      businessUnit: item.businessUnit || 'ADCA',
    });
    void notifyAdmins({
      module: 'Activities',
      title: `Activity ${status.replace('_', ' ')}: ${item.title}`,
      body: `Changed "${item.title}" (${item.company}) from ${item.status.replace('_', ' ')} to ${status.replace('_', ' ')}.`,
      linkedLeadId: item.leadId,
      linkedActivityId: item.id,
    });
    if (taskSyncFailed) {
      showToast(
        `Activity marked ${status.replace('_', ' ')}, but linked task could not be synced.`,
        'error'
      );
    } else {
      showToast(`Activity marked ${status.replace('_', ' ')}.`);
    }
  };

  const handleReassignActivity = async (
    item: LeadActivityItem,
    assignee: AssignableUserOption
  ) => {
    await updateLeadActivity(item.id, {
      assignedToUid: assignee.uid,
      assignedToName: assignee.name,
      assignedToEmail: assignee.email,
    });
    const linkedTask = tasks.find((tk) => tk.linkedActivityId === item.id);
    let taskSyncFailed = false;
    if (linkedTask) {
      const taskPatch = buildTaskPatchFromActivityUpdate({
        assignedToUid: assignee.uid,
        assignedToName: assignee.name,
        assignedToEmail: assignee.email,
      });
      if (Object.keys(taskPatch).length > 0) {
        try {
          await updateTask(linkedTask.id, taskPatch);
        } catch (err) {
          taskSyncFailed = true;
          console.error('Failed to sync activity assignee to linked task:', err);
        }
      }
    }
    void logCrmHistory({
      entityType: 'activity',
      entityId: item.id,
      leadId: item.leadId,
      entityLabel: `${item.company} · ${item.title}`,
      action: 'reassigned',
      summary: `Reassigned from ${item.assignedToName || 'Unassigned'} to ${assignee.name}.`,
      assignedToUid: assignee.uid,
      businessUnit: item.businessUnit || 'ADCA',
    });
    if (user && assignee.uid && assignee.uid !== user.uid) {
      await sendSystemNotification({
        recipientUid: assignee.uid,
        recipientName: assignee.name,
        recipientEmail: assignee.email,
        category: 'activity_assigned',
        title: `Activity reassigned: ${item.title}`,
        body: `${currentUserName} reassigned "${item.title}" (${item.company}) to you.`,
        linkedLeadId: item.leadId,
        linkedActivityId: item.id,
      });
    }
    void notifyAdmins({
      module: 'Activities',
      title: `Reassigned activity: ${item.title}`,
      body: `Reassigned "${item.title}" (${item.company}) from ${item.assignedToName || 'Unassigned'} to ${assignee.name}.`,
      linkedLeadId: item.leadId,
      linkedActivityId: item.id,
    });
    if (taskSyncFailed) {
      showToast(`Assigned to ${assignee.name}, but linked task could not be synced.`, 'error');
    } else {
      showToast(`Assigned to ${assignee.name}.`);
    }
  };

  const handleStartTimer = async (item: LeadActivityItem) => {
    await updateLeadActivity(item.id, {
      timerStartedAtMs: Date.now(),
      status: item.status === 'todo' ? 'in_progress' : item.status,
    });
    void logCrmHistory({
      entityType: 'activity',
      entityId: item.id,
      leadId: item.leadId,
      entityLabel: `${item.company} · ${item.title}`,
      action: 'timer_started',
      summary: `Started timer on "${item.title}".`,
      assignedToUid: item.assignedToUid || '',
      businessUnit: item.businessUnit || 'ADCA',
    });
    void notifyAdmins({
      module: 'Activities',
      title: `Timer started: ${item.title}`,
      body: `Started activity timer on "${item.title}" (${item.company}).`,
      linkedLeadId: item.leadId,
      linkedActivityId: item.id,
    });
    showToast(`Timer started for "${item.title}".`);
  };

  const handleStopTimer = async (item: LeadActivityItem) => {
    if (!user) return;
    if (activityTimerBusyRef.current.has(item.id)) return;
    const liveItem = leadActivities.find((a) => a.id === item.id) || item;
    if (!(typeof liveItem.timerStartedAtMs === 'number' && liveItem.timerStartedAtMs > 0)) {
      showToast(`Timer for "${liveItem.title}" is already stopped.`, 'info');
      return;
    }

    activityTimerBusyRef.current.add(liveItem.id);
    try {
      const now = Date.now();
      const startedMs = liveItem.timerStartedAtMs;
      const deltaSeconds = Math.max(0, Math.min(86400, Math.floor((now - startedMs) / 1000)));
      const nextAccumulated = Math.min(36000000, Math.max(0, (liveItem.accumulatedSeconds || 0) + deltaSeconds));
      let createdTimesheetId: string | null = null;

      if (deltaSeconds >= 1) {
        const startDate = new Date(startedMs);
        const endDate = new Date(now);
        const teamId = normalizeFunctionalTeam(linkedMember?.department || 'operation');
        const hours = Math.round((deltaSeconds / 3600) * 100) / 100;
        createdTimesheetId = await createTimesheetEntry(user.uid, {
          userId: user.uid,
          memberId: linkedMember?.id || user.uid,
          memberName: linkedMember?.name || currentUserName,
          date: getLocalDateIso(endDate),
          source: 'activity_timer',
          workMode: linkedMember?.workMode || 'office',
          checkInIso: startDate.toISOString(),
          checkOutIso: endDate.toISOString(),
          checkInTime: formatTimeHHMM(startDate),
          checkOutTime: formatTimeHHMM(endDate),
          durationSeconds: deltaSeconds,
          hours: Math.min(24, hours),
          status: 'submitted',
          linkedLeadId: liveItem.leadId,
          linkedActivityId: liveItem.id,
          activityTitle: `${liveItem.company}: ${liveItem.title}`.slice(0, 160),
          businessUnit: liveItem.businessUnit || 'ADCA',
          functionalTeam: teamId,
          notes: 'Logged automatically from activity timer.',
        });
      }

      try {
        await updateLeadActivity(liveItem.id, {
          timerStartedAtMs: null,
          accumulatedSeconds: nextAccumulated,
        });
      } catch (updateErr) {
        if (createdTimesheetId) {
          try {
            await deleteTimesheetEntry(createdTimesheetId);
          } catch (rollbackErr) {
            console.warn('Could not roll back timesheet entry after activity update failure:', rollbackErr);
          }
        }
        throw updateErr;
      }

      void logCrmHistory({
        entityType: 'activity',
        entityId: liveItem.id,
        leadId: liveItem.leadId,
        entityLabel: `${liveItem.company} · ${liveItem.title}`,
        action: 'timer_stopped',
        summary:
          deltaSeconds >= 1
            ? `Stopped timer (+${formatDurationSeconds(deltaSeconds)} logged to timesheets).`
            : 'Stopped timer.',
        assignedToUid: liveItem.assignedToUid || '',
        businessUnit: liveItem.businessUnit || 'ADCA',
      });

      void notifyAdmins({
        module: 'Activities',
        title: `Timer stopped: ${liveItem.title}`,
        body:
          deltaSeconds >= 1
            ? `Stopped timer on "${liveItem.title}" (${liveItem.company}) · Logged ${formatDurationSeconds(deltaSeconds)}.`
            : `Stopped timer on "${liveItem.title}" (${liveItem.company}).`,
        linkedLeadId: liveItem.leadId,
        linkedActivityId: liveItem.id,
      });
      if (deltaSeconds >= 1) {
        showToast(`Stopped timer & logged ${formatDurationSeconds(deltaSeconds)} to timesheets.`);
      } else {
        showToast('Timer stopped.');
      }
    } catch (err) {
      console.error('Failed to stop activity timer:', err);
      showToast(
        formatUserFacingFirestoreError(err, 'Could not stop timer and save timesheet entry.'),
        'error'
      );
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
          const linkedTask = tasks.find(
            (tk) => tk.linkedActivityId === item.id && (tk.ownerId === user.uid || isPrimaryAdmin)
          );
          if (linkedTask) {
            try {
              await deleteTask(linkedTask.id);
            } catch (err) {
              console.error('Failed to delete linked synced task:', err);
            }
          }
          void logCrmHistory({
            entityType: 'activity',
            entityId: item.id,
            leadId: item.leadId,
            entityLabel: `${item.company} · ${item.title}`,
            action: 'deleted',
            summary: `Deleted activity "${item.title}" from ${item.company}.`,
            assignedToUid: item.assignedToUid || '',
            businessUnit: item.businessUnit || 'ADCA',
          });
          void notifyAdmins({
            module: 'Activities',
            title: `Deleted activity: ${item.title}`,
            body: `Removed activity "${item.title}" from ${item.company}.`,
          });
          showToast('Activity deleted.');
        }),
    });
  };

  // --- Notifications & In-Mail Handlers ---

  const handleSendInMail = async (
    data: Omit<AppNotification, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>
  ) => {
    if (!user) return;
    await createNotification(user.uid, data);
    void notifyAdmins({
      module: 'In-Mail',
      title: `Message sent to ${data.recipientName}`,
      body: `Subject: "${data.title}".`,
    });
    showToast(`In-Mail sent to ${data.recipientName}.`);
  };

  const handleMarkNotificationRead = async (item: AppNotification, read: boolean) => {
    if (!read) return;
    await deleteNotificationsPermanently([item]);
  };

  const handleMarkAllNotificationsRead = async () => {
    if (!user) return;
    const deletable = getReadableNotificationsForDelete(notifications, {
      uid: user.uid,
      isCrmAdmin,
    });
    if (deletable.length === 0) return;
    await deleteNotificationsPermanently(deletable, { showClearedToast: true });
  };

  const handleDeleteNotificationRequest = (item: AppNotification) => {
    if (item.channel === 'inmail' && item.senderUid === user?.uid && item.recipientUid !== user?.uid) {
      setConfirmDialog({
        title: `Delete sent message?`,
        description: `Removes "${item.title}" permanently for the recipient too.`,
        confirmLabel: 'Delete',
        destructive: true,
        onConfirm: () =>
          runConfirmAction(async () => {
            await deleteNotification(item.id);
            showToast('Sent message deleted permanently.');
          }),
      });
      return;
    }
    void deleteNotificationsPermanently([item]);
    showToast('Deleted permanently.');
  };

  const handleOpenLeadFromNotification = (leadId: string) => {
    const target = leads.find((l) => l.id === leadId);
    setFocusLeadId(leadId);
    setActiveSection(target && getLeadRecordType(target) === 'opportunity' ? 'opportunities' : 'leads');
    setShowLauncher(false);
  };

  // --- HRMS & Workforce CRUD Handlers ---

  const handleCreateMember = async (
    data: Omit<TeamMember, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>
  ) => {
    if (!user) return;
    await createTeamMember(user.uid, data);
    void notifyAdmins({
      module: 'Workforce',
      title: `Added employee: ${data.name}`,
      body: `Added ${data.name} (${data.role}, ${data.department}).`,
    });
    showToast(`Added ${data.name} to employee directory.`);
  };

  const handleUpdateMember = async (
    memberId: string,
    data: Omit<TeamMember, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>
  ) => {
    await updateTeamMember(memberId, data);
    void notifyAdmins({
      module: 'Workforce',
      title: `Updated employee: ${data.name}`,
      body: `Updated profile details for ${data.name} (${data.role}).`,
    });
    showToast(`Updated ${data.name}.`);
  };

  const handleGrantCrmAdmin = async (member: TeamMember, matchedUid?: string) => {
    await grantMemberCrmAdmin(member, matchedUid);
    void notifyAdmins({
      module: 'Workforce',
      title: `Granted CRM Admin: ${member.name}`,
      body: `Synced ${member.name} as CRM Admin.`,
    });
    showToast(`${member.name} synced as CRM Admin (sees all agency leads).`);
  };

  const handleSyncAllLinks = async () => {
    const result = await syncAllDirectoryLinks(users, teamMembers);
    if (result.linkedCount > 0) {
      void notifyAdmins({
        module: 'Workforce',
        title: 'Synced directory links',
        body: `Synced ${result.linkedCount} account link${result.linkedCount === 1 ? '' : 's'}.`,
      });
      showToast(
        `Synced ${result.linkedCount} account link${result.linkedCount === 1 ? '' : 's'}.`
      );
    } else if (result.adminMissingCount > 0) {
      showToast(
        `All account links are synced. ${result.adminMissingCount} admin/founder profile(s) still need "CRM = Admin" saved.`
      );
    } else {
      showToast('All user and employee links are already synced.');
    }
  };

  const handleSyncMyLink = async () => {
    if (!user?.uid || !linkedMember) return;
    await syncSelfMemberLink(user.uid, linkedMember.id);
    void notifyAdmins({
      module: 'Workforce',
      title: `Admin profile synced: ${linkedMember.name}`,
      body: `Re-synced user link for ${linkedMember.name}.`,
    });
    showToast('Your admin profile link is now synced.');
  };

  const handleSaveMyDayShortcuts = async (next: MyDayShortcutId[]) => {
    if (!user?.uid) return;
    const normalized = normalizeMyDayShortcuts(next);
    setUserShortcuts(normalized);
    try {
      window.localStorage.setItem(`akshar_myday_shortcuts_${user.uid}`, JSON.stringify(normalized));
    } catch {
      // Ignore storage errors
    }
    await saveUserMyDayShortcuts(user.uid, normalized);
    showToast('My Day shortcuts saved to your account.');
  };

  const handleToggleMemberActive = async (member: TeamMember) => {
    try {
      await toggleTeamMemberActive(member.id, !member.active);
      void notifyAdmins({
        module: 'Workforce',
        title: member.active ? `Deactivated employee: ${member.name}` : `Reactivated employee: ${member.name}`,
        body: `Marked ${member.name} as ${member.active ? 'inactive' : 'active'}.`,
      });
      showToast(member.active ? `${member.name} marked inactive.` : `${member.name} reactivated.`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      showToast(
        msg.includes('Missing or insufficient permissions')
          ? 'You do not have permission to change this employee status. Ask an admin to sync your account link.'
          : 'Could not update employee status.',
        'error'
      );
    }
  };

  const handleDeleteMemberRequest = (member: TeamMember) => {
    setConfirmDialog({
      title: `Remove "${member.name}"?`,
      description: 'This permanently removes the employee from your HRMS directory.',
      confirmLabel: 'Remove employee',
      destructive: true,
      onConfirm: () =>
        runConfirmAction(async () => {
          await deleteTeamMember(member.id);
          void notifyAdmins({
            module: 'Workforce',
            title: `Removed employee: ${member.name}`,
            body: `Removed ${member.name} from the employee directory.`,
          });
          showToast('Employee removed.');
        }),
    });
  };

  const handleCreateAttendance = async (
    data: Omit<AttendanceRecord, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>
  ) => {
    if (!user) return;
    await createAttendanceRecord(user.uid, data);
    void notifyAdmins({
      module: 'Attendance',
      title: `Logged attendance: ${data.memberName}`,
      body: `${data.date} · ${data.status} (${data.hoursWorked}h).`,
    });
    showToast(`Attendance logged for ${data.memberName}.`);
  };

  const handleUpdateAttendance = async (
    recordId: string,
    data: Partial<
      Pick<
        AttendanceRecord,
        'status' | 'checkIn' | 'checkOut' | 'hoursWorked' | 'workMode' | 'calculatedFromShift' | 'notes'
      >
    >
  ) => {
    const existing = attendance.find((a) => a.id === recordId);
    await updateAttendanceRecord(recordId, data);
    void notifyAdmins({
      module: 'Attendance',
      title: `Updated attendance: ${existing?.memberName || 'Employee'}`,
      body: `Updated ${existing?.date || 'attendance'} record${data.status ? ` · ${data.status}` : ''}${typeof data.hoursWorked === 'number' ? ` (${data.hoursWorked}h)` : ''}.`,
    });
    showToast('Attendance record updated.');
  };

  const handleDeleteAttendanceRequest = (record: AttendanceRecord) => {
    setConfirmDialog({
      title: `Delete attendance record?`,
      description: `Removes ${record.memberName}'s log for ${record.date} permanently.`,
      confirmLabel: 'Delete record',
      destructive: true,
      onConfirm: () =>
        runConfirmAction(async () => {
          await deleteAttendanceRecord(record.id);
          void notifyAdmins({
            module: 'Attendance',
            title: `Deleted attendance: ${record.memberName}`,
            body: `Removed attendance log for ${record.date}.`,
          });
          showToast('Attendance record deleted.');
        }),
    });
  };

  const handleCreateTimesheet = async (
    data: Omit<TimesheetEntry, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>
  ) => {
    if (!user) return;
    await createTimesheetEntry(user.uid, data);
    void notifyAdmins({
      module: 'Timesheets',
      title: `Logged timesheet: ${data.memberName}`,
      body: `${data.date} · ${data.hours}h (${data.source.replace('_', ' ')}).`,
    });
    showToast(`Timesheet entry logged (${data.hours}h).`);
  };

  const handleUpdateTimesheetStatus = async (entry: TimesheetEntry, status: TimesheetStatus) => {
    await updateTimesheetStatus(entry.id, status);
    void notifyAdmins({
      module: 'Timesheets',
      title: `Timesheet ${status}: ${entry.memberName}`,
      body: `Marked ${entry.date} (${entry.hours}h) as ${status}.`,
    });
    if (user && entry.userId && entry.userId !== user.uid) {
      await sendSystemNotification({
        recipientUid: entry.userId,
        recipientName: entry.memberName,
        recipientEmail: '',
        category: 'timesheet_update',
        title: `Timesheet ${status}: ${entry.date}`,
        body: `${currentUserName} marked your timesheet entry (${entry.hours}h on ${entry.date}) as ${status}.`,
      });
    }
    showToast(`Timesheet marked ${status}.`);
  };

  const handleDeleteTimesheetRequest = (entry: TimesheetEntry) => {
    setConfirmDialog({
      title: `Delete timesheet entry?`,
      description: `Removes ${entry.memberName}'s ${entry.hours}h log on ${entry.date}.`,
      confirmLabel: 'Delete entry',
      destructive: true,
      onConfirm: () =>
        runConfirmAction(async () => {
          await deleteTimesheetEntry(entry.id);
          void notifyAdmins({
            module: 'Timesheets',
            title: `Deleted timesheet: ${entry.memberName}`,
            body: `Removed ${entry.hours}h log on ${entry.date}.`,
          });
          showToast('Timesheet entry deleted.');
        }),
    });
  };

  const handleCreateLeave = async (
    data: Omit<LeaveRequest, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>
  ) => {
    if (!user) return;
    await createLeaveRequest(user.uid, data);
    void notifyAdmins({
      module: 'Leave',
      title: `Leave requested: ${data.memberName}`,
      body: `${data.leaveType} leave from ${data.startDate} to ${data.endDate} (${data.days} day${data.days === 1 ? '' : 's'}).`,
    });
    showToast(`Leave request submitted for ${data.memberName}.`);
  };

  const handleUpdateLeaveStatus = async (request: LeaveRequest, status: LeaveStatus) => {
    await updateLeaveStatus(request.id, status);
    void notifyAdmins({
      module: 'Leave',
      title: `Leave ${status}: ${request.memberName}`,
      body: `Marked ${request.startDate} to ${request.endDate} as ${status}.`,
    });
    if (user && request.memberUserId && request.memberUserId !== user.uid) {
      await sendSystemNotification({
        recipientUid: request.memberUserId,
        recipientName: request.memberName,
        recipientEmail: '',
        category: 'leave_update',
        title: `Leave request ${status}`,
        body: `${currentUserName} marked your leave (${request.startDate} to ${request.endDate}) as ${status}.`,
      });
    }
    showToast(`Leave request marked ${status}.`);
  };

  const handleDeleteLeaveRequest = (request: LeaveRequest) => {
    setConfirmDialog({
      title: `Delete leave request?`,
      description: `Removes ${request.memberName}'s leave request (${request.startDate} to ${request.endDate}).`,
      confirmLabel: 'Delete request',
      destructive: true,
      onConfirm: () =>
        runConfirmAction(async () => {
          await deleteLeaveRequest(request.id);
          void notifyAdmins({
            module: 'Leave',
            title: `Deleted leave: ${request.memberName}`,
            body: `Removed leave request (${request.startDate} to ${request.endDate}).`,
          });
          showToast('Leave request deleted.');
        }),
    });
  };

  const handleCreatePayroll = async (
    data: Omit<PayrollRecord, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>
  ) => {
    if (!user) return;
    const payrollId = await createPayrollRecord(user.uid, data);
    setPayrollRecords((prev) => [
      { id: payrollId, ownerId: user.uid, createdAt: Date.now(), updatedAt: Date.now(), ...data },
      ...prev,
    ]);
    void notifyAdmins({
      module: 'Payroll',
      title: `Payroll created: ${data.memberName}`,
      body: `Created ${data.month} payroll record (net ${data.currency} ${data.netPay}).`,
    });
    showToast(`Payroll record created for ${data.memberName} (${data.month}).`);
  };

  const handleUpdatePayrollStatus = async (record: PayrollRecord, status: PayrollStatus) => {
    await updatePayrollStatus(record.id, status);
    setPayrollRecords((prev) =>
      prev.map((item) => (item.id === record.id ? { ...item, status, updatedAt: Date.now() } : item))
    );
    void notifyAdmins({
      module: 'Payroll',
      title: `Payroll ${status}: ${record.memberName}`,
      body: `Updated ${record.month} payroll record to ${status}.`,
    });
    if (user && record.employeeUid && record.employeeUid !== user.uid) {
      await sendSystemNotification({
        recipientUid: record.employeeUid,
        recipientName: record.memberName,
        recipientEmail: '',
        category: 'payroll_update',
        title: `Payroll ${status} for ${record.month}`,
        body: `${currentUserName} updated your ${record.month} payroll record to ${status}.`,
      });
    }
    showToast(`Payroll marked ${status}.`);
  };

  const handleDeletePayrollRequest = (record: PayrollRecord) => {
    setConfirmDialog({
      title: `Delete payroll record?`,
      description: `Removes ${record.memberName}'s ${record.month} payroll record permanently.`,
      confirmLabel: 'Delete payroll',
      destructive: true,
      onConfirm: () =>
        runConfirmAction(async () => {
          await deletePayrollRecord(record.id);
          setPayrollRecords((prev) => prev.filter((item) => item.id !== record.id));
          void notifyAdmins({
            module: 'Payroll',
            title: `Deleted payroll: ${record.memberName}`,
            body: `Removed ${record.month} payroll record.`,
          });
          showToast('Payroll record deleted.');
        }),
    });
  };

  const handleCreateHoliday = async (
    data: Omit<HrHoliday, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>
  ) => {
    if (!user) return;
    const holidayId = await createHrHoliday(user.uid, data);
    setHrHolidays((prev) => [
      { id: holidayId, ownerId: user.uid, createdAt: Date.now(), updatedAt: Date.now(), ...data },
      ...prev,
    ]);
    void notifyAdmins({
      module: 'HR Holidays',
      title: `Added holiday: ${data.name}`,
      body: `Scheduled "${data.name}" on ${data.date}.`,
    });
    showToast(`Added holiday "${data.name}".`);
  };

  const handleDeleteHolidayRequest = (holiday: HrHoliday) => {
    setConfirmDialog({
      title: `Delete "${holiday.name}"?`,
      description: `Removes this holiday (${holiday.date}) from the calendar.`,
      confirmLabel: 'Delete holiday',
      destructive: true,
      onConfirm: () =>
        runConfirmAction(async () => {
          await deleteHrHoliday(holiday.id);
          setHrHolidays((prev) => prev.filter((item) => item.id !== holiday.id));
          void notifyAdmins({
            module: 'HR Holidays',
            title: `Deleted holiday: ${holiday.name}`,
            body: `Removed "${holiday.name}" (${holiday.date}) from calendar.`,
          });
          showToast('Holiday deleted.');
        }),
    });
  };

  const handleCreateDocument = async (
    data: Omit<HrDocument, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>
  ) => {
    if (!user) return;
    const docId = await createHrDocument(user.uid, data);
    setHrDocuments((prev) => [
      { id: docId, ownerId: user.uid, createdAt: Date.now(), updatedAt: Date.now(), ...data },
      ...prev,
    ]);
    void notifyAdmins({
      module: 'HR Docs',
      title: `Saved document: ${data.title}`,
      body: `Added HR document "${data.title}" for ${data.memberName}.`,
    });
    showToast(`Saved HR document "${data.title}".`);
  };

  const handleDeleteDocumentRequest = (docItem: HrDocument) => {
    setConfirmDialog({
      title: `Delete "${docItem.title}"?`,
      description: `Removes this HR document entry for ${docItem.memberName}.`,
      confirmLabel: 'Delete document',
      destructive: true,
      onConfirm: () =>
        runConfirmAction(async () => {
          await deleteHrDocument(docItem.id);
          setHrDocuments((prev) => prev.filter((item) => item.id !== docItem.id));
          void notifyAdmins({
            module: 'HR Docs',
            title: `Deleted document: ${docItem.title}`,
            body: `Removed HR document "${docItem.title}" for ${docItem.memberName}.`,
          });
          showToast('Document deleted.');
        }),
    });
  };

  // --- Creative Agency ERP CRUD Handlers ---

  const handleCreateProject = async (
    data: Omit<Project, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>
  ) => {
    if (!user?.uid) return;
    await createProject(user.uid, data);
    void notifyAdmins({
      module: 'Projects',
      title: `Created project: ${data.name}`,
      body: `Created project "${data.name}" for ${data.clientName}.`,
    });
    showToast(`Created project "${data.name}".`);
  };

  const handleUpdateProject = async (
    projectId: string,
    data: Partial<Omit<Project, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>>
  ) => {
    const existing = projects.find((p) => p.id === projectId);
    await updateProject(projectId, data);
    void notifyAdmins({
      module: 'Projects',
      title: `Updated project: ${data.name || existing?.name || 'Project'}`,
      body: `Updated details for "${data.name || existing?.name || 'Project'}".`,
    });
    showToast('Project updated.');
  };

  const handleUpdateProjectStatus = async (projectId: string, status: ProjectStatus) => {
    const existing = projects.find((p) => p.id === projectId);
    await updateProjectStatus(projectId, status);
    void notifyAdmins({
      module: 'Projects',
      title: `Project ${status.replace('_', ' ')}: ${existing?.name || 'Project'}`,
      body: `Moved "${existing?.name || 'Project'}" to ${status.replace('_', ' ')}.`,
    });
    showToast(`Project moved to ${status.replace('_', ' ')}.`);
  };

  const handleDeleteProjectRequest = (project: Project) => {
    if (!user?.uid || (project.ownerId !== user.uid && !isCrmAdmin)) {
      showToast('Only the project creator or an admin can delete this project.', 'error');
      return;
    }
    setConfirmDialog({
      title: `Delete project "${project.name}"?`,
      description: `Permanently removes this project for ${project.clientName}.`,
      confirmLabel: 'Delete project',
      destructive: true,
      onConfirm: () =>
        runConfirmAction(async () => {
          await deleteProject(project.id);
          void notifyAdmins({
            module: 'Projects',
            title: `Deleted project: ${project.name}`,
            body: `Removed project "${project.name}" (${project.clientName}).`,
          });
          showToast('Project deleted.');
        }),
    });
  };

  // --- Task Management & Per-Task Check-In / Check-Out Handlers ---

  const spawnNextRecurringTask = async (completedTask: AgencyTask, nextDueDate: string) => {
    if (!user?.uid) return null;
    const nextPayload = buildNextRecurringTaskPayload(completedTask, nextDueDate);
    await createTask(user.uid, nextPayload);
    if (nextPayload.assignedToUid && nextPayload.assignedToUid !== user.uid) {
      void sendSystemNotification({
        recipientUid: nextPayload.assignedToUid,
        recipientName: nextPayload.assignedToName || 'Team Member',
        recipientEmail: nextPayload.assignedToEmail || '',
        category: 'task_assigned',
        title: `Recurring task scheduled: ${nextPayload.title}`,
        body: `Previous occurrence completed. Next occurrence is due ${nextDueDate} (${formatRecurrenceSummary(nextPayload, { compact: true })}).`,
        linkedLeadId: nextPayload.linkedLeadId || '',
      });
    }
    return nextDueDate;
  };

  const handleCreateTask = async (
    data: Omit<AgencyTask, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>,
    notifyAssignee: boolean
  ) => {
    if (!user?.uid) return;
    await createTask(user.uid, data);
    const repeatLabel = isTaskRecurring(data)
      ? ` · Repeats: ${formatRecurrenceSummary(data, { compact: true })}`
      : '';
    void notifyAdmins({
      module: 'Tasks',
      title: `Created task: ${data.title}`,
      body: `Created "${data.title}"${data.assignedToName ? ` · Assigned to ${data.assignedToName}` : ''}${data.dueDate ? ` · Due ${data.dueDate}` : ''}${repeatLabel}.`,
      linkedLeadId: data.linkedLeadId || '',
    });
    if (notifyAssignee && data.assignedToUid && data.assignedToUid !== user.uid) {
      await sendSystemNotification({
        recipientUid: data.assignedToUid,
        recipientName: data.assignedToName || 'Team Member',
        recipientEmail: data.assignedToEmail || '',
        category: 'task_assigned',
        title: `Task assigned: ${data.title}`,
        body: `${currentUserName} assigned "${data.title}" to you${data.dueDate ? ` (due ${data.dueDate})` : ''}${repeatLabel}.`,
        linkedLeadId: data.linkedLeadId || '',
      });
    }
    showToast(`Created task "${data.title}"${repeatLabel}.`);
  };

  const handleUpdateTask = async (
    taskId: string,
    data: Partial<Omit<AgencyTask, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>>,
    notifyAssignee?: boolean
  ) => {
    const previous = tasks.find((t) => t.id === taskId);
    const mergedTask = previous ? ({ ...previous, ...data } as AgencyTask) : null;
    const spawnCheck =
      mergedTask && data.status === 'done' && previous?.status !== 'done'
        ? shouldSpawnNextOccurrence(mergedTask, 'done')
        : { spawn: false, nextDueDate: null };

    const updatePayload =
      spawnCheck.spawn && spawnCheck.nextDueDate
        ? { ...data, recurrenceNextSpawned: true }
        : data;

    await updateTask(taskId, updatePayload);
    let activitySyncFailed = false;
    if (previous?.linkedActivityId) {
      const linkedAct = leadActivities.find((a) => a.id === previous.linkedActivityId);
      if (linkedAct) {
        const actPatch = buildActivityPatchFromTaskUpdate(data, linkedAct);
        if (Object.keys(actPatch).length > 0) {
          try {
            await updateLeadActivity(linkedAct.id, actPatch);
          } catch (err) {
            activitySyncFailed = true;
            console.error('Failed to sync task update back to linked activity:', err);
          }
        }
      }
    }

    let spawnedDate: string | null = null;
    if (spawnCheck.spawn && spawnCheck.nextDueDate && mergedTask) {
      try {
        spawnedDate = await spawnNextRecurringTask(mergedTask, spawnCheck.nextDueDate);
      } catch (err) {
        console.error('Failed to spawn next recurring task:', err);
      }
    }

    void notifyAdmins({
      module: 'Tasks',
      title: `Updated task: ${data.title || previous?.title || 'Task'}`,
      body: `Updated task "${data.title || previous?.title || 'Task'}"${spawnedDate ? ` · Next occurrence due ${spawnedDate}` : ''}.`,
      linkedLeadId: data.linkedLeadId || previous?.linkedLeadId || '',
    });
    if (
      user?.uid &&
      notifyAssignee &&
      data.assignedToUid &&
      data.assignedToUid !== previous?.assignedToUid &&
      data.assignedToUid !== user.uid
    ) {
      await sendSystemNotification({
        recipientUid: data.assignedToUid,
        recipientName: data.assignedToName || 'Team Member',
        recipientEmail: data.assignedToEmail || '',
        category: 'task_assigned',
        title: `Task assigned: ${data.title || previous?.title || 'Task'}`,
        body: `${currentUserName} reassigned "${data.title || previous?.title || 'Task'}" to you.`,
        linkedLeadId: data.linkedLeadId || previous?.linkedLeadId || '',
      });
    }
    if (activitySyncFailed) {
      showToast('Task updated, but syncing back to its linked activity failed.', 'error');
    } else {
      showToast(
        spawnedDate
          ? `Task updated. Next recurring task scheduled for ${spawnedDate}.`
          : 'Task updated.'
      );
    }
  };

  const handleUpdateTaskStatus = async (taskId: string, status: TaskStatus) => {
    const existing = tasks.find((t) => t.id === taskId);
    const spawnCheck =
      existing && status === 'done' && existing.status !== 'done'
        ? shouldSpawnNextOccurrence(existing, 'done')
        : { spawn: false, nextDueDate: null };

    if (spawnCheck.spawn && spawnCheck.nextDueDate) {
      await updateTask(taskId, { status, recurrenceNextSpawned: true });
    } else {
      await updateTaskStatus(taskId, status);
    }

    let activitySyncFailed = false;
    if (existing?.linkedActivityId) {
      const linkedAct = leadActivities.find((a) => a.id === existing.linkedActivityId);
      if (linkedAct) {
        const nextActStatus = mapTaskStatusToActivityStatus(status);
        if (linkedAct.status !== nextActStatus) {
          try {
            await updateLeadActivity(linkedAct.id, { status: nextActStatus });
          } catch (err) {
            activitySyncFailed = true;
            console.error('Failed to sync task status back to linked activity:', err);
          }
        }
      }
    }

    let spawnedDate: string | null = null;
    if (spawnCheck.spawn && spawnCheck.nextDueDate && existing) {
      try {
        spawnedDate = await spawnNextRecurringTask(existing, spawnCheck.nextDueDate);
      } catch (err) {
        console.error('Failed to spawn next recurring task:', err);
      }
    }

    void notifyAdmins({
      module: 'Tasks',
      title: `Task ${status.replace('_', ' ')}: ${existing?.title || 'Task'}`,
      body: `Marked "${existing?.title || 'Task'}" as ${status.replace('_', ' ')}${spawnedDate ? ` · Next occurrence scheduled for ${spawnedDate}` : ''}.`,
      linkedLeadId: existing?.linkedLeadId || '',
    });
    if (activitySyncFailed) {
      showToast(
        `Task marked ${status.replace('_', ' ')}, but linked activity could not be synced.`,
        'error'
      );
    } else {
      showToast(
        spawnedDate
          ? `Completed! Next recurring occurrence scheduled for ${spawnedDate}.`
          : `Task marked ${status.replace('_', ' ')}.`
      );
    }
  };

  const handleBulkUpdateTaskStatus = async (targetTasks: AgencyTask[], status: TaskStatus) => {
    if (!user) return;
    const toUpdate = targetTasks.filter((tk) => tk.status !== status);
    if (toUpdate.length === 0) {
      showToast(`Selected tasks are already ${status.replace('_', ' ')}.`);
      return;
    }

    const toSpawn: { task: AgencyTask; nextDueDate: string }[] = [];
    const batchItems = toUpdate.map((tk) => {
      if (status === 'done') {
        const check = shouldSpawnNextOccurrence(tk, 'done');
        if (check.spawn && check.nextDueDate) {
          toSpawn.push({ task: tk, nextDueDate: check.nextDueDate });
          return { id: tk.id, data: { status, recurrenceNextSpawned: true } };
        }
      }
      return { id: tk.id, data: { status } };
    });

    let activitySyncFailed = false;
    try {
      await batchUpdateTasks(batchItems);
      const nextActStatus = mapTaskStatusToActivityStatus(status);
      const activityUpdates = toUpdate
        .map((tk) => {
          if (!tk.linkedActivityId) return null;
          const act = leadActivities.find((a) => a.id === tk.linkedActivityId);
          if (!act || act.status === nextActStatus) return null;
          return { id: act.id, status: nextActStatus };
        })
        .filter((x): x is { id: string; status: CustomActivityStatus } => x !== null);
      if (activityUpdates.length > 0) {
        try {
          await batchUpdateLeadActivitiesStatus(activityUpdates);
        } catch (err) {
          activitySyncFailed = true;
          console.error('Failed to batch sync task statuses to linked activities:', err);
        }
      }
    } catch (err) {
      showToast(formatUserFacingFirestoreError(err, 'Could not update selected tasks.'), 'error');
      throw err;
    }

    let spawnedCount = 0;
    for (const item of toSpawn) {
      try {
        await spawnNextRecurringTask(item.task, item.nextDueDate);
        spawnedCount += 1;
      } catch (err) {
        console.error('Failed to spawn next recurring task in bulk update:', err);
      }
    }

    void notifyAdmins({
      module: 'Tasks',
      title: `Bulk task update (${toUpdate.length} tasks)`,
      body: `${currentUserName} marked ${toUpdate.length} task${toUpdate.length === 1 ? '' : 's'} as ${status.replace('_', ' ')}${spawnedCount > 0 ? ` · Scheduled ${spawnedCount} next recurring occurrence${spawnedCount === 1 ? '' : 's'}` : ''}.`,
    });
    if (activitySyncFailed) {
      showToast(
        `Updated ${toUpdate.length} task${toUpdate.length === 1 ? '' : 's'}, but linked activities could not be synced.`,
        'error'
      );
    } else {
      showToast(
        spawnedCount > 0
          ? `Updated ${toUpdate.length} task${toUpdate.length === 1 ? '' : 's'} and scheduled ${spawnedCount} next recurring occurrence${spawnedCount === 1 ? '' : 's'}.`
          : `Updated ${toUpdate.length} task${toUpdate.length === 1 ? '' : 's'} to ${status.replace('_', ' ')}.`
      );
    }
  };

  const handleBulkUpdateTaskPriority = async (
    targetTasks: AgencyTask[],
    priority: TaskPriority
  ) => {
    if (!user) return;
    const toUpdate = targetTasks.filter((tk) => tk.priority !== priority);
    if (toUpdate.length === 0) {
      showToast(`Selected tasks are already ${priority} priority.`);
      return;
    }
    try {
      await batchUpdateTasks(toUpdate.map((tk) => ({ id: tk.id, data: { priority } })));
    } catch (err) {
      showToast(formatUserFacingFirestoreError(err, 'Could not update task priorities.'), 'error');
      throw err;
    }
    void notifyAdmins({
      module: 'Tasks',
      title: `Bulk priority update (${toUpdate.length} tasks)`,
      body: `${currentUserName} set ${toUpdate.length} task${toUpdate.length === 1 ? '' : 's'} to ${priority} priority.`,
    });
    showToast(
      `Set ${toUpdate.length} task${toUpdate.length === 1 ? '' : 's'} to ${priority} priority.`
    );
  };

  const handleSyncActivitiesToTasks = async () => {
    if (!user?.uid || syncActivitiesBusyRef.current) return;
    const unsynced = findUnsyncedActivitiesForTasks(leadActivities, tasks);
    if (unsynced.length === 0) {
      showToast('All activities are already synced with Tasks.');
      return;
    }
    syncActivitiesBusyRef.current = true;
    let created = 0;
    let failed = 0;
    let firstError: unknown = null;
    try {
      for (const act of unsynced) {
        try {
          await createTask(
            user.uid,
            buildTaskPayloadFromActivity(act, linkedMember?.department || 'sales')
          );
          created += 1;
        } catch (err) {
          failed += 1;
          if (!firstError) firstError = err;
          console.error(`Failed to sync activity ${act.id} to task:`, err);
        }
      }
      if (created > 0) {
        showToast(
          `Synced ${created} activit${created === 1 ? 'y' : 'ies'} to Tasks${failed > 0 ? ` (${failed} failed)` : ''}.`,
          failed > 0 ? 'error' : 'info'
        );
      } else if (failed > 0) {
        showToast(
          formatUserFacingFirestoreError(firstError, 'Unable to sync activities to Tasks. Check permissions.'),
          'error'
        );
      }
    } finally {
      syncActivitiesBusyRef.current = false;
    }
  };

  const handleCheckInTask = async (task: AgencyTask) => {
    if (!user?.uid) return;
    if (taskCheckInOutBusyRef.current.has(task.id)) return;
    const liveTask = tasks.find((t) => t.id === task.id) || task;
    if (isTaskCheckedIn(liveTask)) {
      showToast(`"${liveTask.title}" is already checked in.`, 'error');
      return;
    }
    taskCheckInOutBusyRef.current.add(liveTask.id);
    try {
      const now = new Date();
      const checkInTime = formatTimeHHMM(now).slice(0, 16);
      const nextStatus = liveTask.status === 'todo' ? 'in_progress' : liveTask.status;
      await updateTask(liveTask.id, {
        status: nextStatus,
        checkedInAtMs: now.getTime(),
        checkedInByUid: user.uid,
        checkedInByName: (linkedMember?.name || currentUserName || 'Team Member').trim().slice(0, 100),
        lastCheckInTime: checkInTime,
      });
      if (liveTask.linkedActivityId && liveTask.status === 'todo') {
        const linkedAct = leadActivities.find((a) => a.id === liveTask.linkedActivityId);
        if (linkedAct && linkedAct.status === 'todo') {
          try {
            await updateLeadActivity(linkedAct.id, { status: 'in_progress' });
          } catch (syncErr) {
            console.warn('Could not sync task check-in status to linked activity:', syncErr);
          }
        }
      }
      void notifyAdmins({
        module: 'Tasks',
        title: `Checked in on task: ${liveTask.title}`,
        body: `Started working on "${liveTask.title}" at ${checkInTime}.`,
        linkedLeadId: liveTask.linkedLeadId || '',
      });
      showToast(`Checked in on "${liveTask.title}" at ${checkInTime}.`);
    } catch (err) {
      console.error('Failed to check in on task:', err);
      showToast(formatUserFacingFirestoreError(err, 'Could not check in to this task.'), 'error');
    } finally {
      taskCheckInOutBusyRef.current.delete(liveTask.id);
    }
  };

  const handleCheckOutTask = async (task: AgencyTask) => {
    if (!user?.uid) return;
    if (taskCheckInOutBusyRef.current.has(task.id)) return;
    const liveTask = tasks.find((t) => t.id === task.id) || task;
    if (!isTaskCheckedIn(liveTask)) {
      showToast(`"${liveTask.title}" is not currently checked in.`, 'info');
      return;
    }

    taskCheckInOutBusyRef.current.add(liveTask.id);
    try {
      const calc = calculateTaskCheckOutPayload(liveTask, Date.now());
      let createdTimesheetId: string | null = null;

      // Write timesheet entry BEFORE clearing the task check-in so a failed
      // timesheet write never loses the tracked session.
      if (calc.deltaSeconds >= 1) {
        const teamId = normalizeFunctionalTeam(
          liveTask.functionalTeam || linkedMember?.department || 'operation'
        );
        createdTimesheetId = await createTimesheetEntry(user.uid, {
          userId: user.uid,
          memberId: linkedMember?.id || user.uid,
          memberName: (linkedMember?.name || currentUserName || 'Team Member').trim().slice(0, 100),
          date: calc.date,
          source: 'task_timer',
          workMode: linkedMember?.workMode || 'office',
          checkInIso: calc.checkInIso,
          checkOutIso: calc.checkOutIso,
          checkInTime: calc.checkInTime,
          checkOutTime: calc.checkOutTime,
          durationSeconds: calc.deltaSeconds,
          hours: calc.hours,
          status: 'submitted',
          linkedLeadId: liveTask.linkedLeadId || '',
          linkedActivityId: liveTask.id,
          activityTitle: `Task: ${liveTask.title}`.slice(0, 160),
          businessUnit: liveTask.businessUnit || 'ADCA',
          functionalTeam: teamId,
          notes: 'Logged automatically from task check-in / check-out.',
        });
      }

      try {
        await updateTask(liveTask.id, {
          checkedInAtMs: null,
          checkedInByUid: '',
          checkedInByName: '',
          accumulatedSeconds: calc.nextAccumulatedSeconds,
          sessionCount: calc.nextSessionCount,
          lastCheckInTime: calc.checkInTime,
          lastCheckOutTime: calc.checkOutTime,
        });
      } catch (updateErr) {
        if (createdTimesheetId) {
          try {
            await deleteTimesheetEntry(createdTimesheetId);
          } catch (rollbackErr) {
            console.warn('Could not roll back timesheet entry after task check-out failure:', rollbackErr);
          }
        }
        throw updateErr;
      }

      void notifyAdmins({
        module: 'Tasks',
        title: `Checked out of task: ${liveTask.title}`,
        body:
          calc.deltaSeconds >= 1
            ? `Logged ${formatDurationSeconds(calc.deltaSeconds)} on "${liveTask.title}".`
            : `Checked out of "${liveTask.title}".`,
        linkedLeadId: liveTask.linkedLeadId || '',
      });

      if (calc.deltaSeconds >= 1) {
        showToast(
          `Checked out of "${liveTask.title}" & logged ${formatDurationSeconds(calc.deltaSeconds)} to timesheets.`
        );
      } else {
        showToast(`Checked out of "${liveTask.title}".`);
      }
    } catch (err) {
      console.error('Failed to check out of task:', err);
      showToast(
        formatUserFacingFirestoreError(err, 'Could not check out of this task and log your session.'),
        'error'
      );
    } finally {
      taskCheckInOutBusyRef.current.delete(liveTask.id);
    }
  };

  const handleDeleteTaskRequest = (task: AgencyTask) => {
    if (!user?.uid || (task.ownerId !== user.uid && !isCrmAdmin)) {
      showToast('Only the creator of this task or an admin can delete it.', 'error');
      return;
    }
    setConfirmDialog({
      title: `Delete task "${task.title}"?`,
      description: 'Permanently removes this task from your workspace.',
      confirmLabel: 'Delete task',
      destructive: true,
      onConfirm: () =>
        runConfirmAction(async () => {
          await deleteTask(task.id);
          void notifyAdmins({
            module: 'Tasks',
            title: `Deleted task: ${task.title}`,
            body: `Removed task "${task.title}".`,
          });
          showToast('Task deleted.');
        }),
    });
  };

  const handlePostMessage = async (
    data: Omit<AgencyMessage, 'id' | 'ownerId' | 'createdAt'>
  ) => {
    if (!user?.uid) return;
    await createAgencyMessage(user.uid, data);
    void notifyAdmins({
      module: 'Discussions',
      title: `Posted in #${data.channel || 'general'}`,
      body: (data.body || '').slice(0, 180) || 'Posted a new discussion message.',
    });
  };

  const handleUpdateMemberTeams = async (
    memberId: string,
    nextDepartments: FunctionalTeam[],
    nextPrimary?: FunctionalTeam
  ) => {
    if (!user?.uid || !isCrmAdmin) {
      showToast('Only admins can add or remove group members.', 'error');
      return;
    }
    const targetMember = teamMembers.find((m) => m.id === memberId);
    await updateTeamMemberDepartments(memberId, nextDepartments, nextPrimary);
    showToast(
      `Updated team groups for ${targetMember?.name || 'employee'}.`
    );
  };

  const handleSendCheckInReminder = async (
    channel: MessageChannel,
    missingMembers: TeamMember[]
  ) => {
    if (!user?.uid || !isCrmAdmin || missingMembers.length === 0) return;
    const names = missingMembers.map((m) => `@${m.name.split(' ')[0]}`).join(' ');
    await createAgencyMessage(user.uid, {
      channel,
      authorName: linkedMember?.name || currentUserName,
      authorEmail: currentUserEmail,
      body: `*Check-In Reminder* — Please remember to check in for today (${todayIsoForAttendance}). Pending: ${names}`,
      linkedLeadId: '',
      linkedOrderId: '',
      messageType: 'text',
    });
    const notifyTargets = missingMembers.filter(
      (m) => m.linkedUserId && m.linkedUserId !== user.uid
    );
    await Promise.allSettled(
      notifyTargets.map((m) =>
        createNotification(user.uid, {
          channel: 'notification',
          recipientUid: m.linkedUserId!,
          recipientName: m.name,
          recipientEmail: m.email || '',
          senderUid: user.uid,
          senderName: linkedMember?.name || currentUserName,
          senderEmail: currentUserEmail,
          category: 'system',
          title: 'Daily Check-In Reminder',
          body: `Friendly reminder from ${linkedMember?.name || currentUserName}: please check in for ${todayIsoForAttendance}.`,
          linkedLeadId: '',
          linkedActivityId: '',
          read: false,
        })
      )
    );
    showToast(`Sent check-in reminder alert to ${missingMembers.length} employee${missingMembers.length === 1 ? '' : 's'}.`);
  };

  const handleDeleteMessageRequest = (message: AgencyMessage) => {
    if (!user?.uid || message.ownerId !== user.uid) {
      showToast('Only the author can delete this message.', 'error');
      return;
    }
    setConfirmDialog({
      title: 'Delete message?',
      description: 'This removes the message from the team discussion channel.',
      confirmLabel: 'Delete message',
      destructive: true,
      onConfirm: () =>
        runConfirmAction(async () => {
          await deleteAgencyMessage(message.id);
          void notifyAdmins({
            module: 'Discussions',
            title: `Deleted message in #${message.channel || 'general'}`,
            body: 'Removed a discussion message.',
          });
          showToast('Message deleted.');
        }),
    });
  };

  const handlePostDirectMessage = async (
    data: Omit<DirectMessage, 'id' | 'ownerId' | 'createdAt'>
  ) => {
    if (!user?.uid) return;
    await createDirectMessage(user.uid, data);
    // Log metadata only — never expose private DM message body to admin feed.
    void notifyAdmins({
      module: 'Discussions',
      title: `Sent direct message to ${data.recipientName || 'teammate'}`,
      body: 'Private 1-on-1 message activity.',
    });
  };

  const handleDeleteDirectMessageRequest = (dm: DirectMessage) => {
    if (!user?.uid || dm.ownerId !== user.uid) {
      showToast('Only the sender can delete this direct message.', 'error');
      return;
    }
    setConfirmDialog({
      title: 'Delete direct message?',
      description: 'This removes the message from your private conversation.',
      confirmLabel: 'Delete message',
      destructive: true,
      onConfirm: () =>
        runConfirmAction(async () => {
          await deleteDirectMessage(dm.id);
          void notifyAdmins({
            module: 'Discussions',
            title: 'Deleted a direct message',
            body: 'Removed a private 1-on-1 message.',
          });
          showToast('Direct message deleted.');
        }),
    });
  };

  const handleUpdateMessageBody = useCallback(async (messageId: string, body: string) => {
    await updateAgencyMessageBody(messageId, body);
  }, []);

  const handleUpdateMessageReactions = useCallback(
    async (messageId: string, nextReactions: Record<string, string>) => {
      await updateAgencyMessageReactions(messageId, nextReactions);
    },
    []
  );

  const handleSetMessagePinned = useCallback(async (messageId: string, pinned: boolean) => {
    await setAgencyMessagePinned(messageId, pinned);
  }, []);

  const handleUpdateMessagePoll = useCallback(async (messageId: string, poll: ChatPoll) => {
    await updateAgencyMessagePoll(messageId, poll);
  }, []);

  const handleUpdateDirectMessageBody = useCallback(async (dmId: string, body: string) => {
    await updateDirectMessageBody(dmId, body);
  }, []);

  const handleUpdateDirectMessageReactions = useCallback(
    async (dmId: string, nextReactions: Record<string, string>) => {
      await updateDirectMessageReactions(dmId, nextReactions);
    },
    []
  );

  const handleSetDirectMessagePinned = useCallback(async (dmId: string, pinned: boolean) => {
    await setDirectMessagePinned(dmId, pinned);
  }, []);

  const handleUpdateDirectMessagePoll = useCallback(async (dmId: string, poll: ChatPoll) => {
    await updateDirectMessagePoll(dmId, poll);
  }, []);

  const handleMarkDirectMessageRead = useCallback(
    async (dmId: string) => {
      const dm = directMessages.find((m) => m.id === dmId);
      if (dm?.readByRecipient) return;
      await markDirectMessageRead(dmId);
    },
    [directMessages]
  );

  const handleCreateClient = async (
    data: Omit<Client, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>
  ) => {
    if (!user?.uid) return;
    const clientId = await createClient(user.uid, data);
    setClients((prev) => [
      { id: clientId, ownerId: user.uid, createdAt: Date.now(), updatedAt: Date.now(), ...data },
      ...prev,
    ]);
    void notifyAdmins({
      module: 'Clients',
      title: `Added client: ${data.name}`,
      body: `Created client profile "${data.name}".`,
    });
    showToast(`Added client "${data.name}".`);
  };

  const handleUpdateClient = async (
    clientId: string,
    data: Partial<Omit<Client, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>>
  ) => {
    const existing = clients.find((c) => c.id === clientId);
    await updateClient(clientId, data);
    setClients((prev) =>
      prev.map((item) =>
        item.id === clientId ? { ...item, ...data, updatedAt: Date.now() } : item
      )
    );
    void notifyAdmins({
      module: 'Clients',
      title: `Updated client: ${data.name || existing?.name || 'Client'}`,
      body: `Updated profile for "${data.name || existing?.name || 'Client'}".`,
    });
    showToast('Client updated.');
  };

  const handleDeleteClientRequest = (client: Client) => {
    if (!user?.uid || (client.ownerId !== user.uid && !isCrmAdmin)) {
      showToast('Only the record creator or an admin can delete this client.', 'error');
      return;
    }
    setConfirmDialog({
      title: `Delete client "${client.name}"?`,
      description: 'Removes this client profile from your ERP directory.',
      confirmLabel: 'Delete client',
      destructive: true,
      onConfirm: () =>
        runConfirmAction(async () => {
          await deleteClient(client.id);
          setClients((prev) => prev.filter((item) => item.id !== client.id));
          void notifyAdmins({
            module: 'Clients',
            title: `Deleted client: ${client.name}`,
            body: `Removed client "${client.name}" from ERP directory.`,
          });
          showToast('Client deleted.');
        }),
    });
  };

  const handleCreateInvoice = async (
    data: Omit<Invoice, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>
  ) => {
    if (!user?.uid) return;
    const invoiceId = await createInvoice(user.uid, data);
    setInvoices((prev) => [
      { id: invoiceId, ownerId: user.uid, createdAt: Date.now(), updatedAt: Date.now(), ...data },
      ...prev,
    ]);
    void notifyAdmins({
      module: 'Finance',
      title: `Created invoice ${data.invoiceNumber}`,
      body: `Invoice for ${data.clientName} (${data.currency} ${data.amount}).`,
    });
    showToast(`Created invoice ${data.invoiceNumber}.`);
  };

  const handleUpdateInvoiceStatus = async (
    invoice: Invoice,
    status: InvoiceStatus,
    amountPaid?: number
  ) => {
    await updateInvoiceStatus(invoice.id, status, amountPaid);
    setInvoices((prev) =>
      prev.map((item) =>
        item.id === invoice.id
          ? {
              ...item,
              status,
              ...(typeof amountPaid === 'number' ? { amountPaid } : {}),
              updatedAt: Date.now(),
            }
          : item
      )
    );
    void notifyAdmins({
      module: 'Finance',
      title: `Invoice ${invoice.invoiceNumber} marked ${status}`,
      body: `Updated ${invoice.clientName}'s invoice (${invoice.currency} ${invoice.amount}) to ${status}.`,
    });
    showToast(`Invoice ${invoice.invoiceNumber} marked ${status}.`);
  };

  const handleDeleteInvoiceRequest = (invoice: Invoice) => {
    if (!user?.uid || (invoice.ownerId !== user.uid && !isCrmAdmin)) {
      showToast('Only the creator or an admin can delete this invoice.', 'error');
      return;
    }
    setConfirmDialog({
      title: `Delete invoice ${invoice.invoiceNumber}?`,
      description: `Removes the invoice for ${invoice.clientName}.`,
      confirmLabel: 'Delete invoice',
      destructive: true,
      onConfirm: () =>
        runConfirmAction(async () => {
          await deleteInvoice(invoice.id);
          setInvoices((prev) => prev.filter((item) => item.id !== invoice.id));
          void notifyAdmins({
            module: 'Finance',
            title: `Deleted invoice ${invoice.invoiceNumber}`,
            body: `Removed invoice for ${invoice.clientName}.`,
          });
          showToast('Invoice deleted.');
        }),
    });
  };

  const handleCreateExpense = async (
    data: Omit<Expense, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>
  ) => {
    if (!user?.uid) return;
    const expenseId = await createExpense(user.uid, data);
    setExpenses((prev) => [
      { id: expenseId, ownerId: user.uid, createdAt: Date.now(), updatedAt: Date.now(), ...data },
      ...prev,
    ]);
    void notifyAdmins({
      module: 'Finance',
      title: `Recorded expense: ${data.title}`,
      body: `${data.vendor || 'Expense'} · ${data.currency} ${data.amount}.`,
    });
    showToast(`Recorded expense "${data.title}".`);
  };

  const handleUpdateExpenseStatus = async (expense: Expense, status: ExpenseStatus) => {
    await updateExpenseStatus(expense.id, status);
    setExpenses((prev) =>
      prev.map((item) =>
        item.id === expense.id ? { ...item, status, updatedAt: Date.now() } : item
      )
    );
    void notifyAdmins({
      module: 'Finance',
      title: `Expense ${status}: ${expense.title}`,
      body: `Marked "${expense.title}" (${expense.currency} ${expense.amount}) as ${status}.`,
    });
    showToast(`Expense marked ${status}.`);
  };

  const handleDeleteExpenseRequest = (expense: Expense) => {
    if (!user?.uid || (expense.ownerId !== user.uid && !isCrmAdmin)) {
      showToast('Only the creator or an admin can delete this expense.', 'error');
      return;
    }
    setConfirmDialog({
      title: `Delete expense "${expense.title}"?`,
      description: 'Removes this expense record from Finance.',
      confirmLabel: 'Delete expense',
      destructive: true,
      onConfirm: () =>
        runConfirmAction(async () => {
          await deleteExpense(expense.id);
          setExpenses((prev) => prev.filter((item) => item.id !== expense.id));
          void notifyAdmins({
            module: 'Finance',
            title: `Deleted expense: ${expense.title}`,
            body: `Removed "${expense.title}" from Finance.`,
          });
          showToast('Expense deleted.');
        }),
    });
  };

  // --- Effezient Field Sales, Field Service & Orders/Inventory Handlers ---
  const handleCreateTourPlan = async (
    data: Omit<TourPlan, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>
  ) => {
    if (!user?.uid) return;
    const id = await createTourPlan(user.uid, data);
    setTourPlans((prev) => [{ id, ownerId: user.uid, createdAt: Date.now(), updatedAt: Date.now(), ...data }, ...prev]);
    playSound('success');
    showToast(`Created tour plan "${data.title}".`);
  };

  const handleUpdateTourStatus = async (id: string, status: TourPlanStatus) => {
    await updateTourPlanStatus(id, status);
    setTourPlans((prev) => prev.map((tp) => (tp.id === id ? { ...tp, status, updatedAt: Date.now() } : tp)));
    playSound('tab');
    showToast(`Tour plan marked ${status}.`);
  };

  const handleDeleteTourPlan = async (id: string) => {
    await deleteTourPlan(id);
    setTourPlans((prev) => prev.filter((tp) => tp.id !== id));
    showToast('Tour plan deleted.');
  };

  const handleCreateFieldVisit = async (
    data: Omit<FieldVisit, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>
  ) => {
    if (!user?.uid) return;
    const id = await createFieldVisit(user.uid, data);
    setFieldVisits((prev) => [{ id, ownerId: user.uid, createdAt: Date.now(), updatedAt: Date.now(), ...data }, ...prev]);
    if (data.tourPlanId) {
      const plan = tourPlans.find((tp) => tp.id === data.tourPlanId);
      if (plan) {
        const nextCount = (plan.completedVisits || 0) + 1;
        void incrementTourPlanVisits(plan.id, nextCount);
        setTourPlans((prev) =>
          prev.map((tp) => (tp.id === plan.id ? { ...tp, completedVisits: nextCount, updatedAt: Date.now() } : tp))
        );
      }
    }
    playSound('success');
    showToast(`Logged field visit at ${data.clientName}.`);
  };

  const handleClaimTravelExpense = async (visit: FieldVisit) => {
    if (!user?.uid || visit.expenseClaimed || visit.travelAllowance <= 0) return;
    await handleCreateExpense({
      title: `Field Travel: ${visit.clientName} (${visit.visitDate})`,
      vendor: visit.repName || currentUserName,
      category: 'travel',
      currency: 'INR',
      amount: visit.travelAllowance,
      date: visit.visitDate,
      status: 'pending',
      billable: false,
      clientName: visit.clientName,
      businessUnit: visit.businessUnit,
      notes: `Auto-claimed from field visit (${visit.distanceKm} km). ${visit.notes || ''}`.trim(),
    });
    await markFieldVisitExpenseClaimed(visit.id);
    setFieldVisits((prev) =>
      prev.map((v) => (v.id === visit.id ? { ...v, expenseClaimed: true, updatedAt: Date.now() } : v))
    );
    playSound('success');
    showToast(`Travel claim of INR ${visit.travelAllowance} submitted to Finance.`);
  };

  const handleDeleteFieldVisit = async (id: string) => {
    await deleteFieldVisit(id);
    setFieldVisits((prev) => prev.filter((v) => v.id !== id));
    showToast('Field visit removed.');
  };

  const handleCreateServiceTicket = async (
    data: Omit<ServiceTicket, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>
  ) => {
    if (!user?.uid) return;
    const id = await createServiceTicket(user.uid, data);
    setServiceTickets((prev) => [{ id, ownerId: user.uid, createdAt: Date.now(), updatedAt: Date.now(), ...data }, ...prev]);
    playSound('success');
    showToast(`Opened ticket ${data.ticketNumber}.`);
  };

  const handleUpdateServiceTicketStatus = async (id: string, status: ServiceTicketStatus) => {
    const resolvedAtIso = status === 'resolved' || status === 'closed' ? new Date().toISOString() : undefined;
    await updateServiceTicketStatus(id, status, resolvedAtIso);
    setServiceTickets((prev) =>
      prev.map((tk) =>
        tk.id === id ? { ...tk, status, ...(resolvedAtIso ? { resolvedAtIso } : {}), updatedAt: Date.now() } : tk
      )
    );
    playSound(resolvedAtIso ? 'success' : 'tab');
    showToast(`Ticket marked ${status.replace('_', ' ')}.`);
  };

  const handleDeleteServiceTicket = async (id: string) => {
    await deleteServiceTicket(id);
    setServiceTickets((prev) => prev.filter((tk) => tk.id !== id));
    showToast('Service ticket deleted.');
  };

  const handleCreateAmcContract = async (
    data: Omit<AmcContract, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>
  ) => {
    if (!user?.uid) return;
    const id = await createAmcContract(user.uid, data);
    setAmcContracts((prev) => [{ id, ownerId: user.uid, createdAt: Date.now(), updatedAt: Date.now(), ...data }, ...prev]);
    playSound('success');
    showToast(`Created AMC ${data.contractNumber}.`);
  };

  const handleLogAmcVisit = async (contract: AmcContract) => {
    const nextCompleted = (contract.visitsCompleted || 0) + 1;
    await logAmcPreventiveVisit(contract.id, nextCompleted);
    setAmcContracts((prev) =>
      prev.map((c) => (c.id === contract.id ? { ...c, visitsCompleted: nextCompleted, updatedAt: Date.now() } : c))
    );
    playSound('success');
    showToast(`Logged PM visit ${nextCompleted}/${contract.visitsPerYear} for ${contract.clientName}.`);
  };

  const handleDeleteAmcContract = async (id: string) => {
    await deleteAmcContract(id);
    setAmcContracts((prev) => prev.filter((c) => c.id !== id));
    showToast('AMC contract removed.');
  };

  const handleCreateEquipmentAsset = async (
    data: Omit<EquipmentAsset, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>
  ) => {
    if (!user?.uid) return;
    const id = await createEquipmentAsset(user.uid, data);
    setEquipmentAssets((prev) => [{ id, ownerId: user.uid, createdAt: Date.now(), updatedAt: Date.now(), ...data }, ...prev]);
    playSound('success');
    showToast(`Registered asset ${data.serialNumber}.`);
  };

  const handleDeleteEquipmentAsset = async (id: string) => {
    await deleteEquipmentAsset(id);
    setEquipmentAssets((prev) => prev.filter((eq) => eq.id !== id));
    showToast('Equipment asset deleted.');
  };

  const handleCreateSalesOrder = async (
    data: Omit<SalesOrder, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>
  ) => {
    if (!user?.uid) return;
    const id = await createSalesOrder(user.uid, data);
    setSalesOrders((prev) => [{ id, ownerId: user.uid, createdAt: Date.now(), updatedAt: Date.now(), ...data }, ...prev]);
    playSound('success');
    showToast(`Created order ${data.orderNumber}.`);
  };

  const handleUpdateSalesOrderStatus = async (id: string, status: SalesOrderStatus) => {
    const order = salesOrders.find((o) => o.id === id);
    if (status === 'confirmed' && order) {
      const plan = planStockDeductionForOrder(order, inventoryItems);
      if (!plan.alreadyDeducted && plan.deductions.length > 0) {
        const res = await confirmOrderWithStockDeduction(id, plan.deductions);
        setSalesOrders((prev) =>
          prev.map((o) =>
            o.id === id ? { ...o, status: 'confirmed', notes: res.nextNotes, updatedAt: Date.now() } : o
          )
        );
        if (res.appliedDeductions.length > 0) {
          const appliedMap = new Map(res.appliedDeductions.map((d) => [d.itemId, d.nextQty]));
          setInventoryItems((prev) =>
            prev.map((item) =>
              appliedMap.has(item.id)
                ? { ...item, stockQty: appliedMap.get(item.id)!, updatedAt: Date.now() }
                : item
            )
          );
          const lowWarnings = res.appliedDeductions.filter((d) => d.crossesReorder);
          playSound('success');
          showToast(
            lowWarnings.length > 0
              ? `Order confirmed · ${res.appliedDeductions.length} SKU${res.appliedDeductions.length === 1 ? '' : 's'} deducted (${lowWarnings.length} now at/below reorder).`
              : `Order confirmed · ${res.appliedDeductions.length} SKU${res.appliedDeductions.length === 1 ? '' : 's'} deducted from stock.`
          );
          return;
        }
      }
    }
    await updateSalesOrderStatus(id, status);
    setSalesOrders((prev) => prev.map((o) => (o.id === id ? { ...o, status, updatedAt: Date.now() } : o)));
    playSound('tab');
    showToast(`Order marked ${status}.`);
  };

  const handleConvertOrderToInvoice = async (order: SalesOrder) => {
    if (!user?.uid || order.status === 'invoiced' || order.status === 'cancelled') return;
    const today = new Date().toISOString().slice(0, 10);
    const due = new Date(Date.now() + 14 * 86400000).toISOString().slice(0, 10);
    const invoiceNumber = generateDocCode('INV', invoices.length + 1);
    await handleCreateInvoice({
      invoiceNumber,
      orderId: order.id,
      clientName: order.clientName,
      clientEmail: order.clientEmail || '',
      status: 'sent',
      currency: order.currency,
      amount: order.total,
      amountPaid: 0,
      issueDate: today,
      dueDate: due,
      driveFileId: '',
      businessUnit: selectedUnit === 'ALL' ? 'ADCA' : selectedUnit,
      notes: `Converted from Sales Order ${order.orderNumber}.`,
    });
    await updateSalesOrderStatus(order.id, 'invoiced');
    setSalesOrders((prev) => prev.map((o) => (o.id === order.id ? { ...o, status: 'invoiced', updatedAt: Date.now() } : o)));
    playSound('levelup');
    showToast(`Order ${order.orderNumber} converted to invoice ${invoiceNumber}.`);
  };

  const handleDeleteSalesOrder = async (id: string) => {
    await deleteSalesOrder(id);
    setSalesOrders((prev) => prev.filter((o) => o.id !== id));
    showToast('Sales order deleted.');
  };

  const handleCreateInventoryItem = async (
    data: Omit<InventoryItem, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>
  ) => {
    if (!user?.uid) return;
    const id = await createInventoryItem(user.uid, data);
    setInventoryItems((prev) => [{ id, ownerId: user.uid, createdAt: Date.now(), updatedAt: Date.now(), ...data }, ...prev]);
    playSound('success');
    showToast(`Added SKU ${data.sku}.`);
  };

  const handleAdjustInventoryStock = async (item: InventoryItem, delta: number) => {
    const nextQty = Math.max(0, (item.stockQty || 0) + delta);
    await adjustInventoryStock(item.id, nextQty);
    setInventoryItems((prev) => prev.map((i) => (i.id === item.id ? { ...i, stockQty: nextQty, updatedAt: Date.now() } : i)));
    playSound('tab');
  };

  const handleDeleteInventoryItem = async (id: string) => {
    await deleteInventoryItem(id);
    setInventoryItems((prev) => prev.filter((i) => i.id !== id));
    showToast('SKU deleted.');
  };

  const handleCreateApproval = async (
    data: Omit<ApprovalItem, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>
  ) => {
    if (!user?.uid) return;
    await createApproval(user.uid, data);
    void notifyAdmins({
      module: 'Approvals',
      title: `Submitted approval: ${data.title}`,
      body: `Submitted "${data.title}" (${data.category}) for review.`,
    });
    showToast(`Submitted approval request "${data.title}".`);
  };

  const handleUpdateApprovalStatus = async (approvalId: string, status: ApprovalStatus) => {
    const existing = approvals.find((a) => a.id === approvalId);
    await updateApprovalStatus(approvalId, status);
    void notifyAdmins({
      module: 'Approvals',
      title: `Approval ${status.replace('_', ' ')}: ${existing?.title || 'Request'}`,
      body: `Marked "${existing?.title || 'Approval'}" as ${status.replace('_', ' ')}.`,
    });
    showToast(`Approval marked ${status.replace('_', ' ')}.`);
  };

  const handleDeleteApprovalRequest = (approval: ApprovalItem) => {
    if (!user?.uid || (approval.ownerId !== user.uid && !isCrmAdmin)) {
      showToast('Only the requester or an admin can delete this approval.', 'error');
      return;
    }
    setConfirmDialog({
      title: `Delete "${approval.title}"?`,
      description: 'Removes this approval request.',
      confirmLabel: 'Delete approval',
      destructive: true,
      onConfirm: () =>
        runConfirmAction(async () => {
          await deleteApproval(approval.id);
          void notifyAdmins({
            module: 'Approvals',
            title: `Deleted approval: ${approval.title}`,
            body: `Removed approval request "${approval.title}".`,
          });
          showToast('Approval deleted.');
        }),
    });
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
    const unitSuffix = selectedUnit === 'ALL' ? 'all' : selectedUnit.toLowerCase();
    link.href = url;
    link.download = `akshar-crm-${unitSuffix}-${dateStamp}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    showToast(`Exported ${scopedLeads.length} record${scopedLeads.length === 1 ? '' : 's'} to CSV.`);
  };

  const handleQuickCreate = (type: 'lead' | 'opportunity') => {
    setActiveSection(type === 'lead' ? 'leads' : 'opportunities');
    setShowLauncher(false);
    setAutoOpenCreate(type);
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

  const unsyncedActivityCount = findUnsyncedActivitiesForTasks(leadActivities, tasks).length;

  const myDayOpenCount = tasks.filter(
    (tk) =>
      tk.status !== 'done' &&
      (tk.assignedToUid === user.uid ||
        (linkedMember?.id && tk.assignedToUid === linkedMember.id) ||
        (!tk.assignedToUid && tk.ownerId === user.uid))
  ).length;

  const allNavGroups: {
    heading: string;
    items: { id: AppSection; label: string; icon: typeof Sun; count?: number }[];
  }[] = [
    {
      heading: t('nav.group.workspace'),
      items: [
        {
          id: 'overview',
          label: 'My Day',
          icon: Sun,
          count: myDayOpenCount > 0 ? myDayOpenCount : undefined,
        },
        { id: 'leads', label: 'CRM', icon: Users, count: leadCount + oppCount },
        { id: 'orders', label: 'Sales', icon: ShoppingCart, count: salesOrders.length > 0 ? salesOrders.length : undefined },
        { id: 'workforce', label: 'HRMS', icon: UserCog, count: activeMemberCount },
        {
          id: 'projects',
          label: 'Projects',
          icon: Briefcase,
          count: projects.filter((p) => p.status !== 'completed' && p.status !== 'on_hold').length,
        },
        { id: 'timesheets', label: 'Timesheets', icon: Clock },
        { id: 'socials', label: 'Socials', icon: Megaphone },
      ],
    },
  ];

  const navGroups = allNavGroups
    .map((group) => ({
      ...group,
      items: group.items.filter((item) =>
        hasModuleAccess(userPermissions, SECTION_PERMISSION_MAP[item.id], 'view')
      ),
    }))
    .filter((group) => group.items.length > 0);

  const visibleSections = navGroups.flatMap((g) => g.items.map((i) => i.id));
  const internalAllowedSections: AppSection[] = (
    ['profile', 'opportunities', 'activities', 'tasks', 'approvals', 'field-sales', 'field-service'] as AppSection[]
  ).filter((sec) => hasModuleAccess(userPermissions, SECTION_PERMISSION_MAP[sec], 'view'));
  const resolvedActiveSection: AppSection =
    internalAllowedSections.includes(activeSection) || visibleSections.includes(activeSection)
      ? activeSection
      : visibleSections[0] ?? 'overview';

  const todayIsoForAi = new Date().toISOString().slice(0, 10);
  const erpAssistantContext = assistantOpen
    ? buildErpAssistantContext({
        userName: linkedMember?.name || currentUserName,
        userEmail: currentUserEmail,
        userUid: user.uid,
        linkedMemberId: linkedMember?.id,
        userRole: linkedMember?.role || (isCrmAdmin ? 'Admin' : 'Team Member'),
        isCrmAdmin,
        accessibleModules: visibleSections,
        activeModule: resolvedActiveSection,
        selectedUnit,
        todayIso: todayIsoForAi,
        weeklyCapacityHours: linkedMember?.weeklyCapacityHours || 40,
        leads: scopedLeads,
        activities: scopedActivities,
        crmHistory,
        members: teamMembers,
        attendance,
        timesheets,
        leaveRequests,
        payrollRecords,
        holidaysCount: hrHolidays.length,
        projects,
        tasks,
        clients,
        invoices,
        expenses,
        approvals,
        messagesCount: agencyMessages.length,
        notifications,
        gamification: {
          totalXp: userGamification.totalXp,
          level: userGamification.level,
          levelTitle: userGamification.levelTitle,
          attendanceStreak: userGamification.attendanceStreak,
          badgesEarned: userGamification.badges.filter((b) => b.earned).length,
          leaderboardTop: agencyLeaderboardTop,
        },
        nowMs,
      })
    : {};
  const assistantSummaryLabel = `${scopedLeads.length} leads · ${tasks.length} tasks · ${invoices.length} invoices · Live`;

  const shortcutDescriptions: Record<MyDayShortcutId, string> = {
    bi: 'Pipeline, sales & workforce insights',
    rewards: 'XP levels, badges & leaderboard',
    profile: 'Your employee details & language',
    leads: 'Prospect directory & outreach',
    opportunities: 'Deal board & stage progress',
    activities: 'Calls, follow-ups & live timers',
    clients: 'Retainers & client accounts',
    tasks: 'Daily tasks & check-in timers',
    projects: 'Delivery tracker & progress',
    approvals: 'Creative sign-offs & reviews',
    discussions: 'Chats, check-in reminders & alerts',
    notifications: 'View alerts inside Discussions',
    finance: 'Invoices, expenses & margins',
    workforce: 'Attendance, leave & HRMS',
  };

  const myDayShortcutCatalog: MyDayShortcutOption[] = allNavGroups
    .flatMap((group) => group.items)
    .filter(
      (item) =>
        (item.id === 'leads' || item.id === 'projects' || item.id === 'workforce') &&
        hasModuleAccess(userPermissions, SECTION_PERMISSION_MAP[item.id], 'view')
    )
    .map((item) => ({
      id: item.id as MyDayShortcutId,
      label: item.label,
      description: shortcutDescriptions[item.id as MyDayShortcutId],
      icon: item.icon,
      count: item.count,
    }));

  const moduleIconStyles: Record<AppSection, { bg: string; color: string }> = {
    overview: { bg: 'bg-[#FECD04]', color: 'text-[#0A0A0A]' },
    relationships: { bg: 'bg-[#18181B]', color: 'text-[#FECD04]' },
    rewards: { bg: 'bg-[#FEF3C7]', color: 'text-[#92400E]' },
    leads: { bg: 'bg-[#DBEAFE]', color: 'text-[#1E40AF]' },
    opportunities: { bg: 'bg-[#E0F2FE]', color: 'text-[#075985]' },
    activities: { bg: 'bg-[#DCFCE7]', color: 'text-[#166534]' },
    clients: { bg: 'bg-[#F1F5F9]', color: 'text-[#0F172A]' },
    tasks: { bg: 'bg-[#E0E7FF]', color: 'text-[#312E81]' },
    projects: { bg: 'bg-[#CCFBF1]', color: 'text-[#115E59]' },
    timesheets: { bg: 'bg-[#FEF3C7]', color: 'text-[#92400E]' },
    socials: { bg: 'bg-[#FCE7F3]', color: 'text-[#9D174D]' },
    approvals: { bg: 'bg-[#FCE7F3]', color: 'text-[#9D174D]' },
    discussions: { bg: 'bg-[#FFEDD5]', color: 'text-[#9A3412]' },
    finance: { bg: 'bg-[#D1FAE5]', color: 'text-[#065F46]' },
    'field-sales': { bg: 'bg-[#FEF3C7]', color: 'text-[#92400E]' },
    'field-service': { bg: 'bg-[#FFE4E6]', color: 'text-[#9F1239]' },
    orders: { bg: 'bg-[#E0E7FF]', color: 'text-[#3730A3]' },
    notifications: { bg: 'bg-[#FEE2E2]', color: 'text-[#991B1B]' },
    workforce: { bg: 'bg-[#E5E7EB]', color: 'text-[#111827]' },
    profile: { bg: 'bg-[#F4F4F1]', color: 'text-[#0A0A0A]' },
  };

  const launcherDescriptions: Partial<Record<AppSection, string>> = {
    ...shortcutDescriptions,
    overview: 'All assigned work, progress bars, pending, overdue & completed items',
    leads: 'Pipeline, lead scoring, forecast, assignment rules & lost reasons',
    orders: 'Quotations, GST sales orders, inventory & auto stock deduction',
    workforce: 'Directory, org chart, skills, onboarding, attendance & payroll',
    projects: 'Projects, profitability, milestones, subtasks & task boards',
    timesheets: 'Live shift timer, weekly grid matrix & billable utilization',
    socials: 'Multi-platform posts, calendar, UTM links & CRM lead capture',
  };

  const launcherModules: LauncherModuleItem[] = navGroups.flatMap((group) =>
    group.items.map((item) => ({
      id: item.id,
      label: item.label,
      description: launcherDescriptions[item.id] || 'Open workspace module',
      groupId: group.heading,
      groupLabel: group.heading,
      icon: item.icon,
      count: item.count,
      iconBg: moduleIconStyles[item.id]?.bg || 'bg-[#F4F4F1]',
      iconColor: moduleIconStyles[item.id]?.color || 'text-[#0A0A0A]',
    }))
  );

  return (
    <div className="min-h-screen bg-[#F7F7F5] flex flex-col">
      {showLauncher ? (
        <div className="flex-1 min-w-0">
          {quotaExceeded && (
            <div
              role="alert"
              className="mx-auto max-w-[1200px] mt-4 px-4 sm:px-6 lg:px-10"
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border border-[#F59E0B]/40 bg-[#FFFBEB] px-4 py-3 text-xs text-[#92400E]">
                <p className="leading-relaxed">
                  <strong className="font-semibold text-[#78350F]">Daily database read limit reached:</strong>{' '}
                  Showing cached records until the free daily quota resets at midnight Pacific (1:30 PM IST).
                </p>
                <button
                  type="button"
                  onClick={() => setQuotaExceeded(false)}
                  className="shrink-0 self-start sm:self-center rounded-md border border-[#F59E0B]/40 bg-white px-2.5 py-1 text-[11px] font-semibold text-[#78350F] hover:bg-[#FEF3C7]"
                >
                  Dismiss
                </button>
              </div>
            </div>
          )}
          <ModuleLauncher
            userName={linkedMember?.name || currentUserName}
            userRole={linkedMember?.role || (isCrmAdmin ? 'Admin' : 'Team Member')}
            selectedUnit={selectedUnit}
            modules={launcherModules}
            openShift={openShift}
            shiftElapsedSeconds={shiftElapsedSeconds}
            pulseStats={{
              leadCount,
              openTasksCount: tasks.filter((tk) => tk.status !== 'done').length,
              pendingApprovalsCount: approvals.filter((a) => a.status === 'pending').length,
              unreadAlertsCount: unreadCount,
              atRiskProjectsCount: projects.filter((p) => {
                const h = computeProjectHealthBadge(p, tasks, new Date().toISOString().slice(0, 10));
                return h.status !== 'completed' && h.status !== 'on_track';
              }).length,
            }}
            gamification={{
              level: userGamification.level,
              totalXp: userGamification.totalXp,
              levelProgressPercent: userGamification.levelProgressPercent,
              levelTitle: userGamification.levelTitle,
              attendanceStreak: userGamification.attendanceStreak,
              badgesEarned: userGamification.badges.filter((b) => b.earned).length,
            }}
            onOpenRewards={() => openModuleFromNav('rewards')}
            onSelectModule={(id) => openModuleFromNav(id)}
            onOpenProfile={() => openModuleFromNav('profile')}
            onToggleShift={() =>
              void (openShift
                ? handleCheckOut(openShift)
                : handleCheckIn(linkedMember?.workMode || 'office'))
            }
            onSignOut={() => void handleLogout()}
            onChangeUnit={(unit) => setSelectedUnit(unit)}
            pinnedIds={pinnedModuleIds}
            recentIds={recentModuleIds}
            onTogglePin={handleTogglePinModule}
            onOpenCommandPalette={() => setCommandPaletteOpen(true)}
          />
        </div>
      ) : (
        <>
      {/* Main Content (full-width, no sidebar) */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="h-16 bg-white/95 backdrop-blur-md border-b border-[#E5E5E2] px-4 lg:px-8 flex items-center justify-between gap-3 sticky top-0 z-30 no-print">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={() => setShowLauncher(true)}
              title="Back to all modules"
              className="shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FECD04] rounded-md"
            >
              <AksharLogo variant="mark-light" className="w-7 h-7" />
            </button>
            <button
              type="button"
              onClick={() => setShowLauncher(true)}
              aria-label="Back to all modules"
              title="Back to all modules"
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold text-[#0A0A0A] bg-[#F7F7F5] border border-[#E5E5E2] hover:border-[#0A0A0A] hover:bg-white rounded-md transition-colors whitespace-nowrap shrink-0"
            >
              <LayoutGrid className="w-3.5 h-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">Apps</span>
            </button>
            <HeaderQuickSwitcher
              modules={launcherModules}
              pinnedIds={pinnedModuleIds}
              recentIds={recentModuleIds}
              activeModuleId={resolvedActiveSection}
              onSelectModule={openModuleFromNav}
              onOpenLauncher={() => setShowLauncher(true)}
              onOpenCommandPalette={() => setCommandPaletteOpen(true)}
            />
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              disabled={shiftBusy}
              onClick={() =>
                void (openShift ? handleCheckOut(openShift) : handleCheckIn(linkedMember?.workMode || 'office'))
              }
              title={
                openShift
                  ? `Check out of active shift (${openShift.date !== todayIsoForAttendance ? `${openShift.date} ` : ''}started ${openShift.checkInTime})`
                  : 'Check in to start a shift session'
              }
              className={`inline-flex items-center gap-1.5 px-2 sm:px-2.5 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 disabled:opacity-60 ${
                openShift
                  ? 'bg-[#DC2626] text-white hover:bg-[#B91C1C]'
                  : 'bg-[#0A0A0A] text-[#FECD04] hover:bg-[#222222]'
              }`}
            >
              {openShift ? (
                <>
                  <LogOut className="w-3.5 h-3.5 shrink-0" />
                  <span className="hidden sm:inline">{t('action.checkOut')}</span>
                  <span className="font-mono tabular-nums text-[11px] sm:text-xs">{formatDurationSeconds(shiftElapsedSeconds)}</span>
                </>
              ) : (
                <>
                  <LogIn className="w-3.5 h-3.5 shrink-0" />
                  <span className="hidden sm:inline">{t('action.checkIn')}</span>
                </>
              )}
            </button>

            {runningTask && (
              <button
                type="button"
                onClick={() => void handleCheckOutTask(runningTask)}
                title={`Check out of task: ${runningTask.title}`}
                className="hidden md:inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-mono font-semibold text-[#0A0A0A] bg-[#DCFCE7] border border-[#86EFAC] rounded-md hover:bg-[#BBF7D0] transition-colors"
              >
                <LogOut className="w-3.5 h-3.5 shrink-0 text-[#15803D]" />
                <span className="max-w-[110px] truncate font-sans">{runningTask.title}</span>
                <span>{formatDurationSeconds(taskElapsedSeconds)}</span>
              </button>
            )}

            {runningActivity && (
              <button
                type="button"
                onClick={() => void handleStopTimer(runningActivity)}
                title={`Stop timer for ${runningActivity.title}`}
                className="hidden md:inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-mono font-semibold text-[#0A0A0A] bg-[#FFF8D6] border border-[#FECD04] rounded-md hover:bg-[#FECD04]/40 transition-colors"
              >
                <Pause className="w-3.5 h-3.5 shrink-0" />
                <span className="max-w-[110px] truncate font-sans">{runningActivity.title}</span>
                <span>{formatDurationSeconds(activityElapsedSeconds)}</span>
              </button>
            )}

            {hasModuleAccess(userPermissions, 'rewards', 'view') && (
              <button
                type="button"
                onClick={() => setActiveSection('rewards')}
                title={`Level ${userGamification.level} · ${userGamification.levelTitle} (${userGamification.totalXp.toLocaleString()} XP)`}
                className="hidden md:inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md bg-[#FAF9F6] border border-[#E5E5E2] hover:border-[#FECD04] hover:bg-[#FFFBEB] text-xs font-semibold text-[#0A0A0A] transition-colors whitespace-nowrap shrink-0"
              >
                <Zap className="w-3.5 h-3.5 text-[#8A6D00]" aria-hidden="true" />
                <span className="font-mono tabular-nums">Lv.{userGamification.level}</span>
                <span className="hidden lg:inline text-[#687080] font-mono tabular-nums">
                  {userGamification.totalXp.toLocaleString()} XP
                </span>
                {userGamification.attendanceStreak > 0 && (
                  <span className="inline-flex items-center gap-0.5 text-[#C2410C] font-mono tabular-nums">
                    <Flame className="w-3 h-3 animate-streak-flicker" aria-hidden="true" />
                    {userGamification.attendanceStreak}
                  </span>
                )}
              </button>
            )}

            <button
              type="button"
              onClick={() => {
                setAssistantHidden(false);
                setAssistantOpen((prev) => !prev);
              }}
              aria-label={assistantOpen ? 'Close Akshar AI' : 'Open Akshar AI'}
              title={assistantOpen ? 'Close Akshar AI' : 'Open Akshar AI'}
              className={`inline-flex items-center justify-center w-8 h-8 rounded-md border transition-colors shrink-0 ${
                assistantOpen
                  ? 'bg-[#0A0A0A] text-[#FECD04] border-[#0A0A0A]'
                  : 'bg-[#F7F7F5] text-[#0A0A0A] border-[#E5E5E2] hover:border-[#FECD04] hover:bg-[#FFFBEB]'
              }`}
            >
              <Sparkles className="w-4 h-4" aria-hidden="true" />
            </button>

            <NotificationBellPopover
              currentUserUid={user.uid}
              isCrmAdmin={isCrmAdmin}
              notifications={notifications}
              unreadCount={unreadCount}
              onMarkRead={handleMarkNotificationRead}
              onMarkAllRead={handleMarkAllNotificationsRead}
              onAutoDeleteItems={deleteNotificationsPermanently}
              onOpenLead={handleOpenLeadFromNotification}
              onOpenInbox={() => openDiscussionsTab('alerts')}
            />

            <div className="hidden sm:block">
              <LanguageSelector compact />
            </div>

            <label htmlFor="header-unit-select" className="sr-only">
              Filter business unit
            </label>
            <select
              id="header-unit-select"
              value={selectedUnit}
              onChange={(e) => setSelectedUnit(e.target.value as 'ALL' | BusinessUnit)}
              className="hidden sm:block px-2.5 py-1.5 text-xs font-mono font-semibold text-[#0A0A0A] bg-[#F7F7F5] border border-[#E5E5E2] rounded-md focus:outline-none focus:ring-2 focus:ring-[#FECD04]/45"
            >
              <option value="ALL">{t('action.allUnits')}</option>
              <option value="ADCA">ADCA</option>
              <option value="SB">SB</option>
              <option value="SBS">SBS</option>
            </select>

            <button
              type="button"
              onClick={handleExportCsv}
              disabled={scopedLeads.length === 0}
              className="hidden xl:inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#0A0A0A] bg-[#FECD04] hover:bg-[#E5B800] rounded-md transition-colors whitespace-nowrap shrink-0 disabled:opacity-50"
            >
              <Download className="w-3.5 h-3.5" />
              {t('action.exportCsv')}
            </button>

            <button
              type="button"
              onClick={() => setActiveSection('profile')}
              title="Open My Profile"
              aria-label="Open My Profile"
              className={`w-8 h-8 rounded-full text-xs font-bold flex items-center justify-center shrink-0 transition-colors ${
                resolvedActiveSection === 'profile'
                  ? 'bg-[#0A0A0A] text-[#FECD04] ring-2 ring-[#FECD04]'
                  : 'bg-[#FECD04] text-[#0A0A0A] hover:bg-[#E5B800]'
              }`}
            >
              {(linkedMember?.name || currentUserName || 'A').slice(0, 1).toUpperCase()}
            </button>

            <button
              type="button"
              onClick={() => void handleLogout()}
              aria-label={t('action.signOut')}
              title={t('action.signOut')}
              className="inline-flex items-center justify-center w-8 h-8 rounded-md border border-[#E5E5E2] bg-white text-[#525252] hover:text-[#0A0A0A] hover:border-[#0A0A0A] transition-colors shrink-0"
            >
              <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>
        </header>

        <main className="flex-1 px-4 sm:px-6 lg:px-8 py-6 lg:py-8 max-w-[1440px] w-full mx-auto">
          {quotaExceeded && (
            <div
              role="alert"
              className="mb-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border border-[#F59E0B]/40 bg-[#FFFBEB] px-4 py-3 text-xs text-[#92400E]"
            >
              <p className="leading-relaxed">
                <strong className="font-semibold text-[#78350F]">Daily database read limit reached:</strong>{' '}
                Showing any cached records until the free daily quota resets at midnight Pacific (1:30 PM IST).{' '}
                <a
                  href="https://console.firebase.google.com/project/charismatic-web-495407-u3/firestore/databases/ai-studio-b810c02b-6fa3-4b21-b05c-353905b2efe2/data?openUpgradeDialog=true"
                  target="_blank"
                  rel="noreferrer"
                  className="font-semibold underline hover:text-[#78350F]"
                >
                  View database usage
                </a>
              </p>
              <button
                type="button"
                onClick={() => setQuotaExceeded(false)}
                className="shrink-0 self-start sm:self-center rounded-md border border-[#F59E0B]/40 bg-white px-2.5 py-1 text-[11px] font-semibold text-[#78350F] hover:bg-[#FEF3C7]"
              >
                Dismiss
              </button>
            </div>
          )}
          {resolvedActiveSection === 'overview' && (
            <MyDayView
              currentUserUid={user.uid}
              currentUserName={linkedMember?.name || currentUserName}
              linkedMember={linkedMember}
              selectedUnit={selectedUnit}
              leads={scopedLeads}
              activities={scopedActivities}
              tasks={tasks}
              unsyncedActivityCount={unsyncedActivityCount}
              attendance={attendance}
              timesheets={timesheets}
              openShift={openShift}
              shortcutCatalog={myDayShortcutCatalog}
              shortcuts={userShortcuts}
              onSaveShortcuts={handleSaveMyDayShortcuts}
              onCheckIn={handleCheckIn}
              onCheckOut={handleCheckOut}
              onStartTimer={handleStartTimer}
              onStopTimer={handleStopTimer}
              onUpdateActivityStatus={handleUpdateActivityStatus}
              onUpdateTaskStatus={handleUpdateTaskStatus}
              onCheckInTask={handleCheckInTask}
              onCheckOutTask={handleCheckOutTask}
              onSyncActivitiesToTasks={handleSyncActivitiesToTasks}
              onOpenLead={handleOpenLeadFromNotification}
              onQuickCreate={handleQuickCreate}
              onCreateTaskQuick={
                isCrmAdmin ||
                userPermissions.tasks === 'edit' ||
                userPermissions.tasks === 'admin'
                  ? () => {
                      setAutoOpenCreateTask(true);
                      setActiveSection('tasks');
                    }
                  : undefined
              }
              onOpenTask={(taskId, mode) => {
                setFocusTaskRequest({ taskId, mode });
                setActiveSection('tasks');
              }}
              onDeleteTask={handleDeleteTaskRequest}
              taskAccessLevel={userPermissions.tasks}
              onNavigate={(section) => {
                if (section === 'notifications') {
                  openDiscussionsTab('alerts');
                } else if (section === 'bi') {
                  setCrmSuiteTab('forecast');
                  setActiveSection('leads');
                } else {
                  setActiveSection(section);
                }
              }}
              level={userGamification.level}
              levelTitle={userGamification.levelTitle}
              totalXp={userGamification.totalXp}
              attendanceStreak={userGamification.attendanceStreak}
              isCrmAdmin={isCrmAdmin}
              teamMembers={teamMembers}
              assignableUsers={assignableUsers}
              projects={projects}
              approvals={approvals}
              messages={agencyMessages}
              fieldVisits={fieldVisits}
              serviceTickets={serviceTickets}
              amcContracts={amcContracts}
              inventoryItems={inventoryItems}
              salesOrders={salesOrders}
              invoices={invoices}
              onOpenOpsModule={(section) => openModuleFromNav(section)}
              onOpenWorkspaceModule={(section) => openModuleFromNav(section)}
            />
          )}

          {resolvedActiveSection === 'profile' && (
            <ProfileModule
              currentUserUid={user.uid}
              currentUserName={currentUserName}
              currentUserEmail={currentUserEmail}
              linkedMember={linkedMember}
              isPrimaryAdmin={isPrimaryAdmin}
              isCrmAdmin={isCrmAdmin}
              userPermissions={userPermissions}
              onCreateMember={handleCreateMember}
              onUpdateMember={handleUpdateMember}
              onDeleteMember={handleDeleteMemberRequest}
              onSyncMyLink={handleSyncMyLink}
            />
          )}

          {(resolvedActiveSection === 'leads' || resolvedActiveSection === 'opportunities') && (
            <>
              <CrmOdooSuiteBar
                activeTab={crmSuiteTab}
                onChangeTab={setCrmSuiteTab}
                leads={scopedLeads}
                activities={leadActivities}
                assignableUsers={assignableUsers}
                currentUserUid={user.uid}
                onOpenLead={(leadId) => {
                  setFocusLeadId(leadId);
                  setCrmSuiteTab('workspace');
                }}
                onCreateQuotation={() => openModuleFromNav('orders')}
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
                  activeView={resolvedActiveSection}
                  onChangeView={(view) => setActiveSection(view)}
                  defaultUnit={selectedUnit === 'ALL' ? 'ADCA' : selectedUnit}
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
                  onReassignActivity={handleReassignActivity}
                  onDeleteActivity={handleDeleteActivityRequest}
                />
              )}
            </>
          )}

          {resolvedActiveSection === 'activities' && (
            <CrmActivitiesView
              leads={scopedLeads}
              activities={scopedActivities}
              crmHistory={scopedHistory}
              assignableUsers={assignableUsers}
              currentUserUid={user.uid}
              currentUserName={linkedMember?.name || currentUserName}
              isCrmAdmin={isCrmAdmin}
              onCreateActivity={handleCreateActivity}
              onUpdateActivity={handleUpdateActivity}
              onUpdateActivityStatus={handleUpdateActivityStatus}
              onStartTimer={handleStartTimer}
              onStopTimer={handleStopTimer}
              onDeleteActivity={handleDeleteActivityRequest}
            />
          )}

          {resolvedActiveSection === 'clients' && (
            <ClientsModule
              clients={clients}
              currentUserUid={user.uid}
              accessLevel={userPermissions.clients}
              onCreateClient={handleCreateClient}
              onUpdateClient={handleUpdateClient}
              onDeleteClient={handleDeleteClientRequest}
            />
          )}

          {resolvedActiveSection === 'tasks' && (
            <TasksModule
              tasks={tasks}
              projects={projects}
              leads={leads}
              timesheets={timesheets}
              assignableUsers={assignableUsers}
              currentUserUid={user.uid}
              currentUserName={linkedMember?.name || currentUserName}
              selectedUnit={selectedUnit}
              accessLevel={userPermissions.tasks}
              onCreateTask={handleCreateTask}
              onUpdateTask={handleUpdateTask}
              onUpdateStatus={handleUpdateTaskStatus}
              onBulkUpdateStatus={handleBulkUpdateTaskStatus}
              onBulkUpdatePriority={handleBulkUpdateTaskPriority}
              onCheckInTask={handleCheckInTask}
              onCheckOutTask={handleCheckOutTask}
              onDeleteTask={handleDeleteTaskRequest}
              onOpenLead={handleOpenLeadFromNotification}
              unsyncedActivityCount={unsyncedActivityCount}
              onSyncActivitiesToTasks={handleSyncActivitiesToTasks}
              isCrmAdmin={isCrmAdmin}
              autoOpenCreateTask={autoOpenCreateTask}
              onClearAutoOpenCreateTask={() => setAutoOpenCreateTask(false)}
              focusTaskRequest={focusTaskRequest}
              onClearFocusTaskRequest={() => setFocusTaskRequest(null)}
            />
          )}

          {resolvedActiveSection === 'projects' && (
            <>
              <ProjectsOdooExtensions
                projects={projects}
                tasks={tasks}
                currentUserUid={user.uid}
                onOpenTasksView={() => openModuleFromNav('tasks')}
                onOpenTimesheets={() => openModuleFromNav('timesheets')}
              />
              <ProjectsModule
                projects={projects}
                clients={clients}
                assignableUsers={assignableUsers}
                currentUserUid={user.uid}
                currentUserName={linkedMember?.name || currentUserName}
                selectedUnit={selectedUnit}
                accessLevel={userPermissions.projects}
                onCreateProject={handleCreateProject}
                onUpdateProject={handleUpdateProject}
                onUpdateStatus={handleUpdateProjectStatus}
                onDeleteProject={handleDeleteProjectRequest}
              />
            </>
          )}

          {resolvedActiveSection === 'timesheets' && (
            <TimesheetsModule
              timesheets={timesheets}
              tasks={tasks}
              projects={projects}
              teamMembers={teamMembers}
              currentUserUid={user.uid}
              currentUserName={linkedMember?.name || currentUserName}
              linkedMember={linkedMember}
              openShift={openShift}
              shiftElapsedSeconds={shiftElapsedSeconds}
              isAdmin={isWorkforceAdmin}
              onCheckIn={handleCheckIn}
              onCheckOut={handleCheckOut}
              onCreateTimesheet={async (data) => {
                await createTimesheetEntry(user.uid, {
                  userId: user.uid,
                  memberId: linkedMember?.id || '',
                  memberName: linkedMember?.name || currentUserName,
                  date: data.date,
                  source: 'manual',
                  workMode: data.workMode,
                  checkInIso: `${data.date}T09:00:00.000Z`,
                  checkOutIso: `${data.date}T17:00:00.000Z`,
                  checkInTime: '09:00',
                  checkOutTime: '17:00',
                  durationSeconds: Math.round(data.hoursLogged * 3600),
                  hours: data.hoursLogged,
                  status: 'submitted',
                  linkedLeadId: '',
                  linkedActivityId: '',
                  activityTitle: '',
                  businessUnit: selectedUnit === 'ALL' ? 'ADCA' : selectedUnit,
                  functionalTeam: 'operation',
                  notes: data.notes,
                });
                showToast(`Logged ${data.hoursLogged}h timesheet entry.`);
              }}
              onUpdateTimesheetStatus={handleUpdateTimesheetStatus}
            />
          )}

          {resolvedActiveSection === 'socials' && (
            <SocialMarketingModule
              currentUserUid={user.uid}
              currentUserName={linkedMember?.name || currentUserName}
              onCreateLeadFromSocial={async ({ title, company, source, notes }) => {
                await handleCreateLead({
                  title,
                  company,
                  contactName: '',
                  contactEmail: '',
                  contactPhone: '',
                  expectedRevenue: 0,
                  probability: 20,
                  stage: 'new',
                  source,
                  serviceType: 'Social Media',
                  expectedCloseDate: '',
                  businessUnit: selectedUnit === 'ALL' ? 'ADCA' : selectedUnit,
                  recordType: 'lead',
                  notes,
                });
                showToast(`Created CRM lead: ${title}`);
              }}
            />
          )}

          {resolvedActiveSection === 'approvals' && (
            <ApprovalsModule
              approvals={approvals}
              currentUserUid={user.uid}
              currentUserName={linkedMember?.name || currentUserName}
              selectedUnit={selectedUnit}
              accessLevel={userPermissions.approvals}
              onCreateApproval={handleCreateApproval}
              onUpdateStatus={handleUpdateApprovalStatus}
              onDeleteApproval={handleDeleteApprovalRequest}
            />
          )}

          {resolvedActiveSection === 'discussions' && (
            <DiscussionsModule
              messages={agencyMessages}
              directMessages={directMessages}
              teamMembers={teamMembers}
              users={users}
              leads={leads}
              currentUserUid={user.uid}
              currentUserName={linkedMember?.name || currentUserName}
              currentUserEmail={currentUserEmail}
              accessLevel={userPermissions.discussions}
              isAdmin={isCrmAdmin}
              onUpdateMemberTeams={handleUpdateMemberTeams}
              hasCheckedInToday={todayCheckInStatus.hasCheckedInToday}
              isCurrentlyCheckedIn={Boolean(openShift)}
              todayWorkedHours={todayCheckInStatus.workedHours}
              dailyTargetHours={dailyTargetHours}
              notCheckedInMembers={notCheckedInMembers}
              onQuickCheckIn={() => handleCheckIn(linkedMember?.workMode || 'office')}
              onSendCheckInReminder={handleSendCheckInReminder}
              notifications={notifications}
              unreadNotificationsCount={unreadCount}
              assignableUsers={assignableUsers}
              onSendInMail={handleSendInMail}
              onMarkNotificationRead={handleMarkNotificationRead}
              onMarkAllNotificationsRead={handleMarkAllNotificationsRead}
              onAutoDeleteNotifications={deleteNotificationsPermanently}
              onDeleteNotification={handleDeleteNotificationRequest}
              initialTab={discussionsInitialTab}
              initialTabToken={discussionsTabToken}
              onPostMessage={handlePostMessage}
              onUpdateMessageBody={handleUpdateMessageBody}
              onUpdateMessageReactions={handleUpdateMessageReactions}
              onSetMessagePinned={handleSetMessagePinned}
              onUpdateMessagePoll={handleUpdateMessagePoll}
              onDeleteMessage={handleDeleteMessageRequest}
              onPostDirectMessage={handlePostDirectMessage}
              onUpdateDirectMessageBody={handleUpdateDirectMessageBody}
              onUpdateDirectMessageReactions={handleUpdateDirectMessageReactions}
              onSetDirectMessagePinned={handleSetDirectMessagePinned}
              onUpdateDirectMessagePoll={handleUpdateDirectMessagePoll}
              onMarkDirectMessageRead={handleMarkDirectMessageRead}
              onDeleteDirectMessage={handleDeleteDirectMessageRequest}
              onOpenLead={handleOpenLeadFromNotification}
            />
          )}

          {resolvedActiveSection === 'finance' && (
            <FinanceModule
              invoices={invoices}
              expenses={expenses}
              clients={clients}
              currentUserUid={user.uid}
              selectedUnit={selectedUnit}
              accessLevel={userPermissions.finance}
              onCreateInvoice={handleCreateInvoice}
              onUpdateInvoiceStatus={handleUpdateInvoiceStatus}
              onDeleteInvoice={handleDeleteInvoiceRequest}
              onCreateExpense={handleCreateExpense}
              onUpdateExpenseStatus={handleUpdateExpenseStatus}
              onDeleteExpense={handleDeleteExpenseRequest}
            />
          )}

          {resolvedActiveSection === 'workforce' && (
            <>
              <HrmsOdooExtensions
                members={teamMembers}
                currentUserUid={user.uid}
              />
              <HrmsModule
              currentUserUid={user.uid}
              currentUserName={linkedMember?.name || currentUserName}
              currentUserEmail={currentUserEmail}
              isPrimaryAdmin={isPrimaryAdmin}
              isCrmAdmin={isCrmAdmin}
              hasUnsyncedSelfAdmin={hasUnsyncedSelfAdmin}
              linkedMember={linkedMember}
              users={users}
              members={teamMembers}
              attendance={attendance}
              timesheets={timesheets}
              openShift={openShift}
              leaveRequests={leaveRequests}
              payrollRecords={payrollRecords}
              holidays={hrHolidays}
              documents={hrDocuments}
              leads={leads}
              leadActivities={leadActivities}
              selectedUnit={selectedUnit}
              onCheckIn={handleCheckIn}
              onCheckOut={handleCheckOut}
              onCreateMember={handleCreateMember}
              onUpdateMember={handleUpdateMember}
              onGrantCrmAdmin={handleGrantCrmAdmin}
              onSyncAllLinks={handleSyncAllLinks}
              onSyncMyLink={handleSyncMyLink}
              onToggleMemberActive={handleToggleMemberActive}
              onDeleteMember={handleDeleteMemberRequest}
              onCreateAttendance={handleCreateAttendance}
              onUpdateAttendance={handleUpdateAttendance}
              onDeleteAttendance={handleDeleteAttendanceRequest}
              onCreateTimesheet={handleCreateTimesheet}
              onUpdateTimesheetStatus={handleUpdateTimesheetStatus}
              onDeleteTimesheet={handleDeleteTimesheetRequest}
              onCreateLeave={handleCreateLeave}
              onUpdateLeaveStatus={handleUpdateLeaveStatus}
              onDeleteLeave={handleDeleteLeaveRequest}
              onCreatePayroll={handleCreatePayroll}
              onUpdatePayrollStatus={handleUpdatePayrollStatus}
              onDeletePayroll={handleDeletePayrollRequest}
              onCreateHoliday={handleCreateHoliday}
              onDeleteHoliday={handleDeleteHolidayRequest}
              onCreateDocument={handleCreateDocument}
              onDeleteDocument={handleDeleteDocumentRequest}
            />
            </>
          )}

          {resolvedActiveSection === 'relationships' && (
            <RelationshipsModule
              dataset={{
                clients,
                leads,
                leadActivities,
                tasks,
                projects,
                invoices,
                expenses,
                approvals,
                users,
                teamMembers,
                attendance,
                timesheets,
                leaveRequests,
                payrollRecords,
                hrDocuments,
                workActivities: [],
                crmHistory,
                messages: agencyMessages,
                directMessages,
              }}
              onNavigateToSection={(section, leadId) => {
                if (leadId) setFocusLeadId(leadId);
                openModuleFromNav(section);
              }}
              fieldVisits={fieldVisits}
              serviceTickets={serviceTickets}
              amcContracts={amcContracts}
              salesOrders={salesOrders}
              inventoryItems={inventoryItems}
              onOpenOpsModule={(section) => openModuleFromNav(section)}
            />
          )}

          {resolvedActiveSection === 'field-sales' && (
            <FieldSalesModule
              tourPlans={tourPlans}
              fieldVisits={fieldVisits}
              leads={leads}
              clients={clients}
              currentUserName={linkedMember?.name || currentUserName}
              currentUserUid={user.uid}
              selectedUnit={selectedUnit}
              canEdit={hasModuleAccess(userPermissions, 'crm', 'edit')}
              onCreateTourPlan={handleCreateTourPlan}
              onUpdateTourStatus={handleUpdateTourStatus}
              onDeleteTourPlan={handleDeleteTourPlan}
              onCreateFieldVisit={handleCreateFieldVisit}
              onClaimTravelExpense={handleClaimTravelExpense}
              onDeleteFieldVisit={handleDeleteFieldVisit}
            />
          )}

          {resolvedActiveSection === 'field-service' && (
            <FieldServiceModule
              tickets={serviceTickets}
              amcContracts={amcContracts}
              equipmentAssets={equipmentAssets}
              clients={clients}
              currentUserUid={user.uid}
              currentUserName={linkedMember?.name || currentUserName}
              selectedUnit={selectedUnit}
              canEdit={hasModuleAccess(userPermissions, 'projects', 'edit')}
              onCreateTicket={handleCreateServiceTicket}
              onUpdateTicketStatus={handleUpdateServiceTicketStatus}
              onDeleteTicket={handleDeleteServiceTicket}
              onCreateAmc={handleCreateAmcContract}
              onLogAmcVisit={handleLogAmcVisit}
              onDeleteAmc={handleDeleteAmcContract}
              onCreateEquipment={handleCreateEquipmentAsset}
              onDeleteEquipment={handleDeleteEquipmentAsset}
            />
          )}

          {resolvedActiveSection === 'orders' && (
            <>
              <SalesOdooExtensions
                salesOrders={salesOrders}
                onOpenCrm={() => {
                  setCrmSuiteTab('workspace');
                  openModuleFromNav('leads');
                }}
                onOpenCrmForecast={() => {
                  setCrmSuiteTab('forecast');
                  openModuleFromNav('leads');
                }}
              />
              <OrdersInventoryModule
                salesOrders={salesOrders}
                inventoryItems={inventoryItems}
                clients={clients}
                leads={leads}
                selectedUnit={selectedUnit}
                currentUserUid={user.uid}
                canEdit={hasModuleAccess(userPermissions, 'finance', 'edit')}
                onCreateOrder={handleCreateSalesOrder}
                onUpdateOrderStatus={handleUpdateSalesOrderStatus}
                onConvertOrderToInvoice={handleConvertOrderToInvoice}
                onDeleteOrder={handleDeleteSalesOrder}
                onCreateInventoryItem={handleCreateInventoryItem}
                onAdjustStock={handleAdjustInventoryStock}
                onDeleteInventoryItem={handleDeleteInventoryItem}
              />
            </>
          )}
        </main>
      </div>
        </>
      )}

      {/* Ctrl+K / Cmd+K Quick Command Palette */}
      <CommandPalette
        open={commandPaletteOpen}
        onClose={() => setCommandPaletteOpen(false)}
        modules={launcherModules}
        pinnedIds={pinnedModuleIds}
        recentIds={recentModuleIds}
        activeModuleId={showLauncher ? '' : resolvedActiveSection}
        isCheckedIn={Boolean(openShift)}
        onSelectModule={openModuleFromNav}
        onOpenLauncher={() => {
          setShowLauncher(true);
          setCommandPaletteOpen(false);
        }}
        onOpenProfile={() => openModuleFromNav('profile')}
        onToggleShift={() =>
          void (openShift
            ? handleCheckOut(openShift)
            : handleCheckIn(linkedMember?.workMode || 'office'))
        }
        onQuickCreateTask={
          isCrmAdmin || userPermissions.tasks === 'edit' || userPermissions.tasks === 'admin'
            ? () => {
                setAutoOpenCreateTask(true);
                setShowLauncher(false);
                setActiveSection('tasks');
              }
            : undefined
        }
        onQuickCreateLead={() => {
          setShowLauncher(false);
          handleQuickCreate('lead');
        }}
        onQuickCreateOpportunity={() => {
          setShowLauncher(false);
          handleQuickCreate('opportunity');
        }}
      />

      {/* Confirmation Modal */}
      <ConfirmModal
        dialog={confirmDialog}
        busy={confirmBusy}
        onClose={() => !confirmBusy && setConfirmDialog(null)}
      />

      {/* Bottom-Right Pop-Out Live Notifications & Toast */}
      <LiveNotificationStack
        popouts={livePopouts}
        toast={toast}
        assistantOpen={assistantOpen}
        onDismissPopout={dismissPopout}
        onDismissToast={() => setToast(null)}
        onOpenPopout={(item) => {
          dismissPopout(item.id);
          if (!item.read) {
            void handleMarkNotificationRead(item, true);
          }
          if (item.linkedLeadId) {
            handleOpenLeadFromNotification(item.linkedLeadId);
          } else {
            openDiscussionsTab('alerts');
          }
        }}
      />

      {/* Gamification XP Gain & Level-Up Celebration Overlays */}
      <XpGainBanner burst={xpBurst} onDismiss={() => setXpBurst(null)} />
      <LevelUpOverlay
        celebration={levelUpCelebration}
        onDismiss={() => setLevelUpCelebration(null)}
      />

      {/* Akshar AI ERP Guide & Live BI Chatbot */}
      <ErpAssistantBot
        open={assistantOpen}
        onOpenChange={(next) => {
          if (next) setAssistantHidden(false);
          setAssistantOpen(next);
        }}
        launcherHidden={assistantHidden}
        onHideLauncher={() => setAssistantHidden(true)}
        currentUserUid={user.uid}
        userName={linkedMember?.name || currentUserName}
        activeModule={t(SECTION_TITLE_KEYS[resolvedActiveSection])}
        erpContext={erpAssistantContext}
        contextSummaryLabel={assistantSummaryLabel}
      />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <CrmApp />
    </ErrorBoundary>
  );
}
