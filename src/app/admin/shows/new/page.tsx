import { Suspense } from "react";
import { eq } from "drizzle-orm";
import { CopyPlus } from "lucide-react";
import { redirect } from "next/navigation";
import { AdminShell } from "@/components/admin/admin-shell";
import { ShowForm, type ShowFormInitialData } from "@/components/admin/show-form";
import { ListSkeleton } from "@/components/ui/skeleton";
import { toVietnamDateTimeLocalInput } from "@/lib/validations/show";
import { getCurrentUser } from "@/server/dal/auth";
import { getDb } from "@/server/db";
import { shows } from "@/server/db/schema";

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const ONE_DAY_MS = 24 * 60 * 60 * 1000;

async function NewShowGuard({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [auth, params] = await Promise.all([getCurrentUser(), searchParams]);
  if (!auth) redirect("/admin/login?next=/admin/shows/new");
  if (auth.user.role !== "ADMIN" || auth.user.status !== "ACTIVE") {
    redirect("/staff");
  }

  const duplicateId = typeof params.duplicate === "string" ? params.duplicate.trim() : "";
  let initialData: ShowFormInitialData | undefined;
  let sourceTitle: string | null = null;

  if (UUID_REGEX.test(duplicateId)) {
    const db = getDb();
    const [source] = await db.select().from(shows).where(eq(shows.id, duplicateId)).limit(1);
    if (source) {
      sourceTitle = source.title;
      initialData = {
        // Intentionally omit `id` so ShowForm creates a brand-new show
        title: source.title,
        gatherAtLocal: toVietnamDateTimeLocalInput(new Date(source.gatherAt.getTime() + ONE_DAY_MS)),
        endAtLocal: toVietnamDateTimeLocalInput(new Date(source.endAt.getTime() + ONE_DAY_MS)),
        address: source.address,
        district: source.district,
        requiredMale: source.requiredMale,
        requiredFemale: source.requiredFemale,
        wagePerPerson: source.wagePerPerson,
        allowanceNote: source.allowanceNote ?? "",
        dressCode: source.dressCode,
        zaloGroupUrl: "",
        autoCloseWhenFull: source.autoCloseWhenFull,
        notes: source.notes ?? "",
        clientName: source.clientName ?? "",
        clientPhone: source.clientPhone ?? "",
        totalRevenue: source.totalRevenue !== null ? String(source.totalRevenue) : "",
      };
    }
  }

  return (
    <div className="space-y-4">
      {sourceTitle ? (
        <div className="flex items-start gap-2.5 rounded-2xl border border-line-strong bg-accent-soft/55 px-4 py-3 text-xs text-ink">
          <CopyPlus className="mt-0.5 h-4 w-4 shrink-0 text-accent" />
          <span>
            Đang nhân bản cấu trúc từ <strong>{sourceTitle}</strong> (đã tự động tịnh tiến +1 ngày,
            xóa link group Zalo cũ). Hãy kiểm tra lại ngày giờ &amp; thông tin khách trước khi lưu.
          </span>
        </div>
      ) : null}
      <ShowForm initialData={initialData} />
    </div>
  );
}

export default function NewShowPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  return (
    <AdminShell>
      <div className="space-y-5">
        <div>
          <h1 className="font-display text-3xl font-semibold tracking-tight text-ink">
            Tạo Show Bưng Quả Mới
          </h1>
          <p className="mt-1 text-sm text-ink-secondary">
            Sau khi tạo, bạn có thể bấm Copy tin tuyển kèm link đăng ký 1 chạm để gửi vào group
            Zalo.
          </p>
        </div>
        <Suspense fallback={<ListSkeleton rows={2} />}>
          <NewShowGuard searchParams={searchParams} />
        </Suspense>
      </div>
    </AdminShell>
  );
}
