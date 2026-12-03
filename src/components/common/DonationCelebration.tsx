import React from 'react';
import confetti from 'canvas-confetti';
import { Check, Sparkles, Heart, MailCheck, Loader2, RefreshCw } from 'lucide-react';
import { useLanguage } from '@/context/LanguageContext';

/**
 * Fires a multi-stage celebratory fireworks & golden/tricolor confetti show
 * right after a verified online donation completes.
 */
export function triggerDonationCelebration(): void {
  try {
    const colors = ['#f59e0b', '#fbbf24', '#10b981', '#3b82f6', '#ffffff'];

    // Stage 1: Center grand starburst
    confetti({
      particleCount: 110,
      spread: 85,
      origin: { y: 0.55 },
      colors,
      zIndex: 9999,
    });

    // Stage 2: Twin left & right celebration cannons over ~2.2 seconds
    const end = Date.now() + 2200;
    const interval = window.setInterval(() => {
      if (Date.now() > end) {
        window.clearInterval(interval);
        return;
      }
      confetti({
        particleCount: 28,
        angle: 60,
        spread: 58,
        origin: { x: 0.08, y: 0.65 },
        colors,
        zIndex: 9999,
      });
      confetti({
        particleCount: 28,
        angle: 120,
        spread: 58,
        origin: { x: 0.92, y: 0.65 },
        colors,
        zIndex: 9999,
      });
    }, 380);
  } catch {
    // Ignore confetti failures cleanly
  }
}

export interface DonationCelebrationBannerProps {
  donorName: string;
  amount: number;
  donorEmail?: string;
  emailStatus?: 'idle' | 'sending' | 'sent' | 'error';
  onResendEmail?: () => void;
  variant?: 'dark' | 'light';
  subtitle?: string;
}

/**
 * Animated celebratory hero header shown immediately after payment verification,
 * with glowing ripples, floating hearts/sparkles, and live receipt email confirmation.
 */
export const DonationCelebrationBanner: React.FC<DonationCelebrationBannerProps> = ({
  donorName,
  amount,
  donorEmail,
  emailStatus = 'idle',
  onResendEmail,
  variant = 'dark',
  subtitle,
}) => {
  const { lang } = useLanguage();
  const isMr = lang === 'mr';
  const isDark = variant === 'dark';
  const resolvedSubtitle =
    subtitle ||
    (isMr
      ? 'Be Shahu, Build Ambedkar • अधिकृत देणगी पावती'
      : 'Be Shahu, Build Ambedkar • Official Donation Receipt');

  return (
    <div className="relative text-center mb-4 pt-2 overflow-hidden">
      {/* Custom Keyframes for Celebration Motion */}
      <style>{`
        @keyframes pmfPopIn {
          0% { transform: scale(0.3) rotate(-12deg); opacity: 0; }
          60% { transform: scale(1.12) rotate(4deg); opacity: 1; }
          100% { transform: scale(1) rotate(0deg); opacity: 1; }
        }
        @keyframes pmfFloatUp {
          0%, 100% { transform: translateY(0px) scale(1); opacity: 0.85; }
          50% { transform: translateY(-8px) scale(1.15); opacity: 1; }
        }
        @keyframes pmfRipple {
          0% { transform: scale(0.85); opacity: 0.7; }
          100% { transform: scale(1.85); opacity: 0; }
        }
        .pmf-pop-in { animation: pmfPopIn 0.65s cubic-bezier(0.22, 1, 0.36, 1) forwards; }
        .pmf-float-1 { animation: pmfFloatUp 2.2s ease-in-out infinite; }
        .pmf-float-2 { animation: pmfFloatUp 2.6s ease-in-out 0.4s infinite; }
        .pmf-ripple { animation: pmfRipple 1.8s cubic-bezier(0.2, 0.8, 0.4, 1) infinite; }
      `}</style>

      {/* Ambient radial celebration glow */}
      <div
        className={`pointer-events-none absolute -top-10 left-1/2 -translate-x-1/2 w-56 h-56 rounded-full blur-3xl ${
          isDark ? 'bg-amber-500/20' : 'bg-emerald-400/20'
        }`}
      />

      {/* Animated Checkmark Emblem + Expanding Ripple Rings */}
      <div className="relative mx-auto mb-3 w-20 h-20 flex items-center justify-center">
        <span
          className={`pmf-ripple absolute inset-2 rounded-full border-2 ${
            isDark ? 'border-emerald-400/60' : 'border-emerald-500/50'
          }`}
        />
        <span
          className={`pmf-ripple absolute inset-0 rounded-full border ${
            isDark ? 'border-amber-400/50' : 'border-amber-500/40'
          }`}
          style={{ animationDelay: '0.6s' }}
        />

        {/* Floating Sparkle & Heart accents */}
        <Sparkles
          size={16}
          className="pmf-float-1 absolute -top-1 -right-1 text-amber-400 drop-shadow"
        />
        <Heart
          size={14}
          className="pmf-float-2 absolute -bottom-1 -left-1 text-rose-400 fill-rose-400 drop-shadow"
        />

        <div
          className={`pmf-pop-in relative w-14 h-14 rounded-full flex items-center justify-center shadow-lg ${
            isDark
              ? 'bg-gradient-to-br from-emerald-400 to-emerald-600 text-stone-950 ring-4 ring-emerald-400/30'
              : 'bg-gradient-to-br from-emerald-500 to-teal-600 text-white ring-4 ring-emerald-200'
          }`}
        >
          <Check size={28} strokeWidth={3} />
        </div>
      </div>

      {/* Marathi + English Celebratory Headline */}
      <div className="pmf-pop-in inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-500/15 border border-amber-400/40 text-amber-500 text-[11px] font-bold mb-1.5">
        <Sparkles size={12} />
        <span>
          {isMr
            ? `मनःपूर्वक आभार, ${donorName}!`
            : `Thank You So Much, ${donorName}!`}
        </span>
      </div>

      <h3 className={`text-xl font-black tracking-tight ${isDark ? 'text-white' : 'text-[#1b2b25]'}`}>
        {isMr
          ? `₹${amount.toLocaleString('en-IN')} देणगी यशस्वी!`
          : `₹${amount.toLocaleString('en-IN')} Donation Verified!`}
      </h3>
      <p className={`text-xs mt-0.5 ${isDark ? 'text-amber-300' : 'text-emerald-700 font-semibold'}`}>
        {resolvedSubtitle}
      </p>

      {/* Live Email Confirmation Status Pill */}
      {donorEmail && donorEmail.includes('@') && (
        <div className="mt-2.5 flex items-center justify-center">
          <div
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[11px] font-semibold border transition-all ${
              emailStatus === 'sent'
                ? isDark
                  ? 'bg-emerald-500/15 border-emerald-400/40 text-emerald-300'
                  : 'bg-emerald-50 border-emerald-200 text-emerald-800'
                : emailStatus === 'error'
                ? isDark
                  ? 'bg-rose-500/15 border-rose-400/40 text-rose-300'
                  : 'bg-rose-50 border-rose-200 text-rose-800'
                : isDark
                ? 'bg-sky-500/15 border-sky-400/40 text-sky-300'
                : 'bg-sky-50 border-sky-200 text-sky-800'
            }`}
          >
            {emailStatus === 'sending' ? (
              <>
                <Loader2 size={12} className="animate-spin" />
                <span>
                  {isMr
                    ? `${donorEmail} वर रसीद पाठवत आहे...`
                    : `Sending receipt email to ${donorEmail}...`}
                </span>
              </>
            ) : emailStatus === 'sent' ? (
              <>
                <MailCheck size={13} />
                <span>
                  {isMr
                    ? `${donorEmail} वर अधिकृत रसीद पाठवली`
                    : `Official receipt emailed to ${donorEmail}`}
                </span>
              </>
            ) : emailStatus === 'error' ? (
              <>
                <span>
                  {isMr ? 'ईमेल पाठवता आला नाही' : 'Could not confirm email'}
                </span>
                {onResendEmail && (
                  <button
                    type="button"
                    onClick={onResendEmail}
                    className="ml-1 underline inline-flex items-center gap-1 font-bold cursor-pointer"
                  >
                    <RefreshCw size={10} /> {isMr ? 'पुन्हा प्रयत्न करा' : 'Retry'}
                  </button>
                )}
              </>
            ) : (
              <>
                <MailCheck size={13} />
                <span>
                  {isMr
                    ? `${donorEmail} साठी रसीद रांगेत आहे`
                    : `Receipt queued for ${donorEmail}`}
                </span>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
