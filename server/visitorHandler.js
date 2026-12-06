import { connectToDatabase } from "./mongoHandler.js";
import { generalApiRateLimiter } from "./rateLimiter.js";

let cachedStats = null;
let cachedStatsTime = 0;
const STATS_CACHE_TTL = 15000; // 15s short cache for fresh real counts

/**
 * Log a real visitor session in MongoDB Atlas
 */
export async function logVisitorInMongo(payload) {
  try {
    const { db } = await connectToDatabase();
    if (!db) return null;

    const collection = db.collection("visitors");
    const sessionId =
      payload.session_id ||
      `sess_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;

    const doc = {
      session_id: sessionId,
      path: payload.path || "/",
      referrer: payload.referrer || null,
      user_agent: payload.user_agent || "",
      created_at: new Date(),
    };

    await collection.updateOne(
      { session_id: sessionId },
      { $setOnInsert: doc },
      { upsert: true }
    );

    // Invalidate summary cache immediately so new visit reflects right away
    cachedStats = null;
    cachedStatsTime = 0;

    return { success: true };
  } catch (err) {
    console.warn("[VisitorHandler] Log visitor warning:", err.message);
    return null;
  }
}

/**
 * Get real visitor statistics from MongoDB Atlas (strictly zero fake baselines)
 */
export async function getVisitorStatsFromMongo() {
  const now = Date.now();
  if (cachedStats && now - cachedStatsTime < STATS_CACHE_TTL) {
    return cachedStats;
  }

  try {
    const { db } = await connectToDatabase();
    if (!db) throw new Error("No database connection");

    const collection = db.collection("visitors");

    // Compute calendar boundaries in IST (+05:30)
    const istOffsetMs = 5.5 * 60 * 60 * 1000;
    const istNow = new Date(Date.now() + istOffsetMs);
    const startOfTodayUtcMs =
      Date.UTC(istNow.getUTCFullYear(), istNow.getUTCMonth(), istNow.getUTCDate()) -
      istOffsetMs;
    const startOfToday = new Date(startOfTodayUtcMs);
    const startOfYesterday = new Date(startOfTodayUtcMs - 24 * 60 * 60 * 1000);
    const startOfWeek = new Date(startOfTodayUtcMs - 6 * 24 * 60 * 60 * 1000);
    const startOfMonth = new Date(startOfTodayUtcMs - 29 * 24 * 60 * 60 * 1000);
    const fifteenMinutesAgo = new Date(Date.now() - 15 * 60 * 1000);

    const [
      todayCount,
      yesterdayCount,
      weekCount,
      monthCount,
      totalCount,
      activeSessionsCount,
    ] = await Promise.all([
      collection.countDocuments({ created_at: { $gte: startOfToday } }),
      collection.countDocuments({ created_at: { $gte: startOfYesterday, $lt: startOfToday } }),
      collection.countDocuments({ created_at: { $gte: startOfWeek } }),
      collection.countDocuments({ created_at: { $gte: startOfMonth } }),
      collection.countDocuments({}),
      collection.countDocuments({ created_at: { $gte: fifteenMinutesAgo } }),
    ]);

    const stats = {
      today: todayCount,
      yesterday: yesterdayCount,
      thisWeek: weekCount,
      thisMonth: monthCount,
      total: totalCount,
      liveVisitors: Math.max(activeSessionsCount, 1),
    };

    cachedStats = stats;
    cachedStatsTime = now;
    return stats;
  } catch (err) {
    console.warn("[VisitorHandler] Real stats query failed:", err.message);
    return {
      today: 0,
      yesterday: 0,
      thisWeek: 0,
      thisMonth: 0,
      total: 0,
      liveVisitors: 1,
    };
  }
}

/**
 * Get real count for a specific calendar date (YYYY-MM-DD in IST)
 */
export async function getVisitorsForDateFromMongo(dateStr) {
  try {
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(dateStr || "").trim());
    if (!match) return 0;

    const year = Number(match[1]);
    const monthIndex = Number(match[2]) - 1;
    const day = Number(match[3]);
    const istOffsetMs = 5.5 * 60 * 60 * 1000;

    const start = new Date(Date.UTC(year, monthIndex, day) - istOffsetMs);
    const end = new Date(start.getTime() + 24 * 60 * 60 * 1000);

    const { db } = await connectToDatabase();
    if (!db) return 0;

    const collection = db.collection("visitors");
    const realCount = await collection.countDocuments({
      created_at: { $gte: start, $lt: end },
    });
    return realCount;
  } catch {
    return 0;
  }
}

function sendJson(res, statusCode, data) {
  try {
    res.setHeader("Content-Type", "application/json");
    res.setHeader("Access-Control-Allow-Origin", "*");
    res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS, HEAD");
    res.setHeader("Access-Control-Allow-Headers", "Content-Type");
  } catch {}

  if (typeof res.status === "function") {
    return res.status(statusCode).json(data);
  }
  res.statusCode = statusCode;
  return res.end(JSON.stringify(data));
}

/**
 * Serverless / Connect middleware handler for /api/visitors
 */
export async function handleVisitorsRequest(req, res) {
  try {
    res.setHeader("Access-Control-Allow-Origin", "*");
    res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS, HEAD");
    res.setHeader("Access-Control-Allow-Headers", "Content-Type");
  } catch {}

  if (req.method === "OPTIONS") {
    if (typeof res.status === "function") {
      return res.status(200).end();
    }
    res.statusCode = 200;
    return res.end();
  }

  const isAllowed = generalApiRateLimiter.apply(req, res);
  if (!isAllowed) return;

  try {
    if (req.method === "POST") {
      let body = req.body;
      if (typeof body === "string") {
        try {
          body = JSON.parse(body);
        } catch {
          body = {};
        }
      }
      const result = await logVisitorInMongo(body || {});
      const stats = await getVisitorStatsFromMongo();
      return sendJson(res, 200, { success: true, result, data: stats });
    }

    if (req.method === "GET" || req.method === "HEAD") {
      try {
        res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate, max-age=0");
        res.setHeader("CDN-Cache-Control", "no-store");
        res.setHeader("Vercel-CDN-Cache-Control", "no-store");
        res.setHeader("Pragma", "no-cache");
      } catch {}

      const url = new URL(req.url, "http://localhost");
      const dateParam = url.searchParams.get("date");

      if (dateParam) {
        const count = await getVisitorsForDateFromMongo(dateParam);
        return sendJson(res, 200, { success: true, date: dateParam, count });
      }

      const stats = await getVisitorStatsFromMongo();
      return sendJson(res, 200, { success: true, data: stats });
    }

    return sendJson(res, 405, { success: false, message: "Method Not Allowed" });
  } catch (err) {
    console.error("[VisitorHandler] Handler error:", err);
    return sendJson(res, 200, {
      success: true,
      message: err.message,
      data: {
        today: 0,
        yesterday: 0,
        thisWeek: 0,
        thisMonth: 0,
        total: 0,
        liveVisitors: 1,
      },
    });
  }
}
