import { useState } from 'react';
import { AksharLogo } from './AksharLogo';
import { GoogleSignInButton } from './GoogleSignInButton';

interface SignedOutLandingProps {
  onSignIn: () => void;
  isSigningIn: boolean;
  notice: string | null;
}

export function SignedOutLanding({ onSignIn, isSigningIn, notice }: SignedOutLandingProps) {
  const [mode, setMode] = useState<'signin' | 'signup'>('signin');

  return (
    <div className="min-h-screen bg-[#F7F7F5] text-[#0A0A0A] flex flex-col items-center justify-center px-5 py-10">
      <main className="w-full max-w-[420px]">
        <div className="bg-white border border-[#E5E5E2] rounded-lg overflow-hidden">
          <div className="h-1 w-full bg-[#FECD04]" aria-hidden="true" />
          <div className="px-8 pt-6 pb-8">
            <div className="flex justify-center">
              <AksharLogo variant="light" className="w-[176px] h-[58px]" />
            </div>

            <div
              role="tablist"
              aria-label="Account access"
              className="mt-6 grid grid-cols-2 gap-1 p-1 bg-[#F2F2EE] rounded-md"
            >
              <button
                type="button"
                role="tab"
                aria-selected={mode === 'signin'}
                onClick={() => setMode('signin')}
                className={`py-2 text-xs font-semibold rounded transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0A0A0A] ${
                  mode === 'signin'
                    ? 'bg-[#0A0A0A] text-white'
                    : 'text-[#525252] hover:text-[#0A0A0A]'
                }`}
              >
                Sign in
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={mode === 'signup'}
                onClick={() => setMode('signup')}
                className={`py-2 text-xs font-semibold rounded transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0A0A0A] ${
                  mode === 'signup'
                    ? 'bg-[#0A0A0A] text-white'
                    : 'text-[#525252] hover:text-[#0A0A0A]'
                }`}
              >
                Create account
              </button>
            </div>

            <div className="mt-6 text-center">
              <h1 className="font-display text-xl font-semibold tracking-tight text-[#0A0A0A]">
                {mode === 'signin' ? 'Welcome back' : 'Create your workspace'}
              </h1>
              <p className="mt-1.5 text-sm text-[#525252] leading-relaxed">
                {mode === 'signin'
                  ? 'Access Akshar OS for ADCA, SB, and SBS.'
                  : 'Sign up with Google to activate your agency OS.'}
              </p>
            </div>

            <div className="mt-6 flex justify-center">
              <GoogleSignInButton
                onClick={onSignIn}
                disabled={isSigningIn}
                label={mode === 'signin' ? 'Sign in with Google' : 'Sign up with Google'}
              />
            </div>

            {notice && (
              <p role="alert" className="mt-4 text-center text-xs text-[#B91C1C]">
                {notice}
              </p>
            )}

            <p className="mt-6 pt-5 border-t border-[#ECECE8] text-center text-[11px] leading-relaxed text-[#666666]">
              Connects Google Calendar, Meet, Gmail &amp; Drive for your active session only.
            </p>
          </div>
        </div>

        <footer className="mt-6 flex items-center justify-center gap-2 text-[11px] text-[#666666]">
          <span>Akshar Digital Creative Agency</span>
          <span aria-hidden="true">·</span>
          <span className="font-mono">ADCA · SB · SBS</span>
        </footer>
      </main>
    </div>
  );
}
