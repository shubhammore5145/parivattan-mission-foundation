import { supabase } from "./supabase-admin";
import {
  LanguageCourse,
  getStoredCourses,
  refreshLanguageCoursesInMemory,
} from "@/data/languageCoursesData";

export const SYSTEM_CUSTOM_COURSES_ID = "00000000-0000-0000-0000-000000000002";
const STORAGE_KEY = "parivattan_custom_courses";

let inFlightCoursesSync: Promise<LanguageCourse[]> | null = null;

/**
 * Applies a raw cloud payload string from SYSTEM_CUSTOM_COURSES into localStorage + memory
 */
export const applyCloudCoursesPayload = (rawMessage?: string | null): LanguageCourse[] | null => {
  if (!rawMessage || typeof rawMessage !== "string") return null;
  try {
    const parsed = JSON.parse(rawMessage);
    if (!Array.isArray(parsed)) return null;

    if (parsed.length === 0) {
      localStorage.removeItem(STORAGE_KEY);
    } else {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(parsed));
    }

    const updated = refreshLanguageCoursesInMemory();
    if (typeof window !== "undefined") {
      window.dispatchEvent(new Event("courses-updated"));
      window.dispatchEvent(new Event("batch-seats-updated"));
    }
    return updated;
  } catch (err) {
    console.warn("[CloudSync] Failed parsing custom courses payload:", err);
    return null;
  }
};

/**
 * Saves all custom courses to both MongoDB Atlas and Supabase cloud databases
 */
export const saveCoursesToCloud = async (courses: LanguageCourse[]): Promise<void> => {
  const payload = {
    id: SYSTEM_CUSTOM_COURSES_ID,
    name: "SYSTEM_CUSTOM_COURSES",
    education: "System Configuration",
    college_name: "Parivattan Cloud Sync",
    address: "System",
    program: "SYSTEM_CUSTOM_COURSES",
    message: JSON.stringify(courses),
    status: "completed" as const,
  };

  // 1. Save to MongoDB Atlas
  try {
    const res = await fetch("/api/admissions", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      cache: "no-store",
      body: JSON.stringify(payload),
    });
    if (!res.ok) {
      console.warn("[CloudSync] MongoDB custom courses save HTTP status:", res.status);
    } else {
      console.log("[CloudSync] Custom courses synced to MongoDB Atlas");
    }
  } catch (mErr) {
    console.warn("[CloudSync] MongoDB notice syncing custom courses:", mErr);
  }

  // 2. Save to Supabase
  try {
    const { error } = await supabase.from("admissions").upsert([payload], { onConflict: "id" });
    if (error) {
      await supabase.from("admissions").insert([payload]);
    }
    console.log("[CloudSync] Custom courses synced to Supabase");
  } catch (sErr) {
    console.warn("[CloudSync] Supabase notice syncing custom courses:", sErr);
  }
};

/**
 * Loads custom courses from cloud (MongoDB / Supabase) and updates local cache
 */
export const syncCoursesFromCloud = async (forceFresh = false): Promise<LanguageCourse[]> => {
  if (inFlightCoursesSync && !forceFresh) {
    return inFlightCoursesSync;
  }

  const runSync = async (): Promise<LanguageCourse[]> => {
    let rawPayload: string | null = null;

    // 1. Try MongoDB Atlas (always bypass Vercel Edge and server TTL cache)
    try {
      const res = await fetch(`/api/admissions?fresh=true&_t=${Date.now()}`, {
        cache: "no-store",
      });
      if (res.ok) {
        const result = await res.json();
        if (Array.isArray(result?.data)) {
          const sysRow = result.data.find(
            (r: any) =>
              r.id === SYSTEM_CUSTOM_COURSES_ID ||
              r.name === "SYSTEM_CUSTOM_COURSES" ||
              r.program === "SYSTEM_CUSTOM_COURSES"
          );
          if (sysRow?.message) {
            rawPayload = sysRow.message;
          }
        }
      }
    } catch (mErr) {
      console.warn("[CloudSync] MongoDB course fetch notice:", mErr);
    }

    // 2. If not found in MongoDB, try Supabase
    if (!rawPayload) {
      try {
        const { data } = await supabase
          .from("admissions")
          .select("*")
          .eq("id", SYSTEM_CUSTOM_COURSES_ID)
          .maybeSingle();

        if (data?.message) {
          rawPayload = data.message;
        }
      } catch (sErr) {
        console.warn("[CloudSync] Supabase course fetch notice:", sErr);
      }
    }

    if (rawPayload) {
      const updated = applyCloudCoursesPayload(rawPayload);
      if (updated) return updated;
    }

    return getStoredCourses();
  };

  const promise = runSync().finally(() => {
    if (inFlightCoursesSync === promise) {
      inFlightCoursesSync = null;
    }
  });
  inFlightCoursesSync = promise;
  return promise;
};
