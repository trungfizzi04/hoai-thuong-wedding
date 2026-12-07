import { eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { formatVietnamDateTime, formatVnd } from "@/lib/utils";
import { getCurrentUser } from "@/server/dal/auth";
import { getDb } from "@/server/db";
import { shows } from "@/server/db/schema";

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/**
 * GET /api/admin/shows/[id]/contract-preview
 * Printable A4 HTML customer contract (Save as PDF via browser) — works out-of-the-box even before Google Docs webhook is configured.
 */
export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const auth = await getCurrentUser();
  if (!auth || auth.user.role !== "ADMIN" || auth.user.status !== "ACTIVE") {
    return NextResponse.json({ error: "Chỉ Quản trị viên được phép xem hợp đồng." }, { status: 403 });
  }

  const { id } = await context.params;
  if (!UUID_REGEX.test(id)) {
    return NextResponse.json({ error: "Show không hợp lệ." }, { status: 400 });
  }

  const db = getDb();
  const [show] = await db.select().from(shows).where(eq(shows.id, id)).limit(1);
  if (!show) {
    return NextResponse.json({ error: "Không tìm thấy show." }, { status: 404 });
  }

  const today = new Intl.DateTimeFormat("vi-VN", {
    timeZone: "Asia/Ho_Chi_Minh",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  }).format(new Date());

  const formationParts: string[] = [];
  if (show.requiredMale > 0) formationParts.push(`${show.requiredMale} Nam`);
  if (show.requiredFemale > 0) formationParts.push(`${show.requiredFemale} Nữ`);
  const formation = formationParts.join(" + ") || "Theo thỏa thuận";

  const html = `<!DOCTYPE html>
<html lang="vi">
<head>
  <meta charset="utf-8" />
  <title>Hợp Đồng Dịch Vụ Bưng Quả — ${escapeHtml(show.title)}</title>
  <style>
    body { font-family: "Times New Roman", serif; color: #111; max-width: 780px; margin: 28px auto; padding: 0 24px; line-height: 1.65; }
    .toolbar { display: flex; justify-content: flex-end; gap: 8px; margin-bottom: 18px; font-family: system-ui, sans-serif; }
    .btn { background: #ec5d88; color: #fff; border: none; border-radius: 999px; padding: 10px 20px; font-weight: 600; cursor: pointer; }
    .header { text-align: center; margin-bottom: 24px; }
    .header h1 { font-size: 20px; margin: 12px 0 4px; text-transform: uppercase; }
    .box { border: 1px solid #ddd; border-radius: 8px; padding: 16px 20px; margin: 16px 0; }
    table { width: 100%; border-collapse: collapse; margin-top: 8px; }
    td { padding: 6px 8px; vertical-align: top; border-bottom: 1px solid #eee; }
    td.label { width: 34%; font-weight: bold; }
    .sigs { display: flex; justify-content: space-between; margin-top: 44px; text-align: center; }
    .sig-col { width: 45%; }
    @media print { .toolbar { display: none; } body { margin: 0; } }
  </style>
</head>
<body>
  <div class="toolbar">
    <button class="btn" onclick="window.print()">In / Lưu thành PDF</button>
  </div>
  <div class="header">
    <div><strong>CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM</strong></div>
    <div>Độc lập - Tự do - Hạnh phúc</div>
    <div>——————</div>
    <h1>HỢP ĐỒNG DỊCH VỤ ĐỘI NGŨ BƯNG QUẢ CƯỚI HỎI</h1>
    <div>Số: HTW-${escapeHtml(show.id.slice(0, 8).toUpperCase())} · TP. Hồ Chí Minh, ngày ${escapeHtml(today)}</div>
  </div>

  <p><strong>BÊN A (KHÁCH HÀNG):</strong> ${escapeHtml(show.clientName || "................................................")} · SĐT: ${escapeHtml(show.clientPhone || "........................")}</p>
  <p><strong>BÊN B (ĐƠN VỊ CUNG CẤP):</strong> <strong>HOÀI THƯƠNG WEDDING</strong> — Dịch vụ Đội ngũ Bưng Quả Chuyên Nghiệp TP. Hồ Chí Minh.</p>

  <div class="box">
    <strong>ĐIỀU 1: NỘI DUNG &amp; LỊCH TRÌNH THỰC HIỆN</strong>
    <table>
      <tr><td class="label">Tên sự kiện / Buổi lễ</td><td>${escapeHtml(show.title)}</td></tr>
      <tr><td class="label">Thời gian có mặt</td><td>${escapeHtml(formatVietnamDateTime(show.gatherAt))} (Dự kiến kết thúc: ${escapeHtml(formatVietnamDateTime(show.endAt))})</td></tr>
      <tr><td class="label">Địa điểm thực hiện</td><td>${escapeHtml(show.address)}, ${escapeHtml(show.district)}</td></tr>
      <tr><td class="label">Đội hình nhân sự</td><td>${escapeHtml(formation)}</td></tr>
      <tr><td class="label">Trang phục chuẩn bị</td><td>${escapeHtml(show.dressCode)}</td></tr>
      <tr><td class="label">Tổng giá trị dịch vụ</td><td><strong>${escapeHtml(show.totalRevenue !== null ? formatVnd(show.totalRevenue) : "Theo thỏa thuận")}</strong></td></tr>
      <tr><td class="label">Ghi chú bổ sung</td><td>${escapeHtml(show.notes || "Không có")}</td></tr>
    </table>
  </div>

  <p><strong>ĐIỀU 2: CAM KẾT THỰC HIỆN</strong></p>
  <p>1. Bên B cam kết bố trí đội hình bưng quả đồng đều, đúng tác phong nghi lễ cưới hỏi, có mặt đúng giờ và trang phục chỉn chu theo Điều 1.</p>
  <p>2. Bên A xác nhận thông tin thời gian, địa điểm chính xác và thanh toán đầy đủ giá trị dịch vụ ngay sau khi hoàn thành nghi lễ (hoặc theo thỏa thuận đặt cọc).</p>

  <div class="sigs">
    <div class="sig-col">
      <strong>ĐẠI DIỆN BÊN A</strong><br/><em>(Ký và ghi rõ họ tên)</em>
    </div>
    <div class="sig-col">
      <strong>ĐẠI DIỆN BÊN B — HOÀI THƯƠNG WEDDING</strong><br/><em>(Ký và ghi rõ họ tên)</em>
    </div>
  </div>
</body>
</html>`;

  return new NextResponse(html, {
    status: 200,
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "no-store",
    },
  });
}
