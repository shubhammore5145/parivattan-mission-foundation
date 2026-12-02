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
  ZoomIn,
  X,
} from 'lucide-react';
import CampaignTopTimerBar from '@/components/common/CampaignTopTimerBar';
import { CAMPAIGN_CONFIG, getCampaignTimeLeft, CampaignTimeLeft } from '@/lib/campaignConfig';

export const CampaignPage: React.FC = () => {
  const [timeLeft, setTimeLeft] = useState<CampaignTimeLeft>(() => getCampaignTimeLeft());
  const [isPosterZoomed, setIsPosterZoomed] = useState(false);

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

      {/* 2. Coming Soon Screen + Official Campaign Poster + Other Pages Buttons */}
      <main className="relative flex-1 flex items-center justify-center px-4 py-8 sm:py-14 bg-radial from-[#08183a] via-[#030a1c] to-[#020612]">
        {/* Ambient Glows */}
        <div className="absolute top-16 left-1/4 w-72 sm:w-96 h-72 sm:h-96 bg-blue-600/10 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute bottom-16 right-1/4 w-72 sm:w-96 h-72 sm:h-96 bg-amber-500/10 rounded-full blur-3xl pointer-events-none" />

        <div className="relative z-10 max-w-6xl w-full grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center">
          {/* Left Column: Coming Soon + Live Countdown Timer + Website Pages Buttons */}
          <div className="lg:col-span-6 text-center lg:text-left space-y-6">
            {/* Coming Soon Badge */}
            <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-amber-500/15 border border-amber-400/45 text-amber-300 text-xs sm:text-sm font-extrabold tracking-widest uppercase shadow-sm">
              <Sparkles size={15} className="text-amber-400" />
              <span>Campaign Coming Soon</span>
            </div>

            {/* Main Coming Soon Headline */}
            <div className="space-y-2.5">
              <h1 className="text-4xl sm:text-5xl md:text-6xl font-serif font-black tracking-tight text-white leading-tight">
                Coming{' '}
                <span className="text-transparent bg-clip-text bg-gradient-to-r from-amber-300 via-amber-400 to-yellow-500">
                  Soon
                </span>
              </h1>
              <p className="text-stone-300 text-sm sm:text-base md:text-lg max-w-xl mx-auto lg:mx-0 font-light leading-relaxed">
                <strong className="text-white font-semibold">Be Shahu, Build Ambedkar</strong> — launching on{' '}
                <strong className="text-amber-300 font-semibold">
                  {CAMPAIGN_CONFIG.launchDateDisplay}
                </strong>
                . Stay tuned!
              </p>
            </div>

            {/* Countdown Timer Card */}
            <div className="rounded-3xl p-0.5 bg-gradient-to-r from-amber-500/60 via-yellow-400/70 to-amber-500/60 shadow-[0_10px_40px_rgba(245,158,11,0.2)] max-w-lg mx-auto lg:mx-0">
              <div className="rounded-[23px] bg-gradient-to-br from-[#061432] via-[#040d24] to-[#020714] p-4 sm:p-6">
                <div className="flex items-center justify-center lg:justify-start gap-2 text-xs uppercase tracking-widest text-amber-300 font-bold mb-3">
                  <Clock size={14} className="text-amber-400" />
                  <span>Launching In</span>
                </div>

                <div className="grid grid-cols-4 gap-2 sm:gap-3">
                  <div className="bg-[#030919] border border-amber-500/35 rounded-2xl py-2.5 sm:py-3.5 text-center shadow-inner">
                    <span className="block text-xl sm:text-3xl font-black text-amber-400 font-mono">
                      {pad(timeLeft.days)}
                    </span>
                    <span className="text-[10px] sm:text-xs text-stone-400 uppercase tracking-wider font-bold">
                      Days
                    </span>
                  </div>

                  <div className="bg-[#030919] border border-amber-500/35 rounded-2xl py-2.5 sm:py-3.5 text-center shadow-inner">
                    <span className="block text-xl sm:text-3xl font-black text-white font-mono">
                      {pad(timeLeft.hours)}
                    </span>
                    <span className="text-[10px] sm:text-xs text-stone-400 uppercase tracking-wider font-bold">
                      Hours
                    </span>
                  </div>

                  <div className="bg-[#030919] border border-amber-500/35 rounded-2xl py-2.5 sm:py-3.5 text-center shadow-inner">
                    <span className="block text-xl sm:text-3xl font-black text-white font-mono">
                      {pad(timeLeft.minutes)}
                    </span>
                    <span className="text-[10px] sm:text-xs text-stone-400 uppercase tracking-wider font-bold">
                      Min
                    </span>
                  </div>

                  <div className="bg-[#030919] border border-amber-500/50 rounded-2xl py-2.5 sm:py-3.5 text-center shadow-inner relative overflow-hidden">
                    <div className="absolute top-1.5 right-1.5 w-1.5 h-1.5 rounded-full bg-amber-400 animate-ping" />
                    <span className="block text-xl sm:text-3xl font-black text-amber-400 font-mono">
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
            <div className="space-y-4 pt-1">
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

              <div>
                <p className="text-[11px] uppercase tracking-widest text-stone-400 font-semibold mb-2.5">
                  Quick Links to Other Pages
                </p>
                <div className="flex flex-wrap items-center justify-center lg:justify-start gap-2">
                  {websitePages.map((page) => {
                    const Icon = page.icon;
                    return (
                      <Link
                        key={page.to}
                        to={page.to}
                        className="group inline-flex items-center gap-1.5 rounded-full border border-amber-500/30 bg-[#061432]/85 hover:bg-amber-500 hover:text-stone-950 hover:border-amber-400 px-3.5 py-2 text-xs font-bold text-stone-200 transition-all"
                      >
                        <Icon size={13} className="text-amber-400 group-hover:text-stone-950 transition-colors" />
                        <span>{page.label}</span>
                      </Link>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>

          {/* Right Column: Official "Be Shahu, Build Ambedkar" Campaign Poster */}
          <div className="lg:col-span-6 flex justify-center">
            <div className="relative w-full max-w-md sm:max-w-lg">
              <div className="rounded-3xl p-1 bg-gradient-to-b from-amber-400/60 via-amber-500/30 to-blue-500/40 shadow-[0_0_50px_rgba(245,158,11,0.22)]">
                <div
                  onClick={() => setIsPosterZoomed(true)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') setIsPosterZoomed(true);
                  }}
                  className="relative rounded-[22px] overflow-hidden bg-[#061432] cursor-pointer group"
                >
                  <img
                    src="/img/be-shahu-build-ambedkar-poster.jpg"
                    alt="Be Shahu, Build Ambedkar - Parivattan Mission Foundation Campaign Poster"
                    className="w-full h-auto object-contain rounded-[20px] transition-transform duration-500 group-hover:scale-[1.015]"
                  />
                  <div className="absolute bottom-3 right-3 inline-flex items-center gap-1.5 rounded-full bg-black/75 backdrop-blur-md border border-amber-400/40 px-3 py-1.5 text-[11px] font-bold text-amber-300 shadow-lg">
                    <ZoomIn size={13} />
                    <span>Tap to View Full Poster</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </main>

      {/* Poster Fullscreen Zoom Modal */}
      {isPosterZoomed && (
        <div
          onClick={() => setIsPosterZoomed(false)}
          className="fixed inset-0 z-50 bg-black/90 backdrop-blur-md flex items-center justify-center p-3 sm:p-6 cursor-pointer"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative max-w-2xl w-full max-h-[92vh] flex flex-col items-center cursor-default"
          >
            <button
              type="button"
              onClick={() => setIsPosterZoomed(false)}
              aria-label="Close poster view"
              className="absolute -top-2 -right-2 sm:top-2 sm:right-2 z-10 w-9 h-9 rounded-full bg-stone-900 border border-amber-400/50 text-white hover:bg-amber-500 hover:text-black flex items-center justify-center shadow-lg cursor-pointer"
            >
              <X size={18} />
            </button>
            <img
              src="/img/be-shahu-build-ambedkar-poster.jpg"
              alt="Be Shahu, Build Ambedkar Campaign Poster"
              className="max-h-[88vh] w-auto rounded-2xl border border-amber-500/40 shadow-2xl object-contain"
            />
          </div>
        </div>
      )}
    </div>
  );
};

export default CampaignPage;
