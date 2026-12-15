# TAKI DESIGN · Phiên bản nội bộ 4.4.0

Ứng dụng dùng chung một bộ mã cho web và Electron. Kho dùng chung có 961 mẫu từ TAKI Việt Nam, OpenTempl, Canvix và HyCanvas. Mỗi mẫu mở thành bản sao riêng trong IndexedDB. Tệp `.takidesign` đóng gói tài liệu và dữ liệu ảnh. Với web, triển khai tĩnh thư mục `dist/app` qua HTTPS hoặc localhost. Để chạy ngay, mở thư mục Web đã biên dịch trong gói bàn giao.

## Tìm mẫu bằng ảnh và chỉnh cấu trúc trong bản 4.4

![Kết quả tìm từ ảnh poster trong kho mẫu](docs/screens/visual-search-4.4.webp)

- Ở trang chủ hoặc kho mẫu, chọn **Tìm mẫu bằng ảnh** rồi thả một ảnh PNG, JPEG hoặc WebP. Kết quả được xếp theo màu sắc, phân bố vùng sáng tối và tỷ lệ khung. Có thể ưu tiên bảng màu hoặc bố cục, xem thêm kết quả và mở mẫu để sửa. Tìm trong kho mẫu tôn trọng bộ lọc hiện hành. Ảnh tham chiếu được đọc tại máy.
- Trong **Trợ lý AI**, thử *Thêm nút “Đăng ký” dưới học phí, gom hai dòng thông tin thành một nhóm*. Nếu trang có nhiều dòng trùng tên, chọn đúng lớp hoặc nhóm lớp và nêu rõ trong câu lệnh. Xem trước rồi nhấn **Áp dụng thay đổi**. Nền nút và nhãn là các lớp chỉnh được. Một lần hoàn tác khôi phục cả thao tác. Nguồn xử lý đang dùng hiện ngay dưới tên trợ lý.
- Với yêu cầu *Dùng phương án hôm qua cho story*, ứng dụng đối chiếu ngày duyệt trên thiết bị, hiển thị bản và chờ nhấn **Dùng phương án cho story**. Nếu ngày đó không có bản khớp, mở một lượt duyệt khác trong lịch sử. Những lượt duyệt từ trước 4.4 vẫn mở được thủ công và chỉ hiển thị ngày tạo.

## Chat và chiến dịch trong bản 4.3

![Chat thiết kế theo dự án trong TAKI Design 4.3](docs/screens/chat-4.3.webp)

Mở một dự án, chọn **Trợ lý AI**. Hội thoại lưu trên thiết bị theo từng dự án. Bấm **Góp ý trên điện thoại** để xem vùng chữ cần cân nhắc và so hai phương án. Nguồn tại máy dùng kích thước chữ và màu nền trang. Trong **Nguồn xử lý và phạm vi**, kết nối ChatGPT, chọn **Hạn mức ChatGPT** và bật **Gửi ảnh trang hiện tại** để hỏi về bản dựng thật. Khi dùng ChatGPT, ứng dụng gửi mô tả lớp, lịch sử gần đây và các đặc điểm mẫu chuẩn đã chọn. Ảnh được gửi theo lựa chọn của người dùng. Gợi ý cần được duyệt trước khi thay trang gốc.

Dùng **Xem lại bản duyệt**, sau đó **Dùng phương án cho story** để tạo thiết kế riêng 1080 × 1920 từ lần duyệt đó. Trong **Mẫu chuẩn đã duyệt**, chọn tối đa 10 thiết kế. TAKI ghi nhận bố cục trang, phông và màu theo vai trò tiêu đề, nội dung, hình chính và lời kêu gọi hành động. Chọn một mẫu cụ thể trong trình sửa hoặc **Thiết kế từ mô tả → Nhận diện, ảnh và nguồn AI**. Thư viện tham chiếu nằm trên thiết bị.

Trong chat hoặc **Bộ chiến dịch → Tạo chiến dịch bằng một yêu cầu**, nhập “Ra mắt đèn HULAKO SW02, một poster, hai story và một ảnh bìa”. Thêm ảnh, logo, chọn dòng và cột từ Excel/CSV. Có thể dùng bố cục tại máy hoặc ChatGPT. Xem trước từng bản, đánh dấu bản duyệt rồi xuất ZIP. Giá và SKU lấy theo dòng nguồn đã chọn. Khi sửa nội dung chiến dịch, duyệt lại các bản trước khi xuất. Lịch sử dự án có liên kết mở lại bộ đã tạo.

## Làm việc với bản 4.2

![Bản dọc trong trình sửa TAKI Design](docs/screens/editor-4.2.webp)

- **Trang chủ** có lối mở lại dự án và bốn việc thường dùng. Trong kho mẫu, **Xem nhanh** cho lật trang và thử khổ trước khi mở dự án.
- **Bộ chiến dịch** có 12 loại. Chọn ảnh thư viện, ảnh sản phẩm hoặc hình học. Có thể nhập giá, SKU và QR. Sau khi tạo, các khổ nằm cạnh nhau. **Sửa thông tin chung** cho biết khổ chịu ảnh hưởng. **Sửa riêng** giữ nội dung, điểm lấy nét và cỡ tiêu đề của khổ đó. Đánh dấu vùng nhãn bằng tọa độ phần trăm trên ảnh gốc để nhận cảnh báo khi cắt. Mở lại từ **Chiến dịch đã lưu** trên cùng thiết bị và địa chỉ. Bản mở riêng trong trình sửa và ZIP là bản sao.
- **Thiết kế từ mô tả** cho phối tiêu đề của một phương án với bố cục của phương án khác. Có thể khóa logo, ngày và giá của bìa. Chế độ tại máy dùng quy tắc dàn trang. Kết nối ChatGPT tùy chọn bổ sung gợi ý nội dung và lý do chọn mẫu.
- **Xuất thiết kế** có ba mục đích đăng mạng xã hội, gửi bản in và gửi bản sửa. **Công cụ → Đối chiếu tệp đã xuất** đọc lại PNG, từng trang PDF hoặc PNG trong ZIP bằng OCR Việt–Anh và bộ giải mã QR tại máy. Có thể dùng lại bảng dữ liệu ở màn hình hàng loạt. Nối các trường cần kiểm tra và cột tên tệp khi thứ tự ảnh khác thứ tự Excel. PDF nhiều trang dùng tên `ten.pdf#1`. Chọn mỗi dòng tương ứng một trang. OCR không chắc chắn cần người xem lại. Báo cáo CSV giữ số dòng nguồn.
- **Đo với Canva** dùng cùng 3 đề tuyển sinh, bán đèn HULAKO và chứng nhận. Cho 5 nhân viên làm độc lập, đảo thứ tự hai công cụ, ghi thời gian từ nhận đề tới xuất đúng file. Mục tiêu thử nghiệm là 4/5 người xong trong 5 phút và thời gian trung vị giảm ít nhất 20%. Trộn ẩn tên công cụ khi chấm đầu ra về tính dễ đọc, độ chính xác và bố cục.

## Dùng bản 4.4 trên máy cá nhân

Từ thư mục mã nguồn, chạy các lệnh dưới đây với Node.js theo phiên bản của repo. Trên Mac cũng có thể chạy bản Electron từ mã nguồn sau khi build. Địa chỉ Studio cá nhân là `http://127.0.0.1:5181`. Dùng lại cùng địa chỉ và trình duyệt để mở tiếp dữ liệu đã lưu.

```sh
git submodule update --init --recursive
npm ci
npm run build
npm run studio
```

- **Thiết kế từ mô tả** tìm trong 961 mẫu, so ba bản nháp, dùng ảnh đã chọn, logo, phông và màu của thương hiệu.
- **Trợ lý AI** có lệnh tiếng Việt tại máy và tùy chọn **Continue with ChatGPT**. Chọn phạm vi, xem trước rồi áp dụng. Các lượt tiếp theo dùng bản vừa sửa. Đăng nhập và quyền sử dụng hạn mức là hai bước riêng. Thông tin xác thực được bảo vệ bằng kho hệ điều hành ở Electron hoặc nằm trong bộ nhớ của máy chủ localhost đến khi thoát. Khi dùng bản web tĩnh, người dùng có thể chỉnh thủ công và nhập ảnh từ ChatGPT.
- **Đổi kích thước → Xuất nhiều khổ** liên kết nội dung từ bản gốc, cho xem trang di động và chỉnh vị trí riêng trước khi xuất. Các tệp đã tải là bản sao tại thời điểm xuất.
- **Chỉnh ảnh → Studio ảnh sản phẩm** cho tô vùng thay nền, bảo vệ nhãn, thêm bóng và đưa kết quả vào kho. Có thể nhập ảnh nền đã tạo trong ChatGPT. Sinh nền trực tiếp qua Image API dùng API key riêng và có bước xem số ảnh, dự trù chi phí, trần cho phiên. Giá thực tế do nhà cung cấp tính. Chỉ mô tả nền được gửi trong luồng này.
- **Hàng loạt → Trợ lý ghép cột Excel** gợi ý trên máy hoặc gửi tiêu đề cột đã chọn cho ChatGPT. Duyệt cặp ghép và chạy thử ba dòng đầu. Các giá trị Excel và khâu xuất được xử lý tại máy.
- Nút tìm kiếm trong trình sửa tìm lệnh, mẫu và ảnh. Kho tải lên cho xếp ảnh theo chiến dịch. Chủ nhóm có thể ghim mẫu đã duyệt. Trang chủ có lối mở lại thiết kế gần nhất.

Tài liệu tích hợp chính thức gồm [đăng nhập và cấp quyền](https://developers.openai.com/siwc/token-sharing-open-source/sign-in), [mô hình và hội thoại](https://developers.openai.com/siwc/token-sharing-open-source/models-and-inference) và [diện ứng dụng được hỗ trợ](https://developers.openai.com/siwc/quickstart). Cần xác nhận điều kiện với OpenAI trước khi cung cấp kết nối thuê bao dưới dạng dịch vụ lưu trữ từ xa.

## Lưu hiệu ứng ảnh và ghép từ Excel trong bản 2.11

Trong **Chỉnh ảnh → Hiệu ứng của tôi**, đặt tên rồi chọn **Lưu hiệu ứng hiện tại**. Bộ hiệu ứng lưu các thông số màu, bộ lọc và cường độ, hai tông màu, độ sắc nét, hạt phim, làm mờ và tối góc trên thiết bị. Mở một ảnh ở dự án khác, chọn hiệu ứng đã lưu rồi bấm **Áp dụng cho ảnh này**. Có thể hoàn tác thao tác áp dụng. Vùng cắt và vị trí khung ảnh được điều chỉnh riêng.

Trong **Hàng loạt**, mỗi khung ảnh có một mục **Hiệu ứng**. Chọn một hiệu ứng chung hoặc ghép với cột Excel/CSV. Ví dụ, cột `PhongCach` có ba dòng `Chân dung ấm`, `Silver` và `Gốc`. Dòng đầu dùng hiệu ứng anh đã lưu cùng tên, dòng thứ hai dùng bộ lọc đen trắng có sẵn, dòng cuối dùng ảnh gốc. Ô trống giữ hiệu ứng của khung mẫu. **Kiểm tra toàn bộ** báo dòng có tên hiệu ứng chưa tồn tại. Bản xem trước, ZIP ảnh PNG, PDF và dự án chỉnh sửa dùng cùng bộ thông số.

## Ghép ảnh từ kho Tải lên trong bản 2.10

Trong **Tải lên**, nhập ảnh một lần rồi chọn **Tải danh mục ảnh CSV**. Sao chép cột **Tên ảnh** hoặc **Mã ảnh** vào Excel. Để chọn đúng ảnh khi trùng tên, mở **Mã ảnh → Sao chép mã** dưới ảnh thu nhỏ. Mã này dùng trong kho của trình duyệt hoặc ứng dụng trên thiết bị đang dùng.

Mở thiết kế có khung ảnh, chọn **Hàng loạt**, nhập bảng Excel/CSV và ghép cột vào trường **Ảnh**. Bật **Dùng thêm ảnh trong kho Tải lên**. Có thể dùng cùng lúc ảnh trong kho và tệp trên máy. Tên đầy đủ có ưu tiên cao hơn tên bỏ phần mở rộng. Nếu cùng tên, tệp chọn riêng cho lô có ưu tiên cao hơn ảnh trong kho. Một mã ảnh lấy trực tiếp ảnh tương ứng trong kho.

Đặt **Vị trí cắt ảnh** cho từng khung. Ví dụ, chọn **Trên** để ưu tiên phần đầu ảnh chân dung khi thay vào khung vuông. Dùng **Kiểm tra toàn bộ** trước khi tạo dự án hoặc xuất PNG/PDF. Khi danh mục trên thiết bị thay đổi, chọn **Cập nhật danh mục ảnh** để kiểm tra và xuất lại từ đầu.

## Chỉnh ảnh và tùy chỉnh hàng loạt trong bản 2.9

- **Tải lên** cho phép chọn nhiều ảnh hoặc kéo thả PNG, JPEG và WebP. Mỗi ảnh tối đa 8 MiB. Kho lưu trên thiết bị, tìm theo tên và dùng lại giữa các dự án. Có thể chèn lớp mới hoặc thay trong khung đang chọn. Gỡ ảnh khỏi kho vẫn giữ bản ảnh đã chèn trong thiết kế. Trong cùng bảng, **Chèn SVG, video hoặc âm thanh** đặt tệp vào trang đang mở. Âm thanh được thêm vào cảnh.
- **Chỉnh ảnh → Cắt ảnh chính xác** cho phép nhập tỷ lệ phóng và vị trí ngang, dọc trong khung. Trong phần hiệu ứng, chỉnh cường độ bộ lọc, độ sắc nét và hai màu tùy chọn. Chọn **Áp dụng hiệu ứng cho nhiều ảnh** để sao chép các thiết lập sang ảnh khác trên trang hoặc toàn bộ thiết kế. Lệnh này bỏ qua lớp ẩn, lớp khóa và khung trống, có thể hoàn tác một lần.
- Trong **Hàng loạt**, mở **Định dạng** dưới trường chữ đã ghép để chỉnh chữ hoa/thường, viết hoa đầu từ, bỏ khoảng trắng hoặc thêm tiền tố, hậu tố. Có thể ghép cột màu dạng `#RGB` hoặc `#RRGGBB` với **Màu nền trang**. Bản xem trước, dự án mới và bản xuất dùng chung dữ liệu đã định dạng. Các trang của cùng một bản ghi nhận cùng màu nền.

## Kho mẫu theo nhu cầu trong bản 2.8

Vào **Kho mẫu** và chọn **Khai giảng**, **Tuyển sinh**, **Livestream** hoặc **Phòng khám**. Mỗi kết quả cho phép mở một mẫu riêng hoặc chọn bộ chiến dịch phù hợp. Nhập từ khóa có dấu hoặc không dấu ở trang chủ, kho mẫu hay bảng chèn trong trình sửa. Bộ lọc nguồn và tỷ lệ áp dụng cho các mẫu riêng.

Bốn mẫu Việt mới gồm lịch tiếp nhận phòng khám, phiếu nhắc hẹn, lịch livestream bán hàng và ảnh bìa phiên livestream. Trong bộ chiến dịch, nhập thông tin chung một lần để tạo poster, story, ảnh bìa và slide. Bộ khai giảng có thêm chứng nhận. Kho HyCanvas có 140 tên mẫu và 919 ô điền đã Việt hóa nhãn.

## Chia lượt xuất và sửa dữ liệu trong bản 2.7

Trong **Hàng loạt**, nhập danh sách một lần, ghép cột, chọn ảnh rồi bấm **Kiểm tra toàn bộ**. Ứng dụng thử đọc ảnh và đo chữ trên từng bản. Dùng **Dòng cần sửa** để chuyển tới bản có vấn đề, sửa ngay từng ô hoặc tải CSV ghi số dòng nguồn, tên trường và lỗi. Các chỉnh sửa áp dụng cho danh sách đang mở. Tệp Excel/CSV trên máy vẫn là bản gốc.

Chọn đầu ra ZIP ảnh hoặc PDF và bật **Chia thành nhiều tệp**. Số bản là số người hoặc mặt hàng trên mỗi tệp. Các trang của cùng một người luôn đi cùng nhau. Ví dụ, danh sách 300 học viên với 100 bản mỗi tệp tạo ba tệp cho các khoảng 0001–0100, 0101–0200 và 0201–0300. Nếu một tệp vượt 190 MiB, ứng dụng thử lại với ít bản hơn. Một bản riêng lẻ vượt giới hạn cần giảm kích thước thiết kế.

- **Tải phần tiếp theo** tải từng phần trên web và ứng dụng máy tính. Trên Chromium có hỗ trợ chọn thư mục, **Lưu các phần vào thư mục** ghi lần lượt tất cả phần còn lại vào một thư mục con mới.
- Có thể hủy giữa chừng và tiếp tục từ phần chưa lưu khi hộp thoại còn mở. Sửa một dòng chưa xuất vẫn giữ tiến độ. Sửa bản đã xuất hoặc đổi cấu hình ghép cột, ảnh, số bắt đầu hay định dạng sẽ bắt đầu lượt xuất mới.

## Tạo hàng loạt, chuyển động và album trong bản 2.6

- **Chứng nhận từ Excel.** Trong thiết kế có chữ, khung ảnh và QR, mở **Hàng loạt**, nhập XLSX và chọn trang tính. Liên kết cột tên với chữ, cột tên ảnh với khung và cột URL với QR. Chọn thư mục ảnh hoặc các ảnh trên máy. Có thể đặt tên PNG theo mẫu `{MaHocVien}-{HoTen}`. Với mã như `001`, đặt kiểu ô Excel là văn bản. Xem trước từng dòng rồi xuất ZIP ảnh hoặc PDF. Ứng dụng xử lý lần lượt từng dòng.
- **Giới hạn mỗi lượt.** Tối đa 1.000 dòng, 40 cột, 8 MiB mỗi tệp XLSX hoặc ảnh. Ngân sách xuất là 190 MiB. Dự án hàng loạt để sửa tiếp có giới hạn 250 trang và 100.000 lớp. Thiết kế nhiều trang hoặc ảnh độ phân giải lớn có thể cần chia danh sách thành nhiều lượt.
- **Hiệu ứng.** Chọn một lớp rồi mở **Chuyển động → Mốc chuyển động**. Thêm mốc thời gian và đặt độ dịch ngang/dọc, tỷ lệ phóng và độ hiện. Để tạo chuyển cảnh, chọn chuyển trang trong bảng Chuyển động. Trình chiếu, MP4 và GIF dùng chung cách tính năm hiệu ứng chuyển trang.
- **Album.** Mở **Khung ảnh → Album nhiều trang**, chọn ảnh, xếp lại thứ tự và chọn bố cục. Ảnh được chia thành các trang mới sau trang hiện tại. Bấm vào nhóm ảnh trên trang để đổi bố cục cùng số ô, chỉnh đường chia hoặc hoán đổi hai ảnh. Mỗi lượt nhận tối đa 100 ảnh.
- **Kho mẫu.** Kho vẫn có 957 mẫu. Trình duyệt trì hoãn bố trí các thẻ ngoài vùng cuộn và tái sử dụng những thẻ có nội dung giữ nguyên khi đánh dấu yêu thích.

Sau khi dựng ứng dụng, chạy `python qa/batch-scale-browser.py` để kiểm tra 300 chân dung và giải mã từng QR trong ZIP. Bài thử dùng Python Playwright, Pillow, openpyxl, pyzbar, PyMuPDF và thư viện hệ thống ZBar. Chạy `python qa/album-motion-browser.py` để kiểm tra album và đọc lại khung hình MP4/GIF bằng FFmpeg và Pillow.

## Mở toàn bộ kho mẫu trong bản 2.5.1

Trên trang chủ, chọn **Mở kho 961 mẫu**. Cuộn để xem toàn bộ kết quả. Ảnh bìa tải dần theo vị trí cuộn. Bảng **Chèn mẫu** trong trình sửa cũng mở toàn bộ kho. Khi đang tìm kiếm hoặc lọc theo ngành, chủ đề hay nguồn, bấm **Xem toàn bộ 957 mẫu** trong Kho mẫu để quay lại danh sách đầy đủ.

## Quản trị nhóm và thương hiệu trong bản 2.5

Mở **Làm việc nhóm** tại máy chủ nhóm. Để cập nhật từ bản 2.4, dừng tiến trình nhóm, chạy `git pull --ff-only`, `npm run build` rồi `npm run team` với cùng thư mục dữ liệu. Các thiết kế cũ giữ quyền cả nhóm và các bản đã duyệt.

1. **Tài khoản.** Mở liên kết mời, chọn **Đăng nhập bằng mật khẩu** và kích hoạt tài khoản. Thành viên có thể đăng nhập lại từ trang nhóm trên máy khác. Sau kích hoạt, liên kết mời của thành viên hết hiệu lực. Chủ nhóm có thể đặt tên người duyệt, đồng thời giữ khóa chủ nhóm để khôi phục truy cập. Phiên đăng nhập tồn tại tối đa 7 ngày. Đăng xuất kết thúc phiên hiện tại. Thu hồi một thành viên sẽ kết thúc tất cả phiên của họ.
2. **Quyền dự án.** Chọn **Quyền ban đầu** trước khi tạo hoặc đưa một tệp vào nhóm. Ở chế độ riêng, người tạo và chủ nhóm mở được thiết kế ngay từ đầu. Trong **Kho thiết kế chung → Quyền và duyệt thiết kế**, chủ nhóm cấp quyền xem hoặc sửa cho từng người. Quyền của dự án áp dụng cho cả bản nháp, bản đã duyệt và lịch sử. Thành viên có vai trò người xem trong nhóm chỉ có thể được cấp quyền xem.
3. **Nhận diện.** Chủ nhóm chọn bộ nhận diện đã lưu trên máy hoặc nhập danh sách màu HEX và tên phông. Các điều kiện được lưu cùng dự án trên máy chủ. Chọn **Kiểm tra nhận diện** trong trình sửa để thấy trang, lớp và giá trị cần sửa. Máy chủ kiểm tra chính phiên bản gửi duyệt. Thay đổi điều kiện sẽ hủy lượt gửi duyệt đang chờ. Mẫu đã duyệt trước đó vẫn dùng được cho đến lần duyệt mới.
4. **Lịch sử.** Mỗi lần gửi duyệt, trả về, phê duyệt, đổi quyền hoặc đổi nhận diện đều ghi tên, thời điểm, phiên bản thiết kế và phiên bản bộ nhận diện. Lịch sử bắt đầu khi nâng cấp lên 2.5.

Phạm vi kiểm tra gồm các thuộc tính màu và phông của trang và lớp đang hiển thị, như nền, chữ, dải màu, hình, đường viền, bảng và biểu đồ. Màu trong điểm ảnh của ảnh, video và mã SVG gốc nằm ngoài phạm vi kiểm tra. Hai danh sách trống cho phép duyệt tự do.

## Kho mẫu thống nhất trong bản 2.4

Mở **Kho mẫu** để tìm trong 961 mẫu. Lối tắt **Mẫu HyCanvas** mở cùng kho với bộ lọc HyCanvas đã chọn. Mở một mẫu để xem từng trang, sửa các ô điền rồi tạo dự án. Từ bản 2.8, tên mẫu và nhãn ô điền hiển thị tiếng Việt. Có thể tìm lại bằng tên tiếng Anh. Nội dung ví dụ bên trong thiết kế giữ nguyên bản gốc.

Trong một dự án, chọn **Chèn mẫu → Nguồn mẫu để chèn → HyCanvas**. Ví dụ, tìm **Main Street Startup Pitch**, chọn trang 2 trong **Chọn trang xem trước** rồi bấm **Chèn vào thiết kế**. Mặc định chỉ chèn trang đang xem. Có thể chọn chèn cả 9 trang. Trang vừa chèn thích ứng với kích thước dự án và có thể hoàn tác.

Với trợ lý MCP, gọi `search_templates` với `source: "hycanvas"`, sau đó `get_template` để đọc nhãn, khóa và giá trị mẫu. Dùng khóa trả về trong `fields` của `create_design`. Ví dụ yêu cầu: “Tìm mẫu Main Street Startup Pitch, điền tên công ty TAKI Academy, đổi tiêu đề thành Đào tạo AI cho doanh nghiệp và tạo tệp thiết kế.” Kết quả là một dự án mới có thể mở lại trong TAKI.

Bộ chuyển đổi tạo chỉ mục và các gói mẫu theo mã SHA-256 từ submodule đã khóa. Các ảnh bìa HyCanvas được tạo bằng bộ dựng trang của ứng dụng. Để kiểm tra lại toàn bộ 538 trang và tạo ảnh bìa, chạy `TAKI_HYCANVAS_ONLY=1 python qa/render-library.py` sau khi dựng dữ liệu. Nguồn và giấy phép có tại trang **Nguồn và ghi công**.

## Kho mẫu HyCanvas và làm việc nhóm trong bản 2.3

Trong **Mẫu HyCanvas**, lọc theo 10 chủ đề hoặc tìm theo tên và từ khóa. Bấm mẫu để tạo dự án riêng. Có 140 mẫu, 538 trang. Các lớp chữ, hình, biểu đồ và trường nhập dùng được trong trình sửa TAKI. Kho giữ nội dung gốc và dùng phông thay thế trên thiết bị khi thiếu phông nguồn. Có thể đưa dự án vừa tạo vào kho nhóm qua **Làm việc nhóm → Chọn dự án trên máy → Chia sẻ bản sao**.

Máy chủ nhóm dùng Node.js 22.18 trở lên và Git. Tại thư mục dự án:

```sh
npm ci
npm run build
npm run team
```

Lần dựng đầu lấy nguồn HyCanvas tại commit ghi trong submodule. Đọc tệp nguồn tại `vendor/hycanvas/scripts/templates`, dữ liệu sau chuyển đổi tại `apps/editor/pilot-public/hycanvas`. Khi đã dựng xong, kho mẫu và máy chủ hoạt động qua mạng nội bộ.

Mở liên kết chủ nhóm hiện trong Terminal. **Thành viên và liên kết mời** cho phép tạo hoặc thu hồi quyền biên tập và quyền xem. Chủ nhóm hoặc biên tập viên có thể tải lên tệp, chia sẻ bản sao của một dự án trên máy hoặc tạo bản nháp. Các thay đổi và bình luận ghim trên trang được đồng bộ giữa những người đang mở bản nháp. Bấm **Gửi duyệt** rồi chủ nhóm mở đúng phiên bản và chọn **Duyệt bản**. Nút **Dùng mẫu đã duyệt** tạo bản sao cá nhân từ phiên bản đã chốt. Mỗi thiết kế nhóm tối đa 64 MiB kể cả tệp phương tiện.

Mặc định máy chủ nghe tại `127.0.0.1:5182`. Để các máy khác cùng truy cập, đặt reverse proxy HTTPS trỏ về cổng này, mở địa chỉ HTTPS của nhóm với phần `#/team?invite=…` của liên kết chủ nhóm rồi tạo lời mời tại đó. Trong hai trình duyệt trên cùng máy có thể thử trực tiếp qua localhost. Có thể đặt `TAKI_TEAM_HOST`, `TAKI_TEAM_PORT` và `TAKI_TEAM_DATA`. Dùng một tiến trình cho mỗi thư mục dữ liệu. Sao lưu toàn bộ `~/.taki-design-team` khi dừng máy chủ. Khóa trong `owner.key` là quyền chủ nhóm, mỗi liên kết thành viên cấp quyền cho người giữ liên kết. Khi mạng gián đoạn, giữ tab mở để gửi lại thay đổi hoặc dùng **Tải bản nháp**.

## Phụ đề SRT và WebVTT trong bản 2.2

Mở **Phụ đề**, chọn toàn bộ các cảnh đang hiện hoặc một cảnh, rồi nhập tệp SRT/VTT. Bảng nhập cho biết số câu vượt thời lượng trước khi thay nội dung. Câu đi qua hai cảnh được chia tại ranh giới. Có thể sửa chữ, điểm vào và điểm ra theo giây hoặc thêm câu ngay trong trình sửa. Khi đổi thứ tự, nhân đôi hoặc ẩn cảnh, phụ đề đi cùng cảnh.

Khi trình chiếu, phụ đề chạy theo đồng hồ của cảnh. Chọn **Xuất ảnh → Xuất MP4 hoặc GIF → In phụ đề lên video** để ghi chữ vào khung hình MP4. **Tải SRT** và **Tải VTT** trong bảng Phụ đề xuất tệp chữ riêng cho phạm vi đang chọn. Bản 2.2 giữ chữ, xuống dòng và thời gian của câu, dùng kiểu hiển thị chung cho phụ đề.

## Phối nhạc nền với lời đọc theo cảnh trong bản 2.1

Mở **Âm thanh → Nhạc nền** để chọn nhạc cho cả thiết kế. Chọn cảnh trên **Dòng thời gian**, mở **Âm thanh theo cảnh** rồi bấm **Thêm tệp vào cảnh** hoặc **Thu giọng bằng micro**. Bấm **Dừng và lưu bản thu** khi đọc xong. Có thể chồng nhiều rãnh trong một cảnh, đặt thời điểm vào, cắt đoạn nguồn, điều chỉnh âm lượng và tắt tiếng từng rãnh. Các rãnh của cảnh đi theo trang khi sắp xếp lại và dừng ở cuối trang.

Trình chiếu và xuất MP4 dùng cùng cách phối âm. Tệp dự án mang theo các bản thu, kể cả rãnh đang tắt tiếng. Dự án 2.0 tiếp tục dùng nhạc nền đã lưu.

## Video và âm thanh trong bản 2.0

Trong trình sửa, mở **Dòng thời gian** để chọn cảnh, chỉnh số giây hoặc kéo mép phải. Mở **Âm thanh** để chọn nhạc trên máy, bản thu giọng nói hoặc một trong bốn bản nhạc có sẵn. Đặt điểm đầu, điểm cuối, âm lượng, phát lặp và nhỏ dần. Nhấn nút phát trên dòng thời gian để xem từ cảnh đang chọn.

Chọn **Xuất ảnh → Xuất MP4 hoặc GIF → Tải MP4**. Có thể xuất tất cả các trang hiện hoặc riêng một trang, có tiếng hoặc tắt tiếng. Khi xuất riêng một cảnh, nhạc bắt đầu đúng vị trí của cảnh trong thiết kế. Tệp dự án mang theo âm thanh khi chuyển sang máy khác. MP4 dùng bộ mã hóa có sẵn của trình duyệt.

## Trợ lý thiết kế qua MCP trong bản 1.9

Bản Mac đi kèm máy chủ MCP qua stdio dành cho công cụ trợ lý chạy trên cùng máy. Giải nén gói, mở `Mo_TAKI.command`, vào **Cài đặt → Trợ lý thiết kế qua MCP → Cấu hình kết nối**. Thêm mục `taki-design` vào danh sách máy chủ MCP của ứng dụng đang dùng. Dùng đường dẫn tuyệt đối hiển thị trên máy. Trong ứng dụng chỉ nhận lệnh và đối số, điền đường dẫn `Agent/TAKI-MCP.command` vào mục lệnh và để trống đối số.

1. `search_templates` tìm theo từ khóa và nguồn `vn`, `ot`, `cv`. Có phân trang qua `offset` và `limit`.
2. `get_template` trả về tên trường, giá trị mẫu, các lớp chữ theo trang và ảnh bìa khi chọn `preview: true`. Mẫu Canvix hỗ trợ ba kiểu phối.
3. `create_design` nhận mã mẫu, tên thiết kế, giá trị trường và danh sách sửa lớp chữ cố định. Tệp mới nhúng ảnh nguồn và giữ biến trên lớp điền nhanh. Kết quả gồm đường dẫn tệp, các trường còn giữ giá trị mẫu và các lớp cần kiểm tra độ vừa khung. Mỗi lần gọi thành công tạo một tệp riêng.

Gói Mac có sẵn `Vi_du/AI_Sales_2027.takidesign`, poster được tạo bằng ba công cụ MCP trên. Ngày khai giảng trong tệp là dữ liệu minh họa. Để xem ngay, chọn **Mở tệp dự án**.

Ví dụ yêu cầu “Tìm mẫu Lớp AI cho đội bán hàng; điền đơn vị TAKI Academy, ngày 21/01/2027, đổi tiêu đề thành AI cho đội Sales 2027 rồi gửi đường dẫn tệp”. Tệp nằm trong `~/Documents/TAKI Design/Agent`. Mở từ **Cài đặt → Cập nhật danh sách** hoặc **Mở tệp dự án**. Các thay đổi sau khi mở được lưu trong kho dự án của trình duyệt.

Trợ lý khởi chạy một tiến trình Chrome hoặc Chromium ẩn bằng hồ sơ tạm riêng. Tìm mẫu, dựng lớp và lưu tệp đều chạy trên máy, kể cả khi trình sửa đang đóng. Ứng dụng trợ lý tự quyết định nơi xử lý hội thoại. Có thể đặt `TAKI_CHROME` tới tệp thực thi trình duyệt hoặc `TAKI_AGENT_OUTPUT` tới thư mục đầu ra. Đặt cùng thư mục đầu ra cho cả hai trình khởi chạy để danh sách tại Cài đặt dùng đúng vị trí. Go và Node.js chỉ dùng khi build từ mã nguồn.

Để kiểm thử, đặt `TAKI_AGENT_BIN` tới binary Agent cạnh thư mục Web, `TAKI_QA_RESULT` tới nơi lưu kết quả rồi chạy `node qa/agent-mcp.mjs`. Đặt thêm `TAKI_QA_ALL_TEMPLATES=1` để kiểm tra tất cả kiểu phối. Với cùng `TAKI_QA_RESULT`, đặt `TAKI_LOCALHOST_BIN` tới launcher rồi chạy `python qa/agent-editor.py` để mở và xuất các tệp đã tạo.

## Dịch thiết kế trong bản 1.8

- Trong trình sửa, chọn **Văn bản → Dịch thiết kế**. Chọn Việt–Anh hoặc Anh–Việt, dịch trang hiện tại hoặc cả thiết kế. Các câu khớp kho mẫu có bản dịch ngay khi ngoại tuyến. Đoạn mới có thể nhập tay. Khi trình duyệt hỗ trợ Translator API, dùng **Dịch các đoạn còn thiếu**. Nếu cần tải gói ngôn ngữ lần đầu, nút sẽ ghi rõ. Văn bản được xử lý trên máy.
- Soát bản dịch của lớp chữ, ô bảng và nhãn biểu đồ. Bộ lọc **Có thể tràn khung** giúp tìm những đoạn cần rút ngắn trước khi áp dụng, giữ cỡ chữ và bố cục hiện tại. Các vùng chữ nằm trong ảnh có thể tách qua OCR trước. Một lần **Hoàn tác** khôi phục toàn bộ lần áp dụng.
- Các biến `{{date}}`, số liệu và liên kết được so khớp trước khi ghi vào dự án. Những trường thuần dữ liệu như tên người nhận tiếp tục dùng giá trị cũ. Các nhãn biểu đồ liên kết được cập nhật từ ô bảng nguồn. Lớp chữ có định dạng từng đoạn được chia tại ranh giới định dạng. Những lớp kết hợp nhiều định dạng với mẫu biến không thể tách giá trị một cách chắc chắn được bỏ qua.
- Dữ liệu đi kèm gồm 2.913 mục gốc trong `scripts/catalog/content.vi.json` và 657 mục Việt–Anh cho các mẫu do TAKI thiết kế. Bản dịch khớp chính xác, cùng biến và số liệu, mới được điền tự động. Một số mục là tên hoặc thuật ngữ giữ nguyên ở cả hai ngôn ngữ.

## Xóa vật thể và phóng ảnh trong bản 1.7

- Chọn một lớp ảnh rồi mở **Chỉnh ảnh → Xóa vật thể**. Tô lên vật thể và bóng của nó, bấm **Xem kết quả**, so với ảnh gốc rồi **Áp dụng kết quả**. Dùng **Bỏ vùng tô** để bảo vệ chi tiết. Nền ít họa tiết thường cho kết quả tốt nhất.
- Chọn **Chỉnh ảnh → Phóng ảnh** để tăng kích thước ảnh nguồn 2×, 3× hoặc 4× bằng Lanczos. Giới hạn đầu ra là 8.192 px mỗi cạnh và 40 triệu điểm ảnh. Khung, vùng cắt và bộ lọc của lớp ảnh giữ nguyên. Cả hai thao tác chạy trên máy, hỗ trợ hoàn tác và được lưu cùng dự án.
- Chạy `python qa/photo-retouch-browser.py` sau khi build để thử hai công cụ với ảnh thật và kiểm tra bản lưu.

## OCR tiếng Việt trên thiết bị trong bản 1.6

- Chọn **Tách chữ từ ảnh và PDF** trên trang chủ, chọn PNG, JPEG, WebP hoặc PDF rồi bấm **Nhận dạng chữ**. Với một ảnh đang dùng trong thiết kế, chọn ảnh, mở **Chỉnh ảnh → Tách chữ từ ảnh**.
- Đối chiếu từng dòng với ảnh gốc. Các dòng độ tin cậy dưới 60% được đánh dấu để soát lại. Sửa chữ, chọn vùng cần tách hoặc bấm **Khoanh thêm vùng chữ** rồi kéo khung quanh dòng bị sót. Chọn **Giữ nguyên ảnh** để bỏ qua trang. Chỉ những vùng đã duyệt được phục hồi nền và chuyển thành lớp chữ.
- PDF có lớp chữ dùng bộ nhập PDF của OpenTempl. Trang scan không có lớp chữ được nhận dạng từng trang. Trên trang hỗn hợp có chữ PDF và ảnh, có thể mở khóa lớp ảnh trong trình sửa để tách thêm. Muốn dùng lại bản đã sửa, chọn **Lưu dự án → Lưu thành mẫu riêng**.
- Ảnh gốc dùng để quét được lấy mẫu tối đa 3.200 px mỗi cạnh và 4,5 triệu điểm ảnh. Chữ viết tay, chữ nghiêng nhiều, phông trang trí hoặc ảnh mờ có thể cần sửa. Phông chữ và nền phục hồi là xấp xỉ. Với gói localhost, mô hình tiếng Việt, tiếng Anh và bộ xử lý đã có trên máy. Bản web có thể dùng **Cài dùng ngoại tuyến** trước khi ngắt mạng.
- Chạy `python qa/ocr-browser.py` trên bản build để kiểm tra bộ OCR thật với poster, PDF có cả chữ và ảnh scan, sửa vùng và lưu dự án.

## PowerPoint và số liệu trong bản 1.5

- Chọn **Nhập PowerPoint / PDF** trên trang chủ. Trong trình sửa, mở bảng công cụ số liệu, chọn bảng hoặc biểu đồ để sửa giá trị. Bấm **PowerPoint → Tải PowerPoint (.pptx)** để xuất.
- Bảng giữ nội dung tiếng Việt, xuống dòng, tỷ lệ chiều rộng cột và chiều cao hàng. Các kiểu biểu đồ hai chiều gồm cột, thanh ngang, đường, miền, tròn và vành khuyên. Biểu đồ xuất có bảng tính Excel nhúng để sửa tiếp trong PowerPoint. Bảng trên slide và bảng tính trong biểu đồ là hai đối tượng độc lập trong PPTX.
- Bảng dùng kiểu tiêu đề và thân bảng chung. Các ô gộp được tách riêng. Biểu đồ chồng, ghép hoặc có ô số bỏ trống sẽ chuyển sang bảng nếu đọc được các dãy cùng nhãn. Ứng dụng báo số trang có đối tượng giản lược hoặc bỏ qua. Biểu đồ có hiệu ứng lớp, lật hay xoay được xuất thành ảnh để giữ hình thức. Phần trăm, đơn vị trên trục và màu từng lát có thể khác tệp nguồn.
- Chạy `python qa/pptx-data-browser.py` trên bản build để kiểm tra nhập, sửa, xuất và mở lại tệp bằng các bộ đọc PPTX và XLSX độc lập.

## Kho mẫu và PDF vector trong bản 1.4

- 443 mẫu trước đây dùng nhãn gợi ý nay có nhãn tiếng Việt theo nội dung gốc của toàn bộ 1.974 ô. Mở một mẫu rồi bấm vào ô cần sửa. Khung nét đứt chỉ đúng lớp chữ trong bản xem trước. Với tài liệu nhiều trang, danh sách trang nằm bên cạnh nhãn và bản xem trước chuyển sang trang có lớp đó.
- Khi thay chữ, trình sửa đo cả dấu tiếng Việt và các ký tự nằm dưới đường cơ sở. Với chữ uốn cong, ứng dụng tính kích thước theo cung. Ô xem trước và dự án tạo ra dùng cùng cách tính.
- Chọn **Xuất ảnh → Định dạng → PDF → Xem bản in vector → In / Lưu PDF**. Trong hộp thoại in của Chrome, chọn **Lưu dưới dạng PDF**. Để xuất nhiều trang, chọn **Tất cả trang · PDF** trong mục **Phạm vi**. Tùy chọn **Thêm lề xén 3 mm và dấu cắt** mở rộng trang in thêm 10 mm mỗi cạnh, gồm 3 mm lề xén và 7 mm vùng đặt dấu. Dùng tỷ lệ 100% khi cần giữ kích thước thiết kế.
- Bản in dùng lớp chữ, đường vẽ, ảnh và phông cục bộ của trình sửa OpenTempl. Chữ thông thường có thể tìm và sao chép trong PDF. Chữ nằm trong ảnh vẫn thuộc ảnh. Hiệu ứng SVG phức tạp do trình duyệt xử lý lúc in. Nút **Xuất PDF** vẫn tải trực tiếp PDF dạng ảnh.
- Để kiểm tra trên bản build, chạy `python qa/reviewed-fields-browser.py` và `python qa/vector-print-browser.py`. Bài PDF đọc lại tệp đã in bằng MuPDF, kiểm tra chữ tiếng Việt, kích thước, đồ họa vector và ảnh nhúng.

## Điền nhanh và bộ chiến dịch trong bản 1.3

- Vào **Kho mẫu**, mở mẫu và sửa các ô dưới **Điền nội dung**. 493 mẫu mới có tổng cộng 2.212 ô. Trong đó 50 mẫu có nhãn theo nội dung từng lớp như diễn giả, mức lương hoặc ngày sự kiện. 443 mẫu dùng gợi ý tự động từ lớp chữ của bản gốc. Các giá trị tự cập nhật trong bản xem trước.
- Ở trang có lớp ảnh phù hợp, dùng **Thay ảnh trên trang** để chọn ảnh PNG, JPEG hoặc WebP. Có thể khôi phục ảnh ban đầu. Khi chuyển giữa bản Việt hóa và bản gốc, nội dung tự nhập được giữ lại.
- Tại **Bộ chiến dịch**, chọn **Ra mắt sản phẩm**, **Tuyển dụng** hoặc **Khuyến mãi**, rồi điền thông tin chung. Mỗi lựa chọn xuất bốn dự án sửa được gồm poster, story, ảnh bìa và bộ hai slide. ZIP chứa bốn tệp dự án và năm ảnh PNG. Bộ khai giảng có thêm chứng nhận và tổng cộng bảy trang.
- Vị trí các vùng chữ trong chiến dịch mới dùng hàm xếp khối của Canvix. Nguồn và mã kiểm tra nằm trong `TAKI-sources.lock.json`. Chạy `python qa/template-campaign-browser.py` trên bản build để thử thay chữ, thay ảnh và mở lại các tệp chiến dịch.

## Công cụ trình sửa trong bản 1.2

- Mở dự án và chọn **Chèn mẫu**. Tìm trong 817 mẫu, chọn kiểu phối, điền các trường của mẫu, xem trước từng trang và bấm **Chèn vào thiết kế**. Có thể chèn một trang hoặc cả bộ. Các trang tự điều chỉnh theo khổ của dự án. Dùng **Hoàn tác** để hủy một lần chèn.
- **Phối phong cách** áp bảng màu và cặp phông cho trang hiện tại hoặc toàn bộ thiết kế. **QR và lệnh** tạo mã QR từ nội dung người dùng nhập, mở **Tìm và thay chữ** hoặc **Bảng lệnh**. Phím tắt tương ứng là Ctrl/⌘+F và Ctrl/⌘+K.
- Trong **Xuất ảnh**, chọn PDF để lưu trang đang chọn, kể cả thiết kế một trang. Có thêm SVG, WebP và tùy chọn nền trong suốt cho PNG, WebP và SVG. Khi có nhiều trang, mục **Phạm vi** cho phép xuất tất cả sang PDF hoặc ZIP.
- Xem [phạm vi của năm giai đoạn](docs/ke-hoach-tich-hop.md). Chạy kiểm thử giao diện bản 1.2 với `python qa/studio-integration-browser.py` sau khi build, dùng Playwright, Pillow và pypdf.

## Bộ chiến dịch, giao mẫu cho nhân viên và bảng dữ liệu trong phiên bản 1.1

- Tại Trang chủ, chọn **Bộ chiến dịch**. Điền thông tin khai giảng, chọn màu và thêm logo nếu cần. Ứng dụng tạo một poster, một story, một bìa sự kiện, ba slide cùng bộ và một chứng nhận. Mở từng thiết kế để sửa hoặc lưu cả năm tệp dự án và bảy ảnh PNG trong một ZIP.
- Trong bản thiết kế gốc, chọn **Lưu dự án → Phát mẫu cho nhân viên**. Đặt tên trường cho từng lớp chữ hoặc ảnh được phép thay. Gửi tệp .takidesign vừa tải cho nhân viên rồi mở qua **Mở tệp dự án** trong TAKI DESIGN 1.1. Màn hình điền chỉ cung cấp các trường đã chọn, xem trước từng trang, xuất PNG/PDF và tải bản đã điền. Số phiên bản tăng theo dự án gốc trên thiết bị phát. Đây là giới hạn của giao diện ngoại tuyến. Bản sao đã gửi và phần mềm bên ngoài không chịu kiểm soát truy cập từ xa.
- Mở **Bảng và biểu đồ**, dán một vùng ô từ Excel với nhãn ở cột đầu, sau đó chọn **Tạo biểu đồ từ bảng**. Sửa bảng sẽ cập nhật biểu đồ liên kết. Trong **Lịch sử phiên bản**, đặt tên mốc và khôi phục. Tình trạng trước khi khôi phục được lưu thành một mốc riêng.
- Thống kê và phạm vi nguồn của 140 ảnh đi kèm có tại [thông báo nguồn ảnh](apps/editor/pilot-public/notices/OpenTempl-assets.txt). Gói mẫu khai giảng mặc định dùng hình học và phông chữ trên thiết bị.
- Chạy bài nghiệm thu bằng Playwright với lệnh `python3 qa/kit-browser.py` sau khi dựng ứng dụng web. Có thể đặt biến môi trường PLAYWRIGHT_CHROMIUM_EXECUTABLE để chọn Chromium.

## Nhập tài liệu và làm mẫu riêng trong phiên bản 1.0

- Từ Trang chủ, chọn **Nhập PowerPoint / PDF**. TAKI dùng bộ nhập của OpenTempl cho chữ, hình cơ bản và ảnh, kèm hỗ trợ bảng và biểu đồ từ bản 1.5. SmartArt chưa được nhập. Phông chữ và hiệu ứng có thể khác bản gốc. Với PDF có lớp chữ, ứng dụng dựng lại chữ ngang và giữ hình nền. Trang scan được nhập thành ảnh.
- Chọn **Lưu dự án → Lưu thành mẫu riêng**. Đặt tên các trường cần thay, rồi mở **Mẫu của tôi** để điền và tạo dự án độc lập. **Tải tệp mẫu** để chuyển máy. Các trường điền cũng dùng được với luồng CSV kế thừa từ Canvix.
- Chọn **Kiểm tra thiết kế** ở thanh công cụ hoặc trong hộp xuất để xem lỗi theo trang. Bấm vào cảnh báo để chọn đúng lớp, sửa và kiểm tra lại.

## Tạo chiến dịch trong phiên bản 0.9

1. Tại trang chủ, mở **Thiết kế từ mô tả**. Ví dụ nhập *Tạo bài vuông cho khóa học AI, tiêu đề “AI cho đội Sales”, thương hiệu TAKI Academy, ngày 20/12, taki.vn*. Bấm **Gợi ý bố cục**, chọn một trong ba mẫu rồi điều chỉnh các trường trước khi tạo dự án.
2. Mở **Thương hiệu → Áp dụng màu toàn thiết kế**. Một lần hoàn tác sẽ phục hồi màu cũ. Ảnh, logo và các lớp đã khóa giữ nguyên.
3. Mở **Đổi cỡ → Tự căn bố cục và chữ** để căn các cột chữ gần nhau và thu chữ tràn khung. Với thiết kế nhiều đối tượng, kiểm tra lại phần chữ và ảnh sau khi đổi tỷ lệ.
4. Trong **Đổi cỡ → Xuất nhiều khổ cùng lúc**, chọn các kích thước và bấm **Xuất ZIP nhiều khổ**. Mỗi thư mục có tệp dự án và ảnh PNG từng trang đang hiện.
5. Chọn một lớp, vào **Chuyển động**, đặt hiệu ứng. Mở **Xuất ảnh → Xuất MP4 hoặc GIF**. MP4 hỗ trợ cạnh dài tối đa 1.920 px và dùng chuyển trang mờ dần. GIF giữ các chuyển động lớp, cạnh dài tối đa 720 px.

Bộ gợi ý tiếng Việt dùng mô hình ngữ nghĩa LSA chạy trên thiết bị để chọn từ 200 mẫu chuyên ngành có sẵn. Mỗi bộ sưu tập có 10 chủ đề. Các ảnh minh họa dùng tài nguyên đóng gói. Bản web cần được cài bộ nhớ đệm một lần để mở lại khi ngoại tuyến.

Mô hình LSA 48 chiều dùng TF-IDF của 200 mẫu chuyên ngành và các từ đồng nghĩa tiếng Việt. Có thể dựng lại trọng số bằng `python3 scripts/train-brief-model.py` với NumPy. Không dùng API sinh ảnh. Chạy `python3 qa/campaign-browser.py` với Playwright, Pillow và FFmpeg để tái hiện kiểm thử xuất ngoại tuyến.

## Các công cụ của phiên bản 0.8

- Trên trang chủ, chọn **Trình chiếu** trong **Thiết kế cho doanh nghiệp Việt**. Mở **Kế hoạch quý**, điền tên đơn vị, bấm **Dùng mẫu này**. Hai mươi bộ trình chiếu và bài nhiều trang có ba trang mỗi bộ. Tám mươi mẫu mới còn lại có một trang.
- Ở **Đồ họa**, tìm “trái tim”, chọn màu và thêm biểu tượng. Thử hai thẻ **Nhãn dán** và **Minh họa**. Có 128 biểu tượng, 19 nhãn dán và 70 hình minh họa. Một số dùng chung tài nguyên với mục Hình ảnh.
- Chọn một lớp chữ, mở **Chuyển động**, thử **Bay lên** và **Trượt**. Đặt thời lượng, chọn **Áp dụng chuyển trang cho tất cả**, bấm **Xem trình chiếu**. Dùng phím mũi tên để đổi trang và Esc để thoát.
- Bấm **PowerPoint** để xuất các trang đang hiện hoặc chỉ trang đang chọn. Chữ thông thường và hình cơ bản sửa được trong PowerPoint. Chữ cong và đồ họa phức tạp xuất thành ảnh. Khi ưu tiên sửa chữ, một số hiệu ứng được giản lược. Kiểu chuyển trang có thể khác. Chuyển động từng lớp chỉ phát trong TAKI DESIGN. Máy mở tệp có thể thay phông nếu thiếu phông gốc. Lưu tệp `.takidesign` để giữ đầy đủ hiệu ứng.
- Để dùng AI, mở mẫu bìa **NORD**, chọn ảnh rồi vào **Chỉnh ảnh → Xóa nền tự động → AI ngoại tuyến**. Dùng **Ngưỡng chủ thể**, cọ xóa và khôi phục để sửa tóc hoặc chi tiết nhỏ. Mô hình và dữ liệu ảnh được xử lý trên máy. Với bản web, chọn **Cài dùng ngoại tuyến** tại trang chủ và đợi xác nhận trước khi ngắt mạng.

## Các công cụ từ phiên bản 0.7

- Vào **Kho mẫu → Mẫu Việt**. Chọn **Lớp AI cho đội bán hàng**, thay đơn vị và ngày. Dùng **Tạo hàng loạt** để chạy thử với `08_Lop_AI.csv` trong thư mục `CSV_mau`. Các nội dung, mức giá và ngày trong mẫu đều là ví dụ.
- Chọn một lớp chữ, bấm **Hiệu ứng chữ**. Thử **Viền chữ**, thay màu, thêm bóng, rồi lưu dự án để chỉnh tiếp. Mục **Hiệu ứng** cũng có bóng đổ và làm mờ cho hình ảnh và hình khối.
- Chọn ảnh, vào **Chỉnh ảnh → Xóa nền tự động**. Chế độ **Theo màu** tìm màu phổ biến ở mép ảnh và tách vùng liền màu ngay trên máy. Ảnh sản phẩm có phông trơn cho kết quả tốt nhất. Với nền phức tạp, bấm vào nền để lấy mẫu, chỉnh độ nhạy rồi dùng **Cọ xóa** hoặc **Khôi phục**. Xem trước, bấm **Áp dụng xóa nền**, rồi đặt ảnh lên màu nền mới. Độ trong suốt thuộc lớp ảnh. Ảnh xuất vẫn có nền trang.
- Mở **Khung ảnh** để đổi hình dạng một ảnh đã chọn. Muốn ghép ảnh, chọn một trong sáu bố cục rồi dùng **Ghép nhiều ảnh từ máy** hoặc điền từng ô từ thư viện ảnh. Bốn ảnh ghép cùng lúc có thể hoàn tác trong một bước.
- Chọn **Đổi cỡ**. Đặt khổ bằng pixel hoặc chọn nhanh tám khổ có sẵn. **Giữ bố cục** căn giữa và co giãn đồng đều. **Tự dàn trang** điều chỉnh vị trí theo lề của khổ mới. Xem trước trang đang chọn, tạo bản sao nếu cần giữ bản gốc. Lệnh đổi cỡ tác động đến tất cả trang, kể cả các lớp đã khóa vị trí. Kiểm tra lại vị trí chữ và ảnh sau khi đổi tỷ lệ.

Kho có 383 mẫu OpenTempl, 122 mẫu Canvix và 312 mẫu TAKI Việt Nam. Có 1.061 lựa chọn khi tính thêm 244 biến thể màu của Canvix. Cả 817 mẫu cho phép điền nhanh. Các mẫu Việt nằm trong `apps/editor/src/templates/taki-vn.ts`, `vn-briefs.ts` và `vn-business.ts`. Xem [cách chạy AI và nguồn mô hình](docs/AI-model.md).

Sau khi build, cài `python3 -m pip install playwright Pillow python-pptx` và `python3 -m playwright install chromium`. Chạy `python3 qa/ai-browser.py`, `python3 qa/slides-browser.py`, `python3 qa/pro-browser.py` và `python3 qa/render-library.py`. Đặt `TAKI_VN_ONLY=8` để dựng riêng 100 mẫu mới hoặc `TAKI_VN_ONLY=1` cho toàn bộ mẫu TAKI Việt. Bài kiểm tra PowerPoint mở, sửa tiêu đề và lưu lại bằng python-pptx. Cần kiểm tra trực tiếp trong Microsoft PowerPoint trước khi công bố tương thích.

## Trình biên tập 0.6

1. Mở mẫu NORD, vào **Hình ảnh**, chọn ảnh trên trang và bấm **Chỉnh ảnh**. Chọn bộ lọc, kéo thanh Độ sáng hoặc chọn **Cắt ảnh**. Phóng ảnh, kéo để chọn vùng hiển thị rồi bấm **Xong**. Dùng Hoàn tác để lùi một bước.
2. **Thêm ảnh mới** tạo lớp riêng. **Thay ảnh đã chọn** giữ vị trí, kích thước khung và hiệu ứng, căn lại ảnh theo tỷ lệ mới. Ảnh từ máy hỗ trợ PNG, JPEG, WebP tối đa 8 MiB, 40 triệu điểm ảnh.
3. Bấm hoặc kéo một kiểu **Văn bản** hay **Hình khối** vào trang. Trong **Các lớp**, nhấp đúp để đổi tên, kéo để xếp lớp, dùng biểu tượng mắt để ẩn và ổ khóa để chặn sửa. Giữ Shift chọn thêm các lớp. Dùng **Nhóm**, **Căn chỉnh** hoặc **Đều ngang** từ ba đối tượng trở lên.
4. Bật **Thước**, kéo từ thước để tạo đường gióng. Bấm ô giao giữa hai thước để xóa các đường gióng trên trang. Ctrl hoặc ⌘ khi kéo tạm tắt bắt dính. Shift giữ hướng ngang hoặc dọc.

Chạy `python3 qa/studio-browser.py` sau khi dựng ứng dụng để thử các thao tác trên Chromium. Bản 0.6 tiếp tục sử dụng bộ công cụ OpenTempl, định dạng dự án cũ và kho mẫu 0.5.

## Kho mẫu 0.5

**Chạy ứng dụng** với Node.js 24 và npm. Từ thư mục gốc, chạy `npm ci`, sau đó `npm run dev`. Dùng `npm run build` để tạo web tĩnh tại `dist/app`. Để mở bản desktop dùng chung giao diện, chạy `npm run desktop` sau khi dựng web.

- Có 383 mẫu OpenTempl, 122 mẫu Canvix và 244 kiểu phối Aurora hoặc Ink. Mỗi mẫu được xác định bằng nguồn và mã. Chọn một trong 12 nhóm ngành trong Kho mẫu hoặc kết hợp nhiều ngành ở Bộ lọc. Với mẫu đã dịch, mục **Nội dung mẫu** cho phép chuyển lại chữ gốc. Nội dung minh họa có sử dụng bản dịch máy. Các tên riêng, thuật ngữ, chữ trên ảnh và vị trí ngắt dòng cần kiểm tra khi dùng chính thức.
- Các lệnh dev, build và test của trình biên tập tự giải nén tài nguyên từ `resources`. Mỗi ZIP chứa ảnh hoặc phông chữ, kèm mã SHA-256 ở `resources/index.json`. Mã nguồn TypeScript, dữ liệu, giấy phép và bài kiểm thử ở dạng tệp trực tiếp trong repo. `scripts/build-catalog.mjs` lấy dữ liệu từ các nguồn đã khóa, đối chiếu số trang, số lớp và 140 mã ảnh, rồi tạo gói riêng theo mã băm cho từng mẫu. Khi mở một mẫu, ứng dụng kiểm tra lại nội dung gói trước khi cho chỉnh sửa.
- Chạy `npm run typecheck` và `npm test`. Để dựng lại toàn bộ ảnh đại diện, chạy `python3 qa/render-library.py` sau khi cài Playwright và Chromium như mục kiểm thử bên dưới. Kết quả mặc định ở `qa-output/library`. Bài thử tạo dự án, ghi tệp, đọc lại và kết xuất 1.179 trang bằng bộ dựng ảnh của ứng dụng. Chạy `python3 qa/catalog-browser.py` trên bản đã dựng để kiểm tra bộ lọc, chuyển ngôn ngữ, tạo dự án và mở kho ngoại tuyến.
- Tệp gốc của hai dự án được ghi nhận trong `TAKI-sources.lock.json`. Gói này phục vụ thử nghiệm nội bộ. Kết quả đối chiếu phiên bản 1.1 có trong thông báo nguồn ảnh.

## Tạo hàng loạt 0.4

Trong kho, mở mẫu rồi chọn **Tạo hàng loạt**. Trong trình biên tập, dùng **Hàng loạt** để nhân từ trang hiện tại hoặc toàn bộ thiết kế. Mở một dự án đã tạo và chọn **Xuất ảnh → Phạm vi** để xuất lại nhiều trang sau khi chỉnh sửa.

- Bộ đọc Canvix ở `vendor/canvix/src/lib/templates/fields.ts` xử lý CSV và ánh xạ các cột. `taki/batch/data.ts` rà giới hạn, dòng gốc và dấu nháy. Dữ liệu đầu vào là chuỗi UTF-8 tối đa 2.000.000 byte, 40 cột, 50 bản mỗi lô, tối đa 500 đơn vị UTF-16 cho một giá trị được dùng.
- Lớp chữ thông minh mang `takiPattern`. Khi sửa nội dung trực tiếp, lớp đó tách khỏi trường tự động và có thể ghép cột thủ công. Khi đổi màu hoặc kiểu chữ, liên kết vẫn còn. Các mẫu OpenTempl và tệp cũ chưa có thông tin trường dùng ánh xạ thủ công. Tiêu đề biến theo dạng `{{ho_ten}}` cũng được nhận diện.
- `taki/batch/prepare.ts` dùng `cloneElements` của OpenTempl trên bản chụp. Mỗi trang và lớp có ID mới. `layoutText` đo từng khung chữ sau khi chờ phông. Cảnh báo xuất hiện khi giảm cỡ hoặc khi chữ còn tràn. Mỗi dự án có tối đa 250 trang và 100.000 lớp. Tệp xuất dùng `renderPageBlob`, JSZip và jsPDF. PDF chứa ảnh từng trang. Bản có thể sửa dùng định dạng dự án.
- Danh sách nhập chỉ tồn tại trong hộp thoại. Dự án kết quả chứa các nội dung đã ghép và tài nguyên của thiết kế. Tệp xuất hàng loạt được đặt tên theo mã mẫu và dải số. Dừng khi tổng ảnh vượt 190 MiB. Chỉ đưa tệp ra trình duyệt hoặc hộp thoại lưu của hệ điều hành sau khi dựng xong toàn bộ lô.

Sau khi dựng bản web và cài các công cụ thử trình duyệt, chạy `python3 qa/batch-browser.py` từ thư mục mã nguồn. Các tệp CSV kiểm thử trong `qa/fixtures-batch` dùng dữ liệu giả lập. Có thể chỉ định thư mục đầu ra ngoài dự án bằng biến `TAKI_QA_DIR`. Kết quả kiểm thử của bản bàn giao nằm ở `Kiem_thu` bên cạnh mã nguồn.

## Quản lý dự án 0.3

Ứng dụng dùng nguyên DesignDoc, Yjs, bộ mẫu và renderer của các bản trước. Kho IndexedDB từng tài liệu vẫn có tên `taki-design-doc-<id>`. `io/document-store.ts` đọc các bản cập nhật Yjs của schema `y-indexeddb` v0.1/0.2. Bộ ghi đợi giao dịch tài liệu và giao dịch danh mục hoàn tất mới báo đã lưu. Nếu lỗi, hàng đợi giữ thay đổi để thử lại, hoặc xuất tệp từ tài liệu đang mở. Web Locks bảo vệ từng ID. Chạy web trên HTTPS/localhost hoặc dùng Electron.

`io/designs.ts` quản lý vòng đời tài liệu. `io/project-manager.ts` thay đổi thư mục và danh mục cùng một giao dịch. Lệnh đưa vào thùng rác đánh dấu thời gian xóa. Xóa vĩnh viễn cần xác nhận, sau đó dọn tài liệu, ảnh xem trước, lịch sử và media riêng do bộ nhập mới quản lý. Các tệp media cũ thiếu thông tin quyền sở hữu được giữ để bảo vệ dự án dùng chung. Bộ nhận diện dùng biểu diễn BrandKit, store brand và hàm xử lý ảnh của OpenTempl. Chỉ thao tác áp dụng trực tiếp trong trình sửa mới thay đổi lớp hiện tại.

Để chạy bài hồi quy quản lý dự án sau khi build, dùng `python3 qa/projects-browser.py` với Playwright và Pillow. Để thử nâng cấp tại cùng địa chỉ, đặt biến `TAKI_PREVIOUS_WEB` tới thư mục Web đã giải nén từ 0.2. Các mẫu dữ liệu đi kèm trong `qa/fixtures-projects`. Báo cáo nghiệm thu trong gói bàn giao ghi rõ môi trường thực thi và giới hạn thử máy đích.

## Kho mẫu 0.2

Trang chủ, tìm kiếm tiếng Việt, bộ lọc kết hợp, mục yêu thích, xem từng trang, ba kiểu phối, trường điền trực tiếp, tạo khổ riêng và thông báo cục bộ dùng chung trên web và desktop. Bản này giữ tên kho IndexedDB và khóa tài liệu của bản 0.1. Khi triển khai web, giữ nguyên origin và hồ sơ trình duyệt. Để chuyển sang địa chỉ hoặc máy khác, tải tệp dự án rồi nhập lại.

Truy cập `#/home`, `#/templates`, `#/favorites` hoặc `#/projects`. Truy vấn và bộ lọc nằm trong URL. Tham số `m` mở cửa sổ xem trước mẫu. Mã ở `apps/editor/src/taki/browse.ts` và `TemplateDetail.tsx`. 54 ảnh WebP trong `apps/editor/pilot-public/covers` được dựng từ chính định nghĩa mẫu và ba kiểu phối. Trình xem trước nội dung điền dùng renderer gốc.

## Dựng lại

Môi trường đã dùng là Node 24 và npm 11. Chạy từ thư mục này.

```sh
npm ci
npm run typecheck
npm test
npm run build
npm run preview
```

Mở địa chỉ hiện trên màn hình. Khi phát triển giao diện, dùng `npm run dev`. Sau khi build, chạy `npm run desktop` để mở Electron. Tệp khóa npm ghi phiên bản phụ thuộc. Lần cài đầu tiên cần kết nối đến kho npm và nguồn tải Electron.

Để chạy lại kiểm thử giao diện cho 30 mẫu, cài Python với `python3 -m pip install playwright Pillow`, tải Chromium bằng `python3 -m playwright install chromium`, build web rồi chạy `python3 qa/pilot-browser.py`. Dữ liệu thử ghi trong thư mục `qa-output` của tiến trình. Có thể chỉ định Chromium có sẵn qua `PLAYWRIGHT_CHROMIUM_EXECUTABLE`.

### Gói localhost cho Mac

Sau khi chạy `npm run build`, dùng `python3 scripts/localhost-mac/package.py` để tạo `dist/TAKI_Design_Localhost_Mac.zip`. Máy đóng gói cần Go 1.24 trở lên. Người dùng giải nén rồi nhấp đúp **Mo_TAKI.command** để mở [TAKI DESIGN trên máy](http://127.0.0.1:4187/). Gói bao gồm trình khởi chạy cho Apple Silicon và Intel, không cần cài công cụ lập trình trên máy dùng thử.

## Các điểm tích hợp

| Vị trí | Vai trò |
|---|---|
| `TAKI-sources.lock.json` | Hai commit nguồn và SHA-256 từng tệp Canvix đã nhập |
| `apps/editor/src/vendor/canvix` | Các bộ mẫu, trường dữ liệu và hàm biến thể gốc |
| `apps/editor/src/taki/catalog.ts` và `canvix-adapter.ts` | Chuẩn hóa tên mẫu, màu phối và trường điền. Dựng lớp qua makeTemplate của OpenTempl |
| `apps/editor/src/taki/Gallery.tsx` và `PilotEditor.tsx` | Kho mẫu, xem trước, biên tập lớp, lưu dự án và xuất ảnh |
| `apps/editor/src/doc`, `editor`, `io` và `export` | Mô hình tài liệu OpenTempl, thao tác biên tập, lưu trữ và xuất tệp |
| `apps/editor/pilot-public` | Chỉ các tài nguyên dùng trong bản thử. Có nguồn và ghi công đi kèm |
| `apps/editor/public` | Dữ liệu đối chiếu cho bộ kiểm thử gốc, nằm ngoài thư mục phân phối của ứng dụng |
| `apps/desktop/main.cjs` và `preload.cjs` | Cửa sổ Electron, mở tệp từ máy và lưu tệp qua hộp thoại hệ điều hành |
| `scripts/pilot-offline.mjs` | Tạo danh sách tài nguyên và service worker cho bản build |
| `apps/editor/test/pilot.test.ts` và `taki-integration.test.ts` | Kiểm tra bộ chuyển đổi, biến thể và dữ liệu của 817 mẫu |

Từ nguồn có thể dựng bộ cài riêng trên hệ điều hành đích bằng `npm run pack:win -w @opentempl/desktop` hoặc `npm run pack:mac -w @opentempl/desktop` sau `npm run build`. Hai bản desktop trong lần bàn giao này là gói chạy sau khi giải nén, bao gồm Electron 45.0.0. Chúng dùng launcher ở `scripts/desktop-launcher.go`. Việc ký, công chứng bản macOS và kiểm thử trên máy đích thuộc đợt phát hành sau.

Phần mã giữ lại giấy phép và ghi công tại `LICENSE`, `apps/editor/src/vendor/canvix/LICENSE` và `apps/editor/pilot-public/notices`. Quyền dùng ảnh trong đợt phân phối công khai được theo dõi riêng. Bộ mẫu HyCanvas có giấy phép AGPL-3.0-only cùng ghi công và giấy phép riêng của tài nguyên đồ họa. Xem mục **Bộ mẫu HyCanvas** trong trang ghi công để lấy bản gốc và bộ chuyển đổi.

