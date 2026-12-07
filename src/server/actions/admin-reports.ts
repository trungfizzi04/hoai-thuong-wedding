"use server";

import { eq } from "drizzle-orm";
import { formatVietnamDateTime, formatVnd } from "@/lib/utils";
import { requireAdmin } from "@/server/dal/auth";
import { getMonthlyReportData } from "@/server/dal/reports";
import { getDb } from "@/server/db";
import { shows } from "@/server/db/schema";
import { logAuditEvent } from "@/server/services/audit";
import {
  createGoogleDocsContract,
  getGoogleAutomationConfig,
  isGoogleAutomationConfigured,
  syncReportToGoogleSheet,
} from "@/server/services/google-automation";

export async function syncReportToGoogleSheetAction(input: {
  year: number;
  month: number;
}): Promise<{
  ok: boolean;
  error?: string;
  message?: string;
  sheetUrl?: string;
  notConfigured?: boolean;
}> {
  const admin = await requireAdmin();

  if (!isGoogleAutomationConfigured()) {
    return {
      ok: false,
      notConfigured: true,
      error:
        "Chưa cấu hình GOOGLE_AUTOMATION_WEBHOOK_URL trên server. Bạn vẫn có thể bấm 'Xuất CSV/Excel' ngay hoặc xem docs/google-automation-guide.md để gắn Google Sheet trong 3 phút.",
    };
  }

  try {
    const report = await getMonthlyReportData(input.year, input.month);
    const result = await syncReportToGoogleSheet(report);
    const db = getDb();

    await logAuditEvent(db, {
      actorUserId: admin.user.id,
      action: "SYNC_GOOGLE_SHEETS",
      targetType: "USER",
      targetId: admin.user.id,
      metadata: {
        year: input.year,
        month: input.month,
        showCount: report.shows.length,
      },
    });

    const cfg = getGoogleAutomationConfig();
    return {
      ok: true,
      message: `Đã đồng bộ ${result.syncedCount ?? report.shows.length} show sang Google Sheets thành công!`,
      sheetUrl: result.sheetUrl || cfg.sheetUrl || undefined,
    };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Đồng bộ Google Sheets thất bại.",
    };
  }
}

export async function generateShowContractAction(showId: string): Promise<{
  ok: boolean;
  error?: string;
  message?: string;
  docUrl?: string;
  pdfUrl?: string;
  notConfigured?: boolean;
}> {
  const admin = await requireAdmin();

  if (!isGoogleAutomationConfigured()) {
    return {
      ok: false,
      notConfigured: true,
      error:
        "Chưa kết nối Google Docs Webhook. Bạn có thể bấm 'Xem & In Hợp Đồng (PDF)' ngay hoặc cấu hình theo docs/google-automation-guide.md.",
    };
  }

  const db = getDb();
  const [show] = await db.select().from(shows).where(eq(shows.id, showId)).limit(1);
  if (!show) {
    return { ok: false, error: "Không tìm thấy show." };
  }

  try {
    const result = await createGoogleDocsContract({
      showId: show.id,
      showTitle: show.title,
      gatherDateTime: formatVietnamDateTime(show.gatherAt),
      endDateTime: formatVietnamDateTime(show.endAt),
      address: show.address,
      district: show.district,
      clientName: show.clientName || "Quý Khách Hàng",
      clientPhone: show.clientPhone || "—",
      requiredMale: show.requiredMale,
      requiredFemale: show.requiredFemale,
      dressCode: show.dressCode,
      totalRevenueText: show.totalRevenue !== null ? formatVnd(show.totalRevenue) : "Theo thỏa thuận",
      notes: show.notes || "Không có ghi chú thêm.",
    });

    await logAuditEvent(db, {
      actorUserId: admin.user.id,
      action: "GENERATE_CONTRACT_DOC",
      targetType: "SHOW",
      targetId: show.id,
      metadata: { fileName: result.fileName ?? null },
    });

    return {
      ok: true,
      message: "Đã tự động tạo Hợp đồng Google Docs thành công!",
      docUrl: result.docUrl,
      pdfUrl: result.pdfUrl,
    };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Không tạo được hợp đồng Google Docs.",
    };
  }
}
