import { ImageResponse } from "next/og";

export const size = { width: 180, height: 180 };
export const contentType = "image/png";

export default function AppleTouchIcon() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: "linear-gradient(135deg, #FFF3F6 0%, #FCE7EE 100%)",
          position: "relative",
          fontFamily: "sans-serif",
        }}
      >
        <div
          style={{
            fontSize: "74px",
            fontWeight: 800,
            color: "#111111",
            letterSpacing: "-0.04em",
          }}
        >
          HT
        </div>
        <div
          style={{
            position: "absolute",
            top: "24px",
            right: "24px",
            width: "24px",
            height: "24px",
            borderRadius: "999px",
            backgroundColor: "#EC5D88",
            border: "4px solid #FFFFFF",
          }}
        />
      </div>
    ),
    { ...size },
  );
}
