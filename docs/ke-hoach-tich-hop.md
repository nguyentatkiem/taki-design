# Lộ trình tích hợp TAKI DESIGN

## Mốc 2.8 · Tìm mẫu theo nhu cầu

Kho có 961 mẫu. Bốn lối tắt khai giảng, tuyển sinh, livestream và phòng khám dẫn tới mẫu riêng và bộ chiến dịch tương ứng. Cả 140 tên mẫu HyCanvas và nhãn của 919 ô điền hiển thị tiếng Việt. Bài thử `qa/use-case-browser.py` đi từ tìm kiếm trên màn hình điện thoại đến tạo và mở lại dự án.

## Mốc 2.7 · Chia phần và kiểm tra dữ liệu hàng loạt

Cùng danh sách và bộ mẫu có thể xuất nhiều ZIP hoặc PDF. Máy theo dõi khoảng đã xuất trong hộp thoại, hỗ trợ sửa các dòng còn lại và tiếp tục khi hủy. Kiểm tra toàn bộ đo chữ, đọc ảnh và báo lỗi theo số dòng trong dữ liệu nguồn. Bài thử tích hợp đặt tại `qa/batch-scale-browser.py`.

## Mốc 2.6 · Tạo hàng loạt, hiệu ứng và ghép ảnh

Luồng Excel ghép chữ, ảnh và QR theo dòng. Album dùng lại bộ lưới và cơ chế cắt ảnh của trình sửa. Các mốc chuyển động và chuyển trang dùng chung hàm tính vị trí, tỷ lệ và độ hiện giữa trình chiếu và hai bộ xuất MP4/GIF.

## Mốc 2.5 · Quản trị nhóm và thương hiệu

Chủ nhóm có thể giới hạn người xem và người sửa ngay khi tạo thiết kế hoặc thay đổi sau đó. Tài khoản định danh, kiểm tra màu/phông theo bộ nhận diện và lịch sử duyệt hoạt động trên máy chủ nhóm. Dự án cũ giữ nguyên quyền ban đầu. Các bài kiểm tra cho luồng này nằm trong `qa/team-server.mjs` và `qa/team-hycanvas-browser.py`.

## Mốc 2.4 · Chèn và điền mẫu từ kho thống nhất

Kho chính, trình sửa và MCP dùng chung 957 mã mẫu. Cả 140 mẫu HyCanvas có thể xem từng trang, điền trường và chèn vào thiết kế hiện có. Luồng MCP tìm mẫu, đọc khóa trường và tạo bản sao với nội dung mới được kiểm tra trên cùng bộ slide dùng cho kiểm thử chèn trang.

## Mốc 2.3 · Kho nhóm và kho HyCanvas

Bước 6 đã có máy chủ nhóm tự quản, liên kết theo vai trò, cùng sửa bản nháp, bình luận ghim, duyệt theo phiên bản và tạo bản cá nhân từ mẫu đã duyệt. Bước 7 đã nhập 140 mẫu HyCanvas ở commit `e3852a72` (538 trang). Từ kho mẫu có thể tạo dự án rồi chia sẻ bản sao vào nhóm. Bảng dưới đây giữ đối chiếu ở mốc lập kế hoạch.


Mốc đối chiếu là bản 1.1 trên GitHub tại `85391e5`. Giai đoạn 1 mở công cụ từ trình sửa. Các trạng thái trong bảng là trạng thái tại mốc đối chiếu.

| Giai đoạn | Bước trong kế hoạch | Điều kiện bàn giao |
|---|---|---|
| 1. Trình sửa | 0 và 1 | Chèn một hoặc nhiều trang từ kho, hoàn tác, tìm và thay, phối màu/phông, tạo QR và xuất tệp qua giao diện. |
| 2. Kho mẫu và chiến dịch | 2 và 7 | Thử 50 mẫu rồi rà 443 mẫu còn lại. Xét riêng 140 mẫu HyCanvas sau quyết định quyền sử dụng, bắt đầu bằng 10 mẫu. |
| 3. Tài liệu và AI | 3 và 4 | PDF vector chọn được chữ Việt, kiểm thử PPTX hai chiều và tách poster bằng OCR tiếng Việt. |
| 4. Video và âm thanh | 5 và phần video của 8 | Timeline và nhạc trước, nhiều track, keyframe và phụ đề sau. Xuất video rồi mở tệp ngoài ứng dụng. |
| 5. Làm việc nhóm và mở rộng | 6 và phần còn lại của 8 | Kho nhóm, quyền, duyệt theo phiên bản và đồng bộ trước. Phiên hỏi đáp, bảng trắng, tài liệu, bảng tính và tiện ích nghiệm thu độc lập. |

Điểm nhập liệu là DesignDoc của TAKI. Chức năng cần máy chủ chạy theo cấu hình riêng. Quyết định về giấy phép HyCanvas áp dụng trước khi lấy mã hoặc nội dung từ nguồn này. Bản 1.2 sử dụng các nguồn đã duyệt của phương án A.

## Bàn giao 2.2 cho phụ đề ở bước 8

TAKI đọc và xuất SRT/VTT trên máy, gắn các câu vào trang OpenTempl, lưu trong dự án và hiển thị khi trình chiếu hoặc xuất MP4. Kiểm tra tệp và khung hình bằng `qa/captions-browser.py`. Phần video còn lại ở bước 8 là keyframe cho các lớp.

## Bàn giao 2.1 cho âm thanh nhiều rãnh ở bước 8

Trình sửa phối nhạc nền toàn dự án với các rãnh lời đọc, hiệu ứng theo từng trang và tiếng có sẵn của clip. Bộ thu micro dựa trên luồng MediaRecorder của Canvix. Bảng nhạc, bộ trộn và tệp dự án dùng lại nền OpenTempl. Phụ đề và keyframe cho từng lớp là hai hạng mục video tiếp theo.

## Bàn giao 2.0 cho video và âm thanh ở bước 5

Timeline, bảng nhạc, bốn giai điệu tạo tại máy và bộ trộn MP4 dùng lại mã OpenTempl. TAKI nối chúng vào trình sửa, thêm điểm kết thúc, tùy chọn phát lặp và đồng bộ vị trí nhạc khi trình chiếu hoặc xuất riêng một cảnh. Kiểm thử trình duyệt tại `qa/video-audio-browser.py` giải mã MP4 bằng FFmpeg để kiểm tra hình và tiếng. Các phần nhiều rãnh độc lập, keyframe và nhập phụ đề còn ở bước 8.

## Bàn giao 1.9 cho phần Agent/MCP ở bước 4

Trợ lý chạy trên Mac có thể tìm trong 817 mẫu, đọc trường dữ liệu, thay chữ và tạo tệp thiết kế bằng MCP stdio. Bộ dựng mẫu TAKI, thao tác `set_text` của OpenTempl và bộ xuất Yjs được dùng trên cùng một quy trình. Bản 1.9 tập trung vào tạo dự án từ mẫu. Mốc tiếp theo là kiểm thử và nối timeline video, âm thanh và xuất video ở bước 5. Các hạng mục cộng tác và quyền sử dụng 140 mẫu HyCanvas tiếp tục được theo dõi riêng.

## Bàn giao 1.8 cho phần dịch thiết kế ở bước 4

Trình sửa đã có dịch Việt–Anh hai chiều cho lớp chữ, ô bảng và nhãn biểu đồ. Bản dịch lấy từ dữ liệu mẫu, từ gói ngôn ngữ trên trình duyệt có hỗ trợ hoặc do người dùng nhập. Trước khi áp dụng có thể rà biến dữ liệu, số liệu, liên kết và cảnh báo tràn khung. Phần tiếp theo ở bước 4 là Agent/MCP tạo thiết kế có thể mở lại. Quyền sử dụng mẫu HyCanvas, video và làm việc nhóm vẫn là các hạng mục riêng.

## Bàn giao 1.7 cho phần chỉnh ảnh ở bước 4

Tái sử dụng hai mô-đun `inpaint.ts` và `upscale.ts` của Canvix để xóa vật thể bằng cọ và phóng ảnh 2×–4× trong trình sửa OpenTempl. Bộ xử lý chạy trên máy, cho so sánh trước khi áp dụng. Vẫn còn các phần dịch nội dung thiết kế, Agent/MCP và các bước video, làm việc nhóm. 140 mẫu HyCanvas tiếp tục chờ xác minh quyền sử dụng.

## Bàn giao 1.6 cho phần OCR ở bước 3 và 4

Poster và các trang PDF scan được đọc ngay trên máy bằng Tesseract với mô hình tiếng Việt và tiếng Anh. Bản này dùng lại thuật toán lấy màu chữ, phục hồi nền và dựng lớp chữ của OpenTempl, cùng ngưỡng đánh dấu vùng cần soát của Canvix. Người dùng có thể sửa, bỏ chọn và khoanh bổ sung vùng trước khi áp dụng, sau đó lưu thành mẫu. Trang PDF có lớp chữ đi qua bộ nhập PDF hiện có. Các phần xóa vật thể tổng quát, dịch thiết kế, Agent/MCP và xác minh quyền dùng kho mẫu HyCanvas còn mở.

## Bàn giao 1.5 cho phần PowerPoint của giai đoạn 3

Bộ nhập OpenTempl, các lớp bảng và biểu đồ, cùng bộ xuất PptxGenJS của dự án xử lý bảng và sáu kiểu biểu đồ hai chiều. Bản này giữ chữ Việt và số âm, số thập phân qua hai chiều và xuất sổ Excel nhúng. Các kiểu chưa biểu diễn được có thông báo theo trang. Đối chiếu bằng `qa/pptx-data-browser.py`. Phần OCR tiếng Việt và việc xác minh quyền dùng kho mẫu HyCanvas còn mở.

## Bàn giao 1.4 cho giai đoạn 2 và phần PDF của giai đoạn 3

Đã đối chiếu từng chuỗi gốc trong 443 mẫu và đặt nhãn riêng cho 1.974 ô, giữ mã trường để tương thích với mẫu cũ. Có thể bấm vào ô để định vị lớp và trang. Bài kiểm thử giao diện đo chữ thật khi thay nội dung ở từng ô.

Bản xuất qua hộp thoại in dùng SVG và phông cục bộ từ OpenTempl. Phạm vi gồm một hoặc nhiều trang, chữ tiếng Việt chọn được, lề xén 3 mm và dấu cắt. Hạng mục PPTX hai chiều, OCR tiếng Việt và xét 140 mẫu HyCanvas tiếp tục nằm trong lộ trình. Bản trước để đối chiếu là `ae9d99f`.

## Bàn giao 1.3 cho giai đoạn 2

493/493 mẫu còn thiếu đã có ô điền nối với lớp chữ ở mọi kiểu phối. 50 mẫu có nhãn biên tập theo ngữ nghĩa, 443 mẫu có nhãn gợi ý theo lớp chữ. Cả ba bộ ra mắt sản phẩm, tuyển dụng và khuyến mãi dùng được từ trang chủ. Kiểm tra thị giác riêng từng bố cục của 443 mẫu và quyết định sử dụng 140 mẫu HyCanvas vẫn đang mở.

## Danh mục kiểm tra

| Chức năng | Mốc 1.1 | Bước triển khai | Mã đối chiếu |
|---|---|---|---|
| Kho mẫu gốc và biến thể | Đã dùng được | Kiểm thử mỗi bản và bước 7 | [TAKI DESIGN · build-catalog.mjs](https://github.com/nguyentatkiem/taki-design/blob/85391e51077dec66e6911e5eb38b19b3ebdeac9e/scripts/build-catalog.mjs) · [TAKI DESIGN · catalog.vi.json](https://github.com/nguyentatkiem/taki-design/blob/85391e51077dec66e6911e5eb38b19b3ebdeac9e/apps/editor/src/taki/catalog.vi.json) |
| Điền nội dung trước khi mở mẫu | Đã ghép một phần | Bước 2 | [TAKI DESIGN · TemplateDetail.tsx](https://github.com/nguyentatkiem/taki-design/blob/85391e51077dec66e6911e5eb38b19b3ebdeac9e/apps/editor/src/taki/TemplateDetail.tsx) · [TAKI DESIGN · prepare.ts](https://github.com/nguyentatkiem/taki-design/blob/85391e51077dec66e6911e5eb38b19b3ebdeac9e/apps/editor/src/taki/batch/prepare.ts) · [Canvix · fields.ts](https://github.com/mir-ashiq/canvix/blob/d0c249ab82e15f202b70db525a7e14bac2bd8b07/src/lib/templates/fields.ts) |
| Mẫu cá nhân và mẫu nhân viên | Đã dùng được | Kiểm thử mỗi bản | [TAKI DESIGN · PersonalTemplates.tsx](https://github.com/nguyentatkiem/taki-design/blob/85391e51077dec66e6911e5eb38b19b3ebdeac9e/apps/editor/src/taki/PersonalTemplates.tsx) · [TAKI DESIGN · StaffEdition.tsx](https://github.com/nguyentatkiem/taki-design/blob/85391e51077dec66e6911e5eb38b19b3ebdeac9e/apps/editor/src/taki/StaffEdition.tsx) |
| CSV và xuất hàng loạt | Đã dùng được | Kiểm thử mỗi bản | [TAKI DESIGN · data.ts](https://github.com/nguyentatkiem/taki-design/blob/85391e51077dec66e6911e5eb38b19b3ebdeac9e/apps/editor/src/taki/batch/data.ts) · [TAKI DESIGN · output.ts](https://github.com/nguyentatkiem/taki-design/blob/85391e51077dec66e6911e5eb38b19b3ebdeac9e/apps/editor/src/taki/batch/output.ts) · [Canvix · fields.ts](https://github.com/mir-ashiq/canvix/blob/d0c249ab82e15f202b70db525a7e14bac2bd8b07/src/lib/templates/fields.ts) |
| Chèn một mẫu vào dự án đang mở | Có mã trong TAKI, chưa nối đủ | Bước 1 | [OpenTempl · TemplatesPanel.tsx](https://github.com/noah-thing/opentempl/blob/015064f1005e63563f73ebe0dfbeb84d90439bcc/apps/editor/src/panels/TemplatesPanel.tsx) · [TAKI DESIGN · Studio.tsx](https://github.com/nguyentatkiem/taki-design/blob/85391e51077dec66e6911e5eb38b19b3ebdeac9e/apps/editor/src/taki/Studio.tsx) |
| Đổi phong cách toàn bộ mẫu | Có mã trong TAKI, chưa nối đủ | Bước 1 | [OpenTempl · StylesPanel.tsx](https://github.com/noah-thing/opentempl/blob/015064f1005e63563f73ebe0dfbeb84d90439bcc/apps/editor/src/panels/StylesPanel.tsx) · [TAKI DESIGN · Brands.tsx](https://github.com/nguyentatkiem/taki-design/blob/85391e51077dec66e6911e5eb38b19b3ebdeac9e/apps/editor/src/taki/Brands.tsx) |
| Tạo thiết kế từ mô tả | Đã ghép một phần | Bước 2 | [TAKI DESIGN · brief.ts](https://github.com/nguyentatkiem/taki-design/blob/85391e51077dec66e6911e5eb38b19b3ebdeac9e/apps/editor/src/taki/brief.ts) · [Canvix · compile.ts](https://github.com/mir-ashiq/canvix/blob/d0c249ab82e15f202b70db525a7e14bac2bd8b07/src/lib/design-engine/compile.ts) · [Canvix · compositions.ts](https://github.com/mir-ashiq/canvix/blob/d0c249ab82e15f202b70db525a7e14bac2bd8b07/src/lib/design-engine/compositions.ts) |
| Một lần điền cho cả chiến dịch | Đã ghép một phần | Bước 2 | [TAKI DESIGN · campaign-kit.ts](https://github.com/nguyentatkiem/taki-design/blob/85391e51077dec66e6911e5eb38b19b3ebdeac9e/apps/editor/src/taki/campaign-kit.ts) · [Canvix · compositions.ts](https://github.com/mir-ashiq/canvix/blob/d0c249ab82e15f202b70db525a7e14bac2bd8b07/src/lib/design-engine/compositions.ts) |
| Đổi kích thước và xuất nhiều khổ | Đã dùng được | Kiểm thử mỗi bản | [TAKI DESIGN · ResizePanel.tsx](https://github.com/nguyentatkiem/taki-design/blob/85391e51077dec66e6911e5eb38b19b3ebdeac9e/apps/editor/src/panels/ResizePanel.tsx) · [TAKI DESIGN · SocialSizes.tsx](https://github.com/nguyentatkiem/taki-design/blob/85391e51077dec66e6911e5eb38b19b3ebdeac9e/apps/editor/src/taki/SocialSizes.tsx) |
| Chỉnh lớp, ảnh, khung và chữ | Đã dùng được | Kiểm thử mỗi bản | [TAKI DESIGN · StudioPanels.tsx](https://github.com/nguyentatkiem/taki-design/blob/85391e51077dec66e6911e5eb38b19b3ebdeac9e/apps/editor/src/taki/StudioPanels.tsx) · [TAKI DESIGN · FramePanel.tsx](https://github.com/nguyentatkiem/taki-design/blob/85391e51077dec66e6911e5eb38b19b3ebdeac9e/apps/editor/src/taki/FramePanel.tsx) |
| Bảng dữ liệu, biểu đồ và lịch sử | Đã dùng được | Kiểm thử mỗi bản | [TAKI DESIGN · DataPanel.tsx](https://github.com/nguyentatkiem/taki-design/blob/85391e51077dec66e6911e5eb38b19b3ebdeac9e/apps/editor/src/taki/DataPanel.tsx) · [TAKI DESIGN · HistoryPanel.tsx](https://github.com/nguyentatkiem/taki-design/blob/85391e51077dec66e6911e5eb38b19b3ebdeac9e/apps/editor/src/panels/HistoryPanel.tsx) |
| Tìm, thay và bảng lệnh | Có mã trong TAKI, chưa nối đủ | Bước 1 | [OpenTempl · FindReplace.tsx](https://github.com/noah-thing/opentempl/blob/015064f1005e63563f73ebe0dfbeb84d90439bcc/apps/editor/src/chrome/FindReplace.tsx) · [TAKI DESIGN · shortcuts.ts](https://github.com/nguyentatkiem/taki-design/blob/85391e51077dec66e6911e5eb38b19b3ebdeac9e/apps/editor/src/editor/shortcuts.ts) · [TAKI DESIGN · EditorScreen.tsx](https://github.com/nguyentatkiem/taki-design/blob/85391e51077dec66e6911e5eb38b19b3ebdeac9e/apps/editor/src/editor/EditorScreen.tsx) |
| Tạo QR cho poster và slide | Có mã trong TAKI, chưa nối đủ | Bước 1 | [OpenTempl · ToolsPanel.tsx](https://github.com/noah-thing/opentempl/blob/015064f1005e63563f73ebe0dfbeb84d90439bcc/apps/editor/src/panels/ToolsPanel.tsx) · [Canvix · QRApp.tsx](https://github.com/mir-ashiq/canvix/blob/d0c249ab82e15f202b70db525a7e14bac2bd8b07/src/components/editor/apps/QRApp.tsx) · [TAKI DESIGN · Studio.tsx](https://github.com/nguyentatkiem/taki-design/blob/85391e51077dec66e6911e5eb38b19b3ebdeac9e/apps/editor/src/taki/Studio.tsx) |
| PDF một trang và PDF cho nhà in | Đã ghép một phần | Bước 1, 3 | [TAKI DESIGN · PilotEditor.tsx](https://github.com/nguyentatkiem/taki-design/blob/85391e51077dec66e6911e5eb38b19b3ebdeac9e/apps/editor/src/taki/PilotEditor.tsx) · [OpenTempl · exporters.ts](https://github.com/noah-thing/opentempl/blob/015064f1005e63563f73ebe0dfbeb84d90439bcc/apps/editor/src/export/exporters.ts) · [TAKI DESIGN · StaffEdition.tsx](https://github.com/nguyentatkiem/taki-design/blob/85391e51077dec66e6911e5eb38b19b3ebdeac9e/apps/editor/src/taki/StaffEdition.tsx) |
| PDF vector có thể chọn chữ | Còn ở repo nguồn | Bước 3 | [TAKI DESIGN · output.ts](https://github.com/nguyentatkiem/taki-design/blob/85391e51077dec66e6911e5eb38b19b3ebdeac9e/apps/editor/src/taki/batch/output.ts) · [Canvix · pdf-export.ts](https://github.com/mir-ashiq/canvix/blob/d0c249ab82e15f202b70db525a7e14bac2bd8b07/src/lib/pdf-export.ts) · [Canvix · vector-page.ts](https://github.com/mir-ashiq/canvix/blob/d0c249ab82e15f202b70db525a7e14bac2bd8b07/src/lib/pdf/vector-page.ts) |
| SVG, WebP và nền trong suốt | Có mã trong TAKI, chưa nối đủ | Bước 1 | [OpenTempl · exporters.ts](https://github.com/noah-thing/opentempl/blob/015064f1005e63563f73ebe0dfbeb84d90439bcc/apps/editor/src/export/exporters.ts) · [TAKI DESIGN · PilotEditor.tsx](https://github.com/nguyentatkiem/taki-design/blob/85391e51077dec66e6911e5eb38b19b3ebdeac9e/apps/editor/src/taki/PilotEditor.tsx) · [TAKI DESIGN · main.cjs](https://github.com/nguyentatkiem/taki-design/blob/85391e51077dec66e6911e5eb38b19b3ebdeac9e/apps/desktop/main.cjs) |
| Nhập PPTX, PDF để tái sử dụng | Đã ghép một phần | Bước 3, 4 | [TAKI DESIGN · pptxImport.ts](https://github.com/nguyentatkiem/taki-design/blob/85391e51077dec66e6911e5eb38b19b3ebdeac9e/apps/editor/src/io/pptxImport.ts) · [TAKI DESIGN · pdfImport.ts](https://github.com/nguyentatkiem/taki-design/blob/85391e51077dec66e6911e5eb38b19b3ebdeac9e/apps/editor/src/io/pdfImport.ts) · [TAKI DESIGN · README.md](https://github.com/nguyentatkiem/taki-design/blob/85391e51077dec66e6911e5eb38b19b3ebdeac9e/README.md) |
| Xuất slide PowerPoint | Đã ghép một phần | Bước 3 | [TAKI DESIGN · SlidesExport.tsx](https://github.com/nguyentatkiem/taki-design/blob/85391e51077dec66e6911e5eb38b19b3ebdeac9e/apps/editor/src/taki/SlidesExport.tsx) · [TAKI DESIGN · pptx.ts](https://github.com/nguyentatkiem/taki-design/blob/85391e51077dec66e6911e5eb38b19b3ebdeac9e/apps/editor/src/export/pptx.ts) |
| Xóa nền ảnh ngoại tuyến | Đã dùng được | Kiểm thử mỗi bản | [TAKI DESIGN · CutoutDialog.tsx](https://github.com/nguyentatkiem/taki-design/blob/85391e51077dec66e6911e5eb38b19b3ebdeac9e/apps/editor/src/taki/CutoutDialog.tsx) · [TAKI DESIGN · AI-model.md](https://github.com/nguyentatkiem/taki-design/blob/85391e51077dec66e6911e5eb38b19b3ebdeac9e/docs/AI-model.md) |
| Đổi ảnh poster thành mẫu sửa được | Có mã trong TAKI, chưa nối đủ | Bước 4 | [OpenTempl · magicLayers.ts](https://github.com/noah-thing/opentempl/blob/015064f1005e63563f73ebe0dfbeb84d90439bcc/apps/editor/src/tools/magicLayers.ts) · [OpenTempl · layers.ts](https://github.com/noah-thing/opentempl/blob/015064f1005e63563f73ebe0dfbeb84d90439bcc/apps/editor/src/generate/layers.ts) · [Canvix · MagicLayersDialog.tsx](https://github.com/mir-ashiq/canvix/blob/d0c249ab82e15f202b70db525a7e14bac2bd8b07/src/components/editor/MagicLayersDialog.tsx) |
| Xóa vật thể, dịch cả thiết kế | Còn ở repo nguồn | Bước 4 | [Canvix · inpaint.ts](https://github.com/mir-ashiq/canvix/blob/d0c249ab82e15f202b70db525a7e14bac2bd8b07/src/lib/inpaint.ts) · [Canvix · TranslateDialog.tsx](https://github.com/mir-ashiq/canvix/blob/d0c249ab82e15f202b70db525a7e14bac2bd8b07/src/components/editor/TranslateDialog.tsx) · [TAKI DESIGN · TemplateDetail.tsx](https://github.com/nguyentatkiem/taki-design/blob/85391e51077dec66e6911e5eb38b19b3ebdeac9e/apps/editor/src/taki/TemplateDetail.tsx) |
| Timeline, clip và âm thanh | Có mã trong TAKI, chưa nối đủ | Bước 5 | [OpenTempl · Timeline.tsx](https://github.com/noah-thing/opentempl/blob/015064f1005e63563f73ebe0dfbeb84d90439bcc/apps/editor/src/chrome/Timeline.tsx) · [OpenTempl · AudioPanel.tsx](https://github.com/noah-thing/opentempl/blob/015064f1005e63563f73ebe0dfbeb84d90439bcc/apps/editor/src/panels/AudioPanel.tsx) · [TAKI DESIGN · MotionExport.tsx](https://github.com/nguyentatkiem/taki-design/blob/85391e51077dec66e6911e5eb38b19b3ebdeac9e/apps/editor/src/taki/MotionExport.tsx) |
| Phụ đề video và dựng nhiều track | Còn ở repo nguồn | Bước 8 | [HyCanvas · captions.ts](https://github.com/hyscaler/HyCanvas/blob/e3852a72f6c51c387b0d41377e8952084834af8c/frontend/src/lib/video/captions.ts) · [HyCanvas · README.md](https://github.com/hyscaler/HyCanvas/blob/e3852a72f6c51c387b0d41377e8952084834af8c/README.md) · [TAKI DESIGN · MotionExport.tsx](https://github.com/nguyentatkiem/taki-design/blob/85391e51077dec66e6911e5eb38b19b3ebdeac9e/apps/editor/src/taki/MotionExport.tsx) |
| Bình luận ngay trên thiết kế | Có mã trong TAKI, chưa nối đủ | Bước 6 | [OpenTempl · CommentsPanel.tsx](https://github.com/noah-thing/opentempl/blob/015064f1005e63563f73ebe0dfbeb84d90439bcc/apps/editor/src/panels/CommentsPanel.tsx) · [TAKI DESIGN · EditorScreen.tsx](https://github.com/nguyentatkiem/taki-design/blob/85391e51077dec66e6911e5eb38b19b3ebdeac9e/apps/editor/src/editor/EditorScreen.tsx) · [Canvix · CommentsPanel.tsx](https://github.com/mir-ashiq/canvix/blob/d0c249ab82e15f202b70db525a7e14bac2bd8b07/src/components/editor/CommentsPanel.tsx) |
| Chia sẻ liên kết và cùng chỉnh sửa | Có mã trong TAKI, chưa nối đủ | Bước 6 | [OpenTempl · ShareDialog.tsx](https://github.com/noah-thing/opentempl/blob/015064f1005e63563f73ebe0dfbeb84d90439bcc/apps/editor/src/chrome/ShareDialog.tsx) · [OpenTempl · relayProvider.ts](https://github.com/noah-thing/opentempl/blob/015064f1005e63563f73ebe0dfbeb84d90439bcc/apps/editor/src/collab/relayProvider.ts) · [Canvix · collab](https://github.com/mir-ashiq/canvix/tree/d0c249ab82e15f202b70db525a7e14bac2bd8b07/src/app/api/collab) |
| Duyệt bài và bảo vệ thương hiệu | Còn ở repo nguồn | Bước 6 | [HyCanvas · approvals.go](https://github.com/hyscaler/HyCanvas/blob/e3852a72f6c51c387b0d41377e8952084834af8c/backend/internal/approvals/approvals.go) · [HyCanvas · enforcement.go](https://github.com/hyscaler/HyCanvas/blob/e3852a72f6c51c387b0d41377e8952084834af8c/backend/internal/brand/enforcement.go) · [TAKI DESIGN · StaffEdition.tsx](https://github.com/nguyentatkiem/taki-design/blob/85391e51077dec66e6911e5eb38b19b3ebdeac9e/apps/editor/src/taki/StaffEdition.tsx) |
| Tài khoản, chủ sở hữu và kho dùng chung | Còn ở repo nguồn | Bước 6 | [Canvix · auth](https://github.com/mir-ashiq/canvix/tree/d0c249ab82e15f202b70db525a7e14bac2bd8b07/src/app/api/auth) · [Canvix · admin](https://github.com/mir-ashiq/canvix/tree/d0c249ab82e15f202b70db525a7e14bac2bd8b07/src/components/admin) · [TAKI DESIGN · designs.ts](https://github.com/nguyentatkiem/taki-design/blob/85391e51077dec66e6911e5eb38b19b3ebdeac9e/apps/editor/src/io/designs.ts) |
| AI Agent và MCP thao tác thiết kế | Đã ghép một phần | Bước 4 | [OpenTempl · server.ts](https://github.com/noah-thing/opentempl/blob/015064f1005e63563f73ebe0dfbeb84d90439bcc/mcp/server.ts) · [Canvix · tools.ts](https://github.com/mir-ashiq/canvix/blob/d0c249ab82e15f202b70db525a7e14bac2bd8b07/src/lib/design-agent/tools.ts) · [TAKI DESIGN · main.go](https://github.com/nguyentatkiem/taki-design/blob/85391e51077dec66e6911e5eb38b19b3ebdeac9e/scripts/localhost-mac/main.go) |
| Whiteboard, tài liệu và bảng tính có công thức | Còn ở repo nguồn | Bước 8 | [HyCanvas · WhiteboardSurface.tsx](https://github.com/hyscaler/HyCanvas/blob/e3852a72f6c51c387b0d41377e8952084834af8c/frontend/src/components/editor/WhiteboardSurface.tsx) · [HyCanvas · DocSurface.tsx](https://github.com/hyscaler/HyCanvas/blob/e3852a72f6c51c387b0d41377e8952084834af8c/frontend/src/components/editor/DocSurface.tsx) · [HyCanvas · evaluate.ts](https://github.com/hyscaler/HyCanvas/blob/e3852a72f6c51c387b0d41377e8952084834af8c/packages/formula/src/evaluate.ts) |
| Bình chọn và hỏi đáp trong buổi trình chiếu | Còn ở repo nguồn | Bước 8 | [HyCanvas · audience.go](https://github.com/hyscaler/HyCanvas/blob/e3852a72f6c51c387b0d41377e8952084834af8c/backend/internal/audience/audience.go) · [HyCanvas · AudienceStage.tsx](https://github.com/hyscaler/HyCanvas/blob/e3852a72f6c51c387b0d41377e8952084834af8c/frontend/src/components/editor/AudienceStage.tsx) · [TAKI DESIGN · Present.tsx](https://github.com/nguyentatkiem/taki-design/blob/85391e51077dec66e6911e5eb38b19b3ebdeac9e/apps/editor/src/present/Present.tsx) |
| Kho tiện ích mở rộng | Còn ở repo nguồn | Bước 8 | [Canvix · manifest.ts](https://github.com/mir-ashiq/canvix/blob/d0c249ab82e15f202b70db525a7e14bac2bd8b07/src/lib/plugins/manifest.ts) · [Canvix · PluginRuntime.tsx](https://github.com/mir-ashiq/canvix/blob/d0c249ab82e15f202b70db525a7e14bac2bd8b07/src/components/editor/apps/PluginRuntime.tsx) · [TAKI DESIGN · Studio.tsx](https://github.com/nguyentatkiem/taki-design/blob/85391e51077dec66e6911e5eb38b19b3ebdeac9e/apps/editor/src/taki/Studio.tsx) |

## Phần phát hiện thêm cần thử trong các giai đoạn sau

- Canvix có luồng tìm video kho qua nhà cung cấp tại [stock-video](https://github.com/mir-ashiq/canvix/tree/d0c249ab82e15f202b70db525a7e14bac2bd8b07/src/app/api/stock-video). Xếp vào giai đoạn 4, kiểm tra cấu hình nhà cung cấp và quyền từng video.
- Khi thêm một menu hoặc một lệnh, thử đường vào trên giao diện tiếng Việt và trên tệp v1.1. Chạy lại các bài thử đã có cho kho mẫu, dự án, bộ chiến dịch và mẫu nhân viên trước khi phát hành rộng.
