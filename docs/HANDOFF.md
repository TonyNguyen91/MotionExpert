# Bàn giao dự án MotionExpert (MrT Motion Gen)

Cập nhật: 2026-11-14. Đọc file này trước, sau đó đọc [`CLAUDE.md`](../CLAUDE.md) (kiến trúc + quy ước, rất chi tiết).

## Người dùng
- Tung, kỹ sư thiết kế cơ khí đồ chơi (Onshape, 2 năm); trước đó 10 năm thiết kế vỏ ô tô/xe máy (CATIA V5).
- **Luôn trả lời bằng tiếng Việt.** Câu hỏi thường ngắn, hay gửi ảnh chụp màn hình: đọc ảnh kỹ, sửa thẳng vào mã, kiểm thử rồi báo kết quả ngắn gọn.
- Thao tác phác thảo phải **giống Onshape** (chuẩn đối chiếu khi có tranh cãi).
- Người dùng mang phần mềm lên công ty: **tuyệt đối offline**, không CDN/thư viện ngoài, không gửi dữ liệu, không localStorage/cookie/IndexedDB.

## Nơi để mã
| Nơi | Vai trò |
|---|---|
| GitHub Pages https://tonynguyen91.github.io/MotionExpert/ | Bản chạy trực tuyến = `index.html` ở gốc repo (build.py tự xuất). |
| GitHub `TonyNguyen91/MotionExpert`, nhánh `main` (public) | Nguồn chuẩn. **Mỗi lần cập nhật: build → kiểm tra → commit → `git push origin main`** (xem mục Git trong CLAUDE.md). |
| `D:\xuong-co-cau` trên máy Windows 11 của người dùng | Thư mục người dùng mở app hằng ngày (`MrT-Motion-Gen.html`). Không phải repo git. Phiên có liên kết máy thì ghi file đã đổi về đây sau mỗi lần push. Người dùng cũng có thể chạy Claude Code (PowerShell) trực tiếp trong thư mục này. |
| `D:\xuong-co-cau\MotionExpert\` | Bản clone riêng của người dùng, đã `.gitignore`, đừng đụng tới. |

Quy trình chuẩn của một phiên mới (cloud):
1. Clone repo (`git clone --depth 1 https://github.com/TonyNguyen91/MotionExpert`).
2. Nếu có liên kết máy: so sánh `D:\xuong-co-cau\src` với repo (kích thước/mtime, rồi đọc diff). Máy mới hơn → commit "Đồng bộ từ máy" trước.
3. Sửa trong `src/` → `python build.py` → `node --check` từng khối `<script>` của bản build → Playwright (Chromium có sẵn, `require('playwright')`) mở `file://.../MrT-Motion-Gen.html`, thao tác thử, bắt `pageerror`.
4. Commit tiếng Việt + push. Ghi file về `D:\xuong-co-cau` (src/*, CLAUDE.md, docs/*, `MrT-Motion-Gen.html` và bản sao `xuong-co-cau.html`). Khi ghi về máy, dùng mtime vừa stage làm `expectedMtimeMs` để không ghi đè sửa đổi của người dùng.
5. Báo người dùng: đã sửa gì, F5 để tải lại.

## Trạng thái hiện tại (v1.1)
App đầy đủ: khâu/tấm/xi lanh/rãnh/motor, phác thảo kiểu Onshape, part + mate, va chạm & vật lý gần tĩnh, tự hãm ma sát, FEA nhựa, tổng hợp 4 khâu, xuất DXF/STEP/PNG/video/GIF, lưu `.xcc`. Chi tiết từng module trong CLAUDE.md.

### Việc làm gần nhất (2026-10-31): thanh điều khiển motor (dock dưới vùng vẽ)
- Làm lại thanh motor cho to hơn, trực quan hơn nhưng vẫn gọn (khoảng 76 px): mặt đồng hồ mini, chip motor, θ chữ to + chiều quay ↺/↻, Δ biên độ, thanh θ 2 núm có nhãn giá trị và vạch chia, ô nhập Đầu/Cuối, nút Đảo chiều có chữ, công tắc Giới hạn có nhãn, 5 ghi chú (?) song ngữ. Mã: `ui5.html` (.dmotor), `layout5.css`, `app5_main.js` (renderDock/renderDial/renderTicks/setLimit/endRangeDrag), chuỗi `d_*`/`dtip_*` trong `app5_i18n.js`.
- Sửa lỗi núm dính chuột sau khi nhả (do bôi chọn chữ → kéo-thả chữ → pointercancel): pointerdown `preventDefault`, xử lý pointercancel/lostpointercapture/blur, kiểm `e.buttons`; dock `user-select: none`.
- Chữ nhòe: nhãn/vạch chia căn bằng hộp rộng cố định + làm tròn px (không dùng `translateX(-50%)`); hai núm sát nhau thì tự tách nhãn.
- Ô Đầu/Cuối là input **text** (không phải number) để tránh bộ ↑↓/lăn 0.1 dùng chung của `sk_onshape.js`; ↑↓/lăn ±1°, Shift ±10°.
- Mục Hiển thị: thêm 2 ô tích `optMkLim` / `optMkDead` (S.opt.mklim / mkdead) để ẩn/hiện vạch vị trí biên (xanh) và điểm chết (cam) trên thanh θ (`renderThetaMarks` trong `insight.js`).

## Gợi ý việc tiếp theo (chưa ai yêu cầu cụ thể, chỉ để tham khảo)
- Đóng gói Windows 11 (.exe) bằng Electron/Tauri (mục tiêu đã nêu trong CLAUDE.md).
- Các giới hạn đã biết ở cuối CLAUDE.md: vật lý gần tĩnh (chưa quán tính), mate bằng nhau chỉ 1:1, chưa có lăn không trượt, CP tự do chưa là vật cản nền, xi lanh chưa xuất STEP.
- `tests/physics/REPORT.md`: mới kiểm chứng four-bar; chưa kiểm slider-crank, 6 khâu, va chạm, tự hãm, round-trip `.xcc`.

## Nhật ký thay đổi
- 2026-12-16 — v2.3.0: nút ẩn nhãn FEA (lực N, σ · HSAT, vật liệu) trên thanh tùy chọn (S.opt.fealbl).
- 2026-12-16 — v2.2.0: thêm 10 cơ cấu mẫu kinh điển (FAMOUS trong app5_main.js: roberts, scott, evans, hart, scotch, whitworth, pantograph, toggle, ackermann, scissor; icon PRESET_ICONS, chuỗi p_/pd_ trong app5_i18n.js). compile (solver4.js): khớp thứ 3+ gần thẳng hàng của khâu thường → ràng buộc 'rl' (near: true) thay 2 khoảng cách; dragSolve/holeSolve chỉ giữ 'rl' near khi khâu khóa chiều dài.
- 2026-12-16 — v2.1.1: đổi mặc định thanh tùy chọn khi mở app — tắt kích thước khâu, phác thảo, thông tin tiếp xúc, vạch biên/điểm chết (S.opt trong app5_model.js, sketch_ui.js, collide.js + thuộc tính checked trong ui5.html phải khớp nhau).
- 2026-12-16 — v2.1.0: ribbon icon màu + tên (3 hàng/nhóm, tự thu về icon khi hẹp — fitRibbon), nút Chọn lớn; nhóm Tệp → thẻ Xuất đầu bảng trái; Vị trí đã lưu / Bỏ qua kẹt / Đặt lại / Xóa → đầu thanh tùy chọn; bỏ mục Ràng buộc (khóa gối/khâu) ở bảng trái.
- 2026-12-16 — v2.0.0: làm lại giao diện theo DNA MeshExpert (tối than chì mặc định, nhấn cam #f28c28, tab Trang chủ, nút dự án có biểu tượng, ribbon nhãn nhóm ở dưới, thanh tùy chọn nút viền cam, bảng trái/phải dạng thẻ tiêu đề cam). Nút mặt trời/trăng đổi sang giao diện sáng (data-theme="light", chỉ trong phiên).
- 2026-12-16 — v1.2.0: đổi tên app thành MotionExpert; bắt đầu đánh số x.y.z (VERSION, CHANGELOG.md, tag git). Cây Thành phần phân cấp Dự án → Khâu / CP → khớp, rãnh, phác thảo, mate → ràng buộc phác thảo. Lưu đè file đang mở (Ctrl+S), Shift = lưu file mới; nút Dự án mới; Import dự án khác vào dự án đang mở (nút dự án riêng, gộp / xóa phần import).
- 2026-12-16 — Mục Hiển thị chuyển thành thanh icon ngang ngay dưới ribbon (bật/tắt bằng icon, tên hiện khi rê chuột; nhóm: hiển thị · bắt điểm · va chạm/vật lý · vạch thanh θ · hệ số μ, μr, e). Không cho quét chuột bôi đen chữ giao diện (ô nhập vẫn chọn được).
- 2026-12-16 — Gọn giao diện: ẩn mọi chú thích giải thích (dòng hướng dẫn công cụ Chọn, đoạn ghi chú xám trong bảng Thuộc tính / Ràng buộc / Ảnh nền / vật liệu / mate, ô (?) ở dock, dòng trống trong Thành phần); nút ? cạnh nút zoom bật lại tất cả (chỉ nhớ trong phiên). Công cụ khác Chọn chỉ hiện một dòng gợi ý ngắn. Bảng Phân tích chia cột nhãn/giá trị đều hơn. Ảnh tham khảo: kéo dời → 4 góc + tâm ảnh bắt vào gốc tọa độ, khớp, gối, lỗ chốt, tâm tròn/cung phác thảo (12 px, Shift tự do); kéo góc đổi cỡ → góc bắt vào đích gần đường chéo (Alt tự do).
- 2026-12-15 — Kéo rãnh trên part / nền: kéo thân dời cả rãnh, kéo tay nắm hai đầu đổi từng đầu; bắt điểm vào chốt, gối, tâm lỗ, điểm phác thảo, đường tâm thanh; thả đầu rãnh lên chốt / gối thì tự gắn vào rãnh; part đứng yên.
- 2026-12-15 — Mô phỏng tự do: nút Chạy luôn bấm được (kể cả không motor); đang chạy thì nhấn giữ chuột trái trên khâu / part / khớp rồi kéo để tương tác — cơ cấu đi theo ràng buộc và va chạm, khâu do motor dẫn kéo được cả motor (θ theo tay, thả ra motor chạy tiếp), part trọng lực tự do nhấc lên / ném được; part đứng yên không còn tự dừng mô phỏng.
- 2026-12-15 — Rãnh trượt: bề rộng mặc định thích nghi theo zoom như chốt (rãnh nền vẽ kẹp 6–18 px); tạo rãnh trên MP dễ hơn (khâu chứa rãnh lấy theo điểm đầu hoặc cuối, bỏ khâu của gối vừa bắt); đầu rãnh bắt vào chốt/gối thì tự gắn vào rãnh; menu chuột phải rãnh: Gắn chốt / gối vào rãnh…; gối cố định nằm được trong rãnh của khâu/part (part trượt + xoay quanh gối, kiểu cần lắc có rãnh).
- 2026-12-15 — Lỗ chốt trên part dời được (kéo, nhập X/Y, căn chỉnh) mà part đứng yên; kéo chốt / gối cố định bắt điểm vào chốt khác (thả = nối chung) hoặc tâm lỗ tròn vẽ trên part; menu chuột phải khớp thêm Snap nối vào chốt khác, Snap dời trùng tâm (không nối), công tắc bắt điểm khi kéo (Shift = kéo tự do).
- 2026-12-12 — Đổi cách mô phỏng khi có motor (người dùng: bi rơi giả tạo, lag): chế độ lai — cơ cấu motor giải động học, part tự do có trọng lực (bi) chạy động lực học thật (rơi có gia tốc, nảy theo e, lăn, bị cánh khuấy hất theo vận tốc). File 22 bi: mở 19 s → 1 s, chạy ~29 khung/s gần thời gian thật (máy ảo không GPU). Ô tắt/bật trong Hiển thị (tắt = mô hình gần tĩnh cũ).
- 2026-12-12 — Tối ưu mô phỏng nhiều part va chạm (file 22 bi trong máng có cánh khuấy, bi chạm nhau): bộ giải tiếp xúc nhanh ~2× mà kết quả giống hệt từng bit (đường tắt cặp ở xa, lọc điểm gần bằng cận Lipschitz của SDF, JᵀJ phẳng, khử Gauss thưa); sửa lỗi làm tròn khiến mỗi bước 2° bị tách thành 2 bước con (gấp đôi công giải); vẽ: canvas phụ riêng từng khâu + dùng lại ảnh khâu đứng yên khi đang chạy (máng lớn 6.5 ms/khung → 0). Kết quả: 7.8 → ~14 khung/s, quay được ~1.8× góc trong cùng thời gian với file của người dùng (máy ảo không GPU); 60 bước 2° giải trong 2.7 s thay vì ~6.3 s.
- 2026-12-09 — **v1.1**: rà soát bằng kiểm thử tự động (11 mẫu chạy/lưu-mở/DXF, kiểm thử ngẫu nhiên xóa/hoàn tác/chép-dán/dời MP/lưu-mở, bi rơi, con lắc, lò xo, 12 bi động lực học). Sửa: (1) lag vẽ — viền khâu bằng nét vector thay 8 lần drawImage, khung hình 4 khâu 27 → 6 ms (phần mềm), mọi mẫu trừ iris đạt 60 khung/s; (2) lag động lực học nhiều part (collKey) 37 → 56 khung/s; (3) part trọng lực không có gì đỡ tụt ~90 mm mỗi lần sửa/hoàn tác/lưu-mở; (4) xi lanh chạy ngược chiều sau khi lưu → mở giữa hành trình về; (5) con lắc trọng lực ghim chốt không tự dừng (dao động ±0.2°). Thêm số phiên bản APP_VERSION.
- 2026-12-09 — Động lực học thật cho part tự do có trọng lực / lò xo khi chạy không motor (dynamics.js): rơi có gia tốc, va chạm xung lực với ma sát và hệ số hồi phục e (ô mới trong Hiển thị), lăn, bật nảy; vật cản là các khâu/part không có trọng lực. Sửa solveLM để part ghim 1 chốt xa trọng tâm rơi được. Kiểm với file bi + máng của người dùng.
- 2026-12-09 — Cho phép chạy mô phỏng khi chỉ có MP gán trọng lực / lò xo (không motor): nút Chạy không còn bị khóa; part rơi / về lò xo theo thời gian (cùng mô hình gần tĩnh), tự dừng khi cân bằng. Không motor thì tư thế vẽ không còn tự rơi khi dựng lại, bấm Chạy mới rơi.
- 2026-12-09 — Rà soát lệch vị trí CP → MP: (1) sau khi dời/xoay MP, thân va chạm, biên chọn/quét, khung bao, STEP, FEA, rãnh theo nét, mate theo cạnh dùng nhầm khung khớp thay cho khung phác thảo (dframe) → lệch đúng bằng khoảng dời; nay dùng skFrame; (2) hai CP sát nhau vẽ cạnh chung hai lần bị gộp thành một CP, MP đối xứng trùng chỗ bản gốc làm mất hình cả hai → sửa nhận vùng kín (không gộp khác chủ, khử cạnh trùng); (3) reownEnt không ghi đè dframe của MP đã dời.
- 2026-11-15 — Audit kẹt vô lý (frictionJam/wedgeEval): (1) motor mate Xoay (cam là part quay) đẩy part trượt làm lỗi JS trong wedgeEval → vòng mô phỏng dừng hẳn; (2) part do cơ cấu dẫn (khớp/thanh truyền) bị coi là "bị đẩy" khi vật khác bám theo nó → kẹt chết ở cả hai chiều; nay giải lại bước không có tiếp xúc K|B (movesWithoutContact) để biết B có thật sự đẩy K; (3) sai số ngang ~0.01 mm của bộ giải làm part đang rơi khỏi cam bị báo kẹt nêm (α 68°) → chuyển vị K chiếu lên phương được phép (dọc rãnh / tiếp tuyến quanh chốt), ngưỡng đẩy 2e-4 mm; (4) part có chốt xét chiều trượt thật: w = f + μσt, kẹt khi mômen ngược chiều quay (trước: α < φ là kẹt bất kể chiều) — nhãn hiện "ma sát thuận chiều quay" khi α < φ mà không kẹt.
- 2026-11-14 — Thêm biểu tượng app (favicon) để ô truy cập nhanh Chrome không còn hiện chữ "T".
- 2026-11-14 — GitHub Pages mở thẳng app: build.py xuất thêm index.html, thêm .nojekyll.
- 2026-11-14 — Đưa toàn bộ dự án lên GitHub (commit đầu), thêm README, .gitignore, quy tắc Git trong CLAUDE.md, tài liệu bàn giao này.
- 2026-10-31 — Thanh motor mới + sửa núm dính chuột + tùy chọn ẩn vạch biên/điểm chết (xem trên).
