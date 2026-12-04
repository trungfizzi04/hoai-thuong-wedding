import type { AoDaiHandoffSlot, ShowAoDaiHandoff } from "@/server/db/schema";

export function createEmptyAoDaiSlot(): AoDaiHandoffSlot {
  return {
    assigneeUserId: null,
    assigneeName: null,
    status: "PENDING",
    pickedUpAt: null,
    returnedAt: null,
    returnPhotoPublicId: null,
    accessoryNote: null,
  };
}

export function normalizeAoDaiHandoff(raw: ShowAoDaiHandoff | null | undefined): ShowAoDaiHandoff {
  return {
    mode: raw?.mode === "SPLIT" ? "SPLIT" : "COMBINED",
    combined: { ...createEmptyAoDaiSlot(), ...(raw?.combined ?? {}) },
    male: { ...createEmptyAoDaiSlot(), ...(raw?.male ?? {}) },
    female: { ...createEmptyAoDaiSlot(), ...(raw?.female ?? {}) },
  };
}
