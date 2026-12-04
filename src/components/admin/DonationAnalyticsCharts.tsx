import React, { useMemo } from "react";
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  BarChart,
  Bar,
  PieChart as RechartsPieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from "recharts";
import { TrendingUp, PieChart as PieIcon, Layers, IndianRupee } from "lucide-react";
import {
  Donation,
  isOfflineDonation,
  getDonationPaymentModeLabel,
} from "@/lib/supabase-admin";

interface DonationAnalyticsChartsProps {
  donations: Donation[];
  goalAmount: number;
}

const MODE_COLORS: Record<string, string> = {
  Razorpay: "#4f46e5",
  "Cash (Offline)": "#f59e0b",
  "UPI (Offline)": "#10b981",
  "Bank Transfer (Offline)": "#0284c7",
  "Cheque (Offline)": "#8b5cf6",
  Offline: "#ea580c",
};

const CAUSE_COLORS = ["#0c2348", "#10b981", "#f59e0b", "#6366f1", "#ec4899", "#0ea5e9"];

const formatInr = (val: number) => `₹${Number(val || 0).toLocaleString("en-IN")}`;

export const DonationAnalyticsCharts: React.FC<DonationAnalyticsChartsProps> = ({
  donations,
  goalAmount,
}) => {
  const completedDonations = useMemo(
    () => donations.filter((d) => d.status === "completed"),
    [donations]
  );

  // 1. Daily Collections Trend (Online vs Offline + Total)
  const dailyData = useMemo(() => {
    const byDate = new Map<
      string,
      { dateKey: string; label: string; online: number; offline: number; total: number; count: number }
    >();

    for (const d of completedDonations) {
      const dt = new Date(d.created_at);
      if (isNaN(dt.getTime())) continue;
      const key = dt.toISOString().slice(0, 10);
      const label = dt.toLocaleDateString("en-IN", { day: "2-digit", month: "short" });
      const prev = byDate.get(key) || {
        dateKey: key,
        label,
        online: 0,
        offline: 0,
        total: 0,
        count: 0,
      };
      const amt = Number(d.amount) || 0;
      if (isOfflineDonation(d)) {
        prev.offline += amt;
      } else {
        prev.online += amt;
      }
      prev.total += amt;
      prev.count += 1;
      byDate.set(key, prev);
    }

    const sorted = Array.from(byDate.values()).sort((a, b) =>
      a.dateKey.localeCompare(b.dateKey)
    );

    if (sorted.length === 0) {
      return [
        { dateKey: "2026-12-04", label: "04 Dec", online: 0, offline: 0, total: 0, count: 0 },
        { dateKey: "2026-12-05", label: "05 Dec", online: 0, offline: 0, total: 0, count: 0 },
        { dateKey: "2026-12-06", label: "06 Dec", online: 0, offline: 0, total: 0, count: 0 },
      ];
    }

    return sorted.slice(-10);
  }, [completedDonations]);

  // 2. Payment Mode Breakdown (Donut Chart)
  const modeBreakdown = useMemo(() => {
    const map = new Map<string, { name: string; value: number; count: number; color: string }>();

    for (const d of completedDonations) {
      const mode = getDonationPaymentModeLabel(d);
      const prev = map.get(mode) || {
        name: mode,
        value: 0,
        count: 0,
        color: MODE_COLORS[mode] || "#64748b",
      };
      prev.value += Number(d.amount) || 0;
      prev.count += 1;
      map.set(mode, prev);
    }

    return Array.from(map.values()).sort((a, b) => b.value - a.value);
  }, [completedDonations]);

  // 3. Cause / Initiative Allocation Breakdown (Horizontal Bar Chart)
  const causeBreakdown = useMemo(() => {
    const map = new Map<string, { name: string; fullName: string; amount: number; count: number }>();

    for (const d of completedDonations) {
      const raw = (d.service_name || "General Fund").trim();
      const shortName = raw
        .replace(/^Be Shahu, Build Ambedkar\s*[:—-]\s*/i, "")
        .slice(0, 26);
      const display = shortName || "Full Campaign";
      const prev = map.get(display) || {
        name: display,
        fullName: raw,
        amount: 0,
        count: 0,
      };
      prev.amount += Number(d.amount) || 0;
      prev.count += 1;
      map.set(display, prev);
    }

    return Array.from(map.values())
      .sort((a, b) => b.amount - a.amount)
      .slice(0, 6);
  }, [completedDonations]);

  const totalVerified = useMemo(
    () => completedDonations.reduce((s, d) => s + (Number(d.amount) || 0), 0),
    [completedDonations]
  );

  const avgDonation =
    completedDonations.length > 0 ? Math.round(totalVerified / completedDonations.length) : 0;

  return (
    <div className="space-y-5">
      {/* Row 1: Daily Collections Chart + Online/Offline Mode Donut */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        {/* Daily Collection Area + Bar Comparison */}
        <div className="xl:col-span-7 rounded-3xl border border-stone-200/90 bg-white p-5 sm:p-6 shadow-xs">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center border border-emerald-200">
                <TrendingUp size={18} />
              </div>
              <div>
                <h4 className="font-serif font-bold text-base text-[#1b2b25]">
                  Daily Collection Overview (Online vs Offline)
                </h4>
                <p className="text-[11px] text-stone-500">
                  Day-wise verified contributions towards ₹{goalAmount.toLocaleString("en-IN")} target
                </p>
              </div>
            </div>
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-stone-50 border border-stone-200 text-[11px] font-bold text-stone-700 self-start sm:self-auto">
              <IndianRupee size={12} className="text-emerald-700" />
              <span>Avg: {formatInr(avgDonation)} / donor</span>
            </div>
          </div>

          <div className="h-[250px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={dailyData} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e7e5e4" vertical={false} />
                <XAxis
                  dataKey="label"
                  tick={{ fontSize: 11, fill: "#57534e" }}
                  axisLine={{ stroke: "#d6d3d1" }}
                  tickLine={false}
                />
                <YAxis
                  tick={{ fontSize: 11, fill: "#57534e" }}
                  axisLine={false}
                  tickLine={false}
                  tickFormatter={(v) => (v >= 1000 ? `₹${(v / 1000).toFixed(0)}k` : `₹${v}`)}
                />
                <Tooltip
                  formatter={(value: number, name: string) => [
                    formatInr(value),
                    name === "online" ? "Online (Razorpay)" : "Offline (Cash/UPI/Bank)",
                  ]}
                  contentStyle={{
                    borderRadius: "14px",
                    border: "1px solid #e7e5e4",
                    fontSize: "12px",
                    boxShadow: "0 10px 25px rgba(0,0,0,0.08)",
                  }}
                />
                <Legend
                  wrapperStyle={{ fontSize: "11px", paddingTop: "8px" }}
                  formatter={(val) =>
                    val === "online" ? "Online (Razorpay)" : "Offline (Cash / UPI / Bank)"
                  }
                />
                <Bar dataKey="online" stackId="a" fill="#10b981" radius={[0, 0, 6, 6]} maxBarSize={42} />
                <Bar dataKey="offline" stackId="a" fill="#f59e0b" radius={[6, 6, 0, 0]} maxBarSize={42} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Payment Mode Donut Chart */}
        <div className="xl:col-span-5 rounded-3xl border border-stone-200/90 bg-white p-5 sm:p-6 shadow-xs flex flex-col justify-between">
          <div className="flex items-center gap-2.5 mb-2">
            <div className="w-9 h-9 rounded-xl bg-indigo-50 text-indigo-700 flex items-center justify-center border border-indigo-200">
              <PieIcon size={18} />
            </div>
            <div>
              <h4 className="font-serif font-bold text-base text-[#1b2b25]">
                Payment Mode Share
              </h4>
              <p className="text-[11px] text-stone-500">
                Breakdown across Razorpay, Cash, UPI &amp; Bank Transfer
              </p>
            </div>
          </div>

          {modeBreakdown.length === 0 ? (
            <div className="h-[220px] flex flex-col items-center justify-center text-xs text-stone-400 border-2 border-dashed border-stone-200 rounded-2xl my-2">
              <PieIcon size={28} className="mb-2 text-stone-300" />
              <span>No completed donations recorded yet</span>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-center my-auto">
              <div className="sm:col-span-6 h-[200px] relative">
                <ResponsiveContainer width="100%" height="100%">
                  <RechartsPieChart>
                    <Pie
                      data={modeBreakdown}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      innerRadius={52}
                      outerRadius={78}
                      paddingAngle={3}
                    >
                      {modeBreakdown.map((entry) => (
                        <Cell key={entry.name} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip
                      formatter={(value: number) => [formatInr(value), "Collected"]}
                      contentStyle={{
                        borderRadius: "12px",
                        border: "1px solid #e7e5e4",
                        fontSize: "12px",
                      }}
                    />
                  </RechartsPieChart>
                </ResponsiveContainer>
                <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
                  <span className="text-[10px] font-bold uppercase text-stone-400">Total</span>
                  <span className="text-sm font-black text-[#1b2b25]">
                    {formatInr(totalVerified)}
                  </span>
                </div>
              </div>

              <div className="sm:col-span-6 space-y-2">
                {modeBreakdown.map((item) => {
                  const pct =
                    totalVerified > 0 ? Math.round((item.value / totalVerified) * 100) : 0;
                  return (
                    <div
                      key={item.name}
                      className="flex items-center justify-between gap-2 p-2 rounded-xl bg-stone-50 border border-stone-200/80 text-xs"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <span
                          className="w-2.5 h-2.5 rounded-full shrink-0"
                          style={{ backgroundColor: item.color }}
                        />
                        <div className="min-w-0">
                          <div className="font-bold text-stone-800 truncate">{item.name}</div>
                          <div className="text-[10px] text-stone-500">
                            {item.count} donor{item.count === 1 ? "" : "s"} • {pct}%
                          </div>
                        </div>
                      </div>
                      <span className="font-bold text-[#1b2b25] shrink-0">
                        {formatInr(item.value)}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Row 2: Cumulative Curve & Cause/Initiative Allocation */}
      {completedDonations.length > 0 && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Cumulative Fundraising Growth Area Chart */}
          <div className="lg:col-span-6 rounded-3xl border border-stone-200/90 bg-white p-5 sm:p-6 shadow-xs">
            <div className="flex items-center gap-2.5 mb-4">
              <div className="w-9 h-9 rounded-xl bg-amber-50 text-amber-700 flex items-center justify-center border border-amber-200">
                <IndianRupee size={18} />
              </div>
              <div>
                <h4 className="font-serif font-bold text-base text-[#1b2b25]">
                  Daily Raised Curve
                </h4>
                <p className="text-[11px] text-stone-500">
                  Combined Online + Offline inflow momentum
                </p>
              </div>
            </div>

            <div className="h-[200px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={dailyData} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
                  <defs>
                    <linearGradient id="donationAreaGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#f59e0b" stopOpacity={0.35} />
                      <stop offset="95%" stopColor="#f59e0b" stopOpacity={0.0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e7e5e4" vertical={false} />
                  <XAxis
                    dataKey="label"
                    tick={{ fontSize: 11, fill: "#57534e" }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <YAxis
                    tick={{ fontSize: 11, fill: "#57534e" }}
                    axisLine={false}
                    tickLine={false}
                    tickFormatter={(v) => (v >= 1000 ? `₹${(v / 1000).toFixed(0)}k` : `₹${v}`)}
                  />
                  <Tooltip
                    formatter={(value: number) => [formatInr(value), "Daily Total"]}
                    contentStyle={{
                      borderRadius: "12px",
                      border: "1px solid #e7e5e4",
                      fontSize: "12px",
                    }}
                  />
                  <Area
                    type="monotone"
                    dataKey="total"
                    stroke="#d97706"
                    strokeWidth={2.5}
                    fill="url(#donationAreaGrad)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Initiative / Cause Distribution */}
          <div className="lg:col-span-6 rounded-3xl border border-stone-200/90 bg-white p-5 sm:p-6 shadow-xs">
            <div className="flex items-center gap-2.5 mb-4">
              <div className="w-9 h-9 rounded-xl bg-sky-50 text-sky-700 flex items-center justify-center border border-sky-200">
                <Layers size={18} />
              </div>
              <div>
                <h4 className="font-serif font-bold text-base text-[#1b2b25]">
                  Initiative / Cause Support
                </h4>
                <p className="text-[11px] text-stone-500">
                  Funds allocated across Be Shahu, Build Ambedkar initiatives
                </p>
              </div>
            </div>

            <div className="space-y-3">
              {causeBreakdown.map((cause, idx) => {
                const pct =
                  totalVerified > 0 ? Math.max(4, Math.round((cause.amount / totalVerified) * 100)) : 0;
                const barColor = CAUSE_COLORS[idx % CAUSE_COLORS.length];
                return (
                  <div key={cause.name} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-bold text-stone-800 truncate pr-2" title={cause.fullName}>
                        {cause.name}
                      </span>
                      <span className="font-bold text-[#1b2b25] shrink-0">
                        {formatInr(cause.amount)}{" "}
                        <span className="text-[10px] font-medium text-stone-500">
                          ({cause.count})
                        </span>
                      </span>
                    </div>
                    <div className="w-full h-2.5 bg-stone-100 rounded-full overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all duration-500"
                        style={{ width: `${pct}%`, backgroundColor: barColor }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default DonationAnalyticsCharts;
