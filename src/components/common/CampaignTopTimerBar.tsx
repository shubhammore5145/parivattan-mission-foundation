import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { Clock, Sparkles, ArrowRight } from 'lucide-react';
import { CAMPAIGN_CONFIG, getCampaignTimeLeft, CampaignTimeLeft } from '@/lib/campaignConfig';

interface CampaignTopTimerBarProps {
  isOnCampaignPage?: boolean;
}

export const CampaignTopTimerBar: React.FC<CampaignTopTimerBarProps> = ({
  isOnCampaignPage = false,
}) => {
  const [timeLeft, setTimeLeft] = useState<CampaignTimeLeft>(() => getCampaignTimeLeft());

  useEffect(() => {
    const interval = setInterval(() => {
      setTimeLeft(getCampaignTimeLeft());
    }, 1000);
    return () => clearInterval(interval);
  }, []);

  const pad = (n: number) => String(n).padStart(2, '0');

  return (
    <div className="w-full bg-gradient-to-r from-[#030a1c] via-[#091c42] to-[#030a1c] border-b border-amber-500/35 text-white px-2.5 sm:px-4 py-1.5 shadow-sm">
      <div className="max-w-7xl mx-auto flex items-center justify-between gap-2 text-[11px] sm:text-xs">
        {/* Left: Coming Soon Pill + Title */}
        <div className="flex items-center gap-1.5 sm:gap-2.5 min-w-0">
          <span className="inline-flex items-center gap-1 rounded-full bg-gradient-to-r from-amber-400 to-amber-500 px-2 py-0.5 text-[9px] sm:text-[10px] font-black uppercase tracking-wider text-stone-950 shadow-xs shrink-0">
            <span className="h-1.5 w-1.5 rounded-full bg-stone-950 animate-ping" />
            <span>{CAMPAIGN_CONFIG.badgeLabel}</span>
          </span>

          <span className="font-semibold text-amber-100 truncate hidden md:inline">
            {CAMPAIGN_CONFIG.title} ({CAMPAIGN_CONFIG.launchDateDisplay})
          </span>
          <span className="font-semibold text-amber-100 truncate hidden sm:inline md:hidden">
            Campaign • {CAMPAIGN_CONFIG.launchDateDisplay}
          </span>
        </div>

        {/* Right: Live Ticking Timer + Link */}
        <div className="flex items-center gap-2 sm:gap-3 ml-auto shrink-0">
          <div className="flex items-center gap-1 text-amber-300 font-mono font-bold">
            <Clock size={12} className="text-amber-400 hidden sm:inline shrink-0" />
            <span className="text-[10px] text-amber-200/80 font-sans hidden sm:inline mr-0.5">
              Starts in:
            </span>
            <div className="flex items-center gap-1">
              <span className="rounded bg-[#040f26] border border-amber-500/40 px-1.5 py-0.5 text-[10px] sm:text-xs text-amber-300">
                {pad(timeLeft.days)}d
              </span>
              <span className="text-amber-400/70">:</span>
              <span className="rounded bg-[#040f26] border border-amber-500/40 px-1.5 py-0.5 text-[10px] sm:text-xs text-white">
                {pad(timeLeft.hours)}h
              </span>
              <span className="text-amber-400/70">:</span>
              <span className="rounded bg-[#040f26] border border-amber-500/40 px-1.5 py-0.5 text-[10px] sm:text-xs text-white">
                {pad(timeLeft.minutes)}m
              </span>
              <span className="text-amber-400/70">:</span>
              <span className="rounded bg-[#040f26] border border-amber-500/50 px-1.5 py-0.5 text-[10px] sm:text-xs text-amber-400">
                {pad(timeLeft.seconds)}s
              </span>
            </div>
          </div>

          {!isOnCampaignPage && (
            <Link
              to="/campaign"
              className="inline-flex items-center gap-1 rounded-full bg-amber-500 hover:bg-amber-400 text-stone-950 font-extrabold px-2.5 sm:px-3 py-0.5 sm:py-1 text-[10px] sm:text-[11px] transition shrink-0"
            >
              <Sparkles size={10} className="hidden sm:inline" />
              <span>Campaign</span>
              <ArrowRight size={11} />
            </Link>
          )}
        </div>
      </div>
    </div>
  );
};

export default CampaignTopTimerBar;
