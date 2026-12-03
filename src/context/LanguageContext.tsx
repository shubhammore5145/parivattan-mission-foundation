import React, { createContext, useContext, useState, useEffect } from "react";

export type SiteLanguage = "mr" | "en";

interface LanguageContextValue {
  lang: SiteLanguage;
  setLang: (lang: SiteLanguage) => void;
  toggleLang: () => void;
}

const STORAGE_KEY = "parivattan_site_lang";

const LanguageContext = createContext<LanguageContextValue>({
  lang: "mr",
  setLang: () => {},
  toggleLang: () => {},
});

export const LanguageProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const [lang, setLangState] = useState<SiteLanguage>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved === "en" || saved === "mr") return saved;
    } catch {
      // ignore storage errors
    }
    return "mr";
  });

  const setLang = (next: SiteLanguage) => {
    setLangState(next);
    try {
      localStorage.setItem(STORAGE_KEY, next);
      document.documentElement.lang = next === "mr" ? "mr" : "en";
    } catch {
      // ignore
    }
  };

  const toggleLang = () => {
    setLang(lang === "mr" ? "en" : "mr");
  };

  useEffect(() => {
    try {
      document.documentElement.lang = lang === "mr" ? "mr" : "en";
    } catch {
      // ignore
    }
  }, [lang]);

  return (
    <LanguageContext.Provider value={{ lang, setLang, toggleLang }}>
      {children}
    </LanguageContext.Provider>
  );
};

export const useLanguage = () => useContext(LanguageContext);

interface LanguageTogglePillProps {
  variant?: "light" | "dark";
  className?: string;
}

/**
 * Compact segmented language toggle (`मराठी` | `EN`) designed cleanly for mobile and desktop headers.
 */
export const LanguageTogglePill: React.FC<LanguageTogglePillProps> = ({
  variant = "light",
  className = "",
}) => {
  const { lang, setLang } = useLanguage();
  const isDark = variant === "dark";

  return (
    <div
      role="group"
      aria-label="Language switch"
      className={`inline-flex items-center rounded-full p-0.5 border text-[11px] font-bold shrink-0 ${
        isDark
          ? "bg-black/35 border-white/25 text-white"
          : "bg-stone-100 border-stone-200 text-stone-700"
      } ${className}`}
    >
      <button
        type="button"
        onClick={() => setLang("mr")}
        className={`px-2 sm:px-2.5 py-1 rounded-full transition cursor-pointer leading-none ${
          lang === "mr"
            ? isDark
              ? "bg-amber-400 text-[#0c2348] shadow-xs"
              : "bg-[#0c2348] text-white shadow-xs"
            : isDark
            ? "text-stone-200 hover:text-white"
            : "text-stone-600 hover:text-stone-900"
        }`}
      >
        मराठी
      </button>
      <button
        type="button"
        onClick={() => setLang("en")}
        className={`px-2 sm:px-2.5 py-1 rounded-full transition cursor-pointer leading-none ${
          lang === "en"
            ? isDark
              ? "bg-amber-400 text-[#0c2348] shadow-xs"
              : "bg-[#0c2348] text-white shadow-xs"
            : isDark
            ? "text-stone-200 hover:text-white"
            : "text-stone-600 hover:text-stone-900"
        }`}
      >
        EN
      </button>
    </div>
  );
};
