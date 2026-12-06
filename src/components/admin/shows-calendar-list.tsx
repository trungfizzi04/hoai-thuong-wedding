"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  CalendarDays,
  Clock,
  Copy,
  CopyPlus,
  Edit3,
  ExternalLink,
  MapPin,
  Shirt,
  Users,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { useToast } from "@/components/ui/toast";
import { normalizeAoDaiHandoff } from "@/lib/ao-dai-handoff";
import { formatVietnamDateKey, formatVietnamDateTime, formatVnd } from "@/lib/utils";
import { buildRecruitShareMessage } from "@/lib/validations/show";
import { updateShowStatusAction } from "@/server/actions/admin-shows";
import type { ShowAoDaiHandoff } from "@/server/db/schema";

export interface AdminShowItem {
  id: string;
  title: string;
  gatherAt: string;
  endAt: string;
  address: string;
  district: string;
  requiredMale: number;
  requiredFemale: number;
  wagePerPerson: number;
  allowanceNote: string | null;
  dressCode: string;
  status: "OPEN" | "FULL" | "CLOSED" | "COMPLETED" | "CANCELLED";
  clientName: string | null;
  totalRevenue: number | null;
  aoDaiHandoff?: ShowAoDaiHandoff | null;
  counts: {
    approvedMale: number;
    approvedFemale: number;
    pendingCount: number;
    waitlistCount: number;
  };
}

const FILTERS = [
  { key: "ALL", label: "Tất cả" },
  { key: "OPEN", label: "Đang mở" },
  { key: "FULL", label: "Đủ người" },
  { key: "CLOSED", label: "Đã đóng" },
] as const;

const STATUS_BADGE: Record<
  AdminShowItem["status"],
  { label: string; variant: "sage" | "blush" | "neutral" | "warning" | "danger" }
> = {
  OPEN: { label: "Đang mở tuyển", variant: "sage" },
  FULL: { label: "Đã đủ người", variant: "blush" },
  CLOSED: { label: "Đã đóng", variant: "neutral" },
  COMPLETED: { label: "Hoàn thành", variant: "sage" },
  CANCELLED: { label: "Đã hủy", variant: "danger" },
};

export type AdminShowFilter = (typeof FILTERS)[number]["key"];

export function ShowsCalendarList({
  shows,
  appOrigin,
  initialFilter = "ALL",
}: {
  shows: AdminShowItem[];
  appOrigin: string;
  initialFilter?: AdminShowFilter;
}) {
  const router = useRouter();
  const toast = useToast();
  const [filter, setFilter] = useState<AdminShowFilter>(initialFilter);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const filtered = filter === "ALL" ? shows : shows.filter((s) => s.status === filter);

  // Group shows by Vietnam date (YYYY-MM-DD) for clean multi-show daily management
  const grouped = new Map<string, AdminShowItem[]>();
  for (const show of filtered) {
    const key = formatVietnamDateKey(show.gatherAt);
    const arr = grouped.get(key) ?? [];
    arr.push(show);
    grouped.set(key, arr);
  }

  async function handleCopyRecruit(show: AdminShowItem) {
    const origin = typeof window !== "undefined" ? window.location.origin : appOrigin;
    const text = buildRecruitShareMessage({
      id: show.id,
      title: show.title,
      gatherAt: show.gatherAt,
      district: show.district,
      requiredMale: show.requiredMale,
      requiredFemale: show.requiredFemale,
      approvedMale: show.counts.approvedMale,
      approvedFemale: show.counts.approvedFemale,
      wagePerPerson: show.wagePerPerson,
      allowanceNote: show.allowanceNote,
      dressCode: show.dressCode,
      origin,
    });
    await navigator.clipboard.writeText(text);
    setCopiedId(show.id);
    toast.success("Đã sao chép tin tuyển gửi Zalo.");
    setTimeout(() => setCopiedId(null), 2200);
  }

  function handleChangeStatus(
    showId: string,
    nextStatus: "OPEN" | "CLOSED" | "COMPLETED" | "CANCELLED",
  ) {
    startTransition(async () => {
      const res = await updateShowStatusAction(showId, nextStatus);
      if (!res.ok) {
        toast.error(res.error || "Không thể đổi trạng thái.");
        return;
      }
      toast.success("Đã cập nhật trạng thái show.");
      router.refresh();
    });
  }

  const openCount = shows.filter((s) => s.status === "OPEN").length;
  const fullCount = shows.filter((s) => s.status === "FULL").length;
  const totalMissingSlots = shows
    .filter((s) => s.status === "OPEN")
    .reduce(
      (acc, s) =>
        acc +
        Math.max(0, s.requiredMale - s.counts.approvedMale) +
        Math.max(0, s.requiredFemale - s.counts.approvedFemale),
      0,
    );

  return (
    <div className="space-y-5">
      {/* 3 Compact KPI Summary Chips */}
      <div className="grid grid-cols-3 gap-3">
        <div className="rounded-2xl border border-line bg-surface p-3.5 shadow-[0_6px_18px_rgba(236,93,136,0.05)] dark:shadow-none">
          <p className="text-[11px] font-medium text-ink-secondary">Đang mở tuyển</p>
          <p className="mt-1 font-display text-2xl font-semibold tabular-nums text-ink">
            {openCount}
          </p>
        </div>
        <div className="rounded-2xl border border-line bg-surface p-3.5 shadow-[0_6px_18px_rgba(236,93,136,0.05)] dark:shadow-none">
          <p className="text-[11px] font-medium text-ink-secondary">Đã đủ người</p>
          <p className="mt-1 font-display text-2xl font-semibold tabular-nums text-ink">
            {fullCount}
          </p>
        </div>
        <div className="rounded-2xl border border-line-strong bg-accent-soft/50 p-3.5">
          <p className="text-[11px] font-medium text-accent">Suất còn thiếu</p>
          <p className="mt-1 font-display text-2xl font-semibold tabular-nums text-accent">
            {totalMissingSlots}
          </p>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          {FILTERS.map((f) => (
            <button
              key={f.key}
              type="button"
              onClick={() => setFilter(f.key)}
              className={
                filter === f.key
                  ? "rounded-full bg-ink px-3.5 py-1.5 text-xs font-semibold text-paper"
                  : "rounded-full border border-line bg-surface px-3.5 py-1.5 text-xs font-semibold text-ink hover:bg-sage-soft"
              }
            >
              {f.label}
            </button>
          ))}
        </div>

        <Link
          href="/admin/shows/new"
          className="inline-flex h-10 items-center justify-center rounded-full bg-accent px-4 text-xs font-semibold text-white shadow-[0_6px_16px_rgba(236,93,136,0.22)] transition-colors hover:bg-accent-hover dark:shadow-none"
        >
          + Tạo Show mới
        </Link>
      </div>

      {grouped.size === 0 ? (
        <Card>
          <CardContent className="p-8 text-center text-sm text-ink-secondary">
            Chưa có show nào trong mục này. Bấm <strong>+ Tạo Show mới</strong> để bắt đầu!
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-6">
          {Array.from(grouped.entries()).map(([dateKey, dayShows]) => (
            <section key={dateKey} className="space-y-3">
              <div className="flex items-center gap-2">
                <CalendarDays className="h-4 w-4 text-ink" />
                <h2 className="font-sans text-sm font-semibold text-ink">
                  Ngày {dateKey.split("-").reverse().join("/")} ({dayShows.length} show)
                </h2>
              </div>

              <div className="space-y-3">
                {dayShows.map((show) => {
                  const statusMeta = STATUS_BADGE[show.status];
                  const totalReq = show.requiredMale + show.requiredFemale;
                  const totalApp = show.counts.approvedMale + show.counts.approvedFemale;
                  const fillPct =
                    totalReq > 0 ? Math.min(100, Math.round((totalApp / totalReq) * 100)) : 0;
                  const h = normalizeAoDaiHandoff(show.aoDaiHandoff);
                  const aoDaiLabel =
                    h.mode === "COMBINED"
                      ? h.combined.status === "RETURNED"
                        ? "Áo dài: Đã trả đủ"
                        : h.combined.status === "PICKED_UP"
                          ? "Áo dài: Đã lấy"
                          : "Áo dài: Chưa lấy"
                      : `${[h.male, h.female].filter((x) => x.status === "RETURNED").length}/2 đầu mối đã trả`;
                  return (
                    <Card key={show.id} className="transition-colors hover:border-line-strong">
                      <CardContent className="space-y-4 p-5">
                        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
                          <div className="min-w-0 flex-1 space-y-2">
                            <div className="flex flex-wrap items-center gap-2">
                              <h3 className="font-display text-lg font-semibold text-ink">
                                <Link href={`/admin/shows/${show.id}`} className="hover:text-accent">
                                  {show.title}
                                </Link>
                              </h3>
                              <Badge variant={statusMeta.variant}>{statusMeta.label}</Badge>
                              {show.counts.pendingCount > 0 ? (
                                <Badge variant="warning">
                                  {show.counts.pendingCount} chờ duyệt
                                </Badge>
                              ) : null}
                              <Badge variant="neutral" className="gap-1">
                                <Shirt className="h-3 w-3 text-accent" />
                                {aoDaiLabel}
                              </Badge>
                            </div>
                            <p className="flex items-center gap-1.5 text-xs text-ink-secondary">
                              <Clock className="h-3.5 w-3.5 shrink-0 text-accent" />
                              Có mặt: <strong className="tabular-nums text-ink">{formatVietnamDateTime(show.gatherAt)}</strong>
                            </p>
                            <p className="flex items-center gap-1.5 text-xs text-ink-secondary">
                              <MapPin className="h-3.5 w-3.5 shrink-0 text-accent" />
                              {show.address}, {show.district}
                            </p>
                            <div className="flex flex-wrap items-center gap-3 text-xs text-ink">
                              <span className="inline-flex items-center gap-1 font-semibold tabular-nums">
                                <Users className="h-3.5 w-3.5 text-accent" />
                                Nam: {show.counts.approvedMale}/{show.requiredMale} · Nữ:{" "}
                                {show.counts.approvedFemale}/{show.requiredFemale}
                              </span>
                              <span className="font-bold tabular-nums text-accent">
                                {formatVnd(show.wagePerPerson)}/người
                              </span>
                              {show.clientName ? (
                                <span className="text-ink-secondary">Khách: {show.clientName}</span>
                              ) : null}
                            </div>

                            {/* Slot Progress Bar */}
                            <div className="max-w-md space-y-1 pt-0.5">
                              <div className="h-1.5 w-full overflow-hidden rounded-full bg-accent-soft">
                                <div
                                  className="h-full rounded-full bg-accent transition-all"
                                  style={{ width: `${fillPct}%` }}
                                />
                              </div>
                            </div>
                          </div>

                          <div className="flex flex-wrap gap-2">
                            <Link
                              href={`/admin/shows/${show.id}`}
                              className="inline-flex h-9 items-center gap-1.5 rounded-full bg-ink px-3.5 text-xs font-semibold text-paper transition-opacity hover:opacity-90"
                            >
                              <Users className="h-3.5 w-3.5" />
                              Duyệt ứng viên
                            </Link>

                            <Button
                              type="button"
                              size="sm"
                              variant="primary"
                              onClick={() => void handleCopyRecruit(show)}
                            >
                              <Copy className="h-3.5 w-3.5" />
                              {copiedId === show.id ? "Đã copy tin Zalo!" : "Copy tin tuyển"}
                            </Button>

                            <Link
                              href={`/admin/shows/${show.id}/edit`}
                              className="inline-flex h-9 items-center gap-1.5 rounded-full border border-line-strong bg-surface px-3.5 text-xs font-semibold text-ink hover:bg-accent-soft/60"
                            >
                              <Edit3 className="h-3.5 w-3.5" />
                              Sửa
                            </Link>

                            <Link
                              href={`/admin/shows/new?duplicate=${show.id}`}
                              className="inline-flex h-9 items-center gap-1.5 rounded-full border border-line bg-surface px-3.5 text-xs font-semibold text-ink hover:bg-accent-soft/60"
                            >
                              <CopyPlus className="h-3.5 w-3.5 text-accent" />
                              Nhân bản
                            </Link>

                            <Link
                              href={`/shows/${show.id}`}
                              target="_blank"
                              className="inline-flex h-9 items-center gap-1 rounded-full border border-line bg-paper px-3.5 text-xs font-medium text-ink-secondary hover:bg-accent-soft/60"
                            >
                              <ExternalLink className="h-3.5 w-3.5" />
                              Link công khai
                            </Link>

                            {show.status === "OPEN" ? (
                              <Button
                                type="button"
                                size="sm"
                                variant="outline"
                                disabled={isPending}
                                onClick={() => handleChangeStatus(show.id, "CLOSED")}
                              >
                                Đóng tuyển
                              </Button>
                            ) : show.status === "CLOSED" || show.status === "FULL" ? (
                              <Button
                                type="button"
                                size="sm"
                                variant="secondary"
                                disabled={isPending}
                                onClick={() => handleChangeStatus(show.id, "OPEN")}
                              >
                                Mở lại
                              </Button>
                            ) : null}
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                  );
                })}
              </div>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
