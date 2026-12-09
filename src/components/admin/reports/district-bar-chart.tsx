"use client";

import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { MapPin } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { formatCompactVnd, formatVnd } from "@/lib/utils";
import type { ReportDistrictItem } from "@/server/dal/reports";

const COLORS = {
  revenue: "#ec5d88", // Brand Blush
  profit: "#10b981", // Emerald-500 (Lợi nhuận)
};

interface DistrictTooltipProps {
  active?: boolean;
  payload?: Array<{
    payload?: ReportDistrictItem;
  }>;
}

function DistrictTooltip({ active, payload }: DistrictTooltipProps) {
  if (!active || !payload || payload.length === 0) return null;
  const item = payload[0]?.payload;
  if (!item) return null;

  return (
    <div className="min-w-[190px] rounded-xl border border-line-strong bg-surface/95 p-3 text-xs shadow-lg backdrop-blur">
      <div className="mb-1.5 flex items-center justify-between gap-3 border-b border-line pb-1.5">
        <span className="font-semibold text-ink">{item.district}</span>
        <span className="rounded-full bg-paper px-2 py-0.5 text-[11px] font-medium tabular-nums text-ink-secondary">
          {item.showCount} show
        </span>
      </div>
      <div className="space-y-1">
        <div className="flex items-center justify-between gap-4">
          <span className="flex items-center gap-1.5 text-ink-secondary">
            <span className="h-2.5 w-2.5 rounded-sm" style={{ backgroundColor: COLORS.revenue }} />
            Doanh thu
          </span>
          <span className="font-semibold tabular-nums text-ink">{formatVnd(item.revenue)}</span>
        </div>
        <div className="flex items-center justify-between gap-4">
          <span className="flex items-center gap-1.5 text-ink-secondary">
            <span className="h-2.5 w-2.5 rounded-sm" style={{ backgroundColor: COLORS.profit }} />
            Lợi nhuận
          </span>
          <span
            className={`font-bold tabular-nums ${
              item.profit >= 0
                ? "text-emerald-600 dark:text-emerald-400"
                : "text-rose-600 dark:text-rose-400"
            }`}
          >
            {formatVnd(item.profit)}
          </span>
        </div>
      </div>
    </div>
  );
}

export function DistrictBarChart({ data }: { data: ReportDistrictItem[] }) {
  const chartHeight = Math.max(190, Math.min(300, data.length * 46 + 44));

  return (
    <Card className="flex h-full flex-col">
      <CardHeader className="pb-3">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <CardTitle className="flex items-center gap-2 text-lg">
              <MapPin className="h-4 w-4 text-accent" />
              Phân Bổ Theo Khu Vực
            </CardTitle>
            <CardDescription className="mt-0.5">
              So sánh doanh thu &amp; lợi nhuận theo quận/huyện tổ chức show.
            </CardDescription>
          </div>
          <div className="flex items-center gap-3 text-[11px] font-medium text-ink-secondary">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-sm" style={{ backgroundColor: COLORS.revenue }} />
              Doanh thu
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-sm" style={{ backgroundColor: COLORS.profit }} />
              Lợi nhuận
            </span>
          </div>
        </div>
      </CardHeader>

      <CardContent className="flex-1 pt-0">
        {data.length === 0 ? (
          <div className="flex h-[200px] flex-col items-center justify-center rounded-xl border border-dashed border-line-strong bg-paper/70 px-4 text-center">
            <MapPin className="mb-2 h-7 w-7 text-ink-secondary/40" />
            <p className="text-xs font-medium text-ink-secondary">
              Chưa có dữ liệu khu vực trong kỳ báo cáo này.
            </p>
          </div>
        ) : (
          <div className="w-full" style={{ height: `${chartHeight}px` }}>
            <ResponsiveContainer width="100%" height="100%" minWidth={0}>
              <BarChart
                data={data}
                layout="vertical"
                margin={{ top: 4, right: 14, left: 4, bottom: 0 }}
                barGap={4}
              >
                <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="var(--line)" />
                <XAxis
                  type="number"
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: "var(--ink-secondary)", fontSize: 11 }}
                  tickFormatter={(v: number) => formatCompactVnd(v)}
                />
                <YAxis
                  type="category"
                  dataKey="district"
                  axisLine={false}
                  tickLine={false}
                  width={108}
                  tick={{ fill: "var(--ink)", fontSize: 12 }}
                />
                <Tooltip
                  content={<DistrictTooltip />}
                  cursor={{ fill: "var(--accent-soft)", opacity: 0.4 }}
                />
                <Bar
                  dataKey="revenue"
                  name="Doanh thu"
                  fill={COLORS.revenue}
                  radius={[0, 6, 6, 0]}
                  barSize={14}
                />
                <Bar
                  dataKey="profit"
                  name="Lợi nhuận"
                  fill={COLORS.profit}
                  radius={[0, 6, 6, 0]}
                  barSize={14}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
