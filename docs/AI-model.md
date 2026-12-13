# Xóa nền trên thiết bị

Chọn ảnh, mở **Chỉnh ảnh → Xóa nền tự động → AI ngoại tuyến**. Mô hình tìm chủ thể nổi bật nhất trong ảnh. Với tóc, vật trong suốt, nhiều người hoặc phông lẫn màu chủ thể, chỉnh **Ngưỡng chủ thể**, **Cọ xóa** và **Khôi phục** trước khi áp dụng. Chế độ **Theo màu** dùng thuật toán tô vùng liền màu và vẫn hoạt động độc lập.

## Tài nguyên

- Mô hình gọn [U²-NetP](https://github.com/xuebinqin/U-2-Net), bản ONNX từ [rembg v0.0.0](https://github.com/danielgatis/rembg/releases/download/v0.0.0/u2netp.onnx). Tệp `apps/editor/pilot-public/models/u2netp.onnx` có 4.574.861 byte.
- SHA-256 `309c8469258dda742793dce0ebea8e6dd393174f89934733ecc8b14c76f4ddd8`. Trình xử lý kiểm tra giá trị này khi đọc trọng số. Đối chiếu MD5 `8e83ca70e441ab06c318d82300c84806` theo [phiên U²-NetP trong rembg](https://github.com/danielgatis/rembg/blob/main/rembg/sessions/u2netp.py).
- [ONNX Runtime Web](https://github.com/microsoft/onnxruntime) đã khóa phiên bản trong `package-lock.json`. Vite đóng gói phần WebAssembly cùng ứng dụng. Bản sao giấy phép dự án ở `apps/editor/pilot-public/notices/U2Net.txt` và `ONNXRuntime.txt`. Cần rà riêng điều kiện phân phối trọng số và tài nguyên ảnh trước khi phát hành công khai.

## Cách hoạt động

Ứng dụng thu nhỏ ảnh xuống 320 × 320 pixel. Một Web Worker đọc mô hình và WebAssembly từ chính gói ứng dụng, chuẩn hóa dữ liệu RGB rồi chạy trên CPU một luồng. Lớp mặt nạ được nội suy theo kích thước ảnh để người dùng tinh chỉnh viền trước khi tạo ảnh mới. Đóng hộp thoại sẽ kết thúc tiến trình xử lý đang chạy. Thao tác này không gửi ảnh đến dịch vụ tách nền.

Dùng địa chỉ HTTPS hoặc localhost cho bản web. Bấm **Cài dùng ngoại tuyến** và chờ xác nhận trước khi ngắt kết nối. Bản desktop đã chứa đủ tài nguyên. Nếu trình duyệt thiếu WebAssembly SIMD, thiếu bộ nhớ hoặc không đọc được mô hình, dùng **Theo màu**.

Sau khi dựng bản web, chạy `python3 qa/ai-browser.py`. Kịch bản cài bộ nhớ đệm, ngắt mạng trong Chromium, tải lại ứng dụng, tách ảnh bìa NORD, kiểm tra vùng trong suốt và vùng còn chủ thể, áp dụng và mở lại dự án. Đặt `TAKI_QA_DIR` để chọn nơi ghi ảnh thử.
