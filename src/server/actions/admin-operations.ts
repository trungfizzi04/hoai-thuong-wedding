"use server";

import { and, eq, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { normalizeAoDaiHandoff } from "@/lib/ao-dai-handoff";
import { requireAdmin } from "@/server/dal/auth";
import { getDb } from "@/server/db";
import {
  registrations,
  shows,
  staffProfiles,
  type AoDaiHandoffSlotKey,
  type AttendanceStatus,
} from "@/server/db/schema";
import { logAuditEvent } from "@/server/services/audit";

const ATTENDANCE_SCORE: Record<AttendanceStatus, number> = {
  NONE: 0,
  ON_TIME: 5,
  LATE: -5,
  NO_SHOW: -20,
};

const markAttendanceSchema = z.object({
  showId: z.string().uuid(),
  registrationId: z.string().uuid(),
  attendanceStatus: z.enum(["NONE", "ON_TIME", "LATE", "NO_SHOW"]),
});

export interface OperationActionResult {
  ok: boolean;
  error?: string;
  message?: string;
}

/**
 * 1-tap attendance marking by Admin (idempotent delta scoring):
 * - ON_TIME: +5, LATE: -5, NO_SHOW: -20, NONE: 0 (undo)
 * - Reputation & noShowCount are strictly Admin-internal.
 */
export async function markAttendanceAction(input: {
  showId: string;
  registrationId: string;
  attendanceStatus: AttendanceStatus;
}): Promise<OperationActionResult> {
  const admin = await requireAdmin();
  const parsed = markAttendanceSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: "Dữ liệu điểm danh không hợp lệ." };
  }

  const { showId, registrationId, attendanceStatus: nextAttendance } = parsed.data;
  const db = getDb();

  const [reg] = await db
    .select()
    .from(registrations)
    .where(and(eq(registrations.id, registrationId), eq(registrations.showId, showId)))
    .limit(1);

  if (!reg) {
    return { ok: false, error: "Không tìm thấy đơn đăng ký." };
  }
  if (reg.status !== "APPROVED" && reg.status !== "NO_SHOW") {
    return { ok: false, error: "Chỉ có thể điểm danh nhân sự đã được duyệt đi show." };
  }

  const prevAttendance: AttendanceStatus = reg.attendanceStatus ?? "NONE";
  if (prevAttendance === nextAttendance) {
    return { ok: true, message: "Trạng thái điểm danh giữ nguyên." };
  }

  const scoreDelta = ATTENDANCE_SCORE[nextAttendance] - ATTENDANCE_SCORE[prevAttendance];
  const noShowDelta =
    (nextAttendance === "NO_SHOW" ? 1 : 0) - (prevAttendance === "NO_SHOW" ? 1 : 0);
  const nextRegStatus = nextAttendance === "NO_SHOW" ? "NO_SHOW" : "APPROVED";
  const now = new Date();

  await db.transaction(async (tx) => {
    await tx
      .update(registrations)
      .set({
        status: nextRegStatus,
        attendanceStatus: nextAttendance,
        attendanceMarkedAt: nextAttendance === "NONE" ? null : now,
        updatedAt: now,
      })
      .where(eq(registrations.id, reg.id));

    if (scoreDelta !== 0 || noShowDelta !== 0) {
      await tx
        .update(staffProfiles)
        .set({
          reputationScore: sql`GREATEST(0, ${staffProfiles.reputationScore} + ${scoreDelta})`,
          noShowCount: sql`GREATEST(0, ${staffProfiles.noShowCount} + ${noShowDelta})`,
          updatedAt: now,
        })
        .where(eq(staffProfiles.userId, reg.userId));
    }

    await logAuditEvent(tx, {
      actorUserId: admin.user.id,
      action: "MARK_ATTENDANCE",
      targetType: "REGISTRATION",
      targetId: reg.id,
      metadata: {
        showId,
        staffUserId: reg.userId,
        previousAttendance: prevAttendance,
        nextAttendance,
        scoreDelta,
        noShowDelta,
      },
    });
  });

  revalidatePath(`/admin/shows/${showId}`);
  revalidatePath("/admin/staff");

  const labels: Record<AttendanceStatus, string> = {
    NONE: "Đã bỏ chấm công",
    ON_TIME: "Đã điểm danh Đúng giờ (+5 uy tín nội bộ)",
    LATE: "Đã đánh dấu Đi trễ (-5 uy tín nội bộ)",
    NO_SHOW: "Đã đánh dấu Bỏ show / NO_SHOW (-20 uy tín nội bộ)",
  };
  return { ok: true, message: labels[nextAttendance] };
}

const updateAoDaiSchema = z.object({
  showId: z.string().uuid(),
  mode: z.enum(["COMBINED", "SPLIT"]).optional(),
  slot: z.enum(["combined", "male", "female"]).optional(),
  assigneeUserId: z.string().uuid().nullable().optional(),
  status: z.enum(["PENDING", "PICKED_UP", "RETURNED"]).optional(),
  accessoryNote: z.string().max(400).nullable().optional(),
});

/**
 * Admin updates Ao Dai handoff mode (COMBINED vs SPLIT Male/Female),
 * representative assignee, pickup/return status, and optional accessory note.
 */
export async function updateAoDaiHandoffAction(input: {
  showId: string;
  mode?: "COMBINED" | "SPLIT";
  slot?: AoDaiHandoffSlotKey;
  assigneeUserId?: string | null;
  status?: "PENDING" | "PICKED_UP" | "RETURNED";
  accessoryNote?: string | null;
}): Promise<OperationActionResult> {
  const admin = await requireAdmin();
  const parsed = updateAoDaiSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: "Thông tin giao/trả áo dài chưa hợp lệ." };
  }

  const { showId, mode, slot, assigneeUserId, status, accessoryNote } = parsed.data;
  const db = getDb();

  const [show] = await db.select().from(shows).where(eq(shows.id, showId)).limit(1);
  if (!show) {
    return { ok: false, error: "Không tìm thấy show." };
  }

  const current = normalizeAoDaiHandoff(show.aoDaiHandoff);
  if (mode) {
    current.mode = mode;
  }

  const nowIso = new Date().toISOString();

  if (slot) {
    const target = { ...current[slot] };

    if (assigneeUserId !== undefined) {
      if (assigneeUserId === null) {
        target.assigneeUserId = null;
        target.assigneeName = null;
      } else {
        const [profile] = await db
          .select({ fullName: staffProfiles.fullName })
          .from(staffProfiles)
          .where(eq(staffProfiles.userId, assigneeUserId))
          .limit(1);
        target.assigneeUserId = assigneeUserId;
        target.assigneeName = profile?.fullName ?? "Nhân sự đại diện";
      }
    }

    if (status !== undefined) {
      target.status = status;
      if (status === "PENDING") {
        target.pickedUpAt = null;
        target.returnedAt = null;
      } else if (status === "PICKED_UP") {
        target.pickedUpAt = target.pickedUpAt ?? nowIso;
        target.returnedAt = null;
      } else if (status === "RETURNED") {
        target.pickedUpAt = target.pickedUpAt ?? nowIso;
        target.returnedAt = nowIso;
      }
    }

    if (accessoryNote !== undefined) {
      const cleaned = accessoryNote?.trim() || null;
      target.accessoryNote = cleaned;
    }

    current[slot] = target;
  }

  await db.transaction(async (tx) => {
    await tx.update(shows).set({ aoDaiHandoff: current }).where(eq(shows.id, showId));
    await logAuditEvent(tx, {
      actorUserId: admin.user.id,
      action: "UPDATE_AO_DAI_HANDOFF",
      targetType: "SHOW",
      targetId: showId,
      metadata: { mode: current.mode, slot: slot ?? null, status: status ?? null },
    });
  });

  revalidatePath(`/admin/shows/${showId}`);
  revalidatePath("/staff/schedule");
  return { ok: true, message: "Đã cập nhật trạng thái giao/trả áo dài." };
}
