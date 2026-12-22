import { connectToDatabase } from "./mongoHandler.js";
import { generalApiRateLimiter } from "./rateLimiter.js";

/**
 * Normalizes a MongoDB donation document into the frontend Donation shape.
 */
function normalizeMongoDonation(doc) {
  if (!doc) return null;
  return {
    id: doc.id || (doc._id ? String(doc._id) : ""),
    amount: Number(doc.amount) || 0,
    currency: doc.currency || "INR",
    payment_id: doc.payment_id || "",
    order_id: doc.order_id || "",
    service_id: doc.service_id || "",
    service_name: doc.service_name || "",
    donor_name: doc.donor_name || "",
    donor_email: doc.donor_email || "",
    donor_phone: doc.donor_phone || "",
    status: doc.status || "completed",
    donation_type:
      doc.donation_type ||
      (String(doc.order_id || "").startsWith("OFFLINE") ||
      String(doc.payment_id || "").startsWith("OFFLINE")
        ? "offline"
        : "online"),
    payment_mode: doc.payment_mode || "",
    notes: doc.notes || "",
    created_at:
      doc.created_at instanceof Date
        ? doc.created_at.toISOString()
        : doc.created_at || new Date().toISOString(),
    updated_at:
      doc.updated_at instanceof Date
        ? doc.updated_at.toISOString()
        : doc.updated_at || new Date().toISOString(),
  };
}

/**
 * Handles all /api/donations requests (GET, POST, PUT, DELETE) backed by MongoDB Atlas.
 */
export async function handleDonationsRequest(req, res) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET, POST, PUT, DELETE, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization");
  res.setHeader("Content-Type", "application/json");

  if (req.method === "OPTIONS") {
    res.statusCode = 200;
    return res.end(JSON.stringify({ ok: true }));
  }

  if (!generalApiRateLimiter.apply(req, res)) {
    return;
  }

  try {
    const { db } = await connectToDatabase();
    if (!db) {
      throw new Error("Could not connect to MongoDB database");
    }

    const collection = db.collection("donations");
    const method = (req.method || "GET").toUpperCase();

    if (method === "GET") {
      res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate, max-age=0");
      res.setHeader("CDN-Cache-Control", "no-store");
      res.setHeader("Vercel-CDN-Cache-Control", "no-store");
      res.setHeader("Pragma", "no-cache");
      const docs = await collection
        .find({})
        .sort({ created_at: -1 })
        .limit(1000)
        .toArray();
      const normalized = docs.map(normalizeMongoDonation).filter(Boolean);
      res.statusCode = 200;
      return res.end(JSON.stringify({ success: true, data: normalized }));
    }

    let body = req.body || {};
    if (typeof body === "string") {
      try {
        body = JSON.parse(body);
      } catch {
        body = {};
      }
    }

    if (method === "POST") {
      const nowIso = new Date().toISOString();
      const orderId = String(body.order_id || "").trim();
      const paymentId = String(body.payment_id || "").trim();
      const inferredOffline =
        body.donation_type === "offline" ||
        orderId.toUpperCase().startsWith("OFFLINE") ||
        paymentId.toUpperCase().startsWith("OFFLINE");

      const doc = {
        id: String(body.id || "").trim() || `don_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
        amount: Number(body.amount) || 0,
        currency: body.currency || "INR",
        payment_id: paymentId,
        order_id: orderId,
        service_id: body.service_id || "",
        service_name: body.service_name || "",
        donor_name: String(body.donor_name || "").trim(),
        donor_email: String(body.donor_email || "").trim(),
        donor_phone: String(body.donor_phone || "").trim(),
        status: body.status || "completed",
        donation_type: inferredOffline ? "offline" : "online",
        payment_mode: body.payment_mode || (inferredOffline ? "Offline" : "Razorpay"),
        notes: body.notes || "",
        created_at: body.created_at || nowIso,
        updated_at: nowIso,
      };

      await collection.updateOne(
        { id: doc.id },
        { $set: doc },
        { upsert: true }
      );

      // Automatically send official 80G donation receipt email server-side for completed online donations
      // (Idempotency inside handleSendEmail guarantees zero duplicate emails with frontend calls)
      if (!inferredOffline && doc.status === "completed" && doc.donor_email && doc.donor_email.includes("@")) {
        try {
          const { handleSendEmail } = await import("./emailHandler.js");
          handleSendEmail({
            type: "donation",
            donorEmail: doc.donor_email,
            donorName: doc.donor_name || "Generous Donor",
            amount: String(doc.amount || 0),
            cause: doc.service_name || "Be Shahu, Build Ambedkar",
            paymentId: doc.payment_id || doc.id,
            receiptNo: doc.order_id || doc.payment_id || doc.id,
            phone: doc.donor_phone || "",
          }).catch((emailErr) => console.warn("[AutoDonationEmail Notice]:", emailErr?.message));
        } catch (impErr) {
          console.warn("[AutoDonationEmail Import Notice]:", impErr?.message);
        }
      }

      res.statusCode = 201;
      return res.end(
        JSON.stringify({
          success: true,
          data: normalizeMongoDonation(doc),
        })
      );
    }

    if (method === "PUT") {
      const url = req.url || "";
      const parsedUrl = new URL(url.startsWith("http") ? url : `http://localhost${url}`);
      const id = String(body.id || parsedUrl.searchParams.get("id") || "").trim();
      if (!id) {
        res.statusCode = 400;
        return res.end(JSON.stringify({ success: false, error: "Donation ID is required." }));
      }

      const updates = { ...body, updated_at: new Date().toISOString() };
      delete updates._id;
      delete updates.id;

      await collection.updateOne({ id }, { $set: updates });
      const updated = await collection.findOne({ id });

      res.statusCode = 200;
      return res.end(
        JSON.stringify({
          success: true,
          data: normalizeMongoDonation(updated) || { id, ...updates },
        })
      );
    }

    if (method === "DELETE") {
      const url = req.url || "";
      const parsedUrl = new URL(url.startsWith("http") ? url : `http://localhost${url}`);
      const id = String(body.id || parsedUrl.searchParams.get("id") || "").trim();
      const paymentId = String(body.payment_id || parsedUrl.searchParams.get("payment_id") || "").trim();

      if (!id && !paymentId) {
        res.statusCode = 400;
        return res.end(JSON.stringify({ success: false, error: "Donation ID or payment_id is required." }));
      }

      const filter = id && paymentId ? { $or: [{ id }, { payment_id: paymentId }] } : id ? { id } : { payment_id: paymentId };
      const result = await collection.deleteMany(filter);

      res.statusCode = 200;
      return res.end(
        JSON.stringify({
          success: true,
          deletedCount: result.deletedCount || 0,
        })
      );
    }

    res.statusCode = 405;
    return res.end(JSON.stringify({ success: false, error: "Method Not Allowed" }));
  } catch (err) {
    console.error("[Donations API Error]:", err?.message || err);
    res.statusCode = 500;
    return res.end(
      JSON.stringify({
        success: false,
        error: err?.message || "Failed to handle donations request",
      })
    );
  }
}
