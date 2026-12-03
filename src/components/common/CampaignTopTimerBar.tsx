import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { Heart, Clock, ArrowRight } from 'lucide-react';
import { CAMPAIGN_CONFIG, getCampaignTimeLeft } from '@/lib/campaignConfig';
import { useLanguage } from '@/context/LanguageContext';

interface CampaignTopTimerBarProps {
  isOnCampaignPage?: boolean;
  onDonateClick?: () => void;
}

const pad2 = (n: number) => String(n).padStart(2, '0');

export const CampaignTopTimerBar: React.FC<CampaignTopTimerBarProps> = ({
  isOnCampaignPage = false,
  onDonateClick,
}) => {
  const { lang } = useLanguage();
  const isMr = lang === 'mr';
  const [timeLeft, setTimeLeft] = useState(getCampaignTimeLeft);

  useEffect(() => {
    const id = window.setInterval(() => {
      setTimeLeft(getCampaignTimeLeft());
    }, 1000);
    return () => window.clearInterval(id);
  }, []);

  return (
    <div className="w-full bg-[#0c2348] border-b border-amber-400/40 text-white px-2.5 sm:px-4 py-1.5 shadow-sm">
      <div className="max-w-6xl mx-auto flex items-center justify-between gap-2 text-[11px] sm:text-xs">
        {/* Left: Live Date Badge + Campaign Title */}
        <div className="flex items-center gap-1.5 sm:gap-2.5 min-w-0">
          <span className="inline-flex items-center gap-1 rounded-full bg-amber-400 px-2 py-0.5 text-[9px] sm:text-[10px] font-black uppercase tracking-wider text-[#0c2348] shrink-0">
            <span>{isMr ? '४–६ डिसें' : '4–6 DEC'}</span>
          </span>

          <span className="font-semibold text-amber-100 truncate hidden md:inline">
            {isMr
              ? 'Be Shahu, Build Ambedkar • लक्ष्य: ₹5,00,000 (५ लाख)'
              : `${CAMPAIGN_CONFIG.shortTitle} • Goal: ₹5,00,000`}
          </span>
          <span className="font-semibold text-amber-100 truncate md:hidden">
            {isMr ? 'Be Shahu, Build Ambedkar' : 'Be Shahu, Build Ambedkar'}
          </span>
        </div>

        {/* Right: Live 4–6 Dec Countdown + CTA */}
        <div className="flex items-center gap-1.5 sm:gap-2.5 ml-auto shrink-0">
          {!timeLeft.isEnded ? (
            <div className="inline-flex items-center gap-1 rounded-full bg-white/10 border border-white/20 px-2 sm:px-2.5 py-0.5 text-[10px] sm:text-[11px] font-mono font-bold text-amber-300">
              <Clock size={11} className="shrink-0" />
              <span>
                {pad2(timeLeft.days)}d:{pad2(timeLeft.hours)}h:{pad2(timeLeft.minutes)}m:{pad2(timeLeft.seconds)}s
              </span>
            </div>
          ) : (
            <span className="text-[10px] font-bold text-emerald-300">
              {isMr ? 'अभियान पूर्ण' : 'Drive Completed'}
            </span>
          )}

          {isOnCampaignPage && onDonateClick ? (
            <button
              type="button"
              onClick={onDonateClick}
              className="hidden sm:inline-flex items-center gap-1 rounded-full bg-amber-500 hover:bg-amber-400 text-[#0c2348] font-extrabold px-3 py-0.5 text-[10px] sm:text-[11px] transition cursor-pointer shrink-0"
            >
              <Heart size={11} className="fill-[#0c2348]" />
              <span>{isMr ? 'देणगी द्या' : 'Donate'}</span>
              <ArrowRight size={11} />
            </button>
          ) : !isOnCampaignPage ? (
            <Link
              to="/campaign"
              className="inline-flex items-center gap-1 rounded-full bg-amber-500 hover:bg-amber-400 text-[#0c2348] font-extrabold px-2.5 sm:px-3.5 py-0.5 sm:py-1 text-[10px] sm:text-[11px] transition shrink-0"
            >
              <span>{isMr ? 'देणगी द्या' : 'Donate Now'}</span>
              <ArrowRight size={11} />
            </Link>
          ) : null}
        </div>
      </div>
    </div>
  );
};

export default CampaignTopTimerBar;
