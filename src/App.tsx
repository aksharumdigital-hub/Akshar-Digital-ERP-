import { useCallback, useEffect, useMemo, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  CheckSquare,
  Download,
  Kanban,
  LayoutDashboard,
  LogOut,
  Menu,
  UserCog,
  Users,
  X,
} from 'lucide-react';
import { ErrorBoundary } from './components/ErrorBoundary';
import { ConfirmModal, type ConfirmDialogState } from './components/ConfirmModal';
import { AksharLogo } from './components/AksharLogo';
import { SignedOutLanding } from './components/SignedOutLanding';
import { CrmOverview, type CrmSection } from './components/CrmOverview';
import { CrmModule } from './components/CrmModule';
import { CrmActivitiesView } from './components/CrmActivitiesView';
import { WorkforceModule } from './components/WorkforceModule';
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
  createAttendanceRecord,
  createLead,
  createLeaveRequest,
  createTeamMember,
  deleteAttendanceRecord,
  deleteLead,
  deleteLeaveRequest,
  deleteTeamMember,
  moveLeadStage,
  subscribeCollection,
  toggleTeamMemberActive,
  updateAttendanceRecord,
  updateLead,
  updateLeaveStatus,
  updateTeamMember,
} from './lib/firestoreService';
import { buildLeadsCsv, getLeadRecordType, STAGE_LABELS } from './lib/domain';
import type {
  AttendanceRecord,
  BusinessUnit,
  Lead,
  LeadStage,
  LeaveRequest,
  LeaveStatus,
  TeamMember,
} from './types/crm';

type AppSection = CrmSection | 'workforce';

const SECTION_TITLES: Record<AppSection, string> = {
  overview: 'Overview',
  leads: 'Leads',
  opportunities: 'Opportunities',
  activities: 'Activities',
  workforce: 'Workforce',
};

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
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [toast, setToast] = useState<{ text: string; tone: 'info' | 'error' } | null>(null);

  const [confirmDialog, setConfirmDialog] = useState<ConfirmDialogState | null>(null);
  const [confirmBusy, setConfirmBusy] = useState(false);

  // Bounded owner-scoped Firestore collection listeners for free-tier efficiency
  const [leads, setLeads] = useState<Lead[]>([]);
  const [teamMembers, setTeamMembers] = useState<TeamMember[]>([]);
  const [attendance, setAttendance] = useState<AttendanceRecord[]>([]);
  const [leaveRequests, setLeaveRequests] = useState<LeaveRequest[]>([]);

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
    const onSubError = (err: Error) =>
      showToast(`Data sync issue: ${err.message.slice(0, 120)}`, 'error');

    const unsubLeads = subscribeCollection<Lead>('leads', user.uid, setLeads, onSubError, 80);
    const unsubMembers = subscribeCollection<TeamMember>(
      'teamMembers',
      user.uid,
      setTeamMembers,
      onSubError,
      80
    );
    const unsubAttendance = subscribeCollection<AttendanceRecord>(
      'attendance',
      user.uid,
      setAttendance,
      onSubError,
      80
    );
    const unsubLeaves = subscribeCollection<LeaveRequest>(
      'leaveRequests',
      user.uid,
      setLeaveRequests,
      onSubError,
      80
    );
    return () => {
      unsubLeads();
      unsubMembers();
      unsubAttendance();
      unsubLeaves();
    };
  }, [needsAuth, user?.uid, showToast]);

  const scopedLeads = useMemo(() => {
    if (selectedUnit === 'ALL') return leads;
    return leads.filter((l) => (l.businessUnit ?? 'ADCA') === selectedUnit);
  }, [leads, selectedUnit]);

  const leadCount = useMemo(
    () => scopedLeads.filter((l) => getLeadRecordType(l) === 'lead').length,
    [scopedLeads]
  );
  const oppCount = useMemo(
    () => scopedLeads.filter((l) => getLeadRecordType(l) === 'opportunity').length,
    [scopedLeads]
  );
  const activeMemberCount = useMemo(
    () => teamMembers.filter((m) => m.active).length,
    [teamMembers]
  );
  const suggestedOwners = useMemo(
    () => teamMembers.filter((m) => m.active).map((m) => m.name),
    [teamMembers]
  );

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
    setTeamMembers([]);
    setAttendance([]);
    setLeaveRequests([]);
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

  const handleCreateLead = async (
    data: Omit<Lead, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>
  ) => {
    if (!user) return;
    await createLead(user.uid, data);
    showToast(data.recordType === 'lead' ? 'Lead saved.' : 'Opportunity added to pipeline.');
  };

  const handleUpdateLead = async (
    id: string,
    data: Partial<Omit<Lead, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>>
  ) => {
    await updateLead(id, data);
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
    showToast(`Moved to ${STAGE_LABELS[nextStage]}.`);
  };

  const handleDeleteLeadRequest = (lead: Lead) => {
    const isLead = getLeadRecordType(lead) === 'lead';
    setConfirmDialog({
      title: `Delete "${lead.company}"?`,
      description: `This removes the ${isLead ? 'lead' : 'opportunity'} "${lead.title}" permanently from your CRM.`,
      confirmLabel: isLead ? 'Delete lead' : 'Delete opportunity',
      destructive: true,
      onConfirm: () =>
        runConfirmAction(async () => {
          await deleteLead(lead.id);
          showToast(isLead ? 'Lead deleted.' : 'Opportunity deleted.');
        }),
    });
  };

  // Workforce CRUD handlers
  const handleCreateMember = async (
    data: Omit<TeamMember, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>
  ) => {
    if (!user) return;
    await createTeamMember(user.uid, data);
    showToast(`Added ${data.name} to team roster.`);
  };

  const handleUpdateMember = async (
    memberId: string,
    data: Omit<TeamMember, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>
  ) => {
    await updateTeamMember(memberId, data);
    showToast(`Updated ${data.name}.`);
  };

  const handleToggleMemberActive = async (member: TeamMember) => {
    await toggleTeamMemberActive(member.id, !member.active);
    showToast(member.active ? `${member.name} marked inactive.` : `${member.name} reactivated.`);
  };

  const handleDeleteMemberRequest = (member: TeamMember) => {
    setConfirmDialog({
      title: `Remove "${member.name}"?`,
      description: 'This permanently removes the team member from your Workforce roster.',
      confirmLabel: 'Remove member',
      destructive: true,
      onConfirm: () =>
        runConfirmAction(async () => {
          await deleteTeamMember(member.id);
          showToast('Team member removed.');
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
    data: Pick<AttendanceRecord, 'status' | 'checkIn' | 'checkOut' | 'hoursWorked' | 'notes'>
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

  const handleCreateLeave = async (
    data: Omit<LeaveRequest, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>
  ) => {
    if (!user) return;
    await createLeaveRequest(user.uid, data);
    showToast(`Leave request submitted for ${data.memberName}.`);
  };

  const handleUpdateLeaveStatus = async (request: LeaveRequest, status: LeaveStatus) => {
    await updateLeaveStatus(request.id, status);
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

  const crmNavItems: {
    id: CrmSection;
    label: string;
    icon: typeof LayoutDashboard;
    count?: number;
  }[] = [
    { id: 'overview', label: 'Overview', icon: LayoutDashboard },
    { id: 'leads', label: 'Leads', icon: Users, count: leadCount },
    { id: 'opportunities', label: 'Opportunities', icon: Kanban, count: oppCount },
    { id: 'activities', label: 'Activities', icon: CheckSquare },
  ];

  const opsNavItems: {
    id: AppSection;
    label: string;
    icon: typeof LayoutDashboard;
    count?: number;
  }[] = [
    { id: 'workforce', label: 'Workforce', icon: UserCog, count: activeMemberCount },
  ];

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

      <nav aria-label="Workspace navigation" className="flex-1 overflow-y-auto px-3 py-4 space-y-5">
        <div className="space-y-1">
          <p className="px-3 pb-1.5 text-[10px] font-semibold uppercase tracking-wider text-[#666666]">
            CRM
          </p>
          {crmNavItems.map((item) => {
            const Icon = item.icon;
            const active = activeSection === item.id;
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
                {typeof item.count === 'number' && (
                  <span
                    className={`font-mono text-[11px] tabular-nums ${
                      active ? 'text-[#0A0A0A]/80' : 'text-[#8C8C8C]'
                    }`}
                  >
                    {item.count}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        <div className="space-y-1">
          <p className="px-3 pb-1.5 text-[10px] font-semibold uppercase tracking-wider text-[#666666]">
            Operations
          </p>
          {opsNavItems.map((item) => {
            const Icon = item.icon;
            const active = activeSection === item.id;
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
                {typeof item.count === 'number' && (
                  <span
                    className={`font-mono text-[11px] tabular-nums ${
                      active ? 'text-[#0A0A0A]/80' : 'text-[#8C8C8C]'
                    }`}
                  >
                    {item.count}
                  </span>
                )}
              </button>
            );
          })}
        </div>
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
              <span className="hidden sm:inline">Akshar Digital CRM / </span>
              <span className="font-semibold text-[#0A0A0A]">{SECTION_TITLES[activeSection]}</span>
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
              onClick={handleExportCsv}
              disabled={scopedLeads.length === 0}
              className="hidden sm:inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-[#0A0A0A] bg-[#FECD04] hover:bg-[#E5B800] rounded-md transition-colors whitespace-nowrap shrink-0 disabled:opacity-50"
            >
              <Download className="w-3.5 h-3.5" />
              Export CSV
            </button>
          </div>
        </header>

        <main className="flex-1 px-4 sm:px-6 lg:px-8 py-6 lg:py-8 max-w-[1440px] w-full mx-auto">
          {activeSection === 'overview' && (
            <CrmOverview
              leads={scopedLeads}
              selectedUnit={selectedUnit}
              onNavigate={(section) => setActiveSection(section)}
              onQuickCreate={handleQuickCreate}
              onExportCsv={handleExportCsv}
            />
          )}

          {(activeSection === 'leads' || activeSection === 'opportunities') && (
            <CrmModule
              leads={scopedLeads}
              allLeads={leads}
              activeView={activeSection}
              onChangeView={(view) => setActiveSection(view)}
              defaultUnit={selectedUnit === 'ALL' ? 'ADCA' : selectedUnit}
              defaultOwnerName={user.displayName || user.email || ''}
              suggestedOwners={suggestedOwners}
              autoOpenCreate={autoOpenCreate}
              onClearAutoOpen={() => setAutoOpenCreate(null)}
              onExportCsv={handleExportCsv}
              onCreateLead={handleCreateLead}
              onUpdateLead={handleUpdateLead}
              onMoveStage={handleMoveStage}
              onDeleteLead={handleDeleteLeadRequest}
            />
          )}

          {activeSection === 'activities' && (
            <CrmActivitiesView leads={scopedLeads} onUpdateLead={handleUpdateLead} />
          )}

          {activeSection === 'workforce' && (
            <WorkforceModule
              members={teamMembers}
              attendance={attendance}
              leaveRequests={leaveRequests}
              leads={leads}
              selectedUnit={selectedUnit}
              onCreateMember={handleCreateMember}
              onUpdateMember={handleUpdateMember}
              onToggleMemberActive={handleToggleMemberActive}
              onDeleteMember={handleDeleteMemberRequest}
              onCreateAttendance={handleCreateAttendance}
              onUpdateAttendance={handleUpdateAttendance}
              onDeleteAttendance={handleDeleteAttendanceRequest}
              onCreateLeave={handleCreateLeave}
              onUpdateLeaveStatus={handleUpdateLeaveStatus}
              onDeleteLeave={handleDeleteLeaveRequest}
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
