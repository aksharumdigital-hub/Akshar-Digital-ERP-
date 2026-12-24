import { AlertTriangle, Camera, CheckCircle2, Clock, LogOut, MonitorPlay, X } from 'lucide-react';
import { formatDurationSeconds, type IdleStateEvaluation } from '../lib/domain';
import type { ScreenCaptureStatus } from '../hooks/useWorkActivityMonitor';

interface IdleWarningModalProps {
  idleState: IdleStateEvaluation;
  onStayActive: () => void;
  onCheckOutNow: () => void;
}

export function IdleWarningModal({
  idleState,
  onStayActive,
  onCheckOutNow,
}: IdleWarningModalProps) {
  if (idleState.phase !== 'warning') return null;

  const idleMinutes = Math.floor(idleState.idleSeconds / 60);

  return (
    <div
      className="fixed inset-0 z-50 bg-[#0A0A0A]/55 backdrop-blur-[2px] flex items-center justify-center p-4"
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="idle-warning-title"
    >
      <div className="bg-white border border-[#E5E5E2] rounded-2xl max-w-md w-full p-6 shadow-xl space-y-5">
        <div className="flex items-start gap-3.5">
          <div className="w-10 h-10 rounded-xl bg-[#FEF3C7] text-[#B45309] flex items-center justify-center shrink-0">
            <AlertTriangle className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <h2
              id="idle-warning-title"
              className="font-display text-lg font-semibold text-[#0A0A0A]"
            >
              Still working?
            </h2>
            <p className="mt-1 text-sm text-[#525866] leading-relaxed">
              We haven&apos;t noticed mouse or keyboard activity for{' '}
              <span className="font-semibold text-[#0A0A0A] tabular-nums">
                {idleMinutes} {idleMinutes === 1 ? 'minute' : 'minutes'}
              </span>
              . To keep attendance accurate, you&apos;ll be automatically checked out when the timer reaches zero.
            </p>
          </div>
        </div>

        <div className="bg-[#FAF9F6] border border-[#E5E5E2] rounded-xl px-4 py-3.5 flex items-center justify-between">
          <span className="text-xs font-medium text-[#687080]">Auto check-out in</span>
          <span className="font-mono text-2xl font-semibold text-[#B45309] tabular-nums">
            {formatDurationSeconds(idleState.remainingSecondsUntilCheckout)}
          </span>
        </div>

        <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2.5">
          <button
            type="button"
            onClick={onCheckOutNow}
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 text-xs font-semibold text-[#525866] bg-white border border-[#D0D5DD] hover:bg-[#F7F7F5] rounded-lg transition-colors"
          >
            <LogOut className="w-3.5 h-3.5" />
            Check out now
          </button>
          <button
            type="button"
            onClick={onStayActive}
            className="inline-flex items-center justify-center gap-1.5 px-5 py-2.5 text-xs font-semibold text-[#0A0A0A] bg-[#FECD04] hover:bg-[#E5B800] rounded-lg transition-colors"
          >
            <CheckCircle2 className="w-3.5 h-3.5" />
            I&apos;m still working
          </button>
        </div>
      </div>
    </div>
  );
}

interface AutoCheckOutNoticeProps {
  notice: {
    checkOutTime: string;
    durationLabel: string;
  } | null;
  onDismiss: () => void;
  onStartNewShift: () => void;
}

export function AutoCheckOutNotice({
  notice,
  onDismiss,
  onStartNewShift,
}: AutoCheckOutNoticeProps) {
  if (!notice) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-[#0A0A0A]/55 backdrop-blur-[2px] flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="auto-checkout-title"
    >
      <div className="bg-white border border-[#E5E5E2] rounded-2xl max-w-md w-full p-6 shadow-xl space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#F2F2EE] text-[#0A0A0A] flex items-center justify-center shrink-0">
              <Clock className="w-5 h-5" />
            </div>
            <div>
              <h2
                id="auto-checkout-title"
                className="font-display text-lg font-semibold text-[#0A0A0A]"
              >
                Checked out automatically
              </h2>
              <p className="mt-1 text-sm text-[#525866] leading-relaxed">
                No mouse or keyboard activity was detected for 10 minutes, so your shift was saved and closed at{' '}
                <span className="font-mono font-semibold text-[#0A0A0A]">{notice.checkOutTime}</span>{' '}
                ({notice.durationLabel}).
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onDismiss}
            aria-label="Dismiss notice"
            className="p-1 text-[#687080] hover:text-[#0A0A0A] rounded-md"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2.5 pt-2">
          <button
            type="button"
            onClick={onDismiss}
            className="px-4 py-2 text-xs font-semibold text-[#525866] bg-white border border-[#D0D5DD] hover:bg-[#F7F7F5] rounded-lg transition-colors"
          >
            Got it
          </button>
          <button
            type="button"
            onClick={onStartNewShift}
            className="px-4 py-2 text-xs font-semibold text-white bg-[#0A0A0A] hover:bg-[#222222] rounded-lg transition-colors"
          >
            Check in again
          </button>
        </div>
      </div>
    </div>
  );
}

interface ScreenSharePromptProps {
  open: boolean;
  screenStatus: ScreenCaptureStatus;
  screenError: string | null;
  onEnable: () => Promise<boolean>;
  onDismiss: () => void;
}

export function ScreenSharePrompt({
  open,
  screenStatus,
  screenError,
  onEnable,
  onDismiss,
}: ScreenSharePromptProps) {
  if (!open || screenStatus === 'active') return null;

  return (
    <div className="fixed bottom-4 left-4 right-4 sm:left-auto sm:right-6 sm:bottom-6 z-40 sm:w-[390px] bg-white border border-[#E5E5E2] rounded-2xl shadow-lg p-5 space-y-3.5">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <div className="w-9 h-9 rounded-lg bg-[#FFF8D6] text-[#0A0A0A] flex items-center justify-center shrink-0">
            <MonitorPlay className="w-4.5 h-4.5" />
          </div>
          <div>
            <h3 className="text-sm font-semibold text-[#0A0A0A]">
              Enable 5-minute work captures
            </h3>
            <p className="mt-1 text-xs text-[#525866] leading-relaxed">
              Share the screen or window you&apos;re working on. Your browser will ask once, and a snapshot saves every 5 minutes while checked in. Only you and workspace admins can view them.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Close prompt"
          className="p-1 text-[#687080] hover:text-[#0A0A0A] rounded"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {screenError && (
        <p className="text-xs text-[#B45309] bg-[#FEF3C7] rounded-lg px-3 py-2">
          {screenError}
        </p>
      )}

      <div className="flex items-center justify-end gap-2">
        <button
          type="button"
          onClick={onDismiss}
          className="px-3 py-2 text-xs font-medium text-[#525866] hover:text-[#0A0A0A] rounded-lg transition-colors"
        >
          Not now
        </button>
        <button
          type="button"
          onClick={() => void onEnable()}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[#0A0A0A] bg-[#FECD04] hover:bg-[#E5B800] rounded-lg transition-colors"
        >
          <Camera className="w-3.5 h-3.5" />
          Share screen
        </button>
      </div>
    </div>
  );
}
