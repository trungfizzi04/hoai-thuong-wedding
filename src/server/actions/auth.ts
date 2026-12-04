"use server";

import bcrypt from "bcryptjs";
import { eq } from "drizzle-orm";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { sanitizeNextPath } from "@/lib/security/redirect";
import { adminLoginSchema } from "@/lib/validations/auth";
import {
  ADMIN_SESSION_DAYS,
  clearSessionCookie,
  createDbSession,
  requireAdmin,
  requireUser,
  revokeAllUserSessions,
  revokeSessionByRawToken,
  SESSION_COOKIE_NAME,
  setSessionCookie,
} from "@/server/dal/auth";
import { getDb } from "@/server/db";
import { users } from "@/server/db/schema";
import { logAuditEvent } from "@/server/services/audit";
import {
  checkLoginRateLimit,
  clearFailedLogin,
  recordFailedLogin,
} from "@/server/services/rate-limit";

export interface ActionResult {
  ok: boolean;
  error?: string;
  message?: string;
  redirectTo?: string;
}

const changeAdminPasswordSchema = z
  .object({
    currentPassword: z.string().min(1, "Vui lòng nhập mật khẩu hiện tại."),
    newPassword: z
      .string()
      .min(10, "Mật khẩu mới tối thiểu 10 ký tự.")
      .max(100, "Mật khẩu tối đa 100 ký tự.")
      .regex(/[A-Za-z]/, "Mật khẩu mới cần có ít nhất 1 chữ cái.")
      .regex(/[0-9]/, "Mật khẩu mới cần có ít nhất 1 chữ số."),
    confirmPassword: z.string().min(1, "Vui lòng xác nhận mật khẩu mới."),
  })
  .refine((d) => d.newPassword === d.confirmPassword, {
    message: "Mật khẩu xác nhận không khớp.",
    path: ["confirmPassword"],
  });

async function getClientIp(): Promise<string> {
  const headerList = await headers();
  const forwarded = headerList.get("x-forwarded-for");
  if (forwarded) {
    return forwarded.split(",")[0]?.trim() || "unknown";
  }
  return headerList.get("x-real-ip")?.trim() || "unknown";
}

export async function loginAdminAction(input: {
  username: string;
  password: string;
  nextPath?: string;
}): Promise<ActionResult> {
  const parsed = adminLoginSchema.safeParse({
    username: input.username,
    password: input.password,
  });

  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message || "Thông tin chưa hợp lệ." };
  }

  const username = parsed.data.username.toLowerCase();
  const { password } = parsed.data;
  const ipAddress = await getClientIp();
  const rateKey = `admin:${username}`;

  const rateLimit = await checkLoginRateLimit(rateKey, ipAddress);
  if (!rateLimit.allowed) {
    const minutes = Math.max(1, Math.ceil((rateLimit.retryAfterSeconds ?? 60) / 60));
    return {
      ok: false,
      error: `Nhập sai quá nhiều lần. Vui lòng thử lại sau ${minutes} phút.`,
    };
  }

  if (rateLimit.delayMs > 0) {
    await new Promise((resolve) => setTimeout(resolve, rateLimit.delayMs));
  }

  const db = getDb();
  const [user] = await db
    .select()
    .from(users)
    .where(eq(users.username, username))
    .limit(1);

  if (!user || !user.passwordHash || user.role !== "ADMIN") {
    await recordFailedLogin(rateKey, ipAddress);
    await logAuditEvent(db, {
      actorUserId: user?.id ?? null,
      action: "ADMIN_LOGIN_FAILED",
      targetType: "USER",
      targetId: user?.id ?? null,
      metadata: { username, ipAddress, reason: "INVALID_CREDENTIALS" },
    });
    return { ok: false, error: "Tên đăng nhập hoặc mật khẩu Quản trị không đúng." };
  }

  if (user.status !== "ACTIVE") {
    await logAuditEvent(db, {
      actorUserId: user.id,
      action: "ADMIN_LOGIN_FAILED",
      targetType: "USER",
      targetId: user.id,
      metadata: { username, ipAddress, reason: "ACCOUNT_INACTIVE" },
    });
    return { ok: false, error: "Tài khoản Quản trị đang bị khóa." };
  }

  const passwordValid = await bcrypt.compare(password, user.passwordHash);
  if (!passwordValid) {
    await recordFailedLogin(rateKey, ipAddress);
    await logAuditEvent(db, {
      actorUserId: user.id,
      action: "ADMIN_LOGIN_FAILED",
      targetType: "USER",
      targetId: user.id,
      metadata: { username, ipAddress, reason: "WRONG_PASSWORD" },
    });
    return { ok: false, error: "Tên đăng nhập hoặc mật khẩu Quản trị không đúng." };
  }

  await clearFailedLogin(rateKey, ipAddress);
  const { rawToken, expiresAt } = await createDbSession(user.id, ADMIN_SESSION_DAYS);
  await setSessionCookie(rawToken, expiresAt);

  await logAuditEvent(db, {
    actorUserId: user.id,
    action: "ADMIN_LOGIN_SUCCESS",
    targetType: "USER",
    targetId: user.id,
    metadata: { username, ipAddress, ttlDays: ADMIN_SESSION_DAYS },
  });

  const target = sanitizeNextPath(input.nextPath, "/admin", "/admin");
  return { ok: true, redirectTo: target };
}

/**
 * Staff password login is permanently disabled — Staff authenticate exclusively via Zalo OAuth v4.
 */
export async function loginWithPasswordAction(_input: {
  phone: string;
  password: string;
  nextPath?: string;
}): Promise<ActionResult> {
  void _input;
  return {
    ok: false,
    error: "Đăng nhập bằng mật khẩu cho Nhân sự đã tắt. Vui lòng đăng nhập 1 chạm bằng Zalo.",
  };
}

/**
 * Staff password invite activation is disabled — Staff activate invites exclusively via Zalo OAuth v4.
 */
export async function activateInviteWithPasswordAction(_input: {
  token: string;
  password: string;
  confirmPassword: string;
}): Promise<ActionResult> {
  void _input;
  return {
    ok: false,
    error: "Kích hoạt bằng mật khẩu đã tắt. Vui lòng bấm kích hoạt trực tiếp bằng Zalo.",
  };
}

export async function changeAdminPasswordAction(input: {
  currentPassword: string;
  newPassword: string;
  confirmPassword: string;
}): Promise<ActionResult> {
  const admin = await requireAdmin();
  const parsed = changeAdminPasswordSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message || "Thông tin chưa hợp lệ." };
  }

  if (!admin.user.passwordHash) {
    return { ok: false, error: "Tài khoản này chưa được thiết lập mật khẩu." };
  }

  const valid = await bcrypt.compare(parsed.data.currentPassword, admin.user.passwordHash);
  if (!valid) {
    return { ok: false, error: "Mật khẩu hiện tại không đúng." };
  }

  if (parsed.data.currentPassword === parsed.data.newPassword) {
    return { ok: false, error: "Mật khẩu mới phải khác mật khẩu hiện tại." };
  }

  const nextHash = await bcrypt.hash(parsed.data.newPassword, 12);
  const db = getDb();

  await db
    .update(users)
    .set({ passwordHash: nextHash })
    .where(eq(users.id, admin.user.id));

  // Revoke ALL existing sessions across all devices, then issue a fresh session for current device
  await revokeAllUserSessions(admin.user.id);
  const { rawToken, expiresAt } = await createDbSession(admin.user.id, ADMIN_SESSION_DAYS);
  await setSessionCookie(rawToken, expiresAt);

  await logAuditEvent(db, {
    actorUserId: admin.user.id,
    action: "ADMIN_CHANGE_PASSWORD",
    targetType: "USER",
    targetId: admin.user.id,
  });

  return {
    ok: true,
    message: "Đã đổi mật khẩu thành công và đăng xuất toàn bộ thiết bị khác.",
  };
}

export async function logoutAllDevicesAction() {
  const auth = await requireUser();
  const db = getDb();
  await revokeAllUserSessions(auth.user.id);
  await logAuditEvent(db, {
    actorUserId: auth.user.id,
    action: "LOGOUT_ALL_DEVICES",
    targetType: "USER",
    targetId: auth.user.id,
  });
  await clearSessionCookie();
  redirect(auth.user.role === "ADMIN" ? "/admin/login" : "/login");
}

export async function logoutAction() {
  const cookieStore = await cookies();
  const rawToken = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (rawToken) {
    await revokeSessionByRawToken(rawToken);
  }
  await clearSessionCookie();
  redirect("/login");
}
