# AGENTS.md — Ghi Nhớ Dự Án: Giáo Án Chạy Bộ 4 Trụ Cột (PWA)

Phiên bản triển khai GitHub Pages: `1212_Deploy_GitHub_V01` (Ngày xuất bản: `2026-12-12`).
Bản sao lưu gốc trước triển khai: `1211_App_Giao_An_Chay_Bo_V01`.
Kho GitHub công khai: `https://github.com/nguyenban01-ai/giao-an-chay-bo`
Đường link App trực tuyến (GitHub Pages): `https://nguyenban01-ai.github.io/giao-an-chay-bo/`
Cập nhật 1 chạm lên web: Nháy đúp `CAP_NHAT_LEN_GITHUB.bat` (nhớ tăng `CACHE_NAME` trong `service-worker.js` khi nâng cấp tính năng).
Triết lý thiết kế: **Phân kỳ thể thao khoa học + MED (Cơ thể 4 giờ)** trên 4 trụ cột: *Tập chạy — Bổ trợ sức mạnh tại nhà — Dinh dưỡng & Nạp năng lượng — Ngủ nghỉ phục hồi sâu*.

---

## 1. Cấu trúc thư mục dự án

```text
1211_App_Giao_An_Chay_Bo_V01/
├── index.html                   # Khung SPA/PWA chính (UTF-8, Tiếng Việt 100%)
├── manifest.json                # Web App Manifest (cài Android/iOS, icon 192/512/SVG)
├── service-worker.js            # Bộ nhớ đệm Offline-first (cần tăng CACHE_NAME khi nâng bản)
├── CHAY_APP_MAY_TINH.bat        # Trình khởi chạy 1 chạm trên Windows (mở http://localhost:8080/)
├── server.ps1                   # Máy chủ HTTP tĩnh viết bằng PowerShell + .NET TcpListener (không cần Node/Python/Admin)
├── HUONG_DAN_CAI_DIEN_THOAI.txt # Hướng dẫn đưa lên GitHub Pages miễn phí & cài App trên Android/iOS
├── AGENTS.md                    # Tài liệu kỹ thuật & bài học vận hành cho các phiên nâng cấp sau
├── assets/
│   ├── icon.svg                 # Biểu tượng vector núi rừng & 4 trụ cột
│   ├── icon-192.png             # Icon PNG 192x192 (iOS apple-touch-icon & Android)
│   └── icon-512.png             # Icon PNG 512x512 (PWA splash screen)
├── css/
│   └── styles.css               # Tông xanh rừng núi, Sáng/Tối, 3 cỡ chữ (Vừa/Lớn/Rất lớn), Responsive 375px–1440px, @media print A4
└── js/
    ├── data.js                  # Kho tri thức: Cự ly, chấn thương, khởi động 5p, giãn cơ 10p, 4 bài sức mạnh, lăn cơ 15p, thực đơn Slow-Carb/Cân bằng, Preset Ultra 55km
    ├── planner.js               # Bộ máy sinh giáo án 5 bước, tính BPM cụ thể, Run-Walk <=10%/tuần, phân kỳ 3 giai đoạn Base(Deload)->Build(Peak)->Taper, hoán đổi ngày, Máy tính nạp năng lượng
    ├── storage.js               # LocalStorage (`giao_an_4_tru_cot_state_v1`), quản lý nhiều giáo án, Sao lưu/Khôi phục JSON, schema sẵn sàng đồng bộ Cloud/Garmin/Strava
    ├── timers.js                # Bộ tổng hợp âm bíp Web Audio API & các đồng hồ đếm ngược (Hill Sprint 20s/90s, Step-Ups 1s-1s-3s, Plank 3x45s, Khởi động, Giãn cơ, Ngâm chân, Tắm tương phản, Lăn cơ)
    └── app.js                   # Bộ điều khiển giao diện, Onboarding Wizard 5 bước, 6 tab chính, Copy Checklist, In/Xuất PDF
```

---

## 2. Cách chạy lại & nâng cấp phiên bản an toàn

- **Chạy trên Windows (1 chạm):** Nháy đúp `CHAY_APP_MAY_TINH.bat` (dùng PowerShell sẵn có, tự mở `http://localhost:8080/`). Dừng an toàn bằng `Ctrl + C`.
- **Chạy thủ công qua PowerShell:**
  ```powershell
  powershell -NoProfile -ExecutionPolicy Bypass -File ".\server.ps1" -Port 8080
  ```
- **Quy tắc nâng phiên bản (Version Safety):** Trước khi chỉnh sửa lớn, sao chép nguyên thư mục `1211_App_Giao_An_Chay_Bo_V01` sang thư mục mới theo ngày (ví dụ `1220_App_Giao_An_Chay_Bo_V02`) để luôn giữ bản ổn định có thể hoàn tác. Đồng thời cập nhật hằng số `CACHE_NAME` trong `service-worker.js` để điện thoại tự nạp mã nguồn mới.

---

## 3. Cách bổ sung giáo án mẫu (Preset) mới

1. Mở `js/data.js`, sao chép hàm `createUltra55PresetProfile(todayStr)` và tạo hàm mới (ví dụ `createMarathon42kPresetProfile(todayStr)`) với các trường: `id`, `name`, `distanceId`, `goalTime`, `startDate`, `raceDate`, `level`, `sessionsPerWeek`, `longRunDay`, `terrain`, `easyHr`, `philosophy`, `nutritionMode`, `injuries`.
2. Export hàm mới trong `return { ... }` của `window.AppData`.
3. Trong `js/app.js`, thêm nút gọi preset tại thanh `.plan-actions` (hoặc mục chọn mẫu trong Wizard Bước 1) và gọi `Planner.generatePlan(Data.create...PresetProfile(Storage.getTodayISO()))`.

---

## 4. Bài học xử lý lỗi thực tế (Troubleshooting Lessons)

1. **Máy văn phòng Windows không có Node.js/Python:**
   - Chọn kiến trúc **Vanilla HTML5/CSS3/JS thuần (zero-build)** giúp mở tức thì, chạy mượt trên máy chỉ có CPU và triển khai trực tiếp lên GitHub Pages không cần bước build.
2. **`System.Net.HttpListener` bị chặn quyền HTTP.sys trên môi trường hạn chế:**
   - Khi thử dùng `System.Net.HttpListener` trong PowerShell, Windows báo lỗi `Operation is not supported on this platform` hoặc đòi quyền Admin/URL ACL.
   - **Giải pháp đã kiểm chứng:** Chuyển `server.ps1` sang dùng `System.Net.Sockets.TcpListener` thuần lắng nghe đồng thời trên cả IPv4 (`127.0.0.1`) và IPv6 (`::1`) — chạy mượt 100% không cần quyền Admin, hỗ trợ đúng `Content-Type` UTF-8 và dừng tức thì bằng `Ctrl + C`.
3. **Đường dẫn có khoảng trắng trên Windows:**
   - Thư mục gốc chứa dấu cách (`Giao_an _chay_bo`). Mọi script `.bat` và `.ps1` bắt buộc bọc đường dẫn trong dấu ngoặc kép (`"%~dp0server.ps1"`) và sử dụng đường dẫn tương đối (`$MyInvocation.MyCommand.Path`), tuyệt đối không khóa cứng đường dẫn tuyệt đối.

---

## 5. Lộ trình mở rộng (Google Cloud / Garmin / Strava)

Cấu trúc lưu trữ trong `js/storage.js` đã chuẩn bị sẵn `schemaVersion` và khối `syncMeta`:
- **Đồng bộ đội nhóm (Google Cloud / Firebase / Supabase):** Chỉ cần thêm adapter đọc/ghi nguyên khối JSON `state` (hoặc đồng bộ từng `plans[]` và `checkins[planId][dateISO]`) vào backend qua OAuth, giữ LocalStorage làm lớp cache Offline-first.
- **Kết nối Garmin Connect / Strava:** Đối chiếu trường `dateISO` trong `plan.weeks[].days[]` với ngày hoàn thành activity từ webhook/API để tự động đánh dấu `checkins[planId][dateISO].run = true` và so sánh nhịp tim trung bình thực tế với khoảng `bpm` mục tiêu.
