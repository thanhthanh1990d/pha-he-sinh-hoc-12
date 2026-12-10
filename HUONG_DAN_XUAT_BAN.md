# Hướng dẫn Xuất bản & Chia sẻ — Phả Hệ Sinh Học 12 (KNTT)

Ứng dụng đã được kiểm thử hoàn chỉnh và đóng gói sẵn trong thư mục `dist/` để thầy/cô sử dụng linh hoạt theo 3 cách sau:

---

## Cách 1: Chia sẻ ngay bằng 1 file duy nhất (Không cần tạo tài khoản web)
* **Tệp phát hành:** `dist/pha-he-sinh-hoc-12-ban-chinh-thuc.html`
* **Ưu điểm:** Toàn bộ giao diện, dữ liệu 10 bệnh (40 sơ đồ phả hệ), bộ giải di truyền, chế độ Tự tạo SVG, Xuất phiếu và Quản trị/Thống kê đã được gộp vào **1 file duy nhất**, chạy được cả khi **không có Internet**.
* **Cách chia sẻ cho học sinh:**
  * Gửi trực tiếp file `.html` qua **Zalo nhóm lớp**, **Google Classroom**, **Microsoft Teams** hoặc chép vào **USB** mang lên máy chiếu ở trường.
  * Học sinh mở trực tiếp bằng trình duyệt Chrome / Edge / Safari trên máy tính hoặc điện thoại.

---

## Cách 2: Xuất bản thành đường link web công khai miễn phí (`https://...`) trong 30 giây
Nếu thầy/cô muốn có **đường link web cố định** để học sinh bấm vào học ngay trên điện thoại (hoặc tạo mã QR cho cả lớp quét):

### Phương án A — Netlify Drop (Nhanh nhất, chỉ kéo-thả)
1. Truy cập `https://app.netlify.com/drop` trên trình duyệt.
2. Kéo thả file nén `dist/pha-he-sinh-hoc-12-web.zip` (hoặc kéo cả thư mục chứa `index.html`, `css/`, `js/`) vào khung giữa màn hình.
3. Sau vài giây, Netlify cấp ngay một đường link dạng `https://ten-ngau-nhien.netlify.app` (có thể đăng nhập tài khoản miễn phí để đổi tên link đẹp như `https://phahe-sinhhoc12.netlify.app` và giữ link vĩnh viễn).

### Phương án B — GitHub Pages / Cloudflare Pages / Vercel
* Tải các file trong `dist/pha-he-sinh-hoc-12-web.zip` lên một repository GitHub công khai → vào **Settings → Pages → Deploy from branch (`main`)** để nhận link `https://<ten-tai-khoan>.github.io/<ten-repo>/`.

---

## Cách 3: Thiết lập Quyền quản trị & Thu thập thống kê toàn lớp trước khi gửi link
1. Mở web → bấm **`🔐 Quản trị`** → tab **`🛡️ Quyền quản trị`**:
   * Đặt **Mã PIN Giáo viên** và bật khóa PIN (khuyên dùng nếu chiếu trên lớp hoặc tránh học sinh tự mở chế độ Giáo viên).
   * Bật **Chế độ Kiểm tra** nếu muốn ẩn nút Gợi ý & Đáp án khi giao bài kiểm tra.
   * Điền **Tên Giáo viên** và **Đơn vị/Trường học** để hiển thị ở chân trang và đầu phiếu in.
2. Nếu đã xuất bản link online và muốn **gom điểm & lượt làm bài từ mọi điện thoại học sinh về Google Sheets**:
   * Vào **`🔐 Quản trị` → `🌐 Thống kê trực tuyến`**.
   * Làm theo hướng dẫn dán 5 dòng **Google Apps Script** vào Google Sheets để lấy Webhook URL và lưu lại.
