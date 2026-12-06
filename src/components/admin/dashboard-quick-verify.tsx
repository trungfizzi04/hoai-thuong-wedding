"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";
import { clearIdentityReviewAction, verifyStaffAction } from "@/server/actions/admin-staff";

export function DashboardQuickVerifyButton({
  userId,
  mode,
}: {
  userId: string;
  mode: "VERIFY" | "REVIEW";
}) {
  const router = useRouter();
  const toast = useToast();
  const [isPending, startTransition] = useTransition();

  function handleClick() {
    startTransition(async () => {
      const res =
        mode === "VERIFY"
          ? await verifyStaffAction(userId)
          : await clearIdentityReviewAction(userId);
      if (!res.ok) {
        toast.error(res.error || "Thao tác thất bại.");
        return;
      }
      toast.success(
        mode === "VERIFY"
          ? "Đã xác minh nhân sự (ACTIVE)."
          : "Đã xác nhận lại thông tin định danh.",
      );
      router.refresh();
    });
  }

  return (
    <Button
      type="button"
      size="sm"
      variant="primary"
      disabled={isPending}
      onClick={handleClick}
      className="shrink-0"
    >
      <CheckCircle2 className="h-3.5 w-3.5" />
      {isPending ? "..." : mode === "VERIFY" ? "Duyệt" : "Xác nhận"}
    </Button>
  );
}
