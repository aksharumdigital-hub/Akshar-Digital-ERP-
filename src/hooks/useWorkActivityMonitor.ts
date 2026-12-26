import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ACTIVITY_AWAY_THRESHOLD_SECONDS,
  ACTIVITY_HEARTBEAT_INTERVAL_MS,
  ACTIVITY_IDLE_THRESHOLD_SECONDS,
  ACTIVITY_STATUS_CHANGE_DEBOUNCE_MS,
  calculatePresenceActivityPercent,
  evaluateWorkPresence,
  shouldSyncPresenceHeartbeat,
} from '../lib/domain';
import type { WorkActivityStatus } from '../types/crm';

export interface WorkPresenceSyncPayload {
  date: string;
  status: WorkActivityStatus;
  isCheckedIn: boolean;
  lastActiveMs: number;
  lastUpdatedMs: number;
  activeMinutesToday: number;
  idleMinutesToday: number;
  activityPercent: number;
}

interface UseWorkActivityMonitorOptions {
  userId: string | null;
  isCheckedIn: boolean;
  shiftId: string | null;
  onSyncPresence: (payload: WorkPresenceSyncPayload, options?: { force?: boolean }) => Promise<void>;
}

interface StoredDailyActivity {
  activeSeconds: number;
  idleSeconds: number;
  lastActiveMs: number;
}

const TICK_INTERVAL_MS = 15_000;

function getTodayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

function getStorageKey(userId: string, dateIso: string): string {
  return `akshar_work_activity_${userId}_${dateIso}`;
}

function loadDailyActivity(userId: string | null, dateIso: string): StoredDailyActivity {
  if (!userId || typeof window === 'undefined') {
    return { activeSeconds: 0, idleSeconds: 0, lastActiveMs: Date.now() };
  }
  try {
    const raw = window.localStorage.getItem(getStorageKey(userId, dateIso));
    if (!raw) return { activeSeconds: 0, idleSeconds: 0, lastActiveMs: Date.now() };
    const parsed = JSON.parse(raw) as Partial<StoredDailyActivity>;
    return {
      activeSeconds:
        typeof parsed.activeSeconds === 'number' && Number.isFinite(parsed.activeSeconds)
          ? Math.max(0, Math.min(86_400, parsed.activeSeconds))
          : 0,
      idleSeconds:
        typeof parsed.idleSeconds === 'number' && Number.isFinite(parsed.idleSeconds)
          ? Math.max(0, Math.min(86_400, parsed.idleSeconds))
          : 0,
      lastActiveMs:
        typeof parsed.lastActiveMs === 'number' && Number.isFinite(parsed.lastActiveMs) && parsed.lastActiveMs > 0
          ? parsed.lastActiveMs
          : Date.now(),
    };
  } catch {
    return { activeSeconds: 0, idleSeconds: 0, lastActiveMs: Date.now() };
  }
}

function saveDailyActivity(userId: string | null, dateIso: string, data: StoredDailyActivity): void {
  if (!userId || typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(getStorageKey(userId, dateIso), JSON.stringify(data));
  } catch {
    // Ignore storage quota or private-mode restrictions
  }
}

/**
 * Lightweight active-work presence monitor:
 * - Zero screenshots, zero screen-share prompts, zero 10-minute auto check-out.
 * - Tracks mouse, keyboard, touch, scroll, and tab visibility in memory + localStorage.
 * - Writes 1 tiny presence doc only on check-in/out, status change (60s debounce), or every 5 min max.
 */
export function useWorkActivityMonitor({
  userId,
  isCheckedIn,
  shiftId,
  onSyncPresence,
}: UseWorkActivityMonitorOptions) {
  const initialDate = getTodayIso();
  const initialStored = loadDailyActivity(userId, initialDate);

  const [status, setStatus] = useState<WorkActivityStatus>(isCheckedIn ? 'active' : 'offline');
  const [idleSeconds, setIdleSeconds] = useState(0);
  const [activeMinutesToday, setActiveMinutesToday] = useState(
    Math.round(initialStored.activeSeconds / 60)
  );
  const [idleMinutesToday, setIdleMinutesToday] = useState(
    Math.round(initialStored.idleSeconds / 60)
  );
  const [activityPercent, setActivityPercent] = useState(
    calculatePresenceActivityPercent(
      Math.round(initialStored.activeSeconds / 60),
      Math.round(initialStored.idleSeconds / 60)
    )
  );
  const [lastActiveMs, setLastActiveMs] = useState(initialStored.lastActiveMs);
  const [lastSyncedMs, setLastSyncedMs] = useState<number | null>(null);

  const dayIsoRef = useRef(initialDate);
  const activeSecondsRef = useRef(initialStored.activeSeconds);
  const idleSecondsTodayRef = useRef(initialStored.idleSeconds);
  const lastActiveMsRef = useRef(Date.now());
  const lastTickMsRef = useRef(Date.now());
  const lastEventRecordMsRef = useRef(0);
  const hiddenAtMsRef = useRef<number | null>(
    typeof document !== 'undefined' && document.hidden ? Date.now() : null
  );
  const lastSyncMsRef = useRef<number | null>(null);
  const lastSyncedStatusRef = useRef<WorkActivityStatus | null>(null);
  const syncInFlightRef = useRef(false);

  const onSyncPresenceRef = useRef(onSyncPresence);
  onSyncPresenceRef.current = onSyncPresence;

  const ensureDayRollover = useCallback(
    (nowMs: number) => {
      const todayIso = new Date(nowMs).toISOString().slice(0, 10);
      if (dayIsoRef.current !== todayIso) {
        dayIsoRef.current = todayIso;
        const stored = loadDailyActivity(userId, todayIso);
        activeSecondsRef.current = stored.activeSeconds;
        idleSecondsTodayRef.current = stored.idleSeconds;
        const activeMin = Math.round(stored.activeSeconds / 60);
        const idleMin = Math.round(stored.idleSeconds / 60);
        setActiveMinutesToday(activeMin);
        setIdleMinutesToday(idleMin);
        setActivityPercent(calculatePresenceActivityPercent(activeMin, idleMin));
      }
      return todayIso;
    },
    [userId]
  );

  const buildPayload = useCallback(
    (nextStatus: WorkActivityStatus, checkedIn: boolean, nowMs: number): WorkPresenceSyncPayload => {
      const date = ensureDayRollover(nowMs);
      const activeMin = Math.round(activeSecondsRef.current / 60);
      const idleMin = Math.round(idleSecondsTodayRef.current / 60);
      return {
        date,
        status: nextStatus,
        isCheckedIn: checkedIn,
        lastActiveMs: Math.floor(lastActiveMsRef.current || nowMs),
        lastUpdatedMs: Math.floor(nowMs),
        activeMinutesToday: activeMin,
        idleMinutesToday: idleMin,
        activityPercent: calculatePresenceActivityPercent(activeMin, idleMin),
      };
    },
    [ensureDayRollover]
  );

  const maybeSync = useCallback(
    async (nextStatus: WorkActivityStatus, checkedIn: boolean, nowMs: number, force = false) => {
      if (!userId || syncInFlightRef.current) return;
      const shouldSync = shouldSyncPresenceHeartbeat({
        lastSyncMs: lastSyncMsRef.current,
        lastSyncedStatus: lastSyncedStatusRef.current,
        nextStatus,
        nowMs,
        force,
        heartbeatIntervalMs: ACTIVITY_HEARTBEAT_INTERVAL_MS,
        statusDebounceMs: ACTIVITY_STATUS_CHANGE_DEBOUNCE_MS,
      });
      if (!shouldSync) return;

      syncInFlightRef.current = true;
      const payload = buildPayload(nextStatus, checkedIn, nowMs);
      try {
        await onSyncPresenceRef.current(payload, { force });
        lastSyncMsRef.current = nowMs;
        lastSyncedStatusRef.current = nextStatus;
        setLastSyncedMs(nowMs);
      } catch {
        // Error handling (incl. quota backoff) happens inside onSyncPresence
      } finally {
        syncInFlightRef.current = false;
      }
    },
    [userId, buildPayload]
  );

  const syncNow = useCallback(
    async (override?: { isCheckedIn?: boolean; status?: WorkActivityStatus }) => {
      const nowMs = Date.now();
      const targetCheckedIn = override?.isCheckedIn ?? isCheckedIn;
      const targetStatus: WorkActivityStatus =
        override?.status ?? (targetCheckedIn ? 'active' : 'offline');
      if (targetStatus === 'active') {
        lastActiveMsRef.current = nowMs;
        setLastActiveMs(nowMs);
        setIdleSeconds(0);
      }
      setStatus(targetStatus);
      await maybeSync(targetStatus, targetCheckedIn, nowMs, true);
    },
    [isCheckedIn, maybeSync]
  );

  const markActive = useCallback(() => {
    const nowMs = Date.now();
    lastActiveMsRef.current = nowMs;
    lastEventRecordMsRef.current = nowMs;
    setLastActiveMs(nowMs);
    setIdleSeconds(0);
    if (isCheckedIn) {
      setStatus('active');
      void maybeSync('active', true, nowMs, false);
    }
  }, [isCheckedIn, maybeSync]);

  // Load persisted daily totals whenever user changes
  useEffect(() => {
    const todayIso = getTodayIso();
    dayIsoRef.current = todayIso;
    const stored = loadDailyActivity(userId, todayIso);
    activeSecondsRef.current = stored.activeSeconds;
    idleSecondsTodayRef.current = stored.idleSeconds;
    const activeMin = Math.round(stored.activeSeconds / 60);
    const idleMin = Math.round(stored.idleSeconds / 60);
    setActiveMinutesToday(activeMin);
    setIdleMinutesToday(idleMin);
    setActivityPercent(calculatePresenceActivityPercent(activeMin, idleMin));
    setLastActiveMs(stored.lastActiveMs);
    lastSyncMsRef.current = null;
    lastSyncedStatusRef.current = null;
    setLastSyncedMs(null);
  }, [userId]);

  // Update baseline status when shift check-in state changes (no auto-checkout ever)
  useEffect(() => {
    const nowMs = Date.now();
    lastTickMsRef.current = nowMs;
    if (!isCheckedIn) {
      setStatus('offline');
      setIdleSeconds(0);
      hiddenAtMsRef.current = null;
      return;
    }

    lastActiveMsRef.current = nowMs;
    setLastActiveMs(nowMs);
    setIdleSeconds(0);
    setStatus('active');
    hiddenAtMsRef.current =
      typeof document !== 'undefined' && document.hidden ? nowMs : null;
  }, [isCheckedIn, shiftId]);

  // Lightweight passive input listeners (throttled to 1/sec in memory only, zero DB writes)
  useEffect(() => {
    if (!isCheckedIn) return;

    const onUserInput = () => {
      const nowMs = Date.now();
      if (nowMs - lastEventRecordMsRef.current < 1000) return;
      lastEventRecordMsRef.current = nowMs;
      lastActiveMsRef.current = nowMs;
      setLastActiveMs(nowMs);
      setIdleSeconds((prev) => (prev > 0 ? 0 : prev));
      setStatus((prev) => (prev === 'active' ? prev : 'active'));
    };

    const events: (keyof WindowEventMap)[] = [
      'mousemove',
      'mousedown',
      'pointerdown',
      'keydown',
      'input',
      'wheel',
      'touchstart',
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

  // Tab visibility tracking (detects away state without interrupting employee shift)
  useEffect(() => {
    if (!isCheckedIn || typeof document === 'undefined') return;

    const onVisibilityChange = () => {
      const nowMs = Date.now();
      if (document.hidden) {
        if (hiddenAtMsRef.current === null) {
          hiddenAtMsRef.current = nowMs;
        }
      } else {
        hiddenAtMsRef.current = null;
        const elapsedIdle = Math.max(0, Math.floor((nowMs - lastActiveMsRef.current) / 1000));
        setIdleSeconds(elapsedIdle);
        const nextStatus = evaluateWorkPresence({
          isCheckedIn: true,
          idleSeconds: elapsedIdle,
          isHidden: false,
          hiddenSeconds: 0,
          idleThresholdSeconds: ACTIVITY_IDLE_THRESHOLD_SECONDS,
          awayThresholdSeconds: ACTIVITY_AWAY_THRESHOLD_SECONDS,
        });
        setStatus(nextStatus);
        void maybeSync(nextStatus, true, nowMs, false);
      }
    };

    document.addEventListener('visibilitychange', onVisibilityChange);
    return () => document.removeEventListener('visibilitychange', onVisibilityChange);
  }, [isCheckedIn, maybeSync]);

  // 15-second local ticker + throttled heartbeat sync (max 1 write per 5 min or debounced status change)
  useEffect(() => {
    if (!isCheckedIn) return;

    const timer = window.setInterval(() => {
      const nowMs = Date.now();
      const todayIso = ensureDayRollover(nowMs);
      const rawDeltaSec = Math.max(0, (nowMs - lastTickMsRef.current) / 1000);
      lastTickMsRef.current = nowMs;
      // Cap catch-up delta so sleep/hibernate doesn't distort daily active counters
      const deltaSec = Math.min(rawDeltaSec, 120);

      const isHidden = typeof document !== 'undefined' && document.hidden;
      const hiddenSeconds =
        isHidden && hiddenAtMsRef.current !== null
          ? Math.max(0, Math.floor((nowMs - hiddenAtMsRef.current) / 1000))
          : 0;
      const elapsedIdle = Math.max(0, Math.floor((nowMs - lastActiveMsRef.current) / 1000));
      setIdleSeconds(elapsedIdle);

      const nextStatus = evaluateWorkPresence({
        isCheckedIn: true,
        idleSeconds: elapsedIdle,
        isHidden,
        hiddenSeconds,
        idleThresholdSeconds: ACTIVITY_IDLE_THRESHOLD_SECONDS,
        awayThresholdSeconds: ACTIVITY_AWAY_THRESHOLD_SECONDS,
      });
      setStatus(nextStatus);

      if (nextStatus === 'active') {
        activeSecondsRef.current += deltaSec;
      } else {
        idleSecondsTodayRef.current += deltaSec;
      }

      const activeMin = Math.round(activeSecondsRef.current / 60);
      const idleMin = Math.round(idleSecondsTodayRef.current / 60);
      setActiveMinutesToday(activeMin);
      setIdleMinutesToday(idleMin);
      setActivityPercent(calculatePresenceActivityPercent(activeMin, idleMin));

      saveDailyActivity(userId, todayIso, {
        activeSeconds: activeSecondsRef.current,
        idleSeconds: idleSecondsTodayRef.current,
        lastActiveMs: lastActiveMsRef.current,
      });

      void maybeSync(nextStatus, true, nowMs, false);
    }, TICK_INTERVAL_MS);

    return () => window.clearInterval(timer);
  }, [isCheckedIn, userId, ensureDayRollover, maybeSync]);

  return {
    status,
    idleSeconds,
    activeMinutesToday,
    idleMinutesToday,
    activePercent: activityPercent,
    lastActiveMs,
    lastSyncedMs,
    markActive,
    syncNow,
  };
}
