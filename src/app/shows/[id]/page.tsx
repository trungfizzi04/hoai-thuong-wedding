import { Suspense } from "react";
import { and, eq } from "drizzle-orm";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, CalendarClock, MapPin, Shirt, Users, Wallet } from "lucide-react";
import { PublicRegisterButton } from "@/components/shows/public-register-button";
import { ThemeToggle } from "@/components/theme/theme-toggle";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { ListSkeleton } from "@/components/ui/skeleton";
import { formatVietnamDateTime, formatVnd } from "@/lib/utils";
import { getCurrentUser } from "@/server/dal/auth";
import { getPublicShowById } from "@/server/dal/shows";
import { getDb } from "@/server/db";
import { registrations } from "@/server/db/schema";

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  if (!UUID_REGEX.test(id)) {
    return { title: "Không tìm thấy show — Hoài Thương Wedding" };
  }

  const show = await getPublicShowById(id);
  if (!show) {
    return { title: "Không tìm thấy show — Hoài Thương Wedding" };
  }

  const slotText: string[] = [];
  if (show.requiredMale > 0) {
    slotText.push(`Nam ${Math.max(0, show.requiredMale - show.counts.approvedMale)}/${show.requiredMale}`);
  }
  if (show.requiredFemale > 0) {
    slotText.push(
      `Nữ ${Math.max(0, show.requiredFemale - show.counts.approvedFemale)}/${show.requiredFemale}`,
    );
  }

  const description = `${formatVietnamDateTime(show.gatherAt)} · ${show.district} · Cát-xê ${formatVnd(show.wagePerPerson)} · Còn slot: ${slotText.join(", ")}`;

  return {
    title: `${show.title} — Hoài Thương Wedding`,
    description,
    openGraph: {
      title: `🌸 Tuyển bưng quả: ${show.title}`,
      description,
      type: "website",
      locale: "vi_VN",
      siteName: "Hoài Thương Wedding",
    },
  };
}

async function PublicShowContent({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!UUID_REGEX.test(id)) notFound();

  const [show, auth] = await Promise.all([getPublicShowById(id), getCurrentUser()]);
  if (!show) notFound();

  let existingStatus: string | null = null;
  if (auth && auth.user.role === "STAFF") {
    const db = getDb();
    const [reg] = await db
      .select({ status: registrations.status })
      .from(registrations)
      .where(and(eq(registrations.showId, show.id), eq(registrations.userId, auth.user.id)))
      .limit(1);
    existingStatus = reg?.status ?? null;
  }

  const remainMale = Math.max(0, show.requiredMale - show.counts.approvedMale);
  const remainFemale = Math.max(0, show.requiredFemale - show.counts.approvedFemale);
  const totalRemain = remainMale + remainFemale;

  const registerButton = (
    <PublicRegisterButton
      showId={show.id}
      showStatus={show.status}
      isLoggedIn={Boolean(auth)}
      isStaff={auth?.user.role === "STAFF"}
      hasProfile={Boolean(auth?.profile)}
      staffGender={auth?.profile?.gender ?? null}
      requiredMale={show.requiredMale}
      requiredFemale={show.requiredFemale}
      existingStatus={existingStatus}
    />
  );

  return (
    <>
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-[1.35fr_0.85fr] lg:items-start lg:gap-6">
        {/* Main Show Details Column */}
        <Card>
          <CardContent className="space-y-5 p-5 sm:p-6">
            <div className="space-y-3">
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant={show.status === "OPEN" ? "sage" : "blush"}>
                  {show.status === "OPEN"
                    ? "Đang mở tuyển"
                    : show.status === "FULL"
                      ? "Đã đủ người"
                      : "Đã đóng"}
                </Badge>
                <Badge variant="neutral">{show.district}</Badge>
              </div>

              <h1 className="font-display text-2xl font-semibold leading-tight text-ink sm:text-3xl">
                {show.title}
              </h1>

              {/* Prominent Blush Wage Row */}
              <div className="flex flex-wrap items-baseline gap-2 pt-1">
                <span className="text-2xl font-extrabold tabular-nums text-accent sm:text-3xl">
                  {formatVnd(show.wagePerPerson)}
                </span>
                <span className="text-xs font-medium text-ink-secondary">/ người</span>
                {show.allowanceNote ? (
                  <span className="text-xs font-medium text-ink-secondary">
                    ({show.allowanceNote})
                  </span>
                ) : null}
              </div>

              {/* Kreva × Blush High-Contrast Info Pills */}
              <div className="flex flex-wrap items-center gap-2 pt-1">
                {show.requiredMale > 0 ? (
                  <span className="inline-flex items-center rounded-full bg-ink px-3 py-1 text-xs font-semibold tabular-nums text-paper">
                    Đội Nam · còn {remainMale}/{show.requiredMale}
                  </span>
                ) : null}
                {show.requiredFemale > 0 ? (
                  <span className="inline-flex items-center rounded-full bg-ink px-3 py-1 text-xs font-semibold tabular-nums text-paper">
                    Đội Nữ · còn {remainFemale}/{show.requiredFemale}
                  </span>
                ) : null}
                <span className="inline-flex items-center rounded-full bg-accent-soft px-3 py-1 text-xs font-semibold text-accent">
                  {show.dressCode}
                </span>
              </div>
            </div>

            {/* Structured Schedule & Venue Info */}
            <div className="grid grid-cols-1 gap-3 rounded-2xl border border-line bg-paper p-4 text-sm text-ink sm:grid-cols-2">
              <p className="flex items-start gap-2.5">
                <CalendarClock className="mt-0.5 h-4 w-4 shrink-0 text-accent" />
                <span>
                  <strong className="block text-xs uppercase tracking-wider text-ink-secondary">
                    Giờ có mặt
                  </strong>
                  <span className="font-semibold tabular-nums">
                    {formatVietnamDateTime(show.gatherAt)}
                  </span>
                  <span className="block text-xs tabular-nums text-ink-secondary">
                    Dự kiến xong: {formatVietnamDateTime(show.endAt)}
                  </span>
                </span>
              </p>

              <p className="flex items-start gap-2.5">
                <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-accent" />
                <span>
                  <strong className="block text-xs uppercase tracking-wider text-ink-secondary">
                    Địa điểm
                  </strong>
                  <span className="font-semibold">
                    {show.address}, {show.district}
                  </span>
                </span>
              </p>

              <p className="flex items-start gap-2.5">
                <Shirt className="mt-0.5 h-4 w-4 shrink-0 text-accent" />
                <span>
                  <strong className="block text-xs uppercase tracking-wider text-ink-secondary">
                    Trang phục
                  </strong>
                  <span className="font-semibold">{show.dressCode}</span>
                </span>
              </p>

              <p className="flex items-start gap-2.5">
                <Wallet className="mt-0.5 h-4 w-4 shrink-0 text-accent" />
                <span>
                  <strong className="block text-xs uppercase tracking-wider text-ink-secondary">
                    Cát-xê &amp; Phụ cấp
                  </strong>
                  <span className="font-semibold tabular-nums">
                    {formatVnd(show.wagePerPerson)}/người
                  </span>
                  {show.allowanceNote ? (
                    <span className="block text-xs text-ink-secondary">{show.allowanceNote}</span>
                  ) : null}
                </span>
              </p>
            </div>

            {show.notes ? (
              <div className="rounded-2xl border border-line bg-surface p-4 text-sm text-ink-secondary">
                <p className="text-xs font-bold uppercase tracking-wider text-ink">
                  Yêu cầu &amp; Lưu ý thêm
                </p>
                <p className="mt-1.5 whitespace-pre-line leading-relaxed">{show.notes}</p>
              </div>
            ) : null}

            {/* Tablet inline CTA (visible on md only; mobile uses fixed bottom bar, desktop uses sticky right card) */}
            <div className="hidden md:block lg:hidden">{registerButton}</div>
          </CardContent>
        </Card>

        {/* Desktop Sticky Summary & Action Card */}
        <Card className="hidden lg:sticky lg:top-24 lg:block">
          <CardContent className="space-y-4 p-6">
            <div>
              <p className="text-xs font-semibold uppercase tracking-widest text-ink-secondary">
                Tóm tắt đăng ký
              </p>
              <p className="mt-1 text-2xl font-extrabold tabular-nums text-accent">
                {formatVnd(show.wagePerPerson)}
                <span className="ml-1 text-xs font-medium text-ink-secondary">/ người</span>
              </p>
            </div>

            <div className="space-y-2 border-y border-line py-3.5 text-xs text-ink-secondary">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5">
                  <Users className="h-3.5 w-3.5 text-accent" />
                  Tổng suất còn trống
                </span>
                <strong className="tabular-nums text-ink">{totalRemain} suất</strong>
              </div>
              <div className="flex items-center justify-between">
                <span>Khu vực</span>
                <strong className="text-ink">{show.district}</strong>
              </div>
            </div>

            {registerButton}
          </CardContent>
        </Card>
      </div>

      {/* Mobile Fixed Bottom Action Bar with iOS/Android safe-area */}
      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-surface/95 px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] backdrop-blur md:hidden">
        <div className="mx-auto max-w-md">{registerButton}</div>
      </div>
    </>
  );
}

export default function PublicShowPage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <div className="bg-blush-canvas min-h-dvh px-4 py-4 pb-28 md:px-6 md:py-8 md:pb-12 lg:px-8">
      <div className="mx-auto w-full max-w-2xl space-y-5 lg:max-w-5xl">
        <header className="flex items-center justify-between gap-3">
          <Link
            href="/staff"
            aria-label="Quay lại danh sách show"
            className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-line bg-surface text-ink shadow-xs transition-colors hover:bg-accent-soft/60"
          >
            <ArrowLeft className="h-4 w-4" />
          </Link>

          <div className="text-center">
            <p className="font-display text-base font-semibold text-ink sm:text-lg">
              Chi Tiết Show
            </p>
            <p className="text-[11px] text-ink-secondary">Hoài Thương Wedding</p>
          </div>

          <ThemeToggle />
        </header>

        <Suspense fallback={<ListSkeleton rows={1} />}>
          <PublicShowContent params={params} />
        </Suspense>
      </div>
    </div>
  );
}
