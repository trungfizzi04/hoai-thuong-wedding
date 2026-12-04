"use client";

import { useState, useTransition } from "react";
import { KeyRound, LogOut, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useConfirm } from "@/components/ui/modal";
import { useToast } from "@/components/ui/toast";
import { changeAdminPasswordAction, logoutAllDevicesAction } from "@/server/actions/auth";

export function AdminSecurityPanel() {
  const toast = useToast();
  const confirm = useConfirm();
  const [openForm, setOpenForm] = useState(false);
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [isPending, startTransition] = useTransition();

  function handleChangePassword(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    startTransition(async () => {
      const res = await changeAdminPasswordAction({
        currentPassword,
        newPassword,
        confirmPassword,
      });
      if (!res.ok) {
        toast.error(res.error || "Đổi mật khẩu thất bại.");
        return;
      }
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      setOpenForm(false);
      toast.success(res.message || "Đã đổi mật khẩu thành công.");
    });
  }

  async function handleLogoutAll() {
    const res = await confirm({
      title: "Đăng xuất mọi thiết bị?",
      description:
        "Toàn bộ phiên đăng nhập Quản trị viên trên điện thoại, laptop và máy tính khác sẽ bị đăng xuất ngay lập tức. Bạn sẽ cần đăng nhập lại.",
      confirmLabel: "Đăng xuất tất cả",
      destructive: true,
    });
    if (!res.confirmed) return;

    startTransition(async () => {
      await logoutAllDevicesAction();
    });
  }

  return (
    <Card>
      <CardHeader className="pb-3">
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <div>
            <CardTitle className="flex items-center gap-2 text-lg">
              <ShieldCheck className="h-5 w-5 text-accent" />
              Bảo mật tài khoản Quản trị
            </CardTitle>
            <CardDescription className="mt-1">
              Phiên Admin có hiệu lực 14 ngày. Đổi mật khẩu sẽ tự động đăng xuất toàn bộ thiết bị
              khác.
            </CardDescription>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => setOpenForm((v) => !v)}
            >
              <KeyRound className="h-3.5 w-3.5" />
              {openForm ? "Đóng form đổi mật khẩu" : "Đổi mật khẩu"}
            </Button>
            <Button
              type="button"
              size="sm"
              variant="destructive"
              disabled={isPending}
              onClick={() => void handleLogoutAll()}
            >
              <LogOut className="h-3.5 w-3.5" />
              Đăng xuất mọi thiết bị
            </Button>
          </div>
        </div>
      </CardHeader>

      {openForm ? (
        <CardContent className="border-t border-line pt-4">
          <form onSubmit={handleChangePassword} className="grid max-w-2xl grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="space-y-1.5">
              <Label htmlFor="adm-cur-pass">Mật khẩu hiện tại</Label>
              <Input
                id="adm-cur-pass"
                type="password"
                autoComplete="current-password"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="adm-new-pass">Mật khẩu mới (≥ 10 ký tự)</Label>
              <Input
                id="adm-new-pass"
                type="password"
                autoComplete="new-password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="Gồm chữ và số"
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="adm-cfm-pass">Xác nhận mật khẩu mới</Label>
              <Input
                id="adm-cfm-pass"
                type="password"
                autoComplete="new-password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                required
              />
            </div>
            <div className="sm:col-span-3">
              <Button type="submit" size="sm" disabled={isPending}>
                {isPending ? "Đang cập nhật..." : "Lưu mật khẩu mới & đăng xuất máy khác"}
              </Button>
            </div>
          </form>
        </CardContent>
      ) : null}
    </Card>
  );
}
