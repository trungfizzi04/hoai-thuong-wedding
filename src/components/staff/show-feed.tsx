"use client";

import { useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  CalendarClock,
  CheckCircle2,
  Coins,
  LayoutGrid,
  MapPin,
  Shirt,
  Sparkles,
  Sun,
  Sunset,
  UserCheck,
  Users,
  Wallet,
  type LucideIcon,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { useToast } from "@/components/ui/toast";
import { cn, formatVietnamDateTime, formatVnd } from "@/lib/utils";
import { registerForShowAction } from "@/server/actions/registrations";

export interface StaffFeedShowItem {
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
  notes: string | null;
  counts: {
    approvedMale: number;
    approvedFemale: number;
  };
  myRegistrationStatus: string | null;
}

type FilterKey =
  | "MATCH"
  | "ALL"
  | "MALE"
  | "FEMALE"
  | "MORNING"
  | "AFTERNOON"
  | "HIGH_WAGE"
  | "OPEN_SLOT";

interface FilterTile {
  key: FilterKey;
  label: string;
  icon: LucideIcon;
}

const FILTER_TILES: FilterTile[] = [
  { key: "MATCH", label: "Phù hợp", icon: Sparkles },
  { key: "ALL", label: "Tất cả", icon: LayoutGrid },
  { key: "MALE", label: "Đội Nam", icon: Users },
  { key: "FEMALE", label: "Đội Nữ", icon: UserCheck },
  { key: "MORNING", label: "Ca Sáng", icon: Sun },
  { key: "AFTERNOON", label: "Ca Chiều", icon: Sunset },
  { key: "HIGH_WAGE", label: "Lương Cao", icon: Coins },
  { key: "OPEN_SLOT", label: "Còn Slot", icon: CheckCircle2 },
];

function getVietnamHour(iso: string): number {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Ho_Chi_Minh",
    hour: "2-digit",
    hour12: false,
  }).formatToParts(new Date(iso));
  return Number(parts.find((p) => p.type === "hour")?.value ?? "0");
}

function getDateBadge(iso: string): { weekday: string; dayMonth: string; time: string } {
  const d = new Date(iso);
  const weekday = new Intl.DateTimeFormat("vi-VN", {
    timeZone: "Asia/Ho_Chi_Minh",
    weekday: "short",
  }).format(d);
  const dayMonth = new Intl.DateTimeFormat("vi-VN", {
    timeZone: "Asia/Ho_Chi_Minh",
    day: "2-digit",
    month: "2-digit",
  }).format(d);
  const time = new Intl.DateTimeFormat("vi-VN", {
    timeZone: "Asia/Ho_Chi_Minh",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(d);
  return { weekday, dayMonth, time };
}

export function StaffShowFeed({
  shows,
  staffGender,
}: {
  shows: StaffFeedShowItem[];
  staffGender: "MALE" | "FEMALE";
}) {
  const router = useRouter();
  const toast = useToast();
  const [activeFilter, setActiveFilter] = useState<FilterKey>("MATCH");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const filtered = useMemo(() => {
    return shows.filter((s) => {
      const remainMale = Math.max(0, s.requiredMale - s.counts.approvedMale);
      const remainFemale = Math.max(0, s.requiredFemale - s.counts.approvedFemale);
      const hour = getVietnamHour(s.gatherAt);

      switch (activeFilter) {
        case "MATCH":
          return staffGender === "MALE" ? s.requiredMale > 0 : s.requiredFemale > 0;
        case "ALL":
          return true;
        case "MALE":
          return s.requiredMale > 0;
        case "FEMALE":
          return s.requiredFemale > 0;
        case "MORNING":
          return hour < 12;
        case "AFTERNOON":
          return hour >= 12;
        case "HIGH_WAGE":
          return s.wagePerPerson >= 400000;
        case "OPEN_SLOT":
          return s.status === "OPEN" && remainMale + remainFemale > 0;
        default:
          return true;
      }
    });
  }, [shows, activeFilter, staffGender]);

  function handleRegister(showId: string) {
    setBusyId(showId);
    startTransition(async () => {
      const res = await registerForShowAction(showId);
      setBusyId(null);
      if (!res.ok) {
        toast.error(res.error || "Đăng ký thất bại.");
        return;
      }
      toast.success(res.message || "Đăng ký thành công!");
      router.refresh();
    });
  }

  return (
    <div className="space-y-6">
      {/* Centered Kreva Clean Headline */}
      <div className="space-y-1 text-center">
        <h1 className="font-display text-2xl font-semibold leading-tight text-ink sm:text-3xl">
          Tìm Show Bưng Quả{" "}
          <span className="block sm:inline">
            Cùng <span className="text-accent">Hoài Thương</span>
          </span>
        </h1>
        <p className="text-xs text-ink-secondary sm:text-sm">
          Chọn nhanh theo ca, đội hình hoặc mức lương — đăng ký 1 chạm.
        </p>
      </div>

      {/* 4x2 Quick Filter Grid (Mobile & Tablet) -> 8x1 row on Desktop */}
      <div
        role="tablist"
        aria-label="Lọc nhanh danh sách show"
        className="grid grid-cols-4 gap-2 md:gap-3 lg:grid-cols-8 lg:gap-2.5"
      >
        {FILTER_TILES.map((tile) => {
          const active = activeFilter === tile.key;
          const Icon = tile.icon;
          return (
            <button
              key={tile.key}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setActiveFilter(tile.key)}
              className={cn(
                "flex min-h-[76px] flex-col items-center justify-center gap-1.5 rounded-2xl border px-1.5 py-2.5 text-center transition-all active:scale-[0.97] md:min-h-[84px]",
                active
                  ? "border-ink bg-ink text-paper shadow-sm"
                  : "border-line bg-surface text-ink hover:border-line-strong hover:bg-accent-soft/45",
              )}
            >
              <Icon
                className={cn(
                  "h-5 w-5 shrink-0",
                  active ? "text-paper" : "text-accent",
                )}
              />
              <span className="line-clamp-1 text-[11px] font-semibold leading-tight sm:text-xs">
                {tile.label}
              </span>
            </button>
          );
        })}
      </div>

      {/* Section header */}
      <div className="flex items-center justify-between gap-2">
        <h2 className="font-display text-lg font-semibold text-ink sm:text-xl">
          Show Sắp Tới{" "}
          <span className="font-sans text-sm font-medium tabular-nums text-ink-secondary">
            ({filtered.length})
          </span>
        </h2>
        {activeFilter !== "ALL" ? (
          <button
            type="button"
            onClick={() => setActiveFilter("ALL")}
            className="text-xs font-semibold text-accent hover:underline"
          >
            Xem tất cả ({shows.length})
          </button>
        ) : null}
      </div>

      {filtered.length === 0 ? (
        <Card>
          <CardContent className="p-8 text-center text-sm text-ink-secondary">
            Chưa có show nào khớp bộ lọc này.{" "}
            <button
              type="button"
              onClick={() => setActiveFilter("ALL")}
              className="font-semibold text-accent underline underline-offset-4"
            >
              Xem tất cả show đang mở
            </button>
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:gap-5">
          {filtered.map((show) => {
            const remainMale = Math.max(0, show.requiredMale - show.counts.approvedMale);
            const remainFemale = Math.max(0, show.requiredFemale - show.counts.approvedFemale);
            const genderMatches =
              staffGender === "MALE" ? show.requiredMale > 0 : show.requiredFemale > 0;
            const alreadyApplied =
              show.myRegistrationStatus === "PENDING" ||
              show.myRegistrationStatus === "APPROVED" ||
              show.myRegistrationStatus === "WAITLIST";
            const dateBadge = getDateBadge(show.gatherAt);

            return (
              <Card
                key={show.id}
                className="flex flex-col transition-all hover:border-line-strong lg:hover:-translate-y-0.5"
              >
                <CardContent className="flex flex-1 flex-col justify-between gap-4 p-4 sm:p-5">
                  <div className="space-y-3.5">
                    {/* Top Kreva Horizontal Header: Left Date Thumbnail + Right Info */}
                    <div className="flex items-start gap-3.5">
                      <Link
                        href={`/shows/${show.id}`}
                        className="flex h-[84px] w-[78px] shrink-0 flex-col items-center justify-center rounded-2xl border border-line-strong bg-accent-soft/75 px-2 text-center transition-colors hover:bg-accent-soft"
                      >
                        <span className="text-[10px] font-bold uppercase tracking-wider text-accent">
                          {dateBadge.weekday}
                        </span>
                        <span className="mt-0.5 font-display text-xl font-semibold leading-none tabular-nums text-ink">
                          {dateBadge.dayMonth}
                        </span>
                        <span className="mt-1 rounded-full bg-surface px-2 py-0.5 text-[10px] font-bold tabular-nums text-ink">
                          {dateBadge.time}
                        </span>
                      </Link>

                      <div className="min-w-0 flex-1 space-y-1.5">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <Badge variant={show.status === "OPEN" ? "sage" : "blush"}>
                            {show.status === "OPEN" ? "Đang mở" : "Đã đủ người"}
                          </Badge>
                          <Badge variant="neutral" className="max-w-[140px] truncate">
                            {show.district}
                          </Badge>
                        </div>

                        <h3 className="font-display text-lg font-semibold leading-snug text-ink">
                          <Link href={`/shows/${show.id}`} className="hover:text-accent">
                            {show.title}
                          </Link>
                        </h3>

                        <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                          <span className="text-base font-extrabold tabular-nums text-accent sm:text-lg">
                            {formatVnd(show.wagePerPerson)}
                          </span>
                          <span className="text-[11px] text-ink-secondary">/ người</span>
                          {show.allowanceNote ? (
                            <span className="text-[11px] font-medium text-ink-secondary">
                              · {show.allowanceNote}
                            </span>
                          ) : null}
                        </div>
                      </div>
                    </div>

                    {/* Metadata rows */}
                    <div className="space-y-1.5 border-t border-line pt-3 text-xs text-ink-secondary">
                      <p className="flex items-center gap-2">
                        <Users className="h-3.5 w-3.5 shrink-0 text-accent" />
                        <span className="tabular-nums font-medium text-ink">
                          {show.requiredMale > 0
                            ? `Nam: còn ${remainMale}/${show.requiredMale}`
                            : ""}
                          {show.requiredMale > 0 && show.requiredFemale > 0 ? " · " : ""}
                          {show.requiredFemale > 0
                            ? `Nữ: còn ${remainFemale}/${show.requiredFemale}`
                            : ""}
                        </span>
                      </p>
                      <p className="flex items-center gap-2">
                        <MapPin className="h-3.5 w-3.5 shrink-0 text-accent" />
                        <span className="line-clamp-1">
                          {show.address}, {show.district}
                        </span>
                      </p>
                      <p className="flex items-center gap-2">
                        <Shirt className="h-3.5 w-3.5 shrink-0 text-accent" />
                        <span className="line-clamp-1">{show.dressCode}</span>
                      </p>
                      <p className="flex items-center gap-2">
                        <CalendarClock className="h-3.5 w-3.5 shrink-0 text-accent" />
                        <span className="tabular-nums">
                          Có mặt: <strong className="text-ink">{formatVietnamDateTime(show.gatherAt)}</strong>
                        </span>
                      </p>
                      {show.allowanceNote ? (
                        <p className="hidden items-center gap-2 sm:flex">
                          <Wallet className="h-3.5 w-3.5 shrink-0 text-accent" />
                          <span>Phụ cấp: {show.allowanceNote}</span>
                        </p>
                      ) : null}
                    </div>

                    {show.notes ? (
                      <p className="rounded-xl border border-line bg-paper px-3 py-2 text-xs text-ink-secondary">
                        {show.notes}
                      </p>
                    ) : null}
                  </div>

                  {/* Action footer */}
                  <div className="flex items-center gap-2 pt-1">
                    {alreadyApplied ? (
                      <div className="flex w-full items-center justify-between rounded-full bg-accent-soft px-4 py-2.5 text-xs font-semibold text-ink">
                        <span className="inline-flex items-center gap-1.5">
                          <CheckCircle2 className="h-4 w-4 text-accent" />
                          {show.myRegistrationStatus === "APPROVED"
                            ? "Đã được duyệt"
                            : show.myRegistrationStatus === "WAITLIST"
                              ? "Danh sách dự bị"
                              : "Đang chờ duyệt"}
                        </span>
                        <Link href="/staff/schedule" className="text-accent underline">
                          Xem lịch
                        </Link>
                      </div>
                    ) : show.status !== "OPEN" ? (
                      <Button type="button" variant="outline" className="w-full" disabled>
                        Show đã đủ người
                      </Button>
                    ) : !genderMatches ? (
                      <Button type="button" variant="outline" className="w-full" disabled>
                        Chỉ tuyển đội hình {show.requiredMale > 0 ? "Nam" : "Nữ"}
                      </Button>
                    ) : (
                      <>
                        <Button
                          type="button"
                          className="flex-1"
                          disabled={isPending && busyId === show.id}
                          onClick={() => handleRegister(show.id)}
                        >
                          {isPending && busyId === show.id
                            ? "Đang đăng ký..."
                            : show.myRegistrationStatus === "CANCELLED"
                              ? "Đăng ký lại"
                              : "Đăng ký ngay"}
                          <ArrowRight className="h-4 w-4" />
                        </Button>
                        <Link
                          href={`/shows/${show.id}`}
                          className="inline-flex h-11 shrink-0 items-center justify-center rounded-full border border-line-strong bg-surface px-4 text-xs font-semibold text-ink transition-colors hover:bg-accent-soft/60"
                        >
                          Chi tiết
                        </Link>
                      </>
                    )}
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
