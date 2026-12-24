import { useEffect, useMemo, type CSSProperties } from 'react';
import { Sparkles, Trophy, X, Zap } from 'lucide-react';

export interface XpGainBurst {
  id: number;
  amount: number;
  label: string;
}

export interface LevelUpCelebration {
  id: number;
  level: number;
  levelTitle: string;
}

const CONFETTI_COLORS = [
  '#FECD04',
  '#0A0A0A',
  '#16A34A',
  '#0284C7',
  '#F59E0B',
  '#FFFFFF',
];

function ConfettiBurst({ seed }: { seed: number }) {
  const pieces = useMemo(() => {
    return Array.from({ length: 28 }, (_, i) => {
      const pseudo = Math.sin(seed * 9301 + i * 49297) * 10000;
      const frac = pseudo - Math.floor(pseudo);
      const spread = (i / 27 - 0.5) * 320 + (frac - 0.5) * 90;
      const rot = (i % 2 === 0 ? 1 : -1) * (360 + Math.round(frac * 360));
      const delay = Math.round(frac * 240);
      const dur = 1.8 + frac * 0.9;
      return {
        id: `${seed}-${i}`,
        left: `${10 + (i / 27) * 80}%`,
        color: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
        width: i % 3 === 0 ? 9 : 6,
        height: i % 3 === 0 ? 9 : 12,
        round: i % 4 === 0,
        style: {
          '--confetti-dx': `${Math.round(spread)}px`,
          '--confetti-rot': `${rot}deg`,
          '--confetti-dur': `${dur.toFixed(2)}s`,
          animationDelay: `${delay}ms`,
        } as CSSProperties,
      };
    });
  }, [seed]);

  return (
    <div className="pointer-events-none fixed inset-0 z-[70] overflow-hidden" aria-hidden="true">
      {pieces.map((p) => (
        <span
          key={p.id}
          className="animate-confetti-fall absolute top-[18%] block"
          style={{
            left: p.left,
            width: `${p.width}px`,
            height: `${p.height}px`,
            backgroundColor: p.color,
            borderRadius: p.round ? '9999px' : '2px',
            ...p.style,
          }}
        />
      ))}
    </div>
  );
}

interface XpGainBannerProps {
  burst: XpGainBurst | null;
  onDismiss: () => void;
}

export function XpGainBanner({ burst, onDismiss }: XpGainBannerProps) {
  useEffect(() => {
    if (!burst) return;
    const t = window.setTimeout(onDismiss, 3200);
    return () => window.clearTimeout(t);
  }, [burst, onDismiss]);

  if (!burst) return null;

  return (
    <div
      key={burst.id}
      role="status"
      aria-live="polite"
      className="animate-xp-float fixed top-20 left-1/2 -translate-x-1/2 z-[65] pointer-events-none"
    >
      <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-[#0A0A0A] text-white border border-[#FECD04] shadow-xl">
        <span className="w-6 h-6 rounded-full bg-[#FECD04] text-[#0A0A0A] flex items-center justify-center shrink-0">
          <Zap className="w-3.5 h-3.5" />
        </span>
        <span className="font-mono text-sm font-bold text-[#FECD04] tabular-nums">
          +{burst.amount} XP
        </span>
        <span className="text-xs font-medium text-[#E5E5E5]">{burst.label}</span>
      </div>
    </div>
  );
}

interface LevelUpOverlayProps {
  celebration: LevelUpCelebration | null;
  onDismiss: () => void;
}

export function LevelUpOverlay({ celebration, onDismiss }: LevelUpOverlayProps) {
  useEffect(() => {
    if (!celebration) return;
    const t = window.setTimeout(onDismiss, 5200);
    return () => window.clearTimeout(t);
  }, [celebration, onDismiss]);

  if (!celebration) return null;

  return (
    <>
      <ConfettiBurst seed={celebration.id} />
      <div
        role="dialog"
        aria-modal="false"
        aria-label={`Level up to Level ${celebration.level}`}
        className="fixed inset-0 z-[68] pointer-events-none flex items-center justify-center p-4"
      >
        <div className="animate-badge-pop pointer-events-auto relative bg-[#0A0A0A] text-white border-2 border-[#FECD04] rounded-3xl px-8 py-7 max-w-sm w-full text-center shadow-2xl space-y-4">
          <button
            type="button"
            onClick={onDismiss}
            aria-label="Close celebration"
            className="absolute top-3 right-3 p-1.5 text-[#A3A3A3] hover:text-white rounded-full"
          >
            <X className="w-4 h-4" />
          </button>

          <div className="relative w-20 h-20 mx-auto flex items-center justify-center">
            <span className="animate-celebrate-ring absolute inset-0 rounded-full border-2 border-[#FECD04]" />
            <div className="relative w-20 h-20 rounded-full bg-[#FECD04] text-[#0A0A0A] flex items-center justify-center shadow-lg">
              <Trophy className="w-9 h-9 animate-trophy-float" />
            </div>
          </div>

          <div className="space-y-1">
            <p className="inline-flex items-center gap-1.5 text-xs font-mono font-bold uppercase tracking-widest text-[#FECD04]">
              <Sparkles className="w-3.5 h-3.5" />
              Level Up
            </p>
            <h2 className="font-display text-3xl font-bold tracking-tight tabular-nums">
              Level {celebration.level}
            </h2>
            <p className="text-sm font-semibold text-[#E5E5E5]">{celebration.levelTitle}</p>
            <p className="text-xs text-[#A3A3A3] pt-1">
              Keep up the great momentum — every check-in, activity, and deal fuels your rank.
            </p>
          </div>

          <button
            type="button"
            onClick={onDismiss}
            className="w-full py-2.5 px-4 rounded-xl bg-[#FECD04] hover:bg-[#E5B800] text-[#0A0A0A] text-xs font-bold transition-colors"
          >
            Awesome, let&apos;s go!
          </button>
        </div>
      </div>
    </>
  );
}
