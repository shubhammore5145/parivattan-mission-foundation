import React, { useState, useEffect, useRef } from 'react';
import {
  Heart,
  ArrowRight,
  CheckCircle2,
  GraduationCap,
  BookOpen,
  Globe,
  Laptop,
  Plane,
  X,
  Printer,
  Lock,
  Menu,
  Home,
  ZoomIn,
  Phone,
  MessageCircle,
  Clock,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { toast } from 'sonner';
import {
  triggerDonationCelebration,
  DonationCelebrationBanner,
} from '@/components/common/DonationCelebration';
import { useLanguage, LanguageTogglePill } from '@/context/LanguageContext';
import CampaignTopTimerBar from '@/components/common/CampaignTopTimerBar';
import { CAMPAIGN_CONFIG, getCampaignTimeLeft } from '@/lib/campaignConfig';
import { openRazorpayPayment } from '@/lib/razorpay';
import { createDonation, getAllDonations } from '@/lib/supabase-admin';
import { sendDonationReceiptEmail } from '@/lib/notificationEmailService';

interface DonationReceipt {
  receiptNo: string;
  paymentId: string;
  amount: number;
  donorName: string;
  donorEmail: string;
  donorPhone: string;
  cause: string;
  date: string;
}

const PRESET_AMOUNTS = [500, 1000, 2500, 5000, 10000];

const normalizeIndianPhone = (raw: string): string => {
  let digits = raw.replace(/\D/g, '');
  if (digits.length === 12 && digits.startsWith('91')) {
    digits = digits.slice(2);
  } else if (digits.length === 11 && digits.startsWith('0')) {
    digits = digits.slice(1);
  }
  return digits.slice(0, 10);
};

export const CampaignPage: React.FC = () => {
  const { lang } = useLanguage();
  const isMr = lang === 'mr';
  const CAMPAIGN_GOAL = CAMPAIGN_CONFIG.goalAmount; // ₹5,00,000

  // Real verified collection stats (MongoDB + Supabase + localStorage)
  const [amountRaised, setAmountRaised] = useState<number>(0);
  const [totalDonorsCount, setTotalDonorsCount] = useState<number>(0);
  const [isLoadingStats, setIsLoadingStats] = useState<boolean>(true);

  // Navigation & Poster lightbox
  const [isMobileNavOpen, setIsMobileNavOpen] = useState<boolean>(false);
  const [isPosterZoomed, setIsPosterZoomed] = useState<boolean>(false);

  // Donation Amount & Initiative Selection
  const [selectedCategory, setSelectedCategory] = useState<string>(
    'Be Shahu, Build Ambedkar — Full Campaign Support'
  );
  const [donationAmount, setDonationAmount] = useState<number>(1000);
  const [customAmountStr, setCustomAmountStr] = useState<string>('');
  const [isCustomAmount, setIsCustomAmount] = useState<boolean>(false);

  // Checkout Modal State (Only Name, Phone, Email + Amount)
  const [isRazorpayModalOpen, setIsRazorpayModalOpen] = useState<boolean>(false);
  const [isProcessingPayment, setIsProcessingPayment] = useState<boolean>(false);
  const [donorName, setDonorName] = useState<string>('');
  const [donorPhone, setDonorPhone] = useState<string>('');
  const [donorEmail, setDonorEmail] = useState<string>('');
  const submitLockRef = useRef<boolean>(false);

  // Receipt & Email Status
  const [receipt, setReceipt] = useState<DonationReceipt | null>(null);
  const [receiptEmailStatus, setReceiptEmailStatus] = useState<
    'idle' | 'sending' | 'sent' | 'error'
  >('idle');

  // 4–6 Dec 2026 Live Campaign Countdown Timer
  const [timeLeft, setTimeLeft] = useState(getCampaignTimeLeft);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setTimeLeft(getCampaignTimeLeft());
    }, 1000);
    return () => window.clearInterval(timer);
  }, []);

  // Autofill if student profile already exists on device
  useEffect(() => {
    try {
      const savedUser =
        localStorage.getItem('parivattan_student_user') ||
        localStorage.getItem('current_student_session');
      if (savedUser) {
        const parsed = JSON.parse(savedUser);
        if (parsed?.name || parsed?.fullName) {
          setDonorName(String(parsed.name || parsed.fullName).trim());
        }
        if (parsed?.phone) {
          setDonorPhone(normalizeIndianPhone(String(parsed.phone)));
        }
        if (parsed?.email) {
          setDonorEmail(String(parsed.email).trim());
        }
      }
    } catch {
      // ignore storage errors
    }
  }, []);

  const loadRealDonationStats = async () => {
    setIsLoadingStats(true);
    try {
      const allDonations = await getAllDonations();
      const verifiedList = Array.isArray(allDonations)
        ? allDonations.filter(
            (d) =>
              d.status === 'completed' &&
              (d.service_id === 'campaign-be-shahu-ambedkar' ||
                (d.service_name || '').toLowerCase().includes('shahu') ||
                (d.service_name || '').toLowerCase().includes('ambedkar'))
          )
        : [];

      const seenPayIds = new Set<string>();
      const merged: Array<{ amount: number }> = [];
      for (const item of verifiedList) {
        const pid = String(item.payment_id || item.id || '').trim().toLowerCase();
        if (pid && !seenPayIds.has(pid)) {
          seenPayIds.add(pid);
          merged.push({ amount: Number(item.amount) || 0 });
        }
      }

      setAmountRaised(merged.reduce((acc, d) => acc + d.amount, 0));
      setTotalDonorsCount(merged.length);
    } catch (err) {
      console.warn('Campaign stats fetch notice:', err);
      setAmountRaised(0);
      setTotalDonorsCount(0);
    } finally {
      setIsLoadingStats(false);
    }
  };

  useEffect(() => {
    loadRealDonationStats();
    const handleDonationsUpdated = () => {
      loadRealDonationStats();
    };
    window.addEventListener('donations-updated', handleDonationsUpdated);
    window.addEventListener('storage', handleDonationsUpdated);
    return () => {
      window.removeEventListener('donations-updated', handleDonationsUpdated);
      window.removeEventListener('storage', handleDonationsUpdated);
    };
  }, []);

  const rawEffectiveAmount = isCustomAmount
    ? Math.round(Number(customAmountStr) || 0)
    : donationAmount;
  const effectiveAmount = Number.isFinite(rawEffectiveAmount) ? rawEffectiveAmount : 0;

  const progressPercentage = Math.min(
    100,
    parseFloat(((amountRaised / CAMPAIGN_GOAL) * 100).toFixed(1))
  );

  const handleSelectPreset = (amt: number) => {
    setDonationAmount(amt);
    setIsCustomAmount(false);
    setCustomAmountStr('');
  };

  const handleOpenCheckout = (presetAmount?: number, category?: string) => {
    if (presetAmount) {
      handleSelectPreset(presetAmount);
    }
    if (category) {
      setSelectedCategory(category);
    }
    setIsRazorpayModalOpen(true);
    setIsMobileNavOpen(false);
  };

  const handleRazorpaySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitLockRef.current || isProcessingPayment) return;

    if (!effectiveAmount || effectiveAmount < 10) {
      toast.error(isMr ? 'कृपया किमान ₹10 रक्कम टाका.' : 'Please enter at least ₹10.');
      return;
    }
    if (effectiveAmount > CAMPAIGN_GOAL) {
      toast.error(
        isMr
          ? `एका वेळी ₹${CAMPAIGN_GOAL.toLocaleString('en-IN')} पेक्षा जास्त रक्कम टाकता येत नाही.`
          : `Single contribution cannot exceed ₹${CAMPAIGN_GOAL.toLocaleString('en-IN')}.`
      );
      return;
    }

    const cleanName = donorName.trim();
    if (cleanName.length < 2) {
      toast.error(isMr ? 'कृपया तुमचे पूर्ण नाव टाका.' : 'Please enter your full name.');
      return;
    }

    const cleanPhone = normalizeIndianPhone(donorPhone);
    if (!/^[6-9]\d{9}$/.test(cleanPhone)) {
      toast.error(
        isMr
          ? 'कृपया वैध 10-अंकी मोबाईल नंबर टाका.'
          : 'Please enter a valid 10-digit Indian mobile number.'
      );
      return;
    }

    const cleanEmail = donorEmail.trim();
    if (cleanEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(cleanEmail)) {
      toast.error(
        isMr
          ? 'कृपया वैध ईमेल आयडी टाका किंवा रिकामा ठेवा.'
          : 'Please enter a valid Email ID or leave it blank.'
      );
      return;
    }

    submitLockRef.current = true;
    setIsProcessingPayment(true);

    try {
      await openRazorpayPayment({
        amount: effectiveAmount,
        name: 'Parivattan Mission Foundation',
        description: `Be Shahu, Build Ambedkar: ${selectedCategory}`,
        image: '/img/parivattanE.png',
        prefill: {
          name: cleanName,
          contact: cleanPhone,
          ...(cleanEmail ? { email: cleanEmail } : {}),
        },
        notes: {
          cause: selectedCategory,
          campaign: 'Be Shahu, Build Ambedkar (5 Lakh Goal)',
        },
        themeColor: '#0c2348',
        onSuccess: (response) => {
          submitLockRef.current = false;
          setIsProcessingPayment(false);

          if (!response?.razorpay_payment_id) {
            toast.error('Payment verification failed: Missing Razorpay payment ID.');
            return;
          }

          const receiptNo = `PMF-BSA-${Date.now().toString().slice(-6)}`;
          const payId = response.razorpay_payment_id;

          // Update live UI immediately with celebration + receipt
          setAmountRaised((prev) => prev + effectiveAmount);
          setTotalDonorsCount((prev) => prev + 1);
          setIsRazorpayModalOpen(false);
          setReceipt({
            receiptNo,
            paymentId: payId,
            amount: effectiveAmount,
            donorName: cleanName,
            donorEmail: cleanEmail,
            donorPhone: cleanPhone,
            cause: selectedCategory,
            date: new Date().toLocaleString('en-IN', {
              dateStyle: 'medium',
              timeStyle: 'short',
            }),
          });
          triggerDonationCelebration();

          // Persist in MongoDB + Supabase + localStorage without blocking mobile UI
          createDonation({
            amount: effectiveAmount,
            currency: 'INR',
            payment_id: payId,
            order_id: response.razorpay_order_id || receiptNo,
            service_id: 'campaign-be-shahu-ambedkar',
            service_name: `Be Shahu, Build Ambedkar: ${selectedCategory}`,
            donor_name: cleanName,
            donor_email: cleanEmail,
            donor_phone: cleanPhone,
            donation_type: 'online',
            payment_mode: 'Razorpay',
            status: 'completed',
          }).catch((dbErr) => {
            console.warn('[Razorpay] Database sync warning:', dbErr);
          });

          // Send email receipt only if donor entered an Email ID
          if (cleanEmail) {
            setReceiptEmailStatus('sending');
            sendDonationReceiptEmail({
              donorName: cleanName,
              donorEmail: cleanEmail,
              amount: effectiveAmount,
              cause: `Be Shahu, Build Ambedkar — ${selectedCategory}`,
              paymentId: payId,
              receiptNo,
              donorPhone: cleanPhone,
            })
              .then((res) => {
                setReceiptEmailStatus(res?.success ? 'sent' : 'error');
              })
              .catch(() => {
                setReceiptEmailStatus('error');
              });

            toast.success(
              `धन्यवाद, ${cleanName}! ₹${effectiveAmount.toLocaleString('en-IN')} यशस्वी व ईमेल रसीद पाठवली आहे.`
            );
          } else {
            setReceiptEmailStatus('idle');
            toast.success(
              `धन्यवाद, ${cleanName}! ₹${effectiveAmount.toLocaleString('en-IN')} देणगी यशस्वीरित्या जमा झाली!`
            );
          }
        },
        onDismiss: () => {
          submitLockRef.current = false;
          setIsProcessingPayment(false);
        },
        onError: (err: any) => {
          submitLockRef.current = false;
          setIsProcessingPayment(false);
          console.error('[Razorpay Error]:', err);
          toast.error(err?.message || 'Payment could not be completed. Please try again.');
        },
      });
    } catch (err) {
      submitLockRef.current = false;
      setIsProcessingPayment(false);
      console.error('[Razorpay Exception]:', err);
      toast.error('Unable to open Razorpay Checkout. Check your internet connection.');
    }
  };

  // 5 Poster Educational Initiatives (आमचे शैक्षणिक उपक्रम)
  const posterInitiatives = [
    {
      id: 'परदेशी भाषा वर्ग (Foreign Languages)',
      title: isMr ? 'परदेशी भाषा वर्ग' : 'Foreign Language Classes',
      subtitle: isMr ? 'Foreign Language Classes' : 'Japanese, German & French',
      description: isMr
        ? 'जपानी, जर्मन, फ्रेंच आदी भाषा शिकून जागतिक संधी मिळवा.'
        : 'Master Japanese, German, or French to unlock global career opportunities.',
      suggestedAmount: 2500,
      icon: Globe,
    },
    {
      id: 'परदेश शिक्षण मार्गदर्शन (Overseas Education)',
      title: isMr ? 'परदेश शिक्षण मार्गदर्शन' : 'Study Abroad Guidance',
      subtitle: isMr ? 'Study Abroad Guidance' : 'Admissions & Scholarships',
      description: isMr
        ? 'विदेशात शिक्षण, प्रवेश, शिष्यवृत्ती आणि संधी मिळविण्यास मदत.'
        : 'Guidance for foreign university admissions, visas, and international scholarships.',
      suggestedAmount: 5000,
      icon: Plane,
    },
    {
      id: 'CUET तयारी (CUET Exam Prep)',
      title: isMr ? 'CUET तयारी' : 'CUET Exam Preparation',
      subtitle: isMr ? 'CUET Exam Preparation' : 'Central University Entrance',
      description: isMr
        ? 'उच्च शिक्षणासाठी CUET परीक्षेची तयारी करून देणे.'
        : 'Structured CUET test prep and mentoring for admission to central universities.',
      suggestedAmount: 1000,
      icon: BookOpen,
    },
    {
      id: 'शिष्यवृत्ती सहाय्यता (Scholarship Aid)',
      title: isMr ? 'शिष्यवृत्ती सहाय्यता' : 'Scholarship Assistance',
      subtitle: isMr ? 'Scholarship Assistance' : 'Direct Student Aid',
      description: isMr
        ? 'पात्र विद्यार्थ्यांना शिष्यवृत्ती मिळवून देणे व शैक्षणिक मदत.'
        : 'Helping deserving rural and underprivileged students secure scholarships.',
      suggestedAmount: 2500,
      icon: GraduationCap,
    },
    {
      id: 'लॅपटॉप मदत उपक्रम (Laptop Assistance)',
      title: isMr ? 'लॅपटॉप मदत उपक्रम' : 'Laptop Support Drive',
      subtitle: isMr ? 'Laptop Support Drive' : 'Digital Empowerment',
      description: isMr
        ? 'गरजू विद्यार्थ्यांना डिजिटल शिक्षणासाठी लॅपटॉपची मदत.'
        : 'Providing laptops and digital tools to students who cannot afford them.',
      suggestedAmount: 5000,
      icon: Laptop,
    },
  ];

  const navigationLinks = [
    { label: isMr ? 'मुख्य वेबसाईट' : 'Main Home', to: '/home' },
    { label: isMr ? 'कोर्सेस' : 'Courses', to: '/courses' },
    { label: isMr ? 'प्रवेश (Admissions)' : 'Admissions', to: '/admissions' },
    { label: isMr ? 'स्टुडंट पोर्टल' : 'Student Portal', to: '/student' },
    { label: isMr ? 'आमच्याबद्दल' : 'About Us', to: '/about' },
    { label: isMr ? 'संपर्क' : 'Contact', to: '/contact' },
  ];

  return (
    <div className="campaign-clean min-h-screen bg-[#faf8f4] text-[#1b2b25] selection:bg-amber-200 selection:text-[#0c2348] font-sans antialiased overflow-x-hidden pb-24 lg:pb-0">
      {/* ============================================================ */}
      {/* 1. TOP 4–6 DEC LIVE TIMER BAR & STICKY NAVIGATION HEADER     */}
      {/* ============================================================ */}
      <div className="sticky top-0 z-40">
        <CampaignTopTimerBar
          isOnCampaignPage
          onDonateClick={() => handleOpenCheckout()}
        />
        <header className="bg-white/95 backdrop-blur-md border-b border-stone-200">
          <div className="max-w-6xl mx-auto px-3 sm:px-6 h-14 sm:h-16 flex items-center justify-between gap-2">
          <Link to="/home" className="flex items-center gap-2 min-w-0">
            <img
              src="/img/parivattanE.png"
              alt="परिवत्तन मिशन फाउंडेशन - Parivattan Mission Foundation"
              className="w-8 h-8 sm:w-10 sm:h-10 rounded-full object-contain border border-stone-200 bg-white shrink-0"
            />
            <div className="min-w-0">
              <div className="font-bold text-xs sm:text-base text-[#0c2348] truncate leading-tight">
                {isMr ? 'परिवत्तन मिशन फाउंडेशन' : 'Parivattan Mission Foundation'}
              </div>
              <p className="text-[10px] sm:text-[11px] text-amber-800 font-semibold truncate">
                {isMr
                  ? 'Be Shahu, Build Ambedkar • अभियान'
                  : 'Be Shahu, Build Ambedkar • Campaign'}
              </p>
            </div>
          </Link>

          <nav className="hidden lg:flex items-center gap-5 text-xs font-semibold text-stone-600">
            <a href="#initiatives" className="hover:text-[#0c2348] transition">
              {isMr ? '५ शैक्षणिक उपक्रम' : '5 Initiatives'}
            </a>
            <Link to="/home" className="hover:text-[#0c2348] transition">
              {isMr ? 'मुख्य वेबसाईट' : 'Main Website'}
            </Link>
            <Link to="/courses" className="hover:text-[#0c2348] transition">
              {isMr ? 'कोर्सेस' : 'Courses'}
            </Link>
            <Link to="/admissions" className="hover:text-[#0c2348] transition">
              {isMr ? 'प्रवेश' : 'Admissions'}
            </Link>
            <Link to="/contact" className="hover:text-[#0c2348] transition">
              {isMr ? 'संपर्क' : 'Contact'}
            </Link>
          </nav>

          <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
            <LanguageTogglePill variant="light" />

            <button
              type="button"
              onClick={() => handleOpenCheckout()}
              className="inline-flex items-center gap-1 bg-[#0c2348] hover:bg-[#14356b] text-white font-bold text-xs sm:text-sm px-3 sm:px-4 py-1.5 sm:py-2 rounded-full transition cursor-pointer shadow-xs"
            >
              <Heart size={13} className="text-amber-400 fill-amber-400" />
              <span>{isMr ? 'देणगी' : 'Donate'}</span>
            </button>

            <button
              type="button"
              onClick={() => setIsMobileNavOpen((prev) => !prev)}
              className="lg:hidden w-8 h-8 rounded-xl border border-stone-200 bg-stone-50 text-[#0c2348] flex items-center justify-center cursor-pointer"
              aria-label="Open menu"
            >
              {isMobileNavOpen ? <X size={17} /> : <Menu size={17} />}
            </button>
          </div>
        </div>

        {/* Clean Mobile Drawer */}
        {isMobileNavOpen && (
          <div className="lg:hidden border-t border-stone-200 bg-white px-4 py-3 space-y-1.5 shadow-lg">
            <div className="flex items-center justify-between px-3 py-2 rounded-xl bg-stone-50 border border-stone-200 mb-1">
              <span className="text-xs font-bold text-stone-600">
                {isMr ? 'भाषा बदला (Language)' : 'Switch Language'}
              </span>
              <LanguageTogglePill variant="light" />
            </div>
            <a
              href="#initiatives"
              onClick={() => setIsMobileNavOpen(false)}
              className="block py-2.5 px-3 rounded-xl text-sm font-semibold text-[#0c2348] hover:bg-stone-100"
            >
              {isMr ? 'आमचे ५ शैक्षणिक उपक्रम' : 'Our 5 Educational Initiatives'}
            </a>
            {navigationLinks.map((item) => (
              <Link
                key={item.to}
                to={item.to}
                onClick={() => setIsMobileNavOpen(false)}
                className="block py-2.5 px-3 rounded-xl text-sm font-medium text-stone-700 hover:bg-stone-100"
              >
                {item.label}
              </Link>
            ))}
          </div>
        )}
        </header>
      </div>

      {/* ============================================================ */}
      {/* 2. MOBILE-FIRST CAMPAIGN HERO & DIRECT DONATION CARD         */}
      {/* ============================================================ */}
      <main className="max-w-6xl mx-auto px-3.5 sm:px-6 pt-5 sm:pt-9 pb-12 space-y-8 sm:space-y-12">
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-9 items-start">
          {/* Left Column: Tribute Portraits + Campaign Story + Poster */}
          <div className="lg:col-span-7 space-y-4 sm:space-y-5">
            {/* Compact Dual Tribute Strip (Ergonomic on Mobile & Authoritative) */}
            <div className="rounded-2xl bg-[#0c2348] text-white p-4 sm:p-6 shadow-md">
              <div className="text-center mb-3 sm:mb-4">
                <p className="text-xs sm:text-sm font-bold text-amber-300 tracking-wide">
                  {isMr
                    ? 'परिवत्तन मिशन फाउंडेशन'
                    : 'Parivattan Mission Foundation'}
                </p>
                <p className="text-[11px] text-stone-200 mt-0.5">
                  {isMr
                    ? CAMPAIGN_CONFIG.tagline
                    : '|| Transformation Through Education, Equality Through Transformation ||'}
                </p>
                <h1 className="text-2xl sm:text-4xl font-extrabold text-white mt-1.5 leading-tight tracking-tight">
                  Be Shahu, Build Ambedkar
                </h1>
                <p className="text-xs sm:text-sm text-amber-200 font-medium mt-1">
                  {isMr
                    ? 'शैक्षणिक समानता, संधी आणि सशक्तीकरणासाठी अभियान'
                    : 'Campaign for Educational Equality, Opportunity & Empowerment'}
                </p>
              </div>

              <div className="grid grid-cols-2 gap-3 max-w-md mx-auto">
                <div className="rounded-xl bg-white/10 border border-white/15 p-2 text-center">
                  <div className="aspect-[4/4.3] rounded-lg overflow-hidden bg-stone-900 mb-1.5">
                    <img
                      src="/img/shahu maharaj.webp"
                      alt="राजर्षी शाहू महाराज"
                      className="w-full h-full object-cover object-top"
                    />
                  </div>
                  <p className="text-xs font-bold text-amber-300 leading-tight">
                    {isMr ? 'राजर्षी शाहू महाराज' : 'Rajarshi Shahu Maharaj'}
                  </p>
                  <p className="text-[10px] text-stone-300">
                    {isMr ? 'विचारांना वंदन !' : 'Saluting His Vision'}
                  </p>
                </div>

                <div className="rounded-xl bg-white/10 border border-white/15 p-2 text-center">
                  <div className="aspect-[4/4.3] rounded-lg overflow-hidden bg-stone-900 mb-1.5">
                    <img
                      src="/img/Ambedkar.jpg"
                      alt="डॉ. बाबासाहेब आंबेडकर"
                      className="w-full h-full object-cover object-top"
                    />
                  </div>
                  <p className="text-xs font-bold text-amber-300 leading-tight">
                    {isMr ? 'डॉ. बाबासाहेब आंबेडकर' : 'Dr. Babasaheb Ambedkar'}
                  </p>
                  <p className="text-[10px] text-stone-300">
                    {isMr ? 'स्वप्नांसाठी पुढे चला !' : 'March Forward for His Dream'}
                  </p>
                </div>
              </div>
            </div>

            {/* Mission Copy (Respects Selected Language) */}
            <div className="rounded-2xl bg-white border border-stone-200 p-4 sm:p-5 space-y-3 shadow-2xs">
              {isMr ? (
                <p className="text-sm sm:text-base text-stone-800 leading-relaxed">
                  <strong className="text-[#0c2348]">
                    परिवत्तन मिशन फाउंडेशनच्या &quot;Be Shahu, Build Ambedkar&quot;
                  </strong>{' '}
                  या अभियानाच्या माध्यमातून ग्रामीण, वंचित आणि आर्थिकदृष्ट्या दुर्बल विद्यार्थ्यांना शिष्यवृत्ती, लॅपटॉप मदत, CUET तयारी व परदेशी भाषा शिक्षणाद्वारे उज्ज्वल भविष्य घडविण्याचा आमचा संकल्प आहे.
                </p>
              ) : (
                <p className="text-sm sm:text-base text-stone-700 leading-relaxed">
                  Through{' '}
                  <strong className="text-[#0c2348]">
                    Parivattan Mission Foundation&apos;s &quot;Be Shahu, Build Ambedkar&quot;
                  </strong>{' '}
                  campaign, every contribution directly funds scholarships, laptops, CUET exam preparation, and foreign language training for rural and underserved students.
                </p>
              )}

              {/* Poster Zoom Preview + Trust Info */}
              <div className="pt-2.5 border-t border-stone-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={() => setIsPosterZoomed(true)}
                  className="inline-flex items-center gap-2.5 text-left rounded-xl bg-stone-50 hover:bg-stone-100 border border-stone-200 p-2 pr-3.5 transition cursor-pointer"
                >
                  <img
                    src="/img/be-shahu-build-ambedkar-poster.jpg?v=2"
                    alt="Official Campaign Poster"
                    className="w-11 h-11 rounded-lg object-cover border border-stone-200 shrink-0"
                  />
                  <div>
                    <div className="text-xs font-bold text-[#0c2348]">
                      {isMr ? 'अधिकृत अभियान पोस्टर पहा' : 'View Official Campaign Poster'}
                    </div>
                    <div className="text-[11px] text-amber-700 font-semibold flex items-center gap-1">
                      <ZoomIn size={12} />
                      <span>{isMr ? 'मोठे करून पहा' : 'Tap to Zoom Poster'}</span>
                    </div>
                  </div>
                </button>

                <div className="flex flex-wrap items-center gap-3 text-xs text-stone-600">
                  <span className="inline-flex items-center gap-1 font-medium">
                    <CheckCircle2 size={15} className="text-emerald-700" />
                    {isMr ? '१००% विद्यार्थ्यांसाठी थेट मदत' : '100% Direct Student Impact'}
                  </span>
                  <Link
                    to="/home"
                    className="inline-flex items-center gap-1 font-bold text-[#0c2348] hover:underline"
                  >
                    <Home size={14} />
                    <span>{isMr ? 'मुख्य वेबसाईट' : 'Main Website'}</span>
                  </Link>
                </div>
              </div>
            </div>
          </div>

          {/* Right Column: HIGHLIGHTED ₹5,00,000 GOAL & QUICK DONATE CARD */}
          <div className="lg:col-span-5 lg:sticky lg:top-28">
            <div className="rounded-2xl bg-white border border-stone-200 shadow-md p-5 sm:p-6 space-y-5">
              {/* Highlighted & Enlarged ₹5,00,000 (5 Lakh) Goal Box */}
              <div className="rounded-2xl bg-gradient-to-r from-amber-100 via-amber-50 to-yellow-100 border-2 border-amber-400 p-4 shadow-xs">
                <div className="flex items-center justify-between gap-2 mb-1">
                  <span className="text-xs font-extrabold uppercase tracking-wider text-amber-900">
                    {isMr ? 'निधी संकलनाचे लक्ष्य' : 'CAMPAIGN GOAL'}
                  </span>
                  <span className="text-xs font-extrabold text-emerald-900 bg-emerald-100 border border-emerald-300 px-2.5 py-0.5 rounded-full">
                    {isLoadingStats
                      ? isMr
                        ? 'अपडेट होत आहे...'
                        : 'Syncing...'
                      : `${progressPercentage}% ${isMr ? 'पूर्ण' : 'Achieved'}`}
                  </span>
                </div>

                <div className="flex flex-wrap items-baseline gap-2.5 mt-1">
                  <span className="text-3xl sm:text-4xl font-black text-[#0c2348] tracking-tight">
                    ₹{CAMPAIGN_GOAL.toLocaleString('en-IN')}
                  </span>
                  <span className="text-sm sm:text-base font-extrabold text-amber-950 bg-amber-300/80 px-2.5 py-0.5 rounded-lg">
                    {isMr ? '(५ लाख रुपये)' : '(5 Lakh INR)'}
                  </span>
                </div>

                {/* Progress Bar & Raised Summary */}
                <div className="mt-3 pt-3 border-t border-amber-300/70">
                  <div className="flex items-baseline justify-between gap-2 mb-1.5">
                    <span className="text-sm sm:text-base font-extrabold text-emerald-800">
                      ₹{amountRaised.toLocaleString('en-IN')}{' '}
                      <span className="text-xs font-semibold text-stone-700">
                        {isMr ? 'जमा' : 'Raised'}
                      </span>
                    </span>
                    <span className="text-xs font-semibold text-stone-700">
                      <strong>{totalDonorsCount}</strong>{' '}
                      {isMr
                        ? 'देणगीदार'
                        : totalDonorsCount === 1
                        ? 'Donor'
                        : 'Donors'}
                    </span>
                  </div>

                  <div className="w-full h-3.5 bg-white rounded-full overflow-hidden border border-amber-300">
                    <div
                      className="h-full bg-emerald-600 rounded-full transition-all duration-700"
                      style={{ width: `${Math.max(progressPercentage, amountRaised > 0 ? 3 : 0)}%` }}
                    />
                  </div>

                  <div className="mt-1.5 flex items-center justify-between text-[11px] font-medium text-stone-700">
                    <span>
                      {isMr ? 'शिल्लक लक्ष्य:' : 'Remaining:'} ₹
                      {Math.max(0, CAMPAIGN_GOAL - amountRaised).toLocaleString('en-IN')}
                    </span>
                    <span>{isMr ? 'रिअल-टाइम नोंद' : 'Live Verified Progress'}</span>
                  </div>
                </div>
              </div>

              {/* 4–6 Dec 2026 Campaign Countdown Timer */}
              <div className="rounded-2xl bg-[#0c2348] text-white p-3.5 sm:p-4">
                <div className="flex items-center justify-between gap-2 mb-2.5">
                  <div className="flex items-center gap-1.5 text-[11px] sm:text-xs font-bold text-amber-300">
                    <Clock size={14} className="shrink-0" />
                    <span>
                      {isMr
                        ? `अभियान कालावधी: ${CAMPAIGN_CONFIG.campaignDateRangeMr}`
                        : `Campaign Drive: ${CAMPAIGN_CONFIG.campaignDateRangeEn}`}
                    </span>
                  </div>
                  <span className="text-[10px] font-bold uppercase tracking-wider bg-white/10 text-amber-200 px-2 py-0.5 rounded-full">
                    {timeLeft.isEnded
                      ? isMr
                        ? 'पूर्ण'
                        : 'Ended'
                      : isMr
                      ? 'वेळ शिल्लक'
                      : 'Ends In'}
                  </span>
                </div>

                <div className="grid grid-cols-4 gap-2 text-center">
                  {[
                    {
                      value: timeLeft.days,
                      label: isMr ? 'दिवस' : 'Days',
                    },
                    {
                      value: timeLeft.hours,
                      label: isMr ? 'तास' : 'Hours',
                    },
                    {
                      value: timeLeft.minutes,
                      label: isMr ? 'मिनिटे' : 'Min',
                    },
                    {
                      value: timeLeft.seconds,
                      label: isMr ? 'सेकंद' : 'Sec',
                    },
                  ].map((unit) => (
                    <div
                      key={unit.label}
                      className="rounded-xl bg-white/10 border border-white/15 py-2 px-1"
                    >
                      <div className="text-lg sm:text-xl font-black font-mono text-white leading-none">
                        {String(unit.value).padStart(2, '0')}
                      </div>
                      <div className="text-[10px] font-semibold text-amber-200 mt-1">
                        {unit.label}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="space-y-3.5">
                <div>
                  <label className="block text-xs font-bold text-stone-700 mb-2">
                    {isMr ? 'योगदानाची रक्कम निवडा' : 'Choose Contribution Amount'}
                  </label>
                  <div className="grid grid-cols-3 sm:grid-cols-5 gap-2">
                    {PRESET_AMOUNTS.map((amt) => {
                      const active = !isCustomAmount && donationAmount === amt;
                      return (
                        <button
                          key={amt}
                          type="button"
                          onClick={() => handleSelectPreset(amt)}
                          className={`min-h-[44px] py-2 px-1 rounded-xl text-xs sm:text-sm font-bold border transition cursor-pointer ${
                            active
                              ? 'bg-[#0c2348] text-white border-[#0c2348] shadow-xs'
                              : 'bg-stone-50 text-stone-800 border-stone-200 hover:bg-stone-100'
                          }`}
                        >
                          ₹{amt.toLocaleString('en-IN')}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="relative">
                  <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-stone-500 font-bold text-base">
                    ₹
                  </span>
                  <input
                    type="number"
                    inputMode="numeric"
                    min="10"
                    max={CAMPAIGN_GOAL}
                    placeholder={
                      isMr
                        ? 'इतर रक्कम टाका (उदा. 200, 1500...)'
                        : 'Enter custom amount (e.g. 200, 1500...)'
                    }
                    value={customAmountStr}
                    onChange={(e) => {
                      setCustomAmountStr(e.target.value.replace(/\D/g, ''));
                      setIsCustomAmount(true);
                    }}
                    className="w-full min-h-[46px] rounded-xl border border-stone-300 bg-stone-50 focus:bg-white pl-8 pr-4 py-2.5 text-base sm:text-sm font-semibold text-stone-900 outline-none focus:border-[#0c2348]"
                  />
                </div>

                <button
                  type="button"
                  onClick={() => handleOpenCheckout()}
                  className="w-full min-h-[50px] flex items-center justify-center gap-2 rounded-xl bg-amber-500 hover:bg-amber-600 active:scale-[0.99] text-[#0c2348] font-extrabold text-sm sm:text-base shadow-sm transition cursor-pointer"
                >
                  <Heart size={18} className="fill-[#0c2348]" />
                  <span>
                    {isMr ? 'देणगी द्या' : 'Donate'}{' '}
                    {effectiveAmount > 0 ? `₹${effectiveAmount.toLocaleString('en-IN')}` : ''}
                  </span>
                  <ArrowRight size={17} />
                </button>

                <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-[11px] text-stone-500">
                  <span className="inline-flex items-center gap-1">
                    <Lock size={12} className="text-emerald-700" />
                    {isMr
                      ? 'Razorpay द्वारे सुरक्षित UPI / GPay / PhonePe / Cards'
                      : 'UPI / GPay / PhonePe / Cards via Razorpay'}
                  </span>
                  <span>• {isMr ? 'त्वरित डिजिटल पावती' : 'Instant Digital Receipt'}</span>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* ============================================================ */}
        {/* 3. आमचे शैक्षणिक उपक्रम (5 POSTER INITIATIVES)               */}
        {/* ============================================================ */}
        <section id="initiatives" className="space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2 border-b border-stone-200 pb-3">
            <div>
              <span className="text-xs font-bold text-amber-800 uppercase tracking-wider">
                {isMr ? 'शिक्षणातून उद्याचा बदल घडवूया' : 'Transforming Tomorrow Through Education'}
              </span>
              <h2 className="text-xl sm:text-2xl font-extrabold text-[#0c2348] mt-0.5 tracking-tight">
                {isMr ? 'आमचे ५ शैक्षणिक उपक्रम' : 'Our 5 Educational Initiatives'}
              </h2>
            </div>
            <p className="text-xs sm:text-sm text-stone-600">
              {isMr
                ? 'तुमची मदत थेट या उपक्रमांतील विद्यार्थ्यांपर्यंत पोहोचते.'
                : 'Your contribution goes directly to students under these 5 programs.'}
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3.5">
            {posterInitiatives.map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.id}
                  className="rounded-2xl bg-white border border-stone-200 p-4 sm:p-5 flex flex-col justify-between gap-4 shadow-2xs hover:border-amber-400 transition"
                >
                  <div className="space-y-2.5">
                    <div className="flex sm:block items-center gap-3">
                      <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 flex items-center justify-center shrink-0 sm:mb-3">
                        <Icon size={20} />
                      </div>
                      <div className="min-w-0">
                        <h3 className="font-bold text-[15px] sm:text-base text-[#0c2348] leading-snug">
                          {item.title}
                        </h3>
                        <p className="text-xs text-stone-500 font-medium">
                          {item.subtitle}
                        </p>
                      </div>
                    </div>
                    <p className="text-[13px] sm:text-xs text-stone-600 leading-relaxed">
                      {item.description}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => handleOpenCheckout(item.suggestedAmount, item.id)}
                    className="w-full min-h-[42px] px-4 py-2 rounded-xl bg-stone-50 hover:bg-[#0c2348] text-[#0c2348] hover:text-white border border-stone-200 font-bold text-xs flex items-center justify-center gap-1.5 transition cursor-pointer"
                  >
                    <span>
                      {isMr ? 'मदत' : 'Sponsor'} ₹{item.suggestedAmount.toLocaleString('en-IN')}
                    </span>
                    <ArrowRight size={13} />
                  </button>
                </div>
              );
            })}
          </div>
        </section>

        {/* ============================================================ */}
        {/* 4. SUPPORT, HELP & FOUNDATION WEBSITE LINKS                  */}
        {/* ============================================================ */}
        <section className="rounded-2xl bg-white border border-stone-200 p-5 sm:p-6 flex flex-col md:flex-row md:items-center justify-between gap-5">
          <div className="space-y-1.5">
            <h3 className="text-base sm:text-lg font-extrabold text-[#0c2348]">
              {isMr ? 'शंका किंवा सहकार्य हवे असल्यास संपर्क साधा' : 'Need Help or Want to Partner?'}
            </h3>
            <p className="text-xs sm:text-sm text-stone-600">
              {isMr
                ? 'परिवत्तन मिशन फाउंडेशन • तुळजापूर, महाराष्ट्र'
                : 'Parivattan Mission Foundation • Tuljapur, Maharashtra'}
            </p>
            <div className="flex flex-wrap items-center gap-3 pt-1">
              <a
                href="tel:+919226345875"
                className="inline-flex items-center gap-1.5 text-xs font-bold text-[#0c2348] bg-stone-100 hover:bg-stone-200 px-3 py-2 rounded-lg"
              >
                <Phone size={13} />
                <span>+91 92263 45875</span>
              </a>
              <a
                href="https://wa.me/919226345875?text=Namaste%20Parivattan%20Foundation,%20I%20would%20like%20to%20support%20Be%20Shahu,%20Build%20Ambedkar%20Campaign."
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-800 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 px-3 py-2 rounded-lg"
              >
                <MessageCircle size={13} />
                <span>{isMr ? 'WhatsApp मदत' : 'WhatsApp Support'}</span>
              </a>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            {navigationLinks.map((page) => (
              <Link
                key={page.to}
                to={page.to}
                className="px-3.5 py-2 rounded-xl border border-stone-200 bg-stone-50 hover:bg-[#0c2348] hover:text-white text-xs font-semibold text-stone-700 transition"
              >
                {page.label}
              </Link>
            ))}
          </div>
        </section>
      </main>

      {/* ============================================================ */}
      {/* FOOTER                                                       */}
      {/* ============================================================ */}
      <footer className="border-t border-stone-200 bg-white text-stone-500 text-xs py-5 px-4">
        <div className="max-w-6xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-2 text-center">
          <div>
            © 2026 {isMr ? 'परिवत्तन मिशन फाउंडेशन' : 'Parivattan Mission Foundation'} • Be Shahu, Build Ambedkar
          </div>
          <div className="flex items-center gap-3">
            <Link to="/privacy-policy" className="hover:text-stone-800">
              {isMr ? 'गोपनीयता धोरण' : 'Privacy Policy'}
            </Link>
            <span>•</span>
            <Link to="/rules" className="hover:text-stone-800">
              {isMr ? 'नियम व अटी' : 'Terms'}
            </Link>
          </div>
        </div>
      </footer>

      {/* ============================================================ */}
      {/* STICKY MOBILE BOTTOM DONATE BAR (HIGHLIGHTED ₹5L GOAL)       */}
      {/* ============================================================ */}
      <div className="lg:hidden fixed bottom-0 inset-x-0 z-40 bg-white/95 backdrop-blur-md border-t-2 border-amber-400 px-4 pt-2.5 pb-[max(0.65rem,env(safe-area-inset-bottom))] flex items-center justify-between gap-3 shadow-[0_-4px_20px_rgba(0,0,0,0.08)]">
        <div className="min-w-0">
          <div className="text-xs font-extrabold text-[#0c2348] truncate">
            {isMr ? 'लक्ष्य ₹5,00,000' : 'Goal ₹5,00,000'}{' '}
            <span className="text-amber-700">{isMr ? '(५ लाख)' : '(5L)'}</span>
          </div>
          <div className="text-[11px] font-semibold text-emerald-700 truncate">
            ₹{amountRaised.toLocaleString('en-IN')} {isMr ? 'जमा' : 'Raised'}
          </div>
        </div>

        <button
          type="button"
          onClick={() => handleOpenCheckout()}
          className="shrink-0 min-h-[44px] flex items-center justify-center gap-1.5 bg-amber-500 hover:bg-amber-600 active:scale-95 text-[#0c2348] font-extrabold text-sm px-5 py-2 rounded-full shadow-sm transition cursor-pointer"
        >
          <Heart size={15} className="fill-[#0c2348]" />
          <span>
            {isMr ? 'देणगी द्या' : 'Donate'}{' '}
            {effectiveAmount > 0 ? `₹${effectiveAmount.toLocaleString('en-IN')}` : ''}
          </span>
        </button>
      </div>

      {/* ============================================================ */}
      {/* MODAL 1: MOBILE BOTTOM-SHEET / DESKTOP RAZORPAY CHECKOUT     */}
      {/* (ONLY Amount, Full Name, Phone Number, Optional Email ID)    */}
      {/* ============================================================ */}
      {isRazorpayModalOpen && (
        <div
          onClick={() => !isProcessingPayment && setIsRazorpayModalOpen(false)}
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-end sm:items-center justify-center sm:p-4 animate-in fade-in duration-200"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white w-full sm:max-w-md rounded-t-3xl sm:rounded-2xl p-5 sm:p-6 pb-[max(1.25rem,env(safe-area-inset-bottom))] relative shadow-2xl max-h-[92vh] overflow-y-auto animate-in slide-in-from-bottom-6 sm:zoom-in-95 duration-200"
          >
            {/* Mobile Sheet Drag Handle */}
            <div className="sm:hidden w-10 h-1 rounded-full bg-stone-300 mx-auto mb-3" />

            <button
              type="button"
              disabled={isProcessingPayment}
              onClick={() => setIsRazorpayModalOpen(false)}
              className="absolute top-4 right-4 w-8 h-8 rounded-full bg-stone-100 hover:bg-stone-200 text-stone-600 flex items-center justify-center cursor-pointer disabled:opacity-40"
              aria-label="Close"
            >
              <X size={17} />
            </button>

            <div className="flex items-center justify-between gap-2 pr-9 mb-4">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-9 h-9 rounded-xl bg-[#0c2348] text-amber-400 flex items-center justify-center shrink-0">
                  <Lock size={17} />
                </div>
                <div className="min-w-0">
                  <h3 className="text-base sm:text-lg font-bold text-[#0c2348] truncate">
                    {isMr ? 'तुमचे योगदान पूर्ण करा' : 'Complete Your Donation'}
                  </h3>
                  <p className="text-xs text-stone-500 truncate">
                    {isMr ? 'परिवत्तन मिशन फाउंडेशन' : 'Parivattan Mission Foundation'} • Be Shahu, Build Ambedkar
                  </p>
                </div>
              </div>
            </div>

            <form onSubmit={handleRazorpaySubmit} className="space-y-4">
              {/* Amount Picker */}
              <div>
                <label className="block text-xs font-bold text-stone-700 mb-1.5">
                  {isMr ? 'देणगीची रक्कम (₹) *' : 'Donation Amount (₹) *'}
                </label>
                <div className="grid grid-cols-5 gap-1.5 mb-2">
                  {PRESET_AMOUNTS.map((amt) => {
                    const active = !isCustomAmount && donationAmount === amt;
                    return (
                      <button
                        type="button"
                        key={amt}
                        onClick={() => handleSelectPreset(amt)}
                        className={`min-h-[40px] rounded-xl text-xs font-bold border transition cursor-pointer ${
                          active
                            ? 'bg-[#0c2348] text-white border-[#0c2348]'
                            : 'bg-stone-50 text-stone-700 border-stone-200 hover:bg-stone-100'
                        }`}
                      >
                        ₹{amt >= 1000 ? `${amt / 1000}k` : amt}
                      </button>
                    );
                  })}
                </div>
                <div className="relative">
                  <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-stone-500 font-bold text-base">
                    ₹
                  </span>
                  <input
                    type="number"
                    inputMode="numeric"
                    min="10"
                    max={CAMPAIGN_GOAL}
                    placeholder={
                      isMr
                        ? 'इतर रक्कम टाका (किमान ₹10)'
                        : 'Or enter custom amount (min ₹10)'
                    }
                    value={customAmountStr}
                    onChange={(e) => {
                      setCustomAmountStr(e.target.value.replace(/\D/g, ''));
                      setIsCustomAmount(true);
                    }}
                    className="w-full min-h-[46px] bg-stone-50 focus:bg-white border border-stone-300 rounded-xl pl-8 pr-3 py-2.5 text-base sm:text-sm font-semibold text-stone-900 outline-none focus:border-[#0c2348]"
                  />
                </div>
              </div>

              {/* Full Name */}
              <div>
                <label className="block text-xs font-bold text-stone-700 mb-1">
                  {isMr ? 'पूर्ण नाव *' : 'Full Name *'}
                </label>
                <input
                  type="text"
                  required
                  autoComplete="name"
                  placeholder={isMr ? 'तुमचे पूर्ण नाव टाका' : 'Enter your full name'}
                  value={donorName}
                  onChange={(e) => setDonorName(e.target.value)}
                  className="w-full min-h-[46px] bg-stone-50 focus:bg-white border border-stone-300 rounded-xl px-3.5 py-2.5 text-base sm:text-sm text-stone-900 outline-none focus:border-[#0c2348]"
                />
              </div>

              {/* Phone & Optional Email */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-stone-700 mb-1">
                    {isMr ? 'मोबाईल नंबर *' : 'Phone Number *'}
                  </label>
                  <input
                    type="tel"
                    inputMode="numeric"
                    autoComplete="tel"
                    required
                    maxLength={13}
                    placeholder={isMr ? '10-अंकी मोबाईल नंबर' : '10-digit mobile number'}
                    value={donorPhone}
                    onChange={(e) => setDonorPhone(normalizeIndianPhone(e.target.value))}
                    className="w-full min-h-[46px] bg-stone-50 focus:bg-white border border-stone-300 rounded-xl px-3.5 py-2.5 text-base sm:text-sm text-stone-900 font-mono outline-none focus:border-[#0c2348]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-stone-700 mb-1">
                    {isMr ? 'ईमेल आयडी' : 'Email ID'}{' '}
                    <span className="text-stone-400 font-normal">
                      {isMr ? '(ऐच्छिक)' : '(Optional)'}
                    </span>
                  </label>
                  <input
                    type="email"
                    autoComplete="email"
                    placeholder={isMr ? 'रसीद हवी असल्यास (ऐच्छिक)' : 'you@example.com (Optional)'}
                    value={donorEmail}
                    onChange={(e) => setDonorEmail(e.target.value)}
                    className="w-full min-h-[46px] bg-stone-50 focus:bg-white border border-stone-300 rounded-xl px-3.5 py-2.5 text-base sm:text-sm text-stone-900 outline-none focus:border-[#0c2348]"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={isProcessingPayment}
                className="w-full min-h-[50px] bg-amber-500 hover:bg-amber-600 active:scale-[0.99] text-[#0c2348] font-extrabold text-base sm:text-sm rounded-xl shadow-sm flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
              >
                <Lock size={16} />
                <span>
                  {isProcessingPayment
                    ? isMr
                      ? 'Razorpay उघडत आहे...'
                      : 'Opening Razorpay...'
                    : isMr
                    ? `₹${effectiveAmount.toLocaleString('en-IN')} सुरक्षित पेमेंट करा`
                    : `Pay ₹${effectiveAmount.toLocaleString('en-IN')} Securely`}
                </span>
                <ArrowRight size={16} />
              </button>

              <p className="text-center text-[11px] text-stone-500">
                {isMr
                  ? 'Razorpay द्वारे १००% सुरक्षित • UPI / GPay / PhonePe / Cards'
                  : '100% encrypted via Razorpay • UPI / GPay / PhonePe / Cards'}
              </p>
            </form>
          </div>
        </div>
      )}

      {/* ============================================================ */}
      {/* MODAL 2: CELEBRATION + OFFICIAL RECEIPT MODAL                */}
      {/* ============================================================ */}
      {receipt && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-end sm:items-center justify-center sm:p-4 animate-in fade-in duration-300">
          <div className="bg-white border border-stone-200 rounded-t-3xl sm:rounded-3xl max-w-lg w-full p-5 sm:p-6 pb-[max(1.25rem,env(safe-area-inset-bottom))] relative shadow-2xl max-h-[92vh] overflow-y-auto animate-in zoom-in-95 duration-400">
            <button
              type="button"
              onClick={() => setReceipt(null)}
              className="absolute top-3.5 right-3.5 z-10 w-8 h-8 rounded-full bg-stone-100 hover:bg-stone-200 text-stone-600 flex items-center justify-center cursor-pointer"
              aria-label="Close"
            >
              <X size={16} />
            </button>

            <DonationCelebrationBanner
              variant="light"
              donorName={receipt.donorName}
              amount={receipt.amount}
              donorEmail={receipt.donorEmail}
              emailStatus={receiptEmailStatus}
              subtitle={
                isMr
                  ? 'अधिकृत देणगी पावती • Be Shahu, Build Ambedkar'
                  : 'Official Donation Receipt • Be Shahu, Build Ambedkar'
              }
              onResendEmail={() => {
                if (!receipt.donorEmail) return;
                setReceiptEmailStatus('sending');
                sendDonationReceiptEmail({
                  donorName: receipt.donorName,
                  donorEmail: receipt.donorEmail,
                  amount: receipt.amount,
                  cause: `Be Shahu, Build Ambedkar — ${receipt.cause}`,
                  paymentId: receipt.paymentId,
                  receiptNo: receipt.receiptNo,
                  donorPhone: receipt.donorPhone,
                })
                  .then((r) => setReceiptEmailStatus(r?.success ? 'sent' : 'error'))
                  .catch(() => setReceiptEmailStatus('error'));
              }}
            />

            <div className="bg-[#faf8f4] border border-stone-200 text-stone-900 rounded-2xl p-4 text-xs space-y-2.5">
              <div className="border-b border-stone-200 pb-2 flex justify-between gap-2">
                <div>
                  <h4 className="font-extrabold text-sm text-[#0c2348]">
                    {isMr ? 'परिवत्तन मिशन फाउंडेशन' : 'PARIVATTAN MISSION FOUNDATION'}
                  </h4>
                  <p className="text-[11px] text-stone-600">
                    {isMr ? 'Parivattan Mission Foundation • ' : ''}Be Shahu, Build Ambedkar
                  </p>
                </div>
                <div className="text-right shrink-0">
                  <span className="block font-bold text-amber-800 font-mono">{receipt.receiptNo}</span>
                  <span className="text-[10px] text-stone-500">{receipt.date}</span>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2 text-[11px] border-b border-stone-200 pb-2">
                <div>
                  <span className="text-stone-500 block">{isMr ? 'देणगीदार' : 'Donor'}</span>
                  <strong>{receipt.donorName}</strong>
                </div>
                <div>
                  <span className="text-stone-500 block">{isMr ? 'मोबाईल' : 'Phone'}</span>
                  <strong className="font-mono">{receipt.donorPhone}</strong>
                </div>
                {receipt.donorEmail && (
                  <div className="col-span-2">
                    <span className="text-stone-500 block">{isMr ? 'ईमेल' : 'Email'}</span>
                    <span className="break-all">{receipt.donorEmail}</span>
                  </div>
                )}
              </div>
              <div className="bg-white p-3 rounded-xl border border-stone-200 flex justify-between items-center gap-2">
                <div className="min-w-0">
                  <span className="text-[10px] text-stone-500 font-bold block uppercase">
                    {isMr ? 'अभियान / उपक्रम' : 'Campaign / Cause'}
                  </span>
                  <span className="font-bold text-stone-900 block truncate">{receipt.cause}</span>
                </div>
                <div className="text-right shrink-0">
                  <span className="text-[10px] text-emerald-700 font-bold block uppercase">
                    {isMr ? 'जमा रक्कम' : 'Paid'}
                  </span>
                  <span className="text-base font-black text-emerald-700">
                    ₹{receipt.amount.toLocaleString('en-IN')}
                  </span>
                </div>
              </div>
              <div className="text-[11px] text-stone-500 flex justify-between gap-2">
                <span>{isMr ? 'Razorpay पेमेंट आयडी:' : 'Razorpay Payment ID:'}</span>
                <span className="font-mono text-stone-700 break-all text-right">{receipt.paymentId}</span>
              </div>
            </div>

            <div className="mt-4 flex gap-2.5">
              <button
                type="button"
                onClick={() => window.print()}
                className="flex-1 min-h-[44px] flex items-center justify-center gap-1.5 bg-[#0c2348] hover:bg-[#14356b] text-white font-bold text-xs rounded-xl cursor-pointer"
              >
                <Printer size={14} />
                <span>{isMr ? 'पावती प्रिंट करा' : 'Print Receipt'}</span>
              </button>
              <button
                type="button"
                onClick={() => setReceipt(null)}
                className="flex-1 min-h-[44px] bg-amber-500 hover:bg-amber-600 text-[#0c2348] font-bold text-xs rounded-xl cursor-pointer"
              >
                {isMr ? 'पूर्ण' : 'Done'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ============================================================ */}
      {/* MODAL 3: POSTER FULLSCREEN LIGHTBOX                          */}
      {/* ============================================================ */}
      {isPosterZoomed && (
        <div
          onClick={() => setIsPosterZoomed(false)}
          className="fixed inset-0 z-50 bg-black/85 backdrop-blur-sm flex items-center justify-center p-3 sm:p-6 cursor-pointer"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative max-w-2xl w-full flex flex-col items-center cursor-default"
          >
            <button
              type="button"
              onClick={() => setIsPosterZoomed(false)}
              className="absolute -top-2 -right-2 sm:top-2 sm:right-2 z-10 w-9 h-9 rounded-full bg-white text-stone-900 hover:bg-amber-500 flex items-center justify-center shadow-lg cursor-pointer"
              aria-label="Close Poster"
            >
              <X size={18} />
            </button>
            <img
              src="/img/be-shahu-build-ambedkar-poster.jpg?v=2"
              alt="Be Shahu, Build Ambedkar Campaign Poster"
              className="max-h-[88vh] w-auto rounded-2xl shadow-2xl object-contain bg-white"
            />
          </div>
        </div>
      )}
    </div>
  );
};

export default CampaignPage;
