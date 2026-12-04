import { Suspense } from "react";
import { ListSkeleton } from "@/components/ui/skeleton";
import { eq, sql } from "drizzle-orm";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowUpRight, CalendarDays, UserCheck, Users } from "lucide-react";
import { AdminSecurityPanel } from "@/components/admin/admin-security-panel";
import { AdminShell } from "@/components/admin/admin-shell";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { getCurrentUser } from "@/server/dal/auth";
import { getDb } from "@/server/db";
import { shows, users } from "@/server/db/schema";

async function AdminOverviewContent() {
  const auth = await getCurrentUser();
  if (!auth) redirect("/admin/login?next=/admin");
  if (auth.user.role !== "ADMIN" || auth.user.status !== "ACTIVE") {
    redirect("/staff");
  }

  const db = getDb();
  const [staffStats] = await db
    .select({
      total: sql<number>`count(*)::int`,
      active: sql<number>`count(*) filter (where ${users.status} = 'ACTIVE')::int`,
      pending: sql<number>`count(*) filter (where ${users.status} = 'PENDING_APPROVAL')::int`,
      invited: sql<number>`count(*) filter (where ${users.status} = 'INVITED')::int`,
    })
    .from(users)
    .where(eq(users.role, "STAFF"));

  const [showStats] = await db
    .select({
      open: sql<number>`count(*) filter (where ${shows.status} = 'OPEN')::int`,
      total: sql<number>`count(*)::int`,
    })
    .from(shows);

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="font-display text-3xl font-semibold tracking-tight text-ink">
            Bảng điều khiển Quản trị
          </h1>
          <p className="mt-1 text-sm text-ink-secondary">
            Chào {auth.user.zaloName || "Admin"} — quản lý nhân sự, xác minh danh tính và show bưng
            quả.
          </p>
        </div>
        <Link
          href="/admin/shows/new"
          className="inline-flex h-11 shrink-0 items-center justify-center rounded-full bg-accent px-5 text-sm font-semibold text-white shadow-[0_8px_20px_rgba(236,93,136,0.24)] transition-all hover:bg-accent-hover active:scale-[0.98] dark:shadow-none"
        >
          + Tạo Show mới
        </Link>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <Link
          href="/admin/staff"
          className="group block rounded-2xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/40"
        >
          <Card className="h-full transition-all duration-150 group-hover:-translate-y-0.5 group-hover:border-line-strong">
            <CardHeader className="pb-2">
              <div className="flex items-center justify-between gap-2">
                <CardDescription className="flex items-center gap-2">
                  <Users className="h-4 w-4 text-accent" /> Tổng nhân sự
                </CardDescription>
                <ArrowUpRight className="h-4 w-4 text-ink-secondary transition-transform duration-150 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-accent" />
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
          href="/admin/staff?status=PENDING_APPROVAL"
          className="group block rounded-2xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/40"
        >
          <Card className="h-full border-line-strong bg-accent-soft/50 transition-all duration-150 group-hover:-translate-y-0.5 group-hover:bg-accent-soft/80">
            <CardHeader className="pb-2">
              <div className="flex items-center justify-between gap-2">
                <CardDescription className="flex items-center gap-2 font-medium text-accent">
                  <UserCheck className="h-4 w-4" /> Chờ xác minh danh tính
                </CardDescription>
                <ArrowUpRight className="h-4 w-4 text-accent transition-transform duration-150 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
              </div>
              <CardTitle className="text-3xl tabular-nums text-accent">
                {staffStats?.pending ?? 0}
              </CardTitle>
            </CardHeader>
            <CardContent className="text-xs text-ink-secondary">
              Nhân sự mới tự đăng nhập Zalo từ group chung.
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
                <CardDescription className="flex items-center gap-2">
                  <CalendarDays className="h-4 w-4 text-accent" /> Show đang mở tuyển
                </CardDescription>
                <ArrowUpRight className="h-4 w-4 text-ink-secondary transition-transform duration-150 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-accent" />
              </div>
              <CardTitle className="text-3xl tabular-nums">{showStats?.open ?? 0}</CardTitle>
            </CardHeader>
            <CardContent className="text-xs text-ink-secondary">
              Tổng show trong hệ thống: <strong className="text-ink">{showStats?.total ?? 0}</strong>
            </CardContent>
          </Card>
        </Link>
      </div>

      <div className="flex flex-wrap gap-3">
        <Link
          href="/admin/shows"
          className="inline-flex h-11 items-center justify-center rounded-full bg-ink px-5 text-sm font-semibold text-paper transition-opacity hover:opacity-90"
        >
          Lịch Show theo ngày →
        </Link>
        <Link
          href="/admin/staff"
          className="inline-flex h-11 items-center justify-center rounded-full border border-line-strong bg-surface px-5 text-sm font-semibold text-ink transition-colors hover:bg-accent-soft/60"
        >
          Quản lý Nhân sự
        </Link>
      </div>

      <AdminSecurityPanel />
    </div>
  );
}

export default function AdminHomePage() {
  return (
    <AdminShell>
      <Suspense fallback={<ListSkeleton rows={2} />}>
        <AdminOverviewContent />
      </Suspense>
    </AdminShell>
  );
}
