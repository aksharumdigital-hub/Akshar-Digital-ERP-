import { useEffect, useState } from 'react';
import { AksharLogo } from './AksharLogo';

interface LoadingScreenProps {
  message?: string;
  subtitle?: string;
  progress?: number;
}

const BOOT_PHASES = [
  'Initializing Akshar Group workspace',
  'Synchronizing CRM, Field & Service modules',
  'Calibrating 3D command viewport',
  'Ready for takeoff',
];

export function LoadingScreen({
  message,
  subtitle = 'Akshar Group of Companies · Unified Operations Suite',
  progress,
}: LoadingScreenProps) {
  const [phaseIdx, setPhaseIdx] = useState(0);
  const [autoProgress, setAutoProgress] = useState(18);

  useEffect(() => {
    const phaseTimer = window.setInterval(() => {
      setPhaseIdx((prev) => (prev + 1) % BOOT_PHASES.length);
    }, 950);
    const progTimer = window.setInterval(() => {
      setAutoProgress((prev) => (prev >= 92 ? 92 : prev + Math.max(2, Math.round((96 - prev) * 0.18))));
    }, 180);
    return () => {
      window.clearInterval(phaseTimer);
      window.clearInterval(progTimer);
    };
  }, []);

  const displayProgress = typeof progress === 'number' ? Math.max(0, Math.min(100, progress)) : autoProgress;
  const activeMessage = message || BOOT_PHASES[phaseIdx];

  return (
    <div
      className="fixed inset-0 z-[100] bg-[#0A0A0A] text-white flex flex-col items-center justify-center px-6 overflow-hidden"
      role="status"
      aria-live="polite"
      aria-label={activeMessage}
    >
      {/* Subtle geometric studio radial glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'radial-gradient(circle at 50% 42%, rgba(254,205,4,0.16) 0%, rgba(254,205,4,0.03) 34%, transparent 66%)',
        }}
      />

      <div className="relative z-10 flex flex-col items-center text-center max-w-sm w-full gap-7">
        {/* 3D Orbital Core Loader */}
        <div className="relative w-32 h-32 flex items-center justify-center fx-loader-stage">
          <div className="fx-loader-ring fx-loader-ring-1" aria-hidden="true" />
          <div className="fx-loader-ring fx-loader-ring-2" aria-hidden="true" />
          <div className="fx-loader-ring fx-loader-ring-3" aria-hidden="true" />
          <div className="relative w-16 h-16 rounded-2xl bg-[#141414] border border-[#FECD04]/50 flex items-center justify-center shadow-[0_0_40px_rgba(254,205,4,0.2)] fx-loader-core">
            <AksharLogo variant="mark-dark" className="w-9 h-9" />
          </div>
        </div>

        {/* Wordmark & phase message */}
        <div className="space-y-2">
          <h1 className="font-display text-xl font-semibold tracking-tight text-white">
            Akshar Group Command
          </h1>
          <p className="text-xs text-[#A3A3A3] tracking-wide">{subtitle}</p>
        </div>

        {/* Animated Progress Track */}
        <div className="w-full space-y-2.5">
          <div className="h-1.5 w-full rounded-full bg-[#1F1F1F] overflow-hidden border border-[#2A2A2A]">
            <div
              className="h-full rounded-full bg-gradient-to-r from-[#E5B800] via-[#FECD04] to-[#FFF08A] transition-all duration-300 ease-out xp-bar-shimmer"
              style={{ width: `${displayProgress}%` }}
            />
          </div>
          <div className="flex items-center justify-between text-[11px] font-mono text-[#A3A3A3]">
            <span className="truncate pr-2">{activeMessage}</span>
            <span className="text-[#FECD04] font-semibold tabular-nums shrink-0">
              {Math.round(displayProgress)}%
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
