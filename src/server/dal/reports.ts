import { and, asc, eq, gte, inArray, lt, ne } from "drizzle-orm";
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

export interface MonthlyReportData {
  year: number;
  month: number; // 0 = full year, 1..12 = specific month
  summary: {
    totalShows: number;
    completedOrFullShows: number;
    totalRevenue: number;
    totalPlannedPayroll: number;
    totalActualPayroll: number;
    estimatedProfit: number;
    totalApprovedAssignments: number;
  };
  shows: ReportShowRow[];
  topStaff: ReportTopStaffRow[];
}

/**
 * Compute financial & operational report for a Vietnam calendar month (or full year if month === 0).
 */
export async function getMonthlyReportData(year: number, month: number): Promise<MonthlyReportData> {
  const db = getDb();

  // Compute UTC boundaries aligned with Asia/Ho_Chi_Minh (+07:00)
  const startIso =
    month === 0
      ? `${year}-01-01T00:00:00+07:00`
      : `${year}-${String(month).padStart(2, "0")}-01T00:00:00+07:00`;
  const nextYear = month === 0 || month === 12 ? year + 1 : year;
  const nextMonth = month === 0 || month === 12 ? 1 : month + 1;
  const endIso = `${nextYear}-${String(nextMonth).padStart(2, "0")}-01T00:00:00+07:00`;

  const showRows = await db
    .select()
    .from(shows)
    .where(
      and(
        gte(shows.gatherAt, new Date(startIso)),
        lt(shows.gatherAt, new Date(endIso)),
        ne(shows.status, "CANCELLED"),
      ),
    )
    .orderBy(asc(shows.gatherAt));

  const showIds = showRows.map((s) => s.id);
  const showById = new Map(showRows.map((s) => [s.id, s]));

  const approvedByShow = new Map<string, { male: number; female: number }>();
  const staffAgg = new Map<string, ReportTopStaffRow>();

  if (showIds.length > 0) {
    const regRows = await db
      .select({
        showId: registrations.showId,
        userId: registrations.userId,
        status: registrations.status,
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
          inArray(registrations.showId, showIds),
          inArray(registrations.status, ["APPROVED", "NO_SHOW"]),
        ),
      );

    for (const r of regRows) {
      const show = showById.get(r.showId);
      if (!show) continue;

      if (r.status === "APPROVED") {
        const counts = approvedByShow.get(r.showId) ?? { male: 0, female: 0 };
        if (r.gender === "MALE") counts.male += 1;
        else if (r.gender === "FEMALE") counts.female += 1;
        approvedByShow.set(r.showId, counts);
      }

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
        if (r.attendanceStatus === "ON_TIME") existing.onTimeCount += 1;
      } else if (r.status === "NO_SHOW") {
        existing.noShowCount += 1;
      }

      staffAgg.set(r.userId, existing);
    }
  }

  let totalRevenue = 0;
  let totalPlannedPayroll = 0;
  let totalActualPayroll = 0;
  let totalApprovedAssignments = 0;
  let completedOrFullShows = 0;

  const reportShows: ReportShowRow[] = showRows.map((s) => {
    const counts = approvedByShow.get(s.id) ?? { male: 0, female: 0 };
    const approvedTotal = counts.male + counts.female;
    const requiredTotal = s.requiredMale + s.requiredFemale;
    const plannedPayroll = requiredTotal * s.wagePerPerson;
    const actualPayroll = approvedTotal * s.wagePerPerson;
    const estimatedProfit =
      s.totalRevenue !== null ? s.totalRevenue - (approvedTotal > 0 ? actualPayroll : plannedPayroll) : null;

    if (s.totalRevenue !== null) totalRevenue += s.totalRevenue;
    totalPlannedPayroll += plannedPayroll;
    totalActualPayroll += actualPayroll;
    totalApprovedAssignments += approvedTotal;
    if (s.status === "COMPLETED" || s.status === "FULL") completedOrFullShows += 1;

    return {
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
    };
  });

  const topStaff = Array.from(staffAgg.values())
    .sort((a, b) => b.showCount - a.showCount || b.totalEarned - a.totalEarned)
    .slice(0, 10);

  return {
    year,
    month,
    summary: {
      totalShows: reportShows.length,
      completedOrFullShows,
      totalRevenue,
      totalPlannedPayroll,
      totalActualPayroll,
      estimatedProfit: totalRevenue - (totalActualPayroll > 0 ? totalActualPayroll : totalPlannedPayroll),
      totalApprovedAssignments,
    },
    shows: reportShows,
    topStaff,
  };
}
