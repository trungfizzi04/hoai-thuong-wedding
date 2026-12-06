import { Suspense } from "react";
import { and, asc, eq, gte } from "drizzle-orm";
import Link from "next/link";
import { connection } from "next/server";
import { ArrowRight, CalendarClock, CheckCircle2, Heart, MapPin, Sparkles } from "lucide-react";
import { BrandMark } from "@/components/brand-mark";
import { ThemeToggle } from "@/components/theme/theme-toggle";
import { Badge } from "@/components/ui/badge";
import { formatVietnamDateTime, formatVnd } from "@/lib/utils";
import { getDb } from "@/server/db";
import { shows } from "@/server/db/schema";

async function LiveOpenShowsPreview() {
  await connection();
  const db = getDb();
  const openShows = await db
    .select({
      id: shows.id,
      title: shows.title,
      gatherAt: shows.gatherAt,
      district: shows.district,
      requiredMale: shows.requiredMale,
      requiredFemale: shows.requiredFemale,
      wagePerPerson: shows.wagePerPerson,
    })
    .from(shows)
    .where(and(eq(shows.status, "OPEN"), gte(shows.endAt, new Date())))
    .orderBy(asc(shows.gatherAt))
    .limit(3);

  if (openShows.length === 0) return null;

  return (
    <section className="mt-12 space-y-4 border-t border-line pt-10 md:mt-16 md:pt-12">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-accent">
            Lịch tuyển thực tế
          </p>
          <h2 className="mt-1 font-display text-2xl font-semibold text-ink">
            Show Đang Mở Tuyển ({openShows.length})
          </h2>
        </div>
        <Link
          href="/staff"
          className="inline-flex items-center gap-1 text-xs font-semibold text-accent hover:underline"
        >
          Xem toàn bộ lịch show <ArrowRight className="h-3.5 w-3.5" />
        </Link>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        {openShows.map((show) => (
          <Link
            key={show.id}
            href={`/shows/${show.id}`}
            className="group flex flex-col justify-between rounded-2xl border border-line bg-surface p-5 shadow-[0_8px_24px_rgba(236,93,136,0.06)] transition-all hover:-translate-y-0.5 hover:border-line-strong dark:shadow-none"
          >
            <div className="space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <Badge variant="sage">Đang mở</Badge>
                <span className="text-sm font-extrabold tabular-nums text-accent">
                  {formatVnd(show.wagePerPerson)}
                </span>
              </div>
              <h3 className="font-display text-lg font-semibold leading-snug text-ink group-hover:text-accent">
                {show.title}
              </h3>
              <div className="space-y-1 text-xs text-ink-secondary">
                <p className="flex items-center gap-1.5">
                  <CalendarClock className="h-3.5 w-3.5 shrink-0 text-accent" />
                  <span className="tabular-nums">{formatVietnamDateTime(show.gatherAt)}</span>
                </p>
                <p className="flex items-center gap-1.5">
                  <MapPin className="h-3.5 w-3.5 shrink-0 text-accent" />
                  <span>{show.district}</span>
                </p>
              </div>
            </div>
            <p className="mt-4 inline-flex items-center gap-1 text-xs font-semibold text-accent">
              Xem chi tiết &amp; đăng ký <ArrowRight className="h-3.5 w-3.5" />
            </p>
          </Link>
        ))}
      </div>
    </section>
  );
}

export default function HomePage() {
  return (
    <div className="bg-blush-canvas flex min-h-dvh flex-col justify-between text-ink">
      <header className="sticky top-0 z-30 border-b border-line bg-surface/90 backdrop-blur">
        <div className="mx-auto flex w-full max-w-6xl items-center justify-between gap-4 px-4 py-3.5 md:px-6 lg:px-8">
          <Link href="/" className="flex items-center gap-3">
            <BrandMark />
            <div>
              <p className="font-display text-lg font-semibold leading-none sm:text-xl">
                Hoài Thương Wedding
              </p>
              <p className="mt-1 hidden text-[11px] uppercase tracking-widest text-ink-secondary sm:block">
                Đội ngũ bưng quả · TP. Hồ Chí Minh
              </p>
            </div>
          </Link>

          <div className="flex items-center gap-2">
            <ThemeToggle />
            <Link
              href="/login"
              className="inline-flex h-10 items-center justify-center rounded-full bg-accent px-4 text-xs font-semibold text-white shadow-[0_6px_16px_rgba(236,93,136,0.24)] transition-colors hover:bg-accent-hover sm:px-5 sm:text-sm dark:shadow-none"
            >
              Đăng nhập
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 md:px-6 md:py-12 lg:px-8 lg:py-16">
        <section className="grid animate-fade-up items-center gap-8 md:gap-10 lg:grid-cols-[1.15fr_0.85fr]">
          {/* Hero visual comes first on Mobile (Kreva Welcome feel), right column on Desktop */}
          <div className="order-1 lg:order-2">
            <div className="mx-auto max-w-sm rounded-3xl border border-line bg-surface p-6 shadow-[0_12px_32px_rgba(236,93,136,0.08)] sm:p-8 lg:max-w-none dark:shadow-none">
              {/* Reserved editorial hero slot: drop public/images/hero.jpg here when ready */}
              <div className="relative flex aspect-square flex-col items-center justify-center rounded-full border border-line-strong bg-accent-soft/55 p-6 text-center sm:aspect-[4/3] sm:rounded-2xl">
                <BrandMark className="mb-3 h-16 w-16 text-2xl shadow-xs" />
                <p className="font-display text-2xl font-semibold text-ink">Hoài Thương Wedding</p>
                <p className="mt-2 max-w-[240px] text-xs leading-relaxed text-ink-secondary">
                  Nghi lễ chỉn chu · Đội hình đồng đều · Minh bạch cát-xê cho từng ngày cưới.
                </p>

                <span className="mt-4 inline-flex items-center gap-1.5 rounded-full border border-line bg-surface px-3 py-1 text-[11px] font-semibold text-ink shadow-xs">
                  <Heart className="h-3.5 w-3.5 fill-accent text-accent" />
                  100% Minh bạch cát-xê
                </span>
              </div>
            </div>
          </div>

          <div className="order-2 space-y-5 text-center lg:order-1 lg:space-y-6 lg:text-left">
            <div className="inline-flex items-center gap-2 rounded-full border border-line bg-surface px-3.5 py-1.5 text-[11px] font-semibold uppercase tracking-[0.16em] text-ink-secondary shadow-xs">
              <span className="h-2 w-2 rounded-full bg-accent" />
              TP. Hồ Chí Minh · Nhận show 1 chạm
            </div>

            <h1 className="font-display text-3xl font-semibold leading-[1.12] text-ink sm:text-5xl lg:text-6xl">
              Nhận Show Bưng Quả{" "}
              <span className="text-accent">Hoài Thương</span> Dễ Dàng
            </h1>

            <p className="mx-auto max-w-xl text-sm leading-relaxed text-ink-secondary sm:text-base lg:mx-0">
              Tạo hồ sơ một lần duy nhất, xem minh bạch lịch show đang mở, số slot Nam/Nữ còn lại,
              mức cát-xê và tự động tổng hợp bảng size áo dài cho từng ngày cưới.
            </p>

            <div className="flex flex-col justify-center gap-3 pt-1 sm:flex-row lg:justify-start">
              <Link
                href="/login"
                className="inline-flex h-12 items-center justify-center gap-2 rounded-full bg-accent px-7 text-sm font-semibold text-white shadow-[0_10px_24px_rgba(236,93,136,0.28)] transition-all hover:bg-accent-hover active:scale-[0.98] dark:shadow-none"
              >
                Đăng nhập với Zalo
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href="/staff"
                className="inline-flex h-12 items-center justify-center rounded-full border border-line-strong bg-surface px-7 text-sm font-semibold text-ink transition-colors hover:bg-accent-soft/60"
              >
                Cổng Nhân sự
              </Link>
            </div>

            <div className="flex flex-wrap items-center justify-center gap-4 pt-2 text-xs text-ink-secondary lg:justify-start">
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-accent" />
                Lương rõ ràng theo show
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Sparkles className="h-4 w-4 text-accent" />
                Áo dài chuẩn size S–3XL
              </span>
            </div>
          </div>
        </section>

        <Suspense fallback={null}>
          <LiveOpenShowsPreview />
        </Suspense>

        <section className="mt-12 grid grid-cols-1 gap-4 border-t border-line pt-10 md:mt-16 md:grid-cols-3 md:gap-6 md:pt-12">
          <div className="rounded-2xl border border-line bg-surface p-5 shadow-[0_8px_24px_rgba(236,93,136,0.05)] dark:shadow-none">
            <p className="text-xs font-bold uppercase tracking-widest text-accent">01</p>
            <h2 className="mt-1.5 font-display text-xl font-semibold text-ink">
              Hồ sơ 1 lần · Tối đa 4 ảnh
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-ink-secondary">
              Lưu chiều cao, cân nặng, size áo dài và album ảnh cá nhân bảo mật; nhận show mới không
              cần gửi lại thông tin.
            </p>
          </div>
          <div className="rounded-2xl border border-line bg-surface p-5 shadow-[0_8px_24px_rgba(236,93,136,0.05)] dark:shadow-none">
            <p className="text-xs font-bold uppercase tracking-widest text-accent">02</p>
            <h2 className="mt-1.5 font-display text-xl font-semibold text-ink">
              Tự động đếm Nam / Nữ
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-ink-secondary">
              Khóa slot bằng Transaction chống vượt người, tự tổng hợp bảng size áo dài S–3XL theo
              từng show.
            </p>
          </div>
          <div className="rounded-2xl border border-line bg-surface p-5 shadow-[0_8px_24px_rgba(236,93,136,0.05)] dark:shadow-none">
            <p className="text-xs font-bold uppercase tracking-widest text-accent">03</p>
            <h2 className="mt-1.5 font-display text-xl font-semibold text-ink">
              Kết nối mượt với Zalo
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-ink-secondary">
              Đăng nhập 1 chạm bằng Zalo, thẻ xem trước Open Graph rõ ràng và xuất danh sách đã duyệt
              dán vào group show.
            </p>
          </div>
        </section>
      </main>

      <footer className="border-t border-line py-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] text-center text-xs text-ink-secondary">
        © 2026 Hoài Thương Wedding · Hệ thống Quản lý Nhân sự Bưng Quả
      </footer>
    </div>
  );
}
