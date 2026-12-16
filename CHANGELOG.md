# Changelog — MotionExpert

Đánh số x.y.z: z = sửa lỗi / tinh chỉnh nhỏ, y = thêm / sửa tính năng, x = đổi kiến trúc / dữ liệu không tương thích.

## [2.3.0] — 2026-12-16
- Thanh tùy chọn: nút mới ẩn / hiện nhãn vật liệu, ứng suất · HSAT (xanh) và lực tiếp xúc N (đỏ) trên bản vẽ cho đỡ rối mắt. Khung chi tiết FEA ở góc vẫn giữ.

## [2.2.0] — 2026-12-16
- Cơ cấu mẫu: thêm 10 cơ cấu kinh điển — Roberts (thẳng gần đúng), Scott Russell (thẳng tuyệt đối, con trượt), Evans “châu chấu”, Hart (thẳng tuyệt đối 4 thanh), ách Scotland, Whitworth (về nhanh), pantograph 2:1, khuỷu ép (toggle), hình thang lái Ackermann, bàn nâng cắt kéo (xi lanh). Menu Cơ cấu mẫu 3 cột, cuộn khi màn hình thấp.
- Bộ giải: khớp thứ 3+ của khâu thường nằm gần thẳng hàng với 2 khớp đầu (điểm giữa thanh) nay gắn cứng trong khung khâu thay vì 2 khoảng cách — trước đây điểm trôi ngang (Hart lệch 0.2 mm khỏi đường thẳng, nay 0.000). Kéo khớp ở chế độ thiết kế vẫn như cũ.

## [2.1.1] — 2026-12-16
- Mặc định khi mở app (theo người dùng chọn): TẮT kích thước khâu, phác thảo, thông tin tiếp xúc, vạch vị trí biên / điểm chết trên thanh θ; BẬT quỹ đạo, ký hiệu ràng buộc, bắt điểm, suy luận, va chạm, vật lý, động lực học khi có motor. File .xcc có lưu tùy chọn vẫn dùng tùy chọn của file.

## [2.1.0] — 2026-12-16
- Ribbon kiểu MeshExpert: mỗi công cụ có icon màu + tên bên cạnh, 3 hàng mỗi nhóm, màu icon theo nhóm (cơ cấu xanh, phác thảo vàng, mate cam, Moving Part tím…); nút Chọn lớn. Màn hình hẹp: nhóm tự thu về chỉ icon (ràng buộc → chỉnh sửa → mate → phác thảo…), tên đầy đủ khi rê chuột.
- Nhóm Tệp chuyển thành thẻ **Xuất / Export** đầu bảng trái: Cơ cấu mẫu, DXF (Onshape), Ảnh / Video / GIF, STEP (3D) — icon + tên, 2 cột.
- Vị trí đã lưu, Bỏ qua kẹt, Đặt lại, Xóa chuyển xuống đầu thanh tùy chọn dưới ribbon (icon + tên).
- Bỏ mục Ràng buộc (Khóa mọi gối / Khóa mọi khâu / Mở khóa tất cả) ở bảng trái.

## [2.0.0] — 2026-12-16
- Làm lại giao diện theo DNA của MeshExpert: giao diện tối than chì mặc định, màu nhấn cam (bản vẽ, lưới, dock đổi theo).
- Thanh tiêu đề: chữ MotionExpert cam + số phiên bản, tab Trang chủ, nút dự án có biểu tượng (màn hình hẹp chỉ còn biểu tượng, tên hiện khi rê chuột), nút đổi giao diện sáng / tối (chỉ trong phiên).
- Ribbon: nhãn nhóm nằm dưới, ngăn nhóm bằng vạch dọc; công cụ đang bật viền cam.
- Thanh tùy chọn: nút viền, bật = viền + biểu tượng cam.
- Bảng trái / phải dạng thẻ bo góc, tiêu đề cam viết hoa; ô nhập nền tối.

## [1.2.0] — 2026-12-16
- Đổi tên app: MrT Motion Gen → **MotionExpert** (tiêu đề, thanh tiêu đề, trường `app` trong .xcc, STEP). Tên file build giữ nguyên (`MrT-Motion-Gen.html`, `xuong-co-cau.html`, `index.html`).
- Cây Thành phần phân cấp: Dự án (cấp 0) → Khâu / Biên dạng kín (cấp 1) → khớp, rãnh, phác thảo, mate (cấp 2) → ràng buộc / kích thước phác thảo (cấp 3); thư mục Nền và Kích thước đo ở cấp 1. Chọn trên bản vẽ tự mở nhánh chứa phần tử.
- Lưu đè: mở file bằng Mở dự án / kéo thả rồi Lưu (Ctrl+S) ghi đè đúng file đó; Shift + Lưu / Ctrl+Shift+S = lưu thành file mới.
- Nút Dự án mới.
- Import dự án: đưa toàn bộ khâu, part, khớp, motor, rãnh, phác thảo, mate của file .xcc khác vào dự án đang mở (đặt bên phải cơ cấu hiện có), hiện thành nút dự án riêng ở cấp 0; menu chuột phải: Gộp vào dự án hiện tại / Xóa phần đã import.
- Thanh icon tùy chọn hiển thị dưới ribbon (thay mục Hiển thị), tên hiện khi rê chuột; tắt bôi đen chữ giao diện.
- Giao diện gọn: ẩn chú thích giải thích (nút ? bật lại); ảnh tham khảo bắt góc / tâm vào gốc tọa độ, khớp, gối, lỗ chốt khi kéo.

## [1.1] — 2026-12-15 và trước
- Xem `docs/HANDOFF.md` mục "Nhật ký thay đổi".
