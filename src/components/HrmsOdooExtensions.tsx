import { useEffect, useMemo, useRef, useState } from 'react';
import { Award, CheckSquare, Network, Plus, Users } from 'lucide-react';
import { buildOrgChartGroups } from '../lib/odooSuite';
import { loadWorkspaceSetting, saveWorkspaceSetting } from '../lib/workspaceSettings';
import type { TeamMember } from '../types/crm';

interface HrmsOdooExtensionsProps {
  members: TeamMember[];
  currentUserUid: string;
}

const DEFAULT_ONBOARDING_STEPS = [
  'Work email & workspace access created',
  'NDA & employment contract signed',
  'Laptop / equipment issued',
  'Department orientation completed',
  'Payroll & bank details verified',
];

export function HrmsOdooExtensions({ members, currentUserUid }: HrmsOdooExtensionsProps) {
  const [panel, setPanel] = useState<'none' | 'org' | 'skills' | 'onboarding'>('none');
  const skillsKey = `akshar_hr_skills_${currentUserUid || 'workspace'}`;
  const onboardKey = `akshar_hr_onboard_${currentUserUid || 'workspace'}`;

  const [skillsMap, setSkillsMap] = useState<Record<string, string[]>>({});
  const [onboardMap, setOnboardMap] = useState<Record<string, boolean[]>>({});
  const skillsLoadedRef = useRef(false);
  const onboardLoadedRef = useRef(false);
  const [selectedMemberId, setSelectedMemberId] = useState(members[0]?.id || '');
  const [newSkill, setNewSkill] = useState('');

  useEffect(() => {
    let active = true;
    void loadWorkspaceSetting<Record<string, string[]>>('hr_skills', {}, {
      legacyLocalStorageKey: skillsKey,
      currentUserUid,
    }).then((loaded) => {
      if (!active) return;
      setSkillsMap(loaded && typeof loaded === 'object' ? loaded : {});
      skillsLoadedRef.current = true;
    });
    void loadWorkspaceSetting<Record<string, boolean[]>>('hr_onboarding', {}, {
      legacyLocalStorageKey: onboardKey,
      currentUserUid,
    }).then((loaded) => {
      if (!active) return;
      setOnboardMap(loaded && typeof loaded === 'object' ? loaded : {});
      onboardLoadedRef.current = true;
    });
    return () => {
      active = false;
    };
  }, [currentUserUid, skillsKey, onboardKey]);

  const persistSkills = (next: Record<string, string[]>) => {
    setSkillsMap(next);
    if (!skillsLoadedRef.current || !currentUserUid) return;
    void saveWorkspaceSetting('hr_skills', next, currentUserUid).catch(() => {});
  };

  const persistOnboard = (next: Record<string, boolean[]>) => {
    setOnboardMap(next);
    if (!onboardLoadedRef.current || !currentUserUid) return;
    void saveWorkspaceSetting('hr_onboarding', next, currentUserUid).catch(() => {});
  };

  const orgGroups = useMemo(() => buildOrgChartGroups(members), [members]);
  const activeMember = members.find((m) => m.id === selectedMemberId) || members[0] || null;

  const addSkill = () => {
    if (!activeMember || !newSkill.trim()) return;
    const clean = newSkill.trim();
    const current = skillsMap[activeMember.id] || [];
    if (current.includes(clean)) return;
    persistSkills({ ...skillsMap, [activeMember.id]: [...current, clean] });
    setNewSkill('');
  };

  const toggleOnboardStep = (memberId: string, idx: number) => {
    const current = onboardMap[memberId]
      ? [...onboardMap[memberId]]
      : DEFAULT_ONBOARDING_STEPS.map(() => false);
    current[idx] = !current[idx];
    persistOnboard({ ...onboardMap, [memberId]: current });
  };

  return (
    <div className="space-y-3 mb-5">
      <div className="flex flex-wrap items-center gap-2 bg-white border border-[#E5E5E2] rounded-xl px-3 py-2">
        <span className="text-[11px] font-mono uppercase tracking-wider text-[#687080] mr-1">
          People Suite
        </span>
        {[
          { id: 'org', label: 'Org Chart', icon: Network },
          { id: 'skills', label: 'Skills Matrix', icon: Award },
          { id: 'onboarding', label: 'Onboarding Checklists', icon: CheckSquare },
        ].map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() =>
              setPanel((prev) =>
                prev === item.id ? 'none' : (item.id as 'org' | 'skills' | 'onboarding')
              )
            }
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold transition-colors ${
              panel === item.id
                ? 'bg-[#0A0A0A] text-white'
                : 'bg-[#F7F7F5] text-[#525866] hover:text-[#0A0A0A]'
            }`}
          >
            <item.icon className="w-3.5 h-3.5" />
            {item.label}
          </button>
        ))}
      </div>

      {panel === 'org' && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
          {orgGroups.map((group) => (
            <div key={group.department} className="bg-white border border-[#E5E5E2] rounded-xl p-4 space-y-2.5">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-[#0A0A0A]">
                  {group.department}
                </h3>
                <span className="inline-flex items-center gap-1 text-[11px] text-[#687080]">
                  <Users className="w-3 h-3" /> {group.members.length}
                </span>
              </div>
              {group.head && (
                <div className="p-2.5 rounded-lg bg-[#FFF8D6] border border-[#FECD04]/50">
                  <p className="text-xs font-semibold text-[#0A0A0A]">{group.head.name}</p>
                  <p className="text-[11px] text-[#687080]">{group.head.role || 'Department Lead'}</p>
                </div>
              )}
              <div className="space-y-1 pl-3 border-l-2 border-[#E5E5E2]">
                {group.members
                  .filter((m) => m.id !== group.head?.id)
                  .map((m) => (
                    <div key={m.id} className="text-xs">
                      <span className="font-medium text-[#0A0A0A]">{m.name}</span>
                      <span className="text-[#687080]"> · {m.role || 'Member'}</span>
                    </div>
                  ))}
              </div>
            </div>
          ))}
        </div>
      )}

      {panel === 'skills' && activeMember && (
        <div className="bg-white border border-[#E5E5E2] rounded-xl p-4 space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={activeMember.id}
              onChange={(e) => setSelectedMemberId(e.target.value)}
              className="px-3 py-1.5 text-xs font-semibold border border-[#D0D5DD] rounded-md bg-white"
            >
              {members.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name} — {m.department || 'General'}
                </option>
              ))}
            </select>
            <input
              type="text"
              value={newSkill}
              onChange={(e) => setNewSkill(e.target.value)}
              placeholder="Add skill or certification (e.g. Figma, Meta Ads, React)"
              className="flex-1 min-w-[200px] px-3 py-1.5 text-xs border border-[#D0D5DD] rounded-md"
            />
            <button
              type="button"
              onClick={addSkill}
              className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold bg-[#FECD04] text-[#0A0A0A] rounded-md"
            >
              <Plus className="w-3.5 h-3.5" /> Add Skill
            </button>
          </div>
          <div className="flex flex-wrap gap-2">
            {(skillsMap[activeMember.id] || []).length === 0 ? (
              <p className="text-xs text-[#687080]">No skills tagged yet for {activeMember.name}.</p>
            ) : (
              (skillsMap[activeMember.id] || []).map((skill) => (
                <span
                  key={skill}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#E0F2FE] text-[#0369A1] text-xs font-semibold"
                >
                  {skill}
                  <button
                    type="button"
                    onClick={() =>
                      persistSkills({
                        ...skillsMap,
                        [activeMember.id]: (skillsMap[activeMember.id] || []).filter((x) => x !== skill),
                      })
                    }
                    className="hover:text-[#0A0A0A]"
                  >
                    ×
                  </button>
                </span>
              ))
            )}
          </div>
        </div>
      )}

      {panel === 'onboarding' && activeMember && (
        <div className="bg-white border border-[#E5E5E2] rounded-xl p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <select
              value={activeMember.id}
              onChange={(e) => setSelectedMemberId(e.target.value)}
              className="px-3 py-1.5 text-xs font-semibold border border-[#D0D5DD] rounded-md bg-white"
            >
              {members.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name} — Onboarding Checklist
                </option>
              ))}
            </select>
            <span className="text-xs font-mono text-[#525866]">
              {(onboardMap[activeMember.id] || []).filter(Boolean).length}/{DEFAULT_ONBOARDING_STEPS.length} done
            </span>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
            {DEFAULT_ONBOARDING_STEPS.map((step, idx) => {
              const checked = Boolean(onboardMap[activeMember.id]?.[idx]);
              return (
                <label
                  key={step}
                  className="flex items-center gap-2.5 p-2.5 rounded-lg border border-[#E5E5E2] hover:bg-[#FAF9F6] cursor-pointer text-xs"
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => toggleOnboardStep(activeMember.id, idx)}
                    className="rounded border-[#D0D5DD]"
                  />
                  <span className={checked ? 'line-through text-[#687080]' : 'text-[#0A0A0A] font-medium'}>
                    {step}
                  </span>
                </label>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
