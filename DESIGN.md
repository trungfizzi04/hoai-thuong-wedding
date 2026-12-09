# DESIGN.md — Hoài Thương Wedding (Mix A × B: Kreva Clean × Blush Gradient)

## 1. Brand & Aesthetic
- **Product**: Hoài Thương Wedding — Nền tảng quản lý & đăng ký nhân sự bưng quả (Tray-Bearer) tại **Đà Nẵng**.
- **Style**: **Concept Mix A × B** — Kết hợp **bố cục tối giản, trực quan của Kreva Clean** (Header 3 phần, lưới 4×2 ô lọc nhanh, card ngang có khối ngày-giờ nổi bật, chấm active dưới bottom nav) với **bảng màu chuyển sắc Blush Gradient** (hồng phấn chuyển kem ấm, điểm nhấn hồng `#EC5D88`, và trạng thái Active tương phản cao đen `#111111` chữ trắng).

## 2. Color Tokens (`src/app/globals.css`)
| Token | Light Mode (Default) | Dark Mode (`:root.dark`) | Usage |
|---|---|---|---|
| `--canvas-gradient` | `180deg, #FFF3F6 → #FDF8F5 → #FAF8F4` | `180deg, #1D1519 → #171315 → #141113` | Main page canvas |
| `--paper` | `#FAF8F4` | `#141113` | Fallback & inset surfaces |
| `--surface` | `#FFFFFF` | `#1F191C` | Cards, filter tiles, sidebar, bottom nav |
| `--ink` | `#111111` | `#FAF8F4` | Primary text & **Active Pill/Tile background** |
| `--ink-secondary` | `#6B6568` | `#B4A7AD` | Secondary metadata, dates, addresses |
| `--line` | `#F2E4E8` | `#33272D` | 1px subtle card/input borders |
| `--line-strong` | `#E8CCD5` | `#493840` | Hover borders, outline buttons |
| `--accent` | `#EC5D88` | `#F27298` | Primary CTA pills, wage highlights, brand accent, active nav dot |
| `--accent-hover` | `#D94B77` | `#E55B84` | Primary CTA hover |
| `--accent-soft` | `#FCE7EE` | `#311D25` | Soft pink badges, date thumbnails, icon tints |
| `--danger` | `#D94862` | `#E05A72` | Destructive actions & errors |

### Semantic Financial & Chart Palette (Reports & Analytics)
| Semantic Role | Color Hex | Usage |
|---|---|---|
| **Profit / Positive / Completed** | `#10B981` (Emerald-500) | Lợi nhuận ước tính, biên lợi nhuận %, tiến độ đã trả cát-xê, show hoàn thành |
| **Expense / Payroll / Pending** | `#F59E0B` (Amber-500) | Chi phí cát-xê, cát-xê chưa thanh toán, show đang tuyển |
| **Revenue / Brand Accent** | `#EC5D88` (Brand Blush) | Tổng doanh thu, cột doanh thu theo tháng/quận, show đủ đội hình |

## 3. Typography (`src/app/layout.tsx`)
- **Display (`font-display`)**: `Bricolage Grotesque` (500 / 600 / 700, Vietnamese subset, `letter-spacing: -0.02em`) — headings use `font-semibold` (600) to avoid faux-bold diacritic distortion.
- **Body & UI (`font-sans`)**: `Plus Jakarta Sans` (400 / 500 / 600 / 700, Vietnamese subset, `tabular-nums` for VND currency, dates, and slot counters).

## 4. Responsive Architecture (3 Tiers) & Cross-OS Mobile Rules
- **Mobile (`< 768px`, `390×844` Zalo WebView)**: 1-column layout, 4×2 quick filter tiles on `/staff`, fixed bottom nav with `#EC5D88` dot indicator, fixed bottom CTA on `/shows/[id]`.
- **Tablet (`md: 768px–1023px`, `820×1180` iPad)**: Top nav replaces bottom nav (`md:hidden`), 2-column show grid, 3-column Admin KPI grid, compact `md:w-52` Admin sidebar.
- **Desktop (`lg: ≥ 1024px`, `1440×900`)**: `lg:w-64` Admin sidebar with `#111111` active pill, 8×1 single-row filter bar on `/staff`, 2-column sticky summary layouts on `/shows/[id]` and `/admin/shows/[id]`.
- **iOS (Safari / Zalo iOS) & Android (Chrome / Samsung Internet / Zalo Android)**:
  - `viewportFit: "cover"` + `themeColor` (Light `#FFF3F6`, Dark `#1D1519`) for safe-area insets.
  - `text-base md:text-sm` (16px on mobile) on all inputs/textareas to prevent iOS Safari auto-zoom.
  - `min-h-dvh` & `max-h-[85dvh]` for dynamic mobile address bars and virtual keyboards.
  - `overflow-x: clip` (preserves `position: sticky`) and `touch-action: manipulation`.
