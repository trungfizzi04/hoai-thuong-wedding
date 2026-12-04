import { eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { normalizeAoDaiHandoff } from "@/lib/ao-dai-handoff";
import { detectValidImageFormat } from "@/lib/security/image-magic";
import { getCurrentUser } from "@/server/dal/auth";
import { getDb } from "@/server/db";
import { shows, type AoDaiHandoffSlotKey } from "@/server/db/schema";
import {
  buildSignedAuthenticatedPhotoUrl,
  deleteAuthenticatedStaffPhoto,
  isCloudinaryConfigured,
  MAX_PHOTO_BYTES,
  uploadAuthenticatedAoDaiProof,
} from "@/server/lib/cloudinary";
import { logAuditEvent } from "@/server/services/audit";

const VALID_SLOTS = new Set<AoDaiHandoffSlotKey>(["combined", "male", "female"]);
const ALLOWED_MIME_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);
const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function canAccessSlot(
  userId: string,
  role: string,
  assigneeUserId: string | null,
): boolean {
  return role === "ADMIN" || (assigneeUserId !== null && assigneeUserId === userId);
}

/**
 * GET /api/shows/[id]/ao-dai-proof?slot=combined|male|female
 * Private authenticated proxy: accessible only to Admin or the assigned representative staff.
 */
export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const auth = await getCurrentUser();
  if (!auth) {
    return NextResponse.json({ error: "Bạn cần đăng nhập." }, { status: 401 });
  }

  const { id } = await context.params;
  if (!UUID_REGEX.test(id)) {
    return NextResponse.json({ error: "Show không hợp lệ." }, { status: 400 });
  }

  const url = new URL(request.url);
  const slot = url.searchParams.get("slot") as AoDaiHandoffSlotKey | null;
  if (!slot || !VALID_SLOTS.has(slot)) {
    return NextResponse.json({ error: "Thiếu hoặc sai đầu mối áo dài." }, { status: 400 });
  }

  const db = getDb();
  const [show] = await db
    .select({ aoDaiHandoff: shows.aoDaiHandoff })
    .from(shows)
    .where(eq(shows.id, id))
    .limit(1);

  if (!show) {
    return NextResponse.json({ error: "Không tìm thấy show." }, { status: 404 });
  }

  const handoff = normalizeAoDaiHandoff(show.aoDaiHandoff);
  const target = handoff[slot];

  if (!canAccessSlot(auth.user.id, auth.user.role, target.assigneeUserId)) {
    return NextResponse.json({ error: "Bạn không có quyền xem ảnh minh chứng này." }, { status: 403 });
  }
  if (!target.returnPhotoPublicId) {
    return NextResponse.json({ error: "Chưa có ảnh minh chứng trả áo dài." }, { status: 404 });
  }

  const signedUrl = buildSignedAuthenticatedPhotoUrl(target.returnPhotoPublicId, "full");
  const upstream = await fetch(signedUrl, { cache: "no-store" });
  if (!upstream.ok) {
    return NextResponse.json({ error: "Không tải được ảnh minh chứng." }, { status: 502 });
  }

  const contentType = upstream.headers.get("content-type") || "image/webp";
  const body = await upstream.arrayBuffer();

  return new NextResponse(body, {
    status: 200,
    headers: {
      "Content-Type": contentType,
      "Cache-Control": "private, no-store",
    },
  });
}

/**
 * POST /api/shows/[id]/ao-dai-proof
 * FormData: slot (combined|male|female), photo (File), accessoryNote (optional string)
 * Allowed for Admin OR the assigned representative staff of that slot.
 */
export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const auth = await getCurrentUser();
  if (!auth) {
    return NextResponse.json({ error: "Bạn cần đăng nhập." }, { status: 401 });
  }
  if (!isCloudinaryConfigured()) {
    return NextResponse.json({ error: "Cloudinary chưa được cấu hình." }, { status: 503 });
  }

  const { id } = await context.params;
  if (!UUID_REGEX.test(id)) {
    return NextResponse.json({ error: "Show không hợp lệ." }, { status: 400 });
  }

  try {
    const formData = await request.formData();
    const slot = String(formData.get("slot") ?? "") as AoDaiHandoffSlotKey;
    const photoFile = formData.get("photo");
    const accessoryNoteRaw = formData.get("accessoryNote");

    if (!VALID_SLOTS.has(slot)) {
      return NextResponse.json({ error: "Đầu mối áo dài không hợp lệ." }, { status: 400 });
    }
    if (!(photoFile instanceof File) || photoFile.size === 0) {
      return NextResponse.json({ error: "Vui lòng chọn 1 tấm ảnh minh chứng." }, { status: 400 });
    }
    if (!ALLOWED_MIME_TYPES.has(photoFile.type)) {
      return NextResponse.json(
        { error: "Chỉ hỗ trợ định dạng ảnh JPG, PNG hoặc WebP." },
        { status: 400 },
      );
    }
    if (photoFile.size > MAX_PHOTO_BYTES) {
      return NextResponse.json({ error: "Kích thước ảnh tối đa là 5 MB." }, { status: 400 });
    }

    const db = getDb();
    const [show] = await db.select().from(shows).where(eq(shows.id, id)).limit(1);
    if (!show) {
      return NextResponse.json({ error: "Không tìm thấy show." }, { status: 404 });
    }

    const handoff = normalizeAoDaiHandoff(show.aoDaiHandoff);
    const currentSlot = handoff[slot];

    if (!canAccessSlot(auth.user.id, auth.user.role, currentSlot.assigneeUserId)) {
      return NextResponse.json(
        { error: "Chỉ Admin hoặc nhân sự đại diện đầu mối mới có thể tải ảnh trả áo dài." },
        { status: 403 },
      );
    }

    const buffer = Buffer.from(await photoFile.arrayBuffer());
    if (!detectValidImageFormat(buffer)) {
      return NextResponse.json(
        { error: "Tệp tải lên không phải ảnh JPG, PNG hoặc WebP hợp lệ." },
        { status: 400 },
      );
    }

    const oldPublicId = currentSlot.returnPhotoPublicId;
    const { publicId } = await uploadAuthenticatedAoDaiProof(buffer, id, slot);
    const nowIso = new Date().toISOString();

    const nextAccessoryNote =
      typeof accessoryNoteRaw === "string"
        ? accessoryNoteRaw.trim().slice(0, 400) || null
        : currentSlot.accessoryNote;

    handoff[slot] = {
      ...currentSlot,
      status: "RETURNED",
      pickedUpAt: currentSlot.pickedUpAt ?? nowIso,
      returnedAt: nowIso,
      returnPhotoPublicId: publicId,
      accessoryNote: nextAccessoryNote,
    };

    await db.transaction(async (tx) => {
      await tx.update(shows).set({ aoDaiHandoff: handoff }).where(eq(shows.id, id));
      await logAuditEvent(tx, {
        actorUserId: auth.user.id,
        action: "UPLOAD_AO_DAI_PROOF",
        targetType: "SHOW",
        targetId: id,
        metadata: { slot, uploadedByRole: auth.user.role },
      });
    });

    if (oldPublicId && oldPublicId !== publicId) {
      await deleteAuthenticatedStaffPhoto(oldPublicId);
    }

    return NextResponse.json({
      ok: true,
      message: "Đã tải lên ảnh minh chứng trả áo dài thành công.",
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Tải ảnh minh chứng thất bại.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
