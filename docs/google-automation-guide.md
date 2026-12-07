# Hướng Dẫn Kết Nối Automation Google Sheets & Google Docs (3 Phút)

> Hệ thống Hoài Thương Wedding hỗ trợ 2 tính năng Automation không tốn phí và không cần cài thêm thư viện Google Cloud nặng:
> 1. **Đồng bộ 1 chạm sang Google Sheets** từ `/admin/reports` (tự cập nhật theo `showId`, không trùng dòng).
> 2. **Tạo Hợp Đồng Khách Hàng trên Google Docs** từ `/admin/shows/[id]` (nhân bản mẫu hợp đồng, tự điền thông tin khách + ngày giờ + giá dịch vụ và trả về link Docs + PDF).

---

## Bước 1: Tạo Google Sheet & Mẫu Hợp Đồng Google Docs

1. Tạo 1 file **Google Sheets** mới (VD: `Hoài Thương Wedding — Sổ Show & Tài Chính`). Copy link Sheet để dán vào `GOOGLE_SHEET_URL`.
2. *(Cho tính năng Hợp đồng)* Tạo 1 file **Google Docs** mẫu hợp đồng của bạn, chèn các placeholder sau vào chỗ muốn điền tự động:
   - `{{ten_khach}}`, `{{sdt_khach}}`, `{{ten_show}}`, `{{ngay_gio}}`, `{{gio_ket_thuc}}`
   - `{{dia_chi}}`, `{{khu_vuc}}`, `{{so_nam}}`, `{{so_nu}}`, `{{trang_phuc}}`, `{{tong_thu}}`, `{{ghi_chu}}`
   - Copy **ID của file Google Docs** (đoạn nằm giữa `/d/` và `/edit` trên thanh địa chỉ) để dán vào `GOOGLE_CONTRACT_TEMPLATE_ID`.

---

## Bước 2: Dán Mã Google Apps Script & Deploy Web App

Trong file **Google Sheets** vừa tạo, chọn **Tiện ích mở rộng (Extensions) → Apps Script**, xóa mã cũ và dán đoạn sau:

```javascript
const SHARED_SECRET = "THAY_BANG_CHUOI_BI_MAT_CUA_BAN"; // Khớp GOOGLE_AUTOMATION_SECRET trong .env

function doPost(e) {
  try {
    const body = JSON.parse(e.postData.contents);
    if (body.secret !== SHARED_SECRET) {
      return jsonOut({ ok: false, error: "Unauthorized secret" });
    }

    if (body.action === "sync_shows") {
      return handleSyncShows(body);
    }
    if (body.action === "create_contract") {
      return handleCreateContract(body);
    }
    return jsonOut({ ok: false, error: "Unknown action" });
  } catch (err) {
    return jsonOut({ ok: false, error: String(err) });
  }
}

function handleSyncShows(body) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sheetName = body.period || "Shows";
  let sheet = ss.getSheetByName(sheetName);
  if (!sheet) {
    sheet = ss.insertSheet(sheetName);
  }

  sheet.clearContents();
  const headers = [
    "Mã Show",
    "Tên Show",
    "Giờ có mặt",
    "Khu vực",
    "Địa chỉ",
    "Trạng thái",
    "Khách hàng",
    "SĐT Khách",
    "Nam (Duyệt/Cần)",
    "Nữ (Duyệt/Cần)",
    "Cát-xê/người",
    "Chi cát-xê",
    "Tổng thu khách",
    "Lợi nhuận ước tính",
  ];
  sheet.appendRow(headers);

  const shows = body.shows || [];
  shows.forEach((s) => {
    sheet.appendRow([
      s.id.slice(0, 8),
      s.title,
      s.gatherAt,
      s.district,
      s.address,
      s.status,
      s.clientName || "",
      s.clientPhone || "",
      `${s.approvedMale}/${s.requiredMale}`,
      `${s.approvedFemale}/${s.requiredFemale}`,
      s.wagePerPerson,
      s.actualPayroll > 0 ? s.actualPayroll : s.plannedPayroll,
      s.totalRevenue !== null ? s.totalRevenue : "",
      s.estimatedProfit !== null ? s.estimatedProfit : "",
    ]);
  });

  return jsonOut({
    ok: true,
    syncedCount: shows.length,
    sheetUrl: ss.getUrl(),
  });
}

function handleCreateContract(body) {
  if (!body.templateId) {
    return jsonOut({ ok: false, error: "Thiếu GOOGLE_CONTRACT_TEMPLATE_ID trong .env" });
  }
  const d = body.data || {};
  const templateFile = DriveApp.getFileById(body.templateId);
  const fileName = `Hop-Dong-${d.clientName || "Khach"}-${d.showTitle || "Show"}`;
  const copyFile = templateFile.makeCopy(fileName);
  const doc = DocumentApp.openById(copyFile.getId());
  const text = doc.getBody();

  const map = {
    "{{ten_khach}}": d.clientName || "",
    "{{sdt_khach}}": d.clientPhone || "",
    "{{ten_show}}": d.showTitle || "",
    "{{ngay_gio}}": d.gatherDateTime || "",
    "{{gio_ket_thuc}}": d.endDateTime || "",
    "{{dia_chi}}": d.address || "",
    "{{khu_vuc}}": d.district || "",
    "{{so_nam}}": String(d.requiredMale || 0),
    "{{so_nu}}": String(d.requiredFemale || 0),
    "{{trang_phuc}}": d.dressCode || "",
    "{{tong_thu}}": d.totalRevenueText || "",
    "{{ghi_chu}}": d.notes || "",
  };

  Object.keys(map).forEach((k) => text.replaceText(k, map[k]));
  doc.saveAndClose();

  return jsonOut({
    ok: true,
    fileName,
    docUrl: doc.getUrl(),
    pdfUrl: `https://docs.google.com/document/d/${copyFile.getId()}/export?format=pdf`,
  });
}

function jsonOut(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(
    ContentService.MimeType.JSON,
  );
}
```

3. Bấm **Triển khai (Deploy) → Triển khai mới (New deployment) → Ứng dụng web (Web app)**:
   - Thực thi với tư cách: **Tôi (Me)**
   - Ai có quyền truy cập: **Bất kỳ ai (Anyone)** *(đã có `SHARED_SECRET` bảo vệ)*
4. Copy URL Web App (`/exec`) dán vào `.env` trên VPS cùng các biến:
   ```env
   GOOGLE_AUTOMATION_WEBHOOK_URL=https://script.google.com/macros/s/.../exec
   GOOGLE_AUTOMATION_SECRET=THAY_BANG_CHUOI_BI_MAT_CUA_BAN
   GOOGLE_SHEET_URL=https://docs.google.com/spreadsheets/d/.../edit
   GOOGLE_CONTRACT_TEMPLATE_ID=ID_FILE_MAU_HOP_DONG_GOOGLE_DOCS
   ```
5. Chạy `pm2 restart hoai-thuong-wedding --update-env` trên VPS là xong!
