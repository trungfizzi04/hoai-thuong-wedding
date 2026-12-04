"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Camera, CheckCircle2, Shirt, Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";
import { compressImageFile } from "@/lib/client-image";
import type { AoDaiHandoffSlotKey } from "@/server/db/schema";

export interface StaffAoDaiTask {
  slotKey: AoDaiHandoffSlotKey;
  slotLabel: string;
  status: "PENDING" | "PICKED_UP" | "RETURNED";
  hasProofPhoto: boolean;
  accessoryNote: string | null;
}

export function StaffAoDaiProofBox({
  showId,
  task,
}: {
  showId: string;
  task: StaffAoDaiTask;
}) {
  const router = useRouter();
  const toast = useToast();
  const fileRef = useRef<HTMLInputElement | null>(null);
  const [note, setNote] = useState(task.accessoryNote ?? "");
  const [uploading, setUploading] = useState(false);
  const [proofVersion, setProofVersion] = useState(1);

  async function handleUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    setUploading(true);
    try {
      const compressed = await compressImageFile(file);
      const fd = new FormData();
      fd.append("slot", task.slotKey);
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
      toast.success(data.message || "Đã gửi ảnh minh chứng trả áo dài cho Admin.");
      router.refresh();
    } catch {
      toast.error("Có lỗi khi nén hoặc tải ảnh.");
    } finally {
      setUploading(false);
    }
  }

  return (
    <div className="space-y-2.5 rounded-xl border border-line-strong bg-accent-soft/45 p-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="inline-flex items-center gap-1.5 text-xs font-bold text-ink">
          <Shirt className="h-3.5 w-3.5 text-accent" />
          Bạn là đầu mối {task.slotLabel}
        </p>
        <span className="text-[11px] font-semibold text-accent">
          {task.status === "RETURNED"
            ? "Đã trả áo dài"
            : task.status === "PICKED_UP"
              ? "Đã nhận áo dài"
              : "Chờ lấy áo dài"}
        </span>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        {task.hasProofPhoto ? (
          /* eslint-disable-next-line @next/next/no-img-element */
          <img
            src={`/api/shows/${showId}/ao-dai-proof?slot=${task.slotKey}&v=${proofVersion}`}
            alt="Ảnh minh chứng trả áo dài"
            className="h-14 w-14 shrink-0 rounded-lg border border-line object-cover"
          />
        ) : null}

        <div className="min-w-0 flex-1 space-y-2">
          <input
            type="text"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Ghi chú phụ kiện hỏng/thiếu nếu có (không bắt buộc)..."
            className="h-9 w-full rounded-xl border border-line bg-surface px-3 text-base text-ink placeholder:text-ink-secondary/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/40 md:text-xs"
          />
          <div className="flex flex-wrap items-center gap-2">
            <input
              ref={fileRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={(e) => void handleUpload(e)}
              className="hidden"
            />
            <Button
              type="button"
              size="sm"
              variant={task.hasProofPhoto ? "outline" : "primary"}
              disabled={uploading}
              onClick={() => fileRef.current?.click()}
            >
              {uploading ? (
                "Đang gửi ảnh..."
              ) : task.hasProofPhoto ? (
                <>
                  <Camera className="h-3.5 w-3.5" /> Đổi ảnh minh chứng trả đồ
                </>
              ) : (
                <>
                  <Upload className="h-3.5 w-3.5" /> Gửi 1 ảnh minh chứng trả áo dài
                </>
              )}
            </Button>
            {task.hasProofPhoto ? (
              <span className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-700 dark:text-emerald-300">
                <CheckCircle2 className="h-3.5 w-3.5" /> Đã gửi minh chứng
              </span>
            ) : null}
          </div>
        </div>
      </div>
    </div>
  );
}
