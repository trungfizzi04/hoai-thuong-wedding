"use client";

import { useState } from "react";
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from "recharts";
import { PieChart as PieChartIcon } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { formatVnd } from "@/lib/utils";
import type { ReportStatusItem } from "@/server/dal/reports";

const FINANCE_COLORS = {
  profit: "#10b981", // Emerald-500 (Lợi nhuận)
  payroll: "#f59e0b", // Amber-500 (Chi phí cát-xê)
};

const STATUS_COLORS: Record<ReportStatusItem["status"], string> = {
  COMPLETED: "#10b981", // Emerald
  FULL: "#ec5d88", // Brand Accent
  OPEN: "#f59e0b", // Amber
  CLOSED: "#64748b", // Slate
  CANCELLED: "#ef4444", // Red
};

interface DonutSlice {
  name: string;
  value: number;
  color: string;
  formattedValue: string;
  percent: number;
}

interface DonutTooltipProps {
  active?: boolean;
  payload?: Array<{
    payload?: DonutSlice;
  }>;
}

function DonutTooltip({ active, payload }: DonutTooltipProps) {
  if (!active || !payload || payload.length === 0) return null;
  const item = payload[0]?.payload;
  if (!item) return null;

  return (
    <div className="rounded-xl border border-line-strong bg-surface/95 px-3 py-2 text-xs shadow-lg backdrop-blur">
      <div className="flex items-center gap-2">
        <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: item.color }} />
        <span className="font-semibold text-ink">{item.name}</span>
      </div>
      <p className="mt-1 font-bold tabular-nums text-ink">
        {item.formattedValue}{" "}
        <span className="font-normal text-ink-secondary">({item.percent.toFixed(1)}%)</span>
      </p>
    </div>
  );
}

export function ProfitDonutChart({
  totalRevenue,
  effectivePayroll,
  estimatedProfit,
  profitMarginPercent,
  statusBreakdown,
}: {
  totalRevenue: number;
  effectivePayroll: number;
  estimatedProfit: number;
  profitMarginPercent: number;
  statusBreakdown: ReportStatusItem[];
}) {
  const [mode, setMode] = useState<"finance" | "status">("finance");

  const positiveProfit = Math.max(0, estimatedProfit);
  const financeTotal = positiveProfit + effectivePayroll;
  const financeSlices: DonutSlice[] =
    financeTotal > 0
      ? [
          {
            name: "Lợi nhuận ước tính",
            value: positiveProfit,
            color: FINANCE_COLORS.profit,
            formattedValue: formatVnd(estimatedProfit),
            percent: totalRevenue > 0 ? Math.max(0, (estimatedProfit / totalRevenue) * 100) : 0,
          },
          {
            name: "Chi phí cát-xê",
            value: effectivePayroll,
            color: FINANCE_COLORS.payroll,
            formattedValue: formatVnd(effectivePayroll),
            percent:
              totalRevenue > 0
                ? (effectivePayroll / totalRevenue) * 100
                : financeTotal > 0
                  ? (effectivePayroll / financeTotal) * 100
                  : 0,
          },
        ]
      : [];

  const totalStatusCount = statusBreakdown.reduce((acc, s) => acc + s.count, 0);
  const statusSlices: DonutSlice[] = statusBreakdown.map((item) => ({
    name: item.label,
    value: item.count,
    color: STATUS_COLORS[item.status],
    formattedValue: `${item.count} show`,
    percent: totalStatusCount > 0 ? (item.count / totalStatusCount) * 100 : 0,
  }));

  const activeSlices = mode === "finance" ? financeSlices : statusSlices;
  const hasData = activeSlices.some((s) => s.value > 0);

  return (
    <Card className="flex h-full flex-col">
      <CardHeader className="pb-2">
        <div className="flex items-start justify-between gap-2">
          <div>
            <CardTitle className="flex items-center gap-2 text-lg">
              <PieChartIcon className="h-4 w-4 text-accent" />
              {mode === "finance" ? "Cơ Cấu Doanh Thu" : "Trạng Thái Show"}
            </CardTitle>
            <CardDescription className="mt-0.5">
              {mode === "finance"
                ? "Tỷ trọng chi phí cát-xê và biên lợi nhuận."
                : "Phân bổ toàn bộ show theo trạng thái xử lý."}
            </CardDescription>
          </div>

          <div
            className="inline-flex shrink-0 rounded-full border border-line bg-paper p-0.5 text-[11px] font-semibold"
            role="tablist"
            aria-label="Chọn chế độ biểu đồ tròn"
          >
            <button
              type="button"
              role="tab"
              aria-selected={mode === "finance"}
              onClick={() => setMode("finance")}
              className={`rounded-full px-2.5 py-1 transition-colors ${
                mode === "finance"
                  ? "bg-surface text-ink shadow-xs"
                  : "text-ink-secondary hover:text-ink"
              }`}
            >
              Tài chính
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === "status"}
              onClick={() => setMode("status")}
              className={`rounded-full px-2.5 py-1 transition-colors ${
                mode === "status"
                  ? "bg-surface text-ink shadow-xs"
                  : "text-ink-secondary hover:text-ink"
              }`}
            >
              Trạng thái
            </button>
          </div>
        </div>
      </CardHeader>

      <CardContent className="flex flex-1 flex-col justify-between gap-3 pt-1">
        {!hasData ? (
          <div className="flex h-[220px] flex-col items-center justify-center rounded-xl border border-dashed border-line-strong bg-paper/70 px-4 text-center">
            <PieChartIcon className="mb-2 h-7 w-7 text-ink-secondary/40" />
            <p className="text-xs font-medium text-ink-secondary">
              Chưa có dữ liệu để hiển thị biểu đồ tròn trong kỳ này.
            </p>
          </div>
        ) : (
          <>
            <div className="relative mx-auto h-[185px] w-full max-w-[230px]">
              <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                <PieChart>
                  <Pie
                    data={activeSlices}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    innerRadius={56}
                    outerRadius={82}
                    paddingAngle={activeSlices.filter((s) => s.value > 0).length > 1 ? 3 : 0}
                    stroke="none"
                  >
                    {activeSlices.map((entry) => (
                      <Cell key={entry.name} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip content={<DonutTooltip />} />
                </PieChart>
              </ResponsiveContainer>

              {/* Center Metric Overlay */}
              <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
                {mode === "finance" ? (
                  <>
                    <span
                      className={`font-display text-2xl font-bold tabular-nums ${
                        profitMarginPercent >= 0
                          ? "text-emerald-600 dark:text-emerald-400"
                          : "text-rose-600 dark:text-rose-400"
                      }`}
                    >
                      {profitMarginPercent.toFixed(1)}%
                    </span>
                    <span className="text-[11px] font-medium text-ink-secondary">Biên lợi nhuận</span>
                  </>
                ) : (
                  <>
                    <span className="font-display text-2xl font-bold tabular-nums text-ink">
                      {totalStatusCount}
                    </span>
                    <span className="text-[11px] font-medium text-ink-secondary">Tổng show</span>
                  </>
                )}
              </div>
            </div>

            <div className="space-y-1.5">
              {activeSlices.map((slice) => (
                <div
                  key={slice.name}
                  className="flex items-center justify-between gap-2 rounded-xl border border-line bg-paper/75 px-3 py-2 text-xs"
                >
                  <span className="flex min-w-0 items-center gap-2 font-medium text-ink">
                    <span
                      className="h-2.5 w-2.5 shrink-0 rounded-full"
                      style={{ backgroundColor: slice.color }}
                    />
                    <span className="truncate">{slice.name}</span>
                  </span>
                  <span className="shrink-0 font-semibold tabular-nums text-ink">
                    {slice.formattedValue}{" "}
                    <span className="font-normal text-ink-secondary">
                      ({slice.percent.toFixed(1)}%)
                    </span>
                  </span>
                </div>
              ))}
              {mode === "finance" && estimatedProfit < 0 ? (
                <p className="text-center text-[11px] font-medium text-rose-600 dark:text-rose-400">
                  Cảnh báo: Chi phí cát-xê đang vượt doanh thu {formatVnd(Math.abs(estimatedProfit))}.
                </p>
              ) : null}
            </div>
          </>
        )}
      </CardContent>
    </Card>
  );
}
