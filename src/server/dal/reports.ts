import { and, asc, eq, gte, inArray, lt } from "drizzle-orm";
import { getDb } from "@/server/db";
import { registrations, shows, staffProfiles, users } from "@/server/db/schema";

export interface ReportShowRow {
  id: string;
  title: string;
  gatherAt: string;
  district: string;
  address: string;
  status: string;
  clientName: string | null;
  clientPhone: string | null;
  dressCode: string;
  requiredMale: number;
  requiredFemale: number;
  approvedMale: number;
  approvedFemale: number;
  wagePerPerson: number;
  totalRevenue: number | null;
  plannedPayroll: number;
  actualPayroll: number;
  estimatedProfit: number | null;
}

export interface ReportTopStaffRow {
  userId: string;
  fullName: string;
  gender: "MALE" | "FEMALE";
  showCount: number;
  totalEarned: number;
  onTimeCount: number;
  noShowCount: number;
}

export interface ReportTrendPoint {
  key: string;
  label: string;
  fullLabel: string;
  showCount: number;
  revenue: number;
  payroll: number;
  profit: number;
  isCurrent: boolean;
}

export interface ReportStatusItem {
  status: "OPEN" | "FULL" | "CLOSED" | "COMPLETED" | "CANCELLED";
  label: string;
  count: number;
}

export interface ReportDistrictItem {
  district: string;
  showCount: number;
  revenue: number;
  profit: number;
}

export interface ReportPeriodComparison {
  label: string;
  totalShows: number;
  totalRevenue: number;
  totalPayroll: number;
  estimatedProfit: number;
}

export interface MonthlyReportData {
  year: number;
  month: number; // 0 = full year, 1..12 = specific month
  summary: {
    totalShows: number;
    completedOrFullShows: number;
    cancelledShows: number;
    totalRevenue: number;
    totalPlannedPayroll: number;
    totalActualPayroll: number;
    effectivePayroll: number;
    estimatedProfit: number;
    profitMarginPercent: number;
    paidPayroll: number;
    unpaidPayroll: number;
    totalApprovedAssignments: number;
    requiredMaleTotal: number;
    requiredFemaleTotal: number;
    approvedMaleTotal: number;
    approvedFemaleTotal: number;
    attendance: {
      onTime: number;
      late: number;
      noShow: number;
      unmarked: number;
    };
  };
  previousPeriod: ReportPeriodComparison;
  trend: ReportTrendPoint[];
  statusBreakdown: ReportStatusItem[];
  districtBreakdown: ReportDistrictItem[];
  shows: ReportShowRow[];
  topStaff: ReportTopStaffRow[];
}

const STATUS_LABELS: Record<ReportStatusItem["status"], string> = {
  COMPLETED: "Hoàn thành",
  FULL: "Đủ đội hình",
  OPEN: "Đang tuyển",
  CLOSED: "Đã đóng",
  CANCELLED: "Đã hủy",
};

function getVietnamMonthKey(date: Date): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Ho_Chi_Minh",
    year: "numeric",
    month: "2-digit",
  }).formatToParts(date);
  const y = parts.find((p) => p.type === "year")?.value ?? "0000";
  const m = parts.find((p) => p.type === "month")?.value ?? "00";
  return `${y}-${m}`;
}

function buildMonthStartIso(year: number, month: number): string {
  return `${year}-${String(month).padStart(2, "0")}-01T00:00:00+07:00`;
}

function shiftMonth(year: number, month: number, delta: number): { year: number; month: number } {
  const total = year * 12 + (month - 1) + delta;
  const nextYear = Math.floor(total / 12);
  const nextMonth = ((total % 12) + 12) % 12 + 1;
  return { year: nextYear, month: nextMonth };
}

/**
 * Compute financial & operational report for a Vietnam calendar month (or full year if month === 0),
 * including 6-month / 12-month trend, previous-period comparison, status & district breakdowns,
 * and payroll/attendance health metrics.
 */
export async function getMonthlyReportData(year: number, month: number): Promise<MonthlyReportData> {
  const db = getDb();

  // Period boundaries aligned with Asia/Ho_Chi_Minh (+07:00)
  const currentStartIso =
    month === 0 ? buildMonthStartIso(year, 1) : buildMonthStartIso(year, month);
  const nextPeriod = month === 0 ? { year: year + 1, month: 1 } : shiftMonth(year, month, 1);
  const currentEndIso = buildMonthStartIso(nextPeriod.year, nextPeriod.month);

  // Trend & previous-period boundaries
  const trendSlots: Array<{ year: number; month: number; key: string; label: string; fullLabel: string; isCurrent: boolean }> = [];
  if (month === 0) {
    for (let m = 1; m <= 12; m += 1) {
      trendSlots.push({
        year,
        month: m,
        key: `${year}-${String(m).padStart(2, "0")}`,
        label: `T${m}`,
        fullLabel: `Tháng ${m}/${year}`,
        isCurrent: false,
      });
    }
  } else {
    for (let offset = -5; offset <= 0; offset += 1) {
      const slot = shiftMonth(year, month, offset);
      trendSlots.push({
        year: slot.year,
        month: slot.month,
        key: `${slot.year}-${String(slot.month).padStart(2, "0")}`,
        label: slot.year === year ? `T${slot.month}` : `T${slot.month}/${String(slot.year).slice(-2)}`,
        fullLabel: `Tháng ${slot.month}/${slot.year}`,
        isCurrent: offset === 0,
      });
    }
  }

  const prevStartIso =
    month === 0
      ? buildMonthStartIso(year - 1, 1)
      : (() => {
          const prev = shiftMonth(year, month, -1);
          return buildMonthStartIso(prev.year, prev.month);
        })();
  const prevEndIso = currentStartIso;
  const prevLabel =
    month === 0
      ? `Năm ${year - 1}`
      : (() => {
          const prev = shiftMonth(year, month, -1);
          return `Tháng ${prev.month}/${prev.year}`;
        })();

  const trendStartIso = buildMonthStartIso(trendSlots[0].year, trendSlots[0].month);
  const queryStartDate = new Date(
    new Date(prevStartIso).getTime() < new Date(trendStartIso).getTime()
      ? prevStartIso
      : trendStartIso,
  );
  const queryEndDate = new Date(currentEndIso);
  const currentStartDate = new Date(currentStartIso);
  const prevStartDate = new Date(prevStartIso);
  const prevEndDate = new Date(prevEndIso);

  // Single query for all shows covering previous period + trend window + current period
  const allWindowShows = await db
    .select()
    .from(shows)
    .where(and(gte(shows.gatherAt, queryStartDate), lt(shows.gatherAt, queryEndDate)))
    .orderBy(asc(shows.gatherAt));

  const allShowIds = allWindowShows.map((s) => s.id);
  const showById = new Map(allWindowShows.map((s) => [s.id, s]));

  // Registrations across all non-cancelled shows in window (single query)
  const approvedCountByShow = new Map<string, { male: number; female: number; total: number }>();
  const currentPeriodShowIds = new Set<string>();
  for (const s of allWindowShows) {
    if (s.gatherAt >= currentStartDate && s.gatherAt < queryEndDate && s.status !== "CANCELLED") {
      currentPeriodShowIds.add(s.id);
    }
  }

  const staffAgg = new Map<string, ReportTopStaffRow>();
  let paidPayroll = 0;
  let unpaidPayroll = 0;
  const attendance = {
    onTime: 0,
    late: 0,
    noShow: 0,
    unmarked: 0,
  };

  if (allShowIds.length > 0) {
    const regRows = await db
      .select({
        showId: registrations.showId,
        userId: registrations.userId,
        status: registrations.status,
        paymentStatus: registrations.paymentStatus,
        attendanceStatus: registrations.attendanceStatus,
        fullName: staffProfiles.fullName,
        gender: staffProfiles.gender,
        zaloName: users.zaloName,
      })
      .from(registrations)
      .innerJoin(users, eq(registrations.userId, users.id))
      .leftJoin(staffProfiles, eq(staffProfiles.userId, users.id))
      .where(
        and(
          inArray(registrations.showId, allShowIds),
          inArray(registrations.status, ["APPROVED", "NO_SHOW"]),
        ),
      );

    for (const r of regRows) {
      const show = showById.get(r.showId);
      if (!show || show.status === "CANCELLED") continue;

      if (r.status === "APPROVED") {
        const counts = approvedCountByShow.get(r.showId) ?? { male: 0, female: 0, total: 0 };
        if (r.gender === "MALE") counts.male += 1;
        else if (r.gender === "FEMALE") counts.female += 1;
        counts.total += 1;
        approvedCountByShow.set(r.showId, counts);
      }

      // Detailed staff, payment & attendance metrics only for the active selected period
      if (!currentPeriodShowIds.has(r.showId)) continue;

      const existing = staffAgg.get(r.userId) ?? {
        userId: r.userId,
        fullName: r.fullName || r.zaloName || "Nhân sự",
        gender: r.gender ?? "FEMALE",
        showCount: 0,
        totalEarned: 0,
        onTimeCount: 0,
        noShowCount: 0,
      };

      if (r.status === "APPROVED") {
        existing.showCount += 1;
        existing.totalEarned += show.wagePerPerson;

        if (r.paymentStatus === "PAID") paidPayroll += show.wagePerPerson;
        else unpaidPayroll += show.wagePerPerson;

        if (r.attendanceStatus === "ON_TIME") {
          existing.onTimeCount += 1;
          attendance.onTime += 1;
        } else if (r.attendanceStatus === "LATE") {
          attendance.late += 1;
        } else if (r.attendanceStatus === "NO_SHOW") {
          attendance.noShow += 1;
        } else {
          attendance.unmarked += 1;
        }
      } else if (r.status === "NO_SHOW") {
        existing.noShowCount += 1;
        attendance.noShow += 1;
      }

      staffAgg.set(r.userId, existing);
    }
  }

  // Initialize trend buckets
  const trendMap = new Map<string, ReportTrendPoint>(
    trendSlots.map((slot) => [
      slot.key,
      {
        key: slot.key,
        label: slot.label,
        fullLabel: slot.fullLabel,
        showCount: 0,
        revenue: 0,
        payroll: 0,
        profit: 0,
        isCurrent: slot.isCurrent,
      },
    ]),
  );

  // Previous period accumulators
  let prevShows = 0;
  let prevRevenue = 0;
  let prevPayroll = 0;

  // Current period accumulators
  let totalRevenue = 0;
  let totalPlannedPayroll = 0;
  let totalActualPayroll = 0;
  let totalApprovedAssignments = 0;
  let completedOrFullShows = 0;
  let cancelledShows = 0;
  let requiredMaleTotal = 0;
  let requiredFemaleTotal = 0;
  let approvedMaleTotal = 0;
  let approvedFemaleTotal = 0;

  const statusCounts = new Map<ReportStatusItem["status"], number>([
    ["COMPLETED", 0],
    ["FULL", 0],
    ["OPEN", 0],
    ["CLOSED", 0],
    ["CANCELLED", 0],
  ]);

  const districtMap = new Map<string, ReportDistrictItem>();
  const reportShows: ReportShowRow[] = [];

  for (const s of allWindowShows) {
    const counts = approvedCountByShow.get(s.id) ?? { male: 0, female: 0, total: 0 };
    const requiredTotal = s.requiredMale + s.requiredFemale;
    const plannedPayroll = requiredTotal * s.wagePerPerson;
    const actualPayroll = counts.total * s.wagePerPerson;
    const effectiveShowPayroll = counts.total > 0 ? actualPayroll : plannedPayroll;
    const revenueVal = s.totalRevenue ?? 0;

    // 1. Previous period stats (non-cancelled)
    if (s.gatherAt >= prevStartDate && s.gatherAt < prevEndDate && s.status !== "CANCELLED") {
      prevShows += 1;
      prevRevenue += revenueVal;
      prevPayroll += effectiveShowPayroll;
    }

    // 2. Trend bucket stats (non-cancelled)
    if (s.status !== "CANCELLED") {
      const mKey = getVietnamMonthKey(s.gatherAt);
      const bucket = trendMap.get(mKey);
      if (bucket) {
        bucket.showCount += 1;
        bucket.revenue += revenueVal;
        bucket.payroll += effectiveShowPayroll;
      }
    }

    // 3. Current selected period stats
    if (s.gatherAt >= currentStartDate && s.gatherAt < queryEndDate) {
      const st = s.status as ReportStatusItem["status"];
      statusCounts.set(st, (statusCounts.get(st) ?? 0) + 1);

      if (s.status === "CANCELLED") {
        cancelledShows += 1;
        continue;
      }

      const estimatedProfit = s.totalRevenue !== null ? s.totalRevenue - effectiveShowPayroll : null;

      if (s.totalRevenue !== null) totalRevenue += s.totalRevenue;
      totalPlannedPayroll += plannedPayroll;
      totalActualPayroll += actualPayroll;
      totalApprovedAssignments += counts.total;
      requiredMaleTotal += s.requiredMale;
      requiredFemaleTotal += s.requiredFemale;
      approvedMaleTotal += counts.male;
      approvedFemaleTotal += counts.female;
      if (s.status === "COMPLETED" || s.status === "FULL") completedOrFullShows += 1;

      const districtKey = s.district.trim() || "Khác";
      const distItem = districtMap.get(districtKey) ?? {
        district: districtKey,
        showCount: 0,
        revenue: 0,
        profit: 0,
      };
      distItem.showCount += 1;
      distItem.revenue += revenueVal;
      distItem.profit += estimatedProfit ?? 0;
      districtMap.set(districtKey, distItem);

      reportShows.push({
        id: s.id,
        title: s.title,
        gatherAt: s.gatherAt.toISOString(),
        district: s.district,
        address: s.address,
        status: s.status,
        clientName: s.clientName,
        clientPhone: s.clientPhone,
        dressCode: s.dressCode,
        requiredMale: s.requiredMale,
        requiredFemale: s.requiredFemale,
        approvedMale: counts.male,
        approvedFemale: counts.female,
        wagePerPerson: s.wagePerPerson,
        totalRevenue: s.totalRevenue,
        plannedPayroll,
        actualPayroll,
        estimatedProfit,
      });
    }
  }

  // Finalize trend profits
  const trend: ReportTrendPoint[] = trendSlots.map((slot) => {
    const b = trendMap.get(slot.key)!;
    return {
      ...b,
      profit: b.revenue - b.payroll,
    };
  });

  const effectivePayroll = totalActualPayroll > 0 ? totalActualPayroll : totalPlannedPayroll;
  const estimatedProfit = totalRevenue - effectivePayroll;
  const profitMarginPercent =
    totalRevenue > 0 ? Math.round((estimatedProfit / totalRevenue) * 1000) / 10 : 0;

  const statusBreakdown: ReportStatusItem[] = (
    ["COMPLETED", "FULL", "OPEN", "CLOSED", "CANCELLED"] as const
  )
    .map((status) => ({
      status,
      label: STATUS_LABELS[status],
      count: statusCounts.get(status) ?? 0,
    }))
    .filter((item) => item.count > 0);

  const districtBreakdown = Array.from(districtMap.values())
    .sort((a, b) => b.revenue - a.revenue || b.showCount - a.showCount)
    .slice(0, 7);

  const topStaff = Array.from(staffAgg.values())
    .sort((a, b) => b.showCount - a.showCount || b.totalEarned - a.totalEarned)
    .slice(0, 10);

  return {
    year,
    month,
    summary: {
      totalShows: reportShows.length,
      completedOrFullShows,
      cancelledShows,
      totalRevenue,
      totalPlannedPayroll,
      totalActualPayroll,
      effectivePayroll,
      estimatedProfit,
      profitMarginPercent,
      paidPayroll,
      unpaidPayroll,
      totalApprovedAssignments,
      requiredMaleTotal,
      requiredFemaleTotal,
      approvedMaleTotal,
      approvedFemaleTotal,
      attendance,
    },
    previousPeriod: {
      label: prevLabel,
      totalShows: prevShows,
      totalRevenue: prevRevenue,
      totalPayroll: prevPayroll,
      estimatedProfit: prevRevenue - prevPayroll,
    },
    trend,
    statusBreakdown,
    districtBreakdown,
    shows: reportShows,
    topStaff,
  };
}
