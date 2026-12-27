import { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  Briefcase,
  Building2,
  CheckSquare,
  ClipboardCheck,
  FileText,
  ListTodo,
  Network,
  Receipt,
  Search,
  UserCog,
  Users,
  X,
} from 'lucide-react';
import {
  buildEntityRelationships,
  type EntityKind,
  type EntityLink,
  type EntityTargetSection,
  type WorkspaceEntityDataset,
} from '../lib/relationships';
import { computeInventoryStatus } from '../lib/effezientDomain';
import type {
  AmcContract,
  FieldVisit,
  InventoryItem,
  SalesOrder,
  ServiceTicket,
} from '../types/crm';

interface RelationshipsModuleProps {
  dataset: WorkspaceEntityDataset;
  onNavigateToSection: (section: EntityTargetSection, focusLeadId?: string) => void;
  fieldVisits?: FieldVisit[];
  serviceTickets?: ServiceTicket[];
  amcContracts?: AmcContract[];
  salesOrders?: SalesOrder[];
  inventoryItems?: InventoryItem[];
  onOpenOpsModule?: (section: 'field-sales' | 'field-service' | 'orders') => void;
}

const EXPLORER_KINDS: {
  id: EntityKind;
  label: string;
  icon: typeof Building2;
}[] = [
  { id: 'client', label: 'Clients', icon: Building2 },
  { id: 'lead', label: 'Leads & Deals', icon: Users },
  { id: 'project', label: 'Projects', icon: Briefcase },
  { id: 'task', label: 'Tasks', icon: ListTodo },
  { id: 'member', label: 'Team Members', icon: UserCog },
  { id: 'invoice', label: 'Invoices', icon: FileText },
  { id: 'expense', label: 'Expenses', icon: Receipt },
  { id: 'approval', label: 'Approvals', icon: ClipboardCheck },
  { id: 'activity', label: 'Activities', icon: CheckSquare },
];

const KIND_LABELS: Record<EntityKind, string> = {
  client: 'Clients',
  lead: 'Leads & Deals',
  project: 'Projects',
  task: 'Tasks',
  activity: 'Activities',
  invoice: 'Invoices',
  expense: 'Expenses',
  member: 'Team Members',
  timesheet: 'Timesheets',
  approval: 'Approvals',
  leave: 'Leave Requests',
  payroll: 'Payroll',
  attendance: 'Attendance',
};

function formatInr(amount: number): string {
  try {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      maximumFractionDigits: 0,
    }).format(amount);
  } catch {
    return `₹${Math.round(amount).toLocaleString('en-IN')}`;
  }
}

export function RelationshipsModule({
  dataset,
  onNavigateToSection,
  fieldVisits = [],
  serviceTickets = [],
  amcContracts = [],
  salesOrders = [],
  inventoryItems = [],
  onOpenOpsModule,
}: RelationshipsModuleProps) {
  const [selectedKind, setSelectedKind] = useState<EntityKind>('client');
  const [search, setSearch] = useState('');
  const [selectedId, setSelectedId] = useState<string>('');

  const graph = useMemo(() => buildEntityRelationships(dataset), [dataset]);

  // If the current kind has zero records on first mount, pick the first populated kind
  useEffect(() => {
    if (graph.nodesByKind[selectedKind].length > 0) return;
    const populated = EXPLORER_KINDS.find((k) => graph.nodesByKind[k.id].length > 0);
    if (populated && populated.id !== selectedKind) {
      setSelectedKind(populated.id);
    }
  }, [graph, selectedKind]);

  const filteredNodes = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = graph.nodesByKind[selectedKind] || [];
    const matched = q
      ? list.filter(
          (node) =>
            node.title.toLowerCase().includes(q) ||
            node.subtitle.toLowerCase().includes(q) ||
            node.meta.toLowerCase().includes(q)
        )
      : list;
    return [...matched].sort((a, b) => b.links.length - a.links.length);
  }, [graph, selectedKind, search]);

  useEffect(() => {
    if (filteredNodes.length === 0) {
      setSelectedId('');
      return;
    }
    if (!filteredNodes.some((n) => n.id === selectedId)) {
      setSelectedId(filteredNodes[0].id);
    }
  }, [filteredNodes, selectedId]);

  const selectedNode = useMemo(() => {
    if (!selectedId) return null;
    return graph.getNode(selectedKind, selectedId);
  }, [graph, selectedKind, selectedId]);

  const groupedLinks = useMemo(() => {
    if (!selectedNode) return [];
    const groups = new Map<EntityKind, EntityLink[]>();
    for (const link of selectedNode.links) {
      const existing = groups.get(link.kind);
      if (existing) {
        existing.push(link);
      } else {
        groups.set(link.kind, [link]);
      }
    }
    return Array.from(groups.entries()).map(([kind, items]) => ({
      kind,
      label: KIND_LABELS[kind] || kind,
      items,
    }));
  }, [selectedNode]);

  const topCoverage = useMemo(() => graph.coverage.slice(0, 4), [graph.coverage]);

  const handlePivotLink = (link: EntityLink) => {
    const hasExplorerTab = EXPLORER_KINDS.some((k) => k.id === link.kind);
    if (hasExplorerTab) {
      setSelectedKind(link.kind);
      setSearch('');
      setSelectedId(link.id);
    } else {
      onNavigateToSection(link.targetSection, link.kind === 'lead' ? link.id : undefined);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-[#E5E5E2] pb-5">
        <div>
          <div className="flex items-center gap-2 text-xs font-mono text-[#687080] uppercase tracking-wider">
            <Network className="w-3.5 h-3.5 text-[#0A0A0A]" aria-hidden="true" />
            <span>Entity Relationship Map</span>
          </div>
          <h1 className="mt-1 font-display text-2xl sm:text-3xl font-semibold tracking-tight text-[#0A0A0A]">
            Data Hub
          </h1>
          <p className="mt-1 text-sm text-[#687080] tabular-nums">
            {graph.totalEntities} records connected by {graph.totalLinks} live relationships across modules
          </p>
        </div>
      </div>

      {/* Link Coverage Strip (hairline architectural grid, zero extra reads) */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-px bg-[#E5E5E2] border border-[#E5E5E2] rounded-xl overflow-hidden">
        {topCoverage.map((item) => (
          <div key={item.key} className="bg-white px-4 py-3.5 space-y-1">
            <p className="text-[11px] font-medium text-[#687080]">{item.label}</p>
            <div className="flex items-baseline justify-between gap-2 tabular-nums">
              <span className="font-display text-2xl font-semibold text-[#0A0A0A]">
                {item.totalCount > 0 ? `${item.percent}%` : '—'}
              </span>
              <span className="text-xs font-mono text-[#687080]">
                {item.linkedCount}/{item.totalCount}
              </span>
            </div>
            <div className="h-1 w-full bg-[#EFEFEB] rounded-full overflow-hidden">
              <div
                className="h-full bg-[#0A0A0A] transition-all duration-300"
                style={{ width: `${item.totalCount > 0 ? item.percent : 0}%` }}
              />
            </div>
          </div>
        ))}
      </div>

      {/* Entity Type Switcher */}
      <div className="flex flex-wrap items-center gap-1.5" role="tablist" aria-label="Entity type">
        {EXPLORER_KINDS.map((kind) => {
          const Icon = kind.icon;
          const count = graph.nodesByKind[kind.id].length;
          const active = selectedKind === kind.id;
          return (
            <button
              key={kind.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => {
                setSelectedKind(kind.id);
                setSearch('');
              }}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors min-h-[34px] ${
                active
                  ? 'bg-[#0A0A0A] text-[#FECD04]'
                  : 'bg-white text-[#525866] border border-[#E5E5E2] hover:text-[#0A0A0A] hover:border-[#0A0A0A]'
              }`}
            >
              <Icon className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{kind.label}</span>
              <span className="font-mono text-[10px] opacity-75 tabular-nums">{count}</span>
            </button>
          );
        })}
      </div>

      {/* Split Master-Detail Explorer */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left List */}
        <section className="lg:col-span-5 bg-white border border-[#E5E5E2] rounded-xl overflow-hidden">
          <div className="p-3 border-b border-[#E5E5E2]">
            <div className="relative">
              <Search
                className="w-4 h-4 text-[#687080] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={`Search ${KIND_LABELS[selectedKind].toLowerCase()}...`}
                aria-label="Search entities"
                className="w-full pl-9 pr-8 py-2 text-xs bg-[#F7F7F5] border border-[#E5E5E2] rounded-lg focus:outline-none focus:bg-white focus:border-[#0A0A0A]"
              />
              {search && (
                <button
                  type="button"
                  onClick={() => setSearch('')}
                  aria-label="Clear search"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#687080] hover:text-[#0A0A0A]"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>

          <div className="max-h-[540px] overflow-y-auto divide-y divide-[#E5E5E2]">
            {filteredNodes.length === 0 ? (
              <div className="px-5 py-12 text-center">
                <p className="text-sm font-medium text-[#0A0A0A]">No records found</p>
                <p className="mt-1 text-xs text-[#687080]">
                  Add a record in {KIND_LABELS[selectedKind]} to see its cross-module links here.
                </p>
              </div>
            ) : (
              filteredNodes.map((node) => {
                const active = node.id === selectedId;
                return (
                  <button
                    key={node.id}
                    type="button"
                    onClick={() => setSelectedId(node.id)}
                    className={`w-full text-left px-4 py-3.5 transition-colors flex items-start justify-between gap-3 ${
                      active ? 'bg-[#0A0A0A] text-white' : 'bg-white hover:bg-[#F7F7F5] text-[#0A0A0A]'
                    }`}
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-semibold truncate">{node.title}</p>
                      <p
                        className={`text-xs truncate mt-0.5 ${
                          active ? 'text-[#D4D4D4]' : 'text-[#687080]'
                        }`}
                      >
                        {node.subtitle}
                        {node.meta ? ` · ${node.meta}` : ''}
                      </p>
                    </div>
                    <span
                      className={`font-mono text-[11px] font-semibold shrink-0 tabular-nums ${
                        active ? 'text-[#FECD04]' : 'text-[#687080]'
                      }`}
                    >
                      {node.links.length} link{node.links.length === 1 ? '' : 's'}
                    </span>
                  </button>
                );
              })
            )}
          </div>
        </section>

        {/* Right 360° Connected Entity Panel */}
        <section className="lg:col-span-7 bg-white border border-[#E5E5E2] rounded-xl overflow-hidden">
          {!selectedNode ? (
            <div className="px-6 py-20 text-center">
              <Network className="w-6 h-6 text-[#A3A3A3] mx-auto mb-2" />
              <p className="text-sm font-medium text-[#0A0A0A]">Select any record to inspect links</p>
              <p className="text-xs text-[#687080] mt-1">
                Every connected lead, project, task, invoice, expense, and employee appears together.
              </p>
            </div>
          ) : (
            <div>
              {/* Entity Header */}
              <div className="px-5 sm:px-6 py-5 border-b border-[#E5E5E2] flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                <div className="min-w-0">
                  <p className="text-[11px] font-mono uppercase tracking-wider text-[#687080]">
                    {KIND_LABELS[selectedNode.kind]}
                    {selectedNode.meta ? ` · ${selectedNode.meta}` : ''}
                  </p>
                  <h2 className="mt-1 font-display text-xl font-semibold text-[#0A0A0A] break-words">
                    {selectedNode.title}
                  </h2>
                  <p className="text-sm text-[#525866] mt-0.5">{selectedNode.subtitle}</p>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    onNavigateToSection(
                      selectedNode.targetSection,
                      selectedNode.kind === 'lead' ? selectedNode.id : undefined
                    )
                  }
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-[#0A0A0A] text-[#FECD04] hover:bg-[#222222] rounded-lg shrink-0 self-start"
                >
                  Open module
                  <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              </div>

              {/* Rollup Metrics */}
              {selectedNode.stats.length > 0 && (
                <div className="grid grid-cols-3 divide-x divide-[#E5E5E2] border-b border-[#E5E5E2] bg-[#FAF9F6]">
                  {selectedNode.stats.map((stat) => (
                    <div key={stat.label} className="px-4 sm:px-6 py-3">
                      <p className="text-[11px] text-[#687080]">{stat.label}</p>
                      <p className="mt-0.5 text-sm sm:text-base font-semibold text-[#0A0A0A] tabular-nums capitalize truncate">
                        {stat.value}
                      </p>
                    </div>
                  ))}
                </div>
              )}

              {/* Grouped Connected Entities */}
              <div className="divide-y divide-[#E5E5E2]">
                {groupedLinks.length === 0 ? (
                  <div className="px-6 py-14 text-center">
                    <p className="text-sm font-medium text-[#0A0A0A]">No linked records yet</p>
                    <p className="mt-1 text-xs text-[#687080]">
                      Link this record to a client, lead, project, or team member to connect modules.
                    </p>
                  </div>
                ) : (
                  groupedLinks.map((group) => (
                    <div key={group.kind} className="px-5 sm:px-6 py-4 space-y-2.5">
                      <div className="flex items-center justify-between">
                        <h3 className="text-xs font-mono font-semibold uppercase tracking-wider text-[#525866]">
                          {group.label}
                        </h3>
                        <span className="text-[11px] font-mono text-[#687080] tabular-nums">
                          {group.items.length}
                        </span>
                      </div>

                      <div className="divide-y divide-[#F0F0EC]">
                        {group.items.slice(0, 8).map((link) => (
                          <div
                            key={`${link.kind}:${link.id}:${link.relation}`}
                            className="py-2.5 flex items-center justify-between gap-3"
                          >
                            <button
                              type="button"
                              onClick={() => handlePivotLink(link)}
                              className="text-left min-w-0 flex-1 group"
                            >
                              <p className="text-sm font-medium text-[#0A0A0A] group-hover:underline truncate">
                                {link.label}
                              </p>
                              <p className="text-xs text-[#687080] truncate">
                                {link.relation}
                                {link.subtitle ? ` · ${link.subtitle}` : ''}
                                {link.status ? ` · ${link.status.replace(/_/g, ' ')}` : ''}
                              </p>
                            </button>
                            <div className="flex items-center gap-3 shrink-0">
                              {typeof link.amount === 'number' && link.amount > 0 && (
                                <span className="text-xs font-mono font-semibold text-[#0A0A0A] tabular-nums">
                                  {formatInr(link.amount)}
                                </span>
                              )}
                              <button
                                type="button"
                                onClick={() =>
                                  onNavigateToSection(
                                    link.targetSection,
                                    link.kind === 'lead' ? link.id : undefined
                                  )
                                }
                                title={`Open in ${group.label}`}
                                className="p-1.5 text-[#687080] hover:text-[#0A0A0A] hover:bg-[#F7F7F5] rounded-md transition-colors"
                              >
                                <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                              </button>
                            </div>
                          </div>
                        ))}
                        {group.items.length > 8 && (
                          <p className="pt-2 text-xs text-[#687080] tabular-nums">
                            + {group.items.length - 8} more connected records
                          </p>
                        )}
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}
        </section>
      </div>

      {/* Connected Field Sales, Service & Orders Overview */}
      {(fieldVisits.length > 0 || serviceTickets.length > 0 || amcContracts.length > 0 || salesOrders.length > 0 || inventoryItems.length > 0) && (
        <section className="bg-white border border-[#E5E5E2] rounded-xl p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold text-[#0A0A0A]">
                Connected Field, Service &amp; Orders
              </h2>
              <p className="text-xs text-[#687080]">
                {selectedNode
                  ? `Showing operational records linked to "${selectedNode.title}" alongside workspace totals.`
                  : 'Workspace-wide operational links across Field Sales, Field Service, and Orders.'}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
            <div className="border border-[#E5E5E2] rounded-lg p-4 space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-[#0A0A0A]">Field Sales Visits</span>
                {onOpenOpsModule && (
                  <button
                    type="button"
                    onClick={() => onOpenOpsModule('field-sales')}
                    className="inline-flex items-center gap-1 font-semibold text-[#8A6D00] hover:text-[#0A0A0A]"
                  >
                    Open <ArrowRight className="w-3 h-3" aria-hidden="true" />
                  </button>
                )}
              </div>
              <p className="font-mono text-2xl font-semibold text-[#0A0A0A] tabular-nums">
                {fieldVisits.length}
              </p>
              {selectedNode && (
                <p className="text-[#525866]">
                  {fieldVisits.filter((v) => v.clientName.toLowerCase() === selectedNode.title.toLowerCase()).length} matched to {selectedNode.title}
                </p>
              )}
            </div>

            <div className="border border-[#E5E5E2] rounded-lg p-4 space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-[#0A0A0A]">Service &amp; AMC</span>
                {onOpenOpsModule && (
                  <button
                    type="button"
                    onClick={() => onOpenOpsModule('field-service')}
                    className="inline-flex items-center gap-1 font-semibold text-[#8A6D00] hover:text-[#0A0A0A]"
                  >
                    Open <ArrowRight className="w-3 h-3" aria-hidden="true" />
                  </button>
                )}
              </div>
              <p className="font-mono text-2xl font-semibold text-[#0A0A0A] tabular-nums">
                {serviceTickets.length} / {amcContracts.length}
              </p>
              <p className="text-[#525866]">
                {serviceTickets.filter((t) => t.status !== 'resolved' && t.status !== 'closed').length} open tickets · {amcContracts.length} AMC contracts
              </p>
            </div>

            <div className="border border-[#E5E5E2] rounded-lg p-4 space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-[#0A0A0A]">Orders &amp; Stock</span>
                {onOpenOpsModule && (
                  <button
                    type="button"
                    onClick={() => onOpenOpsModule('orders')}
                    className="inline-flex items-center gap-1 font-semibold text-[#8A6D00] hover:text-[#0A0A0A]"
                  >
                    Open <ArrowRight className="w-3 h-3" aria-hidden="true" />
                  </button>
                )}
              </div>
              <p className="font-mono text-2xl font-semibold text-[#0A0A0A] tabular-nums">
                {salesOrders.length} orders
              </p>
              <p className="text-[#525866]">
                {inventoryItems.length} SKUs · {inventoryItems.filter((i) => computeInventoryStatus(i) !== 'in_stock').length} low/out of stock
              </p>
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
