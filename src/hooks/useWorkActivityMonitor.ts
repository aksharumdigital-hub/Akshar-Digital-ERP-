import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  calculateActivityPercent,
  computeScreenFrameChange,
  detectCaptureCapability,
  evaluateIdleState,
  IDLE_AUTO_CHECKOUT_SECONDS,
  IDLE_WARNING_SECONDS,
  isEntireScreenDisplaySurface,
  SCREEN_ACTIVITY_SAMPLE_HEIGHT,
  SCREEN_ACTIVITY_SAMPLE_WIDTH,
  SCREENSHOT_INTERVAL_MS,
  SCREENSHOT_MAX_DATA_URL_LENGTH,
  shouldCaptureScreenshot,
  shouldShowMobileCaptureReminder,
  type IdleStateEvaluation,
} from '../lib/domain';
import type { ScreenshotCaptureSource } from '../types/crm';

export type ScreenCaptureStatus =
  | 'idle'
  | 'active'
  | 'mobile_ready'
  | 'denied'
  | 'stopped'
  | 'unsupported'
  | 'error';

export interface CapturedScreenshotPayload {
  imageDataUrl: string;
  capturedAtMs: number;
  capturedAtIso: string;
  activityPercent: number;
  idleSecondsAtCapture: number;
  captureSource: ScreenshotCaptureSource;
}

interface UseWorkActivityMonitorOptions {
  isCheckedIn: boolean;
  shiftId: string | null;
  onSaveScreenshot: (payload: CapturedScreenshotPayload) => Promise<void>;
  onAutoCheckOut: (idleSeconds: number) => Promise<void>;
}

const COMPRESSION_PROFILES: { maxWidth: number; quality: number }[] = [
  { maxWidth: 960, quality: 0.56 },
  { maxWidth: 820, quality: 0.46 },
  { maxWidth: 680, quality: 0.36 },
  { maxWidth: 560, quality: 0.28 },
  { maxWidth: 460, quality: 0.22 },
];

function drawSourceToCompressedJpeg(
  source: CanvasImageSource,
  sourceWidth: number,
  sourceHeight: number
): string | null {
  if (!sourceWidth || !sourceHeight) return null;
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  for (const profile of COMPRESSION_PROFILES) {
    const scale = Math.min(1, profile.maxWidth / sourceWidth);
    const width = Math.max(160, Math.round(sourceWidth * scale));
    const height = Math.max(90, Math.round(sourceHeight * scale));
    canvas.width = width;
    canvas.height = height;
    ctx.fillStyle = '#0A0A0A';
    ctx.fillRect(0, 0, width, height);
    ctx.drawImage(source, 0, 0, width, height);
    const dataUrl = canvas.toDataURL('image/jpeg', profile.quality);
    if (
      dataUrl.startsWith('data:image/jpeg;base64,') &&
      dataUrl.length <= SCREENSHOT_MAX_DATA_URL_LENGTH
    ) {
      return dataUrl;
    }
  }
  return null;
}

function captureVideoFrameAsJpeg(video: HTMLVideoElement): string | null {
  return drawSourceToCompressedJpeg(video, video.videoWidth, video.videoHeight);
}

function sampleVideoFrameLuma(
  video: HTMLVideoElement,
  canvas: HTMLCanvasElement
): Uint8Array | null {
  if (!video.videoWidth || !video.videoHeight) return null;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return null;
  try {
    ctx.drawImage(video, 0, 0, SCREEN_ACTIVITY_SAMPLE_WIDTH, SCREEN_ACTIVITY_SAMPLE_HEIGHT);
    const { data } = ctx.getImageData(
      0,
      0,
      SCREEN_ACTIVITY_SAMPLE_WIDTH,
      SCREEN_ACTIVITY_SAMPLE_HEIGHT
    );
    const total = SCREEN_ACTIVITY_SAMPLE_WIDTH * SCREEN_ACTIVITY_SAMPLE_HEIGHT;
    const luma = new Uint8Array(total);
    for (let i = 0; i < total; i++) {
      const p = i * 4;
      // Fast perceptual luminance (BT.601 approximation)
      luma[i] = Math.round(data[p] * 0.299 + data[p + 1] * 0.587 + data[p + 2] * 0.114);
    }
    return luma;
  } catch {
    return null;
  }
}

async function compressImageFileToJpeg(file: File): Promise<string | null> {
  if (!file.type.startsWith('image/')) {
    throw new Error('Please choose an image file (screenshot or photo).');
  }
  if (file.size > 25 * 1024 * 1024) {
    throw new Error('Image is too large (max 25 MB).');
  }

  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Could not read the selected image.'));
      el.src = objectUrl;
    });
    return drawSourceToCompressedJpeg(img, img.naturalWidth, img.naturalHeight);
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

export function useWorkActivityMonitor({
  isCheckedIn,
  shiftId,
  onSaveScreenshot,
  onAutoCheckOut,
}: UseWorkActivityMonitorOptions) {
  const captureCapability = useMemo(() => detectCaptureCapability(), []);
  const isMobileOrFallback = !captureCapability.supportsDisplayMedia || captureCapability.isMobileDevice;

  const [idleSeconds, setIdleSeconds] = useState(0);
  const [activePercent, setActivePercent] = useState(100);
  const [screenStatus, setScreenStatus] = useState<ScreenCaptureStatus>(
    captureCapability.supportsDisplayMedia ? 'idle' : 'mobile_ready'
  );
  const [screenError, setScreenError] = useState<string | null>(null);
  const [lastCaptureAtMs, setLastCaptureAtMs] = useState<number | null>(null);
  const [nextCaptureInSec, setNextCaptureInSec] = useState(0);
  const [captureCount, setCaptureCount] = useState(0);
  const [capturingNow, setCapturingNow] = useState(false);

  // Mobile visibility / app-switch telemetry
  const [isTabVisible, setIsTabVisible] = useState<boolean>(
    typeof document !== 'undefined' ? !document.hidden : true
  );
  const [tabSwitchCount, setTabSwitchCount] = useState(0);
  const [tabAwaySeconds, setTabAwaySeconds] = useState(0);
  const [mobileReminderDue, setMobileReminderDue] = useState(false);
  const [lastActivitySource, setLastActivitySource] = useState<'erp_input' | 'system_screen'>(
    'erp_input'
  );

  const streamRef = useRef<MediaStream | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const motionCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const prevFrameLumaRef = useRef<Uint8Array | null>(null);
  const lastMotionSampleMsRef = useRef<number>(0);
  const lastActivityAtMsRef = useRef<number>(Date.now());
  const lastEventRecordMsRef = useRef<number>(0);
  const lastCaptureAtMsRef = useRef<number | null>(null);
  const shiftStartedAtMsRef = useRef<number>(Date.now());
  const mobileReminderSnoozeUntilRef = useRef<number>(0);
  const tabHiddenAtMsRef = useRef<number | null>(null);
  const accumulatedAwaySecRef = useRef<number>(0);
  const autoCheckoutFiredForShiftRef = useRef<string | null>(null);
  const activeBucketsRef = useRef<number>(0);
  const totalBucketsRef = useRef<number>(0);
  const hadActivityInCurrentMinuteRef = useRef<boolean>(true);
  const minuteWindowStartMsRef = useRef<number>(Date.now());
  const saveInFlightRef = useRef<boolean>(false);

  const onSaveScreenshotRef = useRef(onSaveScreenshot);
  onSaveScreenshotRef.current = onSaveScreenshot;
  const onAutoCheckOutRef = useRef(onAutoCheckOut);
  onAutoCheckOutRef.current = onAutoCheckOut;

  const stopScreenCapture = useCallback(
    (nextStatus?: ScreenCaptureStatus) => {
      const stream = streamRef.current;
      if (stream) {
        for (const track of stream.getTracks()) {
          try {
            track.stop();
          } catch {
            // Ignore stop errors on already-ended tracks
          }
        }
        streamRef.current = null;
      }
      if (videoRef.current) {
        try {
          videoRef.current.srcObject = null;
        } catch {
          // Ignore cleanup errors
        }
        videoRef.current = null;
      }
      prevFrameLumaRef.current = null;
      lastMotionSampleMsRef.current = 0;
      const fallbackStatus: ScreenCaptureStatus = captureCapability.supportsDisplayMedia
        ? 'stopped'
        : 'mobile_ready';
      setScreenStatus((prev) =>
        prev === 'unsupported' ? prev : (nextStatus ?? fallbackStatus)
      );
      if (captureCapability.supportsDisplayMedia && !captureCapability.isMobileDevice) {
        setNextCaptureInSec(0);
      }
    },
    [captureCapability.supportsDisplayMedia, captureCapability.isMobileDevice]
  );

  const saveCapturedDataUrl = useCallback(
    async (dataUrl: string, source: ScreenshotCaptureSource): Promise<boolean> => {
      const nowMs = Date.now();
      const currentIdle = Math.max(0, Math.floor((nowMs - lastActivityAtMsRef.current) / 1000));
      const pct = calculateActivityPercent(
        activeBucketsRef.current + (hadActivityInCurrentMinuteRef.current ? 1 : 0),
        totalBucketsRef.current + 1
      );

      await onSaveScreenshotRef.current({
        imageDataUrl: dataUrl,
        capturedAtMs: nowMs,
        capturedAtIso: new Date(nowMs).toISOString(),
        activityPercent: pct,
        idleSecondsAtCapture: currentIdle,
        captureSource: source,
      });

      lastCaptureAtMsRef.current = nowMs;
      setLastCaptureAtMs(nowMs);
      setCaptureCount((c) => c + 1);
      setNextCaptureInSec(Math.round(SCREENSHOT_INTERVAL_MS / 1000));
      setMobileReminderDue(false);
      mobileReminderSnoozeUntilRef.current = nowMs + SCREENSHOT_INTERVAL_MS;
      setScreenError(null);
      return true;
    },
    []
  );

  const performCapture = useCallback(
    async (source: ScreenshotCaptureSource): Promise<boolean> => {
      const video = videoRef.current;
      const stream = streamRef.current;
      if (!video || !stream || !stream.active || saveInFlightRef.current) return false;
      const liveTrack = stream.getVideoTracks()[0];
      if (!liveTrack || liveTrack.readyState !== 'live') {
        stopScreenCapture('stopped');
        return false;
      }

      saveInFlightRef.current = true;
      setCapturingNow(true);
      try {
        const dataUrl = captureVideoFrameAsJpeg(video);
        if (!dataUrl) {
          setScreenError('Could not read a frame from the shared screen yet.');
          return false;
        }
        return await saveCapturedDataUrl(dataUrl, source);
      } catch (err) {
        setScreenError(
          err instanceof Error ? err.message.slice(0, 140) : 'Unable to store screenshot.'
        );
        return false;
      } finally {
        saveInFlightRef.current = false;
        setCapturingNow(false);
      }
    },
    [saveCapturedDataUrl, stopScreenCapture]
  );

  /**
   * Mobile-compatible screenshot & camera proof upload.
   * Compresses any phone screenshot or camera photo into a JPEG under Firestore limits.
   */
  const uploadScreenshotFile = useCallback(
    async (
      file: File,
      source: ScreenshotCaptureSource = 'manual'
    ): Promise<boolean> => {
      if (saveInFlightRef.current) return false;
      saveInFlightRef.current = true;
      setCapturingNow(true);
      setScreenError(null);
      try {
        const dataUrl = await compressImageFileToJpeg(file);
        if (!dataUrl) {
          setScreenError('Could not compress that image below 220 KB. Try cropping or another screenshot.');
          return false;
        }
        // Treat uploading a screenshot/photo as active work.
        const now = Date.now();
        lastActivityAtMsRef.current = now;
        hadActivityInCurrentMinuteRef.current = true;
        setIdleSeconds(0);
        return await saveCapturedDataUrl(dataUrl, source);
      } catch (err) {
        setScreenError(
          err instanceof Error ? err.message.slice(0, 140) : 'Unable to upload screenshot.'
        );
        return false;
      } finally {
        saveInFlightRef.current = false;
        setCapturingNow(false);
      }
    },
    [saveCapturedDataUrl]
  );

  const dismissMobileReminder = useCallback(() => {
    setMobileReminderDue(false);
    mobileReminderSnoozeUntilRef.current = Date.now() + SCREENSHOT_INTERVAL_MS;
    setNextCaptureInSec(Math.round(SCREENSHOT_INTERVAL_MS / 1000));
  }, []);

  const startScreenCapture = useCallback(async (): Promise<boolean> => {
    if (!captureCapability.supportsDisplayMedia || !navigator.mediaDevices?.getDisplayMedia) {
      setScreenStatus('mobile_ready');
      setScreenError(
        captureCapability.isIOS
          ? 'iPhone/iPad browsers block live screen sharing. Use Upload Screenshot or Take Work Photo — we track touch, focus, and app switches automatically.'
          : 'This mobile browser does not allow live screen sharing. Use Upload Screenshot or Take Work Photo — we track touch, focus, and app switches automatically.'
      );
      return false;
    }

    stopScreenCapture('idle');
    setScreenError(null);

    try {
      const displayConstraints = {
        video: {
          displaySurface: 'monitor',
          frameRate: { ideal: 1, max: 5 },
        },
        audio: false,
        preferCurrentTab: false,
        selfBrowserSurface: 'exclude',
        surfaceSwitching: 'exclude',
        monitorTypeSurfaces: 'include',
        systemAudio: 'exclude',
      } as DisplayMediaStreamOptions;

      const stream = await navigator.mediaDevices.getDisplayMedia(displayConstraints);

      const [initialTrack] = stream.getVideoTracks();
      const settings = initialTrack?.getSettings?.() as
        | (MediaTrackSettings & { displaySurface?: string })
        | undefined;

      if (!isEntireScreenDisplaySurface(settings?.displaySurface)) {
        for (const track of stream.getTracks()) {
          try {
            track.stop();
          } catch {
            // Ignore cleanup errors
          }
        }
        setScreenStatus('denied');
        setScreenError(
          'Please select "Entire Screen" (not a single tab or window) to start check-in captures.'
        );
        return false;
      }

      const video = document.createElement('video');
      video.muted = true;
      video.playsInline = true;
      video.srcObject = stream;
      await video.play().catch(() => {
        // Some browsers resolve play once metadata loads
      });

      streamRef.current = stream;
      videoRef.current = video;
      setScreenStatus('active');
      setMobileReminderDue(false);

      if (initialTrack) {
        initialTrack.addEventListener(
          'ended',
          () => {
            stopScreenCapture(captureCapability.isMobileDevice ? 'mobile_ready' : 'stopped');
          },
          { once: true }
        );
      }

      window.setTimeout(() => {
        if (streamRef.current === stream) {
          void performCapture('check_in');
        }
      }, 650);

      return true;
    } catch (err) {
      const name =
        typeof err === 'object' && err !== null && 'name' in err
          ? String((err as { name?: unknown }).name)
          : '';
      if (name === 'NotAllowedError' || name === 'AbortError') {
        setScreenStatus(captureCapability.isMobileDevice ? 'mobile_ready' : 'denied');
        setScreenError(
          captureCapability.isMobileDevice
            ? 'Live screen share was cancelled. You can upload a phone screenshot or take a work photo anytime.'
            : 'Screen sharing permission was declined. You can enable it anytime while checked in.'
        );
      } else {
        setScreenStatus(captureCapability.isMobileDevice ? 'mobile_ready' : 'error');
        setScreenError(
          captureCapability.isMobileDevice
            ? 'Live screen share is restricted on this mobile browser. Use Upload Screenshot or Take Work Photo instead.'
            : 'Unable to start screen capture on this device.'
        );
      }
      return false;
    }
  }, [
    captureCapability.supportsDisplayMedia,
    captureCapability.isIOS,
    captureCapability.isMobileDevice,
    performCapture,
    stopScreenCapture,
  ]);

  const markActive = useCallback(() => {
    const now = Date.now();
    lastActivityAtMsRef.current = now;
    lastEventRecordMsRef.current = now;
    hadActivityInCurrentMinuteRef.current = true;
    setIdleSeconds(0);
  }, []);

  // Reset shift state when check-in starts or ends
  useEffect(() => {
    if (!isCheckedIn) {
      stopScreenCapture(captureCapability.supportsDisplayMedia ? 'idle' : 'mobile_ready');
      setIdleSeconds(0);
      setActivePercent(100);
      setLastCaptureAtMs(null);
      setNextCaptureInSec(0);
      setCaptureCount(0);
      setScreenError(null);
      setTabSwitchCount(0);
      setTabAwaySeconds(0);
      setMobileReminderDue(false);
      lastCaptureAtMsRef.current = null;
      tabHiddenAtMsRef.current = null;
      accumulatedAwaySecRef.current = 0;
      autoCheckoutFiredForShiftRef.current = null;
      activeBucketsRef.current = 0;
      totalBucketsRef.current = 0;
      hadActivityInCurrentMinuteRef.current = true;
      return;
    }

    const now = Date.now();
    shiftStartedAtMsRef.current = now;
    lastActivityAtMsRef.current = now;
    minuteWindowStartMsRef.current = now;
    mobileReminderSnoozeUntilRef.current = now + SCREENSHOT_INTERVAL_MS;
    hadActivityInCurrentMinuteRef.current = true;
    activeBucketsRef.current = 0;
    totalBucketsRef.current = 0;
    tabHiddenAtMsRef.current = null;
    accumulatedAwaySecRef.current = 0;
    autoCheckoutFiredForShiftRef.current = null;
    setIdleSeconds(0);
    setActivePercent(100);
    setTabSwitchCount(0);
    setTabAwaySeconds(0);
    setMobileReminderDue(false);
    if (isMobileOrFallback) {
      setNextCaptureInSec(Math.round(SCREENSHOT_INTERVAL_MS / 1000));
    }
  }, [isCheckedIn, shiftId, stopScreenCapture, captureCapability.supportsDisplayMedia, isMobileOrFallback]);

  // Mouse, keyboard, touch & pointer listeners (throttled to 1/sec)
  useEffect(() => {
    if (!isCheckedIn) return;

    const onUserInput = () => {
      const now = Date.now();
      if (now - lastEventRecordMsRef.current < 1000) return;
      lastEventRecordMsRef.current = now;
      lastActivityAtMsRef.current = now;
      hadActivityInCurrentMinuteRef.current = true;
      setIdleSeconds((prev) => (prev > 0 ? 0 : prev));
    };

    const events: (keyof WindowEventMap)[] = [
      'mousemove',
      'mousedown',
      'pointerdown',
      'pointermove',
      'keydown',
      'input',
      'wheel',
      'touchstart',
      'touchmove',
      'scroll',
      'focus',
      'pageshow',
    ];
    for (const evt of events) {
      window.addEventListener(evt, onUserInput, { passive: true });
    }
    return () => {
      for (const evt of events) {
        window.removeEventListener(evt, onUserInput);
      }
    };
  }, [isCheckedIn]);

  // Mobile app-switch / background tab tracking + immediate idle catch-up on return
  useEffect(() => {
    if (!isCheckedIn || typeof document === 'undefined') return;

    const onVisibilityChange = () => {
      const now = Date.now();
      if (document.hidden) {
        setIsTabVisible(false);
        if (tabHiddenAtMsRef.current === null) {
          tabHiddenAtMsRef.current = now;
          setTabSwitchCount((c) => c + 1);
        }
      } else {
        setIsTabVisible(true);
        if (tabHiddenAtMsRef.current !== null) {
          const awaySec = Math.max(0, Math.floor((now - tabHiddenAtMsRef.current) / 1000));
          accumulatedAwaySecRef.current += awaySec;
          setTabAwaySeconds(accumulatedAwaySecRef.current);
          tabHiddenAtMsRef.current = null;
        }
        // Catch up immediately in case mobile OS throttled/paused setInterval
        const elapsedIdle = Math.max(0, Math.floor((now - lastActivityAtMsRef.current) / 1000));
        setIdleSeconds(elapsedIdle);
        const evaluated = evaluateIdleState(
          elapsedIdle,
          IDLE_WARNING_SECONDS,
          IDLE_AUTO_CHECKOUT_SECONDS
        );
        if (
          evaluated.shouldAutoCheckOut &&
          shiftId &&
          autoCheckoutFiredForShiftRef.current !== shiftId
        ) {
          autoCheckoutFiredForShiftRef.current = shiftId;
          stopScreenCapture();
          void onAutoCheckOutRef.current(elapsedIdle);
        }
      }
    };

    document.addEventListener('visibilitychange', onVisibilityChange);
    return () => document.removeEventListener('visibilitychange', onVisibilityChange);
  }, [isCheckedIn, shiftId, stopScreenCapture]);

  // 1-second monitor ticker: idle countdown, 10-min auto check-out, 5-min capture / mobile reminder
  useEffect(() => {
    if (!isCheckedIn) return;

    const timer = window.setInterval(() => {
      const now = Date.now();

      // Track live away time while tab/app is backgrounded
      if (tabHiddenAtMsRef.current !== null) {
        const liveAway =
          accumulatedAwaySecRef.current +
          Math.max(0, Math.floor((now - tabHiddenAtMsRef.current) / 1000));
        setTabAwaySeconds(liveAway);
      }

      // Whole-system activity detection via shared entire-screen pixel changes (every 5s)
      if (
        streamRef.current &&
        streamRef.current.active &&
        videoRef.current &&
        now - lastMotionSampleMsRef.current >= 5000
      ) {
        lastMotionSampleMsRef.current = now;
        if (!motionCanvasRef.current) {
          const c = document.createElement('canvas');
          c.width = SCREEN_ACTIVITY_SAMPLE_WIDTH;
          c.height = SCREEN_ACTIVITY_SAMPLE_HEIGHT;
          motionCanvasRef.current = c;
        }
        const currLuma = sampleVideoFrameLuma(videoRef.current, motionCanvasRef.current);
        if (currLuma) {
          if (prevFrameLumaRef.current) {
            const diff = computeScreenFrameChange(prevFrameLumaRef.current, currLuma);
            if (diff.isActive) {
              lastActivityAtMsRef.current = now;
              hadActivityInCurrentMinuteRef.current = true;
              setIdleSeconds((prev) => (prev > 0 ? 0 : prev));
              setLastActivitySource('system_screen');
            }
          }
          prevFrameLumaRef.current = currLuma;
        }
      }

      // Roll 60-second activity buckets
      if (now - minuteWindowStartMsRef.current >= 60_000) {
        totalBucketsRef.current += 1;
        if (hadActivityInCurrentMinuteRef.current) {
          activeBucketsRef.current += 1;
        }
        hadActivityInCurrentMinuteRef.current = false;
        minuteWindowStartMsRef.current = now;
        setActivePercent(
          calculateActivityPercent(activeBucketsRef.current, totalBucketsRef.current)
        );
      }

      const elapsedIdle = Math.max(0, Math.floor((now - lastActivityAtMsRef.current) / 1000));
      setIdleSeconds(elapsedIdle);

      const evaluated = evaluateIdleState(
        elapsedIdle,
        IDLE_WARNING_SECONDS,
        IDLE_AUTO_CHECKOUT_SECONDS
      );

      if (
        evaluated.shouldAutoCheckOut &&
        shiftId &&
        autoCheckoutFiredForShiftRef.current !== shiftId
      ) {
        autoCheckoutFiredForShiftRef.current = shiftId;
        stopScreenCapture();
        void onAutoCheckOutRef.current(elapsedIdle);
        return;
      }

      // 5-minute automatic screen capture when live screen sharing is active
      if (streamRef.current && streamRef.current.active) {
        if (lastCaptureAtMsRef.current) {
          const remainingMs = Math.max(
            0,
            SCREENSHOT_INTERVAL_MS - (now - lastCaptureAtMsRef.current)
          );
          setNextCaptureInSec(Math.ceil(remainingMs / 1000));
        }
        if (
          shouldCaptureScreenshot(lastCaptureAtMsRef.current, now, SCREENSHOT_INTERVAL_MS) &&
          !saveInFlightRef.current
        ) {
          void performCapture('auto_5m');
        }
      } else if (isMobileOrFallback) {
        const anchor = Math.max(
          lastCaptureAtMsRef.current ?? shiftStartedAtMsRef.current,
          mobileReminderSnoozeUntilRef.current - SCREENSHOT_INTERVAL_MS
        );
        const remainingMs = Math.max(0, SCREENSHOT_INTERVAL_MS - (now - anchor));
        setNextCaptureInSec(Math.ceil(remainingMs / 1000));

        const due =
          now >= mobileReminderSnoozeUntilRef.current &&
          shouldShowMobileCaptureReminder({
            isCheckedIn,
            isSharingScreen: false,
            isMobileOrFallback: true,
            lastCaptureAtMs: lastCaptureAtMsRef.current,
            shiftStartedAtMs: shiftStartedAtMsRef.current,
            nowMs: now,
            intervalMs: SCREENSHOT_INTERVAL_MS,
          });
        if (due) {
          setMobileReminderDue((prev) => {
            if (!prev && typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
              try {
                navigator.vibrate([120, 60, 120]);
              } catch {
                // Ignore vibration restrictions
              }
            }
            return true;
          });
        }
      }
    }, 1000);

    return () => window.clearInterval(timer);
  }, [isCheckedIn, shiftId, performCapture, stopScreenCapture, isMobileOrFallback]);

  // Clean up tracks on unmount
  useEffect(() => {
    return () => {
      if (streamRef.current) {
        for (const track of streamRef.current.getTracks()) {
          try {
            track.stop();
          } catch {
            // Ignore cleanup errors
          }
        }
      }
    };
  }, []);

  const idleState: IdleStateEvaluation = evaluateIdleState(
    idleSeconds,
    IDLE_WARNING_SECONDS,
    IDLE_AUTO_CHECKOUT_SECONDS
  );

  return {
    idleState,
    idleSeconds,
    activePercent,
    screenStatus,
    screenError,
    isCapturingScreen: screenStatus === 'active',
    systemScreenTracking: screenStatus === 'active',
    lastActivitySource,
    captureCapability,
    isMobileOrFallback,
    isTabVisible,
    tabSwitchCount,
    tabAwaySeconds,
    mobileReminderDue,
    lastCaptureAtMs,
    nextCaptureInSec,
    captureCount,
    capturingNow,
    startScreenCapture,
    stopScreenCapture,
    captureNow: () => performCapture('manual'),
    uploadScreenshotFile,
    dismissMobileReminder,
    markActive,
  };
}
