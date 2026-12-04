"use client";

import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Camera, CheckCircle2, Image as ImageIcon, Shirt, Upload } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Modal } from "@/components/ui/modal";
import { useToast } from "@/components/ui/toast";
import { compressImageFile } from "@/lib/client-image";
import { cn } from "@/lib/utils";
import { updateAoDaiHandoffAction } from "@/server/actions/admin-operations";
import type {
  AoDaiHandoffSlot,
  AoDaiHandoffSlotKey,
  ShowAoDaiHandoff,
} from "@/server/db/schema";

export interface HandoffCandidate {
  userId: string;
  fullName: string;
  gender: "MALE" | "FEMALE";
}

interface AoDaiHandoffPanelProps {
  showId: string;
  initialHandoff: ShowAoDaiHandoff;
  candidates: HandoffCandidate[];
}

const STATUS_OPTIONS = [
  { key: "PENDING", label: "Chưa lấy" },
  { key: "PICKED_UP", label: "Đã lấy áo" },
  { key: "RETURNED", label: "Đã trả đủ" },
] as const;

function SlotCard({
  showId,
  slotKey,
  title,
  subtitle,
  slot,
  candidates,
  onUpdated,
}: {
  showId: string;
  slotKey: AoDaiHandoffSlotKey;
  title: string;
  subtitle: string;
  slot: AoDaiHandoffSlot;
  candidates: HandoffCandidate[];
  onUpdated: () => void;
}) {
  const toast = useToast();
  const fileRef = useRef<HTMLInputElement | null>(null);
  const [note, setNote] = useState(slot.accessoryNote ?? "");
  const [uploading, setUploading] = useState(false);
  const [proofVersion, setProofVersion] = useState(1);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [isPending, startTransition] = useTransition();

  function runUpdate(patch: {
    assigneeUserId?: string | null;
    status?: "PENDING" | "PICKED_UP" | "RETURNED";
    accessoryNote?: string | null;
  }) {
    startTransition(async () => {
      const res = await updateAoDaiHandoffAction({
        showId,
        slot: slotKey,
        ...patch,
      });
      if (!res.ok) {
        toast.error(res.error || "Cập nhật thất bại.");
        return;
      }
      toast.success(res.message || "Đã cập nhật.");
      onUpdated();
    });
  }

  async function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    setUploading(true);
    try {
      const compressed = await compressImageFile(file);
      const fd = new FormData();
      fd.append("slot", slotKey);
      fd.append("photo", compressed);
      if (note.trim()) fd.append("accessoryNote", note.trim());

      const res = await fetch(`/api/shows/${showId}/ao-dai-proof`, {
        method: "POST",
        body: fd,
      });
      const data = (await res.json()) as { ok?: boolean; error?: string; message?: string };
      if (!res.ok || !data.ok) {
        toast.error(data.error || "Tải ảnh minh chứng thất bại.");
        return;
      }
      setProofVersion((v) => v + 1);
      toast.success(data.message || "Đã tải lên ảnh minh chứng trả áo dài.");
      onUpdated();
    } catch {
      toast.error("Có lỗi khi nén hoặc tải ảnh minh chứng.");
    } finally {
      setUploading(false);
    }
  }

  const proofUrl = `/api/shows/${showId}/ao-dai-proof?slot=${slotKey}&v=${proofVersion}`;

  return (
    <div className="space-y-3.5 rounded-2xl border border-line bg-paper p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-sm font-bold text-ink">{title}</p>
          <p className="text-xs text-ink-secondary">{subtitle}</p>
        </div>
        <Badge
          variant={
            slot.status === "RETURNED"
              ? "sage"
              : slot.status === "PICKED_UP"
                ? "warning"
                : "neutral"
          }
        >
          {slot.status === "RETURNED"
            ? "Đã trả đủ"
            : slot.status === "PICKED_UP"
              ? "Đã lấy áo"
              : "Chưa lấy"}
        </Badge>
      </div>

      {/* Representative Selector */}
      <div className="space-y-1">
        <label className="block text-xs font-semibold text-ink-secondary">
          Nhân sự đại diện lấy &amp; trả áo dài
        </label>
        <select
          value={slot.assigneeUserId ?? ""}
          disabled={isPending}
          onChange={(e) => runUpdate({ assigneeUserId: e.target.value || null })}
          className="h-10 w-full rounded-xl border border-line bg-surface px-3 text-base text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/40 md:text-sm"
        >
          <option value="">— Chưa chỉ định đại diện —</option>
          {candidates.map((c) => (
            <option key={c.userId} value={c.userId}>
              {c.fullName} ({c.gender === "MALE" ? "Nam" : "Nữ"})
            </option>
          ))}
        </select>
      </div>

      {/* Status Chips */}
      <div className="flex flex-wrap gap-1.5">
        {STATUS_OPTIONS.map((opt) => {
          const active = slot.status === opt.key;
          return (
            <button
              key={opt.key}
              type="button"
              disabled={isPending}
              onClick={() => runUpdate({ status: opt.key })}
              className={cn(
                "min-h-9 rounded-full px-3.5 text-xs font-semibold transition-colors",
                active
                  ? "bg-ink text-paper"
                  : "border border-line bg-surface text-ink hover:bg-accent-soft/60",
              )}
            >
              {opt.label}
            </button>
          );
        })}
      </div>

      {/* Return Proof Photo */}
      <div className="flex flex-wrap items-center gap-3 rounded-xl border border-line bg-surface p-3">
        {slot.returnPhotoPublicId ? (
          <button
            type="button"
            onClick={() => setPreviewOpen(true)}
            className="relative h-16 w-16 shrink-0 overflow-hidden rounded-xl border border-line bg-paper"
            title="Bấm xem ảnh minh chứng rõ nét"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={proofUrl}
              alt="Ảnh minh chứng trả áo dài"
              className="h-full w-full object-cover"
            />
          </button>
        ) : (
          <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-xl border border-dashed border-line-strong bg-paper text-ink-secondary">
            <ImageIcon className="h-5 w-5" />
          </div>
        )}

        <div className="min-w-0 flex-1 space-y-1">
          <p className="text-xs font-semibold text-ink">
            {slot.returnPhotoPublicId ? (
              <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-300">
                <CheckCircle2 className="h-3.5 w-3.5" /> Đã có ảnh minh chứng trả áo dài
              </span>
            ) : (
              "Ảnh minh chứng trả áo dài (1 tấm)"
            )}
          </p>
          <p className="text-[11px] text-ink-secondary">
            Admin hoặc chính nhân sự đại diện đều có thể chụp &amp; gửi ảnh xác nhận trả đồ.
          </p>
          <div className="pt-0.5">
            <input
              ref={fileRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={(e) => void handleFileChange(e)}
              className="hidden"
            />
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={uploading}
              onClick={() => fileRef.current?.click()}
            >
              {uploading ? (
                "Đang tải ảnh..."
              ) : slot.returnPhotoPublicId ? (
                <>
                  <Camera className="h-3.5 w-3.5" /> Thay ảnh minh chứng
                </>
              ) : (
                <>
                  <Upload className="h-3.5 w-3.5" /> Tải ảnh minh chứng
                </>
              )}
            </Button>
          </div>
        </div>
      </div>

      {/* Optional Accessory Note */}
      <div className="space-y-1.5">
        <label className="block text-xs font-semibold text-ink-secondary">
          Ghi chú phụ kiện / hư hỏng (không bắt buộc)
        </label>
        <div className="flex gap-2">
          <input
            type="text"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="VD: Đủ mấn & quạt, hoặc thiếu 1 cavat..."
            className="h-10 min-w-0 flex-1 rounded-xl border border-line bg-surface px-3 text-base text-ink placeholder:text-ink-secondary/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/40 md:text-sm"
          />
          <Button
            type="button"
            size="sm"
            variant="secondary"
            disabled={isPending}
            onClick={() => runUpdate({ accessoryNote: note })}
          >
            Lưu
          </Button>
        </div>
      </div>

      <Modal
        open={previewOpen}
        onClose={() => setPreviewOpen(false)}
        title={`Ảnh minh chứng trả áo dài — ${title}`}
        className="max-w-lg"
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={proofUrl}
          alt="Ảnh minh chứng trả áo dài"
          className="max-h-[65dvh] w-full rounded-xl object-contain"
        />
      </Modal>
    </div>
  );
}

export function AoDaiHandoffPanel({
  showId,
  initialHandoff,
  candidates,
}: AoDaiHandoffPanelProps) {
  const router = useRouter();
  const toast = useToast();
  const [isPending, startTransition] = useTransition();

  const maleCandidates = candidates.filter((c) => c.gender === "MALE");
  const femaleCandidates = candidates.filter((c) => c.gender === "FEMALE");

  function handleSwitchMode(mode: "COMBINED" | "SPLIT") {
    if (mode === initialHandoff.mode) return;
    startTransition(async () => {
      const res = await updateAoDaiHandoffAction({ showId, mode });
      if (!res.ok) {
        toast.error(res.error || "Không thể đổi chế độ giao áo dài.");
        return;
      }
      toast.success(
        mode === "COMBINED"
          ? "Đã chuyển sang chế độ Chung 1 đầu mối lấy/trả áo dài."
          : "Đã chuyển sang chế độ Tách đầu mối Nam riêng · Nữ riêng.",
      );
      router.refresh();
    });
  }

  return (
    <Card>
      <CardHeader className="pb-3">
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <div>
            <CardTitle className="flex items-center gap-2 text-lg">
              <Shirt className="h-5 w-5 text-accent" />
              Giao &amp; Trả Áo Dài theo đầu mối
            </CardTitle>
            <CardDescription className="mt-0.5">
              Chọn 1 người đại diện chung (khi Nam–Nữ chung chỗ) hoặc tách riêng đầu mối Nam &amp; Nữ.
            </CardDescription>
          </div>
          <div className="inline-flex rounded-full border border-line bg-paper p-1">
            <button
              type="button"
              disabled={isPending}
              onClick={() => handleSwitchMode("COMBINED")}
              className={cn(
                "rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors",
                initialHandoff.mode === "COMBINED"
                  ? "bg-ink text-paper"
                  : "text-ink-secondary hover:text-ink",
              )}
            >
              Chung 1 đầu mối
            </button>
            <button
              type="button"
              disabled={isPending}
              onClick={() => handleSwitchMode("SPLIT")}
              className={cn(
                "rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors",
                initialHandoff.mode === "SPLIT"
                  ? "bg-ink text-paper"
                  : "text-ink-secondary hover:text-ink",
              )}
            >
              Tách Nam / Nữ
            </button>
          </div>
        </div>
      </CardHeader>

      <CardContent>
        {initialHandoff.mode === "COMBINED" ? (
          <SlotCard
            showId={showId}
            slotKey="combined"
            title="Đầu mối chung (Nam & Nữ)"
            subtitle="Áp dụng khi đội Nam và đội Nữ tập trung / trả đồ cùng địa điểm."
            slot={initialHandoff.combined}
            candidates={candidates}
            onUpdated={() => router.refresh()}
          />
        ) : (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <SlotCard
              showId={showId}
              slotKey="male"
              title="Đầu mối Áo Dài Nam"
              subtitle="1 nhân sự Nam đại diện nhận & trả đồ cho đội Nam."
              slot={initialHandoff.male}
              candidates={maleCandidates.length > 0 ? maleCandidates : candidates}
              onUpdated={() => router.refresh()}
            />
            <SlotCard
              showId={showId}
              slotKey="female"
              title="Đầu mối Áo Dài Nữ"
              subtitle="1 nhân sự Nữ đại diện nhận & trả đồ cho đội Nữ."
              slot={initialHandoff.female}
              candidates={femaleCandidates.length > 0 ? femaleCandidates : candidates}
              onUpdated={() => router.refresh()}
            />
          </div>
        )}
      </CardContent>
    </Card>
  );
}
