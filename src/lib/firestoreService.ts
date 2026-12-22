import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  increment,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  updateDoc,
  where,
  type Unsubscribe,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from './firebase';
import {
  calculateOrderTotals,
  getDefaultProbabilityForStage,
  getMatchingWorkflows,
  renderWorkflowTemplate,
  type WorkflowContext,
} from './domain';
import type {
  AgencyMessage,
  AgencyTask,
  ApprovalItem,
  ApprovalStatus,
  Client,
  Expense,
  ExpenseStatus,
  Invoice,
  InvoiceStatus,
  Lead,
  LeadStage,
  MessageChannel,
  Project,
  ProjectStatus,
  SalesOrder,
  SalesOrderStatus,
  TaskStatus,
  TeamMember,
  WorkflowLog,
  WorkflowRule,
  WorkflowTrigger,
} from '../types/crm';

// --- Live Subscriptions (strictly owner-scoped & bounded with limit) ---

export function subscribeCollection<T extends { id: string }>(
  collectionName: string,
  ownerId: string,
  onData: (items: T[]) => void,
  onError?: (err: Error) => void,
  maxDocs = 80
): Unsubscribe {
  const q = query(
    collection(db, collectionName),
    where('ownerId', '==', ownerId),
    limit(maxDocs)
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const rows = snapshot.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<T, 'id'>) }) as T);
      onData(rows);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, collectionName);
      } catch (wrapped) {
        onError?.(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );
}

// --- Workflow Automation Execution ---

export async function runMatchingWorkflows(params: {
  ownerId: string;
  authorName: string;
  authorEmail: string;
  workflows: WorkflowRule[];
  trigger: WorkflowTrigger;
  context: WorkflowContext;
  linkedLeadId?: string;
  linkedOrderId?: string;
}): Promise<number> {
  const matching = getMatchingWorkflows(params.workflows, params.trigger, params.context);
  if (matching.length === 0) return 0;

  let executedCount = 0;
  for (const rule of matching) {
    const renderedTitle = renderWorkflowTemplate(rule.actionTitle, params.context).slice(0, 180);
    const renderedBody = renderWorkflowTemplate(rule.actionTemplate || rule.name, params.context).slice(0, 1200);
    const todayIso = new Date().toISOString().slice(0, 10);

    if (rule.actionType === 'create_task' || rule.actionType === 'flag_priority') {
      try {
        await addDoc(collection(db, 'tasks'), {
          title: renderedTitle || rule.name,
          description: renderedBody,
          dueDate: todayIso,
          priority: rule.actionType === 'flag_priority' ? 'high' : 'medium',
          status: 'todo',
          linkedLeadId: params.linkedLeadId || '',
          linkedOrderId: params.linkedOrderId || '',
          category: 'Automation',
          ownerId: params.ownerId,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, 'tasks');
      }
    } else if (rule.actionType === 'log_message') {
      try {
        await addDoc(collection(db, 'messages'), {
          channel: 'automation',
          body: `${renderedTitle}: ${renderedBody}`.slice(0, 2000),
          authorName: 'Workflow Automation',
          authorEmail: params.authorEmail,
          linkedLeadId: params.linkedLeadId || '',
          linkedOrderId: params.linkedOrderId || '',
          ownerId: params.ownerId,
          createdAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, 'messages');
      }
    }

    try {
      await addDoc(collection(db, 'workflowLogs'), {
        workflowId: rule.id,
        workflowName: rule.name,
        triggerEvent: params.trigger,
        targetTitle: params.context.title.slice(0, 180),
        actionSummary: `${rule.actionType.replace('_', ' ')}: ${renderedTitle}`.slice(0, 300),
        status: 'executed',
        ownerId: params.ownerId,
        createdAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'workflowLogs');
    }

    try {
      await updateDoc(doc(db, 'workflows', rule.id), {
        runCount: increment(1),
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `workflows/${rule.id}`);
    }

    executedCount += 1;
  }

  return executedCount;
}

// --- CRM Leads ---

export async function createLead(
  ownerId: string,
  data: Omit<Lead, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>
): Promise<string> {
  try {
    const ref = await addDoc(collection(db, 'leads'), {
      ...data,
      ownerId,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return ref.id;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, 'leads');
  }
}

export async function updateLead(
  leadId: string,
  data: Partial<Omit<Lead, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>>
): Promise<void> {
  try {
    await updateDoc(doc(db, 'leads', leadId), {
      ...data,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `leads/${leadId}`);
  }
}

export async function moveLeadStage(leadId: string, stage: LeadStage): Promise<void> {
  await updateLead(leadId, {
    stage,
    probability: getDefaultProbabilityForStage(stage),
  });
}

export async function deleteLead(leadId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'leads', leadId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `leads/${leadId}`);
  }
}

// --- Sales Orders / Quotations ---

export async function createSalesOrder(
  ownerId: string,
  data: Pick<
    SalesOrder,
    'orderNumber' | 'leadId' | 'clientName' | 'clientEmail' | 'currency' | 'discountPercent' | 'taxPercent' | 'lineItems' | 'validUntil' | 'notes'
  >
): Promise<string> {
  const totals = calculateOrderTotals(data.lineItems, data.discountPercent, data.taxPercent);
  try {
    const ref = await addDoc(collection(db, 'salesOrders'), {
      ...data,
      status: 'draft',
      subtotal: totals.subtotal,
      total: totals.total,
      driveFileId: '',
      ownerId,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return ref.id;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, 'salesOrders');
  }
}

export async function updateSalesOrderStatus(orderId: string, status: SalesOrderStatus): Promise<void> {
  try {
    await updateDoc(doc(db, 'salesOrders', orderId), {
      status,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `salesOrders/${orderId}`);
  }
}

export async function attachDriveFileToOrder(orderId: string, driveFileId: string): Promise<void> {
  try {
    await updateDoc(doc(db, 'salesOrders', orderId), {
      driveFileId,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `salesOrders/${orderId}`);
  }
}

export async function deleteSalesOrder(orderId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'salesOrders', orderId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `salesOrders/${orderId}`);
  }
}

// --- Tasks ---

export async function createTask(
  ownerId: string,
  data: Omit<AgencyTask, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>
): Promise<string> {
  try {
    const ref = await addDoc(collection(db, 'tasks'), {
      ...data,
      ownerId,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return ref.id;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, 'tasks');
  }
}

export async function updateTaskStatus(taskId: string, status: TaskStatus): Promise<void> {
  try {
    await updateDoc(doc(db, 'tasks', taskId), {
      status,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `tasks/${taskId}`);
  }
}

export async function deleteTask(taskId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'tasks', taskId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `tasks/${taskId}`);
  }
}

// --- Workflows ---

export async function createWorkflowRule(
  ownerId: string,
  data: Omit<WorkflowRule, 'id' | 'ownerId' | 'runCount' | 'createdAt' | 'updatedAt'>
): Promise<string> {
  try {
    const ref = await addDoc(collection(db, 'workflows'), {
      ...data,
      runCount: 0,
      ownerId,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return ref.id;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, 'workflows');
  }
}

export async function toggleWorkflowRule(workflowId: string, enabled: boolean): Promise<void> {
  try {
    await updateDoc(doc(db, 'workflows', workflowId), {
      enabled,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `workflows/${workflowId}`);
  }
}

export async function deleteWorkflowRule(workflowId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'workflows', workflowId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `workflows/${workflowId}`);
  }
}

// --- Internal Agency Messages ---

export async function postAgencyMessage(
  ownerId: string,
  data: {
    channel: MessageChannel;
    body: string;
    authorName: string;
    authorEmail: string;
    linkedLeadId?: string;
    linkedOrderId?: string;
  }
): Promise<string> {
  try {
    const ref = await addDoc(collection(db, 'messages'), {
      channel: data.channel,
      body: data.body.slice(0, 2000),
      authorName: data.authorName.slice(0, 100),
      authorEmail: data.authorEmail.slice(0, 160),
      linkedLeadId: data.linkedLeadId || '',
      linkedOrderId: data.linkedOrderId || '',
      ownerId,
      createdAt: serverTimestamp(),
    });
    return ref.id;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, 'messages');
  }
}

// --- Clients ---

export async function createClient(
  ownerId: string,
  data: Omit<Client, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>
): Promise<string> {
  try {
    const ref = await addDoc(collection(db, 'clients'), {
      ...data,
      ownerId,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return ref.id;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, 'clients');
  }
}

export async function updateClient(
  clientId: string,
  data: Omit<Client, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>
): Promise<void> {
  try {
    await updateDoc(doc(db, 'clients', clientId), {
      ...data,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `clients/${clientId}`);
  }
}

export async function deleteClient(clientId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'clients', clientId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `clients/${clientId}`);
  }
}

// --- Projects ---

export async function createProject(
  ownerId: string,
  data: Omit<Project, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>
): Promise<string> {
  try {
    const ref = await addDoc(collection(db, 'projects'), {
      ...data,
      ownerId,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return ref.id;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, 'projects');
  }
}

export async function updateProject(
  projectId: string,
  data: Omit<Project, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>
): Promise<void> {
  try {
    await updateDoc(doc(db, 'projects', projectId), {
      ...data,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `projects/${projectId}`);
  }
}

export async function updateProjectStatus(projectId: string, status: ProjectStatus): Promise<void> {
  try {
    await updateDoc(doc(db, 'projects', projectId), {
      status,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `projects/${projectId}`);
  }
}

export async function deleteProject(projectId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'projects', projectId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `projects/${projectId}`);
  }
}

// --- Invoices ---

export async function createInvoice(
  ownerId: string,
  data: Omit<Invoice, 'id' | 'ownerId' | 'driveFileId' | 'createdAt' | 'updatedAt'>
): Promise<string> {
  try {
    const ref = await addDoc(collection(db, 'invoices'), {
      ...data,
      driveFileId: '',
      ownerId,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return ref.id;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, 'invoices');
  }
}

export async function updateInvoiceStatus(invoiceId: string, status: InvoiceStatus): Promise<void> {
  try {
    await updateDoc(doc(db, 'invoices', invoiceId), {
      status,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `invoices/${invoiceId}`);
  }
}

export async function recordInvoicePayment(
  invoiceId: string,
  amountPaid: number,
  status: InvoiceStatus
): Promise<void> {
  try {
    await updateDoc(doc(db, 'invoices', invoiceId), {
      amountPaid,
      status,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `invoices/${invoiceId}`);
  }
}

export async function attachDriveFileToInvoice(invoiceId: string, driveFileId: string): Promise<void> {
  try {
    await updateDoc(doc(db, 'invoices', invoiceId), {
      driveFileId,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `invoices/${invoiceId}`);
  }
}

export async function deleteInvoice(invoiceId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'invoices', invoiceId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `invoices/${invoiceId}`);
  }
}

// --- Expenses ---

export async function createExpense(
  ownerId: string,
  data: Omit<Expense, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>
): Promise<string> {
  try {
    const ref = await addDoc(collection(db, 'expenses'), {
      ...data,
      ownerId,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return ref.id;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, 'expenses');
  }
}

export async function updateExpense(
  expenseId: string,
  data: Omit<Expense, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>
): Promise<void> {
  try {
    await updateDoc(doc(db, 'expenses', expenseId), {
      ...data,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `expenses/${expenseId}`);
  }
}

export async function updateExpenseStatus(expenseId: string, status: ExpenseStatus): Promise<void> {
  try {
    await updateDoc(doc(db, 'expenses', expenseId), {
      status,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `expenses/${expenseId}`);
  }
}

export async function deleteExpense(expenseId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'expenses', expenseId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `expenses/${expenseId}`);
  }
}

// --- Team Members ---

export async function createTeamMember(
  ownerId: string,
  data: Omit<TeamMember, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>
): Promise<string> {
  try {
    const ref = await addDoc(collection(db, 'teamMembers'), {
      ...data,
      ownerId,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return ref.id;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, 'teamMembers');
  }
}

export async function updateTeamMember(
  memberId: string,
  data: Omit<TeamMember, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>
): Promise<void> {
  try {
    await updateDoc(doc(db, 'teamMembers', memberId), {
      ...data,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `teamMembers/${memberId}`);
  }
}

export async function toggleTeamMemberActive(memberId: string, active: boolean): Promise<void> {
  try {
    await updateDoc(doc(db, 'teamMembers', memberId), {
      active,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `teamMembers/${memberId}`);
  }
}

export async function deleteTeamMember(memberId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'teamMembers', memberId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `teamMembers/${memberId}`);
  }
}

// --- Approvals ---

export async function createApproval(
  ownerId: string,
  data: Omit<ApprovalItem, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>
): Promise<string> {
  try {
    const ref = await addDoc(collection(db, 'approvals'), {
      ...data,
      ownerId,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return ref.id;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, 'approvals');
  }
}

export async function updateApproval(
  approvalId: string,
  data: Omit<ApprovalItem, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>
): Promise<void> {
  try {
    await updateDoc(doc(db, 'approvals', approvalId), {
      ...data,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `approvals/${approvalId}`);
  }
}

export async function updateApprovalStatus(
  approvalId: string,
  status: ApprovalStatus
): Promise<void> {
  try {
    await updateDoc(doc(db, 'approvals', approvalId), {
      status,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `approvals/${approvalId}`);
  }
}

export async function deleteApproval(approvalId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'approvals', approvalId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `approvals/${approvalId}`);
  }
}

export type { WorkflowLog, AgencyMessage };
