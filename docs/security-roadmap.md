# Security Roadmap & Operations Checklist — Hoài Thương Wedding

> Tài liệu bảo mật lưu trong repo, tách bạch **Lớp Ứng dụng (App)** và **Lớp Vận hành Hạ tầng (Ops — AZVPS + Caddy + Neon + Cloudinary)**.

---

## 1. Lớp Ứng Dụng (App) — Đã Triển Khai (Giai Đoạn 1: Đợt 1A + 1B)

### Đợt 1A — Bảo vệ Tài khoản Admin & Làm sạch Luồng Phiên / Link Mời
- **Opaque DB Session (`htw_session`)**: Giữ nguyên kiến trúc opaque token 32-byte lưu mã băm `SHA-256` trong PostgreSQL (`httpOnly`, `secure`, `sameSite: "lax"`), **không** dùng JWT/localStorage.
- **Tách TTL phiên**: Admin **14 ngày** (`ADMIN_SESSION_DAYS`), Staff **60 ngày** (`STAFF_SESSION_DAYS`).
- **Admin Login Audit**: Ghi `ADMIN_LOGIN_SUCCESS` và `ADMIN_LOGIN_FAILED` (kèm IP & lý do) vào `audit_logs`.
- **Đổi mật khẩu Admin & Đăng xuất mọi thiết bị**:
  - `changeAdminPasswordAction`: Yêu cầu mật khẩu hiện tại, mật khẩu mới ≥ 10 ký tự (chữ + số), tự động `revokeAllUserSessions` để đăng xuất mọi thiết bị khác và cấp phiên mới cho thiết bị hiện tại.
  - `logoutAllDevicesAction`: Cho phép cả Admin và Staff tự thu hồi toàn bộ phiên trên mọi thiết bị.
- **Tắt hoàn toàn đăng nhập mật khẩu cho Staff**: `loginWithPasswordAction` và `activateInviteWithPasswordAction` đã bị khóa — Staff xác thực **100% qua Zalo OAuth v4 (PKCE + State)**.
- **Vô hiệu hóa link mời cũ**: `regenerateInviteLinkAction` tự động đánh dấu `usedAt` cho mọi `invite_tokens` cũ chưa dùng trong cùng transaction.
- **Dọn route chết & chuẩn hóa redirect**: Đã xóa route chết `/api/auth/zalo/logout`; mọi luồng `?next=` đều đi qua `sanitizeNextPath()` trong `src/lib/security/redirect.ts`.

### Đợt 1B — Chống Giả Danh Sau Duyệt, Khôi Phục Tài Khoản & Phòng Thủ Upload / Headers
- **Phân tầng đổi thông tin định danh (`staff_profiles.identity_review_required`)**:
  - **Giới tính (`gender`)**: Chặn tự đổi khi nhân sự đang có đăng ký `PENDING` / `APPROVED` / `WAITLIST` ở show chưa diễn ra.
  - **Họ tên thật (`fullName`) & Ảnh chính (`primaryPhotoPublicId`)**: Giữ trạng thái `ACTIVE` (không phá lịch show đã duyệt), bật cờ `identityReviewRequired = true` + lưu rõ thay đổi cũ→mới vào `identityReviewNote` & `audit_logs`. Admin có tab **"Cần xem lại"** và nút **"Xác nhận lại"** 1 chạm tại `/admin/staff`.
  - **SĐT liên hệ (`contactPhone`)**: Giữ thiết kế không `UNIQUE`, hiển thị cảnh báo mềm **"Trùng SĐT tài khoản bị khóa"** nếu trùng với tài khoản `SUSPENDED`.
- **Khôi phục khi nhân sự mất/đổi nick Zalo (`resetStaffZaloLinkAction`)**:
  - Thu hồi toàn bộ phiên cũ, gỡ `zaloId` cũ, hủy link mời cũ, sinh link 72h mới gắn đúng `userId` hiện tại — giữ nguyên toàn bộ lịch sử show, 4 ảnh và điểm uy tín.
- **Magic Bytes Upload Check**: Kiểm tra chữ ký byte thực tế (JPEG/PNG/WebP) qua `detectValidImageFormat()` trong `src/lib/security/image-magic.ts` tại `/api/staff/photos` và `/api/staff/onboarding` (EXIF/GPS được Cloudinary WebP tự strip).
- **Content-Security-Policy (CSP)**: Đã bổ sung tại `next.config.ts` tương thích Google Fonts, Cloudinary, Zalo avatar và `provinces.open-api.vn`.

---

## 2. Lớp Vận Hành Hạ Tầng — Tách Riêng (AZVPS Production Checklist)

> Thực hiện trực tiếp trên VPS (`160.187.229.48` + Caddy) trước ngày chạy thương mại:

1. **Xoay vòng (Rotate) toàn bộ Secrets & Mật khẩu đã dùng trong giai đoạn dev**:
   - Đổi mật khẩu Admin ngay trên giao diện `/admin` → **Bảo mật tài khoản Quản trị → Đổi mật khẩu** (tối thiểu 10 ký tự có chữ & số).
   - Đổi mật khẩu `root` VPS (và ưu tiên chuyển sang đăng nhập bằng SSH Key).
   - Rotate `DATABASE_URL` / `DATABASE_URL_UNPOOLED` (Neon), `ZALO_APP_SECRET`, `CLOUDINARY_API_SECRET` rồi cập nhật `.env` trên VPS và chạy `pm2 restart hoai-thuong-wedding --update-env`.
2. **Kiểm tra tường lửa & SSH trên VPS**:
   ```bash
   ufw status
   # Nếu chưa bật, chỉ mở SSH, HTTP, HTTPS:
   # ufw allow 22/tcp && ufw allow 80/tcp && ufw allow 443/tcp && ufw enable
   ```
3. **Kiểm tra HTTPS & HSTS trên Caddy**:
   - Khi chuyển sang tên miền chính thức (thay `sslip.io`), bật thêm header `Strict-Transport-Security "max-age=31536000; includeSubDomains"` trong `/etc/caddy/Caddyfile` và reload Caddy.
4. **Kiểm tra Swap & sức khỏe VPS 2 GB RAM**:
   ```bash
   free -h && swapon --show && pm2 status
   ```
