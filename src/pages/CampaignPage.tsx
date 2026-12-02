import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  BookOpen,
  Clock,
  Sparkles,
  Home,
  GraduationCap,
  Heart,
  UserCheck,
  Info,
  Phone,
} from 'lucide-react';
import CampaignTopTimerBar from '@/components/common/CampaignTopTimerBar';
import { CAMPAIGN_CONFIG, getCampaignTimeLeft, CampaignTimeLeft } from '@/lib/campaignConfig';

export const CampaignPage: React.FC = () => {
  const [timeLeft, setTimeLeft] = useState<CampaignTimeLeft>(() => getCampaignTimeLeft());

  useEffect(() => {
    const timer = setInterval(() => {
      setTimeLeft(getCampaignTimeLeft());
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  const pad = (n: number) => String(n).padStart(2, '0');

  const websitePages = [
    { label: 'Home', to: '/home', icon: Home },
    { label: 'Courses', to: '/courses', icon: BookOpen },
    { label: 'Admissions', to: '/admissions', icon: GraduationCap },
    { label: 'Student Portal', to: '/student', icon: UserCheck },
    { label: 'Donate', to: '/donate', icon: Heart },
    { label: 'About', to: '/about', icon: Info },
    { label: 'Contact', to: '/contact', icon: Phone },
  ];

  return (
    <div className="min-h-screen bg-[#030a1c] text-white selection:bg-amber-500 selection:text-black font-sans antialiased flex flex-col overflow-x-hidden">
      {/* 1. Top Sticky Timer Bar */}
      <div className="sticky top-0 z-40">
        <CampaignTopTimerBar isOnCampaignPage />

        {/* Minimal Top Header */}
        <header className="bg-[#030a1c]/95 backdrop-blur-md border-b border-amber-500/20 px-4 sm:px-6 py-3">
          <div className="max-w-7xl mx-auto flex items-center justify-between gap-3">
            <Link to="/home" className="flex items-center gap-2.5 sm:gap-3 min-w-0">
              <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-gradient-to-br from-amber-400 via-amber-500 to-amber-600 p-0.5 shadow-md shadow-amber-500/25 flex items-center justify-center shrink-0">
                <div className="w-full h-full bg-[#030b1e] rounded-[9px] flex items-center justify-center">
                  <BookOpen className="w-5 h-5 text-amber-400" />
                </div>
              </div>
              <div className="min-w-0">
                <div className="font-extrabold tracking-wide text-sm sm:text-lg text-white truncate">
                  Be Shahu, Build <span className="text-amber-400">Ambedkar</span>
                </div>
                <p className="text-[8px] sm:text-[10px] text-amber-200/80 uppercase tracking-widest font-medium truncate">
                  Parivattan Mission Foundation
                </p>
              </div>
            </Link>

            <Link
              to="/home"
              className="inline-flex items-center gap-1.5 rounded-full bg-amber-500 hover:bg-amber-400 text-stone-950 px-3.5 sm:px-4 py-1.5 sm:py-2 text-xs font-extrabold transition-all shrink-0 shadow-md"
            >
              <span>Main Website</span>
              <ArrowRight size={14} />
            </Link>
          </div>
        </header>
      </div>

      {/* 2. Full-Page Centered Coming Soon Screen + Other Pages Buttons */}
      <main className="relative flex-1 flex items-center justify-center px-4 py-10 sm:py-16 bg-radial from-[#08183a] via-[#030a1c] to-[#020612]">
        {/* Ambient Glows */}
        <div className="absolute top-16 left-1/4 w-72 sm:w-96 h-72 sm:h-96 bg-blue-600/10 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute bottom-16 right-1/4 w-72 sm:w-96 h-72 sm:h-96 bg-amber-500/10 rounded-full blur-3xl pointer-events-none" />

        <div className="relative z-10 max-w-2xl w-full text-center space-y-6 sm:space-y-8">
          {/* Coming Soon Badge */}
          <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-amber-500/15 border border-amber-400/45 text-amber-300 text-xs sm:text-sm font-extrabold tracking-widest uppercase shadow-sm">
            <Sparkles size={15} className="text-amber-400" />
            <span>Campaign Coming Soon</span>
          </div>

          {/* Main Coming Soon Headline */}
          <div className="space-y-3">
            <h1 className="text-4xl sm:text-6xl md:text-7xl font-serif font-black tracking-tight text-white leading-tight">
              Coming{' '}
              <span className="text-transparent bg-clip-text bg-gradient-to-r from-amber-300 via-amber-400 to-yellow-500">
                Soon
              </span>
            </h1>
            <p className="text-stone-300 text-sm sm:text-base md:text-lg max-w-lg mx-auto font-light leading-relaxed">
              <strong className="text-white font-semibold">Be Shahu, Build Ambedkar</strong> — launching on{' '}
              <strong className="text-amber-300 font-semibold">
                {CAMPAIGN_CONFIG.launchDateDisplay}
              </strong>
              . Stay tuned!
            </p>
          </div>

          {/* Centered Countdown Timer Card */}
          <div className="rounded-3xl p-0.5 bg-gradient-to-r from-amber-500/60 via-yellow-400/70 to-amber-500/60 shadow-[0_10px_40px_rgba(245,158,11,0.2)]">
            <div className="rounded-[23px] bg-gradient-to-br from-[#061432] via-[#040d24] to-[#020714] p-5 sm:p-8">
              <div className="flex items-center justify-center gap-2 text-xs uppercase tracking-widest text-amber-300 font-bold mb-4">
                <Clock size={15} className="text-amber-400" />
                <span>Launching In</span>
              </div>

              <div className="grid grid-cols-4 gap-2.5 sm:gap-4 max-w-md mx-auto">
                <div className="bg-[#030919] border border-amber-500/35 rounded-2xl py-3 sm:py-4 text-center shadow-inner">
                  <span className="block text-2xl sm:text-4xl font-black text-amber-400 font-mono">
                    {pad(timeLeft.days)}
                  </span>
                  <span className="text-[10px] sm:text-xs text-stone-400 uppercase tracking-wider font-bold">
                    Days
                  </span>
                </div>

                <div className="bg-[#030919] border border-amber-500/35 rounded-2xl py-3 sm:py-4 text-center shadow-inner">
                  <span className="block text-2xl sm:text-4xl font-black text-white font-mono">
                    {pad(timeLeft.hours)}
                  </span>
                  <span className="text-[10px] sm:text-xs text-stone-400 uppercase tracking-wider font-bold">
                    Hours
                  </span>
                </div>

                <div className="bg-[#030919] border border-amber-500/35 rounded-2xl py-3 sm:py-4 text-center shadow-inner">
                  <span className="block text-2xl sm:text-4xl font-black text-white font-mono">
                    {pad(timeLeft.minutes)}
                  </span>
                  <span className="text-[10px] sm:text-xs text-stone-400 uppercase tracking-wider font-bold">
                    Min
                  </span>
                </div>

                <div className="bg-[#030919] border border-amber-500/50 rounded-2xl py-3 sm:py-4 text-center shadow-inner relative overflow-hidden">
                  <div className="absolute top-1.5 right-1.5 w-1.5 h-1.5 rounded-full bg-amber-400 animate-ping" />
                  <span className="block text-2xl sm:text-4xl font-black text-amber-400 font-mono">
                    {pad(timeLeft.seconds)}
                  </span>
                  <span className="text-[10px] sm:text-xs text-stone-400 uppercase tracking-wider font-bold">
                    Sec
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Primary CTA + Quick Website Page Buttons */}
          <div className="space-y-4 pt-2">
            <div>
              <Link
                to="/home"
                className="inline-flex items-center justify-center gap-2 rounded-full bg-gradient-to-r from-amber-400 via-amber-500 to-amber-600 hover:from-amber-300 hover:to-amber-500 text-stone-950 font-extrabold text-xs sm:text-sm px-7 py-3.5 shadow-lg shadow-amber-500/20 transition-all"
              >
                <Home size={16} />
                <span>Explore Main Website</span>
                <ArrowRight size={15} />
              </Link>
            </div>

            <div className="pt-2">
              <p className="text-[11px] uppercase tracking-widest text-stone-400 font-semibold mb-2.5">
                Quick Links to Other Pages
              </p>
              <div className="flex flex-wrap items-center justify-center gap-2">
                {websitePages.map((page) => {
                  const Icon = page.icon;
                  return (
                    <Link
                      key={page.to}
                      to={page.to}
                      className="inline-flex items-center gap-1.5 rounded-full border border-amber-500/30 bg-[#061432]/85 hover:bg-amber-500 hover:text-stone-950 hover:border-amber-400 px-3.5 py-2 text-xs font-bold text-stone-200 transition-all"
                    >
                      <Icon size={13} className="text-amber-400 group-hover:text-stone-950" />
                      <span>{page.label}</span>
                    </Link>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
};

export default CampaignPage;
