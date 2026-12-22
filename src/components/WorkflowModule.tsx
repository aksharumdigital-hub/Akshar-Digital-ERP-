import { useState, type FormEvent } from 'react';
import { Plus, Trash2, Workflow, X } from 'lucide-react';
import { TRIGGER_LABELS } from '../lib/domain';
import { workflowInputSchema } from '../lib/validation';
import type {
  WorkflowActionType,
  WorkflowConditionField,
  WorkflowConditionOperator,
  WorkflowLog,
  WorkflowRule,
  WorkflowTrigger,
} from '../types/crm';

interface WorkflowModuleProps {
  workflows: WorkflowRule[];
  logs: WorkflowLog[];
  onCreateWorkflow: (
    data: Omit<WorkflowRule, 'id' | 'ownerId' | 'runCount' | 'createdAt' | 'updatedAt'>
  ) => Promise<void>;
  onToggleWorkflow: (workflow: WorkflowRule) => Promise<void>;
  onDeleteWorkflow: (workflow: WorkflowRule) => void;
  onInstallStarters: () => Promise<void>;
}

const ACTION_LABELS: Record<WorkflowActionType, string> = {
  create_task: 'Create My Day task',
  log_message: 'Log automation chatter',
  flag_priority: 'Create high-priority task',
};

export function WorkflowModule({
  workflows,
  logs,
  onCreateWorkflow,
  onToggleWorkflow,
  onDeleteWorkflow,
  onInstallStarters,
}: WorkflowModuleProps) {
  const [showModal, setShowModal] = useState(false);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [triggerEvent, setTriggerEvent] = useState<WorkflowTrigger>('lead_created');
  const [conditionField, setConditionField] = useState<WorkflowConditionField>('none');
  const [conditionOperator, setConditionOperator] = useState<WorkflowConditionOperator>('always');
  const [conditionValue, setConditionValue] = useState('');
  const [actionType, setActionType] = useState<WorkflowActionType>('create_task');
  const [actionTitle, setActionTitle] = useState('Follow up with {{company}}');
  const [actionTemplate, setActionTemplate] = useState('Review {{title}} ({{stage}}) and plan the next creative step.');
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [installing, setInstalling] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);
    const parsed = workflowInputSchema.safeParse({
      name,
      description,
      triggerEvent,
      conditionField,
      conditionOperator: conditionField === 'none' ? 'always' : conditionOperator,
      conditionValue: conditionField === 'none' ? '' : conditionValue,
      actionType,
      actionTitle,
      actionTemplate,
      enabled: true,
    });
    if (!parsed.success) {
      setFormError(parsed.error.issues[0]?.message || 'Check workflow fields.');
      return;
    }

    setSaving(true);
    try {
      await onCreateWorkflow(parsed.data);
      setShowModal(false);
      setName('');
      setDescription('');
      setConditionField('none');
      setConditionOperator('always');
      setConditionValue('');
    } finally {
      setSaving(false);
    }
  };

  const handleInstall = async () => {
    setInstalling(true);
    try {
      await onInstallStarters();
    } finally {
      setInstalling(false);
    }
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight text-[#0A0A0A]">
            Workflow Automation
          </h1>
          <p className="mt-1 text-sm text-[#687080] tabular-nums">
            {workflows.filter((w) => w.enabled).length} active rules · {logs.length} recorded runs
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          {workflows.length === 0 && (
            <button
              type="button"
              disabled={installing}
              onClick={() => void handleInstall()}
              className="px-4 py-2 text-sm font-medium text-[#0A0A0A] bg-white border border-[#D0D5DD] hover:bg-[#F7F7F5] rounded-md transition-colors whitespace-nowrap disabled:opacity-60"
            >
              {installing ? 'Adding...' : 'Add starter rules'}
            </button>
          )}
          <button
            type="button"
            onClick={() => setShowModal(true)}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-[#0A0A0A] hover:bg-[#222222] rounded-md transition-colors whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            New workflow rule
          </button>
        </div>
      </div>

      {/* Rules list */}
      {workflows.length === 0 ? (
        <div className="bg-white border border-[#E5E5E2] rounded-lg py-14 px-6 text-center">
          <Workflow className="w-6 h-6 text-[#687080] mx-auto" aria-hidden="true" />
          <h2 className="mt-3 text-base font-semibold text-[#0A0A0A]">Automate agency follow-ups</h2>
          <p className="mt-1.5 text-sm text-[#687080] max-w-md mx-auto">
            Create trigger-condition-action rules that automatically queue My Day tasks or post chatter updates when deals move, quotes are confirmed, or meetings are booked.
          </p>
          <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => setShowModal(true)}
              className="px-4 py-2 text-sm font-medium text-white bg-[#0A0A0A] hover:bg-[#222222] rounded-md"
            >
              Create rule
            </button>
            <button
              type="button"
              disabled={installing}
              onClick={() => void handleInstall()}
              className="px-4 py-2 text-sm font-medium text-[#0A0A0A] border border-[#D0D5DD] hover:bg-[#F7F7F5] rounded-md disabled:opacity-60"
            >
              {installing ? 'Installing...' : 'Add 3 starter rules'}
            </button>
          </div>
        </div>
      ) : (
        <section className="bg-white border border-[#E5E5E2] rounded-lg divide-y divide-[#E5E5E2]">
          {workflows.map((rule) => (
            <article key={rule.id} className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="min-w-0 space-y-1">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                  <h2 className="text-sm font-semibold text-[#0A0A0A]">{rule.name}</h2>
                  <span className={`text-xs font-medium ${rule.enabled ? 'text-[#16A34A]' : 'text-[#687080]'}`}>
                    {rule.enabled ? 'Active' : 'Paused'}
                  </span>
                </div>
                {rule.description && (
                  <p className="text-sm text-[#525866]">{rule.description}</p>
                )}
                <p className="text-xs text-[#687080] tabular-nums">
                  When {TRIGGER_LABELS[rule.triggerEvent]}
                  {rule.conditionField !== 'none' && rule.conditionOperator !== 'always'
                    ? ` if ${rule.conditionField} ${rule.conditionOperator} ${rule.conditionValue}`
                    : ''}
                  {' → '}
                  {ACTION_LABELS[rule.actionType]}
                  {' · '}
                  {rule.runCount} run{rule.runCount === 1 ? '' : 's'}
                </p>
              </div>
              <div className="flex items-center gap-3 shrink-0">
                <button
                  type="button"
                  role="switch"
                  aria-checked={rule.enabled}
                  aria-label={`Toggle workflow ${rule.name}`}
                  onClick={() => void onToggleWorkflow(rule)}
                  className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${
                    rule.enabled ? 'bg-[#0A0A0A]' : 'bg-[#D4D4CF]'
                  }`}
                >
                  <span
                    className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                      rule.enabled ? 'translate-x-6' : 'translate-x-1'
                    }`}
                  />
                </button>
                <button
                  type="button"
                  onClick={() => onDeleteWorkflow(rule)}
                  aria-label={`Delete workflow ${rule.name}`}
                  className="p-1.5 text-[#687080] hover:text-[#DC2626] rounded"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </article>
          ))}
        </section>
      )}

      {/* Execution History */}
      <section className="bg-white border border-[#E5E5E2] rounded-lg overflow-hidden">
        <div className="px-5 py-4 border-b border-[#E5E5E2]">
          <h2 className="text-base font-semibold text-[#0A0A0A]">Execution log</h2>
          <p className="text-xs text-[#687080] mt-0.5">Recent automated actions triggered inside your CRM</p>
        </div>
        {logs.length === 0 ? (
          <p className="px-5 py-10 text-sm text-[#687080] text-center">
            No workflow runs recorded yet. Actions execute automatically as CRM and Sales events occur.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[680px]">
              <thead>
                <tr className="border-b border-[#E5E5E2] text-xs font-medium text-[#687080]">
                  <th className="py-2.5 px-5">Rule</th>
                  <th className="py-2.5 px-5">Trigger</th>
                  <th className="py-2.5 px-5">Target</th>
                  <th className="py-2.5 px-5">Action taken</th>
                  <th className="py-2.5 px-5">Result</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5E5E2] text-sm">
                {logs.map((log) => (
                  <tr key={log.id}>
                    <td className="py-3 px-5 font-medium text-[#0A0A0A]">{log.workflowName}</td>
                    <td className="py-3 px-5 text-[#525866]">{log.triggerEvent.replaceAll('_', ' ')}</td>
                    <td className="py-3 px-5 text-[#525866]">{log.targetTitle}</td>
                    <td className="py-3 px-5 text-[#525866]">{log.actionSummary}</td>
                    <td className="py-3 px-5 text-xs font-medium text-[#16A34A]">
                      {log.status.charAt(0).toUpperCase() + log.status.slice(1)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* New Workflow Rule Modal */}
      {showModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#14161A]/45 px-4 py-6"
          role="dialog"
          aria-modal="true"
          aria-labelledby="wf-modal-title"
        >
          <div className="w-full max-w-lg max-h-full overflow-y-auto bg-white border border-[#E5E5E2] rounded-lg p-6">
            <div className="flex items-center justify-between pb-4 border-b border-[#E5E5E2]">
              <h2 id="wf-modal-title" className="text-base font-semibold text-[#0A0A0A]">
                New workflow rule
              </h2>
              <button
                type="button"
                onClick={() => setShowModal(false)}
                aria-label="Close workflow modal"
                className="p-1 text-[#687080] hover:text-[#0A0A0A]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={(e) => void handleSubmit(e)} className="mt-5 space-y-4">
              <div>
                <label htmlFor="wf-name" className="block text-xs font-medium text-[#525866] mb-1">
                  Rule name *
                </label>
                <input
                  id="wf-name"
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="High-value discovery follow-up"
                  className="w-full px-3 py-2 text-sm border border-[#D0D5DD] rounded-md"
                />
              </div>
              <div>
                <label htmlFor="wf-desc" className="block text-xs font-medium text-[#525866] mb-1">
                  Description
                </label>
                <input
                  id="wf-desc"
                  type="text"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="What this automation handles"
                  className="w-full px-3 py-2 text-sm border border-[#D0D5DD] rounded-md"
                />
              </div>
              <div>
                <label htmlFor="wf-trigger" className="block text-xs font-medium text-[#525866] mb-1">
                  Trigger event
                </label>
                <select
                  id="wf-trigger"
                  value={triggerEvent}
                  onChange={(e) => setTriggerEvent(e.target.value as WorkflowTrigger)}
                  className="w-full px-3 py-2 text-sm bg-white border border-[#D0D5DD] rounded-md"
                >
                  {(Object.keys(TRIGGER_LABELS) as WorkflowTrigger[]).map((key) => (
                    <option key={key} value={key}>
                      {TRIGGER_LABELS[key]}
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label htmlFor="wf-cfield" className="block text-xs font-medium text-[#525866] mb-1">
                    Condition field
                  </label>
                  <select
                    id="wf-cfield"
                    value={conditionField}
                    onChange={(e) => {
                      const next = e.target.value as WorkflowConditionField;
                      setConditionField(next);
                      setConditionOperator(next === 'none' ? 'always' : next === 'stage' || next === 'source' ? 'equals' : 'gte');
                    }}
                    className="w-full px-2.5 py-2 text-sm bg-white border border-[#D0D5DD] rounded-md"
                  >
                    <option value="none">Always run</option>
                    <option value="expectedRevenue">Expected revenue</option>
                    <option value="stage">Deal stage</option>
                    <option value="source">Lead source</option>
                    <option value="total">Order total</option>
                  </select>
                </div>
                {conditionField !== 'none' && (
                  <>
                    <div>
                      <label htmlFor="wf-cop" className="block text-xs font-medium text-[#525866] mb-1">
                        Operator
                      </label>
                      <select
                        id="wf-cop"
                        value={conditionOperator}
                        onChange={(e) => setConditionOperator(e.target.value as WorkflowConditionOperator)}
                        className="w-full px-2.5 py-2 text-sm bg-white border border-[#D0D5DD] rounded-md"
                      >
                        <option value="gte">&gt;=</option>
                        <option value="lte">&lt;=</option>
                        <option value="equals">Equals</option>
                      </select>
                    </div>
                    <div>
                      <label htmlFor="wf-cval" className="block text-xs font-medium text-[#525866] mb-1">
                        Value
                      </label>
                      <input
                        id="wf-cval"
                        type="text"
                        value={conditionValue}
                        onChange={(e) => setConditionValue(e.target.value)}
                        placeholder={conditionField === 'stage' ? 'proposal' : '15000'}
                        className="w-full px-2.5 py-2 text-sm border border-[#D0D5DD] rounded-md"
                      />
                    </div>
                  </>
                )}
              </div>

              <div>
                <label htmlFor="wf-action" className="block text-xs font-medium text-[#525866] mb-1">
                  Action
                </label>
                <select
                  id="wf-action"
                  value={actionType}
                  onChange={(e) => setActionType(e.target.value as WorkflowActionType)}
                  className="w-full px-3 py-2 text-sm bg-white border border-[#D0D5DD] rounded-md"
                >
                  {(Object.keys(ACTION_LABELS) as WorkflowActionType[]).map((key) => (
                    <option key={key} value={key}>
                      {ACTION_LABELS[key]}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="wf-atitle" className="block text-xs font-medium text-[#525866] mb-1">
                  Action title (supports {'{{company}}'}, {'{{title}}'}, {'{{stage}}'})
                </label>
                <input
                  id="wf-atitle"
                  type="text"
                  required
                  value={actionTitle}
                  onChange={(e) => setActionTitle(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-[#D0D5DD] rounded-md"
                />
              </div>
              <div>
                <label htmlFor="wf-atmpl" className="block text-xs font-medium text-[#525866] mb-1">
                  Message / note template
                </label>
                <textarea
                  id="wf-atmpl"
                  rows={2}
                  value={actionTemplate}
                  onChange={(e) => setActionTemplate(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-[#D0D5DD] rounded-md"
                />
              </div>

              {formError && <p className="text-xs text-[#DC2626]">{formError}</p>}

              <div className="pt-3 border-t border-[#E5E5E2] flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="px-4 py-2 text-sm font-medium text-[#0A0A0A] border border-[#D0D5DD] rounded-md hover:bg-[#F7F7F5]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-4 py-2 text-sm font-medium text-white bg-[#0A0A0A] hover:bg-[#222222] rounded-md disabled:opacity-60"
                >
                  {saving ? 'Saving...' : 'Save rule'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
