import { useEffect, useMemo, useRef, useState } from 'react';
import { AlertTriangle, BarChart3, CheckSquare, Clock, Layers, TrendingUp } from 'lucide-react';
import { formatCurrency } from '../lib/domain';
import { computeProjectHealthBadge } from '../lib/agencyErpInsights';
import { computeProjectProfitability } from '../lib/odooSuite';
import {
  DEFAULT_PROJECT_RATES,
  loadWorkspaceSetting,
  resolveProjectHourlyRate,
  sanitizeProjectRatesConfig,
  saveWorkspaceSetting,
  type ProjectRatesConfig,
} from '../lib/workspaceSettings';
import type { AgencyTask, Project } from '../types/crm';

interface ProjectsOdooExtensionsProps {
  projects: Project[];
  tasks: AgencyTask[];
  currentUserUid?: string;
  onOpenTasksView: () => void;
  onOpenTimesheets: () => void;
}

export function ProjectsOdooExtensions({
  projects,
  tasks,
  currentUserUid = '',
  onOpenTasksView,
  onOpenTimesheets,
}: ProjectsOdooExtensionsProps) {
  const [mode, setMode] = useState<'none' | 'profitability' | 'milestones'>('none');
  const [riskOnly, setRiskOnly] = useState(false);
  const [rates, setRates] = useState<ProjectRatesConfig>(DEFAULT_PROJECT_RATES);
  const ratesLoadedRef = useRef(false);
  const [rateSavedNote, setRateSavedNote] = useState<string | null>(null);
  const todayIso = useMemo(() => new Date().toISOString().slice(0, 10), []);

  useEffect(() => {
    let active = true;
    void loadWorkspaceSetting<Partial<ProjectRatesConfig>>(
      'project_rates',
      DEFAULT_PROJECT_RATES,
      { currentUserUid }
    ).then((loaded) => {
      if (!active) return;
      setRates(sanitizeProjectRatesConfig(loaded));
      ratesLoadedRef.current = true;
    });
    return () => {
      active = false;
    };
  }, [currentUserUid]);

  const persistRates = (next: ProjectRatesConfig) => {
    const clean = sanitizeProjectRatesConfig(next);
    setRates(clean);
    if (!ratesLoadedRef.current || !currentUserUid) return;
    void saveWorkspaceSetting('project_rates', clean, currentUserUid)
      .then(() => {
        setRateSavedNote('Rates saved');
        setTimeout(() => setRateSavedNote(null), 1800);
      })
      .catch(() => {
        setRateSavedNote('Rate sync failed');
      });
  };

  const rows = useMemo(
    () =>
      projects
        .map((project) => {
          const hourlyRate = resolveProjectHourlyRate(project.id, rates);
          return {
            project,
            hourlyRate,
            hasOverride: typeof rates.byProject[project.id] === 'number',
            stats: computeProjectProfitability(project, tasks, hourlyRate),
            health: computeProjectHealthBadge(project, tasks, todayIso),
          };
        })
        .sort((a, b) => (b.project.budget || 0) - (a.project.budget || 0)),
    [projects, tasks, rates, todayIso]
  );

  const atRiskCount = rows.filter(
    (r) => r.health.status !== 'completed' && r.health.status !== 'on_track'
  ).length;
  const displayedRows = riskOnly
    ? rows.filter((r) => r.health.status !== 'completed' && r.health.status !== 'on_track')
    : rows;

  const totalBudget = rows.reduce((s, r) => s + (r.project.budget || 0), 0);
  const totalMargin = rows.reduce((s, r) => s + r.stats.margin, 0);
  const totalHours = rows.reduce((s, r) => s + r.stats.loggedHours, 0);

  return (
    <div className="space-y-3 mb-5">
      <div className="flex flex-wrap items-center justify-between gap-2 bg-white border border-[#E5E5E2] rounded-xl px-3 py-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setMode((m) => (m === 'profitability' ? 'none' : 'profitability'))}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold transition-colors ${
              mode === 'profitability' ? 'bg-[#0A0A0A] text-white' : 'bg-[#F7F7F5] text-[#525866] hover:text-[#0A0A0A]'
            }`}
          >
            <TrendingUp className="w-3.5 h-3.5" />
            Budget &amp; Profitability
          </button>
          <button
            type="button"
            onClick={() => setMode((m) => (m === 'milestones' ? 'none' : 'milestones'))}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold transition-colors ${
              mode === 'milestones' ? 'bg-[#0A0A0A] text-white' : 'bg-[#F7F7F5] text-[#525866] hover:text-[#0A0A0A]'
            }`}
          >
            <Layers className="w-3.5 h-3.5" />
            Milestones &amp; Subtasks
          </button>
          <button
            type="button"
            onClick={onOpenTasksView}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold bg-[#FFF8D6] text-[#0A0A0A] hover:bg-[#FECD04]/50 transition-colors"
          >
            <CheckSquare className="w-3.5 h-3.5" />
            Task Board ({tasks.filter((t) => t.status !== 'done').length})
          </button>
          <button
            type="button"
            onClick={onOpenTimesheets}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold bg-[#F7F7F5] text-[#525866] hover:text-[#0A0A0A] transition-colors"
          >
            <Clock className="w-3.5 h-3.5" />
            Timesheets
          </button>
        </div>

        <div className="hidden md:flex items-center gap-3 text-[11px] font-mono text-[#525866]">
          {atRiskCount > 0 && (
            <button
              type="button"
              onClick={() => {
                setMode('profitability');
                setRiskOnly((v) => !v);
              }}
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#FEF2F2] border border-[#FECACA] text-[#B91C1C] font-semibold hover:bg-[#FEE2E2]"
            >
              <AlertTriangle className="w-3 h-3" />
              {atRiskCount} At Risk
            </button>
          )}
          <span>Budget: <strong className="text-[#0A0A0A]">{formatCurrency(totalBudget)}</strong></span>
          <span>Logged: <strong className="text-[#0A0A0A]">{totalHours.toFixed(1)}h</strong></span>
          <span>Margin: <strong className={totalMargin >= 0 ? 'text-[#15803D]' : 'text-[#DC2626]'}>{formatCurrency(totalMargin)}</strong></span>
        </div>
      </div>

      {mode === 'profitability' && (
        <div className="bg-white border border-[#E5E5E2] rounded-xl overflow-x-auto">
          <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 border-b border-[#E5E5E2] bg-[#FAF9F6] text-xs">
            <div className="flex items-center gap-2">
              <label htmlFor="default-hourly-rate" className="font-semibold text-[#525866]">
                Default Cost Rate (₹/hr)
              </label>
              <input
                id="default-hourly-rate"
                type="number"
                min={0}
                max={1000000}
                value={rates.defaultRate}
                onChange={(e) => {
                  const val = Math.max(0, Number(e.target.value) || 0);
                  setRates((prev) => ({ ...prev, defaultRate: val }));
                }}
                onBlur={(e) => {
                  const val = Math.max(0, Number(e.target.value) || 0);
                  persistRates({ ...rates, defaultRate: val });
                }}
                className="w-24 px-2 py-1 text-right font-mono tabular-nums bg-white border border-[#D4D4CF] rounded-md"
              />
              {rateSavedNote && (
                <span className="text-[11px] font-medium text-[#15803D]">{rateSavedNote}</span>
              )}
            </div>
            <div className="flex items-center gap-2">
              {atRiskCount > 0 && (
                <button
                  type="button"
                  onClick={() => setRiskOnly((v) => !v)}
                  className={`px-2.5 py-1 rounded-md text-[11px] font-semibold border transition-colors ${
                    riskOnly
                      ? 'bg-[#B91C1C] border-[#B91C1C] text-white'
                      : 'bg-white border-[#FECACA] text-[#B91C1C]'
                  }`}
                >
                  {riskOnly ? 'Showing At-Risk Only' : `Filter At-Risk (${atRiskCount})`}
                </button>
              )}
              <span className="text-[11px] text-[#687080]">
                Override any project rate inline below to recalculate margins live.
              </span>
            </div>
          </div>
          <table className="w-full min-w-[820px] text-xs">
            <thead>
              <tr className="border-b border-[#E5E5E2] bg-[#FAF9F6]">
                <th className="text-left px-4 py-2.5 font-semibold text-[#525866]">Project</th>
                <th className="text-left px-3 py-2.5 font-semibold text-[#525866]">Health</th>
                <th className="text-right px-3 py-2.5 font-semibold text-[#525866]">Budget</th>
                <th className="text-right px-3 py-2.5 font-semibold text-[#525866]">Rate (₹/hr)</th>
                <th className="text-right px-3 py-2.5 font-semibold text-[#525866]">Logged Hrs</th>
                <th className="text-right px-3 py-2.5 font-semibold text-[#525866]">Est. Cost</th>
                <th className="text-right px-4 py-2.5 font-semibold text-[#525866]">Margin</th>
              </tr>
            </thead>
            <tbody>
              {displayedRows.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-6 text-center text-[#687080]">
                    {riskOnly ? 'All projects are on track!' : 'No projects yet.'}
                  </td>
                </tr>
              ) : (
                displayedRows.map(({ project, hourlyRate, hasOverride, stats, health }) => (
                  <tr key={project.id} className="border-b border-[#F0F0EC]">
                    <td className="px-4 py-2.5">
                      <span className="font-semibold text-[#0A0A0A] block">{project.name}</span>
                      {health.reasons.length > 0 && (
                        <span className="text-[10px] text-[#B91C1C]">{health.reasons[0]}</span>
                      )}
                    </td>
                    <td className="px-3 py-2.5">
                      <span
                        className={`inline-flex px-2 py-0.5 rounded text-[10px] font-semibold ${
                          health.status === 'completed'
                            ? 'bg-[#DCFCE7] text-[#15803D]'
                            : health.status === 'on_track'
                              ? 'bg-[#E0F2FE] text-[#0369A1]'
                              : health.status === 'at_risk'
                                ? 'bg-[#FEF3C7] text-[#B45309]'
                                : 'bg-[#FEE2E2] text-[#B91C1C]'
                        }`}
                      >
                        {health.label}
                      </span>
                    </td>
                    <td className="px-3 py-2.5 text-right tabular-nums">{formatCurrency(project.budget || 0)}</td>
                    <td className="px-3 py-2.5 text-right">
                      <div className="inline-flex items-center gap-1 justify-end">
                        <input
                          type="number"
                          min={0}
                          max={1000000}
                          aria-label={`Hourly rate for ${project.name}`}
                          value={hourlyRate}
                          onChange={(e) => {
                            const val = Math.max(0, Number(e.target.value) || 0);
                            setRates((prev) => ({
                              ...prev,
                              byProject: { ...prev.byProject, [project.id]: val },
                            }));
                          }}
                          onBlur={(e) => {
                            const val = Math.max(0, Number(e.target.value) || 0);
                            persistRates({
                              ...rates,
                              byProject: { ...rates.byProject, [project.id]: val },
                            });
                          }}
                          className={`w-20 px-2 py-1 text-right font-mono tabular-nums rounded-md border ${
                            hasOverride ? 'border-[#0A0A0A] bg-[#FFFBEB]' : 'border-[#D4D4CF] bg-white'
                          }`}
                        />
                        {hasOverride && (
                          <button
                            type="button"
                            onClick={() => {
                              const nextByProject = { ...rates.byProject };
                              delete nextByProject[project.id];
                              persistRates({ ...rates, byProject: nextByProject });
                            }}
                            title="Reset to default rate"
                            className="text-[10px] text-[#687080] hover:text-[#0A0A0A] px-1"
                          >
                            ×
                          </button>
                        )}
                      </div>
                    </td>
                    <td className="px-3 py-2.5 text-right tabular-nums">{stats.loggedHours.toFixed(1)}h</td>
                    <td className="px-3 py-2.5 text-right tabular-nums">{formatCurrency(stats.estimatedCost)}</td>
                    <td className={`px-4 py-2.5 text-right tabular-nums font-semibold ${stats.margin >= 0 ? 'text-[#15803D]' : 'text-[#DC2626]'}`}>
                      {formatCurrency(stats.margin)} ({stats.marginPercent}%)
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}

      {mode === 'milestones' && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
          {rows.map(({ project, stats }) => (
            <div key={project.id} className="bg-white border border-[#E5E5E2] rounded-xl p-4 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-xs font-semibold text-[#0A0A0A] truncate">{project.name}</h3>
                <span className="text-[11px] font-mono text-[#525866]">{stats.progressPercent}%</span>
              </div>
              <div className="h-2 rounded-full bg-[#EFEFEA] overflow-hidden">
                <div
                  className="h-full rounded-full bg-[#FECD04] transition-all"
                  style={{ width: `${Math.min(100, Math.max(0, stats.progressPercent))}%` }}
                />
              </div>
              <div className="flex items-center justify-between text-[11px] text-[#687080]">
                <span className="inline-flex items-center gap-1">
                  <BarChart3 className="w-3 h-3" />
                  {stats.completedTasks}/{stats.linkedTasks} tasks done
                </span>
                <span>Due {project.dueDate || 'TBD'}</span>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
