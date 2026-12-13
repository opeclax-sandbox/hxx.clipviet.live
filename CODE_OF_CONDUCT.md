<div align="center">

# 🎬 HXX.COM — Nền Tảng Điều Phối & Xem Trước Video Trực Tuyến

[![Website](https://shields.io)](https://github.io)
[![License](https://shields.io)](./LICENSE)
[![Source Protection](https://shields.io)](#-bộ-quy-tắc-sử-dụng-rules)
[![Theme Lock](https://shields.io)](#-bộ-quy-tắc-sử-dụng-rules)

**Hệ thống hỗ trợ đọc dữ liệu, điều phối luồng phát và nhúng video trực tiếp thông qua URL với tốc độ cao.**

[Truy cập Trang Chủ](https://github.io) • [Hướng Dẫn Nhúng Video](#-hướng-dẫn-điều-phối--nhúng-video-qua-url) • [Quy Tắc Sử Dụng](#-bộ-quy-tắc-sử-dụng-rules) • [Giấy Phép](./LICENSE)

</div>

---

## 📖 Giới Thiệu Dự Án

**hxx.com** (`websitexcode/hxx.com`) là giao diện nền tảng chuyên dụng cho việc tiếp nhận, điều phối và phát trực tiếp (preview/streaming) các nội dung video thông qua đường dẫn URL. Hệ thống được tối ưu hóa để hoạt động nhẹ nhàng, tải nhanh và giữ nguyên tính nhất quán về mặt giao diện hiển thị.

---

## 🚀 Hướng Dẫn Điều Phối & Nhúng Video Qua URL

Hệ thống cho phép người dùng và quản trị viên nhúng các liên kết video hợp lệ để đọc thông tin và xem trước (preview) trực tiếp ngay trên trang `hxx.com`.

### 1. Các định dạng URL được hỗ trợ
Để trình phát hoạt động ổn định, đường dẫn URL video cần thuộc một trong các định dạng sau:
* **Liên kết trực tiếp (Direct Stream):** `.mp4`, `.webm`, `.ogg`
* **Luồng phát phân mảnh (HLS):** `.m3u8`
* **Liên kết nhúng (Embed URL):** Đường dẫn `https://...` từ các máy chủ lưu trữ video cho phép phát qua `<iframe>`.

### 2. Cách nhúng và xem trước (Preview)
Tùy theo cấu hình trình phát trên `index.html`, bạn có thể truyền URL video theo cú pháp tham số trên thanh địa chỉ hoặc khung nhập liệu của trang:

```text
# Ví dụ cấu trúc điều phối qua tham số URL:
https://github.io
```

*(Lưu ý: Đảm bảo đường dẫn nguồn sử dụng giao thức bảo mật `HTTPS` và không bị chặn quyền truy cập tên miền chéo - CORS).*

---

## 📜 Bộ Quy Tắc Sử Dụng (RULES)

Khi truy cập, sử dụng hoặc tương tác với kho lưu trữ `websitexcode/hxx.com`, bạn **bắt buộc phải tuân thủ** các nguyên tắc sau:

| Quy Tắc | Trạng Thái | Nội Dung Chi Tiết |
| :--- | :---: | :--- |
| **1. Toàn vẹn mã nguồn** | 🚫 **CẤM SỬA** | Tuyệt đối không chỉnh sửa, sao chép trái phép, làm sai lệch cấu trúc hoặc phá hoại mã nguồn (`index.html`, scripts...) của dự án. |
| **2. Giao diện (Themes)** | 🔒 **KHÓA** | Nghiêm cấm tự ý thay đổi giao diện, màu sắc, bố cục (layout), CSS hoặc nhân bản giao diện gốc cho mục đích khác. |
| **3. Điều phối & Nhúng** | ✅ **CHO PHÉP** | Được phép sử dụng tính năng điều phối luồng phát và nhúng video qua URL để đọc và xem trước (preview) trực tiếp trên trang `hxx.com`. |
| **4. An toàn nội dung** | 🛡️ **BẮT BUỘC** | Không nhúng các liên kết chứa mã độc, virus, script chuyển hướng trái phép hoặc nội dung vi phạm pháp luật. |

> ⚠️ **Cảnh báo xử lý vi phạm:** Mọi hành vi cố tình gửi Pull Request làm thay đổi mã nguồn/giao diện, hoặc tấn công phá hoại hệ thống sẽ bị từ chối và báo cáo vi phạm trực tiếp lên đội ngũ quản trị GitHub.

---

## 📄 Giấy Phép (License)

Dự án này được bảo vệ bởi **Giấy phép Sử dụng và Điều phối Nội dung `hxx.com`**.
* **Quyền lợi:** Bạn được cấp quyền truy cập, đọc nội dung, nhúng URL và xem trước video trực tiếp trên nền tảng `hxx.com`.
* **Hạn chế:** Mọi quyền sở hữu trí tuệ về mã nguồn và thiết kế giao diện thuộc về **[websitexcode](https://github.com/websitexcode)**. Vui lòng xem chi tiết tại tệp [LICENSE](./LICENSE).
