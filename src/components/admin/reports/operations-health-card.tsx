"use client";

import { Activity, CheckCircle2, Clock, UserCheck, Wallet } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { formatVnd } from "@/lib/utils";
import type { MonthlyReportData } from "@/server/dal/reports";

function clampPercent(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(100, Math.round(value)));
}

export function OperationsHealthCard({ summary }: { summary: MonthlyReportData["summary"] }) {
  const totalRequired = summary.requiredMaleTotal + summary.requiredFemaleTotal;
  const totalApproved = summary.approvedMaleTotal + summary.approvedFemaleTotal;
  const overallFillRate = totalRequired > 0 ? clampPercent((totalApproved / totalRequired) * 100) : 0;
  const maleFillRate =
    summary.requiredMaleTotal > 0
      ? clampPercent((summary.approvedMaleTotal / summary.requiredMaleTotal) * 100)
      : 0;
  const femaleFillRate =
    summary.requiredFemaleTotal > 0
      ? clampPercent((summary.approvedFemaleTotal / summary.requiredFemaleTotal) * 100)
      : 0;

  const totalPayrollTracked = summary.paidPayroll + summary.unpaidPayroll;
  const paidRate =
    totalPayrollTracked > 0 ? clampPercent((summary.paidPayroll / totalPayrollTracked) * 100) : 0;

  const { onTime, late, noShow, unmarked } = summary.attendance;
  const totalAttendance = onTime + late + noShow + unmarked;
  const onTimePct = totalAttendance > 0 ? (onTime / totalAttendance) * 100 : 0;
  const latePct = totalAttendance > 0 ? (late / totalAttendance) * 100 : 0;
  const noShowPct = totalAttendance > 0 ? (noShow / totalAttendance) * 100 : 0;
  const unmarkedPct = totalAttendance > 0 ? (unmarked / totalAttendance) * 100 : 0;

  return (
    <Card className="flex h-full flex-col">
      <CardHeader className="pb-3">
        <div className="flex items-start justify-between gap-2">
          <div>
            <CardTitle className="flex items-center gap-2 text-lg">
              <Activity className="h-4 w-4 text-accent" />
              Sức Khỏe Vận Hành Đội Hình
            </CardTitle>
            <CardDescription className="mt-0.5">
              Theo dõi tỷ lệ lấp đầy slot, giải ngân cát-xê và chuyên cần nhân sự.
            </CardDescription>
          </div>
          <Badge variant={overallFillRate >= 90 ? "sage" : overallFillRate >= 50 ? "warning" : "neutral"}>
            Lấp đầy {overallFillRate}%
          </Badge>
        </div>
      </CardHeader>

      <CardContent className="flex flex-1 flex-col justify-between gap-4 pt-0">
        {/* 1. Đội hình Nam / Nữ */}
        <div className="space-y-2.5 rounded-xl border border-line bg-paper/70 p-3.5">
          <div className="flex items-center justify-between text-xs font-semibold text-ink">
            <span className="flex items-center gap-1.5">
              <UserCheck className="h-3.5 w-3.5 text-accent" />
              Tiến độ lấp đầy đội hình
            </span>
            <span className="tabular-nums text-ink-secondary">
              {totalApproved}/{totalRequired} suất
            </span>
          </div>

          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            <div>
              <div className="mb-1 flex items-center justify-between text-[11px]">
                <span className="font-medium text-ink-secondary">Đội hình Nam</span>
                <span className="font-semibold tabular-nums text-ink">
                  {summary.approvedMaleTotal}/{summary.requiredMaleTotal} ({maleFillRate}%)
                </span>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-line">
                <div
                  className="h-full rounded-full bg-sky-500 transition-all duration-300"
                  style={{ width: `${maleFillRate}%` }}
                />
              </div>
            </div>

            <div>
              <div className="mb-1 flex items-center justify-between text-[11px]">
                <span className="font-medium text-ink-secondary">Đội hình Nữ</span>
                <span className="font-semibold tabular-nums text-ink">
                  {summary.approvedFemaleTotal}/{summary.requiredFemaleTotal} ({femaleFillRate}%)
                </span>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-line">
                <div
                  className="h-full rounded-full bg-accent transition-all duration-300"
                  style={{ width: `${femaleFillRate}%` }}
                />
              </div>
            </div>
          </div>
        </div>

        {/* 2. Tiến độ thanh toán cát-xê */}
        <div className="space-y-2 rounded-xl border border-line bg-paper/70 p-3.5">
          <div className="flex items-center justify-between text-xs font-semibold text-ink">
            <span className="flex items-center gap-1.5">
              <Wallet className="h-3.5 w-3.5 text-amber-500" />
              Thanh toán cát-xê thực tế
            </span>
            <span className="tabular-nums text-emerald-600 dark:text-emerald-400">
              {totalPayrollTracked > 0 ? `${paidRate}% đã trả` : "Chưa phát sinh"}
            </span>
          </div>

          <div className="flex h-2.5 w-full overflow-hidden rounded-full bg-line">
            {totalPayrollTracked > 0 ? (
              <>
                <div
                  className="h-full bg-emerald-500 transition-all duration-300"
                  style={{ width: `${paidRate}%` }}
                  title={`Đã trả: ${formatVnd(summary.paidPayroll)}`}
                />
                <div
                  className="h-full bg-amber-500 transition-all duration-300"
                  style={{ width: `${100 - paidRate}%` }}
                  title={`Chưa trả: ${formatVnd(summary.unpaidPayroll)}`}
                />
              </>
            ) : null}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
            <span className="inline-flex items-center gap-1.5 text-ink-secondary">
              <span className="h-2 w-2 rounded-full bg-emerald-500" />
              Đã trả:{" "}
              <strong className="tabular-nums text-ink">{formatVnd(summary.paidPayroll)}</strong>
            </span>
            <span className="inline-flex items-center gap-1.5 text-ink-secondary">
              <span className="h-2 w-2 rounded-full bg-amber-500" />
              Chưa trả:{" "}
              <strong className="tabular-nums text-amber-700 dark:text-amber-400">
                {formatVnd(summary.unpaidPayroll)}
              </strong>
            </span>
          </div>
        </div>

        {/* 3. Chuyên cần nhân sự */}
        <div className="space-y-2 rounded-xl border border-line bg-paper/70 p-3.5">
          <div className="flex items-center justify-between text-xs font-semibold text-ink">
            <span className="flex items-center gap-1.5">
              <Clock className="h-3.5 w-3.5 text-emerald-500" />
              Chuyên cần nhân sự
            </span>
            <span className="tabular-nums text-ink-secondary">{totalAttendance} lượt</span>
          </div>

          <div className="flex h-2.5 w-full overflow-hidden rounded-full bg-line">
            {totalAttendance > 0 ? (
              <>
                {onTime > 0 ? (
                  <div className="h-full bg-emerald-500" style={{ width: `${onTimePct}%` }} />
                ) : null}
                {late > 0 ? (
                  <div className="h-full bg-amber-500" style={{ width: `${latePct}%` }} />
                ) : null}
                {noShow > 0 ? (
                  <div className="h-full bg-rose-500" style={{ width: `${noShowPct}%` }} />
                ) : null}
                {unmarked > 0 ? (
                  <div className="h-full bg-slate-400/60" style={{ width: `${unmarkedPct}%` }} />
                ) : null}
              </>
            ) : null}
          </div>

          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-ink-secondary">
            <span className="inline-flex items-center gap-1">
              <CheckCircle2 className="h-3 w-3 text-emerald-500" />
              Đúng giờ: <strong className="tabular-nums text-ink">{onTime}</strong>
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="h-2 w-2 rounded-full bg-amber-500" />
              Trễ: <strong className="tabular-nums text-ink">{late}</strong>
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="h-2 w-2 rounded-full bg-rose-500" />
              Bỏ show: <strong className="tabular-nums text-ink">{noShow}</strong>
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="h-2 w-2 rounded-full bg-slate-400/70" />
              Chưa chấm: <strong className="tabular-nums text-ink">{unmarked}</strong>
            </span>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
