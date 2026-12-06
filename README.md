# cuongcdmck-star.github.io
STEM STUDIO 11 — HƯỚNG DẪN SỬ DỤNG NHANH
========================================

1. CẤU TRÚC THƯ MỤC (ĐÃ TÁCH RÕ TỪNG PHẦN ĐỂ DỄ CHỈNH SỬA):
   - index.html      : Giao diện chính (HTML)
   - css/styles.css  : Toàn bộ giao diện & responsive điện thoại
   - js/data.js      : Hệ thống Kiến thức cơ bản & Ngân hàng câu hỏi mẫu (Hóa, Lý, Sinh 11)
   - js/ai.js        : Kết nối Gemini API (đọc NHIỀU ảnh cùng lúc, chấm tự luận, Gia sư AI)
   - js/app.js       : Logic hoạt động, chấm điểm, lưu trữ localStorage & sao lưu JSON

2. CÁCH CHẠY TRÊN MÁY TÍNH:
   - Giải nén toàn bộ thư mục `stem-studio-11`.
   - Nhấp đúp trực tiếp vào file `index.html` để mở bằng Chrome/Edge (KHÔNG bị lỗi trang trắng).

3. CÁCH MỞ TRÊN ĐIỆN THOẠI (KHUYÊN DÙNG):
   - Vào trang https://app.netlify.com/drop (nên đăng nhập miễn phí để link tồn tại lâu dài).
   - Kéo thả cả thư mục `stem-studio-11` đã giải nén vào ô thả file.
   - Mở đường link Netlify cấp trên điện thoại rồi chọn "Thêm vào Màn hình chính" (Add to Home Screen).

4. CÁCH DÙNG TÍNH NĂNG GỬI NHIỀU ẢNH CÙNG LÚC:
   - Vào mục "Cài đặt & Sao lưu", dán Gemini API Key (lấy miễn phí tại aistudio.google.com).
   - Vào mục "Tạo từ ảnh & AI", chọn đầu ra là "Hệ thống Kiến thức cơ bản" hoặc "Bài tập / Bài mẫu".
   - Chọn cùng lúc nhiều trang ảnh đề cương/vở ghi (hoặc bấm "+ Chọn / Thêm ảnh" nhiều lần để ghép thêm trang), sau đó bấm "Bắt đầu phân tích & Tạo ngay".
