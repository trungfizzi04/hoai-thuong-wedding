"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  BellRing,
  CheckCircle2,
  Clock,
  Copy,
  CopyPlus,
  Edit3,
  FileText,
  Printer,
  Shirt,
  Sparkles,
  UserCheck,
  Users,
  XCircle,
} from "lucide-react";
import { AoDaiHandoffPanel } from "@/components/admin/ao-dai-handoff-panel";
import { PhotoLightbox } from "@/components/staff/photo-lightbox";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { useToast } from "@/components/ui/toast";
import { cn, formatVietnamDateTime, formatVnd } from "@/lib/utils";
import { AO_DAI_SIZES } from "@/lib/validations/auth";
import { markAttendanceAction } from "@/server/actions/admin-operations";
import { generateShowContractAction } from "@/server/actions/admin-reports";
import { reviewRegistrationAction } from "@/server/actions/admin-review";
import type { ScheduleConflictItem, SizeBreakdown } from "@/server/dal/show-detail";
import type { AttendanceStatus, ShowAoDaiHandoff } from "@/server/db/schema";

export interface ShowApplicantItem {
  registrationId: string;
  status: "PENDING" | "APPROVED" | "WAITLIST" | "REJECTED" | "CANCELLED" | "NO_SHOW";
  attendanceStatus: AttendanceStatus;
  isConfirmed: boolean;
  cancelReason: string | null;
  createdAt: string;
  conflicts: ScheduleConflictItem[];
  user: {
    id: string;
    zaloName: string | null;
    zaloAvatarUrl: string | null;
    status: "INVITED" | "PENDING_APPROVAL" | "ACTIVE" | "SUSPENDED";
  };
  profile: {
    fullName: string;
    contactPhone: string;
    gender: "MALE" | "FEMALE";
    heightCm: number;
    weightKg: number | null;
    aoDaiSize: (typeof AO_DAI_SIZES)[number];
    photoCount: number;
    reputationScore: number;
    noShowCount: number;
    identityReviewRequired?: boolean;
  } | null;
}

export interface ShowReviewPanelProps {
  show: {
    id: string;
    title: string;
    gatherAt: string;
    endAt: string;
    address: string;
    district: string;
    requiredMale: number;
    requiredFemale: number;
    wagePerPerson: number;
    dressCode: string;
    status: string;
    zaloGroupUrl: string | null;
    aoDaiHandoff: ShowAoDaiHandoff;
  };
  summary: {
    approvedMale: number;
    approvedFemale: number;
    unconfirmedApprovedCount: number;
    waitlistMale: number;
    waitlistFemale: number;
    maleSizes: SizeBreakdown;
    femaleSizes: SizeBreakdown;
  };
  applicants: ShowApplicantItem[];
}

const FILTER_TABS = [
  { key: "ALL", label: "Tất cả" },
  { key: "PENDING", label: "Chờ duyệt" },
  { key: "APPROVED", label: "Đã duyệt" },
  { key: "WAITLIST", label: "Dự bị" },
  { key: "UNCONFIRMED", label: "Chưa Confirm" },
  { key: "OTHER", label: "Hủy / Từ chối" },
] as const;

const GENDER_TABS = [
  { key: "ALL", label: "Cả 2 đội" },
  { key: "MALE", label: "Đội Nam" },
  { key: "FEMALE", label: "Đội Nữ" },
] as const;

function formatSizeLine(sizes: SizeBreakdown): string {
  const parts = AO_DAI_SIZES.filter((s) => sizes[s] > 0).map((s) => `${s}: ${sizes[s]}`);
  return parts.length > 0 ? parts.join(" · ") : "Chưa có";
}

export function ShowReviewPanel({ show, summary, applicants }: ShowReviewPanelProps) {
  const router = useRouter();
  const toast = useToast();
  const [filter, setFilter] = useState<(typeof FILTER_TABS)[number]["key"]>("ALL");
  const [genderFilter, setGenderFilter] = useState<(typeof GENDER_TABS)[number]["key"]>("ALL");
  const [verifiedMap, setVerifiedMap] = useState<Record<string, boolean>>({});
  const [copiedApproved, setCopiedApproved] = useState(false);
  const [copiedReminder, setCopiedReminder] = useState(false);
  const [contractLinks, setContractLinks] = useState<{ docUrl?: string; pdfUrl?: string } | null>(
    null,
  );
  const [generatingContract, setGeneratingContract] = useState(false);

  async function handleGenerateContract() {
    setGeneratingContract(true);
    try {
      const res = await generateShowContractAction(show.id);
      if (!res.ok) {
        toast.error(res.error || "Không tạo được hợp đồng Google Docs.");
        return;
      }
      setContractLinks({ docUrl: res.docUrl, pdfUrl: res.pdfUrl });
      toast.success(res.message || "Đã tạo hợp đồng Google Docs thành công!");
    } finally {
      setGeneratingContract(false);
    }
  }
  const [lightbox, setLightbox] = useState<{ staffId: string; index: number; count: number } | null>(
    null,
  );
  const [busyRegId, setBusyRegId] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const needMale = summary.approvedMale < show.requiredMale;
  const needFemale = summary.approvedFemale < show.requiredFemale;

  const waitlistSuggestions = applicants
    .filter((a) => {
      if (a.status !== "WAITLIST" || !a.profile) return false;
      if (a.profile.gender === "MALE" && needMale) return true;
      if (a.profile.gender === "FEMALE" && needFemale) return true;
      return false;
    })
    .sort((a, b) => {
      const aConflict = a.conflicts.length > 0 ? 1 : 0;
      const bConflict = b.conflicts.length > 0 ? 1 : 0;
      if (aConflict !== bConflict) return aConflict - bConflict;
      const aNoShow = a.profile?.noShowCount ?? 0;
      const bNoShow = b.profile?.noShowCount ?? 0;
      if (aNoShow !== bNoShow) return aNoShow - bNoShow;
      return (b.profile?.reputationScore ?? 0) - (a.profile?.reputationScore ?? 0);
    })
    .slice(0, 4);

  const approvedCandidates = applicants
    .filter((a) => a.status === "APPROVED" && a.profile)
    .map((a) => ({
      userId: a.user.id,
      fullName: a.profile!.fullName,
      gender: a.profile!.gender,
    }));

  function handleMarkAttendance(registrationId: string, nextStatus: AttendanceStatus) {
    setBusyRegId(registrationId);
    startTransition(async () => {
      const res = await markAttendanceAction({
        showId: show.id,
        registrationId,
        attendanceStatus: nextStatus,
      });
      setBusyRegId(null);
      if (!res.ok) {
        toast.error(res.error || "Chấm công thất bại.");
        return;
      }
      toast.success(res.message || "Đã cập nhật điểm danh.");
      router.refresh();
    });
  }

  async function handleCopyConfirmReminder() {
    const unconfirmed = applicants.filter((a) => a.status === "APPROVED" && !a.isConfirmed);
    if (unconfirmed.length === 0) {
      toast.info("Tất cả nhân sự đã bấm Confirm rồi!");
      return;
    }

    const origin = typeof window !== "undefined" ? window.location.origin : "";
    const lines: string[] = [
      `⏰ NHẮC XÁC NHẬN (CONFIRM) ĐI SHOW — ${show.title.toUpperCase()}`,
      `📅 Giờ có mặt: ${formatVietnamDateTime(show.gatherAt)}`,
      `📍 Địa chỉ: ${show.address}, ${show.district}`,
      "",
      `Các bạn sau vui lòng vào web bấm nút "Xác nhận đi show" sớm giúp Admin nhé (${unconfirmed.length} bạn chưa Confirm):`,
      ...unconfirmed.map((u, idx) => {
        const name = u.profile?.fullName || u.user.zaloName || "Nhân sự";
        const phone = u.profile?.contactPhone ? ` (${u.profile.contactPhone})` : "";
        return `${idx + 1}. ${name}${phone}`;
      }),
      "",
      `👉 Bấm xác nhận nhanh tại: ${origin}/staff/schedule`,
    ];

    await navigator.clipboard.writeText(lines.join("\n"));
    setCopiedReminder(true);
    toast.success("Đã copy tin nhắn nhắc Confirm gửi group Zalo.");
    window.setTimeout(() => setCopiedReminder(false), 2500);
  }

  const filtered = applicants.filter((a) => {
    if (genderFilter !== "ALL" && a.profile?.gender !== genderFilter) return false;
    if (filter === "ALL") return true;
    if (filter === "UNCONFIRMED") return a.status === "APPROVED" && !a.isConfirmed;
    if (filter === "OTHER")
      return a.status === "CANCELLED" || a.status === "REJECTED" || a.status === "NO_SHOW";
    return a.status === filter;
  });

  const needsWaitlistPromotion =
    show.status === "FULL" &&
    ((summary.approvedMale < show.requiredMale && summary.waitlistMale > 0) ||
      (summary.approvedFemale < show.requiredFemale && summary.waitlistFemale > 0));

  function handleReview(
    registrationId: string,
    nextStatus: "APPROVED" | "WAITLIST" | "REJECTED",
    verifyIdentity?: boolean,
  ) {
    setBusyRegId(registrationId);
    startTransition(async () => {
      const res = await reviewRegistrationAction({
        showId: show.id,
        registrationId,
        nextStatus,
        verifyIdentity,
      });
      setBusyRegId(null);
      if (!res.ok) {
        toast.error(res.error || "Thao tác thất bại.");
        return;
      }
      toast.success(res.message || "Đã cập nhật trạng thái.");
      router.refresh();
    });
  }

  async function handleExportApprovedList() {
    const approved = applicants.filter((a) => a.status === "APPROVED");
    const males = approved.filter((a) => a.profile?.gender === "MALE");
    const females = approved.filter((a) => a.profile?.gender === "FEMALE");

    const formatPerson = (item: ShowApplicantItem, idx: number) => {
      const name = item.profile?.fullName || item.user.zaloName || "Nhân sự";
      const phone = item.profile?.contactPhone || "—";
      const size = item.profile?.aoDaiSize || "—";
      const confirmIcon = item.isConfirmed ? "✅ Đã confirm" : "⏳ Chưa confirm";
      return `${idx + 1}. ${name} - ${phone} - Size ${size} (${confirmIcon})`;
    };

    const lines = [
      `🌸 DANH SÁCH ĐỘI HÌNH BƯNG QUẢ — ${show.title}`,
      `⏰ Có mặt: ${formatVietnamDateTime(show.gatherAt)}`,
      `📍 Địa chỉ: ${show.address}, ${show.district}`,
      `👘 Trang phục: ${show.dressCode}`,
      `💰 Cát-xê: ${formatVnd(show.wagePerPerson)}/người`,
      ``,
    ];

    if (show.requiredMale > 0 || males.length > 0) {
      lines.push(`👔 ĐỘI HÌNH NAM (${males.length}/${show.requiredMale}):`);
      if (males.length === 0) lines.push("  (Chưa có)");
      else males.forEach((m, i) => lines.push(formatPerson(m, i)));
      lines.push(`→ Tổng Size Nam: ${formatSizeLine(summary.maleSizes)}`);
      lines.push("");
    }

    if (show.requiredFemale > 0 || females.length > 0) {
      lines.push(`👗 ĐỘI HÌNH NỮ (${females.length}/${show.requiredFemale}):`);
      if (females.length === 0) lines.push("  (Chưa có)");
      else females.forEach((f, i) => lines.push(formatPerson(f, i)));
      lines.push(`→ Tổng Size Nữ: ${formatSizeLine(summary.femaleSizes)}`);
      lines.push("");
    }

    lines.push("Các bạn nhớ có mặt đúng giờ và bấm xác nhận đi show trên web nhé!");

    await navigator.clipboard.writeText(lines.join("\n"));
    setCopiedApproved(true);
    toast.success("Đã sao chép danh sách đã duyệt gửi Zalo.");
    window.setTimeout(() => setCopiedApproved(false), 2500);
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_340px] lg:items-start">
      {/* Left Column: Show Title + Quick Filters + Applicants List */}
      <div className="min-w-0 space-y-5">
        <div className="space-y-2 border-b border-line pb-5">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant={show.status === "OPEN" ? "sage" : "blush"}>{show.status}</Badge>
            <Badge variant="neutral">{show.district}</Badge>
            {summary.unconfirmedApprovedCount > 0 ? (
              <Badge variant="warning">{summary.unconfirmedApprovedCount} bạn chưa Confirm</Badge>
            ) : null}
          </div>
          <h1 className="font-display text-3xl font-semibold leading-tight text-ink">{show.title}</h1>
          <p className="text-sm text-ink-secondary">
            Có mặt: <strong className="text-ink tabular-nums">{formatVietnamDateTime(show.gatherAt)}</strong> ·{" "}
            {show.address}
          </p>
        </div>

        {needsWaitlistPromotion ? (
          <div className="flex items-start gap-2.5 rounded-xl border border-amber-300 bg-amber-50 p-3.5 text-xs text-amber-900 dark:border-amber-500/40 dark:bg-amber-500/10 dark:text-amber-200">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>
              <strong>Có chỗ trống — Chờ đôn Dự bị:</strong> Show đang giữ trạng thái đóng công khai để
              ưu tiên hàng đợi Dự bị. Hãy đôn ứng viên bên dưới hoặc mở tab <strong>Dự bị</strong>!
            </span>
          </div>
        ) : null}

        {waitlistSuggestions.length > 0 ? (
          <div className="space-y-2.5 rounded-2xl border border-line-strong bg-accent-soft/45 p-4">
            <p className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-accent">
              <Sparkles className="h-3.5 w-3.5" />
              Gợi ý đôn nhanh từ Dự bị (ưu tiên uy tín cao)
            </p>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {waitlistSuggestions.map((w) => {
                const isBusy = isPending && busyRegId === w.registrationId;
                return (
                  <div
                    key={w.registrationId}
                    className="flex items-center justify-between gap-2 rounded-xl border border-line bg-surface px-3 py-2.5"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-xs font-bold text-ink">
                        {w.profile?.fullName || w.user.zaloName}
                      </p>
                      <p className="text-[11px] text-ink-secondary">
                        {w.profile?.gender === "MALE" ? "Nam" : "Nữ"} · Size {w.profile?.aoDaiSize} ·
                        Uy tín <strong>{w.profile?.reputationScore}</strong>
                      </p>
                      {w.conflicts.length > 0 ? (
                        <p className="mt-0.5 text-[10px] font-semibold text-rose-700 dark:text-rose-300">
                          ⚠ Trùng/sát lịch (&lt; 90p)
                        </p>
                      ) : null}
                    </div>
                    <Button
                      type="button"
                      size="sm"
                      variant="primary"
                      disabled={isBusy}
                      onClick={() =>
                        handleReview(
                          w.registrationId,
                          "APPROVED",
                          w.user.status === "PENDING_APPROVAL",
                        )
                      }
                    >
                      {isBusy ? "..." : "Đôn ngay"}
                    </Button>
                  </div>
                );
              })}
            </div>
          </div>
        ) : null}

        {/* Gender + Status Filter Bars */}
        <div className="space-y-2.5">
          <div className="flex flex-wrap items-center gap-2">
            {GENDER_TABS.map((g) => (
              <button
                key={g.key}
                type="button"
                onClick={() => setGenderFilter(g.key)}
                className={
                  genderFilter === g.key
                    ? "min-h-9 rounded-full bg-ink px-3.5 text-xs font-semibold text-paper"
                    : "min-h-9 rounded-full border border-line bg-surface px-3.5 text-xs font-semibold text-ink hover:bg-sage-soft"
                }
              >
                {g.label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap gap-1.5">
            {FILTER_TABS.map((tab) => (
              <button
                key={tab.key}
                type="button"
                onClick={() => setFilter(tab.key)}
                className={
                  filter === tab.key
                    ? "rounded-full border border-line-strong bg-accent-soft px-3 py-1.5 text-xs font-semibold text-accent"
                    : "rounded-full border border-line bg-surface px-3 py-1.5 text-xs font-medium text-ink-secondary hover:bg-accent-soft/60 hover:text-ink"
                }
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {/* Applicants List */}
        <div className="space-y-3">
          {filtered.length === 0 ? (
            <Card>
              <CardContent className="p-8 text-center text-sm text-ink-secondary">
                Không có ứng viên nào trong mục này.
              </CardContent>
            </Card>
          ) : (
            filtered.map((item) => {
              const isNewUnverified = item.user.status === "PENDING_APPROVAL";
              const isTicked = Boolean(verifiedMap[item.registrationId]);
              const isBusy = isPending && busyRegId === item.registrationId;

              return (
                <Card key={item.registrationId}>
                  <CardContent className="space-y-4 p-5">
                    <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
                      <div className="flex items-start gap-3">
                        {item.user.zaloAvatarUrl ? (
                          /* eslint-disable-next-line @next/next/no-img-element */
                          <img
                            src={item.user.zaloAvatarUrl}
                            alt={item.profile?.fullName || "Avatar"}
                            className="h-11 w-11 rounded-full border border-line object-cover"
                          />
                        ) : (
                          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-sage text-xs font-bold text-ink">
                            {(item.profile?.fullName || "NV").slice(0, 2).toUpperCase()}
                          </div>
                        )}

                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <p className="text-sm font-bold text-ink">
                              {item.profile?.fullName || item.user.zaloName || "(Chưa có tên)"}
                            </p>
                            {item.status === "APPROVED" ? (
                              <Badge variant="sage">Đã duyệt</Badge>
                            ) : item.status === "PENDING" ? (
                              <Badge variant="warning">Chờ duyệt</Badge>
                            ) : item.status === "WAITLIST" ? (
                              <Badge variant="blush">Dự bị</Badge>
                            ) : (
                              <Badge variant="neutral">{item.status}</Badge>
                            )}

                            {item.status === "APPROVED" ? (
                              item.isConfirmed ? (
                                <Badge variant="sage" className="gap-1">
                                  <CheckCircle2 className="h-3 w-3" /> Đã Confirm
                                </Badge>
                              ) : (
                                <Badge variant="warning" className="gap-1">
                                  <Clock className="h-3 w-3" /> Chưa Confirm
                                </Badge>
                              )
                            ) : null}

                            {isNewUnverified ? (
                              <Badge variant="danger">Nhân sự mới chờ xác minh</Badge>
                            ) : null}
                            {item.profile?.identityReviewRequired ? (
                              <Badge variant="warning">Cần xem lại định danh</Badge>
                            ) : null}
                            {item.profile && item.profile.noShowCount > 0 ? (
                              <Badge variant="danger" className="gap-1">
                                <AlertTriangle className="h-3 w-3" />
                                Từng bỏ show ({item.profile.noShowCount} lần)
                              </Badge>
                            ) : null}
                            {item.conflicts.length > 0 ? (
                              <Badge variant="danger" className="gap-1">
                                <AlertTriangle className="h-3 w-3" />
                                Trùng/sát lịch (&lt; 90p)
                              </Badge>
                            ) : null}
                          </div>

                          <p className="text-xs text-ink-secondary">
                            SĐT: <strong className="tabular-nums">{item.profile?.contactPhone || "—"}</strong>
                            {item.user.zaloName ? ` · Zalo: ${item.user.zaloName}` : ""}
                          </p>

                          {item.profile ? (
                            <p className="text-xs text-ink-secondary">
                              {item.profile.gender === "MALE" ? "Nam" : "Nữ"} · Cao{" "}
                              <strong className="tabular-nums">{item.profile.heightCm} cm</strong>
                              {item.profile.weightKg ? ` · Nặng ${item.profile.weightKg} kg` : ""} · Áo dài
                              size <strong>{item.profile.aoDaiSize}</strong> · Uy tín{" "}
                              <strong className="tabular-nums">{item.profile.reputationScore}</strong>
                            </p>
                          ) : null}

                          {item.cancelReason ? (
                            <p className="text-xs italic text-rose-700 dark:text-rose-300">
                              Lý do hủy: {item.cancelReason}
                            </p>
                          ) : null}

                          {item.conflicts.length > 0 ? (
                            <div className="mt-1.5 space-y-1 rounded-xl border border-rose-300 bg-rose-50 px-3 py-2 text-xs text-rose-900 dark:border-rose-500/40 dark:bg-rose-500/10 dark:text-rose-200">
                              <p className="font-semibold">
                                Cảnh báo: Ứng viên đã được duyệt show khác trùng/sát giờ (&lt; 90 phút):
                              </p>
                              {item.conflicts.map((c) => (
                                <p key={c.showId} className="flex flex-wrap items-center gap-1.5">
                                  <span>•</span>
                                  <Link
                                    href={`/admin/shows/${c.showId}`}
                                    className="font-semibold underline underline-offset-2"
                                  >
                                    {c.title}
                                  </Link>
                                  <span className="tabular-nums opacity-85">
                                    ({formatVietnamDateTime(c.gatherAt)})
                                  </span>
                                </p>
                              ))}
                            </div>
                          ) : null}
                        </div>
                      </div>

                      {/* Action buttons */}
                      <div className="flex flex-wrap gap-2">
                        {item.status !== "APPROVED" ? (
                          <Button
                            type="button"
                            size="sm"
                            variant="primary"
                            disabled={isBusy || (isNewUnverified && !isTicked)}
                            onClick={() => handleReview(item.registrationId, "APPROVED", isTicked)}
                          >
                            <UserCheck className="h-3.5 w-3.5" />
                            {isBusy
                              ? "Đang xử lý..."
                              : isNewUnverified
                                ? "Xác minh & Duyệt"
                                : "Duyệt"}
                          </Button>
                        ) : null}

                        {item.status !== "WAITLIST" ? (
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            disabled={isBusy}
                            onClick={() => handleReview(item.registrationId, "WAITLIST")}
                          >
                            {item.status === "APPROVED" ? "Hạ xuống Dự bị" : "Đưa vào Dự bị"}
                          </Button>
                        ) : null}

                        {item.status !== "REJECTED" ? (
                          <Button
                            type="button"
                            size="sm"
                            variant="ghost"
                            disabled={isBusy}
                            onClick={() => handleReview(item.registrationId, "REJECTED")}
                          >
                            <XCircle className="h-3.5 w-3.5" />
                            Từ chối
                          </Button>
                        ) : null}
                      </div>
                    </div>

                    {/* Mandatory identity verification block for PENDING_APPROVAL staff */}
                    {isNewUnverified && item.status !== "APPROVED" ? (
                      <label className="flex items-start gap-2.5 rounded-xl border border-amber-300 bg-amber-50 p-3 text-xs text-amber-950 dark:border-amber-500/40 dark:bg-amber-500/10 dark:text-amber-200">
                        <input
                          type="checkbox"
                          checked={isTicked}
                          onChange={(e) =>
                            setVerifiedMap((prev) => ({
                              ...prev,
                              [item.registrationId]: e.target.checked,
                            }))
                          }
                          className="mt-0.5 h-4 w-4 accent-ink"
                        />
                        <span>
                          <strong>Đã xác minh danh tính nhân sự mới</strong> (đã đối chiếu Tên Zalo{" "}
                          <em>{item.user.zaloName || "—"}</em> + SĐT{" "}
                          <em>{item.profile?.contactPhone || "—"}</em> + ảnh cá nhân bên dưới khớp
                          người thật).
                        </span>
                      </label>
                    ) : null}

                    {/* 1-tap Attendance Controls (Admin-internal reputation scoring) */}
                    {item.status === "APPROVED" || item.status === "NO_SHOW" ? (
                      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-line bg-paper px-3 py-2.5">
                        <span className="text-[11px] font-semibold uppercase tracking-wider text-ink-secondary">
                          Điểm danh nội bộ (Uy tín ẩn với nhân sự):
                        </span>
                        <div className="flex flex-wrap gap-1.5">
                          {(
                            [
                              { key: "ON_TIME", label: "Đúng giờ (+5)" },
                              { key: "LATE", label: "Đi trễ (-5)" },
                              { key: "NO_SHOW", label: "Bỏ show (-20)" },
                            ] as const
                          ).map((opt) => {
                            const active = item.attendanceStatus === opt.key;
                            return (
                              <button
                                key={opt.key}
                                type="button"
                                disabled={isBusy}
                                onClick={() =>
                                  handleMarkAttendance(
                                    item.registrationId,
                                    active ? "NONE" : opt.key,
                                  )
                                }
                                className={cn(
                                  "min-h-8 rounded-full px-3 text-[11px] font-semibold transition-colors disabled:opacity-50",
                                  active
                                    ? opt.key === "NO_SHOW"
                                      ? "bg-danger text-white"
                                      : opt.key === "LATE"
                                        ? "bg-amber-600 text-white"
                                        : "bg-emerald-600 text-white"
                                    : "border border-line bg-surface text-ink hover:bg-accent-soft/60",
                                )}
                              >
                                {opt.label}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    ) : null}

                    {/* Personal Photos (up to 4) */}
                    {item.profile && item.profile.photoCount > 0 ? (
                      <div className="flex flex-wrap gap-2 border-t border-line/60 pt-3">
                        {Array.from({ length: item.profile.photoCount }).map((_, idx) => (
                          <button
                            key={idx}
                            type="button"
                            onClick={() =>
                              setLightbox({
                                staffId: item.user.id,
                                index: idx,
                                count: item.profile?.photoCount ?? 1,
                              })
                            }
                            className="h-20 w-16 overflow-hidden rounded-lg border border-line bg-paper transition-transform hover:scale-105"
                          >
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                              src={`/api/photos/${item.user.id}?index=${idx}&size=thumb`}
                              alt={`Ảnh ${idx + 1}`}
                              className="h-full w-full object-cover"
                            />
                          </button>
                        ))}
                      </div>
                    ) : null}
                  </CardContent>
                </Card>
              );
            })
          )}
        </div>

        {/* Ao Dai Handoff Panel (Combined vs Split Male/Female + Return Proof Photo) */}
        <AoDaiHandoffPanel
          showId={show.id}
          initialHandoff={show.aoDaiHandoff}
          candidates={approvedCandidates}
        />
      </div>

      {/* Right Sticky Column: Progress, Size Table & Quick Actions */}
      <aside className="space-y-4 lg:sticky lg:top-8">
        <div className="space-y-2.5 rounded-2xl border border-line bg-surface p-5 shadow-[0_8px_24px_rgba(236,93,136,0.06)] dark:shadow-none">
          <p className="text-[11px] font-medium uppercase tracking-widest text-ink-secondary">
            Thao tác nhanh
          </p>
          <Button
            type="button"
            className="w-full"
            variant="primary"
            onClick={() => void handleExportApprovedList()}
          >
            <Copy className="h-4 w-4" />
            {copiedApproved ? "Đã copy danh sách Zalo!" : "Xuất danh sách đã duyệt"}
          </Button>
          {summary.unconfirmedApprovedCount > 0 ? (
            <Button
              type="button"
              className="w-full"
              variant="secondary"
              onClick={() => void handleCopyConfirmReminder()}
            >
              <BellRing className="h-4 w-4" />
              {copiedReminder
                ? "Đã copy tin nhắc Confirm!"
                : `Nhắc Confirm Zalo (${summary.unconfirmedApprovedCount})`}
            </Button>
          ) : null}
          <Link
            href={`/admin/shows/${show.id}/edit`}
            className="inline-flex h-10 w-full items-center justify-center gap-1.5 rounded-full border border-line-strong bg-surface px-3 text-xs font-semibold text-ink hover:bg-accent-soft/60"
          >
            <Edit3 className="h-3.5 w-3.5" />
            Sửa thông tin Show
          </Link>
          <Link
            href={`/admin/shows/new?duplicate=${show.id}`}
            className="inline-flex h-10 w-full items-center justify-center gap-1.5 rounded-full border border-line bg-paper px-3 text-xs font-semibold text-ink hover:bg-accent-soft/60"
          >
            <CopyPlus className="h-3.5 w-3.5 text-accent" />
            Nhân bản Show này
          </Link>

          <div className="space-y-2 border-t border-line pt-2.5">
            <Button
              type="button"
              size="sm"
              variant="outline"
              className="w-full"
              disabled={generatingContract}
              onClick={() => void handleGenerateContract()}
            >
              <FileText className="h-3.5 w-3.5 text-accent" />
              {generatingContract ? "Đang tạo Google Docs..." : "Tạo Hợp Đồng (Google Docs)"}
            </Button>
            <a
              href={`/api/admin/shows/${show.id}/contract-preview`}
              target="_blank"
              rel="noreferrer"
              className="inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-full border border-line bg-paper px-3 text-xs font-medium text-ink-secondary hover:bg-accent-soft/60 hover:text-ink"
            >
              <Printer className="h-3.5 w-3.5" />
              Xem &amp; In Hợp Đồng (PDF)
            </a>
            {contractLinks?.docUrl ? (
              <div className="flex flex-wrap gap-2 rounded-xl bg-accent-soft/60 p-2.5 text-xs">
                <a
                  href={contractLinks.docUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="font-semibold text-accent underline"
                >
                  Mở Google Docs →
                </a>
                {contractLinks.pdfUrl ? (
                  <a
                    href={contractLinks.pdfUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="font-semibold text-ink underline"
                  >
                    Tải PDF
                  </a>
                ) : null}
              </div>
            ) : null}
          </div>
        </div>

        <div className="rounded-2xl border border-line bg-surface p-5 shadow-[0_8px_24px_rgba(236,93,136,0.06)] dark:shadow-none">
          <p className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-ink">
            <Users className="h-4 w-4 text-accent" /> Tiến độ đội hình (Đã duyệt)
          </p>
          <div className="mt-3 grid grid-cols-2 gap-3">
            <div className="rounded-xl border border-line bg-paper p-3">
              <p className="text-xs text-ink-secondary">Đội hình Nam</p>
              <p className="mt-0.5 text-2xl font-extrabold tabular-nums text-ink">
                {summary.approvedMale}
                <span className="text-sm font-medium text-ink-secondary">/{show.requiredMale}</span>
              </p>
              {show.requiredMale > 0 ? (
                <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-accent-soft">
                  <div
                    className="h-full rounded-full bg-accent transition-all"
                    style={{
                      width: `${Math.min(100, Math.round((summary.approvedMale / show.requiredMale) * 100))}%`,
                    }}
                  />
                </div>
              ) : null}
            </div>
            <div className="rounded-xl border border-line bg-paper p-3">
              <p className="text-xs text-ink-secondary">Đội hình Nữ</p>
              <p className="mt-0.5 text-2xl font-extrabold tabular-nums text-ink">
                {summary.approvedFemale}
                <span className="text-sm font-medium text-ink-secondary">/{show.requiredFemale}</span>
              </p>
              {show.requiredFemale > 0 ? (
                <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-accent-soft">
                  <div
                    className="h-full rounded-full bg-accent transition-all"
                    style={{
                      width: `${Math.min(100, Math.round((summary.approvedFemale / show.requiredFemale) * 100))}%`,
                    }}
                  />
                </div>
              ) : null}
            </div>
          </div>
        </div>

        <div className="rounded-2xl border border-line bg-surface p-5 shadow-[0_8px_24px_rgba(236,93,136,0.06)] dark:shadow-none">
          <p className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-ink">
            <Shirt className="h-4 w-4" /> Bảng Size áo dài (Đã duyệt)
          </p>
          <div className="mt-3 overflow-x-auto">
            <table className="w-full text-center text-xs tabular-nums">
              <thead>
                <tr className="border-b border-line text-ink-secondary">
                  <th className="py-1 text-left font-semibold">Đội</th>
                  {AO_DAI_SIZES.map((s) => (
                    <th key={s} className="px-1 py-1 font-semibold">
                      {s}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-line/60">
                <tr>
                  <td className="py-1.5 text-left font-bold text-ink">Nam</td>
                  {AO_DAI_SIZES.map((s) => (
                    <td
                      key={s}
                      className={
                        summary.maleSizes[s] > 0
                          ? "px-1 py-1.5 font-extrabold text-ink"
                          : "px-1 py-1.5 text-ink-secondary/40"
                      }
                    >
                      {summary.maleSizes[s]}
                    </td>
                  ))}
                </tr>
                <tr>
                  <td className="py-1.5 text-left font-bold text-ink">Nữ</td>
                  {AO_DAI_SIZES.map((s) => (
                    <td
                      key={s}
                      className={
                        summary.femaleSizes[s] > 0
                          ? "px-1 py-1.5 font-extrabold text-ink"
                          : "px-1 py-1.5 text-ink-secondary/40"
                      }
                    >
                      {summary.femaleSizes[s]}
                    </td>
                  ))}
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </aside>

      {lightbox ? (
        <PhotoLightbox
          count={lightbox.count}
          index={lightbox.index}
          srcFor={(i) => `/api/photos/${lightbox.staffId}?index=${i}&size=full`}
          onIndexChange={(next) => setLightbox((cur) => (cur ? { ...cur, index: next } : null))}
          onClose={() => setLightbox(null)}
        />
      ) : null}
    </div>
  );
}
