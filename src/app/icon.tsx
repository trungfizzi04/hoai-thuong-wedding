import { ImageResponse } from "next/og";

export const size = { width: 192, height: 192 };
export const contentType = "image/png";

export default function AppIcon() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          borderRadius: "44px",
          background: "linear-gradient(135deg, #FFF3F6 0%, #FCE7EE 100%)",
          border: "6px solid #E8CCD5",
          position: "relative",
          fontFamily: "sans-serif",
        }}
      >
        <div
          style={{
            fontSize: "78px",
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
            top: "26px",
            right: "26px",
            width: "26px",
            height: "26px",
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
