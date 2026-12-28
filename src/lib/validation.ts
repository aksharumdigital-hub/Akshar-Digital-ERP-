import { z } from 'zod';

const optionalIdSchema = z.string().trim().max(128).regex(/^$|^[a-zA-Z0-9_-]+$/);
const optionalEmailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .max(160)
  .regex(/^$|^[^\s@]+@[^\s@]+\.[^\s@]+$/, 'Please enter a valid email address.');
const optionalBusinessUnitSchema = z.enum(['ADCA', 'SB', 'SBS']).optional();
const functionalTeamSchema = z.enum([
  'founding',
  'operation',
  'marketing',
  'ads',
  'sales',
  'content',
  'video',
  'photo',
  'design',
  'finance',
  'surtiebhaiyo',
  'surtiebhaiyo_studios',
]);
const optionalFunctionalTeamSchema = functionalTeamSchema.optional();

export const leadActivityStatusSchema = z.enum(['pending', 'done', 'na']);

const leadActivityKeySchema = z.enum([
  'data_gathering',
  'outreach_whatsapp',
  'outreach_instagram',
  'outreach_facebook',
  'outreach_mail',
  'cold_call_1',
  'cold_call_2',
  'cold_call_3',
  'cold_call_4',
  'followup_whatsapp',
  'followup_mail',
  'followup_call_1',
  'followup_call_2',
  'followup_call_3',
  'followup_call_4',
  'quick_pitch_meeting',
  'create_pitch_deck',
  'prepare_quote',
  'followup_quote',
  'negotiation_meeting',
  'onboarding_formalities',
  'invoice_payment',
]);

export const leadActivitiesSchema = z
  .record(leadActivityKeySchema, leadActivityStatusSchema)
  .optional();

export const leadActivityDatesSchema = z
  .record(leadActivityKeySchema, z.string().trim().max(32))
  .optional();

export const leadTagColorSchema = z.enum([
  'amber',
  'blue',
  'emerald',
  'rose',
  'violet',
  'cyan',
  'orange',
  'slate',
]);

export const leadTagSchema = z.object({
  id: z.string().trim().min(1).max(40).regex(/^[a-zA-Z0-9_-]+$/),
  label: z.string().trim().min(1, 'Tag name is required.').max(28),
  color: leadTagColorSchema,
});

export const leadInputSchema = z.object({
  title: z.string().trim().min(1, 'Title or opportunity name is required.').max(140),
  company: z.string().trim().min(1, 'Business name is required.').max(120),
  contactName: z.string().trim().min(1, 'Contact person is required.').max(100),
  contactEmail: optionalEmailSchema,
  contactPhone: z.string().trim().max(40),
  expectedRevenue: z.number().finite().min(0, 'Estimated value cannot be negative.').max(1_000_000_000),
  probability: z.number().finite().min(0).max(100),
  stage: z.enum(['new', 'qualified', 'discovery', 'proposal', 'negotiation', 'won', 'lost']),
  source: z.string().trim().max(60),
  serviceType: z.string().trim().max(80),
  expectedCloseDate: z.string().trim().max(32),
  businessUnit: optionalBusinessUnitSchema,
  recordType: z.enum(['lead', 'opportunity']).optional(),
  leadCode: z.string().trim().max(40).optional(),
  dateCreated: z.string().trim().max(32).optional(),
  leadOwner: z.string().trim().max(100).optional(),
  assignedToUid: optionalIdSchema.optional(),
  assignedToEmail: optionalEmailSchema.optional(),
  secondaryPhone: z.string().trim().max(40).optional(),
  website: z.string().trim().max(300).optional(),
  socialIg: z.string().trim().max(300).optional(),
  socialFb: z.string().trim().max(300).optional(),
  socialGmb: z.string().trim().max(300).optional(),
  socialLn: z.string().trim().max(300).optional(),
  convertedAt: z.string().trim().max(32).optional(),
  activities: leadActivitiesSchema,
  activityDates: leadActivityDatesSchema,
  tags: z.array(leadTagSchema).max(10, 'Maximum 10 tags per record.').optional(),
  notes: z.string().trim().max(2000),
});

export const orderLineItemSchema = z.object({
  id: z.string().min(1).max(64),
  description: z.string().trim().min(1, 'Line item description is required.').max(200),
  quantity: z.number().finite().min(0.01, 'Quantity must be positive.').max(100_000),
  unitPrice: z.number().finite().min(0, 'Unit price cannot be negative.').max(100_000_000),
});

export const salesOrderInputSchema = z.object({
  leadId: optionalIdSchema,
  clientName: z.string().trim().min(1, 'Client name is required.').max(120),
  clientEmail: optionalEmailSchema,
  currency: z.enum(['USD', 'INR', 'EUR', 'GBP']),
  discountPercent: z.number().finite().min(0).max(100),
  taxPercent: z.number().finite().min(0).max(50),
  lineItems: z.array(orderLineItemSchema).min(1, 'Add at least one line item.').max(20, 'Maximum 20 line items.'),
  validUntil: z.string().trim().max(32),
  notes: z.string().trim().max(2000),
});

export const taskInputSchema = z.object({
  title: z.string().trim().min(1, 'Task title is required.').max(180),
  description: z.string().trim().max(1200),
  dueDate: z.string().trim().max(32),
  priority: z.enum(['low', 'medium', 'high']),
  status: z.enum(['todo', 'in_progress', 'done']),
  linkedLeadId: optionalIdSchema,
  linkedOrderId: optionalIdSchema,
  linkedProjectId: optionalIdSchema.optional(),
  assignedToUid: optionalIdSchema.optional(),
  assignedToName: z.string().trim().max(100).optional(),
  assignedToEmail: optionalEmailSchema.optional(),
  estimatedHours: z.number().finite().min(0, 'Estimated hours cannot be negative.').max(1000).optional(),
  category: z.string().trim().max(40),
  businessUnit: optionalBusinessUnitSchema,
  functionalTeam: optionalFunctionalTeamSchema,
  recurrenceFrequency: z
    .enum([
      'none',
      'daily',
      'weekdays',
      'weekly',
      'biweekly',
      'monthly',
      'quarterly',
      'yearly',
      'custom',
    ])
    .optional(),
  recurrenceInterval: z.number().int().min(1).max(365).optional(),
  recurrenceCustomUnit: z.enum(['day', 'week', 'month', 'year']).optional(),
  recurrenceDays: z.array(z.number().int().min(0).max(6)).max(7).optional(),
  recurrenceMonthDay: z.number().int().min(0).max(31).optional(),
  recurrenceEndDate: z
    .string()
    .trim()
    .max(16)
    .regex(/^$|^\d{4}-\d{2}-\d{2}$/, 'End date must be YYYY-MM-DD.')
    .optional(),
  recurrenceMaxCount: z.number().int().min(0).max(999).optional(),
  recurrenceCount: z.number().int().min(0).max(9999).optional(),
  recurrenceParentId: optionalIdSchema.optional(),
  recurrenceNextSpawned: z.boolean().optional(),
});

export const workflowInputSchema = z.object({
  name: z.string().trim().min(1, 'Rule name is required.').max(120),
  description: z.string().trim().max(400),
  triggerEvent: z.enum(['lead_created', 'stage_changed', 'quote_sent', 'quote_confirmed', 'meeting_scheduled']),
  conditionField: z.enum(['none', 'expectedRevenue', 'stage', 'source', 'total']),
  conditionOperator: z.enum(['always', 'gte', 'lte', 'equals']),
  conditionValue: z.string().trim().max(80),
  actionType: z.enum(['create_task', 'log_message', 'flag_priority']),
  actionTitle: z.string().trim().min(1, 'Action title is required.').max(160),
  actionTemplate: z.string().trim().max(600),
  enabled: z.boolean(),
});

export const permissionLevelSchema = z.enum(['none', 'view', 'edit', 'admin']);

export const permissionsMapSchema = z
  .record(
    z.enum([
      'my_day',
      'bi',
      'crm',
      'tasks',
      'projects',
      'discussions',
      'clients',
      'finance',
      'approvals',
      'rewards',
      'notifications',
      'workforce',
    ]),
    permissionLevelSchema
  )
  .optional();

const safeHttpUrlSchema = z
  .string()
  .trim()
  .min(1, 'Enter a valid URL.')
  .max(500)
  .refine((val) => /^https?:\/\/[^\s]+$/i.test(val), {
    message: 'URL must start with https:// or http://',
  });

export const chatMessageTypeSchema = z.enum(['text', 'poll', 'contact', 'location', 'attachment']);

export const chatPollInputSchema = z.object({
  question: z.string().trim().min(1, 'Enter a poll question.').max(200),
  allowMultiple: z.boolean(),
  options: z
    .array(z.string().trim().min(1, 'Option cannot be empty.').max(100))
    .min(2, 'Add at least 2 options.')
    .max(8, 'Maximum 8 options allowed.'),
});

export const chatAttachmentInputSchema = z.object({
  kind: z.enum(['image', 'file', 'link']),
  title: z.string().trim().min(1, 'Enter a title or filename.').max(120),
  url: safeHttpUrlSchema,
});

export const chatContactInputSchema = z.object({
  name: z.string().trim().min(1, 'Name is required.').max(100),
  role: z.string().trim().max(80),
  email: optionalEmailSchema,
  phone: z.string().trim().max(40),
  memberId: optionalIdSchema.optional(),
});

export const chatLocationInputSchema = z.object({
  label: z.string().trim().min(1, 'Location name is required.').max(120),
  address: z.string().trim().max(240),
  url: safeHttpUrlSchema,
});

export const messageInputSchema = z.object({
  channel: z.enum([
    'general',
    'founding',
    'operation',
    'marketing',
    'ads',
    'sales',
    'content',
    'video',
    'photo',
    'design',
    'finance',
    'surtiebhaiyo',
    'surtiebhaiyo_studios',
    'projects',
    'creative',
    'production',
    'deals',
    'automation',
  ]),
  body: z.string().trim().min(1, 'Message cannot be empty.').max(2000),
  linkedLeadId: optionalIdSchema,
  linkedOrderId: optionalIdSchema,
  messageType: chatMessageTypeSchema.optional(),
  replyToId: optionalIdSchema.optional(),
  replyToAuthor: z.string().trim().max(100).optional(),
  replyToPreview: z.string().trim().max(200).optional(),
  forwarded: z.boolean().optional(),
  poll: chatPollInputSchema.optional(),
  attachment: chatAttachmentInputSchema.optional(),
  contact: chatContactInputSchema.optional(),
  location: chatLocationInputSchema.optional(),
});

export const directMessageInputSchema = z.object({
  recipientUid: z.string().trim().min(1, 'Select a recipient.').max(128).regex(/^[a-zA-Z0-9_-]+$/),
  recipientName: z.string().trim().min(1).max(100),
  recipientEmail: optionalEmailSchema,
  body: z.string().trim().min(1, 'Message cannot be empty.').max(2000),
  linkedLeadId: optionalIdSchema.optional(),
  messageType: chatMessageTypeSchema.optional(),
  replyToId: optionalIdSchema.optional(),
  replyToAuthor: z.string().trim().max(100).optional(),
  replyToPreview: z.string().trim().max(200).optional(),
  forwarded: z.boolean().optional(),
  poll: chatPollInputSchema.optional(),
  attachment: chatAttachmentInputSchema.optional(),
  contact: chatContactInputSchema.optional(),
  location: chatLocationInputSchema.optional(),
});

export const clientInputSchema = z.object({
  name: z.string().trim().min(1, 'Client company name is required.').max(120),
  primaryContact: z.string().trim().min(1, 'Primary contact name is required.').max(100),
  email: optionalEmailSchema,
  phone: z.string().trim().max(40),
  industry: z.string().trim().max(80),
  retainerTier: z.enum(['project', 'growth', 'enterprise', 'advisory']),
  taxId: z.string().trim().max(60),
  billingAddress: z.string().trim().max(300),
  status: z.enum(['active', 'prospect', 'inactive']),
  notes: z.string().trim().max(1500),
});

export const projectInputSchema = z.object({
  name: z.string().trim().min(1, 'Project name is required.').max(140),
  clientName: z.string().trim().min(1, 'Client name is required.').max(120),
  clientId: optionalIdSchema,
  orderId: optionalIdSchema,
  serviceType: z.string().trim().max(80),
  status: z.enum(['planning', 'in_progress', 'review', 'completed', 'on_hold']),
  assigneeName: z.string().trim().max(100),
  assignedToUid: optionalIdSchema.optional(),
  dueDate: z.string().trim().max(32),
  budget: z.number().finite().min(0, 'Budget cannot be negative.').max(1_000_000_000),
  hoursBudgeted: z.number().finite().min(0, 'Hours cannot be negative.').max(100_000),
  hoursLogged: z.number().finite().min(0, 'Hours cannot be negative.').max(100_000),
  progress: z.number().finite().min(0).max(100),
  businessUnit: optionalBusinessUnitSchema,
  functionalTeam: optionalFunctionalTeamSchema,
  notes: z.string().trim().max(1500),
});

export const invoiceInputSchema = z.object({
  orderId: optionalIdSchema,
  clientName: z.string().trim().min(1, 'Client name is required.').max(120),
  clientEmail: optionalEmailSchema,
  status: z.enum(['draft', 'sent', 'partial', 'paid', 'overdue', 'void']),
  currency: z.enum(['USD', 'INR', 'EUR', 'GBP']),
  amount: z.number().finite().min(0, 'Amount cannot be negative.').max(1_500_000_000),
  amountPaid: z.number().finite().min(0, 'Paid amount cannot be negative.').max(1_500_000_000),
  issueDate: z.string().trim().max(32),
  dueDate: z.string().trim().max(32),
  businessUnit: optionalBusinessUnitSchema,
  notes: z.string().trim().max(1500),
});

export const expenseInputSchema = z.object({
  title: z.string().trim().min(1, 'Expense title is required.').max(140),
  vendor: z.string().trim().min(1, 'Vendor name is required.').max(120),
  category: z.enum(['software', 'freelancers', 'ad_spend', 'production', 'office', 'travel', 'other']),
  currency: z.enum(['USD', 'INR', 'EUR', 'GBP']),
  amount: z.number().finite().min(0, 'Amount cannot be negative.').max(1_000_000_000),
  date: z.string().trim().max(32),
  status: z.enum(['pending', 'approved', 'reimbursed']),
  billable: z.boolean(),
  clientName: z.string().trim().max(120),
  businessUnit: optionalBusinessUnitSchema,
  notes: z.string().trim().max(1000),
});

export const teamMemberInputSchema = z.object({
  name: z.string().trim().min(1, 'Name is required.').max(100),
  email: optionalEmailSchema,
  role: z.string().trim().min(1, 'Role is required.').max(80),
  department: functionalTeamSchema,
  departments: z.array(functionalTeamSchema).max(12).optional(),
  employmentType: z.enum(['full_time', 'part_time', 'contractor']),
  hourlyRate: z.number().finite().min(0, 'Hourly rate cannot be negative.').max(100_000),
  weeklyCapacityHours: z.number().finite().min(0).max(168),
  active: z.boolean(),
  linkedUserId: optionalIdSchema.optional(),
  employeeCode: z.string().trim().max(32).optional(),
  managerName: z.string().trim().max(100).optional(),
  joiningDate: z.string().trim().max(32).optional(),
  workMode: z.enum(['office', 'remote', 'hybrid']).optional(),
  phone: z.string().trim().max(40).optional(),
  monthlySalary: z.number().finite().min(0).max(100_000_000).optional(),
  notes: z.string().trim().max(1000).optional(),
  permissions: permissionsMapSchema.optional(),
});

export const approvalInputSchema = z.object({
  title: z.string().trim().min(1, 'Approval title is required.').max(140),
  businessUnit: z.enum(['ADCA', 'SB', 'SBS']),
  functionalTeam: optionalFunctionalTeamSchema,
  category: z.enum(['creative', 'budget', 'proposal', 'expense', 'hiring', 'client_asset']),
  requestedBy: z.string().trim().min(1, 'Requester name is required.').max(100),
  approverName: z.string().trim().max(100),
  amount: z.number().finite().min(0, 'Amount cannot be negative.').max(1_000_000_000),
  currency: z.enum(['USD', 'INR', 'EUR', 'GBP']),
  dueDate: z.string().trim().max(32),
  status: z.enum(['pending', 'approved', 'rejected', 'revision_requested']),
  notes: z.string().trim().max(1500),
});

export const attendanceInputSchema = z.object({
  memberId: z.string().trim().min(1, 'Select a team member.').max(128).regex(/^[a-zA-Z0-9_-]+$/),
  memberName: z.string().trim().min(1).max(100),
  date: z.string().trim().min(1, 'Date is required.').max(32),
  status: z.enum(['present', 'remote', 'half_day', 'late', 'absent', 'on_leave']),
  checkIn: z.string().trim().max(16),
  checkOut: z.string().trim().max(16),
  hoursWorked: z.number().finite().min(0, 'Hours cannot be negative.').max(24),
  businessUnit: z.enum(['ADCA', 'SB', 'SBS']),
  functionalTeam: functionalTeamSchema,
  notes: z.string().trim().max(500),
});

export const leaveRequestInputSchema = z.object({
  memberId: z.string().trim().min(1, 'Select a team member.').max(128).regex(/^[a-zA-Z0-9_-]+$/),
  memberName: z.string().trim().min(1).max(100),
  leaveType: z.enum(['annual', 'sick', 'casual', 'wfh', 'unpaid']),
  startDate: z.string().trim().min(1, 'Start date is required.').max(32),
  endDate: z.string().trim().min(1, 'End date is required.').max(32),
  days: z.number().finite().min(0.5, 'Leave duration must be at least 0.5 day.').max(365),
  status: z.enum(['pending', 'approved', 'rejected']),
  businessUnit: z.enum(['ADCA', 'SB', 'SBS']),
  functionalTeam: functionalTeamSchema,
  reason: z.string().trim().max(600),
});

export const leadActivityItemInputSchema = z.object({
  leadId: z.string().trim().min(1, 'Select a lead.').max(128).regex(/^[a-zA-Z0-9_-]+$/),
  leadCode: z.string().trim().max(40),
  company: z.string().trim().min(1).max(120),
  leadTitle: z.string().trim().min(1).max(140),
  title: z.string().trim().min(1, 'Activity title is required.').max(160),
  activityType: z.enum([
    'call',
    'whatsapp',
    'email',
    'instagram',
    'facebook',
    'meeting',
    'pitch_deck',
    'quote',
    'followup',
    'task',
    'other',
  ]),
  status: z.enum(['todo', 'in_progress', 'done', 'cancelled']),
  assignedToUid: optionalIdSchema,
  assignedToName: z.string().trim().max(100),
  assignedToEmail: optionalEmailSchema,
  dueDate: z.string().trim().max(32),
  notes: z.string().trim().max(1000),
  businessUnit: z.enum(['ADCA', 'SB', 'SBS']),
});

export const notificationInputSchema = z.object({
  channel: z.enum(['notification', 'inmail']),
  category: z.enum([
    'lead_assigned',
    'activity_assigned',
    'task_assigned',
    'leave_update',
    'timesheet_update',
    'payroll_update',
    'message',
    'system',
    'admin_event',
  ]),
  title: z.string().trim().min(1, 'Subject / title is required.').max(160),
  body: z.string().trim().min(1, 'Message cannot be empty.').max(2000),
  recipientUid: optionalIdSchema,
  recipientEmail: optionalEmailSchema,
  recipientName: z.string().trim().max(100),
  linkedLeadId: optionalIdSchema,
  linkedActivityId: optionalIdSchema,
});

export const timesheetInputSchema = z.object({
  userId: optionalIdSchema,
  memberId: z.string().trim().min(1, 'Select a team member.').max(128).regex(/^[a-zA-Z0-9_-]+$/),
  memberName: z.string().trim().min(1).max(100),
  date: z.string().trim().min(1, 'Date is required.').max(32),
  source: z.enum(['shift', 'activity_timer', 'task_timer', 'manual']),
  workMode: z.enum(['office', 'remote', 'hybrid']),
  checkInTime: z.string().trim().max(16),
  checkOutTime: z.string().trim().max(16),
  hours: z.number().finite().min(0, 'Hours cannot be negative.').max(24),
  businessUnit: z.enum(['ADCA', 'SB', 'SBS']),
  functionalTeam: functionalTeamSchema,
  notes: z.string().trim().max(600),
});

export const payrollInputSchema = z.object({
  memberId: z.string().trim().min(1, 'Select an employee.').max(128).regex(/^[a-zA-Z0-9_-]+$/),
  memberName: z.string().trim().min(1).max(100),
  employeeUid: optionalIdSchema,
  month: z.string().trim().regex(/^\d{4}-\d{2}$/, 'Use YYYY-MM month format.'),
  currency: z.enum(['USD', 'INR', 'EUR', 'GBP']),
  baseSalary: z.number().finite().min(0).max(100_000_000),
  workingDays: z.number().finite().min(1).max(31),
  presentDays: z.number().finite().min(0).max(31),
  paidLeaveDays: z.number().finite().min(0).max(31),
  unpaidLeaveDays: z.number().finite().min(0).max(31),
  absentDays: z.number().finite().min(0).max(31),
  overtimeHours: z.number().finite().min(0).max(200),
  allowances: z.number().finite().min(0).max(100_000_000),
  deductions: z.number().finite().min(0).max(100_000_000),
  status: z.enum(['draft', 'processed', 'paid']),
  businessUnit: z.enum(['ADCA', 'SB', 'SBS']),
  functionalTeam: functionalTeamSchema,
  notes: z.string().trim().max(600),
});

export const holidayInputSchema = z.object({
  name: z.string().trim().min(1, 'Holiday name is required.').max(120),
  date: z.string().trim().min(1, 'Date is required.').max(32),
  type: z.enum(['public', 'company', 'optional']),
  businessUnit: z.enum(['ADCA', 'SB', 'SBS']),
  notes: z.string().trim().max(400),
});

export const hrDocumentInputSchema = z.object({
  memberId: z.string().trim().min(1, 'Select an employee.').max(128).regex(/^[a-zA-Z0-9_-]+$/),
  memberName: z.string().trim().min(1).max(100),
  employeeUid: optionalIdSchema,
  title: z.string().trim().min(1, 'Document title is required.').max(140),
  docType: z.enum(['offer_letter', 'contract', 'nda', 'id_proof', 'policy', 'other']),
  fileUrl: z.string().trim().max(500),
  issuedDate: z.string().trim().max(32),
  notes: z.string().trim().max(500),
});
