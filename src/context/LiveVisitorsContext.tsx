import React, { createContext, useContext, useEffect, useState } from "react";
import { logVisitor, getVisitorStats } from "@/lib/supabase-admin";

interface LiveVisitorsContextValue {
  count: number;
}

const LiveVisitorsContext = createContext<LiveVisitorsContextValue>({ count: 1 });

export const LiveVisitorsProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const [count, setCount] = useState(1);

  useEffect(() => {
    let isMounted = true;

    const runTrackingAndSync = async () => {
      try {
        if (typeof window === "undefined" || typeof navigator === "undefined") return;

        const ua = navigator.userAgent || "";
        const isBot =
          /bot|crawl|spider|slurp|facebookexternalhit|whatsapp|preview|headless|phantom|puppeteer|lighthouse/i.test(
            ua
          ) || (navigator as any).webdriver;
        if (isBot) return;

        const todayStr = new Date().toISOString().slice(0, 10);
        const lastLoggedDate = localStorage.getItem("parivattan_visitor_last_logged_date");
        const sessionKey = "parivattan_visitor_session";
        const existingSession = sessionStorage.getItem(sessionKey);

        if (lastLoggedDate !== todayStr && !existingSession) {
          const sessionId = `pmf_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;
          sessionStorage.setItem(sessionKey, sessionId);
          localStorage.setItem("parivattan_visitor_last_logged_date", todayStr);

          const postStats = await logVisitor({
            session_id: sessionId,
            path: window.location.pathname,
            referrer: document.referrer || null,
            user_agent: ua,
          });
          if (isMounted && postStats && typeof postStats.liveVisitors === "number") {
            setCount(Math.max(postStats.liveVisitors, 1));
            return;
          }
        }

        // Sync real active session count from MongoDB
        const realStats = await getVisitorStats();
        if (isMounted && realStats && typeof realStats.liveVisitors === "number") {
          setCount(Math.max(realStats.liveVisitors, 1));
        }
      } catch {}
    };

    runTrackingAndSync();
    return () => {
      isMounted = false;
    };
  }, []);

  return (
    <LiveVisitorsContext.Provider value={{ count }}>{children}</LiveVisitorsContext.Provider>
  );
};

export const useLiveVisitors = () => useContext(LiveVisitorsContext);
