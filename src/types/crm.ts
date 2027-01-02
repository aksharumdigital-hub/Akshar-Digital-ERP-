export type LeadStage =
  | 'new'
  | 'qualified'
  | 'discovery'
  | 'proposal'
  | 'negotiation'
  | 'won'
  | 'lost';

export type LeadRecordType = 'lead' | 'opportunity';
export type LeadActivityStatus = 'pending' | 'done' | 'na';

export type LeadActivityKey =
  | 'data_gathering'
  | 'outreach_whatsapp'
  | 'outreach_instagram'
  | 'outreach_facebook'
  | 'outreach_mail'
  | 'cold_call_1'
  | 'cold_call_2'
  | 'cold_call_3'
  | 'cold_call_4'
  | 'followup_whatsapp'
  | 'followup_mail'
  | 'followup_call_1'
  | 'followup_call_2'
  | 'followup_call_3'
  | 'followup_call_4'
  | 'quick_pitch_meeting'
  | 'create_pitch_deck'
  | 'prepare_quote'
  | 'followup_quote'
  | 'negotiation_meeting'
  | 'onboarding_formalities'
  | 'invoice_payment';

export type LeadTagColor =
  | 'amber'
  | 'blue'
  | 'emerald'
  | 'rose'
  | 'violet'
  | 'cyan'
  | 'orange'
  | 'slate';

export interface LeadTag {
  id: string;
  label: string;
  color: LeadTagColor;
}

export interface Lead {
  id: string;
  title: string;
  company: string;
  contactName: string;
  contactEmail: string;
  contactPhone: string;
  expectedRevenue: number;
  probability: number;
  stage: LeadStage;
  source: string;
  serviceType: string;
  expectedCloseDate: string;
  businessUnit?: BusinessUnit;
  recordType?: LeadRecordType;
  leadCode?: string;
  dateCreated?: string;
  leadOwner?: string;
  assignedToUid?: string;
  assignedToEmail?: string;
  secondaryPhone?: string;
  website?: string;
  socialIg?: string;
  socialFb?: string;
  socialGmb?: string;
  socialLn?: string;
  convertedAt?: string;
  activities?: Partial<Record<LeadActivityKey, LeadActivityStatus>>;
  activityDates?: Partial<Record<LeadActivityKey, string>>;
  tags?: LeadTag[];
  timerStartedAtMs?: number | null;
  accumulatedSeconds?: number;
  notes: string;
  ownerId: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type SalesOrderStatus = 'draft' | 'sent' | 'confirmed' | 'invoiced' | 'cancelled';
export type CurrencyCode = 'USD' | 'INR' | 'EUR' | 'GBP';

export interface OrderLineItem {
  id: string;
  description: string;
  quantity: number;
  unitPrice: number;
}

export interface SalesOrder {
  id: string;
  orderNumber: string;
  leadId: string;
  clientName: string;
  clientEmail: string;
  status: SalesOrderStatus;
  currency: CurrencyCode;
  subtotal: number;
  discountPercent: number;
  taxPercent: number;
  total: number;
  lineItems: OrderLineItem[];
  validUntil: string;
  driveFileId: string;
  notes: string;
  ownerId: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type TaskPriority = 'low' | 'medium' | 'high';
export type TaskStatus = 'todo' | 'in_progress' | 'done';
export type TaskRecurrenceFrequency =
  | 'none'
  | 'daily'
  | 'weekdays'
  | 'weekly'
  | 'biweekly'
  | 'monthly'
  | 'quarterly'
  | 'yearly'
  | 'custom';
export type TaskRecurrenceCustomUnit = 'day' | 'week' | 'month' | 'year';

export interface AgencyTask {
  id: string;
  title: string;
  description: string;
  dueDate: string;
  priority: TaskPriority;
  status: TaskStatus;
  linkedLeadId: string;
  linkedOrderId: string;
  linkedProjectId?: string;
  linkedActivityId?: string;
  assignedToUid?: string;
  assignedToName?: string;
  assignedToEmail?: string;
  estimatedHours?: number;
  checkedInAtMs?: number | null;
  checkedInByUid?: string;
  checkedInByName?: string;
  accumulatedSeconds?: number;
  sessionCount?: number;
  lastCheckInTime?: string;
  lastCheckOutTime?: string;
  category: string;
  businessUnit?: BusinessUnit;
  functionalTeam?: FunctionalTeam;
  recurrenceFrequency?: TaskRecurrenceFrequency;
  recurrenceInterval?: number;
  recurrenceCustomUnit?: TaskRecurrenceCustomUnit;
  recurrenceDays?: number[];
  recurrenceMonthDay?: number;
  recurrenceEndDate?: string;
  recurrenceMaxCount?: number;
  recurrenceCount?: number;
  recurrenceParentId?: string;
  recurrenceNextSpawned?: boolean;
  ownerId: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type WorkflowTrigger =
  | 'lead_created'
  | 'stage_changed'
  | 'quote_sent'
  | 'quote_confirmed'
  | 'meeting_scheduled';

export type WorkflowConditionField = 'none' | 'expectedRevenue' | 'stage' | 'source' | 'total';
export type WorkflowConditionOperator = 'always' | 'gte' | 'lte' | 'equals';
export type WorkflowActionType = 'create_task' | 'log_message' | 'flag_priority';

export interface WorkflowRule {
  id: string;
  name: string;
  description: string;
  triggerEvent: WorkflowTrigger;
  conditionField: WorkflowConditionField;
  conditionOperator: WorkflowConditionOperator;
  conditionValue: string;
  actionType: WorkflowActionType;
  actionTitle: string;
  actionTemplate: string;
  enabled: boolean;
  runCount: number;
  ownerId: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface WorkflowLog {
  id: string;
  workflowId: string;
  workflowName: string;
  triggerEvent: string;
  targetTitle: string;
  actionSummary: string;
  status: 'executed' | 'skipped';
  ownerId: string;
  createdAt?: unknown;
}

export type MessageChannel =
  | 'general'
  | 'founding'
  | 'operation'
  | 'marketing'
  | 'ads'
  | 'sales'
  | 'content'
  | 'video'
  | 'photo'
  | 'design'
  | 'finance'
  | 'surtiebhaiyo'
  | 'surtiebhaiyo_studios'
  | 'projects'
  | 'creative'
  | 'production'
  | 'deals'
  | 'automation';

export type ChatMessageType = 'text' | 'poll' | 'contact' | 'location' | 'attachment';

export interface ChatPoll {
  question: string;
  allowMultiple: boolean;
  options: string[];
  /** Map of voterUid -> list of selected option indices (stringified index array or comma-safe list of ints) */
  votes: Record<string, number[]>;
}

export interface ChatAttachment {
  kind: 'image' | 'file' | 'link';
  title: string;
  url: string;
}

export interface ChatContactCard {
  name: string;
  role: string;
  email: string;
  phone: string;
  memberId?: string;
}

export interface ChatLocationCard {
  label: string;
  address: string;
  url: string;
}

export interface AgencyMessage {
  id: string;
  channel: MessageChannel;
  body: string;
  authorName: string;
  authorEmail: string;
  linkedLeadId: string;
  linkedOrderId: string;
  messageType?: ChatMessageType;
  replyToId?: string;
  replyToAuthor?: string;
  replyToPreview?: string;
  forwarded?: boolean;
  edited?: boolean;
  editedAtMs?: number;
  pinned?: boolean;
  reactions?: Record<string, string>;
  poll?: ChatPoll;
  attachment?: ChatAttachment;
  contact?: ChatContactCard;
  location?: ChatLocationCard;
  ownerId: string;
  createdAt?: unknown;
}

export interface DirectMessage {
  id: string;
  threadId: string;
  body: string;
  authorName: string;
  authorEmail: string;
  recipientUid: string;
  recipientName: string;
  recipientEmail: string;
  linkedLeadId?: string;
  messageType?: ChatMessageType;
  replyToId?: string;
  replyToAuthor?: string;
  replyToPreview?: string;
  forwarded?: boolean;
  edited?: boolean;
  editedAtMs?: number;
  pinned?: boolean;
  reactions?: Record<string, string>;
  poll?: ChatPoll;
  attachment?: ChatAttachment;
  contact?: ChatContactCard;
  location?: ChatLocationCard;
  readByRecipient?: boolean;
  readAtMs?: number;
  ownerId: string;
  createdAt?: unknown;
}

// --- Live Google Workspace Types ---

export interface CalendarMeeting {
  id: string;
  summary: string;
  description?: string;
  start: string;
  end: string;
  isAllDay: boolean;
  location?: string;
  meetLink?: string;
  htmlLink?: string;
  attendees: { email: string; displayName?: string; responseStatus?: string }[];
  organizerEmail?: string;
}

export interface MeetSpaceResult {
  name: string;
  meetingUri: string;
  meetingCode: string;
}

export interface GmailSummary {
  id: string;
  threadId: string;
  subject: string;
  from: string;
  to: string;
  date: string;
  snippet: string;
  bodyText: string;
  unread: boolean;
}

export interface DriveFileItem {
  id: string;
  name: string;
  mimeType: string;
  modifiedTime?: string;
  size?: string;
  webViewLink?: string;
  owners?: { displayName?: string; emailAddress?: string }[];
}

// --- ERP Core Types ---

export type ClientStatus = 'active' | 'prospect' | 'inactive';
export type RetainerTier = 'project' | 'growth' | 'enterprise' | 'advisory';

export interface Client {
  id: string;
  name: string;
  primaryContact: string;
  email: string;
  phone: string;
  industry: string;
  retainerTier: RetainerTier;
  taxId: string;
  billingAddress: string;
  status: ClientStatus;
  notes: string;
  ownerId: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type ProjectStatus = 'planning' | 'in_progress' | 'review' | 'completed' | 'on_hold';

export interface Project {
  id: string;
  name: string;
  clientName: string;
  clientId: string;
  orderId: string;
  serviceType: string;
  status: ProjectStatus;
  assigneeName: string;
  assignedToUid?: string;
  dueDate: string;
  budget: number;
  hoursBudgeted: number;
  hoursLogged: number;
  progress: number;
  businessUnit?: BusinessUnit;
  functionalTeam?: FunctionalTeam;
  notes: string;
  ownerId: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type InvoiceStatus = 'draft' | 'sent' | 'partial' | 'paid' | 'overdue' | 'void';

export interface Invoice {
  id: string;
  invoiceNumber: string;
  orderId: string;
  clientName: string;
  clientEmail: string;
  status: InvoiceStatus;
  currency: CurrencyCode;
  amount: number;
  amountPaid: number;
  issueDate: string;
  dueDate: string;
  driveFileId: string;
  businessUnit?: BusinessUnit;
  notes: string;
  ownerId: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type ExpenseCategory =
  | 'software'
  | 'freelancers'
  | 'ad_spend'
  | 'production'
  | 'office'
  | 'travel'
  | 'other';

export type ExpenseStatus = 'pending' | 'approved' | 'reimbursed';

export interface Expense {
  id: string;
  title: string;
  vendor: string;
  category: ExpenseCategory;
  currency: CurrencyCode;
  amount: number;
  date: string;
  status: ExpenseStatus;
  billable: boolean;
  clientName: string;
  businessUnit?: BusinessUnit;
  notes: string;
  ownerId: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type FunctionalTeam =
  | 'founding'
  | 'operation'
  | 'marketing'
  | 'ads'
  | 'sales'
  | 'content'
  | 'video'
  | 'photo'
  | 'design'
  | 'finance'
  | 'surtiebhaiyo'
  | 'surtiebhaiyo_studios';

export type LegacyDepartment =
  | 'creative'
  | 'strategy'
  | 'engineering'
  | 'accounts'
  | 'operations';

export type Department = FunctionalTeam | LegacyDepartment;

export type EmploymentType = 'full_time' | 'part_time' | 'contractor';

export type WorkMode = 'office' | 'remote' | 'hybrid';

export type PermissionLevel = 'none' | 'view' | 'edit' | 'admin';

export type ErpPermissionModule =
  | 'my_day'
  | 'bi'
  | 'crm'
  | 'tasks'
  | 'projects'
  | 'discussions'
  | 'clients'
  | 'finance'
  | 'approvals'
  | 'rewards'
  | 'notifications'
  | 'workforce';

export interface TeamMember {
  id: string;
  name: string;
  email: string;
  role: string;
  department: Department;
  departments?: FunctionalTeam[];
  employmentType: EmploymentType;
  hourlyRate: number;
  weeklyCapacityHours: number;
  active: boolean;
  linkedUserId?: string;
  employeeCode?: string;
  managerName?: string;
  joiningDate?: string;
  workMode?: WorkMode;
  phone?: string;
  monthlySalary?: number;
  notes?: string;
  permissions?: Partial<Record<ErpPermissionModule, PermissionLevel>>;
  ownerId: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type BusinessUnit = 'ADCA' | 'SB' | 'SBS';

export type ApprovalCategory =
  | 'creative'
  | 'budget'
  | 'proposal'
  | 'expense'
  | 'hiring'
  | 'client_asset';

export type ApprovalStatus = 'pending' | 'approved' | 'rejected' | 'revision_requested';

export interface ApprovalItem {
  id: string;
  title: string;
  businessUnit: BusinessUnit;
  functionalTeam?: FunctionalTeam;
  category: ApprovalCategory;
  requestedBy: string;
  approverName: string;
  amount: number;
  currency: CurrencyCode;
  dueDate: string;
  status: ApprovalStatus;
  notes: string;
  ownerId: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type AttendanceStatus =
  | 'present'
  | 'remote'
  | 'half_day'
  | 'late'
  | 'absent'
  | 'on_leave';

export interface AttendanceRecord {
  id: string;
  memberId: string;
  memberName: string;
  memberUserId?: string;
  date: string;
  status: AttendanceStatus;
  checkIn: string;
  checkOut: string;
  hoursWorked: number;
  workMode?: WorkMode;
  calculatedFromShift?: boolean;
  businessUnit: BusinessUnit;
  functionalTeam: FunctionalTeam;
  notes: string;
  ownerId: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type LeaveType = 'annual' | 'sick' | 'casual' | 'wfh' | 'unpaid';
export type LeaveStatus = 'pending' | 'approved' | 'rejected';

export interface LeaveRequest {
  id: string;
  memberId: string;
  memberName: string;
  memberUserId?: string;
  leaveType: LeaveType;
  startDate: string;
  endDate: string;
  days: number;
  status: LeaveStatus;
  businessUnit: BusinessUnit;
  functionalTeam: FunctionalTeam;
  reason: string;
  ownerId: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

// --- Connected Users Directory ---

export interface WorkspaceUser {
  id: string; // matches Firebase Auth uid
  uid: string;
  displayName: string;
  email: string;
  role: string;
  functionalTeam: FunctionalTeam;
  businessUnit: BusinessUnit;
  memberId: string;
  active: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

// --- Custom Lead Activities (Created, Not Pre-Assigned, with Assignee & Timer) ---

export type BuiltInCustomActivityType =
  | 'call'
  | 'whatsapp'
  | 'email'
  | 'instagram'
  | 'facebook'
  | 'meeting'
  | 'pitch_deck'
  | 'quote'
  | 'followup'
  | 'task'
  | 'other';

export type CustomActivityType = BuiltInCustomActivityType | (string & {});

export type CustomActivityStatus = 'todo' | 'in_progress' | 'done' | 'cancelled';

export interface LeadActivityItem {
  id: string;
  leadId: string;
  leadCode: string;
  company: string;
  leadTitle: string;
  title: string;
  activityType: CustomActivityType;
  status: CustomActivityStatus;
  assignedToUid: string;
  assignedToName: string;
  assignedToEmail: string;
  dueDate: string;
  notes: string;
  timerStartedAtMs: number | null;
  accumulatedSeconds: number;
  businessUnit: BusinessUnit;
  ownerId: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

// --- Notifications & Internal In-Mail ---

export type NotificationChannel = 'notification' | 'inmail';
export type NotificationCategory =
  | 'lead_assigned'
  | 'activity_assigned'
  | 'task_assigned'
  | 'leave_update'
  | 'timesheet_update'
  | 'payroll_update'
  | 'message'
  | 'system'
  | 'admin_event';

export interface AppNotification {
  id: string;
  channel: NotificationChannel;
  category: NotificationCategory;
  title: string;
  body: string;
  recipientUid: string;
  recipientEmail: string;
  recipientName: string;
  senderUid: string;
  senderName: string;
  senderEmail: string;
  linkedLeadId: string;
  linkedActivityId: string;
  read: boolean;
  ownerId: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

// --- Check-In / Check-Out & Timesheets ---

export type TimesheetSource = 'shift' | 'activity_timer' | 'task_timer' | 'manual';
export type TimesheetStatus = 'open' | 'submitted' | 'approved' | 'rejected';

export interface TimesheetEntry {
  id: string;
  userId: string;
  memberId: string;
  memberName: string;
  date: string;
  source: TimesheetSource;
  workMode: WorkMode;
  checkInIso: string;
  checkOutIso: string;
  checkInTime: string;
  checkOutTime: string;
  durationSeconds: number;
  hours: number;
  breakStartedAtMs?: number;
  breakSeconds?: number;
  breakCount?: number;
  breakLabel?: string;
  status: TimesheetStatus;
  linkedLeadId: string;
  linkedActivityId: string;
  activityTitle: string;
  businessUnit: BusinessUnit;
  functionalTeam: FunctionalTeam;
  notes: string;
  ownerId: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

// --- HRMS: Payroll, Holidays & Documents ---

export type PayrollStatus = 'draft' | 'processed' | 'paid';

export interface PayrollRecord {
  id: string;
  memberId: string;
  memberName: string;
  employeeUid: string;
  month: string; // YYYY-MM
  currency: CurrencyCode;
  baseSalary: number;
  workingDays: number;
  presentDays: number;
  paidLeaveDays: number;
  unpaidLeaveDays: number;
  absentDays: number;
  overtimeHours: number;
  allowances: number;
  deductions: number;
  netPay: number;
  status: PayrollStatus;
  businessUnit: BusinessUnit;
  functionalTeam: FunctionalTeam;
  notes: string;
  ownerId: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface HrHoliday {
  id: string;
  name: string;
  date: string;
  type: 'public' | 'company' | 'optional';
  businessUnit: BusinessUnit;
  notes: string;
  ownerId: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type HrDocumentType = 'offer_letter' | 'contract' | 'nda' | 'id_proof' | 'policy' | 'other';

export interface HrDocument {
  id: string;
  memberId: string;
  memberName: string;
  employeeUid: string;
  title: string;
  docType: HrDocumentType;
  fileUrl: string;
  issuedDate: string;
  notes: string;
  ownerId: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type AppModuleId =
  | 'my-day'
  | 'bi'
  | 'crm'
  | 'tasks'
  | 'workforce'
  | 'notifications'
  | 'discussions'
  | 'rewards'
  | 'sales'
  | 'clients'
  | 'projects'
  | 'approvals'
  | 'workflows'
  | 'finance'
  | 'team'
  | 'messages'
  | 'meetings'
  | 'workspace';

export type CrmHistoryEntityType = 'lead' | 'opportunity' | 'activity';

export type CrmHistoryAction =
  | 'created'
  | 'updated'
  | 'stage_changed'
  | 'converted'
  | 'reassigned'
  | 'status_changed'
  | 'timer_started'
  | 'timer_stopped'
  | 'deleted';

export interface CrmHistoryEntry {
  id: string;
  entityType: CrmHistoryEntityType;
  entityId: string;
  leadId: string;
  entityLabel: string;
  action: CrmHistoryAction;
  summary: string;
  actorUid: string;
  actorName: string;
  actorEmail: string;
  assignedToUid: string;
  businessUnit?: BusinessUnit;
  ownerId: string;
  createdAt?: unknown;
}

export type MyDayShortcutId =
  | 'bi'
  | 'rewards'
  | 'leads'
  | 'opportunities'
  | 'activities'
  | 'clients'
  | 'tasks'
  | 'projects'
  | 'approvals'
  | 'discussions'
  | 'notifications'
  | 'finance'
  | 'workforce'
  | 'profile';

export interface UserPreferences {
  id: string;
  uid: string;
  myDayShortcuts: MyDayShortcutId[];
  ownerId: string;
  updatedAt?: unknown;
}

export type WorkActivityStatus = 'active' | 'idle' | 'away' | 'offline';

export interface WorkActivityRecord {
  id: string;
  userId: string;
  memberId: string;
  memberName: string;
  date: string;
  status: WorkActivityStatus;
  isCheckedIn: boolean;
  lastActiveMs: number;
  lastUpdatedMs: number;
  activeMinutesToday: number;
  idleMinutesToday: number;
  activityPercent: number;
  businessUnit: BusinessUnit;
  functionalTeam: FunctionalTeam;
  ownerId: string;
  updatedAt?: unknown;
}

// --- Effezient Operations Suite: Field Sales, Service/SLA, AMC, Equipment & Inventory ---

export type IndustrySectorId =
  | 'medical_diagnostics'
  | 'industrial_manufacturing'
  | 'textile_apparel'
  | 'distribution_wholesale'
  | 'solar_renewable'
  | 'lab_scientific';

export type TourPlanStatus = 'planned' | 'active' | 'completed' | 'cancelled';

export interface TourPlan {
  id: string;
  title: string;
  date: string;
  territory: string;
  repUid: string;
  repName: string;
  targetVisits: number;
  completedVisits: number;
  estimatedKm: number;
  status: TourPlanStatus;
  businessUnit: BusinessUnit;
  notes: string;
  ownerId: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type FieldVisitOutcome =
  | 'interested'
  | 'demo_done'
  | 'order_taken'
  | 'follow_up'
  | 'service_completed'
  | 'no_response';

export interface FieldVisit {
  id: string;
  tourPlanId: string;
  leadId: string;
  clientId: string;
  clientName: string;
  locationLabel: string;
  latitude: number | null;
  longitude: number | null;
  visitDate: string;
  checkInTime: string;
  checkOutTime: string;
  distanceKm: number;
  ratePerKm: number;
  travelAllowance: number;
  expenseClaimed: boolean;
  outcome: FieldVisitOutcome;
  repUid: string;
  repName: string;
  businessUnit: BusinessUnit;
  notes: string;
  ownerId: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type ServiceTicketPriority = 'low' | 'medium' | 'high' | 'critical';
export type ServiceTicketStatus = 'open' | 'assigned' | 'in_progress' | 'resolved' | 'closed';

export interface ServiceTicket {
  id: string;
  ticketNumber: string;
  title: string;
  clientId: string;
  clientName: string;
  equipmentId: string;
  equipmentName: string;
  sector: IndustrySectorId;
  priority: ServiceTicketPriority;
  status: ServiceTicketStatus;
  engineerUid: string;
  engineerName: string;
  slaHours: number;
  slaDueIso: string;
  resolvedAtIso: string;
  visitNotes: string;
  businessUnit: BusinessUnit;
  ownerId: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type AmcStatus = 'active' | 'due_soon' | 'expired' | 'cancelled';

export interface AmcContract {
  id: string;
  contractNumber: string;
  clientId: string;
  clientName: string;
  equipmentName: string;
  sector: IndustrySectorId;
  startDate: string;
  endDate: string;
  annualValue: number;
  currency: CurrencyCode;
  visitsPerYear: number;
  visitsCompleted: number;
  status: AmcStatus;
  businessUnit: BusinessUnit;
  notes: string;
  ownerId: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type EquipmentStatus = 'active' | 'maintenance' | 'warranty_expiring' | 'retired';

export interface EquipmentAsset {
  id: string;
  serialNumber: string;
  name: string;
  model: string;
  sector: IndustrySectorId;
  clientId: string;
  clientName: string;
  installDate: string;
  warrantyUntil: string;
  nextCalibrationDate: string;
  status: EquipmentStatus;
  businessUnit: BusinessUnit;
  notes: string;
  ownerId: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type InventoryCategory =
  | 'equipment'
  | 'spares'
  | 'consumables'
  | 'panels'
  | 'textiles'
  | 'services';

export interface InventoryItem {
  id: string;
  sku: string;
  name: string;
  category: InventoryCategory;
  unit: string;
  unitPrice: number;
  currency: CurrencyCode;
  stockQty: number;
  reorderLevel: number;
  warehouseBin: string;
  sector: IndustrySectorId;
  businessUnit: BusinessUnit;
  notes: string;
  ownerId: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}


