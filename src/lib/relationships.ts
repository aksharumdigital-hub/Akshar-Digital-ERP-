import type {
  AgencyMessage,
  AgencyTask,
  ApprovalItem,
  AttendanceRecord,
  Client,
  CrmHistoryEntry,
  DirectMessage,
  Expense,
  HrDocument,
  Invoice,
  Lead,
  LeadActivityItem,
  LeaveRequest,
  PayrollRecord,
  Project,
  TeamMember,
  TimesheetEntry,
  WorkActivityRecord,
  WorkspaceUser,
} from '../types/crm';

export type EntityKind =
  | 'client'
  | 'lead'
  | 'project'
  | 'task'
  | 'activity'
  | 'invoice'
  | 'expense'
  | 'member'
  | 'timesheet'
  | 'approval'
  | 'leave'
  | 'payroll'
  | 'attendance';

export type EntityTargetSection =
  | 'clients'
  | 'leads'
  | 'opportunities'
  | 'activities'
  | 'projects'
  | 'tasks'
  | 'finance'
  | 'workforce'
  | 'approvals'
  | 'discussions';

export interface EntityLink {
  id: string;
  kind: EntityKind;
  label: string;
  subtitle: string;
  relation: string;
  targetSection: EntityTargetSection;
  amount?: number;
  status?: string;
}

export interface EntityStat {
  label: string;
  value: string;
}

export interface EntityNode {
  id: string;
  kind: EntityKind;
  title: string;
  subtitle: string;
  meta: string;
  targetSection: EntityTargetSection;
  stats: EntityStat[];
  links: EntityLink[];
}

export interface RelationshipCoverageItem {
  key: string;
  label: string;
  linkedCount: number;
  totalCount: number;
  percent: number;
}

export interface WorkspaceEntityDataset {
  clients: Client[];
  leads: Lead[];
  leadActivities: LeadActivityItem[];
  tasks: AgencyTask[];
  projects: Project[];
  invoices: Invoice[];
  expenses: Expense[];
  approvals: ApprovalItem[];
  users: WorkspaceUser[];
  teamMembers: TeamMember[];
  attendance: AttendanceRecord[];
  timesheets: TimesheetEntry[];
  leaveRequests: LeaveRequest[];
  payrollRecords: PayrollRecord[];
  hrDocuments?: HrDocument[];
  workActivities?: WorkActivityRecord[];
  crmHistory?: CrmHistoryEntry[];
  messages?: AgencyMessage[];
  directMessages?: DirectMessage[];
}

export interface EntityRelationshipGraph {
  nodesByKind: Record<EntityKind, EntityNode[]>;
  getNode: (kind: EntityKind, id: string) => EntityNode | null;
  coverage: RelationshipCoverageItem[];
  totalEntities: number;
  totalLinks: number;
}

const ENTITY_KINDS: EntityKind[] = [
  'client',
  'lead',
  'project',
  'task',
  'activity',
  'invoice',
  'expense',
  'member',
  'timesheet',
  'approval',
  'leave',
  'payroll',
  'attendance',
];

function norm(value: string | undefined | null): string {
  return (value || '').trim().toLowerCase().replace(/\s+/g, ' ');
}

function formatInrShort(amount: number): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  try {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      maximumFractionDigits: 0,
    }).format(safe);
  } catch {
    return `₹${Math.round(safe).toLocaleString('en-IN')}`;
  }
}

function calcPercent(linked: number, total: number): number {
  if (total <= 0) return 0;
  return Math.round((Math.min(linked, total) / total) * 100);
}

function makeEmptyRecord(): Record<EntityKind, EntityNode[]> {
  return {
    client: [],
    lead: [],
    project: [],
    task: [],
    activity: [],
    invoice: [],
    expense: [],
    member: [],
    timesheet: [],
    approval: [],
    leave: [],
    payroll: [],
    attendance: [],
  };
}

function addUniqueLink(target: EntityNode | undefined, link: EntityLink): void {
  if (!target) return;
  if (target.links.some((l) => l.kind === link.kind && l.id === link.id && l.relation === link.relation)) {
    return;
  }
  target.links.push(link);
}

/**
 * Builds a complete, bidirectional cross-module entity relationship graph purely
 * in memory from already-loaded workspace records (0 extra Firestore reads).
 */
export function buildEntityRelationships(data: WorkspaceEntityDataset): EntityRelationshipGraph {
  const nodeMap = new Map<string, EntityNode>();
  const keyOf = (kind: EntityKind, id: string) => `${kind}:${id}`;
  const nodesByKind = makeEmptyRecord();

  // Fast secondary lookup indexes (IDs first, normalized names as legacy fallbacks)
  const clientById = new Map<string, Client>();
  const clientByName = new Map<string, Client>();
  const leadById = new Map<string, Lead>();
  const leadByCompany = new Map<string, Lead>();
  const projectById = new Map<string, Project>();
  const activityById = new Map<string, LeadActivityItem>();
  const memberById = new Map<string, TeamMember>();
  const memberByUid = new Map<string, TeamMember>();
  const memberByEmail = new Map<string, TeamMember>();
  const memberByName = new Map<string, TeamMember>();
  const userByUid = new Map<string, WorkspaceUser>();

  for (const u of data.users) {
    userByUid.set(u.uid, u);
  }

  for (const c of data.clients) {
    clientById.set(c.id, c);
    if (norm(c.name)) clientByName.set(norm(c.name), c);
  }

  for (const l of data.leads) {
    leadById.set(l.id, l);
    if (norm(l.company)) leadByCompany.set(norm(l.company), l);
  }

  for (const p of data.projects) {
    projectById.set(p.id, p);
  }

  for (const a of data.leadActivities) {
    activityById.set(a.id, a);
  }

  for (const m of data.teamMembers) {
    memberById.set(m.id, m);
    if (m.linkedUserId) memberByUid.set(m.linkedUserId, m);
    if (norm(m.email)) memberByEmail.set(norm(m.email), m);
    if (norm(m.name)) memberByName.set(norm(m.name), m);
  }

  // Helper resolvers
  const resolveClient = (clientId?: string, clientName?: string): Client | null => {
    if (clientId && clientById.has(clientId)) return clientById.get(clientId)!;
    const n = norm(clientName);
    if (n && clientByName.has(n)) return clientByName.get(n)!;
    return null;
  };

  const resolveMember = (opts: {
    memberId?: string;
    uid?: string;
    email?: string;
    name?: string;
  }): TeamMember | null => {
    if (opts.memberId && memberById.has(opts.memberId)) return memberById.get(opts.memberId)!;
    if (opts.uid) {
      if (memberByUid.has(opts.uid)) return memberByUid.get(opts.uid)!;
      const u = userByUid.get(opts.uid);
      if (u?.memberId && memberById.has(u.memberId)) return memberById.get(u.memberId)!;
      if (u?.email && memberByEmail.has(norm(u.email))) return memberByEmail.get(norm(u.email))!;
    }
    const em = norm(opts.email);
    if (em && memberByEmail.has(em)) return memberByEmail.get(em)!;
    const nm = norm(opts.name);
    if (nm && memberByName.has(nm)) return memberByName.get(nm)!;
    return null;
  };

  const resolveLead = (leadId?: string, companyName?: string): Lead | null => {
    if (leadId && leadById.has(leadId)) return leadById.get(leadId)!;
    const n = norm(companyName);
    if (n && leadByCompany.has(n)) return leadByCompany.get(n)!;
    return null;
  };

  // Register nodes
  const register = (node: EntityNode) => {
    nodeMap.set(keyOf(node.kind, node.id), node);
    nodesByKind[node.kind].push(node);
  };

  // Accumulators for per-entity stats
  const clientRevenue = new Map<string, number>();
  const clientExpenses = new Map<string, number>();
  const clientProjectCount = new Map<string, number>();
  const leadHours = new Map<string, number>();
  const memberHours = new Map<string, number>();
  const memberOpenTasks = new Map<string, number>();
  const memberLeaveDays = new Map<string, number>();
  const memberLatestPresence = new Map<string, WorkActivityRecord>();
  const historyCountByLead = new Map<string, number>();
  const msgCountByLead = new Map<string, number>();
  const hrDocCountByMember = new Map<string, number>();

  for (const wa of data.workActivities || []) {
    const m = resolveMember({ memberId: wa.memberId, uid: wa.userId, name: wa.memberName });
    if (m) {
      const prev = memberLatestPresence.get(m.id);
      if (!prev || wa.lastUpdatedMs >= prev.lastUpdatedMs) {
        memberLatestPresence.set(m.id, wa);
      }
    }
  }

  for (const h of data.crmHistory || []) {
    if (h.leadId) {
      historyCountByLead.set(h.leadId, (historyCountByLead.get(h.leadId) || 0) + 1);
    }
  }

  for (const msg of data.messages || []) {
    if (msg.linkedLeadId) {
      msgCountByLead.set(msg.linkedLeadId, (msgCountByLead.get(msg.linkedLeadId) || 0) + 1);
    }
  }
  for (const dm of data.directMessages || []) {
    if (dm.linkedLeadId) {
      msgCountByLead.set(dm.linkedLeadId, (msgCountByLead.get(dm.linkedLeadId) || 0) + 1);
    }
  }
  for (const doc of data.hrDocuments || []) {
    const m = resolveMember({ memberId: doc.memberId, uid: doc.employeeUid, name: doc.memberName });
    if (m) {
      hrDocCountByMember.set(m.id, (hrDocCountByMember.get(m.id) || 0) + 1);
    }
  }

  for (const c of data.clients) {
    register({
      id: c.id,
      kind: 'client',
      title: c.name,
      subtitle: [c.industry, c.retainerTier].filter(Boolean).join(' · ') || 'Client Account',
      meta: c.status,
      targetSection: 'clients',
      stats: [],
      links: [],
    });
  }

  for (const l of data.leads) {
    const isOpp = l.recordType === 'opportunity';
    register({
      id: l.id,
      kind: 'lead',
      title: l.company || l.title,
      subtitle: [l.leadCode, l.title !== l.company ? l.title : ''].filter(Boolean).join(' · ') || 'CRM Record',
      meta: l.stage.replace(/_/g, ' '),
      targetSection: isOpp ? 'opportunities' : 'leads',
      stats: [],
      links: [],
    });
  }

  for (const p of data.projects) {
    register({
      id: p.id,
      kind: 'project',
      title: p.name,
      subtitle: [p.clientName, p.serviceType].filter(Boolean).join(' · ') || 'Project',
      meta: p.status.replace(/_/g, ' '),
      targetSection: 'projects',
      stats: [
        { label: 'Budget', value: formatInrShort(p.budget || 0) },
        { label: 'Progress', value: `${Math.round(p.progress || 0)}%` },
        { label: 'Hours', value: `${(p.hoursLogged || 0).toFixed(1)}h` },
      ],
      links: [],
    });
  }

  for (const tk of data.tasks) {
    register({
      id: tk.id,
      kind: 'task',
      title: tk.title,
      subtitle: [tk.category, tk.assignedToName].filter(Boolean).join(' · ') || 'Task',
      meta: tk.status.replace(/_/g, ' '),
      targetSection: 'tasks',
      stats: [
        { label: 'Priority', value: tk.priority },
        { label: 'Est.', value: `${tk.estimatedHours || 0}h` },
        { label: 'Logged', value: `${((tk.accumulatedSeconds || 0) / 3600).toFixed(1)}h` },
      ],
      links: [],
    });
  }

  for (const a of data.leadActivities) {
    register({
      id: a.id,
      kind: 'activity',
      title: a.title,
      subtitle: [a.company, a.activityType].filter(Boolean).join(' · ') || 'Activity',
      meta: a.status.replace(/_/g, ' '),
      targetSection: 'activities',
      stats: [
        { label: 'Type', value: a.activityType },
        { label: 'Logged', value: `${((a.accumulatedSeconds || 0) / 3600).toFixed(1)}h` },
        { label: 'Due', value: a.dueDate || '—' },
      ],
      links: [],
    });
  }

  for (const inv of data.invoices) {
    register({
      id: inv.id,
      kind: 'invoice',
      title: inv.invoiceNumber || inv.clientName,
      subtitle: [inv.clientName, inv.issueDate].filter(Boolean).join(' · ') || 'Invoice',
      meta: inv.status,
      targetSection: 'finance',
      stats: [
        { label: 'Amount', value: formatInrShort(inv.amount || 0) },
        { label: 'Paid', value: formatInrShort(inv.amountPaid || 0) },
        { label: 'Balance', value: formatInrShort(Math.max(0, (inv.amount || 0) - (inv.amountPaid || 0))) },
      ],
      links: [],
    });
  }

  for (const exp of data.expenses) {
    register({
      id: exp.id,
      kind: 'expense',
      title: exp.title,
      subtitle: [exp.vendor, exp.category].filter(Boolean).join(' · ') || 'Expense',
      meta: exp.status,
      targetSection: 'finance',
      stats: [
        { label: 'Amount', value: formatInrShort(exp.amount || 0) },
        { label: 'Billable', value: exp.billable ? 'Yes' : 'No' },
        { label: 'Date', value: exp.date || '—' },
      ],
      links: [],
    });
  }

  for (const m of data.teamMembers) {
    register({
      id: m.id,
      kind: 'member',
      title: m.name,
      subtitle: [m.role, m.department].filter(Boolean).join(' · ') || 'Team Member',
      meta: m.active ? 'active' : 'inactive',
      targetSection: 'workforce',
      stats: [],
      links: [],
    });
  }

  for (const ts of data.timesheets) {
    register({
      id: ts.id,
      kind: 'timesheet',
      title: ts.activityTitle || `${ts.memberName} (${ts.date})`,
      subtitle: [ts.memberName, ts.date, ts.source].filter(Boolean).join(' · '),
      meta: ts.status,
      targetSection: 'workforce',
      stats: [
        { label: 'Hours', value: `${(ts.hours || 0).toFixed(2)}h` },
        { label: 'Mode', value: ts.workMode },
        { label: 'Date', value: ts.date || '—' },
      ],
      links: [],
    });
  }

  for (const ap of data.approvals) {
    register({
      id: ap.id,
      kind: 'approval',
      title: ap.title,
      subtitle: [ap.businessUnit, ap.category, ap.requestedBy].filter(Boolean).join(' · '),
      meta: ap.status.replace(/_/g, ' '),
      targetSection: 'approvals',
      stats: [
        { label: 'Amount', value: ap.amount ? formatInrShort(ap.amount) : '—' },
        { label: 'Unit', value: ap.businessUnit },
        { label: 'Due', value: ap.dueDate || '—' },
      ],
      links: [],
    });
  }

  for (const lv of data.leaveRequests) {
    register({
      id: lv.id,
      kind: 'leave',
      title: `${lv.memberName} · ${lv.leaveType}`,
      subtitle: `${lv.startDate} to ${lv.endDate}`,
      meta: lv.status,
      targetSection: 'workforce',
      stats: [
        { label: 'Days', value: String(lv.days || 0) },
        { label: 'Type', value: lv.leaveType },
      ],
      links: [],
    });
  }

  for (const pr of data.payrollRecords) {
    register({
      id: pr.id,
      kind: 'payroll',
      title: `${pr.memberName} · ${pr.month}`,
      subtitle: `Net pay ${formatInrShort(pr.netPay || 0)}`,
      meta: pr.status,
      targetSection: 'workforce',
      stats: [
        { label: 'Net Pay', value: formatInrShort(pr.netPay || 0) },
        { label: 'Present', value: `${pr.presentDays || 0}d` },
      ],
      links: [],
    });
  }

  for (const att of data.attendance) {
    register({
      id: att.id,
      kind: 'attendance',
      title: `${att.memberName} · ${att.date}`,
      subtitle: [att.checkIn, att.checkOut].filter(Boolean).join(' → ') || att.status,
      meta: att.status.replace(/_/g, ' '),
      targetSection: 'workforce',
      stats: [{ label: 'Hours', value: `${(att.hoursWorked || 0).toFixed(1)}h` }],
      links: [],
    });
  }

  // Track coverage counters
  let projectsLinkedToClients = 0;
  let tasksLinkedToCrmOrProject = 0;
  let activitiesLinkedToLeads = 0;
  let invoicesLinkedToClients = 0;
  let expensesLinkedToClients = 0;
  let usersLinkedToMembers = 0;

  for (const u of data.users) {
    if (resolveMember({ memberId: u.memberId, uid: u.uid, email: u.email, name: u.displayName })) {
      usersLinkedToMembers += 1;
    }
  }

  // Wire bidirectional edges
  for (const p of data.projects) {
    const pNode = nodeMap.get(keyOf('project', p.id));
    const client = resolveClient(p.clientId, p.clientName);
    if (client) {
      projectsLinkedToClients += 1;
      clientProjectCount.set(client.id, (clientProjectCount.get(client.id) || 0) + 1);
      addUniqueLink(pNode, {
        id: client.id,
        kind: 'client',
        label: client.name,
        subtitle: client.industry || client.retainerTier,
        relation: 'Client',
        targetSection: 'clients',
        status: client.status,
      });
      addUniqueLink(nodeMap.get(keyOf('client', client.id)), {
        id: p.id,
        kind: 'project',
        label: p.name,
        subtitle: p.serviceType || p.status,
        relation: 'Project',
        targetSection: 'projects',
        amount: p.budget,
        status: p.status,
      });
    }

    const lead = resolveLead('', p.clientName);
    if (lead) {
      addUniqueLink(pNode, {
        id: lead.id,
        kind: 'lead',
        label: lead.company || lead.title,
        subtitle: lead.stage,
        relation: 'Origin Lead',
        targetSection: lead.recordType === 'opportunity' ? 'opportunities' : 'leads',
        amount: lead.expectedRevenue,
        status: lead.stage,
      });
      addUniqueLink(nodeMap.get(keyOf('lead', lead.id)), {
        id: p.id,
        kind: 'project',
        label: p.name,
        subtitle: p.status,
        relation: 'Project',
        targetSection: 'projects',
        amount: p.budget,
        status: p.status,
      });
    }

    const member = resolveMember({ uid: p.assignedToUid, name: p.assigneeName });
    if (member) {
      addUniqueLink(pNode, {
        id: member.id,
        kind: 'member',
        label: member.name,
        subtitle: member.role,
        relation: 'Owner',
        targetSection: 'workforce',
      });
      addUniqueLink(nodeMap.get(keyOf('member', member.id)), {
        id: p.id,
        kind: 'project',
        label: p.name,
        subtitle: p.clientName,
        relation: 'Project',
        targetSection: 'projects',
        amount: p.budget,
        status: p.status,
      });
    }
  }

  for (const inv of data.invoices) {
    const invNode = nodeMap.get(keyOf('invoice', inv.id));
    const client = resolveClient('', inv.clientName);
    if (client) {
      invoicesLinkedToClients += 1;
      clientRevenue.set(client.id, (clientRevenue.get(client.id) || 0) + (inv.amount || 0));
      addUniqueLink(invNode, {
        id: client.id,
        kind: 'client',
        label: client.name,
        subtitle: client.industry || client.retainerTier,
        relation: 'Client',
        targetSection: 'clients',
        status: client.status,
      });
      addUniqueLink(nodeMap.get(keyOf('client', client.id)), {
        id: inv.id,
        kind: 'invoice',
        label: inv.invoiceNumber || inv.clientName,
        subtitle: inv.issueDate || inv.status,
        relation: 'Invoice',
        targetSection: 'finance',
        amount: inv.amount,
        status: inv.status,
      });
    }
    const lead = resolveLead('', inv.clientName);
    if (lead) {
      addUniqueLink(invNode, {
        id: lead.id,
        kind: 'lead',
        label: lead.company || lead.title,
        subtitle: lead.stage,
        relation: 'Deal',
        targetSection: lead.recordType === 'opportunity' ? 'opportunities' : 'leads',
        status: lead.stage,
      });
      addUniqueLink(nodeMap.get(keyOf('lead', lead.id)), {
        id: inv.id,
        kind: 'invoice',
        label: inv.invoiceNumber || inv.clientName,
        subtitle: inv.status,
        relation: 'Invoice',
        targetSection: 'finance',
        amount: inv.amount,
        status: inv.status,
      });
    }
  }

  for (const exp of data.expenses) {
    const expNode = nodeMap.get(keyOf('expense', exp.id));
    const client = resolveClient('', exp.clientName);
    if (client) {
      expensesLinkedToClients += 1;
      clientExpenses.set(client.id, (clientExpenses.get(client.id) || 0) + (exp.amount || 0));
      addUniqueLink(expNode, {
        id: client.id,
        kind: 'client',
        label: client.name,
        subtitle: client.retainerTier,
        relation: 'Client',
        targetSection: 'clients',
        status: client.status,
      });
      addUniqueLink(nodeMap.get(keyOf('client', client.id)), {
        id: exp.id,
        kind: 'expense',
        label: exp.title,
        subtitle: exp.vendor || exp.category,
        relation: 'Expense',
        targetSection: 'finance',
        amount: exp.amount,
        status: exp.status,
      });
    }
  }

  for (const l of data.leads) {
    const lNode = nodeMap.get(keyOf('lead', l.id));
    const client = resolveClient('', l.company);
    if (client) {
      addUniqueLink(lNode, {
        id: client.id,
        kind: 'client',
        label: client.name,
        subtitle: client.retainerTier,
        relation: 'Client Account',
        targetSection: 'clients',
        status: client.status,
      });
      addUniqueLink(nodeMap.get(keyOf('client', client.id)), {
        id: l.id,
        kind: 'lead',
        label: l.company || l.title,
        subtitle: l.stage,
        relation: l.recordType === 'opportunity' ? 'Opportunity' : 'Lead',
        targetSection: l.recordType === 'opportunity' ? 'opportunities' : 'leads',
        amount: l.expectedRevenue,
        status: l.stage,
      });
    }
    const member = resolveMember({
      uid: l.assignedToUid,
      email: l.assignedToEmail,
      name: l.leadOwner,
    });
    if (member) {
      addUniqueLink(lNode, {
        id: member.id,
        kind: 'member',
        label: member.name,
        subtitle: member.role,
        relation: 'Owner',
        targetSection: 'workforce',
      });
      addUniqueLink(nodeMap.get(keyOf('member', member.id)), {
        id: l.id,
        kind: 'lead',
        label: l.company || l.title,
        subtitle: l.stage,
        relation: l.recordType === 'opportunity' ? 'Opportunity' : 'Lead',
        targetSection: l.recordType === 'opportunity' ? 'opportunities' : 'leads',
        amount: l.expectedRevenue,
        status: l.stage,
      });
    }
  }

  for (const a of data.leadActivities) {
    const aNode = nodeMap.get(keyOf('activity', a.id));
    const lead = resolveLead(a.leadId, a.company);
    if (lead) {
      activitiesLinkedToLeads += 1;
      leadHours.set(lead.id, (leadHours.get(lead.id) || 0) + (a.accumulatedSeconds || 0) / 3600);
      addUniqueLink(aNode, {
        id: lead.id,
        kind: 'lead',
        label: lead.company || lead.title,
        subtitle: lead.stage,
        relation: 'Lead',
        targetSection: lead.recordType === 'opportunity' ? 'opportunities' : 'leads',
        status: lead.stage,
      });
      addUniqueLink(nodeMap.get(keyOf('lead', lead.id)), {
        id: a.id,
        kind: 'activity',
        label: a.title,
        subtitle: a.assignedToName || a.activityType,
        relation: 'Activity',
        targetSection: 'activities',
        status: a.status,
      });
    }
    const member = resolveMember({
      uid: a.assignedToUid,
      email: a.assignedToEmail,
      name: a.assignedToName,
    });
    if (member) {
      addUniqueLink(aNode, {
        id: member.id,
        kind: 'member',
        label: member.name,
        subtitle: member.role,
        relation: 'Assignee',
        targetSection: 'workforce',
      });
      addUniqueLink(nodeMap.get(keyOf('member', member.id)), {
        id: a.id,
        kind: 'activity',
        label: a.title,
        subtitle: a.company,
        relation: 'Activity',
        targetSection: 'activities',
        status: a.status,
      });
    }
  }

  for (const tk of data.tasks) {
    const tNode = nodeMap.get(keyOf('task', tk.id));
    let linked = false;
    const lead = resolveLead(tk.linkedLeadId);
    if (lead) {
      linked = true;
      leadHours.set(lead.id, (leadHours.get(lead.id) || 0) + (tk.accumulatedSeconds || 0) / 3600);
      addUniqueLink(tNode, {
        id: lead.id,
        kind: 'lead',
        label: lead.company || lead.title,
        subtitle: lead.stage,
        relation: 'Lead',
        targetSection: lead.recordType === 'opportunity' ? 'opportunities' : 'leads',
        status: lead.stage,
      });
      addUniqueLink(nodeMap.get(keyOf('lead', lead.id)), {
        id: tk.id,
        kind: 'task',
        label: tk.title,
        subtitle: tk.assignedToName || tk.category,
        relation: 'Task',
        targetSection: 'tasks',
        status: tk.status,
      });
    }
    if (tk.linkedProjectId && projectById.has(tk.linkedProjectId)) {
      linked = true;
      const proj = projectById.get(tk.linkedProjectId)!;
      addUniqueLink(tNode, {
        id: proj.id,
        kind: 'project',
        label: proj.name,
        subtitle: proj.clientName,
        relation: 'Project',
        targetSection: 'projects',
        status: proj.status,
      });
      addUniqueLink(nodeMap.get(keyOf('project', proj.id)), {
        id: tk.id,
        kind: 'task',
        label: tk.title,
        subtitle: tk.assignedToName || tk.category,
        relation: 'Task',
        targetSection: 'tasks',
        status: tk.status,
      });
    }
    if (tk.linkedActivityId && activityById.has(tk.linkedActivityId)) {
      linked = true;
      const act = activityById.get(tk.linkedActivityId)!;
      addUniqueLink(tNode, {
        id: act.id,
        kind: 'activity',
        label: act.title,
        subtitle: act.company,
        relation: 'Synced Activity',
        targetSection: 'activities',
        status: act.status,
      });
      addUniqueLink(nodeMap.get(keyOf('activity', act.id)), {
        id: tk.id,
        kind: 'task',
        label: tk.title,
        subtitle: tk.category,
        relation: 'Synced Task',
        targetSection: 'tasks',
        status: tk.status,
      });
    }
    if (linked) tasksLinkedToCrmOrProject += 1;

    const member = resolveMember({
      uid: tk.assignedToUid,
      email: tk.assignedToEmail,
      name: tk.assignedToName,
    });
    if (member) {
      if (tk.status !== 'done') {
        memberOpenTasks.set(member.id, (memberOpenTasks.get(member.id) || 0) + 1);
      }
      addUniqueLink(tNode, {
        id: member.id,
        kind: 'member',
        label: member.name,
        subtitle: member.role,
        relation: 'Assignee',
        targetSection: 'workforce',
      });
      addUniqueLink(nodeMap.get(keyOf('member', member.id)), {
        id: tk.id,
        kind: 'task',
        label: tk.title,
        subtitle: tk.dueDate || tk.category,
        relation: 'Task',
        targetSection: 'tasks',
        status: tk.status,
      });
    }
  }

  for (const ts of data.timesheets) {
    const tsNode = nodeMap.get(keyOf('timesheet', ts.id));
    const member = resolveMember({ memberId: ts.memberId, uid: ts.userId, name: ts.memberName });
    if (member) {
      memberHours.set(member.id, (memberHours.get(member.id) || 0) + (ts.hours || 0));
      addUniqueLink(tsNode, {
        id: member.id,
        kind: 'member',
        label: member.name,
        subtitle: member.role,
        relation: 'Employee',
        targetSection: 'workforce',
      });
      addUniqueLink(nodeMap.get(keyOf('member', member.id)), {
        id: ts.id,
        kind: 'timesheet',
        label: `${ts.date} · ${(ts.hours || 0).toFixed(1)}h`,
        subtitle: ts.activityTitle || ts.source,
        relation: 'Timesheet',
        targetSection: 'workforce',
        status: ts.status,
      });
    }
    const lead = resolveLead(ts.linkedLeadId);
    if (lead) {
      leadHours.set(lead.id, (leadHours.get(lead.id) || 0) + (ts.hours || 0));
      addUniqueLink(tsNode, {
        id: lead.id,
        kind: 'lead',
        label: lead.company || lead.title,
        subtitle: lead.stage,
        relation: 'Lead',
        targetSection: lead.recordType === 'opportunity' ? 'opportunities' : 'leads',
        status: lead.stage,
      });
      addUniqueLink(nodeMap.get(keyOf('lead', lead.id)), {
        id: ts.id,
        kind: 'timesheet',
        label: `${ts.memberName} · ${(ts.hours || 0).toFixed(1)}h`,
        subtitle: ts.date,
        relation: 'Logged Shift',
        targetSection: 'workforce',
        status: ts.status,
      });
    }
    if (ts.linkedActivityId && activityById.has(ts.linkedActivityId)) {
      const act = activityById.get(ts.linkedActivityId)!;
      addUniqueLink(tsNode, {
        id: act.id,
        kind: 'activity',
        label: act.title,
        subtitle: act.company,
        relation: 'Activity',
        targetSection: 'activities',
        status: act.status,
      });
    }
  }

  for (const ap of data.approvals) {
    const apNode = nodeMap.get(keyOf('approval', ap.id));
    const requester = resolveMember({ name: ap.requestedBy });
    if (requester) {
      addUniqueLink(apNode, {
        id: requester.id,
        kind: 'member',
        label: requester.name,
        subtitle: requester.role,
        relation: 'Requested by',
        targetSection: 'workforce',
      });
      addUniqueLink(nodeMap.get(keyOf('member', requester.id)), {
        id: ap.id,
        kind: 'approval',
        label: ap.title,
        subtitle: ap.category,
        relation: 'Approval',
        targetSection: 'approvals',
        amount: ap.amount,
        status: ap.status,
      });
    }
    const approver = resolveMember({ name: ap.approverName });
    if (approver && approver.id !== requester?.id) {
      addUniqueLink(apNode, {
        id: approver.id,
        kind: 'member',
        label: approver.name,
        subtitle: approver.role,
        relation: 'Approver',
        targetSection: 'workforce',
      });
    }
  }

  for (const lv of data.leaveRequests) {
    const lvNode = nodeMap.get(keyOf('leave', lv.id));
    const member = resolveMember({ memberId: lv.memberId, uid: lv.memberUserId, name: lv.memberName });
    if (member) {
      if (lv.status === 'approved') {
        memberLeaveDays.set(member.id, (memberLeaveDays.get(member.id) || 0) + (lv.days || 0));
      }
      addUniqueLink(lvNode, {
        id: member.id,
        kind: 'member',
        label: member.name,
        subtitle: member.role,
        relation: 'Employee',
        targetSection: 'workforce',
      });
      addUniqueLink(nodeMap.get(keyOf('member', member.id)), {
        id: lv.id,
        kind: 'leave',
        label: `${lv.leaveType} (${lv.days}d)`,
        subtitle: `${lv.startDate} → ${lv.endDate}`,
        relation: 'Leave',
        targetSection: 'workforce',
        status: lv.status,
      });
    }
  }

  for (const pr of data.payrollRecords) {
    const prNode = nodeMap.get(keyOf('payroll', pr.id));
    const member = resolveMember({ memberId: pr.memberId, uid: pr.employeeUid, name: pr.memberName });
    if (member) {
      addUniqueLink(prNode, {
        id: member.id,
        kind: 'member',
        label: member.name,
        subtitle: member.role,
        relation: 'Employee',
        targetSection: 'workforce',
      });
      addUniqueLink(nodeMap.get(keyOf('member', member.id)), {
        id: pr.id,
        kind: 'payroll',
        label: `${pr.month} Payroll`,
        subtitle: formatInrShort(pr.netPay || 0),
        relation: 'Payroll',
        targetSection: 'workforce',
        amount: pr.netPay,
        status: pr.status,
      });
    }
  }

  for (const att of data.attendance) {
    const attNode = nodeMap.get(keyOf('attendance', att.id));
    const member = resolveMember({ memberId: att.memberId, uid: att.memberUserId, name: att.memberName });
    if (member) {
      addUniqueLink(attNode, {
        id: member.id,
        kind: 'member',
        label: member.name,
        subtitle: member.role,
        relation: 'Employee',
        targetSection: 'workforce',
      });
      addUniqueLink(nodeMap.get(keyOf('member', member.id)), {
        id: att.id,
        kind: 'attendance',
        label: `${att.date} · ${att.status.replace(/_/g, ' ')}`,
        subtitle: `${(att.hoursWorked || 0).toFixed(1)}h`,
        relation: 'Attendance',
        targetSection: 'workforce',
        status: att.status,
      });
    }
  }

  // Populate live rollup stats on Clients, Leads, and Team Members
  for (const c of data.clients) {
    const node = nodeMap.get(keyOf('client', c.id));
    if (!node) continue;
    const rev = clientRevenue.get(c.id) || 0;
    const exp = clientExpenses.get(c.id) || 0;
    node.stats = [
      { label: 'Billed', value: formatInrShort(rev) },
      { label: 'Expenses', value: formatInrShort(exp) },
      { label: 'Projects', value: String(clientProjectCount.get(c.id) || 0) },
    ];
  }

  for (const l of data.leads) {
    const node = nodeMap.get(keyOf('lead', l.id));
    if (!node) continue;
    node.stats = [
      { label: 'Est. Value', value: formatInrShort(l.expectedRevenue || 0) },
      { label: 'Hours', value: `${(leadHours.get(l.id) || 0).toFixed(1)}h` },
      {
        label: 'Touchpoints',
        value: String((historyCountByLead.get(l.id) || 0) + (msgCountByLead.get(l.id) || 0)),
      },
    ];
  }

  for (const m of data.teamMembers) {
    const node = nodeMap.get(keyOf('member', m.id));
    if (!node) continue;
    const presence = memberLatestPresence.get(m.id);
    node.stats = [
      { label: 'Logged', value: `${(memberHours.get(m.id) || 0).toFixed(1)}h` },
      { label: 'Open Tasks', value: String(memberOpenTasks.get(m.id) || 0) },
      { label: 'Presence', value: presence ? presence.status : `${hrDocCountByMember.get(m.id) || 0} docs` },
    ];
  }

  let totalEntities = 0;
  let totalDirectedLinks = 0;
  for (const kind of ENTITY_KINDS) {
    totalEntities += nodesByKind[kind].length;
    for (const node of nodesByKind[kind]) {
      totalDirectedLinks += node.links.length;
    }
  }

  const coverage: RelationshipCoverageItem[] = [
    {
      key: 'projects_clients',
      label: 'Projects → Clients',
      linkedCount: projectsLinkedToClients,
      totalCount: data.projects.length,
      percent: calcPercent(projectsLinkedToClients, data.projects.length),
    },
    {
      key: 'tasks_links',
      label: 'Tasks → Leads / Projects',
      linkedCount: tasksLinkedToCrmOrProject,
      totalCount: data.tasks.length,
      percent: calcPercent(tasksLinkedToCrmOrProject, data.tasks.length),
    },
    {
      key: 'activities_leads',
      label: 'Activities → Leads',
      linkedCount: activitiesLinkedToLeads,
      totalCount: data.leadActivities.length,
      percent: calcPercent(activitiesLinkedToLeads, data.leadActivities.length),
    },
    {
      key: 'users_members',
      label: 'Users → Employees',
      linkedCount: usersLinkedToMembers,
      totalCount: data.users.length,
      percent: calcPercent(usersLinkedToMembers, data.users.length),
    },
    {
      key: 'invoices_clients',
      label: 'Invoices → Clients',
      linkedCount: invoicesLinkedToClients,
      totalCount: data.invoices.length,
      percent: calcPercent(invoicesLinkedToClients, data.invoices.length),
    },
    {
      key: 'expenses_clients',
      label: 'Expenses → Clients',
      linkedCount: expensesLinkedToClients,
      totalCount: data.expenses.length,
      percent: calcPercent(expensesLinkedToClients, data.expenses.length),
    },
  ];

  return {
    nodesByKind,
    getNode: (kind, id) => nodeMap.get(keyOf(kind, id)) || null,
    coverage,
    totalEntities,
    totalLinks: Math.round(totalDirectedLinks / 2),
  };
}
