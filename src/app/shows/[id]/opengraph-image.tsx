import { ImageResponse } from "next/og";
import { formatVietnamDateTime, formatVnd } from "@/lib/utils";
import { getPublicShowById } from "@/server/dal/shows";

export const alt = "Tuyển nhân sự bưng quả — Hoài Thương Wedding";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default async function ShowOpenGraphImage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const show = UUID_REGEX.test(id) ? await getPublicShowById(id) : null;

  const title = show ? show.title : "Show Bưng Quả — Hoài Thương Wedding";
  const dateText = show ? formatVietnamDateTime(show.gatherAt) : "TP. Hồ Chí Minh";
  const district = show ? show.district : "TP. Hồ Chí Minh";
  const wage = show ? formatVnd(show.wagePerPerson) : "Liên hệ";
  const dressCode = show ? show.dressCode : "Áo Dài Cưới";

  const slotParts: string[] = [];
  if (show && show.requiredMale > 0) {
    const remainMale = Math.max(0, show.requiredMale - show.counts.approvedMale);
    slotParts.push(`Nam: còn ${remainMale}/${show.requiredMale}`);
  }
  if (show && show.requiredFemale > 0) {
    const remainFemale = Math.max(0, show.requiredFemale - show.counts.approvedFemale);
    slotParts.push(`Nữ: còn ${remainFemale}/${show.requiredFemale}`);
  }
  const slotSummary = slotParts.length > 0 ? slotParts.join("  ·  ") : "Đang mở tuyển";
  const statusLabel =
    show?.status === "OPEN"
      ? "ĐANG MỞ TUYỂN"
      : show?.status === "FULL"
        ? "ĐÃ ĐỦ NGƯỜI"
        : "HOÀI THƯƠNG WEDDING";

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "52px 60px",
          background: "linear-gradient(180deg, #FFF3F6 0%, #FDF8F5 50%, #FAF8F4 100%)",
          fontFamily: "sans-serif",
          color: "#111111",
        }}
      >
        {/* Top Brand Row */}
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "14px" }}>
            <div
              style={{
                width: "18px",
                height: "18px",
                borderRadius: "999px",
                backgroundColor: "#EC5D88",
              }}
            />
            <div
              style={{
                fontSize: "24px",
                fontWeight: 700,
                letterSpacing: "0.14em",
                color: "#111111",
              }}
            >
              HOÀI THƯƠNG WEDDING
            </div>
          </div>

          <div
            style={{
              display: "flex",
              alignItems: "center",
              padding: "10px 22px",
              borderRadius: "999px",
              backgroundColor: show?.status === "OPEN" ? "#111111" : "#FCE7EE",
              color: show?.status === "OPEN" ? "#FFFFFF" : "#EC5D88",
              fontSize: "18px",
              fontWeight: 700,
              letterSpacing: "0.08em",
            }}
          >
            {statusLabel}
          </div>
        </div>

        {/* Center Show Title & Highlights */}
        <div style={{ display: "flex", flexDirection: "column", gap: "24px" }}>
          <div
            style={{
              fontSize: "52px",
              fontWeight: 700,
              lineHeight: 1.15,
              color: "#111111",
              maxWidth: "1020px",
            }}
          >
            {title}
          </div>

          {/* 3 Metric Cards */}
          <div style={{ display: "flex", gap: "20px" }}>
            <div
              style={{
                flex: 1,
                display: "flex",
                flexDirection: "column",
                gap: "8px",
                padding: "22px 26px",
                borderRadius: "24px",
                backgroundColor: "#FFFFFF",
                border: "2px solid #F2E4E8",
              }}
            >
              <div style={{ fontSize: "18px", color: "#6B6568", fontWeight: 600 }}>GIỜ CÓ MẶT</div>
              <div style={{ fontSize: "26px", color: "#111111", fontWeight: 700 }}>{dateText}</div>
            </div>

            <div
              style={{
                flex: 1,
                display: "flex",
                flexDirection: "column",
                gap: "8px",
                padding: "22px 26px",
                borderRadius: "24px",
                backgroundColor: "#FFFFFF",
                border: "2px solid #F2E4E8",
              }}
            >
              <div style={{ fontSize: "18px", color: "#6B6568", fontWeight: 600 }}>KHU VỰC</div>
              <div style={{ fontSize: "26px", color: "#111111", fontWeight: 700 }}>{district}</div>
            </div>

            <div
              style={{
                flex: 1,
                display: "flex",
                flexDirection: "column",
                gap: "8px",
                padding: "22px 26px",
                borderRadius: "24px",
                backgroundColor: "#FCE7EE",
                border: "2px solid #E8CCD5",
              }}
            >
              <div style={{ fontSize: "18px", color: "#EC5D88", fontWeight: 700 }}>CÁT-XÊ / NGƯỜI</div>
              <div style={{ fontSize: "34px", color: "#EC5D88", fontWeight: 800 }}>{wage}</div>
            </div>
          </div>
        </div>

        {/* Bottom Info Pills */}
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <div style={{ display: "flex", gap: "14px", alignItems: "center" }}>
            <div
              style={{
                display: "flex",
                padding: "12px 24px",
                borderRadius: "999px",
                backgroundColor: "#111111",
                color: "#FFFFFF",
                fontSize: "22px",
                fontWeight: 700,
              }}
            >
              {slotSummary}
            </div>
            <div
              style={{
                display: "flex",
                padding: "12px 24px",
                borderRadius: "999px",
                backgroundColor: "#FFFFFF",
                border: "2px solid #F2E4E8",
                color: "#6B6568",
                fontSize: "20px",
                fontWeight: 600,
              }}
            >
              {dressCode}
            </div>
          </div>

          <div
            style={{
              display: "flex",
              padding: "14px 28px",
              borderRadius: "999px",
              backgroundColor: "#EC5D88",
              color: "#FFFFFF",
              fontSize: "22px",
              fontWeight: 700,
            }}
          >
            Đăng ký 1 chạm →
          </div>
        </div>
      </div>
    ),
    { ...size },
  );
}
