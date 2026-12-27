import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';

export type FxSoundType = 'click' | 'hover' | 'success' | 'levelup' | 'tab' | 'error';

interface InteractiveFxContextValue {
  soundEnabled: boolean;
  setSoundEnabled: (enabled: boolean) => void;
  toggleSound: () => void;
  playSound: (type: FxSoundType) => void;
  spawnBurst: (x: number, y: number, palette?: string[], count?: number) => void;
}

const DEFAULT_BURST_COLORS = ['#FECD04', '#0A0A0A', '#F59E0B', '#16A34A', '#0284C7'];

const InteractiveFxContext = createContext<InteractiveFxContextValue>({
  soundEnabled: true,
  setSoundEnabled: () => {},
  toggleSound: () => {},
  playSound: () => {},
  spawnBurst: () => {},
});

interface Particle {
  id: number;
  x: number;
  y: number;
  dx: number;
  dy: number;
  size: number;
  color: string;
  rot: number;
  round: boolean;
}

interface Ripple {
  id: number;
  x: number;
  y: number;
  color: string;
}

function createAudioContext(): AudioContext | null {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;
    return new AudioCtx();
  } catch {
    return null;
  }
}

export function InteractiveFxProvider({ children }: { children: ReactNode }) {
  const [soundEnabled, setSoundEnabledState] = useState<boolean>(() => {
    try {
      const saved = window.localStorage.getItem('akshar_fx_sound');
      return saved === null ? true : saved === '1';
    } catch {
      return true;
    }
  });
  const [particles, setParticles] = useState<Particle[]>([]);
  const [ripples, setRipples] = useState<Ripple[]>([]);
  const audioRef = useRef<AudioContext | null>(null);
  const nextIdRef = useRef(1);
  const soundEnabledRef = useRef(soundEnabled);

  useEffect(() => {
    soundEnabledRef.current = soundEnabled;
    try {
      window.localStorage.setItem('akshar_fx_sound', soundEnabled ? '1' : '0');
    } catch {
      // Ignore storage errors
    }
  }, [soundEnabled]);

  const prefersReducedMotion = () => {
    try {
      return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    } catch {
      return false;
    }
  };

  const setSoundEnabled = useCallback((enabled: boolean) => {
    setSoundEnabledState(enabled);
  }, []);

  const toggleSound = useCallback(() => {
    setSoundEnabledState((prev) => !prev);
  }, []);

  const playSound = useCallback((type: FxSoundType) => {
    if (!soundEnabledRef.current) return;
    if (typeof window === 'undefined') return;
    const ctx = audioRef.current ?? createAudioContext();
    if (!ctx) return;
    audioRef.current = ctx;
    if (ctx.state === 'suspended') {
      void ctx.resume().catch(() => {});
    }

    const now = ctx.currentTime;
    const playTone = (
      freq: number,
      endFreq: number,
      duration: number,
      gainPeak: number,
      oscType: OscillatorType = 'triangle',
      offset = 0
    ) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = oscType;
      osc.frequency.setValueAtTime(freq, now + offset);
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), now + offset + duration);
      gain.gain.setValueAtTime(0.0001, now + offset);
      gain.gain.linearRampToValueAtTime(gainPeak, now + offset + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + offset + duration);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + offset);
      osc.stop(now + offset + duration + 0.02);
    };

    try {
      switch (type) {
        case 'click':
          playTone(540, 260, 0.055, 0.05, 'triangle');
          playTone(980, 740, 0.035, 0.018, 'sine', 0.005);
          break;
        case 'tab':
          playTone(460, 620, 0.06, 0.032, 'sine');
          break;
        case 'hover':
          playTone(680, 720, 0.025, 0.008, 'sine');
          break;
        case 'success':
          playTone(523.25, 523.25, 0.09, 0.045, 'triangle', 0);
          playTone(659.25, 659.25, 0.1, 0.045, 'triangle', 0.06);
          playTone(783.99, 1046.5, 0.18, 0.05, 'sine', 0.12);
          break;
        case 'levelup':
          playTone(523.25, 523.25, 0.12, 0.055, 'triangle', 0);
          playTone(659.25, 659.25, 0.12, 0.055, 'triangle', 0.09);
          playTone(783.99, 783.99, 0.12, 0.055, 'triangle', 0.18);
          playTone(1046.5, 1318.5, 0.28, 0.06, 'sine', 0.27);
          break;
        case 'error':
          playTone(260, 170, 0.12, 0.04, 'sawtooth', 0);
          break;
      }
    } catch {
      // Ignore Web Audio transient errors
    }
  }, []);

  const spawnBurst = useCallback(
    (x: number, y: number, palette = DEFAULT_BURST_COLORS, count = 10) => {
      if (prefersReducedMotion()) return;
      const baseId = nextIdRef.current;
      nextIdRef.current += count + 2;

      const createdParticles: Particle[] = Array.from({ length: count }, (_, idx) => {
        const angle = (Math.PI * 2 * idx) / count + (Math.random() - 0.5) * 0.35;
        const dist = 26 + Math.random() * 34;
        return {
          id: baseId + idx,
          x,
          y,
          dx: Math.cos(angle) * dist,
          dy: Math.sin(angle) * dist,
          size: idx % 3 === 0 ? 7 : 5,
          color: palette[idx % palette.length],
          rot: Math.round((Math.random() - 0.5) * 260),
          round: idx % 2 === 0,
        };
      });

      const ripple: Ripple = {
        id: baseId + count + 1,
        x,
        y,
        color: palette[0] || '#FECD04',
      };

      setParticles((prev) => [...prev.slice(-36), ...createdParticles]);
      setRipples((prev) => [...prev.slice(-6), ripple]);

      window.setTimeout(() => {
        const pIds = new Set(createdParticles.map((p) => p.id));
        setParticles((prev) => prev.filter((p) => !pIds.has(p.id)));
        setRipples((prev) => prev.filter((r) => r.id !== ripple.id));
      }, 620);
    },
    []
  );

  // Global tactile click animation + sound feedback for all buttons & interactive tabs
  useEffect(() => {
    const handlePointerDown = (e: PointerEvent) => {
      const target = e.target as HTMLElement | null;
      if (!target) return;
      const interactive = target.closest('button, a[href], [role="tab"], [data-fx-burst="true"]') as HTMLElement | null;
      if (!interactive) return;
      if (interactive.matches(':disabled') || interactive.getAttribute('aria-disabled') === 'true') return;

      const isTab = interactive.getAttribute('role') === 'tab';
      const isPrimaryFx =
        interactive.dataset.fxBurst === 'true' ||
        interactive.className.toString().includes('FECD04') ||
        interactive.className.toString().includes('fx-btn-primary') ||
        interactive.className.toString().includes('fx-tile');

      playSound(isTab ? 'tab' : 'click');

      if (e.clientX === 0 && e.clientY === 0) return;
      spawnBurst(
        e.clientX,
        e.clientY,
        isPrimaryFx ? ['#FECD04', '#0A0A0A', '#F59E0B', '#FFFFFF'] : ['#FECD04', '#E5B800', '#0A0A0A'],
        isPrimaryFx ? 12 : 6
      );
    };

    document.addEventListener('pointerdown', handlePointerDown, { passive: true });
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
    };
  }, [playSound, spawnBurst]);

  return (
    <InteractiveFxContext.Provider
      value={{
        soundEnabled,
        setSoundEnabled,
        toggleSound,
        playSound,
        spawnBurst,
      }}
    >
      {children}

      {/* Global zero-layout-impact click ripple & spark burst overlay */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-[120] overflow-hidden"
      >
        {ripples.map((r) => (
          <span
            key={r.id}
            className="fx-click-ripple"
            style={{
              left: `${r.x}px`,
              top: `${r.y}px`,
              borderColor: r.color,
            }}
          />
        ))}
        {particles.map((p) => (
          <span
            key={p.id}
            className="fx-click-spark"
            style={{
              left: `${p.x}px`,
              top: `${p.y}px`,
              width: `${p.size}px`,
              height: `${p.size}px`,
              backgroundColor: p.color,
              borderRadius: p.round ? '9999px' : '2px',
              ['--fx-dx' as string]: `${p.dx}px`,
              ['--fx-dy' as string]: `${p.dy}px`,
              ['--fx-rot' as string]: `${p.rot}deg`,
            }}
          />
        ))}
      </div>
    </InteractiveFxContext.Provider>
  );
}

export function useInteractiveFx() {
  return useContext(InteractiveFxContext);
}
