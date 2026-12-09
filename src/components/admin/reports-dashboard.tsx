"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowDownRight,
  ArrowUpRight,
  Award,
  CalendarDays,
  Download,
  ExternalLink,
  FileSpreadsheet,
  TrendingUp,
  Users,
  Wallet,
} from "lucide-react";
import { DistrictBarChart } from "@/components/admin/reports/district-bar-chart";
import { OperationsHealthCard } from "@/components/admin/reports/operations-health-card";
import { ProfitDonutChart } from "@/components/admin/reports/profit-donut-chart";
import { RevenueTrendChart } from "@/components/admin/reports/revenue-trend-chart";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useToast } from "@/components/ui/toast";
import { formatVietnamDateTime, formatVnd } from "@/lib/utils";
import { syncReportToGoogleSheetAction } from "@/server/actions/admin-reports";
import type { MonthlyReportData } from "@/server/dal/reports";

const MONTHS = [
  { value: 0, label: "Cả năm" },
  { value: 1, label: "Tháng 1" },
  { value: 2, label: "Tháng 2" },
  { value: 3, label: "Tháng 3" },
  { value: 4, label: "Tháng 4" },
  { value: 5, label: "Tháng 5" },
  { value: 6, label: "Tháng 6" },
  { value: 7, label: "Tháng 7" },
  { value: 8, label: "Tháng 8" },
  { value: 9, label: "Tháng 9" },
  { value: 10, label: "Tháng 10" },
  { value: 11, label: "Tháng 11" },
  { value: 12, label: "Tháng 12" },
];

const SHOW_STATUS_BADGE: Record<
  string,
  { label: string; variant: "sage" | "blush" | "warning" | "neutral" | "danger" }
> = {
  COMPLETED: { label: "Hoàn thành", variant: "sage" },
  FULL: { label: "Đủ đội hình", variant: "blush" },
  OPEN: { label: "Đang tuyển", variant: "warning" },
  CLOSED: { label: "Đã đóng", variant: "neutral" },
  CANCELLED: { label: "Đã hủy", variant: "danger" },
};

function DeltaPill({
  current,
  previous,
  previousLabel,
  invertColor = false,
}: {
  current: number;
  previous: number;
  previousLabel: string;
  invertColor?: boolean;
}) {
  if (previous === 0 && current === 0) {
    return (
      <span className="text-[11px] text-ink-secondary">Không đổi so với {previousLabel}</span>
    );
  }
  if (previous === 0 && current > 0) {
    return (
      <span className="inline-flex items-center gap-0.5 rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300">
        <ArrowUpRight className="h-3 w-3" />
        Mới so với {previousLabel}
      </span>
    );
  }

  const rawPct = ((current - previous) / Math.abs(previous)) * 100;
  const rounded = Math.round(rawPct * 10) / 10;
  const isUp = rounded >= 0;
  const isPositiveOutcome = invertColor ? !isUp : isUp;

  return (
    <span
      className={`inline-flex items-center gap-0.5 rounded-full px-2 py-0.5 text-[11px] font-semibold tabular-nums ${
        isPositiveOutcome
          ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300"
          : "bg-amber-50 text-amber-800 dark:bg-amber-500/15 dark:text-amber-300"
      }`}
      title={`So với ${previousLabel}`}
    >
      {isUp ? <ArrowUpRight className="h-3 w-3" /> : <ArrowDownRight className="h-3 w-3" />}
      {isUp ? "+" : ""}
      {rounded}% <span className="font-normal opacity-80">vs {previousLabel}</span>
    </span>
  );
}

export function ReportsDashboard({
  report,
  isGoogleConfigured,
  defaultSheetUrl,
}: {
  report: MonthlyReportData;
  isGoogleConfigured: boolean;
  defaultSheetUrl: string | null;
}) {
  const router = useRouter();
  const toast = useToast();
  const [sheetUrl, setSheetUrl] = useState<string | null>(defaultSheetUrl);
  const [isSyncing, startSync] = useTransition();

  const years = [report.year - 1, report.year, report.year + 1];

  function handlePeriodChange(nextYear: number, nextMonth: number) {
    router.push(`/admin/reports?year=${nextYear}&month=${nextMonth}`);
  }

  function handleSyncGoogleSheet() {
    startSync(async () => {
      const res = await syncReportToGoogleSheetAction({
        year: report.year,
        month: report.month,
      });
      if (!res.ok) {
        toast.error(res.error || "Đồng bộ Google Sheets thất bại.");
        return;
      }
      if (res.sheetUrl) setSheetUrl(res.sheetUrl);
      toast.success(res.message || "Đã đồng bộ Google Sheets thành công!");
    });
  }

  const exportUrl = `/api/admin/reports/export?year=${report.year}&month=${report.month}`;
  const maxStaffEarned = Math.max(1, ...report.topStaff.map((s) => s.totalEarned));

  return (
    <div className="space-y-6">
      {/* Period Selector & Export / Google Sheets Actions */}
      <div className="flex flex-col justify-between gap-3 rounded-2xl border border-line bg-surface p-4 shadow-[0_8px_24px_rgba(236,93,136,0.06)] sm:flex-row sm:items-center dark:shadow-none">
        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Chọn tháng báo cáo"
            value={report.month}
            onChange={(e) => handlePeriodChange(report.year, Number(e.target.value))}
            className="h-10 rounded-full border border-line bg-paper px-4 text-base font-semibold text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/40 md:text-xs"
          >
            {MONTHS.map((m) => (
              <option key={m.value} value={m.value}>
                {m.label}
              </option>
            ))}
          </select>

          <select
            aria-label="Chọn năm báo cáo"
            value={report.year}
            onChange={(e) => handlePeriodChange(Number(e.target.value), report.month)}
            className="h-10 rounded-full border border-line bg-paper px-4 text-base font-semibold text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/40 md:text-xs"
          >
            {years.map((y) => (
              <option key={y} value={y}>
                Năm {y}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <a
            href={exportUrl}
            className="inline-flex h-10 items-center justify-center gap-1.5 rounded-full border border-line-strong bg-surface px-4 text-xs font-semibold text-ink transition-colors hover:bg-accent-soft/60"
          >
            <Download className="h-3.5 w-3.5 text-accent" />
            Xuất CSV / Excel
          </a>

          <Button
            type="button"
            size="sm"
            variant="primary"
            disabled={isSyncing}
            onClick={handleSyncGoogleSheet}
          >
            <FileSpreadsheet className="h-3.5 w-3.5" />
            {isSyncing ? "Đang đồng bộ..." : "Đồng bộ Google Sheets"}
          </Button>

          {sheetUrl ? (
            <a
              href={sheetUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex h-10 items-center justify-center gap-1 rounded-full bg-ink px-4 text-xs font-semibold text-paper hover:opacity-90"
            >
              Mở Sheet
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
          ) : null}
        </div>
      </div>

      {!isGoogleConfigured ? (
        <div className="rounded-2xl border border-line bg-paper px-4 py-3 text-xs text-ink-secondary">
          <strong className="text-ink">Mẹo Automation:</strong> Nút <strong>Xuất CSV / Excel</strong>{" "}
          đã hoạt động ngay. Để bật đồng bộ 1 chạm sang <strong>Google Sheets</strong> &amp; tự sinh{" "}
          <strong>Hợp đồng Google Docs</strong>, chỉ cần dán script mẫu trong{" "}
          <code className="rounded bg-surface px-1.5 py-0.5 font-mono text-[11px] text-accent">
            docs/google-automation-guide.md
          </code>{" "}
          và thêm <code className="font-mono text-[11px]">GOOGLE_AUTOMATION_WEBHOOK_URL</code> vào{" "}
          <code className="font-mono text-[11px]">.env</code>.
        </div>
      ) : null}

      {/* Tier 1: 4 Executive Financial KPIs with Period Comparison */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="pb-2">
            <CardDescription className="flex items-center gap-1.5">
              <CalendarDays className="h-4 w-4 text-accent" /> Tổng số Show
            </CardDescription>
            <CardTitle className="text-3xl tabular-nums">{report.summary.totalShows}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-1.5 text-xs text-ink-secondary">
            <div>
              <DeltaPill
                current={report.summary.totalShows}
                previous={report.previousPeriod.totalShows}
                previousLabel={report.previousPeriod.label}
              />
            </div>
            <p>
              Lượt nhân sự đã duyệt:{" "}
              <strong className="tabular-nums text-ink">
                {report.summary.totalApprovedAssignments}
              </strong>
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardDescription className="flex items-center gap-1.5">
              <Wallet className="h-4 w-4 text-accent" /> Tổng Doanh Thu
            </CardDescription>
            <CardTitle className="text-2xl tabular-nums">
              {formatVnd(report.summary.totalRevenue)}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-1.5 text-xs text-ink-secondary">
            <div>
              <DeltaPill
                current={report.summary.totalRevenue}
                previous={report.previousPeriod.totalRevenue}
                previousLabel={report.previousPeriod.label}
              />
            </div>
            <p>Tổng thu khách hàng (chưa tính show hủy)</p>
          </CardContent>
        </Card>

        <Card className="border-amber-200/80 bg-amber-50/40 dark:border-amber-500/25 dark:bg-amber-500/5">
          <CardHeader className="pb-2">
            <CardDescription className="flex items-center gap-1.5 font-medium text-amber-700 dark:text-amber-400">
              <Users className="h-4 w-4" /> Tổng Chi Cát-xê
            </CardDescription>
            <CardTitle className="text-2xl tabular-nums text-amber-700 dark:text-amber-300">
              {formatVnd(report.summary.effectivePayroll)}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-1.5 text-xs text-ink-secondary">
            <div>
              <DeltaPill
                current={report.summary.effectivePayroll}
                previous={report.previousPeriod.totalPayroll}
                previousLabel={report.previousPeriod.label}
                invertColor
              />
            </div>
            <p>
              Dự toán theo slot:{" "}
              <strong className="tabular-nums text-ink">
                {formatVnd(report.summary.totalPlannedPayroll)}
              </strong>
            </p>
          </CardContent>
        </Card>

        <Card className="border-emerald-200 bg-emerald-50/60 dark:border-emerald-500/30 dark:bg-emerald-500/10">
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between gap-2">
              <CardDescription className="flex items-center gap-1.5 font-medium text-emerald-700 dark:text-emerald-400">
                <TrendingUp className="h-4 w-4" /> Lợi Nhuận Ước Tính
              </CardDescription>
              <Badge variant={report.summary.profitMarginPercent >= 0 ? "sage" : "danger"}>
                {report.summary.profitMarginPercent.toFixed(1)}%
              </Badge>
            </div>
            <CardTitle
              className={`text-2xl tabular-nums ${
                report.summary.estimatedProfit >= 0
                  ? "text-emerald-700 dark:text-emerald-300"
                  : "text-rose-600 dark:text-rose-400"
              }`}
            >
              {formatVnd(report.summary.estimatedProfit)}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-1.5 text-xs text-ink-secondary">
            <div>
              <DeltaPill
                current={report.summary.estimatedProfit}
                previous={report.previousPeriod.estimatedProfit}
                previousLabel={report.previousPeriod.label}
              />
            </div>
            <p>Doanh thu trừ chi phí cát-xê đội hình</p>
          </CardContent>
        </Card>
      </div>

      {/* Tier 2A: Revenue/Payroll/Profit Trend (8 cols) + Profit/Status Donut (4 cols) */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="lg:col-span-8">
          <RevenueTrendChart data={report.trend} month={report.month} year={report.year} />
        </div>
        <div className="lg:col-span-4">
          <ProfitDonutChart
            totalRevenue={report.summary.totalRevenue}
            effectivePayroll={report.summary.effectivePayroll}
            estimatedProfit={report.summary.estimatedProfit}
            profitMarginPercent={report.summary.profitMarginPercent}
            statusBreakdown={report.statusBreakdown}
          />
        </div>
      </div>

      {/* Tier 2B: District Horizontal Bar (6 cols) + Operations Health (6 cols) */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="lg:col-span-6">
          <DistrictBarChart data={report.districtBreakdown} />
        </div>
        <div className="lg:col-span-6">
          <OperationsHealthCard summary={report.summary} />
        </div>
      </div>

      {/* Tier 3: 2-Column Details: Left Shows Ledger + Right Top Staff */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1.55fr_1fr] lg:items-start">
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-lg">Bảng kê chi tiết Show ({report.shows.length})</CardTitle>
            <CardDescription>
              Bấm vào tên show để mở màn hình duyệt ứng viên, giao áo dài hoặc tạo hợp đồng khách.
            </CardDescription>
          </CardHeader>
          <CardContent>
            {report.shows.length === 0 ? (
              <p className="rounded-xl border border-line bg-paper p-6 text-center text-sm text-ink-secondary">
                Không có show nào trong kỳ báo cáo này.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[640px] text-left text-xs">
                  <thead>
                    <tr className="border-b border-line text-ink-secondary">
                      <th className="py-2.5 pr-3 font-semibold">Show &amp; Thời gian</th>
                      <th className="px-2 py-2.5 font-semibold">Đội hình</th>
                      <th className="px-2 py-2.5 text-right font-semibold">Thu khách</th>
                      <th className="px-2 py-2.5 text-right font-semibold">Chi cát-xê</th>
                      <th className="py-2.5 pl-2 text-right font-semibold">Lợi nhuận</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line/60">
                    {report.shows.map((s) => {
                      const reqTotal = s.requiredMale + s.requiredFemale;
                      const appTotal = s.approvedMale + s.approvedFemale;
                      const fillPct =
                        reqTotal > 0 ? Math.min(100, Math.round((appTotal / reqTotal) * 100)) : 0;
                      const statusInfo = SHOW_STATUS_BADGE[s.status] ?? {
                        label: s.status,
                        variant: "neutral" as const,
                      };

                      return (
                        <tr key={s.id} className="hover:bg-paper/70">
                          <td className="py-3 pr-3">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <Link
                                href={`/admin/shows/${s.id}`}
                                className="font-semibold text-ink hover:text-accent"
                              >
                                {s.title}
                              </Link>
                              <Badge variant={statusInfo.variant} className="px-2 py-0 text-[10px]">
                                {statusInfo.label}
                              </Badge>
                            </div>
                            <p className="mt-0.5 text-[11px] tabular-nums text-ink-secondary">
                              {formatVietnamDateTime(s.gatherAt)} · {s.district}
                            </p>
                          </td>
                          <td className="px-2 py-3 tabular-nums text-ink-secondary">
                            <div className="w-24">
                              <span>
                                Nam {s.approvedMale}/{s.requiredMale} · Nữ {s.approvedFemale}/
                                {s.requiredFemale}
                              </span>
                              <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-line">
                                <div
                                  className={`h-full rounded-full ${
                                    fillPct >= 100 ? "bg-emerald-500" : "bg-accent"
                                  }`}
                                  style={{ width: `${fillPct}%` }}
                                />
                              </div>
                            </div>
                          </td>
                          <td className="px-2 py-3 text-right font-semibold tabular-nums text-ink">
                            {s.totalRevenue !== null ? formatVnd(s.totalRevenue) : "—"}
                          </td>
                          <td className="px-2 py-3 text-right font-medium tabular-nums text-amber-700 dark:text-amber-400">
                            {formatVnd(s.actualPayroll > 0 ? s.actualPayroll : s.plannedPayroll)}
                          </td>
                          <td
                            className={`py-3 pl-2 text-right font-bold tabular-nums ${
                              s.estimatedProfit !== null && s.estimatedProfit < 0
                                ? "text-rose-600 dark:text-rose-400"
                                : "text-emerald-600 dark:text-emerald-400"
                            }`}
                          >
                            {s.estimatedProfit !== null ? formatVnd(s.estimatedProfit) : "—"}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2 text-lg">
              <Award className="h-4 w-4 text-accent" />
              Top Nhân Sự Tích Cực
            </CardTitle>
            <CardDescription>
              Xếp hạng theo số show đã được duyệt trong kỳ (dữ liệu nội bộ Admin).
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-2.5">
            {report.topStaff.length === 0 ? (
              <p className="rounded-xl border border-line bg-paper p-5 text-center text-xs text-ink-secondary">
                Chưa có lượt phân công nhân sự nào trong kỳ này.
              </p>
            ) : (
              report.topStaff.map((st, idx) => {
                const barWidth = Math.max(8, Math.round((st.totalEarned / maxStaffEarned) * 100));
                return (
                  <div
                    key={st.userId}
                    className="space-y-1.5 rounded-xl border border-line bg-paper px-3 py-2.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex min-w-0 items-center gap-2.5">
                        <span
                          className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-bold tabular-nums ${
                            idx === 0
                              ? "bg-amber-500 text-white"
                              : idx === 1
                                ? "bg-slate-400 text-white"
                                : idx === 2
                                  ? "bg-amber-700 text-white"
                                  : "bg-ink text-paper"
                          }`}
                        >
                          {idx + 1}
                        </span>
                        <div className="min-w-0">
                          <p className="truncate text-xs font-bold text-ink">{st.fullName}</p>
                          <p className="text-[11px] text-ink-secondary">
                            {st.gender === "MALE" ? "Nam" : "Nữ"} ·{" "}
                            <strong className="tabular-nums text-ink">{st.showCount} show</strong>
                            {st.onTimeCount > 0 ? ` · ${st.onTimeCount} đúng giờ` : ""}
                          </p>
                        </div>
                      </div>
                      <div className="shrink-0 text-right">
                        <p className="text-xs font-bold tabular-nums text-emerald-600 dark:text-emerald-400">
                          {formatVnd(st.totalEarned)}
                        </p>
                        {st.noShowCount > 0 ? (
                          <Badge variant="danger" className="mt-0.5">
                            {st.noShowCount} bỏ show
                          </Badge>
                        ) : null}
                      </div>
                    </div>
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-line">
                      <div
                        className="h-full rounded-full bg-emerald-500/80 transition-all duration-300"
                        style={{ width: `${barWidth}%` }}
                      />
                    </div>
                  </div>
                );
              })
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
