import { Suspense } from "react";
import { ListSkeleton } from "@/components/ui/skeleton";
import { desc, eq } from "drizzle-orm";
import { redirect } from "next/navigation";
import { AdminShell } from "@/components/admin/admin-shell";
import {
  StaffManager,
  type AdminStaffListItem,
  type StaffStatusFilter,
} from "@/components/admin/staff-manager";
import { getCurrentUser } from "@/server/dal/auth";
import { getDb } from "@/server/db";
import { staffProfiles, users } from "@/server/db/schema";

const VALID_STAFF_FILTERS = new Set<StaffStatusFilter>([
  "ALL",
  "PENDING_APPROVAL",
  "REVIEW_NEEDED",
  "ACTIVE",
  "INVITED",
  "SUSPENDED",
]);

async function AdminStaffContent({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [auth, params] = await Promise.all([getCurrentUser(), searchParams]);
  if (!auth) redirect("/admin/login?next=/admin/staff");
  if (auth.user.role !== "ADMIN" || auth.user.status !== "ACTIVE") {
    redirect("/staff");
  }

  const rawStatus = typeof params.status === "string" ? params.status : "ALL";
  const initialFilter: StaffStatusFilter = VALID_STAFF_FILTERS.has(rawStatus as StaffStatusFilter)
    ? (rawStatus as StaffStatusFilter)
    : "ALL";

  const db = getDb();
  const rows = await db
    .select({
      user: users,
      profile: staffProfiles,
    })
    .from(users)
    .leftJoin(staffProfiles, eq(staffProfiles.userId, users.id))
    .where(eq(users.role, "STAFF"))
    .orderBy(desc(users.createdAt));

  // Soft-warning lookup: collect normalized phones belonging to SUSPENDED accounts
  const suspendedPhones = new Set<string>();
  for (const { user, profile } of rows) {
    if (user.status === "SUSPENDED") {
      if (profile?.contactPhone) suspendedPhones.add(profile.contactPhone.trim());
      if (user.loginPhone) suspendedPhones.add(user.loginPhone.trim());
    }
  }

  const staffList: AdminStaffListItem[] = rows.map(({ user, profile }) => {
    const candidatePhones = [profile?.contactPhone?.trim(), user.loginPhone?.trim()].filter(
      (p): p is string => Boolean(p),
    );
    const suspendedPhoneMatch =
      user.status !== "SUSPENDED" && candidatePhones.some((p) => suspendedPhones.has(p));

    return {
      id: user.id,
      loginPhone: user.loginPhone,
      zaloName: user.zaloName,
      zaloAvatarUrl: user.zaloAvatarUrl,
      status: user.status,
      suspendedPhoneMatch,
      createdAt: user.createdAt.toISOString(),
      profile: profile
        ? {
            fullName: profile.fullName,
            contactPhone: profile.contactPhone,
            gender: profile.gender,
            heightCm: profile.heightCm,
            weightKg: profile.weightKg,
            aoDaiSize: profile.aoDaiSize,
            photoCount: profile.photoItems.length,
            reputationScore: profile.reputationScore,
            noShowCount: profile.noShowCount,
            identityReviewRequired: profile.identityReviewRequired,
            identityReviewNote: profile.identityReviewNote,
          }
        : null,
    };
  });

  return <StaffManager staffList={staffList} initialFilter={initialFilter} />;
}

export default function AdminStaffPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  return (
    <AdminShell>
      <div className="space-y-5">
        <div>
          <h1 className="font-display text-3xl font-semibold tracking-tight text-ink">Quản lý Nhân sự</h1>
          <p className="mt-1 text-sm text-ink-secondary">
            Tạo nhân sự khung, gửi link kích hoạt 1 lần qua Zalo cá nhân, xem bộ 4 ảnh cá nhân và
            xác minh danh tính.
          </p>
        </div>
        <Suspense fallback={<ListSkeleton rows={2} />}>
          <AdminStaffContent searchParams={searchParams} />
        </Suspense>
      </div>
    </AdminShell>
  );
}
