import { useCallback, useEffect, useMemo, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  BarChart3,
  Bell,
  Briefcase,
  Building2,
  CheckSquare,
  ClipboardCheck,
  Download,
  Kanban,
  ListTodo,
  LogIn,
  LogOut,
  Menu,
  MessageSquare,
  PanelLeftClose,
  PanelLeftOpen,
  Pause,
  Sun,
  Trophy,
  UserCog,
  Users,
  Wallet,
  X,
  Zap,
} from 'lucide-react';
import { ErrorBoundary } from './components/ErrorBoundary';
import { ConfirmModal, type ConfirmDialogState } from './components/ConfirmModal';
import { AksharLogo } from './components/AksharLogo';
import { SignedOutLanding } from './components/SignedOutLanding';
import type { CrmSection } from './components/CrmOverview';
import { MyDayView, type MyDayShortcutOption } from './components/MyDayView';
import { BiDashboardsModule } from './components/BiDashboardsModule';
import { CrmModule, type AssignableUserOption } from './components/CrmModule';
import { CrmActivitiesView } from './components/CrmActivitiesView';
import { NotificationsModule } from './components/NotificationsModule';
import { HrmsModule } from './components/HrmsModule';
import { ProjectsModule } from './components/ProjectsModule';
import { DiscussionsModule } from './components/DiscussionsModule';
import { GamificationModule } from './components/GamificationModule';
import { ClientsModule } from './components/ClientsModule';
import { FinanceModule } from './components/FinanceModule';
import { ApprovalsModule } from './components/ApprovalsModule';
import { TasksModule } from './components/TasksModule';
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
  createAgencyMessage,
  createApproval,
  createAttendanceRecord,
  createClient,
  createCrmHistoryEntry,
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
  deleteExpense,
  deleteHrDocument,
  deleteHrHoliday,
  deleteInvoice,
  deleteLead,
  deleteLeadActivity,
  deleteLeaveRequest,
  deleteNotification,
  deletePayrollRecord,
  deleteProject,
  deleteTask,
  deleteTeamMember,
  deleteTimesheetEntry,
  grantMemberCrmAdmin,
  markNotificationRead,
  moveLeadStage,
  saveUserMyDayShortcuts,
  subscribeCollection,
  subscribeDirectory,
  subscribeOwnerOrShared,
  subscribeUserPreferences,
  syncAllDirectoryLinks,
  syncSelfMemberLink,
  syncUserToWorkforce,
  toggleTeamMemberActive,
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
  updateProjectStatus,
  updateTask,
  updateTaskStatus,
  updateTeamMember,
  updateTimesheetEntry,
  updateTimesheetStatus,
} from './lib/firestoreService';
import {
  buildLeadsCsv,
  calculateAttendanceFromCheckInOut,
  calculateTaskCheckOutPayload,
  calculateUserGamificationStats,
  DEFAULT_MY_DAY_SHORTCUTS,
  formatDurationSeconds,
  getActivityElapsedSeconds,
  getFunctionalTeamMeta,
  getLeadRecordType,
  getTaskElapsedSeconds,
  hasModuleAccess,
  isCrmAdminSyncedForCaller,
  isTaskCheckedIn,
  normalizeFunctionalTeam,
  normalizeMyDayShortcuts,
  PRIMARY_ADMIN_EMAIL,
  resolveUserPermissions,
  selectBestTeamMemberForUser,
  STAGE_LABELS,
} from './lib/domain';
import type {
  AgencyMessage,
  AgencyTask,
  AppNotification,
  ApprovalItem,
  ApprovalStatus,
  AttendanceRecord,
  BusinessUnit,
  Client,
  CrmHistoryEntry,
  CustomActivityStatus,
  ErpPermissionModule,
  Expense,
  ExpenseStatus,
  HrDocument,
  HrHoliday,
  Invoice,
  InvoiceStatus,
  Lead,
  LeadActivityItem,
  LeadStage,
  LeaveRequest,
  LeaveStatus,
  MyDayShortcutId,
  PayrollRecord,
  PayrollStatus,
  Project,
  ProjectStatus,
  TaskStatus,
  TeamMember,
  TimesheetEntry,
  TimesheetStatus,
  WorkMode,
  WorkspaceUser,
} from './types/crm';

type AppSection =
  | CrmSection
  | 'bi'
  | 'rewards'
  | 'clients'
  | 'tasks'
  | 'projects'
  | 'approvals'
  | 'discussions'
  | 'finance'
  | 'notifications'
  | 'workforce';

const SECTION_TITLES: Record<AppSection, string> = {
  overview: 'My Day',
  bi: 'BI Dashboards',
  rewards: 'Rewards & XP',
  leads: 'Leads',
  opportunities: 'Opportunities',
  activities: 'Activities & Timers',
  clients: 'Clients & Retainers',
  tasks: 'Task Management',
  projects: 'Project Management',
  approvals: 'Creative Approvals',
  discussions: 'Team Discussions',
  finance: 'Finance',
  notifications: 'Inbox & Alerts',
  workforce: 'Workforce & HRMS',
};

const SECTION_PERMISSION_MAP: Record<AppSection, ErpPermissionModule> = {
  overview: 'my_day',
  bi: 'bi',
  rewards: 'rewards',
  leads: 'crm',
  opportunities: 'crm',
  activities: 'crm',
  clients: 'clients',
  tasks: 'tasks',
  projects: 'projects',
  approvals: 'approvals',
  discussions: 'discussions',
  finance: 'finance',
  notifications: 'notifications',
  workforce: 'workforce',
};

function formatTimeHHMM(date: Date): string {
  return `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;
}

function CrmApp() {
  const [isCheckingAuth, setIsCheckingAuth] = useState(true);
  const [needsAuth, setNeedsAuth] = useState(true);
  const [user, setUser] = useState<User | null>(null);
  const [isLoggingIn, setIsLoggingIn] = useState(false);
  const [authNotice, setAuthNotice] = useState<string | null>(null);
  const [authSuccess, setAuthSuccess] = useState<string | null>(null);

  const [activeSection, setActiveSection] = useState<AppSection>('overview');
  const [selectedUnit, setSelectedUnit] = useState<'ALL' | BusinessUnit>('ALL');
  const [autoOpenCreate, setAutoOpenCreate] = useState<'lead' | 'opportunity' | null>(null);
  const [focusLeadId, setFocusLeadId] = useState<string | null>(null);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState<boolean>(() => {
    try {
      return window.localStorage.getItem('akshar_sidebar_open') !== 'false';
    } catch {
      return true;
    }
  });
  const [userShortcuts, setUserShortcuts] = useState<MyDayShortcutId[]>(DEFAULT_MY_DAY_SHORTCUTS);
  const [toast, setToast] = useState<{ text: string; tone: 'info' | 'error' } | null>(null);

  const toggleSidebar = useCallback(() => {
    setSidebarOpen((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem('akshar_sidebar_open', String(next));
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  }, []);

  const [confirmDialog, setConfirmDialog] = useState<ConfirmDialogState | null>(null);
  const [confirmBusy, setConfirmBusy] = useState(false);
  const [nowMs, setNowMs] = useState(() => Date.now());

  // Bounded live Firestore collections (free-tier friendly, zero composite indexes needed)
  const [leads, setLeads] = useState<Lead[]>([]);
  const [leadActivities, setLeadActivities] = useState<LeadActivityItem[]>([]);
  const [crmHistory, setCrmHistory] = useState<CrmHistoryEntry[]>([]);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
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
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [approvals, setApprovals] = useState<ApprovalItem[]>([]);

  const showToast = useCallback((text: string, tone: 'info' | 'error' = 'info') => {
    setToast({ text, tone });
    window.setTimeout(() => {
      setToast((curr) => (curr?.text === text ? null : curr));
    }, 4000);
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
      }
    );
    return unsubscribe;
  }, []);

  useEffect(() => {
    if (needsAuth || !user?.uid) return;
    const uid = user.uid;
    const onSubError = (err: Error) =>
      showToast(`Data sync issue: ${err.message.slice(0, 120)}`, 'error');

    const unsubs = [
      subscribeOwnerOrShared<AppNotification>(
        'notifications',
        uid,
        'recipientUid',
        setNotifications,
        onSubError,
        80
      ),
      subscribeOwnerOrShared<TimesheetEntry>(
        'timesheets',
        uid,
        'userId',
        setTimesheets,
        onSubError,
        80
      ),
      subscribeOwnerOrShared<AttendanceRecord>(
        'attendance',
        uid,
        'memberUserId',
        setAttendance,
        onSubError,
        80
      ),
      subscribeOwnerOrShared<LeaveRequest>(
        'leaveRequests',
        uid,
        'memberUserId',
        setLeaveRequests,
        onSubError,
        80
      ),
      subscribeOwnerOrShared<PayrollRecord>(
        'payrollRecords',
        uid,
        'employeeUid',
        setPayrollRecords,
        onSubError,
        80
      ),
      subscribeOwnerOrShared<HrDocument>(
        'hrDocuments',
        uid,
        'employeeUid',
        setHrDocuments,
        onSubError,
        80
      ),
      subscribeDirectory<WorkspaceUser>('users', setUsers, onSubError, 80),
      subscribeDirectory<TeamMember>('teamMembers', setTeamMembers, onSubError, 80),
      subscribeDirectory<HrHoliday>('hrHolidays', setHrHolidays, onSubError, 80),
      subscribeCollection<Client>('clients', uid, setClients, onSubError, 80),
      subscribeDirectory<AgencyTask>('tasks', setTasks, onSubError, 80),
      subscribeDirectory<Project>('projects', setProjects, onSubError, 80),
      subscribeDirectory<AgencyMessage>('messages', setAgencyMessages, onSubError, 80),
      subscribeCollection<Invoice>('invoices', uid, setInvoices, onSubError, 80),
      subscribeCollection<Expense>('expenses', uid, setExpenses, onSubError, 80),
      subscribeDirectory<ApprovalItem>('approvals', setApprovals, onSubError, 80),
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
    };
  }, [needsAuth, user?.uid, showToast]);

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

  const hasUnsyncedSelfAdmin = Boolean(
    !isPrimaryAdmin &&
      !isCrmAdmin &&
      linkedMember &&
      linkedMember.active &&
      linkedMember.permissions?.crm === 'admin'
  );

  useEffect(() => {
    if (needsAuth || !user?.uid) return;
    const uid = user.uid;
    const onSubError = (err: Error) =>
      showToast(`Data sync issue: ${err.message.slice(0, 120)}`, 'error');

    const unsubs = isCrmAdmin
      ? [
          subscribeDirectory<Lead>('leads', setLeads, onSubError, 150),
          subscribeDirectory<LeadActivityItem>('leadActivities', setLeadActivities, onSubError, 150),
          subscribeDirectory<CrmHistoryEntry>('crmHistory', setCrmHistory, onSubError, 150),
        ]
      : [
          subscribeOwnerOrShared<Lead>('leads', uid, 'assignedToUid', setLeads, onSubError, 80),
          subscribeOwnerOrShared<LeadActivityItem>(
            'leadActivities',
            uid,
            'assignedToUid',
            setLeadActivities,
            onSubError,
            80
          ),
          subscribeOwnerOrShared<CrmHistoryEntry>(
            'crmHistory',
            uid,
            'assignedToUid',
            setCrmHistory,
            onSubError,
            100
          ),
        ];

    return () => {
      for (const unsub of unsubs) unsub();
    };
  }, [needsAuth, user?.uid, isCrmAdmin, showToast]);

  const userGamification = useMemo(() => {
    if (!user?.uid) {
      return { totalXp: 0, level: 1, levelTitle: 'Rookie Creator', levelProgressPercent: 0 };
    }
    return calculateUserGamificationStats({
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

  const openShift = useMemo(() => {
    if (!user?.uid) return null;
    return (
      timesheets.find(
        (t) => t.source === 'shift' && t.status === 'open' && t.userId === user.uid
      ) || null
    );
  }, [timesheets, user?.uid]);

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

  useEffect(() => {
    if (!openShift && !runningActivity && !runningTask) return;
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [openShift, runningActivity, runningTask]);

  const shiftElapsedSeconds = useMemo(() => {
    if (!openShift?.checkInIso) return 0;
    const startedMs = Date.parse(openShift.checkInIso);
    if (Number.isNaN(startedMs)) return 0;
    return Math.max(0, Math.floor((nowMs - startedMs) / 1000));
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
    return notifications.filter((n) => !n.read && n.recipientUid === user.uid).length;
  }, [notifications, user?.uid]);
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
      void syncUserToWorkforce(result.user);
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
      void syncUserToWorkforce(result.user);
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
    setNotifications([]);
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
    setInvoices([]);
    setExpenses([]);
    setApprovals([]);
    setFocusLeadId(null);
    setActiveSection('overview');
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
        await createCrmHistoryEntry(user.uid, {
          ...entry,
          actorUid: user.uid,
          actorName: linkedMember?.name || currentUserName,
          actorEmail: currentUserEmail,
        });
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
    const newId = await createLead(user.uid, data);
    const entityType = data.recordType === 'opportunity' ? 'opportunity' : 'lead';
    void logCrmHistory({
      entityType,
      entityId: newId,
      leadId: newId,
      entityLabel: data.company,
      action: 'created',
      summary: `Created ${entityType} "${data.title}" (${STAGE_LABELS[data.stage]})${data.leadOwner ? ` · Owner: ${data.leadOwner}` : ''}.`,
      assignedToUid: data.assignedToUid || '',
      businessUnit: data.businessUnit || 'ADCA',
    });
    if (data.assignedToUid && data.assignedToUid !== user.uid) {
      await sendSystemNotification({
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
    await updateLead(id, data);

    const nextEntityType =
      (data.recordType ?? (previous ? getLeadRecordType(previous) : 'lead')) === 'opportunity'
        ? 'opportunity'
        : 'lead';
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
        summary: `Converted lead "${previous?.title || data.title || label}" to Opportunity (${STAGE_LABELS[data.stage || 'qualified']}).`,
        assignedToUid,
        businessUnit,
      });
    } else if (data.recordType === 'lead' && previous && getLeadRecordType(previous) === 'opportunity') {
      void logCrmHistory({
        entityType: 'lead',
        entityId: id,
        leadId: id,
        entityLabel: label,
        action: 'stage_changed',
        summary: `Moved opportunity "${previous.title}" back to Leads.`,
        assignedToUid,
        businessUnit,
      });
    } else {
      const changed: string[] = [];
      if (data.title && previous && data.title !== previous.title) changed.push(`title`);
      if (data.company && previous && data.company !== previous.company) changed.push(`company`);
      if (data.stage && previous && data.stage !== previous.stage) {
        changed.push(`stage (${STAGE_LABELS[previous.stage]} → ${STAGE_LABELS[data.stage]})`);
      }
      if (
        typeof data.expectedRevenue === 'number' &&
        previous &&
        data.expectedRevenue !== previous.expectedRevenue
      ) {
        changed.push(`value (${previous.expectedRevenue} → ${data.expectedRevenue})`);
      }
      if (data.leadOwner && previous && data.leadOwner !== previous.leadOwner) {
        changed.push(`owner (${previous.leadOwner || 'Unassigned'} → ${data.leadOwner})`);
      }
      if (data.contactName && previous && data.contactName !== previous.contactName) changed.push('contact');
      if (data.notes !== undefined && previous && data.notes !== previous.notes) changed.push('notes');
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
      await sendSystemNotification({
        recipientUid: data.assignedToUid,
        recipientName: data.leadOwner || 'Team Member',
        recipientEmail: data.assignedToEmail || '',
        category: 'lead_assigned',
        title: `Lead assigned: ${data.company || previous?.company || 'CRM Record'}`,
        body: `${currentUserName} reassigned "${data.title || previous?.title || 'Record'}" to you.`,
        linkedLeadId: id,
      });
    }

    if (data.recordType === 'opportunity' && data.convertedAt) {
      showToast('Lead converted to Opportunity.');
    } else if (data.recordType === 'lead') {
      showToast('Moved back to Leads.');
    } else if (data.activities) {
      showToast('Activity updated.');
    } else {
      showToast('CRM record updated.');
    }
  };

  const handleMoveStage = async (lead: Lead, nextStage: LeadStage) => {
    if (!user || lead.stage === nextStage) return;
    await moveLeadStage(lead.id, nextStage);
    void logCrmHistory({
      entityType: getLeadRecordType(lead),
      entityId: lead.id,
      leadId: lead.id,
      entityLabel: lead.company,
      action: 'stage_changed',
      summary: `Stage changed: ${STAGE_LABELS[lead.stage]} → ${STAGE_LABELS[nextStage]} ("${lead.title}").`,
      assignedToUid: lead.assignedToUid || '',
      businessUnit: lead.businessUnit || 'ADCA',
    });
    showToast(`Moved to ${STAGE_LABELS[nextStage]}.`);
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
    showToast('Activity created.');
  };

  const handleUpdateActivity = async (
    item: LeadActivityItem,
    data: Partial<Omit<LeadActivityItem, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>>
  ) => {
    await updateLeadActivity(item.id, data);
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
    showToast('Activity updated.');
  };

  const handleUpdateActivityStatus = async (
    item: LeadActivityItem,
    status: CustomActivityStatus
  ) => {
    await updateLeadActivity(item.id, { status });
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
    showToast(`Activity marked ${status.replace('_', ' ')}.`);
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
    showToast(`Assigned to ${assignee.name}.`);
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
    showToast(`Timer started for "${item.title}".`);
  };

  const handleStopTimer = async (item: LeadActivityItem) => {
    if (!user) return;
    const now = Date.now();
    const startedMs = item.timerStartedAtMs || now;
    const deltaSeconds = Math.max(0, Math.min(86400, Math.floor((now - startedMs) / 1000)));
    const nextAccumulated = (item.accumulatedSeconds || 0) + deltaSeconds;

    await updateLeadActivity(item.id, {
      timerStartedAtMs: null,
      accumulatedSeconds: nextAccumulated,
    });

    void logCrmHistory({
      entityType: 'activity',
      entityId: item.id,
      leadId: item.leadId,
      entityLabel: `${item.company} · ${item.title}`,
      action: 'timer_stopped',
      summary:
        deltaSeconds >= 1
          ? `Stopped timer (+${formatDurationSeconds(deltaSeconds)} logged to timesheets).`
          : 'Stopped timer.',
      assignedToUid: item.assignedToUid || '',
      businessUnit: item.businessUnit || 'ADCA',
    });

    if (deltaSeconds >= 1) {
      const startDate = new Date(startedMs);
      const endDate = new Date(now);
      const teamId = normalizeFunctionalTeam(linkedMember?.department || 'operation');
      const hours = Math.round((deltaSeconds / 3600) * 100) / 100;
      await createTimesheetEntry(user.uid, {
        userId: user.uid,
        memberId: linkedMember?.id || user.uid,
        memberName: linkedMember?.name || currentUserName,
        date: endDate.toISOString().slice(0, 10),
        source: 'activity_timer',
        workMode: linkedMember?.workMode || 'office',
        checkInIso: startDate.toISOString(),
        checkOutIso: endDate.toISOString(),
        checkInTime: formatTimeHHMM(startDate),
        checkOutTime: formatTimeHHMM(endDate),
        durationSeconds: deltaSeconds,
        hours: Math.min(24, hours),
        status: 'submitted',
        linkedLeadId: item.leadId,
        linkedActivityId: item.id,
        activityTitle: `${item.company}: ${item.title}`.slice(0, 160),
        businessUnit: item.businessUnit || 'ADCA',
        functionalTeam: teamId,
        notes: 'Logged automatically from activity timer.',
      });
      showToast(`Stopped timer & logged ${formatDurationSeconds(deltaSeconds)} to timesheets.`);
    } else {
      showToast('Timer stopped.');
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
          showToast('Activity deleted.');
        }),
    });
  };

  // --- Check-In / Check-Out & Auto-Attendance ---

  const handleCheckIn = async (workMode: WorkMode) => {
    if (!user) return;
    if (openShift) {
      showToast('You are already checked in.', 'error');
      return;
    }
    const now = new Date();
    const todayIso = now.toISOString().slice(0, 10);
    const checkInTime = formatTimeHHMM(now);
    const teamId = normalizeFunctionalTeam(linkedMember?.department || 'operation');
    const businessUnit = getFunctionalTeamMeta(teamId).businessUnit;
    const memberId = linkedMember?.id || user.uid;
    const memberName = linkedMember?.name || currentUserName;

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
      activityTitle: 'Daily Shift',
      businessUnit,
      functionalTeam: teamId,
      notes: '',
    });

    const existingAttendance = attendance.find(
      (a) => a.date === todayIso && (a.memberId === memberId || a.memberUserId === user.uid)
    );
    const calc = calculateAttendanceFromCheckInOut({
      checkInTime,
      checkOutTime: '',
      workMode,
    });

    if (existingAttendance) {
      await updateAttendanceRecord(existingAttendance.id, {
        status: calc.status,
        checkIn: existingAttendance.checkIn || checkInTime,
        workMode,
        calculatedFromShift: true,
      });
    } else {
      await createAttendanceRecord(user.uid, {
        memberId,
        memberUserId: user.uid,
        memberName,
        functionalTeam: teamId,
        businessUnit,
        date: todayIso,
        status: calc.status,
        checkIn: checkInTime,
        checkOut: '',
        hoursWorked: 0,
        workMode,
        calculatedFromShift: true,
        notes: 'Auto-started from Check-In.',
      });
    }

    showToast(`Checked in at ${checkInTime} (${workMode}).`);
  };

  const handleCheckOut = async (shift: TimesheetEntry) => {
    if (!user) return;
    const now = new Date();
    const checkOutTime = formatTimeHHMM(now);
    const startedMs = Date.parse(shift.checkInIso);
    const durationSeconds = Number.isNaN(startedMs)
      ? 0
      : Math.max(0, Math.min(86400, Math.floor((now.getTime() - startedMs) / 1000)));
    const calc = calculateAttendanceFromCheckInOut({
      checkInTime: shift.checkInTime,
      checkOutTime,
      workMode: shift.workMode,
      durationSeconds,
    });

    await updateTimesheetEntry(shift.id, {
      checkOutIso: now.toISOString(),
      checkOutTime,
      durationSeconds,
      hours: calc.hoursWorked,
      status: 'submitted',
    });

    const existingAttendance = attendance.find(
      (a) => a.date === shift.date && (a.memberId === shift.memberId || a.memberUserId === user.uid)
    );

    if (existingAttendance) {
      await updateAttendanceRecord(existingAttendance.id, {
        status: calc.status,
        checkIn: existingAttendance.checkIn || shift.checkInTime,
        checkOut: checkOutTime,
        hoursWorked: calc.hoursWorked,
        workMode: shift.workMode,
        calculatedFromShift: true,
      });
    } else {
      await createAttendanceRecord(user.uid, {
        memberId: shift.memberId,
        memberUserId: user.uid,
        memberName: shift.memberName,
        functionalTeam: shift.functionalTeam,
        businessUnit: shift.businessUnit,
        date: shift.date,
        status: calc.status,
        checkIn: shift.checkInTime,
        checkOut: checkOutTime,
        hoursWorked: calc.hoursWorked,
        workMode: shift.workMode,
        calculatedFromShift: true,
        notes: 'Calculated from Check-In / Check-Out.',
      });
    }

    showToast(
      `Checked out at ${checkOutTime}. Attendance marked ${calc.status.replace('_', ' ')} (${calc.hoursWorked}h).`
    );
  };

  // --- Notifications & In-Mail Handlers ---

  const handleSendInMail = async (
    data: Omit<AppNotification, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>
  ) => {
    if (!user) return;
    await createNotification(user.uid, data);
    showToast(`In-Mail sent to ${data.recipientName}.`);
  };

  const handleMarkNotificationRead = async (item: AppNotification, read: boolean) => {
    await markNotificationRead(item.id, read);
  };

  const handleMarkAllNotificationsRead = async () => {
    if (!user) return;
    const unread = notifications.filter((n) => !n.read && n.recipientUid === user.uid);
    await Promise.all(unread.map((n) => markNotificationRead(n.id, true)));
    showToast(`Marked ${unread.length} notification${unread.length === 1 ? '' : 's'} as read.`);
  };

  const handleDeleteNotificationRequest = (item: AppNotification) => {
    setConfirmDialog({
      title: `Delete message?`,
      description: `Removes "${item.title}" permanently from your inbox.`,
      confirmLabel: 'Delete',
      destructive: true,
      onConfirm: () =>
        runConfirmAction(async () => {
          await deleteNotification(item.id);
          showToast('Message deleted.');
        }),
    });
  };

  const handleOpenLeadFromNotification = (leadId: string) => {
    const target = leads.find((l) => l.id === leadId);
    setFocusLeadId(leadId);
    setActiveSection(target && getLeadRecordType(target) === 'opportunity' ? 'opportunities' : 'leads');
  };

  // --- HRMS & Workforce CRUD Handlers ---

  const handleCreateMember = async (
    data: Omit<TeamMember, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>
  ) => {
    if (!user) return;
    await createTeamMember(user.uid, data);
    showToast(`Added ${data.name} to employee directory.`);
  };

  const handleUpdateMember = async (
    memberId: string,
    data: Omit<TeamMember, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>
  ) => {
    await updateTeamMember(memberId, data);
    showToast(`Updated ${data.name}.`);
  };

  const handleGrantCrmAdmin = async (member: TeamMember, matchedUid?: string) => {
    await grantMemberCrmAdmin(member, matchedUid);
    showToast(`${member.name} synced as CRM Admin (sees all agency leads).`);
  };

  const handleSyncAllLinks = async () => {
    const result = await syncAllDirectoryLinks(users, teamMembers);
    if (result.linkedCount > 0) {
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
    await toggleTeamMemberActive(member.id, !member.active);
    showToast(member.active ? `${member.name} marked inactive.` : `${member.name} reactivated.`);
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
          showToast('Employee removed.');
        }),
    });
  };

  const handleCreateAttendance = async (
    data: Omit<AttendanceRecord, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>
  ) => {
    if (!user) return;
    await createAttendanceRecord(user.uid, data);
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
    await updateAttendanceRecord(recordId, data);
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
          showToast('Attendance record deleted.');
        }),
    });
  };

  const handleCreateTimesheet = async (
    data: Omit<TimesheetEntry, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>
  ) => {
    if (!user) return;
    await createTimesheetEntry(user.uid, data);
    showToast(`Timesheet entry logged (${data.hours}h).`);
  };

  const handleUpdateTimesheetStatus = async (entry: TimesheetEntry, status: TimesheetStatus) => {
    await updateTimesheetStatus(entry.id, status);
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
          showToast('Timesheet entry deleted.');
        }),
    });
  };

  const handleCreateLeave = async (
    data: Omit<LeaveRequest, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>
  ) => {
    if (!user) return;
    await createLeaveRequest(user.uid, data);
    showToast(`Leave request submitted for ${data.memberName}.`);
  };

  const handleUpdateLeaveStatus = async (request: LeaveRequest, status: LeaveStatus) => {
    await updateLeaveStatus(request.id, status);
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
          showToast('Leave request deleted.');
        }),
    });
  };

  const handleCreatePayroll = async (
    data: Omit<PayrollRecord, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>
  ) => {
    if (!user) return;
    await createPayrollRecord(user.uid, data);
    showToast(`Payroll record created for ${data.memberName} (${data.month}).`);
  };

  const handleUpdatePayrollStatus = async (record: PayrollRecord, status: PayrollStatus) => {
    await updatePayrollStatus(record.id, status);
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
          showToast('Payroll record deleted.');
        }),
    });
  };

  const handleCreateHoliday = async (
    data: Omit<HrHoliday, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>
  ) => {
    if (!user) return;
    await createHrHoliday(user.uid, data);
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
          showToast('Holiday deleted.');
        }),
    });
  };

  const handleCreateDocument = async (
    data: Omit<HrDocument, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>
  ) => {
    if (!user) return;
    await createHrDocument(user.uid, data);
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
    showToast(`Created project "${data.name}".`);
  };

  const handleUpdateProject = async (
    projectId: string,
    data: Partial<Omit<Project, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>>
  ) => {
    await updateProject(projectId, data);
    showToast('Project updated.');
  };

  const handleUpdateProjectStatus = async (projectId: string, status: ProjectStatus) => {
    await updateProjectStatus(projectId, status);
    showToast(`Project moved to ${status.replace('_', ' ')}.`);
  };

  const handleDeleteProjectRequest = (project: Project) => {
    if (!user?.uid || project.ownerId !== user.uid) {
      showToast('Only the project creator can delete this project.', 'error');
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
          showToast('Project deleted.');
        }),
    });
  };

  // --- Task Management & Per-Task Check-In / Check-Out Handlers ---

  const handleCreateTask = async (
    data: Omit<AgencyTask, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>,
    notifyAssignee: boolean
  ) => {
    if (!user?.uid) return;
    await createTask(user.uid, data);
    if (notifyAssignee && data.assignedToUid && data.assignedToUid !== user.uid) {
      await sendSystemNotification({
        recipientUid: data.assignedToUid,
        recipientName: data.assignedToName || 'Team Member',
        recipientEmail: data.assignedToEmail || '',
        category: 'task_assigned',
        title: `Task assigned: ${data.title}`,
        body: `${currentUserName} assigned "${data.title}" to you${data.dueDate ? ` (due ${data.dueDate})` : ''}.`,
        linkedLeadId: data.linkedLeadId || '',
      });
    }
    showToast(`Created task "${data.title}".`);
  };

  const handleUpdateTask = async (
    taskId: string,
    data: Partial<Omit<AgencyTask, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>>,
    notifyAssignee?: boolean
  ) => {
    const previous = tasks.find((t) => t.id === taskId);
    await updateTask(taskId, data);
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
    showToast('Task updated.');
  };

  const handleUpdateTaskStatus = async (taskId: string, status: TaskStatus) => {
    await updateTaskStatus(taskId, status);
    showToast(`Task marked ${status.replace('_', ' ')}.`);
  };

  const handleCheckInTask = async (task: AgencyTask) => {
    if (!user?.uid) return;
    if (isTaskCheckedIn(task)) {
      showToast(`"${task.title}" is already checked in.`, 'error');
      return;
    }
    const now = new Date();
    const checkInTime = formatTimeHHMM(now);
    await updateTask(task.id, {
      status: task.status === 'todo' ? 'in_progress' : task.status,
      checkedInAtMs: now.getTime(),
      checkedInByUid: user.uid,
      checkedInByName: linkedMember?.name || currentUserName,
      lastCheckInTime: checkInTime,
    });
    showToast(`Checked in on "${task.title}" at ${checkInTime}.`);
  };

  const handleCheckOutTask = async (task: AgencyTask) => {
    if (!user?.uid) return;
    const calc = calculateTaskCheckOutPayload(task, Date.now());
    await updateTask(task.id, {
      checkedInAtMs: null,
      checkedInByUid: '',
      checkedInByName: '',
      accumulatedSeconds: calc.nextAccumulatedSeconds,
      sessionCount: calc.nextSessionCount,
      lastCheckInTime: calc.checkInTime,
      lastCheckOutTime: calc.checkOutTime,
    });

    if (calc.deltaSeconds >= 1) {
      const teamId = normalizeFunctionalTeam(
        task.functionalTeam || linkedMember?.department || 'operation'
      );
      await createTimesheetEntry(user.uid, {
        userId: user.uid,
        memberId: linkedMember?.id || user.uid,
        memberName: linkedMember?.name || currentUserName,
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
        linkedLeadId: task.linkedLeadId || '',
        linkedActivityId: task.id,
        activityTitle: `Task: ${task.title}`.slice(0, 160),
        businessUnit: task.businessUnit || 'ADCA',
        functionalTeam: teamId,
        notes: 'Logged automatically from task check-in / check-out.',
      });
      showToast(
        `Checked out of "${task.title}" & logged ${formatDurationSeconds(calc.deltaSeconds)} to timesheets.`
      );
    } else {
      showToast(`Checked out of "${task.title}".`);
    }
  };

  const handleDeleteTaskRequest = (task: AgencyTask) => {
    if (!user?.uid || task.ownerId !== user.uid) {
      showToast('Only the creator of this task can delete it.', 'error');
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
          showToast('Task deleted.');
        }),
    });
  };

  const handlePostMessage = async (
    data: Omit<AgencyMessage, 'id' | 'ownerId' | 'createdAt'>
  ) => {
    if (!user?.uid) return;
    await createAgencyMessage(user.uid, data);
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
          showToast('Message deleted.');
        }),
    });
  };

  const handleCreateClient = async (
    data: Omit<Client, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>
  ) => {
    if (!user?.uid) return;
    await createClient(user.uid, data);
    showToast(`Added client "${data.name}".`);
  };

  const handleUpdateClient = async (
    clientId: string,
    data: Partial<Omit<Client, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>>
  ) => {
    await updateClient(clientId, data);
    showToast('Client updated.');
  };

  const handleDeleteClientRequest = (client: Client) => {
    if (!user?.uid || client.ownerId !== user.uid) {
      showToast('Only the record creator can delete this client.', 'error');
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
          showToast('Client deleted.');
        }),
    });
  };

  const handleCreateInvoice = async (
    data: Omit<Invoice, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>
  ) => {
    if (!user?.uid) return;
    await createInvoice(user.uid, data);
    showToast(`Created invoice ${data.invoiceNumber}.`);
  };

  const handleUpdateInvoiceStatus = async (
    invoice: Invoice,
    status: InvoiceStatus,
    amountPaid?: number
  ) => {
    await updateInvoiceStatus(invoice.id, status, amountPaid);
    showToast(`Invoice ${invoice.invoiceNumber} marked ${status}.`);
  };

  const handleDeleteInvoiceRequest = (invoice: Invoice) => {
    if (!user?.uid || invoice.ownerId !== user.uid) {
      showToast('Only the creator can delete this invoice.', 'error');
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
          showToast('Invoice deleted.');
        }),
    });
  };

  const handleCreateExpense = async (
    data: Omit<Expense, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>
  ) => {
    if (!user?.uid) return;
    await createExpense(user.uid, data);
    showToast(`Recorded expense "${data.title}".`);
  };

  const handleUpdateExpenseStatus = async (expense: Expense, status: ExpenseStatus) => {
    await updateExpenseStatus(expense.id, status);
    showToast(`Expense marked ${status}.`);
  };

  const handleDeleteExpenseRequest = (expense: Expense) => {
    if (!user?.uid || expense.ownerId !== user.uid) {
      showToast('Only the creator can delete this expense.', 'error');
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
          showToast('Expense deleted.');
        }),
    });
  };

  const handleCreateApproval = async (
    data: Omit<ApprovalItem, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>
  ) => {
    if (!user?.uid) return;
    await createApproval(user.uid, data);
    showToast(`Submitted approval request "${data.title}".`);
  };

  const handleUpdateApprovalStatus = async (approvalId: string, status: ApprovalStatus) => {
    await updateApprovalStatus(approvalId, status);
    showToast(`Approval marked ${status.replace('_', ' ')}.`);
  };

  const handleDeleteApprovalRequest = (approval: ApprovalItem) => {
    if (!user?.uid || approval.ownerId !== user.uid) {
      showToast('Only the requester can delete this approval.', 'error');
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
    setAutoOpenCreate(type);
  };

  if (isCheckingAuth) {
    return (
      <div className="min-h-screen bg-[#F7F7F5] flex flex-col items-center justify-center gap-3">
        <AksharLogo variant="mark-light" className="w-10 h-10" />
        <p className="text-sm text-[#525252]">Loading Akshar Digital CRM...</p>
      </div>
    );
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

  const allNavGroups: {
    heading: string;
    items: { id: AppSection; label: string; icon: typeof Sun; count?: number }[];
  }[] = [
    {
      heading: 'Workspace',
      items: [
        { id: 'overview', label: 'My Day', icon: Sun },
        { id: 'bi', label: 'BI Dashboards', icon: BarChart3 },
        { id: 'rewards', label: 'Rewards & XP', icon: Trophy },
      ],
    },
    {
      heading: 'Sales & Clients',
      items: [
        { id: 'leads', label: 'Leads', icon: Users, count: leadCount },
        { id: 'opportunities', label: 'Opportunities', icon: Kanban, count: oppCount },
        { id: 'activities', label: 'Activities', icon: CheckSquare, count: openActivityCount },
        { id: 'clients', label: 'Clients', icon: Building2, count: clients.length },
      ],
    },
    {
      heading: 'Agency Delivery',
      items: [
        {
          id: 'tasks',
          label: 'Tasks',
          icon: ListTodo,
          count: tasks.filter((t) => t.status !== 'done').length,
        },
        {
          id: 'projects',
          label: 'Projects',
          icon: Briefcase,
          count: projects.filter((p) => p.status !== 'completed' && p.status !== 'on_hold').length,
        },
        {
          id: 'approvals',
          label: 'Approvals',
          icon: ClipboardCheck,
          count: approvals.filter((a) => a.status === 'pending').length,
        },
      ],
    },
    {
      heading: 'Collaboration',
      items: [
        { id: 'discussions', label: 'Discussions', icon: MessageSquare, count: agencyMessages.length },
        { id: 'notifications', label: 'Inbox & Alerts', icon: Bell, count: unreadCount },
      ],
    },
    {
      heading: 'Operations',
      items: [
        { id: 'finance', label: 'Finance', icon: Wallet },
        { id: 'workforce', label: 'Workforce & HRMS', icon: UserCog, count: activeMemberCount },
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
  const resolvedActiveSection: AppSection = visibleSections.includes(activeSection)
    ? activeSection
    : visibleSections[0] ?? 'overview';

  const shortcutDescriptions: Record<MyDayShortcutId, string> = {
    bi: 'Pipeline, sales & workforce insights',
    rewards: 'XP levels, badges & leaderboard',
    leads: 'Prospect directory & outreach',
    opportunities: 'Deal board & stage progress',
    activities: 'Calls, follow-ups & live timers',
    clients: 'Retainers & client accounts',
    tasks: 'Daily tasks & check-in timers',
    projects: 'Delivery tracker & progress',
    approvals: 'Creative sign-offs & reviews',
    discussions: 'Internal team chat channels',
    notifications: 'Alerts & internal in-mail',
    finance: 'Invoices, expenses & margins',
    workforce: 'Attendance, leave & HRMS',
  };

  const myDayShortcutCatalog: MyDayShortcutOption[] = allNavGroups
    .flatMap((group) => group.items)
    .filter((item): item is { id: MyDayShortcutId; label: string; icon: typeof Sun; count?: number } =>
      item.id !== 'overview' &&
      hasModuleAccess(userPermissions, SECTION_PERMISSION_MAP[item.id], 'view')
    )
    .map((item) => ({
      id: item.id,
      label: item.label,
      description: shortcutDescriptions[item.id],
      icon: item.icon,
      count: item.count,
    }));

  const sidebarContent = (
    <div className="flex flex-col h-full bg-black text-white">
      <div className="h-16 px-4 flex items-center justify-between border-b border-[#1F1F1F]">
        <AksharLogo variant="dark" className="w-[144px] h-[46px]" />
        <button
          type="button"
          onClick={toggleSidebar}
          aria-label="Close sidebar"
          title="Close sidebar"
          className="hidden lg:inline-flex p-1.5 text-[#A3A3A3] hover:text-[#FECD04] hover:bg-[#171717] rounded-md transition-colors"
        >
          <PanelLeftClose className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={() => setMobileNavOpen(false)}
          aria-label="Close navigation menu"
          className="lg:hidden p-1.5 text-[#A3A3A3] hover:text-white"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <nav aria-label="Workspace navigation" className="flex-1 overflow-y-auto px-3 py-4 space-y-5">
        {navGroups.map((group) => (
          <div key={group.heading} className="space-y-1">
            <p className="px-3 pb-1.5 text-[10px] font-semibold uppercase tracking-wider text-[#666666]">
              {group.heading}
            </p>
            {group.items.map((item) => {
              const Icon = item.icon;
              const active = resolvedActiveSection === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setActiveSection(item.id);
                    setMobileNavOpen(false);
                  }}
                  aria-current={active ? 'page' : undefined}
                  className={`w-full flex items-center justify-between gap-2 px-3 py-2.5 text-sm rounded-md transition-colors whitespace-nowrap ${
                    active
                      ? 'bg-[#FECD04] text-[#0A0A0A] font-semibold'
                      : 'text-[#C4C4C4] hover:bg-[#171717] hover:text-white font-medium'
                  }`}
                >
                  <span className="inline-flex items-center gap-3">
                    <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>{item.label}</span>
                  </span>
                  {typeof item.count === 'number' && (item.id !== 'notifications' || item.count > 0) && (
                    <span
                      className={`font-mono text-[11px] tabular-nums ${
                        active ? 'text-[#0A0A0A]/80' : item.id === 'notifications' ? 'text-[#FECD04]' : 'text-[#8C8C8C]'
                      }`}
                    >
                      {item.count}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        ))}
      </nav>

      <div className="p-4 border-t border-[#1F1F1F] space-y-3">
        {hasModuleAccess(userPermissions, 'rewards', 'view') && (
          <button
            type="button"
            onClick={() => {
              setActiveSection('rewards');
              setMobileNavOpen(false);
            }}
            className="w-full px-3 py-2 rounded-md bg-[#161616] border border-[#262626] hover:border-[#FECD04]/60 text-left transition-colors"
          >
            <div className="flex items-center justify-between text-[11px] mb-1">
              <span className="inline-flex items-center gap-1 font-semibold text-[#FECD04]">
                <Zap className="w-3 h-3" />
                Level {userGamification.level}
              </span>
              <span className="font-mono text-[#D4D4D4] tabular-nums">
                {userGamification.totalXp.toLocaleString()} XP
              </span>
            </div>
            <div className="h-1 bg-[#262626] rounded-full overflow-hidden">
              <div
                className="h-full bg-[#FECD04] rounded-full"
                style={{ width: `${userGamification.levelProgressPercent}%` }}
              />
            </div>
          </button>
        )}
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-8 h-8 rounded-full bg-[#FECD04] text-[#0A0A0A] text-xs font-bold flex items-center justify-center shrink-0">
            {(linkedMember?.name || currentUserName || 'A').slice(0, 1).toUpperCase()}
          </div>
          <div className="min-w-0">
            <p className="text-xs font-semibold text-white truncate">
              {linkedMember?.name || currentUserName}
            </p>
            <p className="text-[11px] text-[#9A9A9A] truncate">
              {linkedMember?.role || currentUserEmail}
            </p>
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
      <aside
        className={`hidden lg:block shrink-0 bg-black h-screen sticky top-0 transition-[width] duration-200 overflow-hidden ${
          sidebarOpen ? 'w-60 border-r border-[#1F1F1F]' : 'w-0 border-r-0'
        }`}
        aria-hidden={!sidebarOpen}
      >
        <div className="w-60 h-full">{sidebarContent}</div>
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
        <header className="h-16 bg-white border-b border-[#E5E5E2] px-4 lg:px-8 flex items-center justify-between gap-3 sticky top-0 z-30">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              aria-label="Open navigation menu"
              className="lg:hidden p-2 -ml-2 text-[#525252] hover:text-[#0A0A0A]"
            >
              <Menu className="w-5 h-5" />
            </button>
            <button
              type="button"
              onClick={toggleSidebar}
              aria-label={sidebarOpen ? 'Collapse sidebar' : 'Open sidebar'}
              title={sidebarOpen ? 'Close sidebar' : 'Open sidebar'}
              className="hidden lg:inline-flex p-2 -ml-2 text-[#525252] hover:text-[#0A0A0A] hover:bg-[#F7F7F5] rounded-md transition-colors"
            >
              {sidebarOpen ? (
                <PanelLeftClose className="w-4 h-4" />
              ) : (
                <PanelLeftOpen className="w-4 h-4" />
              )}
            </button>
            <AksharLogo variant="mark-light" className="lg:hidden w-6 h-6" />
            <p className="text-sm text-[#666666] truncate">
              <span className="hidden sm:inline">Akshar Digital / </span>
              <span className="font-semibold text-[#0A0A0A]">{SECTION_TITLES[resolvedActiveSection]}</span>
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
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

            {openShift ? (
              <button
                type="button"
                onClick={() => void handleCheckOut(openShift)}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold text-[#0A0A0A] bg-[#DCFCE7] border border-[#86EFAC] hover:bg-[#BBF7D0] rounded-md transition-colors whitespace-nowrap"
              >
                <LogOut className="w-3.5 h-3.5 shrink-0" />
                <span className="font-mono tabular-nums">
                  {formatDurationSeconds(shiftElapsedSeconds)}
                </span>
                <span className="hidden sm:inline">Check Out</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => void handleCheckIn(linkedMember?.workMode || 'office')}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold text-[#0A0A0A] bg-[#F7F7F5] border border-[#D0D5DD] hover:bg-[#EFEFEB] rounded-md transition-colors whitespace-nowrap"
              >
                <LogIn className="w-3.5 h-3.5 shrink-0" />
                <span className="hidden sm:inline">Check In</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setActiveSection('notifications')}
              aria-label="Open notifications and in-mail"
              className="relative p-2 text-[#525252] hover:text-[#0A0A0A] hover:bg-[#F7F7F5] rounded-md transition-colors"
            >
              <Bell className="w-4 h-4" />
              {unreadCount > 0 && (
                <span className="absolute -top-0.5 -right-0.5 min-w-[16px] h-4 px-1 flex items-center justify-center text-[10px] font-bold bg-[#FECD04] text-[#0A0A0A] rounded-full">
                  {unreadCount > 9 ? '9+' : unreadCount}
                </span>
              )}
            </button>

            <label htmlFor="header-unit-select" className="sr-only">
              Filter business unit
            </label>
            <select
              id="header-unit-select"
              value={selectedUnit}
              onChange={(e) => setSelectedUnit(e.target.value as 'ALL' | BusinessUnit)}
              className="hidden sm:block px-2.5 py-1.5 text-xs font-mono font-semibold text-[#0A0A0A] bg-[#F7F7F5] border border-[#E5E5E2] rounded-md focus:outline-none focus:ring-2 focus:ring-[#FECD04]/45"
            >
              <option value="ALL">All Units</option>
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
              Export CSV
            </button>
          </div>
        </header>

        <main className="flex-1 px-4 sm:px-6 lg:px-8 py-6 lg:py-8 max-w-[1440px] w-full mx-auto">
          {resolvedActiveSection === 'overview' && (
            <MyDayView
              currentUserUid={user.uid}
              currentUserName={linkedMember?.name || currentUserName}
              linkedMember={linkedMember}
              selectedUnit={selectedUnit}
              leads={scopedLeads}
              activities={scopedActivities}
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
              onOpenLead={handleOpenLeadFromNotification}
              onQuickCreate={handleQuickCreate}
              onNavigate={(section) => setActiveSection(section)}
            />
          )}

          {resolvedActiveSection === 'bi' && (
            <BiDashboardsModule
              leads={scopedLeads}
              activities={scopedActivities}
              timesheets={timesheets}
              attendance={attendance}
              leaveRequests={leaveRequests}
              payrollRecords={payrollRecords}
              members={teamMembers}
              selectedUnit={selectedUnit}
              onExportCsv={handleExportCsv}
            />
          )}

          {resolvedActiveSection === 'rewards' && (
            <GamificationModule
              currentUserUid={user.uid}
              currentUserName={linkedMember?.name || currentUserName}
              linkedMember={linkedMember}
              members={teamMembers}
              leads={leads}
              activities={leadActivities}
              attendance={attendance}
              projects={projects}
              approvals={approvals}
              messages={agencyMessages}
            />
          )}

          {(resolvedActiveSection === 'leads' || resolvedActiveSection === 'opportunities') && (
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
              onCheckInTask={handleCheckInTask}
              onCheckOutTask={handleCheckOutTask}
              onDeleteTask={handleDeleteTaskRequest}
              onOpenLead={handleOpenLeadFromNotification}
            />
          )}

          {resolvedActiveSection === 'projects' && (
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
              leads={leads}
              currentUserUid={user.uid}
              currentUserName={linkedMember?.name || currentUserName}
              currentUserEmail={currentUserEmail}
              accessLevel={userPermissions.discussions}
              onPostMessage={handlePostMessage}
              onDeleteMessage={handleDeleteMessageRequest}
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

          {resolvedActiveSection === 'notifications' && (
            <NotificationsModule
              notifications={notifications}
              assignableUsers={assignableUsers}
              currentUserUid={user.uid}
              currentUserName={linkedMember?.name || currentUserName}
              currentUserEmail={currentUserEmail}
              onSendMessage={handleSendInMail}
              onMarkRead={handleMarkNotificationRead}
              onMarkAllRead={handleMarkAllNotificationsRead}
              onDeleteNotification={handleDeleteNotificationRequest}
              onOpenLead={handleOpenLeadFromNotification}
            />
          )}

          {resolvedActiveSection === 'workforce' && (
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
              leaveRequests={leaveRequests}
              payrollRecords={payrollRecords}
              holidays={hrHolidays}
              documents={hrDocuments}
              leads={leads}
              leadActivities={leadActivities}
              selectedUnit={selectedUnit}
              openShift={openShift}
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
          )}
        </main>
      </div>

      {/* Confirmation Modal */}
      <ConfirmModal
        dialog={confirmDialog}
        busy={confirmBusy}
        onClose={() => !confirmBusy && setConfirmDialog(null)}
      />

      {/* Toast Notification */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className={`fixed bottom-5 right-5 z-50 px-4 py-2.5 rounded-md text-xs font-medium shadow-lg border ${
            toast.tone === 'error'
              ? 'bg-[#FEF2F2] text-[#B91C1C] border-[#FECACA]'
              : 'bg-[#0A0A0A] text-white border-[#2A2A2A]'
          }`}
        >
          {toast.text}
        </div>
      )}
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
