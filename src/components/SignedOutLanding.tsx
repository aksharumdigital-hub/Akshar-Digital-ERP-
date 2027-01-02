import { useState, type FormEvent } from 'react';
import { Eye, EyeOff, Volume2, VolumeX } from 'lucide-react';
import { useInteractiveFx } from './InteractiveFxProvider';
import { LanguageSelector, useLanguage } from '../lib/i18n';

interface SignedOutLandingProps {
  onSignIn: (email: string, password: string) => Promise<void>;
  onSignUp: (fullName: string, email: string, password: string) => Promise<void>;
  onResetPassword: (email: string) => Promise<void>;
  isSubmitting: boolean;
  notice: string | null;
  successNotice: string | null;
  onClearNotices: () => void;
}

export function SignedOutLanding({
  onSignIn,
  onSignUp,
  onResetPassword,
  isSubmitting,
  notice,
  successNotice,
  onClearNotices,
}: SignedOutLandingProps) {
  const { t } = useLanguage();
  const { soundEnabled, toggleSound, playSound } = useInteractiveFx();
  const [mode, setMode] = useState<'signin' | 'signup' | 'reset'>('signin');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);

  const switchMode = (next: 'signin' | 'signup' | 'reset') => {
    playSound('tab');
    setMode(next);
    setLocalError(null);
    onClearNotices();
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setLocalError(null);
    onClearNotices();

    const cleanEmail = email.trim();
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      playSound('error');
      setLocalError('Please enter a valid email address.');
      return;
    }

    if (mode === 'reset') {
      playSound('click');
      await onResetPassword(cleanEmail);
      return;
    }

    if (password.length < 6) {
      playSound('error');
      setLocalError('Password must be at least 6 characters long.');
      return;
    }

    if (mode === 'signup') {
      if (!fullName.trim()) {
        playSound('error');
        setLocalError('Please enter your full name.');
        return;
      }
      if (password !== confirmPassword) {
        playSound('error');
        setLocalError('Passwords do not match.');
        return;
      }
      playSound('success');
      await onSignUp(fullName.trim(), cleanEmail, password);
      return;
    }

    playSound('click');
    await onSignIn(cleanEmail, password);
  };

  const errorMessage = localError || notice;

  return (
    <div className="relative min-h-screen bg-[#F7F7F5] text-[#0A0A0A] flex flex-col lg:flex-row items-center justify-center">
      {/* Top utility controls */}
      <div className="absolute top-4 right-4 sm:top-6 sm:right-6 z-20 flex items-center gap-2">
        <button
          type="button"
          onClick={toggleSound}
          aria-label={soundEnabled ? 'Mute sound effects' : 'Enable sound effects'}
          title={soundEnabled ? 'Mute sound effects' : 'Enable sound effects'}
          className="inline-flex items-center justify-center w-9 h-9 rounded-md bg-white border border-[#E5E5E2] text-[#525252] hover:text-[#0A0A0A] hover:border-[#0A0A0A] transition-colors"
        >
          {soundEnabled ? (
            <Volume2 className="w-4 h-4 fx-icon-anim" aria-hidden="true" />
          ) : (
            <VolumeX className="w-4 h-4" aria-hidden="true" />
          )}
        </button>
        <div className="bg-white rounded-md">
          <LanguageSelector compact />
        </div>
      </div>

      {/* Split Editorial Showcase + Crisp Auth Card */}
      <div className="relative z-10 w-full max-w-[1160px] mx-auto px-4 sm:px-8 pt-20 pb-10 sm:py-16 lg:py-10 flex flex-col lg:flex-row items-center justify-between gap-8 sm:gap-10 lg:gap-14">
        {/* Left: Akshar Group Narrative */}
        <section className="w-full min-w-0 max-w-lg text-center lg:text-left space-y-4 sm:space-y-5">
          <p className="text-xs font-medium tracking-wide text-[#8A6D00]">
            Akshar Group of Companies
          </p>

          <h1 className="font-display text-3xl sm:text-4xl lg:text-5xl font-semibold tracking-tight text-[#0A0A0A] leading-[1.08] text-balance">
            Akshar <span className="underline decoration-[#FECD04] decoration-4 underline-offset-4">Sutra</span>.
          </h1>

          <p className="text-sm sm:text-base text-[#525252] leading-relaxed">
            Unify CRM, proposals, client approvals, creative production, team capacity, payroll, GST billing, and live P&amp;L analytics in one agency platform.
          </p>

          <div className="pt-4 grid grid-cols-3 gap-3 sm:gap-4 border-t border-[#E5E5E2] max-w-md mx-auto lg:mx-0 text-center lg:text-left">
            <div>
              <p className="font-display text-lg font-semibold text-[#0A0A0A] tabular-nums">5</p>
              <p className="text-[11px] font-medium text-[#666666]">Core ERP modules</p>
            </div>
            <div>
              <p className="font-display text-lg font-semibold text-[#0A0A0A] tabular-nums">7</p>
              <p className="text-[11px] font-medium text-[#666666]">RBAC role tiers</p>
            </div>
            <div>
              <p className="font-display text-lg font-semibold text-[#0A0A0A] tabular-nums">3</p>
              <p className="text-[11px] font-medium text-[#666666]">Business units</p>
            </div>
          </div>
        </section>

        {/* Right: Crisp Solid Auth Card */}
        <main className="w-full min-w-0 max-w-[420px] shrink-0">
          <div className="bg-white text-[#0A0A0A] border border-[#E5E5E2] rounded-xl overflow-hidden shadow-[0_12px_32px_rgba(10,10,10,0.08)]">
            <div className="h-1 w-full bg-[#FECD04]" aria-hidden="true" />
            <div className="px-5 sm:px-8 pt-6 pb-7 sm:pb-8">
              <div className="flex flex-col items-center text-center">
                <span className="font-display text-2xl font-bold tracking-tight text-[#0A0A0A]">
                  Akshar Sutra
                </span>
                <span className="mt-1 font-mono text-[10px] uppercase tracking-[0.18em] text-[#8A6D00]">
                  Akshar Group of Companies
                </span>
              </div>

              {mode !== 'reset' && (
                <div
                  role="tablist"
                  aria-label="Account access"
                  className="mt-6 grid grid-cols-2 gap-1 p-1 bg-[#F2F2EE] rounded-md"
                >
                  <button
                    type="button"
                    role="tab"
                    aria-selected={mode === 'signin'}
                    onClick={() => switchMode('signin')}
                    className={`py-2 px-2 text-xs font-semibold rounded whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0A0A0A] ${
                      mode === 'signin'
                        ? 'bg-[#0A0A0A] text-[#FECD04]'
                        : 'text-[#525252] hover:text-[#0A0A0A]'
                    }`}
                  >
                    {t('action.signIn')}
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={mode === 'signup'}
                    onClick={() => switchMode('signup')}
                    className={`py-2 px-2 text-xs font-semibold rounded whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0A0A0A] ${
                      mode === 'signup'
                        ? 'bg-[#0A0A0A] text-[#FECD04]'
                        : 'text-[#525252] hover:text-[#0A0A0A]'
                    }`}
                  >
                    {t('action.createAccount')}
                  </button>
                </div>
              )}

              <div className="mt-6 text-center">
                <h2 className="font-display text-xl font-semibold tracking-tight text-[#0A0A0A]">
                  {mode === 'signin'
                    ? 'Welcome back'
                    : mode === 'signup'
                    ? 'Create your account'
                    : 'Reset password'}
                </h2>
                <p className="mt-1 text-sm text-[#525252] leading-relaxed">
                  {mode === 'signin'
                    ? 'Sign in to access Akshar Sutra.'
                    : mode === 'signup'
                    ? 'Set up your account to access Akshar Sutra.'
                    : 'Enter your email and we will send a reset link.'}
                </p>
              </div>

              <form onSubmit={(e) => void handleSubmit(e)} noValidate className="mt-6 space-y-4">
                {mode === 'signup' && (
                  <div>
                    <label
                      htmlFor="auth-fullname"
                      className="block text-xs font-medium text-[#525252] mb-1.5"
                    >
                      {t('auth.fullName')}
                    </label>
                    <input
                      id="auth-fullname"
                      type="text"
                      autoComplete="name"
                      required
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="Your name"
                      className="w-full px-3 py-2.5 text-sm bg-white border border-[#D4D4CF] rounded-md text-[#0A0A0A] placeholder:text-[#8A8A85] focus:outline-none focus:ring-2 focus:ring-[#FECD04]/50 focus:border-[#0A0A0A]"
                    />
                  </div>
                )}

                <div>
                  <label
                    htmlFor="auth-email"
                    className="block text-xs font-medium text-[#525252] mb-1.5"
                  >
                    {t('auth.email')}
                  </label>
                  <input
                    id="auth-email"
                    type="email"
                    autoComplete="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@company.com"
                    className="w-full px-3 py-2.5 text-sm bg-white border border-[#D4D4CF] rounded-md text-[#0A0A0A] placeholder:text-[#8A8A85] focus:outline-none focus:ring-2 focus:ring-[#FECD04]/50 focus:border-[#0A0A0A]"
                  />
                </div>

                {mode !== 'reset' && (
                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <label
                        htmlFor="auth-password"
                        className="block text-xs font-medium text-[#525252]"
                      >
                        {t('auth.password')}
                      </label>
                      {mode === 'signin' && (
                        <button
                          type="button"
                          onClick={() => switchMode('reset')}
                          className="text-xs font-medium text-[#525252] hover:text-[#0A0A0A] underline underline-offset-2"
                        >
                          {t('auth.forgot')}
                        </button>
                      )}
                    </div>
                    <div className="relative">
                      <input
                        id="auth-password"
                        type={showPassword ? 'text' : 'password'}
                        autoComplete={mode === 'signin' ? 'current-password' : 'new-password'}
                        required
                        minLength={6}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder={mode === 'signup' ? 'Minimum 6 characters' : 'Enter your password'}
                        className="w-full pl-3 pr-11 py-2.5 text-sm bg-white border border-[#D4D4CF] rounded-md text-[#0A0A0A] placeholder:text-[#8A8A85] focus:outline-none focus:ring-2 focus:ring-[#FECD04]/50 focus:border-[#0A0A0A]"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          playSound('tab');
                          setShowPassword((prev) => !prev);
                        }}
                        aria-label={showPassword ? 'Hide password' : 'Show password'}
                        className="absolute right-1.5 top-1/2 -translate-y-1/2 w-9 h-9 inline-flex items-center justify-center text-[#666666] hover:text-[#0A0A0A] rounded"
                      >
                        {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>
                )}

                {mode === 'signup' && (
                  <div>
                    <label
                      htmlFor="auth-confirm-password"
                      className="block text-xs font-medium text-[#525252] mb-1.5"
                    >
                      {t('auth.confirmPassword')}
                    </label>
                    <input
                      id="auth-confirm-password"
                      type={showPassword ? 'text' : 'password'}
                      autoComplete="new-password"
                      required
                      minLength={6}
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="Re-enter your password"
                      className="w-full px-3 py-2.5 text-sm bg-white border border-[#D4D4CF] rounded-md text-[#0A0A0A] placeholder:text-[#8A8A85] focus:outline-none focus:ring-2 focus:ring-[#FECD04]/50 focus:border-[#0A0A0A]"
                    />
                  </div>
                )}

                {errorMessage && (
                  <p
                    role="alert"
                    className="text-xs text-[#B91C1C] bg-[#FEF2F2] border border-[#FECACA] rounded-md px-3 py-2 leading-relaxed"
                  >
                    {errorMessage}
                  </p>
                )}

                {successNotice && (
                  <p
                    role="status"
                    className="text-xs text-[#15803D] bg-[#F0FDF4] border border-[#BBF7D0] rounded-md px-3 py-2 leading-relaxed"
                  >
                    {successNotice}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="fx-btn-primary w-full py-2.5 px-4 text-sm font-semibold text-[#0A0A0A] bg-[#FECD04] hover:bg-[#E5B800] rounded-md transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0A0A0A] focus-visible:ring-offset-2 disabled:opacity-60"
                >
                  {isSubmitting
                    ? t('action.saving')
                    : mode === 'signin'
                    ? t('action.signIn')
                    : mode === 'signup'
                    ? t('action.createAccount')
                    : 'Send reset link'}
                </button>

                {mode === 'signin' && (
                  <p className="text-center text-xs text-[#525252]">
                    New here?{' '}
                    <button
                      type="button"
                      onClick={() => switchMode('signup')}
                      className="font-semibold text-[#0A0A0A] underline underline-offset-2 hover:text-[#8A6D00]"
                    >
                      Sign up with email
                    </button>
                  </p>
                )}

                {mode === 'signup' && (
                  <p className="text-center text-xs text-[#525252]">
                    Already have an account?{' '}
                    <button
                      type="button"
                      onClick={() => switchMode('signin')}
                      className="font-semibold text-[#0A0A0A] underline underline-offset-2 hover:text-[#8A6D00]"
                    >
                      Sign in
                    </button>
                  </p>
                )}

                {mode === 'reset' && (
                  <button
                    type="button"
                    onClick={() => switchMode('signin')}
                    className="w-full py-2 text-xs font-medium text-[#525252] hover:text-[#0A0A0A]"
                  >
                    Back to sign in
                  </button>
                )}
              </form>

              <p className="mt-6 pt-5 border-t border-[#ECECE8] text-center text-[11px] leading-relaxed text-[#666666]">
                Email &amp; password sign-in · Akshar Group · ADCA · SB · SBS
              </p>
            </div>
          </div>
        </main>
      </div>
    </div>
  );
}
