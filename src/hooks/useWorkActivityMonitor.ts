import { useCallback, useEffect, useRef, useState } from 'react';
import {
  calculateActivityPercent,
  evaluateIdleState,
  IDLE_AUTO_CHECKOUT_SECONDS,
  IDLE_WARNING_SECONDS,
  SCREENSHOT_INTERVAL_MS,
  SCREENSHOT_MAX_DATA_URL_LENGTH,
  shouldCaptureScreenshot,
  type IdleStateEvaluation,
} from '../lib/domain';
import type { ScreenshotCaptureSource } from '../types/crm';

export type ScreenCaptureStatus =
  | 'idle'
  | 'active'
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
];

function captureVideoFrameAsJpeg(video: HTMLVideoElement): string | null {
  if (!video.videoWidth || !video.videoHeight) return null;
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  for (const profile of COMPRESSION_PROFILES) {
    const scale = Math.min(1, profile.maxWidth / video.videoWidth);
    const width = Math.max(160, Math.round(video.videoWidth * scale));
    const height = Math.max(90, Math.round(video.videoHeight * scale));
    canvas.width = width;
    canvas.height = height;
    ctx.drawImage(video, 0, 0, width, height);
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

export function useWorkActivityMonitor({
  isCheckedIn,
  shiftId,
  onSaveScreenshot,
  onAutoCheckOut,
}: UseWorkActivityMonitorOptions) {
  const [idleSeconds, setIdleSeconds] = useState(0);
  const [activePercent, setActivePercent] = useState(100);
  const [screenStatus, setScreenStatus] = useState<ScreenCaptureStatus>('idle');
  const [screenError, setScreenError] = useState<string | null>(null);
  const [lastCaptureAtMs, setLastCaptureAtMs] = useState<number | null>(null);
  const [nextCaptureInSec, setNextCaptureInSec] = useState(0);
  const [captureCount, setCaptureCount] = useState(0);
  const [capturingNow, setCapturingNow] = useState(false);

  const streamRef = useRef<MediaStream | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const lastActivityAtMsRef = useRef<number>(Date.now());
  const lastEventRecordMsRef = useRef<number>(0);
  const lastCaptureAtMsRef = useRef<number | null>(null);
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

  const stopScreenCapture = useCallback((nextStatus: ScreenCaptureStatus = 'stopped') => {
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
    setScreenStatus((prev) => (prev === 'unsupported' ? prev : nextStatus));
    setNextCaptureInSec(0);
  }, []);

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
        setScreenError(null);
        return true;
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
    [stopScreenCapture]
  );

  const startScreenCapture = useCallback(async (): Promise<boolean> => {
    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getDisplayMedia) {
      setScreenStatus('unsupported');
      setScreenError(
        'Screen sharing is not supported in this browser. Use a desktop browser to enable 5-minute captures.'
      );
      return false;
    }

    stopScreenCapture('idle');
    setScreenError(null);

    try {
      const stream = await navigator.mediaDevices.getDisplayMedia({
        video: {
          frameRate: { ideal: 1, max: 5 },
        },
        audio: false,
      });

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

      const [videoTrack] = stream.getVideoTracks();
      if (videoTrack) {
        videoTrack.addEventListener(
          'ended',
          () => {
            stopScreenCapture('stopped');
          },
          { once: true }
        );
      }

      // Give the browser a moment to paint the first frame, then capture the check-in frame.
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
        setScreenStatus('denied');
        setScreenError(
          'Screen sharing permission was declined. You can enable it anytime while checked in.'
        );
      } else {
        setScreenStatus('error');
        setScreenError('Unable to start screen capture on this device.');
      }
      return false;
    }
  }, [performCapture, stopScreenCapture]);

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
      stopScreenCapture('idle');
      setIdleSeconds(0);
      setActivePercent(100);
      setLastCaptureAtMs(null);
      setNextCaptureInSec(0);
      setCaptureCount(0);
      setScreenError(null);
      lastCaptureAtMsRef.current = null;
      autoCheckoutFiredForShiftRef.current = null;
      activeBucketsRef.current = 0;
      totalBucketsRef.current = 0;
      hadActivityInCurrentMinuteRef.current = true;
      return;
    }

    const now = Date.now();
    lastActivityAtMsRef.current = now;
    minuteWindowStartMsRef.current = now;
    hadActivityInCurrentMinuteRef.current = true;
    activeBucketsRef.current = 0;
    totalBucketsRef.current = 0;
    autoCheckoutFiredForShiftRef.current = null;
    setIdleSeconds(0);
    setActivePercent(100);
  }, [isCheckedIn, shiftId, stopScreenCapture]);

  // Mouse & keyboard listeners (throttled to 1/sec)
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
      'keydown',
      'wheel',
      'touchstart',
      'scroll',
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

  // 1-second monitor ticker: idle countdown, 10-min auto check-out, 5-min screenshot capture
  useEffect(() => {
    if (!isCheckedIn) return;

    const timer = window.setInterval(() => {
      const now = Date.now();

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

      // Fire auto check-out once per shift at 10 minutes of inactivity
      if (
        evaluated.shouldAutoCheckOut &&
        shiftId &&
        autoCheckoutFiredForShiftRef.current !== shiftId
      ) {
        autoCheckoutFiredForShiftRef.current = shiftId;
        stopScreenCapture('stopped');
        void onAutoCheckOutRef.current(elapsedIdle);
        return;
      }

      // 5-minute automatic screen capture when screen sharing is active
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
      }
    }, 1000);

    return () => window.clearInterval(timer);
  }, [isCheckedIn, shiftId, performCapture, stopScreenCapture]);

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
    lastCaptureAtMs,
    nextCaptureInSec,
    captureCount,
    capturingNow,
    startScreenCapture,
    stopScreenCapture,
    captureNow: () => performCapture('manual'),
    markActive,
  };
}
