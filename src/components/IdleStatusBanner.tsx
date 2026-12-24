import { useRef, type ChangeEvent } from 'react';
import {
  AlertTriangle,
  Camera,
  CheckCircle2,
  Clock,
  ImagePlus,
  LogOut,
  MonitorPlay,
  Smartphone,
  X,
} from 'lucide-react';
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
              We haven&apos;t noticed activity for{' '}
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
                No activity was detected for 10 minutes, so your shift was saved and closed at{' '}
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
  supportsDisplayMedia?: boolean;
  isMobileDevice?: boolean;
  capturingNow?: boolean;
  onEnable: () => Promise<boolean>;
  onUploadFile?: (file: File, source?: 'check_in' | 'auto_5m' | 'manual') => Promise<boolean>;
  onDismiss: () => void;
}

export function ScreenSharePrompt({
  open,
  screenStatus,
  screenError,
  supportsDisplayMedia = true,
  isMobileDevice = false,
  capturingNow = false,
  onEnable,
  onUploadFile,
  onDismiss,
}: ScreenSharePromptProps) {
  const galleryRef = useRef<HTMLInputElement | null>(null);
  const cameraRef = useRef<HTMLInputElement | null>(null);

  if (!open || screenStatus === 'active') return null;

  const isMobileMode = isMobileDevice || !supportsDisplayMedia;

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (file && onUploadFile) {
      void onUploadFile(file, 'check_in').then((ok) => {
        if (ok) onDismiss();
      });
    }
  };

  return (
    <div className="fixed bottom-4 left-4 right-4 sm:left-auto sm:right-6 sm:bottom-6 z-40 sm:w-[400px] bg-white border border-[#E5E5E2] rounded-2xl shadow-lg p-5 space-y-3.5">
      {onUploadFile && (
        <>
          <input
            ref={galleryRef}
            type="file"
            accept="image/*"
            onChange={handleFileChange}
            className="hidden"
          />
          <input
            ref={cameraRef}
            type="file"
            accept="image/*"
            capture="environment"
            onChange={handleFileChange}
            className="hidden"
          />
        </>
      )}
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <div className="w-9 h-9 rounded-lg bg-[#FFF8D6] text-[#0A0A0A] flex items-center justify-center shrink-0">
            {isMobileMode ? (
              <Smartphone className="w-4.5 h-4.5" />
            ) : (
              <MonitorPlay className="w-4.5 h-4.5" />
            )}
          </div>
          <div>
            <h3 className="text-sm font-semibold text-[#0A0A0A]">
              {isMobileMode ? 'Mobile work capture active' : 'Share entire screen to start'}
            </h3>
            <p className="mt-1 text-xs text-[#525866] leading-relaxed">
              {isMobileMode
                ? 'Touch, focus, and app switches are tracked automatically. Upload a phone screenshot or snap a work photo now — we’ll remind you every 5 minutes.'
                : 'Please choose "Entire Screen" when your browser asks. A snapshot saves every 5 minutes while checked in. Single tabs and windows are disabled.'}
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

      <div className="flex flex-wrap items-center justify-end gap-2">
        <button
          type="button"
          onClick={onDismiss}
          className="px-3 py-2 text-xs font-medium text-[#525866] hover:text-[#0A0A0A] rounded-lg transition-colors"
        >
          Later
        </button>
        {isMobileMode && onUploadFile && (
          <>
            <button
              type="button"
              disabled={capturingNow}
              onClick={() => galleryRef.current?.click()}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-[#0A0A0A] bg-[#FECD04] hover:bg-[#E5B800] rounded-lg transition-colors disabled:opacity-60"
            >
              <ImagePlus className="w-3.5 h-3.5" />
              Upload screenshot
            </button>
            <button
              type="button"
              disabled={capturingNow}
              onClick={() => cameraRef.current?.click()}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-white bg-[#0A0A0A] hover:bg-[#222222] rounded-lg transition-colors disabled:opacity-60"
            >
              <Camera className="w-3.5 h-3.5 text-[#FECD04]" />
              Take photo
            </button>
          </>
        )}
        {!isMobileMode && supportsDisplayMedia && (
          <button
            type="button"
            onClick={() => void onEnable()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[#0A0A0A] bg-[#FECD04] hover:bg-[#E5B800] rounded-lg transition-colors"
          >
            <MonitorPlay className="w-3.5 h-3.5" />
            Share entire screen
          </button>
        )}
      </div>
    </div>
  );
}

interface MobileCaptureReminderToastProps {
  open: boolean;
  capturingNow: boolean;
  onUploadFile: (file: File, source?: 'check_in' | 'auto_5m' | 'manual') => Promise<boolean>;
  onDismiss: () => void;
}

export function MobileCaptureReminderToast({
  open,
  capturingNow,
  onUploadFile,
  onDismiss,
}: MobileCaptureReminderToastProps) {
  const galleryRef = useRef<HTMLInputElement | null>(null);
  const cameraRef = useRef<HTMLInputElement | null>(null);

  if (!open) return null;

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (file) {
      void onUploadFile(file, 'auto_5m');
    }
  };

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-4 left-4 right-4 sm:left-auto sm:right-6 sm:bottom-6 z-40 sm:w-[390px] bg-[#0A0A0A] text-white border border-[#FECD04]/70 rounded-2xl shadow-2xl p-4 space-y-3"
    >
      <input
        ref={galleryRef}
        type="file"
        accept="image/*"
        onChange={handleFileChange}
        className="hidden"
      />
      <input
        ref={cameraRef}
        type="file"
        accept="image/*"
        capture="environment"
        onChange={handleFileChange}
        className="hidden"
      />
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-[#FECD04] text-[#0A0A0A] flex items-center justify-center shrink-0">
            <Smartphone className="w-4 h-4" />
          </div>
          <div>
            <p className="text-xs font-semibold text-white">5-minute mobile capture due</p>
            <p className="mt-0.5 text-[11px] text-[#C4C4C4] leading-relaxed">
              Take a screenshot of your phone or snap a quick work photo to log this check-in window.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Snooze reminder"
          className="p-1 text-[#9A9A9A] hover:text-white rounded"
        >
          <X className="w-4 h-4" />
        </button>
      </div>
      <div className="flex items-center justify-end gap-2">
        <button
          type="button"
          onClick={onDismiss}
          className="px-2.5 py-1.5 text-[11px] font-medium text-[#C4C4C4] hover:text-white rounded-lg"
        >
          Snooze 5m
        </button>
        <button
          type="button"
          disabled={capturingNow}
          onClick={() => galleryRef.current?.click()}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-[11px] font-semibold bg-[#FECD04] text-[#0A0A0A] hover:bg-[#E5B800] rounded-lg disabled:opacity-60"
        >
          <ImagePlus className="w-3.5 h-3.5" />
          Upload screenshot
        </button>
        <button
          type="button"
          disabled={capturingNow}
          onClick={() => cameraRef.current?.click()}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-[11px] font-semibold bg-[#1F1F1F] text-white border border-[#3A3A3A] hover:border-[#FECD04] rounded-lg disabled:opacity-60"
        >
          <Camera className="w-3.5 h-3.5 text-[#FECD04]" />
          Photo
        </button>
      </div>
    </div>
  );
}
