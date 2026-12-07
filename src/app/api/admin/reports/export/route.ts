import { NextResponse } from "next/server";
import { formatVietnamDateTime } from "@/lib/utils";
import { getCurrentUser } from "@/server/dal/auth";
import { getMonthlyReportData } from "@/server/dal/reports";

function csvEscape(val: string | number | null | undefined): string {
  const s = val === null || val === undefined ? "" : String(val);
  if (s.includes(",") || s.includes('"') || s.includes("\n")) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

/**
 * GET /api/admin/reports/export?year=2026&month=12 (month=0 exports full year)
 * Exports UTF-8 with BOM CSV so Microsoft Excel & Google Sheets display Vietnamese accents cleanly.
 */
export async function GET(request: Request) {
  const auth = await getCurrentUser();
  if (!auth || auth.user.role !== "ADMIN" || auth.user.status !== "ACTIVE") {
    return NextResponse.json({ error: "Chỉ Quản trị viên được phép xuất báo cáo." }, { status: 403 });
  }

  const url = new URL(request.url);
  const now = new Date();
  const yearRaw = Number.parseInt(url.searchParams.get("year") ?? String(now.getFullYear()), 10);
  const monthRaw = Number.parseInt(url.searchParams.get("month") ?? String(now.getMonth() + 1), 10);

  const year = Number.isInteger(yearRaw) && yearRaw >= 2024 && yearRaw <= 2100 ? yearRaw : now.getFullYear();
  const month = Number.isInteger(monthRaw) && monthRaw >= 0 && monthRaw <= 12 ? monthRaw : now.getMonth() + 1;

  const report = await getMonthlyReportData(year, month);

  const headers = [
    "Mã Show",
    "Tên Show",
    "Giờ có mặt",
    "Khu vực",
    "Địa chỉ",
    "Trạng thái",
    "Khách hàng",
    "SĐT Khách",
    "Đội Nam (Duyệt/Cần)",
    "Đội Nữ (Duyệt/Cần)",
    "Cát-xê/người (VNĐ)",
    "Chi cát-xê thực tế (VNĐ)",
    "Chi cát-xê dự kiến (VNĐ)",
    "Tổng thu khách (VNĐ)",
    "Lợi nhuận ước tính (VNĐ)",
  ];

  const rows = report.shows.map((s) =>
    [
      s.id.slice(0, 8),
      s.title,
      formatVietnamDateTime(s.gatherAt),
      s.district,
      s.address,
      s.status,
      s.clientName ?? "",
      s.clientPhone ?? "",
      `${s.approvedMale}/${s.requiredMale}`,
      `${s.approvedFemale}/${s.requiredFemale}`,
      s.wagePerPerson,
      s.actualPayroll,
      s.plannedPayroll,
      s.totalRevenue ?? "",
      s.estimatedProfit ?? "",
    ]
      .map(csvEscape)
      .join(","),
  );

  // UTF-8 BOM + CRLF for Excel compatibility
  const csvContent = "\uFEFF" + [headers.map(csvEscape).join(","), ...rows].join("\r\n");
  const suffix = month === 0 ? `nam-${year}` : `thang-${String(month).padStart(2, "0")}-${year}`;

  return new NextResponse(csvContent, {
    status: 200,
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="hoai-thuong-bao-cao-${suffix}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
