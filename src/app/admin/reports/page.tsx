import { Suspense } from "react";
import { redirect } from "next/navigation";
import { AdminShell } from "@/components/admin/admin-shell";
import { ReportsDashboard } from "@/components/admin/reports-dashboard";
import { ListSkeleton } from "@/components/ui/skeleton";
import { getCurrentUser } from "@/server/dal/auth";
import { getMonthlyReportData } from "@/server/dal/reports";
import {
  getGoogleAutomationConfig,
  isGoogleAutomationConfigured,
} from "@/server/services/google-automation";

async function AdminReportsContent({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [auth, params] = await Promise.all([getCurrentUser(), searchParams]);
  if (!auth) redirect("/admin/login?next=/admin/reports");
  if (auth.user.role !== "ADMIN" || auth.user.status !== "ACTIVE") {
    redirect("/staff");
  }

  const now = new Date();
  const yearRaw =
    typeof params.year === "string" ? Number.parseInt(params.year, 10) : now.getFullYear();
  const monthRaw =
    typeof params.month === "string" ? Number.parseInt(params.month, 10) : now.getMonth() + 1;

  const year =
    Number.isInteger(yearRaw) && yearRaw >= 2024 && yearRaw <= 2100 ? yearRaw : now.getFullYear();
  const month =
    Number.isInteger(monthRaw) && monthRaw >= 0 && monthRaw <= 12 ? monthRaw : now.getMonth() + 1;

  const report = await getMonthlyReportData(year, month);
  const cfg = getGoogleAutomationConfig();

  return (
    <ReportsDashboard
      report={report}
      isGoogleConfigured={isGoogleAutomationConfigured()}
      defaultSheetUrl={cfg.sheetUrl}
    />
  );
}

export default function AdminReportsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  return (
    <AdminShell>
      <div className="space-y-5">
        <div>
          <h1 className="font-display text-3xl font-semibold tracking-tight text-ink">
            Báo Cáo &amp; Automation
          </h1>
          <p className="mt-1 text-sm text-ink-secondary">
            Thống kê doanh thu, chi phí cát-xê, lợi nhuận ước tính theo tháng và đồng bộ 1 chạm sang
            Google Sheets.
          </p>
        </div>
        <Suspense fallback={<ListSkeleton rows={3} />}>
          <AdminReportsContent searchParams={searchParams} />
        </Suspense>
      </div>
    </AdminShell>
  );
}
