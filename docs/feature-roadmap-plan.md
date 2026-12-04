# Kế Hoạch & Lộ Trình Tính Năng Bổ Sung — Hoài Thương Wedding

> **Nguồn yêu cầu**: [Hoài Thương Wedding Website Features (Google Docs)](https://docs.google.com/document/d/1E97M0P-EFrmQsrnhp9J87JrzxTdmZLZATR0dt-Uof9M/edit)  
> **Ngày lập kế hoạch**: 03/12/2026  
> **Trạng thái**: Đã lập kế hoạch — Chờ chốt các điểm nghiệp vụ & triển khai theo từng giai đoạn.

---

## 1. Bối Cảnh Codebase Hiện Tại (Những Gì Đã Có Sẵn Để Tận Dụng)

Dự án `hoai-thuong-wedding` sử dụng **Next.js 16 App Router, React 19, TypeScript strict, Tailwind CSS 4, Drizzle ORM + PostgreSQL, Cloudinary (private authenticated photos), Zalo OAuth v4 + SĐT/Mật khẩu dự phòng**.

Các thành phần đã có sẵn trong `src/server/db/schema.ts` và ứng dụng:
- **Hồ sơ nhân sự (`staff_profiles`)**:
  - Đã có album tối đa 4 ảnh private trên Cloudinary (`/api/staff/photos`, `/api/photos/[staffId]`).
  - Đã có sẵn cột `encryptedBankInfo` *(hiện chưa xây UI/action)*.
  - Đã có sẵn cột `reputationScore` *(mặc định `100`, hiện chỉ hiển thị ở giao diện Admin, ẩn với Staff, chưa có luồng điểm danh cộng/trừ điểm)*.
- **Quản lý Show & Đăng ký (`shows`, `registrations`)**:
  - Đã có cơ chế khóa giao dịch `withLockedShow` (`SELECT ... FOR UPDATE`), duyệt `APPROVED / WAITLIST / REJECTED`, nhân sự xác nhận tham gia (`isConfirmed`).
  - Đã có sẵn các cột `paymentStatus` (`UNPAID | PAID`), `aoDaiStatus` (`NONE | ISSUED | RETURNED`), `isTeamLeader`, và trạng thái `NO_SHOW` *(chưa có UI thao tác cho Admin)*.
- **Phân quyền (`users`, `sessions`, `invite_tokens`)**:
  - Hiện có 2 role `ADMIN` và `STAFF`, cơ chế session lưu DB (thu hồi tức thì) + link mời dùng 1 lần.
- **Nhật ký (`audit_logs`)**:
  - Đã có sẵn `logAuditEvent` để truy vết mọi thao tác quản trị & thay đổi dữ liệu.

---

## 2. Ma Trận Đánh Giá 10 Tính Năng

| # | Tính năng (theo Google Doc) | Mức ưu tiên | Độ khó | Ước lượng | Phụ thuộc | Đánh giá & Hướng triển khai |
|:-:|:----------------------------|:-----------:|:------:|:---------:|:---------:|:----------------------------|
| **4** | **Liên kết SĐT (bấm mở Gọi / Zalo)** | **P0 — Làm ngay** | Rất dễ | ~1–2 giờ | Không | **Quick Win**. Không cần sửa DB. Tạo component `<PhoneActionLinks />` (`tel:` + `https://zalo.me/<phone>`) gắn vào màn hình duyệt show, danh sách nhân sự và SĐT khách hàng. |
| **2** | **Liên kết Social (Facebook, Instagram - optional)** | **P0 — Làm ngay** | Rất dễ | ~2–3 giờ | Không | **Quick Win**. Thêm 2 cột nullable `facebookUrl`, `instagramUrl` vào `staff_profiles`. Validate linh hoạt (nhận cả link hoặc `@username`), hiển thị ở Admin & sau này trên Portal Dâu Rể. |
| **5 + 3** | **2 ảnh QR ngân hàng + STK dự phòng + Auto-fill nội dung CK & tiền lương theo Show** | **P0 — Ưu tiên cao** | Trung bình | ~1.5–2 ngày | Tận dụng `encryptedBankInfo` & `paymentStatus` | **Gộp #3 và #5 làm chung**. Ảnh QR tĩnh nhân sự upload (#5) *không thể* tự điền số tiền & nội dung CK. Giải pháp tối ưu: cho nhân sự nhập **Ngân hàng + STK + Chủ TK** để tự sinh **VietQR động** (miễn phí qua `img.vietqr.io`, tự điền lương + `Thuong Wedding - chuyen tien luong show <DD/MM/YYYY>`), đồng thời vẫn hỗ trợ upload tối đa **2 ảnh QR dự phòng** (Cloudinary private) + nút **Copy STK tay**. Tích hợp thẳng vào luồng đánh dấu `UNPAID → PAID` của từng show. |
| **6** | **Kỹ năng (Skills): Chụp ảnh, Quay trend (kèm minh chứng), Đi show xa** | **P1 — Làm sớm** | Dễ–TB | ~1 ngày | Không | Lưu `skills` (`jsonb`) trên `staff_profiles`. **Minh chứng Quay trend / Chụp ảnh**: dùng link TikTok / Reels / Drive / FB (tránh upload video nặng lên Cloudinary) + Admin tick *"Đã xác thực kỹ năng"*. **Đi show xa**: checkbox + cam kết *"Không say xe hoặc tự chuẩn bị thuốc chống say xe"*. Bổ sung bộ lọc theo kỹ năng tại màn hình Admin. |
| **9** | **Điểm Uy tín (chỉ Admin thấy: đúng giờ +1đ, trễ >15p -3đ)** | **P1 — Cốt lõi** | Trung bình | ~1–1.5 ngày | Nên làm **trước** #1 và #10 | Tận dụng `staff_profiles.reputationScore` (đã ẩn với Staff). Xây luồng **Điểm danh theo show** (`ON_TIME`: +1đ, `LATE_15M`: -3đ, `NO_SHOW`: trừ điểm) + bảng `reputation_logs` để chống cộng/trừ trùng khi sửa nhầm và tra cứu lịch sử. Đảm bảo `/api/me/export` và các DAL phía Staff tuyệt đối không trả về trường này. |
| **1** | **Referral (mời bạn: 1 show +10k, 2 show +40k)** | **P1 / P2** | Trung bình | ~1.5–2 ngày | Làm **sau #9** (cần chốt show hoàn thành & có mặt) | Sinh mã/link mời cho từng nhân sự (`?ref=CODE`). Lưu `referredByUserId` + bảng `referral_rewards` (`PENDING | PAID`) để Admin đối soát trả thưởng. Trigger tự động khi người được mời hoàn thành show thứ 1 và thứ 2 (không `NO_SHOW`), kèm chống gian lận (tự mời / trùng SĐT). |
| **7** | **Dâu rể vào lựa nhân sự (TK = SĐT, MK = UUID, link login riêng)** | **P2 — Sau vận hành** | Cao | ~2–3 ngày | Nên làm **sau #2, #6** (hồ sơ đầy đủ & đẹp) | Thêm role `CLIENT` (hoặc bảng `client_show_access` gắn chặt `showId` + tự hết hạn sau show). **Bảo mật nghiêm ngặt**: Dâu rể *chỉ* xem được ảnh, chiều cao, size, kỹ năng của nhân sự được mở cho show đó — **tuyệt đối ẩn** SĐT, STK, lương, điểm uy tín và mọi show khác. Kèm nút copy link đăng nhập tiện lợi cho điện thoại. Dâu rể tick chọn/ưu tiên → Admin duyệt chốt cuối. |
| **8** | **Dâu rể Feedback** | **P2 — Đi kèm #7** | Dễ–TB | ~1 ngày | Gắn với #7 (hoặc link token riêng) | Cho phép dâu rể chấm 1–5 sao + nhận xét sau khi show `COMPLETED` (chung cho team hoặc từng nhân sự). Khuyến nghị hỗ trợ thêm **link feedback 1-chạm có token** gửi Zalo sau tiệc để tăng tỷ lệ khách đánh giá mà không cần nhập lại mật khẩu UUID. |
| **10** | **Chế độ Xếp hạng (Leo Rank) cho nhân sự** | **P3 — Làm sau cùng** | Cao | ~3–4 ngày | Phụ thuộc dữ liệu từ **#9, #8, #1** | Tách bạch **Điểm Uy tín nội bộ (#9 - ẩn)** với **Điểm Rank / Kinh nghiệm (#10 - công khai)**. Chỉ nên làm khi đã có dữ liệu vận hành thực tế và chốt rõ công thức điểm + cơ cấu phần thưởng để không ảnh hưởng biên lợi nhuận show. |

---

## 3. Lộ Trình Triển Khai Chi Tiết (4 Giai Đoạn)

```mermaid
flowchart LR
    P1["Giai đoạn 1: Quick Wins & Thanh toán<br/>(#4 SĐT/Zalo, #2 Social, #3+#5 VietQR & 2 ảnh QR)"] --> P2["Giai đoạn 2: Quản trị Chất lượng<br/>(#6 Skills + Minh chứng, #9 Điểm danh & Uy tín)"]
    P2 --> P3["Giai đoạn 3: Khách hàng & Tăng trưởng<br/>(#1 Referral, #7 Portal Dâu Rể, #8 Feedback)"]
    P3 --> P4["Giai đoạn 4: Gamification<br/>(#10 Leo Rank, Khung Rank & Thưởng)"]
```

### Giai đoạn 1 — Quick Wins & Tự động hóa Thanh toán Lương
- [ ] **#4 Liên kết SĐT (Gọi điện & Zalo)**:
  - Tạo component tái sử dụng `src/components/ui/phone-action-links.tsx` (`tel:<phone>` + `https://zalo.me/<phone>`).
  - Tích hợp vào `ShowReviewPanel`, `StaffManager`, và khu vực thông tin khách hàng trên chi tiết show.
- [ ] **#2 Liên kết Social (Facebook, Instagram - optional)**:
  - Migration DB: thêm `facebook_url`, `instagram_url` (nullable `text`) vào `staff_profiles`.
  - Cập nhật Zod validation (`src/lib/validations/auth.ts`), `OnboardingForm`, `ProfileEditor`, `updateMyProfileAction`.
  - Hiển thị nút/icon mở Facebook & Instagram trên `ShowReviewPanel` và `StaffManager`.
- [ ] **#3 + #5 Tài khoản Ngân hàng, 2 Ảnh QR & VietQR Tự động theo Show**:
  - Migration DB: thêm `bank_qr_items` (`jsonb`, tối đa 2 ảnh Cloudinary private) và cấu trúc chuẩn cho thông tin ngân hàng (`bankCode`, `accountNumber`, `accountName` mã hóa hoặc lưu an toàn trong `encrypted_bank_info`).
  - API upload/xem/xóa tối đa 2 ảnh QR dự phòng (chỉ chủ tài khoản và Admin được truy cập).
  - UI trong `ProfileEditor`: nhập Ngân hàng (danh sách ngân hàng VN chuẩn VietQR) + STK + Tên chủ TK + upload tối đa 2 ảnh QR dự phòng.
  - UI Thanh toán trong `ShowReviewPanel` (Admin): bấm **"Thanh toán"** trên từng nhân sự `APPROVED` → mở modal hiển thị:
    1. **Mã VietQR động** tự điền sẵn số tiền (`wagePerPerson`) + nội dung `Thuong Wedding - chuyen tien luong show DD/MM/YYYY` (cho phép sửa nhẹ số tiền nếu có phụ cấp/thưởng).
    2. **Nút Copy STK / Copy nội dung CK** (dự phòng).
    3. **2 ảnh QR nhân sự tự upload** (dự phòng).
    4. **Nút xác nhận `PAID` / `UNPAID`** (cập nhật `registrations.paymentStatus` + ghi `audit_logs`).

### Giai đoạn 2 — Chuẩn hóa Kỹ năng & Điểm danh Uy tín
- [ ] **#6 Hệ thống Kỹ năng (Skills)**:
  - Migration DB: thêm `skills` (`jsonb`) trên `staff_profiles` gồm:
    - `photography` (boolean) + `photographyProofUrl` (optional) + `photographyVerified` (boolean).
    - `trendVideo` (boolean) + `trendVideoProofUrl` (link TikTok/Reels/Drive) + `trendVideoVerified` (boolean).
    - `outOfTownShow` (boolean) + `motionSicknessConfirmed` (boolean — cam kết không say xe / tự chuẩn bị thuốc).
  - Cập nhật UI chọn kỹ năng trong `ProfileEditor` / `OnboardingForm`.
  - Thêm nút **Xác thực kỹ năng** và **bộ lọc theo kỹ năng** tại `StaffManager` & `ShowReviewPanel`.
- [ ] **#9 Điểm Uy tín nội bộ & Điểm danh theo Show**:
  - Migration DB: thêm `attendance_status` (`UNMARKED | ON_TIME | LATE_15M | NO_SHOW`) trên `registrations` + tạo bảng `reputation_logs` (`userId`, `showId`, `registrationId`, `delta`, `reason`, `actorUserId`, `createdAt`).
  - Xây dựng Server Action điểm danh trong transaction: tự động cộng/trừ `staff_profiles.reputation_score` theo chênh lệch (delta) nếu Admin điều chỉnh lại trạng thái điểm danh (chống cộng/trừ trùng).
  - Giao diện Điểm danh nhanh trên trang chi tiết show của Admin + lịch sử uy tín trong `StaffManager`.
  - Rà soát toàn bộ DAL & `/api/me/export` đảm bảo Staff tuyệt đối không thấy `reputationScore` và `reputation_logs`.

### Giai đoạn 3 — Tăng trưởng Nhân sự & Portal Khách hàng (Dâu Rể)
- [ ] **#1 Chương trình Referral (Giới thiệu bạn đi show)**:
  - Migration DB: thêm `referral_code` (unique), `referred_by_user_id` vào `users`; tạo bảng `referral_rewards` (`referrerUserId`, `referredUserId`, `milestone` (`SHOW_1 | SHOW_2`), `amountVnd`, `status` (`PENDING | PAID`), `paidAt`).
  - Cập nhật luồng `/login` & `/onboarding` ghi nhận mã/link giới thiệu (`?ref=...`), chống tự giới thiệu.
  - Khi show chuyển `COMPLETED` (hoặc khi hoàn tất điểm danh), tự động kiểm tra số show hợp lệ của người được mời và tạo khoản thưởng mốc 1 (+10k) & mốc 2 (+40k).
  - Trang/Tab quản lý trả thưởng Referral cho Admin + mục xem link mời & thưởng của tôi cho Staff.
- [ ] **#7 Portal Dâu Rể Lựa Nhân Sự**:
  - Migration DB: mở rộng `user_role` thêm `CLIENT` (hoặc bảng `client_show_access` gắn `showId`, `phone`, `passwordHash`, `expiresAt`, `isActive`) + bảng `client_selections` (`showId`, `staffUserId`, `priority`, `note`).
  - Admin tạo nhanh tài khoản Dâu Rể ngay trong trang chi tiết Show: `TK = SĐT`, `MK = UUID` (hiển thị 1 lần để copy + tạo link đăng nhập riêng `/client/login?show=...&phone=...`).
  - Trang `/client/shows/[id]`: tách layout riêng, chỉ trả về DTO an toàn (Ảnh profile qua proxy kiểm tra quyền theo show, Chiều cao, Size áo dài, Kỹ năng, Link social nếu bật) — ẩn tuyệt đối SĐT, STK, lương, uy tín.
  - Danh sách nhân sự Dâu Rể đã chọn hiển thị nổi bật (badge *"Dâu rể chọn"*) trong `ShowReviewPanel` để Admin chốt duyệt.
- [ ] **#8 Dâu Rể Feedback**:
  - Migration DB: tạo bảng `show_feedbacks` (`showId`, `rating` 1–5, `comment`, `staffRatings` jsonb optional, `submittedAt`) + `feedback_token` trên `shows`.
  - Form đánh giá sau khi show `COMPLETED` (truy cập trực tiếp qua Portal Dâu Rể hoặc link feedback 1-chạm có token gửi qua Zalo).
  - Hiển thị feedback trên trang chi tiết show của Admin.

### Giai đoạn 4 — Gamification (Leo Rank)
- [ ] **#10 Hệ thống Xếp hạng (Leo Rank) cho Nhân sự**:
  - Thiết kế công thức tính `rankPoints` tách biệt hoàn toàn với `reputationScore` nội bộ.
  - Định nghĩa khung Rank (ví dụ: Đồng → Bạc → Vàng → Bạch Kim → Kim Cương), chu kỳ reset (theo quý/năm hoặc tích lũy), và cơ cấu phần thưởng.
  - Migration DB: bảng `rank_tiers`, `rank_point_logs`, cột `rank_points` / `current_tier` trên `staff_profiles`.
  - UI khung Rank / Badge trên hồ sơ nhân sự, tiến độ lên hạng, và bảng vinh danh.

---

## 4. Checklist Chốt Nghiệp Vụ Trước Khi Thực Thi

- [ ] **Thứ tự triển khai**: Bắt đầu từ Giai đoạn 1 (`#4`, `#2`, `#3 + #5`) hay ưu tiên đảo thứ tự tính năng nào khác?
- [ ] **#3 + #5 (Chuyển khoản)**:
  - Xác nhận mẫu nội dung CK: `Thuong Wedding - chuyen tien luong show DD/MM/YYYY` (không dấu để tương thích mọi app ngân hàng).
  - Xác nhận dùng **VietQR động** làm chính + **2 ảnh QR upload** & **STK copy tay** làm dự phòng.
- [ ] **#1 (Referral)**:
  - Xác nhận mốc *"1 show +10k, 2 show +40k"* là **tổng 50k** (`10k` + `40k`) hay **tổng 40k** (show 1 nhận `10k`, show 2 nhận thêm `30k`).
- [ ] **#9 (Uy tín)**:
  - Xác nhận mức trừ điểm cho `NO_SHOW` (bùng show) và trường hợp hủy sát giờ (ví dụ `-10đ`).
- [ ] **#7 (Dâu rể lựa nhân sự)**:
  - Dâu rể được xem **toàn bộ nhân sự đã ứng tuyển show đó** hay **chỉ những nhân sự Admin tick "Đề xuất cho Dâu Rể"**?
  - Có cho phép Dâu Rể thấy link Facebook/Instagram của nhân sự không?
- [ ] **#10 (Leo Rank)**:
  - Chốt công thức điểm, số bậc Rank và phần thưởng tương ứng trước khi bắt đầu Giai đoạn 4.
