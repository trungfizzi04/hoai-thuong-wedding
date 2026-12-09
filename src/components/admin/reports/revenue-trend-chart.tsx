"use client";

import {
  Bar,
  CartesianGrid,
  ComposedChart,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { BarChart3 } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { formatCompactVnd, formatVnd } from "@/lib/utils";
import type { ReportTrendPoint } from "@/server/dal/reports";

const COLORS = {
  revenue: "#ec5d88", // Brand Blush / Rose
  payroll: "#f59e0b", // Amber-500 (Chi phí)
  profit: "#10b981", // Emerald-500 (Lợi nhuận)
};

interface TrendTooltipProps {
  active?: boolean;
  payload?: Array<{
    payload?: ReportTrendPoint;
  }>;
}

function TrendTooltip({ active, payload }: TrendTooltipProps) {
  if (!active || !payload || payload.length === 0) return null;
  const point = payload[0]?.payload;
  if (!point) return null;

  const margin = point.revenue > 0 ? ((point.profit / point.revenue) * 100).toFixed(1) : "0.0";

  return (
    <div className="min-w-[210px] rounded-xl border border-line-strong bg-surface/95 p-3 text-xs shadow-lg backdrop-blur">
      <div className="mb-2 flex items-center justify-between gap-3 border-b border-line pb-1.5">
        <span className="font-semibold text-ink">{point.fullLabel}</span>
        <span className="rounded-full bg-paper px-2 py-0.5 text-[11px] font-medium tabular-nums text-ink-secondary">
          {point.showCount} show
        </span>
      </div>
      <div className="space-y-1.5">
        <div className="flex items-center justify-between gap-4">
          <span className="flex items-center gap-1.5 text-ink-secondary">
            <span className="h-2.5 w-2.5 rounded-sm" style={{ backgroundColor: COLORS.revenue }} />
            Doanh thu
          </span>
          <span className="font-semibold tabular-nums text-ink">{formatVnd(point.revenue)}</span>
        </div>
        <div className="flex items-center justify-between gap-4">
          <span className="flex items-center gap-1.5 text-ink-secondary">
            <span className="h-2.5 w-2.5 rounded-sm" style={{ backgroundColor: COLORS.payroll }} />
            Chi cát-xê
          </span>
          <span className="font-semibold tabular-nums text-amber-600 dark:text-amber-400">
            {formatVnd(point.payroll)}
          </span>
        </div>
        <div className="flex items-center justify-between gap-4 border-t border-line/70 pt-1.5">
          <span className="flex items-center gap-1.5 font-medium text-ink">
            <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: COLORS.profit }} />
            Lợi nhuận
          </span>
          <span
            className={`font-bold tabular-nums ${
              point.profit >= 0
                ? "text-emerald-600 dark:text-emerald-400"
                : "text-rose-600 dark:text-rose-400"
            }`}
          >
            {formatVnd(point.profit)}
          </span>
        </div>
        {point.revenue > 0 ? (
          <p className="pt-0.5 text-right text-[11px] tabular-nums text-ink-secondary">
            Biên lợi nhuận: <strong className="text-emerald-600 dark:text-emerald-400">{margin}%</strong>
          </p>
        ) : null}
      </div>
    </div>
  );
}

export function RevenueTrendChart({
  data,
  month,
  year,
}: {
  data: ReportTrendPoint[];
  month: number;
  year: number;
}) {
  const hasAnyValue = data.some((d) => d.revenue > 0 || d.payroll > 0 || d.showCount > 0);
  const subtitle =
    month === 0
      ? `Biến động doanh thu, chi cát-xê và lợi nhuận 12 tháng năm ${year}.`
      : `Xu hướng 6 tháng gần nhất kết thúc vào Tháng ${month}/${year}.`;

  return (
    <Card className="flex h-full flex-col">
      <CardHeader className="pb-3">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <CardTitle className="flex items-center gap-2 text-lg">
              <BarChart3 className="h-4 w-4 text-accent" />
              Xu Hướng Doanh Thu &amp; Lợi Nhuận
            </CardTitle>
            <CardDescription className="mt-0.5">{subtitle}</CardDescription>
          </div>
          <div className="flex flex-wrap items-center gap-3 text-[11px] font-medium text-ink-secondary">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-sm" style={{ backgroundColor: COLORS.revenue }} />
              Doanh thu
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-sm" style={{ backgroundColor: COLORS.payroll }} />
              Chi cát-xê
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: COLORS.profit }} />
              Lợi nhuận
            </span>
          </div>
        </div>
      </CardHeader>
      <CardContent className="flex-1 pt-1">
        {!hasAnyValue ? (
          <div className="flex h-[270px] flex-col items-center justify-center rounded-xl border border-dashed border-line-strong bg-paper/70 px-4 text-center">
            <BarChart3 className="mb-2 h-7 w-7 text-ink-secondary/40" />
            <p className="text-sm font-medium text-ink">Chưa có dữ liệu tài chính trong giai đoạn này</p>
            <p className="mt-1 text-xs text-ink-secondary">
              Khi có show và doanh thu, biểu đồ xu hướng sẽ tự động hiển thị tại đây.
            </p>
          </div>
        ) : (
          <div className="h-[270px] w-full">
            <ResponsiveContainer width="100%" height="100%" minWidth={0}>
              <ComposedChart data={data} margin={{ top: 10, right: 8, left: -8, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--line)" />
                <XAxis
                  dataKey="label"
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: "var(--ink-secondary)", fontSize: 12 }}
                  dy={6}
                />
                <YAxis
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: "var(--ink-secondary)", fontSize: 11 }}
                  tickFormatter={(v: number) => formatCompactVnd(v)}
                  width={56}
                />
                <Tooltip
                  content={<TrendTooltip />}
                  cursor={{ fill: "var(--accent-soft)", opacity: 0.45 }}
                />
                <Bar
                  dataKey="revenue"
                  name="Doanh thu"
                  fill={COLORS.revenue}
                  radius={[6, 6, 0, 0]}
                  maxBarSize={26}
                />
                <Bar
                  dataKey="payroll"
                  name="Chi cát-xê"
                  fill={COLORS.payroll}
                  radius={[6, 6, 0, 0]}
                  maxBarSize={26}
                />
                <Line
                  type="monotone"
                  dataKey="profit"
                  name="Lợi nhuận"
                  stroke={COLORS.profit}
                  strokeWidth={2.5}
                  dot={{ r: 4, fill: COLORS.profit, stroke: "var(--surface)", strokeWidth: 2 }}
                  activeDot={{ r: 6, fill: COLORS.profit, stroke: "var(--surface)", strokeWidth: 2 }}
                />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
