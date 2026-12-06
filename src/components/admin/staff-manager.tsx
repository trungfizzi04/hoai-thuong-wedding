"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  CheckCircle2,
  Copy,
  Link2,
  Lock,
  RefreshCcw,
  Search,
  Unlock,
  UserPlus,
  X,
} from "lucide-react";
import { PhotoLightbox } from "@/components/staff/photo-lightbox";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useConfirm } from "@/components/ui/modal";
import { useToast } from "@/components/ui/toast";
import {
  clearIdentityReviewAction,
  createInvitedStaffAction,
  regenerateInviteLinkAction,
  resetStaffZaloLinkAction,
  toggleSuspendStaffAction,
  verifyStaffAction,
} from "@/server/actions/admin-staff";

export interface AdminStaffListItem {
  id: string;
  loginPhone: string | null;
  zaloName: string | null;
  zaloAvatarUrl: string | null;
  status: "INVITED" | "PENDING_APPROVAL" | "ACTIVE" | "SUSPENDED";
  suspendedPhoneMatch?: boolean;
  createdAt: string;
  profile: {
    fullName: string;
    contactPhone: string;
    gender: "MALE" | "FEMALE";
    heightCm: number;
    weightKg: number | null;
    aoDaiSize: string;
    photoCount: number;
    reputationScore: number;
    noShowCount?: number;
    identityReviewRequired?: boolean;
    identityReviewNote?: string | null;
  } | null;
}

const STATUS_FILTERS = [
  { key: "ALL", label: "Tất cả" },
  { key: "PENDING_APPROVAL", label: "Chờ xác minh" },
  { key: "REVIEW_NEEDED", label: "Cần xem lại" },
  { key: "ACTIVE", label: "Đang hoạt động" },
  { key: "INVITED", label: "Đã mời" },
  { key: "SUSPENDED", label: "Đã khóa" },
] as const;

export type StaffStatusFilter = (typeof STATUS_FILTERS)[number]["key"];

export function StaffManager({
  staffList,
  initialFilter = "ALL",
}: {
  staffList: AdminStaffListItem[];
  initialFilter?: StaffStatusFilter;
}) {
  const router = useRouter();
  const toast = useToast();
  const confirm = useConfirm();
  const [filter, setFilter] = useState<StaffStatusFilter>(initialFilter);
  const [query, setQuery] = useState("");
  const [showInviteForm, setShowInviteForm] = useState(false);
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [inviteBox, setInviteBox] = useState<{ url: string; message: string } | null>(null);
  const [copied, setCopied] = useState(false);
  const [lightbox, setLightbox] = useState<{ staffId: string; index: number; count: number } | null>(null);
  const [isPending, startTransition] = useTransition();

  const normalizeSearch = (v: string) =>
    v
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/đ/gi, "d")
      .toLowerCase();

  const statusCounts: Record<StaffStatusFilter, number> = {
    ALL: staffList.length,
    PENDING_APPROVAL: staffList.filter((i) => i.status === "PENDING_APPROVAL").length,
    REVIEW_NEEDED: staffList.filter((i) => i.profile?.identityReviewRequired || i.suspendedPhoneMatch).length,
    ACTIVE: staffList.filter((i) => i.status === "ACTIVE").length,
    INVITED: staffList.filter((i) => i.status === "INVITED").length,
    SUSPENDED: staffList.filter((i) => i.status === "SUSPENDED").length,
  };

  const normalizedQuery = normalizeSearch(query.trim());
  const filtered = staffList.filter((item) => {
    const matchesStatus =
      filter === "ALL"
        ? true
        : filter === "REVIEW_NEEDED"
          ? Boolean(item.profile?.identityReviewRequired || item.suspendedPhoneMatch)
          : item.status === filter;
    if (!matchesStatus) return false;
    if (!normalizedQuery) return true;
    const haystack = normalizeSearch(
      [
        item.profile?.fullName,
        item.zaloName,
        item.profile?.contactPhone,
        item.loginPhone,
        item.profile?.aoDaiSize ? `size ${item.profile.aoDaiSize}` : "",
      ]
        .filter(Boolean)
        .join(" "),
    );
    return haystack.includes(normalizedQuery);
  });

  function handleCreateInvite(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setInviteBox(null);

    startTransition(async () => {
      const res = await createInvitedStaffAction({ fullName, phone });
      if (!res.ok) {
        toast.error(res.error || "Không thể tạo nhân sự.");
        return;
      }
      setFullName("");
      setPhone("");
      if (res.inviteUrl && res.inviteMessage) {
        setInviteBox({ url: res.inviteUrl, message: res.inviteMessage });
      }
      toast.success("Đã tạo hồ sơ khung và sinh link kích hoạt 1 lần (72 giờ).");
      router.refresh();
    });
  }

  function handleRegenerate(userId: string) {
    startTransition(async () => {
      const res = await regenerateInviteLinkAction(userId);
      if (!res.ok) {
        toast.error(res.error || "Không tạo lại được link.");
        return;
      }
      if (res.inviteUrl && res.inviteMessage) {
        setInviteBox({ url: res.inviteUrl, message: res.inviteMessage });
      }
      toast.success("Đã tạo link kích hoạt mới (hiệu lực 72 giờ).");
      router.refresh();
    });
  }

  function handleVerify(userId: string) {
    startTransition(async () => {
      const res = await verifyStaffAction(userId);
      if (!res.ok) {
        toast.error(res.error || "Xác minh thất bại.");
        return;
      }
      toast.success("Đã xác minh danh tính nhân sự (ACTIVE).");
      router.refresh();
    });
  }

  function handleClearIdentityReview(userId: string) {
    startTransition(async () => {
      const res = await clearIdentityReviewAction(userId);
      if (!res.ok) {
        toast.error(res.error || "Không thể xác nhận lại hồ sơ.");
        return;
      }
      toast.success("Đã xác nhận lại thông tin định danh.");
      router.refresh();
    });
  }

  async function handleResetZaloLink(staff: AdminStaffListItem) {
    const res = await confirm({
      title: "Đặt lại liên kết Zalo?",
      description: `Hệ thống sẽ đăng xuất toàn bộ phiên hiện tại của ${staff.profile?.fullName || staff.zaloName || "nhân sự này"}, gỡ nick Zalo cũ và tạo link 72 giờ để liên kết nick Zalo mới (giữ nguyên toàn bộ lịch sử show, 4 ảnh & điểm uy tín).`,
      confirmLabel: "Đặt lại & tạo link 72h",
      destructive: true,
    });
    if (!res.confirmed) return;

    startTransition(async () => {
      const r = await resetStaffZaloLinkAction(staff.id);
      if (!r.ok) {
        toast.error(r.error || "Không thể đặt lại liên kết Zalo.");
        return;
      }
      if (r.inviteUrl && r.inviteMessage) {
        setInviteBox({ url: r.inviteUrl, message: r.inviteMessage });
      }
      toast.success("Đã gỡ Zalo cũ và tạo link liên kết mới (72 giờ). Hãy gửi cho nhân sự.");
      router.refresh();
    });
  }

  function handleToggleSuspend(userId: string, suspend: boolean) {
    startTransition(async () => {
      const res = await toggleSuspendStaffAction(userId, suspend);
      if (!res.ok) {
        toast.error(res.error || "Thao tác thất bại.");
        return;
      }
      toast.success(
        suspend
          ? "Đã khóa tài khoản và thu hồi toàn bộ phiên đăng nhập."
          : "Đã mở khóa tài khoản nhân sự.",
      );
      router.refresh();
    });
  }

  async function copyText(text: string) {
    await navigator.clipboard.writeText(text);
    setCopied(true);
    toast.success("Đã sao chép vào bộ nhớ tạm.");
    setTimeout(() => setCopied(false), 2000);
  }

  return (
    <div className="space-y-5">
      {/* Top Action Bar: Search + Collapsible Invite Button */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative flex-1 sm:max-w-md">
          <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-ink-secondary" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Tìm theo tên, SĐT hoặc size áo dài (VD: Size M)..."
            className="h-11 w-full rounded-full border border-line bg-surface pr-9 pl-10 text-base text-ink placeholder:text-ink-secondary/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/40 md:text-sm"
          />
          {query ? (
            <button
              type="button"
              onClick={() => setQuery("")}
              aria-label="Xóa tìm kiếm"
              className="absolute top-1/2 right-3 -translate-y-1/2 text-ink-secondary hover:text-ink"
            >
              <X className="h-4 w-4" />
            </button>
          ) : null}
        </div>

        <Button
          type="button"
          variant={showInviteForm ? "outline" : "primary"}
          onClick={() => setShowInviteForm((v) => !v)}
          className="shrink-0"
        >
          <UserPlus className="h-4 w-4" />
          {showInviteForm ? "Đóng form mời" : "+ Mời Nhân Sự Mới (Link 72h)"}
        </Button>
      </div>

      {/* Collapsible Create Invited Staff Card (also opens automatically when an invite link is generated) */}
      {showInviteForm || inviteBox ? (
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2 text-base">
              <UserPlus className="h-4 w-4 text-accent" />
              Tạo nhân sự khung &amp; Sinh Link kích hoạt 1 lần (72h)
            </CardTitle>
            <CardDescription>
              Nhập Tên + SĐT thật của nhân sự rồi gửi link mời vào tin nhắn Zalo cá nhân của bạn ấy
              (chống giả mạo SĐT 0đ).
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {showInviteForm ? (
              <form onSubmit={handleCreateInvite} className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div className="space-y-1">
                  <Label htmlFor="inv-name">Họ và tên</Label>
                  <Input
                    id="inv-name"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Nguyễn Minh Anh"
                    required
                  />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="inv-phone">SĐT thật (Zalo)</Label>
                  <Input
                    id="inv-phone"
                    type="tel"
                    inputMode="numeric"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="0901234567"
                    required
                  />
                </div>
                <div className="flex items-end">
                  <Button type="submit" className="w-full" disabled={isPending}>
                    {isPending ? "Đang tạo..." : "Tạo & Sinh Link mời"}
                  </Button>
                </div>
              </form>
            ) : null}

            {inviteBox ? (
              <div className="space-y-2 rounded-2xl border border-line-strong bg-accent-soft/50 p-4 text-xs text-ink">
                <div className="flex items-center justify-between gap-2">
                  <p className="font-bold">Tin nhắn mời / liên kết dán vào Zalo cá nhân:</p>
                  <button
                    type="button"
                    onClick={() => setInviteBox(null)}
                    className="text-ink-secondary hover:text-ink"
                    aria-label="Đóng hộp link"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
                <pre className="whitespace-pre-wrap rounded-xl bg-surface p-3 font-sans text-xs text-ink">
                  {inviteBox.message}
                </pre>
                <div className="flex flex-wrap gap-2">
                  <Button
                    type="button"
                    size="sm"
                    variant="primary"
                    onClick={() => void copyText(inviteBox.message)}
                  >
                    <Copy className="h-3.5 w-3.5" />
                    {copied ? "Đã copy tin nhắn!" : "Copy tin nhắn mời"}
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => void copyText(inviteBox.url)}
                  >
                    <Link2 className="h-3.5 w-3.5" />
                    Chỉ copy link
                  </Button>
                </div>
              </div>
            ) : null}
          </CardContent>
        </Card>
      ) : null}

      {/* Filter Tabs with Live Counts */}
      <div className="flex flex-wrap gap-2">
        {STATUS_FILTERS.map((tab) => (
          <button
            key={tab.key}
            type="button"
            onClick={() => setFilter(tab.key)}
            className={
              filter === tab.key
                ? "rounded-full bg-ink px-3.5 py-1.5 text-xs font-semibold text-paper"
                : "rounded-full border border-line bg-surface px-3.5 py-1.5 text-xs font-semibold text-ink hover:bg-accent-soft/60"
            }
          >
            {tab.label}{" "}
            <span className="opacity-75 tabular-nums">({statusCounts[tab.key]})</span>
          </button>
        ))}
      </div>

      {/* Staff Grid (1 col Mobile/Tablet -> 2 cols Desktop) */}
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        {filtered.length === 0 ? (
          <Card>
            <CardContent className="p-6 text-center text-sm text-ink-secondary">
              Không có nhân sự nào trong mục này.
            </CardContent>
          </Card>
        ) : (
          filtered.map((staff) => (
            <Card key={staff.id}>
              <CardContent className="space-y-4 p-5">
                <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
                  <div className="flex items-start gap-3">
                    {staff.zaloAvatarUrl ? (
                      /* eslint-disable-next-line @next/next/no-img-element */
                      <img
                        src={staff.zaloAvatarUrl}
                        alt={staff.profile?.fullName || staff.zaloName || "Avatar"}
                        className="h-11 w-11 rounded-full border border-line object-cover"
                      />
                    ) : (
                      <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-sage text-xs font-bold text-ink">
                        {(staff.profile?.fullName || staff.zaloName || "NV")
                          .slice(0, 2)
                          .toUpperCase()}
                      </div>
                    )}

                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="text-sm font-bold text-ink">
                          {staff.profile?.fullName || staff.zaloName || "(Chưa điền tên)"}
                        </p>
                        {staff.status === "ACTIVE" ? (
                          <Badge variant="sage">Đang hoạt động</Badge>
                        ) : staff.status === "PENDING_APPROVAL" ? (
                          <Badge variant="warning">Chờ xác minh</Badge>
                        ) : staff.status === "INVITED" ? (
                          <Badge variant="neutral">Đã gửi link mời</Badge>
                        ) : (
                          <Badge variant="danger">Đã khóa</Badge>
                        )}
                        {staff.profile?.identityReviewRequired ? (
                          <Badge variant="warning" className="gap-1">
                            <AlertTriangle className="h-3 w-3" />
                            Cần xem lại định danh
                          </Badge>
                        ) : null}
                        {staff.suspendedPhoneMatch ? (
                          <Badge variant="danger" className="gap-1">
                            <AlertTriangle className="h-3 w-3" />
                            Trùng SĐT tài khoản bị khóa
                          </Badge>
                        ) : null}
                        {staff.profile?.noShowCount && staff.profile.noShowCount > 0 ? (
                          <Badge variant="danger" className="gap-1">
                            <AlertTriangle className="h-3 w-3" />
                            Từng bỏ show ({staff.profile.noShowCount})
                          </Badge>
                        ) : null}
                      </div>
                      {staff.profile?.identityReviewRequired && staff.profile.identityReviewNote ? (
                        <p className="text-xs font-medium text-amber-800 dark:text-amber-200">
                          Thay đổi gần nhất: {staff.profile.identityReviewNote}
                        </p>
                      ) : null}
                      <p className="text-xs text-ink-secondary">
                        SĐT: <strong>{staff.profile?.contactPhone || staff.loginPhone || "—"}</strong>
                        {staff.zaloName ? ` · Zalo: ${staff.zaloName}` : ""}
                      </p>
                      {staff.profile ? (
                        <p className="text-xs text-ink-secondary">
                          {staff.profile.gender === "MALE" ? "Nam" : "Nữ"} · Cao{" "}
                          <strong>{staff.profile.heightCm} cm</strong>
                          {staff.profile.weightKg ? ` · Nặng ${staff.profile.weightKg} kg` : ""} ·
                          Size áo dài <strong>{staff.profile.aoDaiSize}</strong> · Uy tín{" "}
                          <strong>{staff.profile.reputationScore}</strong>
                        </p>
                      ) : (
                        <p className="text-xs italic text-ink-secondary/70">Chưa hoàn tất hồ sơ 6 trường</p>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    {staff.status === "PENDING_APPROVAL" ? (
                      <Button
                        type="button"
                        size="sm"
                        variant="secondary"
                        disabled={isPending}
                        onClick={() => handleVerify(staff.id)}
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Xác minh danh tính
                      </Button>
                    ) : null}
                    {staff.status === "ACTIVE" && staff.profile?.identityReviewRequired ? (
                      <Button
                        type="button"
                        size="sm"
                        variant="primary"
                        disabled={isPending}
                        onClick={() => handleClearIdentityReview(staff.id)}
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Xác nhận lại
                      </Button>
                    ) : null}
                    {staff.status === "INVITED" ? (
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        disabled={isPending}
                        onClick={() => handleRegenerate(staff.id)}
                      >
                        <Link2 className="h-3.5 w-3.5" />
                        Cấp lại link mời
                      </Button>
                    ) : null}
                    {staff.status === "ACTIVE" || staff.status === "PENDING_APPROVAL" ? (
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        disabled={isPending}
                        onClick={() => void handleResetZaloLink(staff)}
                      >
                        <RefreshCcw className="h-3.5 w-3.5" />
                        Đặt lại Zalo
                      </Button>
                    ) : null}
                    {staff.status !== "SUSPENDED" ? (
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        disabled={isPending}
                        onClick={() => handleToggleSuspend(staff.id, true)}
                      >
                        <Lock className="h-3.5 w-3.5" />
                        Khóa
                      </Button>
                    ) : (
                      <Button
                        type="button"
                        size="sm"
                        variant="secondary"
                        disabled={isPending}
                        onClick={() => handleToggleSuspend(staff.id, false)}
                      >
                        <Unlock className="h-3.5 w-3.5" />
                        Mở khóa
                      </Button>
                    )}
                  </div>
                </div>

                {/* Staff Personal Photos (up to 4) */}
                {staff.profile && staff.profile.photoCount > 0 ? (
                  <div className="flex flex-wrap gap-2 border-t border-line/40 pt-3">
                    {Array.from({ length: staff.profile.photoCount }).map((_, idx) => (
                      <button
                        key={idx}
                        type="button"
                        onClick={() =>
                          setLightbox({
                            staffId: staff.id,
                            index: idx,
                            count: staff.profile?.photoCount ?? 1,
                          })
                        }
                        className="h-20 w-16 overflow-hidden rounded-xl border border-line bg-paper transition-transform hover:scale-105"
                      >
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={`/api/photos/${staff.id}?index=${idx}&size=thumb`}
                          alt={`Ảnh ${idx + 1}`}
                          className="h-full w-full object-cover"
                        />
                      </button>
                    ))}
                  </div>
                ) : null}
              </CardContent>
            </Card>
          ))
        )}
      </div>

      {/* Lightbox */}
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
