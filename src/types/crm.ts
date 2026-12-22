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
  secondaryPhone?: string;
  website?: string;
  socialIg?: string;
  socialFb?: string;
  socialGmb?: string;
  socialLn?: string;
  convertedAt?: string;
  activities?: Partial<Record<LeadActivityKey, LeadActivityStatus>>;
  activityDates?: Partial<Record<LeadActivityKey, string>>;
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

export interface AgencyTask {
  id: string;
  title: string;
  description: string;
  dueDate: string;
  priority: TaskPriority;
  status: TaskStatus;
  linkedLeadId: string;
  linkedOrderId: string;
  category: string;
  businessUnit?: BusinessUnit;
  functionalTeam?: FunctionalTeam;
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

export type MessageChannel = 'general' | 'deals' | 'sales' | 'automation';

export interface AgencyMessage {
  id: string;
  channel: MessageChannel;
  body: string;
  authorName: string;
  authorEmail: string;
  linkedLeadId: string;
  linkedOrderId: string;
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

export interface TeamMember {
  id: string;
  name: string;
  email: string;
  role: string;
  department: Department;
  employmentType: EmploymentType;
  hourlyRate: number;
  weeklyCapacityHours: number;
  active: boolean;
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
  date: string;
  status: AttendanceStatus;
  checkIn: string;
  checkOut: string;
  hoursWorked: number;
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

export type AppModuleId =
  | 'my-day'
  | 'crm'
  | 'workforce'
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
