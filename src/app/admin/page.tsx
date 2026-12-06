import { Suspense } from "react";
import { asc, desc, eq, gte, inArray, or, sql } from "drizzle-orm";
import Link from "next/link";
import { redirect } from "next/navigation";
import {
  AlertTriangle,
  ArrowRight,
  ArrowUpRight,
  CalendarDays,
  CheckCircle2,
  Clock,
  MapPin,
  Shirt,
  UserCheck,
  Users,
  Wallet,
} from "lucide-react";
import { AdminSecurityPanel } from "@/components/admin/admin-security-panel";
import { AdminShell } from "@/components/admin/admin-shell";
import { DashboardQuickVerifyButton } from "@/components/admin/dashboard-quick-verify";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ListSkeleton } from "@/components/ui/skeleton";
import { normalizeAoDaiHandoff } from "@/lib/ao-dai-handoff";
import { formatVnd } from "@/lib/utils";
import { getCurrentUser } from "@/server/dal/auth";
import { getDb } from "@/server/db";
import { registrations, shows, staffProfiles, users } from "@/server/db/schema";

function formatShortDateBadge(date: Date) {
  const weekday = new Intl.DateTimeFormat("vi-VN", {
    timeZone: "Asia/Ho_Chi_Minh",
    weekday: "short",
  }).format(date);
  const dayMonth = new Intl.DateTimeFormat("vi-VN", {
    timeZone: "Asia/Ho_Chi_Minh",
    day: "2-digit",
    month: "2-digit",
  }).format(date);
  const time = new Intl.DateTimeFormat("vi-VN", {
    timeZone: "Asia/Ho_Chi_Minh",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(date);
  return { weekday, dayMonth, time };
}

function summarizeAoDai(raw: typeof shows.$inferSelect["aoDaiHandoff"]) {
  const h = normalizeAoDaiHandoff(raw);
  if (h.mode === "COMBINED") {
    const s = h.combined;
    if (s.status === "RETURNED") return { label: "Áo dài: Đã trả đủ", variant: "sage" as const };
    if (s.status === "PICKED_UP") return { label: "Áo dài: Đã lấy", variant: "warning" as const };
    return { label: "Áo dài: Chưa lấy", variant: "neutral" as const };
  }
  const doneCount = [h.male, h.female].filter((x) => x.status === "RETURNED").length;
  const pickedCount = [h.male, h.female].filter((x) => x.status !== "PENDING").length;
  if (doneCount === 2) return { label: "Áo dài: Đã trả 2/2", variant: "sage" as const };
  if (pickedCount > 0) return { label: `Áo dài: Đang giao (${doneCount}/2 trả)`, variant: "warning" as const };
  return { label: "Áo dài: Chưa giao", variant: "neutral" as const };
}

async function AdminOverviewContent() {
  const auth = await getCurrentUser();
  if (!auth) redirect("/admin/login?next=/admin");
  if (auth.user.role !== "ADMIN" || auth.user.status !== "ACTIVE") {
    redirect("/staff");
  }

  const db = getDb();
  const now = new Date();
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
  const monthEnd = new Date(now.getFullYear(), now.getMonth() + 1, 1);

  const [
    [staffStats],
    [reviewStats],
    [showStats],
    upcomingRaw,
    recentFallbackRaw,
    pendingStaffRows,
    monthShows,
  ] = await Promise.all([
    db
      .select({
        total: sql<number>`count(*)::int`,
        active: sql<number>`count(*) filter (where ${users.status} = 'ACTIVE')::int`,
        pending: sql<number>`count(*) filter (where ${users.status} = 'PENDING_APPROVAL')::int`,
        invited: sql<number>`count(*) filter (where ${users.status} = 'INVITED')::int`,
      })
      .from(users)
      .where(eq(users.role, "STAFF")),
    db
      .select({
        reviewNeeded: sql<number>`count(*)::int`,
      })
      .from(staffProfiles)
      .where(eq(staffProfiles.identityReviewRequired, true)),
    db
      .select({
        open: sql<number>`count(*) filter (where ${shows.status} = 'OPEN')::int`,
        full: sql<number>`count(*) filter (where ${shows.status} = 'FULL')::int`,
        total: sql<number>`count(*)::int`,
      })
      .from(shows),
    db
      .select()
      .from(shows)
      .where(gte(shows.endAt, now))
      .orderBy(asc(shows.gatherAt))
      .limit(5),
    db.select().from(shows).orderBy(desc(shows.gatherAt)).limit(5),
    db
      .select({
        user: {
          id: users.id,
          zaloName: users.zaloName,
          zaloAvatarUrl: users.zaloAvatarUrl,
          status: users.status,
          createdAt: users.createdAt,
        },
        profile: staffProfiles,
      })
      .from(users)
      .leftJoin(staffProfiles, eq(staffProfiles.userId, users.id))
      .where(
        or(
          eq(users.status, "PENDING_APPROVAL"),
          eq(staffProfiles.identityReviewRequired, true),
        ),
      )
      .orderBy(desc(users.createdAt))
      .limit(6),
    db
      .select({
        totalRevenue: shows.totalRevenue,
        wagePerPerson: shows.wagePerPerson,
        requiredMale: shows.requiredMale,
        requiredFemale: shows.requiredFemale,
        status: shows.status,
      })
      .from(shows)
      .where(
        sql`${shows.gatherAt} >= ${monthStart} AND ${shows.gatherAt} < ${monthEnd} AND ${shows.status} <> 'CANCELLED'`,
      ),
  ]);

  const featuredShows = upcomingRaw.length > 0 ? upcomingRaw : recentFallbackRaw;
  const featuredIds = featuredShows.map((s) => s.id);

  // Fetch approved / pending / unconfirmed counts for featured shows in 1 query
  const showCountsMap = new Map<
    string,
    { approvedMale: number; approvedFemale: number; pendingCount: number; unconfirmedCount: number }
  >();
  if (featuredIds.length > 0) {
    const regRows = await db
      .select({
        showId: registrations.showId,
        status: registrations.status,
        isConfirmed: registrations.isConfirmed,
        gender: staffProfiles.gender,
      })
      .from(registrations)
      .leftJoin(staffProfiles, eq(staffProfiles.userId, registrations.userId))
      .where(inArray(registrations.showId, featuredIds));

    for (const r of regRows) {
      const entry = showCountsMap.get(r.showId) ?? {
        approvedMale: 0,
        approvedFemale: 0,
        pendingCount: 0,
        unconfirmedCount: 0,
      };
      if (r.status === "APPROVED") {
        if (r.gender === "MALE") entry.approvedMale += 1;
        else if (r.gender === "FEMALE") entry.approvedFemale += 1;
        if (!r.isConfirmed) entry.unconfirmedCount += 1;
      } else if (r.status === "PENDING") {
        entry.pendingCount += 1;
      }
      showCountsMap.set(r.showId, entry);
    }
  }

  let monthRevenue = 0;
  let monthEstPayroll = 0;
  for (const s of monthShows) {
    if (s.totalRevenue) monthRevenue += s.totalRevenue;
    monthEstPayroll += (s.requiredMale + s.requiredFemale) * s.wagePerPerson;
  }
  const attentionCount = (staffStats?.pending ?? 0) + (reviewStats?.reviewNeeded ?? 0);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-accent">
            Hoài Thương Wedding · TP. Hồ Chí Minh
          </p>
          <h1 className="mt-1 font-display text-3xl font-semibold tracking-tight text-ink">
            Xin chào, {auth.user.zaloName || "Admin"}
          </h1>
          <p className="mt-1 text-sm text-ink-secondary">
            Tổng quan vận hành đội bưng quả, duyệt nhân sự và tiến độ show sắp diễn ra.
          </p>
        </div>
        <Link
          href="/admin/shows/new"
          className="inline-flex h-11 shrink-0 items-center justify-center rounded-full bg-accent px-5 text-sm font-semibold text-white shadow-[0_8px_20px_rgba(236,93,136,0.24)] transition-all hover:bg-accent-hover active:scale-[0.98] dark:shadow-none"
        >
          + Tạo Show mới
        </Link>
      </div>

      {/* 4 Clickable KPI Cards (1 col Mobile -> 2 cols Tablet -> 4 cols Desktop) */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Link
          href="/admin/staff"
          className="group block rounded-2xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/40"
        >
          <Card className="h-full transition-all duration-150 group-hover:-translate-y-0.5 group-hover:border-line-strong">
            <CardHeader className="pb-2">
              <div className="flex items-center justify-between gap-2">
                <CardDescription className="flex items-center gap-1.5">
                  <Users className="h-4 w-4 text-accent" /> Tổng nhân sự
                </CardDescription>
                <ArrowUpRight className="h-4 w-4 text-ink-secondary transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-accent" />
              </div>
              <CardTitle className="text-3xl tabular-nums">{staffStats?.total ?? 0}</CardTitle>
            </CardHeader>
            <CardContent className="text-xs text-ink-secondary">
              Hoạt động: <strong className="text-ink">{staffStats?.active ?? 0}</strong> · Đã mời:{" "}
              <strong className="text-ink">{staffStats?.invited ?? 0}</strong>
            </CardContent>
          </Card>
        </Link>

        <Link
          href={
            (staffStats?.pending ?? 0) > 0
              ? "/admin/staff?status=PENDING_APPROVAL"
              : "/admin/staff?status=REVIEW_NEEDED"
          }
          className="group block rounded-2xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/40"
        >
          <Card className="h-full border-line-strong bg-accent-soft/50 transition-all duration-150 group-hover:-translate-y-0.5 group-hover:bg-accent-soft/80">
            <CardHeader className="pb-2">
              <div className="flex items-center justify-between gap-2">
                <CardDescription className="flex items-center gap-1.5 font-medium text-accent">
                  <UserCheck className="h-4 w-4" /> Chờ duyệt / Xem lại
                </CardDescription>
                <ArrowUpRight className="h-4 w-4 text-accent transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
              </div>
              <CardTitle className="text-3xl tabular-nums text-accent">{attentionCount}</CardTitle>
            </CardHeader>
            <CardContent className="text-xs text-ink-secondary">
              Mới: <strong className="text-ink">{staffStats?.pending ?? 0}</strong> · Đổi định danh:{" "}
              <strong className="text-ink">{reviewStats?.reviewNeeded ?? 0}</strong>
            </CardContent>
          </Card>
        </Link>

        <Link
          href="/admin/shows?status=OPEN"
          className="group block rounded-2xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/40"
        >
          <Card className="h-full transition-all duration-150 group-hover:-translate-y-0.5 group-hover:border-line-strong">
            <CardHeader className="pb-2">
              <div className="flex items-center justify-between gap-2">
                <CardDescription className="flex items-center gap-1.5">
                  <CalendarDays className="h-4 w-4 text-accent" /> Show đang mở
                </CardDescription>
                <ArrowUpRight className="h-4 w-4 text-ink-secondary transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-accent" />
              </div>
              <CardTitle className="text-3xl tabular-nums">{showStats?.open ?? 0}</CardTitle>
            </CardHeader>
            <CardContent className="text-xs text-ink-secondary">
              Đủ người: <strong className="text-ink">{showStats?.full ?? 0}</strong> · Tổng:{" "}
              <strong className="text-ink">{showStats?.total ?? 0}</strong>
            </CardContent>
          </Card>
        </Link>

        <Link
          href="/admin/shows"
          className="group block rounded-2xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/40"
        >
          <Card className="h-full transition-all duration-150 group-hover:-translate-y-0.5 group-hover:border-line-strong">
            <CardHeader className="pb-2">
              <div className="flex items-center justify-between gap-2">
                <CardDescription className="flex items-center gap-1.5">
                  <Wallet className="h-4 w-4 text-accent" /> Tháng {now.getMonth() + 1}/{now.getFullYear()}
                </CardDescription>
                <ArrowUpRight className="h-4 w-4 text-ink-secondary transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-accent" />
              </div>
              <CardTitle className="text-2xl tabular-nums text-ink">
                {monthRevenue > 0 ? formatVnd(monthRevenue) : `${monthShows.length} show`}
              </CardTitle>
            </CardHeader>
            <CardContent className="text-xs text-ink-secondary">
              Dự chi cát-xê: <strong className="tabular-nums text-ink">{formatVnd(monthEstPayroll)}</strong>
            </CardContent>
          </Card>
        </Link>
      </div>

      {/* Main 2-Column Live Operations Area (matches Stitch Concept AB #4) */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1.45fr_1fr] lg:items-start">
        {/* Left Column: Upcoming Shows with Live Slot Progress Bars */}
        <section className="space-y-3.5">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-xl font-semibold text-ink">
                {upcomingRaw.length > 0 ? "Show Sắp Diễn Ra" : "Show Gần Đây"}
              </h2>
              <p className="text-xs text-ink-secondary">
                Theo dõi tiến độ chốt đội hình Nam/Nữ, trạng thái Confirm và Áo dài.
              </p>
            </div>
            <Link
              href="/admin/shows"
              className="inline-flex items-center gap-1 text-xs font-semibold text-accent hover:underline"
            >
              Xem tất cả <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          {featuredShows.length === 0 ? (
            <Card>
              <CardContent className="space-y-3 p-8 text-center text-sm text-ink-secondary">
                <p>Chưa có show nào trong hệ thống.</p>
                <Link
                  href="/admin/shows/new"
                  className="inline-flex h-10 items-center justify-center rounded-full bg-accent px-5 text-xs font-semibold text-white hover:bg-accent-hover"
                >
                  + Tạo Show đầu tiên
                </Link>
              </CardContent>
            </Card>
          ) : (
            <div className="space-y-3">
              {featuredShows.map((show) => {
                const counts = showCountsMap.get(show.id) ?? {
                  approvedMale: 0,
                  approvedFemale: 0,
                  pendingCount: 0,
                  unconfirmedCount: 0,
                };
                const totalReq = show.requiredMale + show.requiredFemale;
                const totalApp = counts.approvedMale + counts.approvedFemale;
                const fillPct = totalReq > 0 ? Math.min(100, Math.round((totalApp / totalReq) * 100)) : 0;
                const badge = formatShortDateBadge(show.gatherAt);
                const aoDai = summarizeAoDai(show.aoDaiHandoff);

                return (
                  <Card
                    key={show.id}
                    className="transition-all hover:border-line-strong"
                  >
                    <CardContent className="p-4 sm:p-5">
                      <div className="flex flex-col gap-3.5 sm:flex-row sm:items-start">
                        <div className="flex h-[76px] w-[76px] shrink-0 flex-col items-center justify-center rounded-2xl border border-line-strong bg-accent-soft/75 text-center">
                          <span className="text-[10px] font-bold uppercase tracking-wider text-accent">
                            {badge.weekday}
                          </span>
                          <span className="mt-0.5 font-display text-lg font-semibold leading-none tabular-nums text-ink">
                            {badge.dayMonth}
                          </span>
                          <span className="mt-1 rounded-full bg-surface px-2 py-0.5 text-[10px] font-bold tabular-nums text-ink">
                            {badge.time}
                          </span>
                        </div>

                        <div className="min-w-0 flex-1 space-y-2.5">
                          <div className="flex flex-wrap items-start justify-between gap-2">
                            <div className="min-w-0">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <Badge variant={show.status === "OPEN" ? "sage" : "blush"}>
                                  {show.status === "OPEN" ? "Đang mở" : show.status === "FULL" ? "Đã đủ" : show.status}
                                </Badge>
                                <Badge variant={aoDai.variant}>{aoDai.label}</Badge>
                                {counts.unconfirmedCount > 0 ? (
                                  <Badge variant="warning" className="gap-1">
                                    <Clock className="h-3 w-3" />
                                    {counts.unconfirmedCount} chưa Confirm
                                  </Badge>
                                ) : null}
                              </div>
                              <h3 className="mt-1.5 truncate font-display text-lg font-semibold text-ink">
                                <Link href={`/admin/shows/${show.id}`} className="hover:text-accent">
                                  {show.title}
                                </Link>
                              </h3>
                              <p className="mt-0.5 flex items-center gap-1 text-xs text-ink-secondary">
                                <MapPin className="h-3.5 w-3.5 shrink-0 text-accent" />
                                <span className="truncate">{show.district}</span>
                                <span>·</span>
                                <span className="font-bold tabular-nums text-accent">
                                  {formatVnd(show.wagePerPerson)}/người
                                </span>
                              </p>
                            </div>

                            <Link
                              href={`/admin/shows/${show.id}`}
                              className="inline-flex h-9 shrink-0 items-center justify-center gap-1 rounded-full bg-ink px-3.5 text-xs font-semibold text-paper transition-opacity hover:opacity-90"
                            >
                              Duyệt {counts.pendingCount > 0 ? `(${counts.pendingCount})` : "→"}
                            </Link>
                          </div>

                          {/* Slot Progress Bar */}
                          <div className="space-y-1">
                            <div className="flex items-center justify-between text-[11px] text-ink-secondary">
                              <span className="tabular-nums">
                                {show.requiredMale > 0
                                  ? `Nam ${counts.approvedMale}/${show.requiredMale}`
                                  : ""}
                                {show.requiredMale > 0 && show.requiredFemale > 0 ? " · " : ""}
                                {show.requiredFemale > 0
                                  ? `Nữ ${counts.approvedFemale}/${show.requiredFemale}`
                                  : ""}
                              </span>
                              <span className="font-semibold tabular-nums text-ink">
                                {totalApp}/{totalReq} suất ({fillPct}%)
                              </span>
                            </div>
                            <div className="h-1.5 w-full overflow-hidden rounded-full bg-accent-soft">
                              <div
                                className="h-full rounded-full bg-accent transition-all"
                                style={{ width: `${fillPct}%` }}
                              />
                            </div>
                          </div>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          )}
        </section>

        {/* Right Column: Pending Staff Verification + Ao Dai Quick Tracker */}
        <aside className="space-y-5">
          <Card>
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between gap-2">
                <CardTitle className="text-lg">Hồ sơ chờ duyệt</CardTitle>
                <Link
                  href="/admin/staff"
                  className="text-xs font-semibold text-accent hover:underline"
                >
                  Tất cả
                </Link>
              </div>
              <CardDescription>
                Nhân sự mới đăng ký Zalo hoặc vừa thay đổi họ tên/ảnh chính.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              {pendingStaffRows.length === 0 ? (
                <div className="flex items-center gap-2 rounded-xl border border-line bg-paper p-4 text-xs text-ink-secondary">
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
                  <span>Tất cả hồ sơ nhân sự đều đã được xác minh gọn gàng!</span>
                </div>
              ) : (
                pendingStaffRows.map(({ user, profile }) => {
                  const isPendingNew = user.status === "PENDING_APPROVAL";
                  const name = profile?.fullName || user.zaloName || "(Chưa điền tên)";
                  return (
                    <div
                      key={user.id}
                      className="flex items-center justify-between gap-3 rounded-xl border border-line bg-paper p-3"
                    >
                      <div className="flex min-w-0 items-center gap-2.5">
                        {profile && profile.photoItems.length > 0 ? (
                          /* eslint-disable-next-line @next/next/no-img-element */
                          <img
                            src={`/api/photos/${user.id}?index=0&size=thumb`}
                            alt={name}
                            className="h-11 w-10 shrink-0 rounded-lg border border-line object-cover"
                          />
                        ) : (
                          <div className="flex h-11 w-10 shrink-0 items-center justify-center rounded-lg bg-accent-soft text-xs font-bold text-accent">
                            {name.slice(0, 2).toUpperCase()}
                          </div>
                        )}
                        <div className="min-w-0">
                          <p className="truncate text-xs font-bold text-ink">{name}</p>
                          <p className="truncate text-[11px] text-ink-secondary">
                            {profile
                              ? `${profile.gender === "MALE" ? "Nam" : "Nữ"} · ${profile.heightCm}cm · Size ${profile.aoDaiSize}`
                              : "Chưa hoàn tất hồ sơ"}
                          </p>
                          {!isPendingNew && profile?.identityReviewNote ? (
                            <p className="mt-0.5 flex items-center gap-1 truncate text-[10px] font-medium text-amber-700 dark:text-amber-300">
                              <AlertTriangle className="h-3 w-3 shrink-0" />
                              {profile.identityReviewNote}
                            </p>
                          ) : null}
                        </div>
                      </div>

                      <DashboardQuickVerifyButton
                        userId={user.id}
                        mode={isPendingNew ? "VERIFY" : "REVIEW"}
                      />
                    </div>
                  );
                })
              )}
            </CardContent>
          </Card>

          {/* Ao Dai Status Quick Overview */}
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="flex items-center gap-2 text-lg">
                <Shirt className="h-4 w-4 text-accent" />
                Tình trạng Áo Dài
              </CardTitle>
              <CardDescription>
                Nhấn vào show để gán đầu mối lấy/trả và xem ảnh minh chứng.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-2.5">
              {featuredShows.slice(0, 3).map((show) => {
                const aoDai = summarizeAoDai(show.aoDaiHandoff);
                return (
                  <Link
                    key={show.id}
                    href={`/admin/shows/${show.id}`}
                    className="flex items-center justify-between gap-2 rounded-xl border border-line bg-paper px-3 py-2.5 transition-colors hover:border-line-strong"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-xs font-semibold text-ink">{show.title}</p>
                      <p className="truncate text-[11px] text-ink-secondary">{show.dressCode}</p>
                    </div>
                    <Badge variant={aoDai.variant} className="shrink-0">
                      {aoDai.label.replace("Áo dài: ", "")}
                    </Badge>
                  </Link>
                );
              })}
              {featuredShows.length === 0 ? (
                <p className="text-xs text-ink-secondary">Chưa có lịch áo dài sắp tới.</p>
              ) : null}
            </CardContent>
          </Card>
        </aside>
      </div>

      {/* Admin Security Controls */}
      <AdminSecurityPanel />
    </div>
  );
}

export default function AdminHomePage() {
  return (
    <AdminShell>
      <Suspense fallback={<ListSkeleton rows={3} />}>
        <AdminOverviewContent />
      </Suspense>
    </AdminShell>
  );
}
