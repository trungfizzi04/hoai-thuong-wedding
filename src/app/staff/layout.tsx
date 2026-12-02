import Link from "next/link";
import { LogOut, MapPin } from "lucide-react";
import { BrandMark } from "@/components/brand-mark";
import { ShellNav } from "@/components/nav/shell-nav";
import { ThemeToggle } from "@/components/theme/theme-toggle";
import { logoutAction } from "@/server/actions/auth";

export default function StaffLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="bg-blush-canvas flex min-h-dvh flex-col text-ink">
      <header className="sticky top-0 z-30 border-b border-line bg-surface/95 backdrop-blur">
        <div className="mx-auto flex w-full max-w-6xl items-center justify-between gap-3 px-4 py-3 md:px-6 lg:px-8">
          <Link href="/staff" className="flex shrink-0 items-center gap-2.5">
            <BrandMark className="h-9 w-9 text-base" />
            <div className="hidden sm:block">
              <p className="font-display text-lg font-semibold leading-none md:text-xl">
                Hoài Thương
              </p>
              <p className="mt-0.5 text-[11px] uppercase tracking-widest text-ink-secondary">
                Cổng nhân sự
              </p>
            </div>
          </Link>

          {/* Center location chip on Mobile (Kreva Clean header), horizontal nav on Tablet/Desktop */}
          <div className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface px-3 py-1.5 text-xs font-semibold text-ink md:hidden">
            <MapPin className="h-3.5 w-3.5 text-accent" />
            <span>TP. Hồ Chí Minh</span>
          </div>

          <ShellNav variant="staff" placement="top" />

          <div className="flex shrink-0 items-center gap-2">
            <ThemeToggle />
            <form action={logoutAction}>
              <button
                type="submit"
                aria-label="Đăng xuất"
                className="inline-flex h-10 items-center justify-center gap-1.5 rounded-full border border-line bg-surface px-3 text-xs font-medium text-ink-secondary transition-colors hover:bg-accent-soft/60 hover:text-ink"
              >
                <LogOut className="h-4 w-4" />
                <span className="hidden lg:inline">Thoát</span>
              </button>
            </form>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-5 pb-28 md:px-6 md:py-8 md:pb-12 lg:px-8 lg:py-10">
        {children}
      </main>

      <ShellNav variant="staff" placement="bottom" />
    </div>
  );
}
