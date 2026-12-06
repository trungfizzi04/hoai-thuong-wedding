import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Hoài Thương Wedding — Quản lý Bưng Quả",
    short_name: "Hoài Thương",
    description:
      "Hệ thống đăng ký show bưng quả 1 chạm và điều phối đội hình Nam/Nữ tại TP. Hồ Chí Minh.",
    start_url: "/staff",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#FAF8F4",
    theme_color: "#FFF3F6",
    lang: "vi",
    icons: [
      {
        src: "/icon",
        sizes: "192x192",
        type: "image/png",
      },
      {
        src: "/apple-icon",
        sizes: "180x180",
        type: "image/png",
      },
    ],
  };
}
