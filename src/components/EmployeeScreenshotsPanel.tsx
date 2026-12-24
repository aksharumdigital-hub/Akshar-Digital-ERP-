import { useEffect, useMemo, useRef, useState, type ChangeEvent } from 'react';
import {
  Camera,
  ChevronLeft,
  ChevronRight,
  ImagePlus,
  MonitorOff,
  MonitorPlay,
  Search,
  Smartphone,
  Trash2,
  X,
} from 'lucide-react';
import {
  formatDurationSeconds,
  getFunctionalTeamMeta,
  summarizeEmployeeScreenshots,
} from '../lib/domain';
import type { ScreenCaptureStatus } from '../hooks/useWorkActivityMonitor';
import type { EmployeeScreenshot, ScreenshotCaptureSource, TeamMember } from '../types/crm';

interface EmployeeScreenshotsPanelProps {
  screenshots: EmployeeScreenshot[];
  members: TeamMember[];
  currentUserUid: string;
  isAdmin: boolean;
  isCheckedIn: boolean;
  screenStatus: ScreenCaptureStatus;
  screenError: string | null;
  activePercent: number;
  idleSeconds: number;
  nextCaptureInSec: number;
  capturingNow: boolean;
  onStartScreenCapture: () => Promise<boolean>;
  onStopScreenCapture: () => void;
  onCaptureNow: () => Promise<boolean>;
  onUploadScreenshotFile?: (file: File, source?: ScreenshotCaptureSource) => Promise<boolean>;
  onDeleteScreenshot: (shot: EmployeeScreenshot) => void;
  isMobileDevice?: boolean;
  supportsDisplayMedia?: boolean;
  tabSwitchCount?: number;
  tabAwaySeconds?: number;
}

const SOURCE_LABELS: Record<ScreenshotCaptureSource, string> = {
  check_in: 'Check-in',
  auto_5m: 'Auto · 5m',
  manual: 'Manual',
};

function formatCaptureTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso.slice(11, 16) || '—';
  return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

function formatIdleLabel(seconds: number): string {
  if (seconds < 60) return `${seconds}s idle`;
  const m = Math.floor(seconds / 60);
  return `${m}m idle`;
}

export function EmployeeScreenshotsPanel({
  screenshots,
  members,
  currentUserUid,
  isAdmin,
  isCheckedIn,
  screenStatus,
  screenError,
  activePercent,
  idleSeconds,
  nextCaptureInSec,
  capturingNow,
  onStartScreenCapture,
  onStopScreenCapture,
  onCaptureNow,
  onUploadScreenshotFile,
  onDeleteScreenshot,
  isMobileDevice = false,
  supportsDisplayMedia = true,
  tabSwitchCount = 0,
  tabAwaySeconds = 0,
}: EmployeeScreenshotsPanelProps) {
  const todayIso = new Date().toISOString().slice(0, 10);
  const [selectedDate, setSelectedDate] = useState('');
  const [selectedMemberUid, setSelectedMemberUid] = useState('ALL');
  const [sourceFilter, setSourceFilter] = useState<'ALL' | ScreenshotCaptureSource>('ALL');
  const [search, setSearch] = useState('');
  const [previewId, setPreviewId] = useState<string | null>(null);
  const galleryInputRef = useRef<HTMLInputElement | null>(null);
  const cameraInputRef = useRef<HTMLInputElement | null>(null);

  const handleFilePicked = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (file && onUploadScreenshotFile) {
      void onUploadScreenshotFile(file, 'manual');
    }
  };

  const sortedScreenshots = useMemo(
    () => [...screenshots].sort((a, b) => (b.capturedAtMs || 0) - (a.capturedAtMs || 0)),
    [screenshots]
  );

  const employeeOptions = useMemo(() => {
    const map = new Map<string, string>();
    for (const s of sortedScreenshots) {
      if (s.userId) map.set(s.userId, s.memberName || 'Team Member');
    }
    for (const m of members) {
      if (m.linkedUserId && !map.has(m.linkedUserId)) {
        map.set(m.linkedUserId, m.name);
      }
    }
    return Array.from(map.entries())
      .map(([uid, name]) => ({ uid, name }))
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [sortedScreenshots, members]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return sortedScreenshots.filter((shot) => {
      if (selectedDate && shot.date !== selectedDate) return false;
      if (isAdmin && selectedMemberUid !== 'ALL' && shot.userId !== selectedMemberUid) return false;
      if (sourceFilter !== 'ALL' && shot.captureSource !== sourceFilter) return false;
      if (q) {
        const teamLabel = getFunctionalTeamMeta(shot.functionalTeam).label.toLowerCase();
        const hay = `${shot.memberName} ${teamLabel} ${shot.businessUnit} ${shot.date}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [sortedScreenshots, selectedDate, isAdmin, selectedMemberUid, sourceFilter, search]);

  const summary = useMemo(
    () => summarizeEmployeeScreenshots(filtered, todayIso),
    [filtered, todayIso]
  );

  const previewIndex = previewId ? filtered.findIndex((s) => s.id === previewId) : -1;
  const previewShot = previewIndex >= 0 ? filtered[previewIndex] : null;

  useEffect(() => {
    if (!previewShot) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setPreviewId(null);
      } else if (e.key === 'ArrowLeft' && previewIndex > 0) {
        setPreviewId(filtered[previewIndex - 1].id);
      } else if (e.key === 'ArrowRight' && previewIndex < filtered.length - 1) {
        setPreviewId(filtered[previewIndex + 1].id);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [previewShot, previewIndex, filtered]);

  const isSharing = screenStatus === 'active';
  const showMobileMode = isMobileDevice || !supportsDisplayMedia;

  return (
    <div className="space-y-6">
      {onUploadScreenshotFile && (
        <>
          <input
            ref={galleryInputRef}
            type="file"
            accept="image/*"
            onChange={handleFilePicked}
            className="hidden"
          />
          <input
            ref={cameraInputRef}
            type="file"
            accept="image/*"
            capture="environment"
            onChange={handleFilePicked}
            className="hidden"
          />
        </>
      )}

      {/* Live capture control strip */}
      <section className="bg-white border border-[#E5E5E2] rounded-xl p-5 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1">
            <h2 className="text-sm font-semibold text-[#0A0A0A] flex items-center gap-2">
              {showMobileMode && <Smartphone className="w-4 h-4 text-[#8A6D00]" />}
              {showMobileMode
                ? 'Mobile Screen Capture, Photo Proof & Activity Tracking'
                : 'Automatic 5-Minute Screen Capture & Activity Monitor'}
            </h2>
            <p className="text-xs text-[#687080] leading-relaxed">
              {isCheckedIn ? (
                isSharing ? (
                  <>
                    Entire-system tracking &amp; screen capture active · Next snapshot in{' '}
                    <span className="font-mono font-medium text-[#0A0A0A] tabular-nums">
                      {formatDurationSeconds(nextCaptureInSec)}
                    </span>{' '}
                    · System activity{' '}
                    <span className="font-mono font-medium text-[#15803D] tabular-nums">
                      {activePercent}%
                    </span>{' '}
                    · {formatIdleLabel(idleSeconds)}
                    {tabSwitchCount > 0 && (
                      <>
                        {' '}· {tabSwitchCount} app switch{tabSwitchCount === 1 ? '' : 'es'} ({formatDurationSeconds(tabAwaySeconds)} away)
                      </>
                    )}
                  </>
                ) : (
                  <>
                    {showMobileMode
                      ? `Checked in on mobile · Next 5m reminder in ${formatDurationSeconds(nextCaptureInSec)} · `
                      : 'You’re checked in · '}
                    Activity score{' '}
                    <span className="font-mono font-medium text-[#0A0A0A] tabular-nums">
                      {activePercent}%
                    </span>{' '}
                    · {formatIdleLabel(idleSeconds)}
                    {tabSwitchCount > 0 && (
                      <>
                        {' '}· {tabSwitchCount} app switch{tabSwitchCount === 1 ? '' : 'es'} ({formatDurationSeconds(tabAwaySeconds)} away)
                      </>
                    )}{' '}
                    · Auto check-out at 10m idle
                  </>
                )
              ) : (
                'Check in to start mouse, keyboard, touch & app-switch tracking plus 5-minute work captures. Idle warning triggers at 5 min; auto check-out at 10 min.'
              )}
            </p>
            {screenError && <p className="text-xs text-[#B45309] pt-0.5">{screenError}</p>}
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {isCheckedIn && isSharing ? (
              <>
                <button
                  type="button"
                  disabled={capturingNow}
                  onClick={() => void onCaptureNow()}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[#0A0A0A] bg-[#FECD04] hover:bg-[#E5B800] rounded-lg transition-colors disabled:opacity-60 whitespace-nowrap"
                >
                  <Camera className="w-3.5 h-3.5" />
                  {capturingNow ? 'Capturing...' : 'Capture now'}
                </button>
                <button
                  type="button"
                  onClick={onStopScreenCapture}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[#525866] bg-white border border-[#D0D5DD] hover:bg-[#F7F7F5] rounded-lg transition-colors whitespace-nowrap"
                >
                  <MonitorOff className="w-3.5 h-3.5" />
                  Stop sharing
                </button>
              </>
            ) : isCheckedIn ? (
              <>
                {!showMobileMode && supportsDisplayMedia && (
                  <button
                    type="button"
                    onClick={() => void onStartScreenCapture()}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[#0A0A0A] bg-[#FECD04] hover:bg-[#E5B800] rounded-lg transition-colors whitespace-nowrap"
                  >
                    <MonitorPlay className="w-3.5 h-3.5" />
                    Share entire screen
                  </button>
                )}
                {showMobileMode && onUploadScreenshotFile && (
                  <>
                    <button
                      type="button"
                      disabled={capturingNow}
                      onClick={() => galleryInputRef.current?.click()}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[#0A0A0A] bg-[#FECD04] hover:bg-[#E5B800] rounded-lg transition-colors disabled:opacity-60 whitespace-nowrap"
                    >
                      <ImagePlus className="w-3.5 h-3.5" />
                      {capturingNow ? 'Uploading...' : 'Upload screenshot'}
                    </button>
                    <button
                      type="button"
                      disabled={capturingNow}
                      onClick={() => cameraInputRef.current?.click()}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#0A0A0A] hover:bg-[#222222] rounded-lg transition-colors disabled:opacity-60 whitespace-nowrap"
                    >
                      <Camera className="w-3.5 h-3.5 text-[#FECD04]" />
                      Take work photo
                    </button>
                  </>
                )}
              </>
            ) : null}
          </div>
        </div>

        <p className="text-[11px] text-[#687080] bg-[#FAF9F6] border border-[#E5E5E2] rounded-lg px-3.5 py-2.5 leading-relaxed">
          <strong className="text-[#0A0A0A]">Mobile browser note:</strong> On iPhone and Android phones, web browsers block silent background screen recording of other apps for OS privacy. Employees on mobile can use{' '}
          <strong className="text-[#0A0A0A]">Upload screenshot</strong> or{' '}
          <strong className="text-[#0A0A0A]">Take work photo</strong> with automatic 5-minute reminders while touch activity, focus, app switches, and idle auto check-out run automatically. For silent background capture of other phone apps, a native Android (MediaProjection) or iOS (ReplayKit) companion app is required.
        </p>
      </section>

      {/* Summary metrics (clean single-elevation row) */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-[#E5E5E2] rounded-xl p-4">
          <p className="text-xs font-medium text-[#687080]">Captures today</p>
          <p className="mt-1.5 font-mono text-2xl font-semibold text-[#0A0A0A] tabular-nums">
            {summary.todayCount}
          </p>
        </div>
        <div className="bg-white border border-[#E5E5E2] rounded-xl p-4">
          <p className="text-xs font-medium text-[#687080]">Stored in view</p>
          <p className="mt-1.5 font-mono text-2xl font-semibold text-[#0A0A0A] tabular-nums">
            {summary.total}
          </p>
        </div>
        <div className="bg-white border border-[#E5E5E2] rounded-xl p-4">
          <p className="text-xs font-medium text-[#687080]">Avg. activity score</p>
          <p className="mt-1.5 font-mono text-2xl font-semibold text-[#15803D] tabular-nums">
            {summary.averageActivityPercent}%
          </p>
        </div>
        <div className="bg-white border border-[#E5E5E2] rounded-xl p-4">
          <p className="text-xs font-medium text-[#687080]">Employees captured today</p>
          <p className="mt-1.5 font-mono text-2xl font-semibold text-[#0A0A0A] tabular-nums">
            {summary.uniqueMembersToday}
          </p>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-col md:flex-row md:items-center gap-3">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="w-4 h-4 text-[#687080] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by employee or team..."
            className="w-full pl-9 pr-3 py-2 text-xs bg-white border border-[#D0D5DD] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#FECD04]/45 focus:border-[#0A0A0A]"
          />
        </div>
        {isAdmin && (
          <select
            value={selectedMemberUid}
            onChange={(e) => setSelectedMemberUid(e.target.value)}
            aria-label="Filter by employee"
            className="px-3 py-2 text-xs font-medium bg-white border border-[#D0D5DD] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#FECD04]/45"
          >
            <option value="ALL">All employees</option>
            {employeeOptions.map((emp) => (
              <option key={emp.uid} value={emp.uid}>
                {emp.name}
              </option>
            ))}
          </select>
        )}
        <select
          value={sourceFilter}
          onChange={(e) => setSourceFilter(e.target.value as 'ALL' | ScreenshotCaptureSource)}
          aria-label="Filter by capture source"
          className="px-3 py-2 text-xs font-medium bg-white border border-[#D0D5DD] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#FECD04]/45"
        >
          <option value="ALL">All sources</option>
          <option value="auto_5m">Auto · 5m</option>
          <option value="check_in">Check-in</option>
          <option value="manual">Manual</option>
        </select>
        <input
          type="date"
          value={selectedDate}
          onChange={(e) => setSelectedDate(e.target.value)}
          aria-label="Filter by date"
          className="px-3 py-2 text-xs font-mono bg-white border border-[#D0D5DD] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#FECD04]/45"
        />
        {selectedDate && (
          <button
            type="button"
            onClick={() => setSelectedDate('')}
            className="text-xs font-medium text-[#687080] hover:text-[#0A0A0A] whitespace-nowrap"
          >
            Clear date
          </button>
        )}
      </div>

      {/* Screenshot gallery */}
      {filtered.length === 0 ? (
        <div className="bg-white border border-[#E5E5E2] rounded-xl py-16 px-6 text-center space-y-3">
          <div className="w-12 h-12 rounded-2xl bg-[#F7F7F5] text-[#687080] flex items-center justify-center mx-auto">
            <Camera className="w-5 h-5" />
          </div>
          <p className="text-sm font-semibold text-[#0A0A0A]">No screenshots saved yet</p>
          <p className="text-xs text-[#687080] max-w-md mx-auto leading-relaxed">
            When an employee checks in and allows screen sharing, snapshots are captured every 5 minutes and stored securely here for quick review.
          </p>
          {isCheckedIn && !isSharing && (
            <div className="mt-2 flex flex-wrap items-center justify-center gap-2">
              {!showMobileMode && supportsDisplayMedia && (
                <button
                  type="button"
                  onClick={() => void onStartScreenCapture()}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-[#0A0A0A] bg-[#FECD04] hover:bg-[#E5B800] rounded-lg transition-colors"
                >
                  <MonitorPlay className="w-3.5 h-3.5" />
                  Share entire screen
                </button>
              )}
              {showMobileMode && onUploadScreenshotFile && (
                <>
                  <button
                    type="button"
                    disabled={capturingNow}
                    onClick={() => galleryInputRef.current?.click()}
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-[#0A0A0A] bg-[#FECD04] hover:bg-[#E5B800] rounded-lg transition-colors"
                  >
                    <ImagePlus className="w-3.5 h-3.5" />
                    Upload screenshot
                  </button>
                  <button
                    type="button"
                    disabled={capturingNow}
                    onClick={() => cameraInputRef.current?.click()}
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#0A0A0A] hover:bg-[#222222] rounded-lg transition-colors"
                  >
                    <Camera className="w-3.5 h-3.5 text-[#FECD04]" />
                    Take work photo
                  </button>
                </>
              )}
            </div>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {filtered.map((shot) => {
            const team = getFunctionalTeamMeta(shot.functionalTeam);
            const canDelete = isAdmin || shot.ownerId === currentUserUid;
            const activityTone =
              shot.activityPercent >= 70
                ? 'text-[#15803D]'
                : shot.activityPercent >= 40
                  ? 'text-[#B45309]'
                  : 'text-[#DC2626]';
            return (
              <article
                key={shot.id}
                className="group bg-white border border-[#E5E5E2] rounded-xl overflow-hidden hover:border-[#0A0A0A]/40 transition-colors flex flex-col"
              >
                <button
                  type="button"
                  onClick={() => setPreviewId(shot.id)}
                  className="block w-full aspect-video bg-[#0A0A0A] overflow-hidden focus:outline-none focus:ring-2 focus:ring-inset focus:ring-[#FECD04]"
                  aria-label={`Open screenshot from ${shot.memberName} at ${formatCaptureTime(shot.capturedAtIso)}`}
                >
                  <img
                    src={shot.imageDataUrl}
                    alt={`${shot.memberName} screen capture at ${formatCaptureTime(shot.capturedAtIso)}`}
                    loading="lazy"
                    className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform duration-200"
                  />
                </button>
                <div className="p-3.5 flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-[#0A0A0A] truncate">
                      {shot.memberName}
                    </p>
                    <p className="mt-0.5 text-xs text-[#687080] tabular-nums truncate">
                      {shot.date} · {formatCaptureTime(shot.capturedAtIso)} ·{' '}
                      {SOURCE_LABELS[shot.captureSource]}
                    </p>
                    <p className="mt-1 text-xs tabular-nums">
                      <span className={`font-semibold ${activityTone}`}>
                        {shot.activityPercent}% active
                      </span>
                      <span className="text-[#A3A3A3]"> · </span>
                      <span className="text-[#687080]">{team.shortLabel}</span>
                    </p>
                  </div>
                  {canDelete && (
                    <button
                      type="button"
                      onClick={() => onDeleteScreenshot(shot)}
                      title="Delete screenshot"
                      aria-label={`Delete screenshot from ${shot.memberName}`}
                      className="p-1.5 text-[#687080] hover:text-[#DC2626] hover:bg-[#FEE2E2]/60 rounded-lg transition-colors shrink-0"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Lightbox preview modal */}
      {previewShot && (
        <div
          className="fixed inset-0 z-50 bg-[#0A0A0A]/85 backdrop-blur-sm flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          onClick={() => setPreviewId(null)}
        >
          <div
            className="bg-white rounded-2xl max-w-5xl w-full overflow-hidden shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-3.5 border-b border-[#E5E5E2] flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="text-sm font-semibold text-[#0A0A0A] truncate">
                  {previewShot.memberName}
                </p>
                <p className="text-xs text-[#687080] tabular-nums">
                  {previewShot.date} · {formatCaptureTime(previewShot.capturedAtIso)} ·{' '}
                  {SOURCE_LABELS[previewShot.captureSource]} · {previewShot.activityPercent}% active ·{' '}
                  {formatIdleLabel(previewShot.idleSecondsAtCapture)}
                </p>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  disabled={previewIndex <= 0}
                  onClick={() => setPreviewId(filtered[previewIndex - 1].id)}
                  aria-label="Previous screenshot"
                  className="p-1.5 text-[#525866] hover:text-[#0A0A0A] disabled:opacity-30 rounded-lg hover:bg-[#F7F7F5]"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <span className="text-xs font-mono text-[#687080] tabular-nums px-1">
                  {previewIndex + 1}/{filtered.length}
                </span>
                <button
                  type="button"
                  disabled={previewIndex >= filtered.length - 1}
                  onClick={() => setPreviewId(filtered[previewIndex + 1].id)}
                  aria-label="Next screenshot"
                  className="p-1.5 text-[#525866] hover:text-[#0A0A0A] disabled:opacity-30 rounded-lg hover:bg-[#F7F7F5]"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewId(null)}
                  aria-label="Close preview"
                  className="ml-1 p-1.5 text-[#525866] hover:text-[#0A0A0A] rounded-lg hover:bg-[#F7F7F5]"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
            <div className="bg-[#0A0A0A] flex items-center justify-center max-h-[75vh] overflow-auto">
              <img
                src={previewShot.imageDataUrl}
                alt={`${previewShot.memberName} screenshot preview`}
                className="w-full h-auto object-contain max-h-[75vh]"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
