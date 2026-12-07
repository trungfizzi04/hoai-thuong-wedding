import { Suspense } from "react";
import { BrandMark } from "@/components/brand-mark";
import { ThemeToggle } from "@/components/theme/theme-toggle";
import { ListSkeleton } from "@/components/ui/skeleton";
import { and, eq, gt, isNull } from "drizzle-orm";
import Link from "next/link";
import { InviteActivateForm } from "@/components/auth/invite-activate-form";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { hashSessionToken } from "@/server/dal/auth";
import { getDb } from "@/server/db";
import { inviteTokens, users } from "@/server/db/schema";

async function InviteVerifier({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const db = getDb();
  const tokenHash = hashSessionToken(token);
  const now = new Date();

  const [row] = await db
    .select({
      inviteId: inviteTokens.id,
      userName: users.zaloName,
      loginPhone: users.loginPhone,
    })
    .from(inviteTokens)
    .innerJoin(users, eq(inviteTokens.userId, users.id))
    .where(
      and(
        eq(inviteTokens.tokenHash, tokenHash),
        isNull(inviteTokens.usedAt),
        gt(inviteTokens.expiresAt, now),
      ),
    )
    .limit(1);

  if (!row) {
    return (
      <div className="space-y-4 text-center">
        <div className="rounded-xl border border-blush-strong bg-blush/50 p-4 text-sm text-ink-secondary">
          Link kích hoạt này không hợp lệ, đã được sử dụng hoặc đã hết hạn sau 72 giờ.
        </div>
        <p className="text-xs text-ink-secondary">
          Bạn vui lòng nhắn trực tiếp Admin trên Zalo để nhận link mới hoặc{" "}
          <Link href="/login" className="font-semibold text-ink underline">
            đăng nhập trực tiếp
          </Link>
          .
        </p>
      </div>
    );
  }

  return (
    <InviteActivateForm
      token={token}
      invitedName={row.userName || "bạn"}
      invitedPhone={row.loginPhone}
    />
  );
}

export default function InvitePage({ params }: { params: Promise<{ token: string }> }) {
  return (
    <div className="bg-blush-canvas relative flex min-h-dvh flex-col items-center justify-center px-4 py-10">
      <div className="absolute top-4 right-4">
        <ThemeToggle />
      </div>
      <div className="w-full max-w-md space-y-6">
        <div className="flex flex-col items-center text-center">
          <BrandMark className="mb-3 h-12 w-12 text-xl" />
          <h1 className="font-display text-3xl font-semibold text-ink">Kích hoạt tài khoản</h1>
          <p className="mt-1 text-sm text-ink-secondary">Link mời riêng dùng 1 lần từ Hoài Thương Wedding</p>
        </div>

        <Card>
          <CardHeader>
            <CardTitle>Xác nhận danh tính</CardTitle>
            <CardDescription>
              Liên kết Zalo để kích hoạt tài khoản nhân sự chính thức.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Suspense fallback={<ListSkeleton rows={1} />}>
              <InviteVerifier params={params} />
            </Suspense>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
