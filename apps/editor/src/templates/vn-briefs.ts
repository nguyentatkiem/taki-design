// Each row is its own editorial brief. "~" denotes an intentional line break.
// Columns: industry, library visual, heading, supporting copy, two specific details.
export const collections = [
  'Khóa học','Thực đơn','Du lịch','Tuyển dụng','Bán hàng',
  'Trình chiếu','Bài nhiều trang','Vé sự kiện','Danh thiếp','Phiếu quà tặng',
]
const rows = `education|desk|AI cho CEO|Từ ý tưởng đến quy trình làm việc|THỰC HÀNH TRỰC TUYẾN|90 phút
creative|hands-clay|Gốm cho~người mới|Tự tay nặn chiếc cốc đầu tiên|XƯỞNG CUỐI TUẦN|3 buổi
business|studio|Lập ngân sách|Tính chi phí và điểm hòa vốn cho cửa hàng|TÀI CHÍNH CĂN BẢN|2 buổi
tech|art/bauhaus-tube-lines-print.jpg|Tự động hóa|Kết nối biểu mẫu, bảng tính và email|LỚP CÔNG NGHỆ|4 buổi
education|portrait-man-sun|Nói trước~đám đông|Luyện kể chuyện bằng trải nghiệm thật|KỸ NĂNG TRÌNH BÀY|6 buổi
beauty|flowers-studio|Cắm hoa~tại nhà|Từ cách chọn cành đến phối màu|LỚP THỰC HÀNH|120 phút
food|coffee-pour|Pha cà phê|Chỉnh độ xay, nhiệt độ và thời gian ủ|DÀNH CHO NGƯỜI MỚI|2 buổi
business|market-produce|Bán hàng~đa kênh|Thống nhất tồn kho và xử lý đơn hàng|QUẢN TRỊ BÁN LẺ|3 buổi
creative|art/riso-print-street.jpg|Ký họa phố|Ghi lại một góc quen bằng màu nước|LỚP NGOÀI TRỜI|4 buổi
education|friends|Tiếng Anh~công sở|Thực hành họp và viết thư cho đối tác|LỚP GIAO TIẾP|8 tuần
food|coffee|Góc cà phê|Cà phê rang mộc mỗi sáng|Đen đá  /  29.000đ|Bạc xỉu  /  39.000đ
food|sushi|Bếp Nhật|Cơm cuộn làm theo đơn|Cá hồi  /  89.000đ|Cá ngừ  /  79.000đ
food|bread|Bánh mới~ra lò|Nhận bánh nóng từ 7 giờ|Bánh mì bơ  /  35.000đ|Bánh quế  /  42.000đ
food|art/food-noodle-bowl-print.jpg|Mì nhà làm|Sợi mì tươi và nước dùng hầm chậm|Mì bò  /  65.000đ|Mì nấm  /  55.000đ
food|market-produce|Vườn nhỏ|Nước ép theo mùa|Cam gừng  /  45.000đ|Dứa bạc hà  /  42.000đ
food|dinner-table|Bữa tối~hai người|Đặt bàn trước 17 giờ|Thực đơn chay  /  390.000đ|Thực đơn mặn  /  490.000đ
food|food|Cơm trưa|Giao tận nơi trong giờ nghỉ|Cơm gà  /  55.000đ|Cơm cá  /  60.000đ
food|art/asia-onigiri-ink.jpg|Cơm nắm|Bữa nhẹ mang đi|Rong biển  /  25.000đ|Cá ngừ  /  32.000đ
food|art/riso-print-fish.jpg|Vị biển|Cá tươi trong ngày|Cá hấp  /  185.000đ|Cháo cá  /  75.000đ
food|art/earthy-grape-cutout.png|Vị ngọt|Tráng miệng cùng trái cây|Sữa chua nho  /  39.000đ|Kem trái cây  /  49.000đ
travel|mountain-lake|Hồ xanh|Đi bộ ven hồ và ngắm bình minh|2 NGÀY 1 ĐÊM|Từ 1.290.000đ
travel|archipelago|Đảo nhỏ|Chèo thuyền qua những vịnh yên|3 NGÀY 2 ĐÊM|Từ 2.950.000đ
travel|forest|Vào rừng|Cắm trại và học nhận biết cây bản địa|CUỐI TUẦN|Từ 890.000đ
travel|city-tram|Dạo phố|Khám phá thành phố bằng tàu điện|TRONG NGÀY|Từ 490.000đ
travel|ocean|Sóng vỗ|Chuyến nghỉ dưỡng dành cho gia đình|4 NGÀY 3 ĐÊM|Từ 4.200.000đ
travel|art/mid-train-gouache.jpg|Chuyến tàu~qua núi|Ngắm phong cảnh qua khung cửa sổ|3 NGÀY 2 ĐÊM|Từ 2.490.000đ
travel|art/mid-coast-poster.jpg|Miền nắng|Hành trình dọc những làng chài|5 NGÀY 4 ĐÊM|Từ 5.290.000đ
travel|art/asia-city-pop-skyline.jpg|Phố đêm|Thưởng thức món địa phương tại chợ đêm|18h00 – 22h00|Từ 590.000đ
travel|art/nordic-birch-linocut.jpg|Mùa lá|Chụp ảnh và thưởng trà giữa rừng|NGHỈ DƯỠNG|Từ 1.690.000đ
travel|art/riso-print-pool.jpg|Nghỉ một~ngày|Thư giãn bên hồ bơi và ăn trưa|VÉ TRONG NGÀY|Từ 750.000đ
business|man|Quản lý~kinh doanh|Dẫn dắt đội ngũ tư vấn khách hàng|TOÀN THỜI GIAN|2 vị trí
tech|art/bauhaus-sun-blocks-print.jpg|Lập trình~giao diện|Xây ứng dụng web phục vụ doanh nghiệp|LÀM VIỆC TỪ XA|3 vị trí
food|coffee-pour|Nhân viên~pha chế|Chuẩn bị đồ uống và đón khách tại quầy|CA SÁNG|2 vị trí
education|portrait|Trợ giảng|Hỗ trợ học viên trong lớp trực tuyến|CA TỐI|5 vị trí
creative|desk|Biên tập viên|Viết và biên tập nội dung mạng xã hội|LÀM VIỆC KẾT HỢP|1 vị trí
retail|art/asia-sale-hanger.jpg|Tư vấn viên|Phối trang phục cho khách tại cửa hàng|XOAY CA|4 vị trí
beauty|flowers|Thợ cắm hoa|Thiết kế bó hoa theo yêu cầu|TOÀN THỜI GIAN|2 vị trí
property|city|Chuyên viên~cho thuê|Tìm mặt bằng theo nhu cầu khách hàng|KHỐI VĂN PHÒNG|3 vị trí
wellness|runner|Huấn luyện~viên|Hướng dẫn nhóm chạy bộ cho người mới|BÁN THỜI GIAN|2 vị trí
community|friends|Điều phối~cộng đồng|Tổ chức hoạt động cho thành viên|CUỐI TUẦN|6 vị trí
retail|sneaker|Giày mới~về phố|Tặng vớ khi mua một đôi|BỘ SƯU TẬP MỚI|790.000đ
beauty|art/lux-bottle-aquatint.jpg|Hương gỗ|Hương thơm dành cho buổi tối|PHIÊN BẢN 50 ML|890.000đ
retail|art/mid-chair-cutout.png|Ghế đọc sách|Đệm vải dệt và chân gỗ tự nhiên|NỘI THẤT|1.450.000đ
retail|plant|Một góc xanh|Cây để bàn kèm chậu gốm|QUÀ TẶNG|159.000đ
property|studio|Căn hộ sáng|Hẹn xem nhà mẫu cuối tuần|CĂN HỘ 2 PHÒNG NGỦ|Đặt lịch
creative|art/nordic-lino-pendant-lamp.png|Đèn thả trần|Ánh sáng ấm cho bàn ăn gia đình|BỘ ĐÈN MỚI|650.000đ
food|bread|Hộp bánh~sum vầy|Sáu vị bánh và thiệp viết tay|NHẬN ĐẶT TRƯỚC|320.000đ
retail|art/nordic-lino-jug.png|Bình gốm|Nặn tay và phủ men mờ|GỐM THỦ CÔNG|480.000đ
beauty|flowers-studio|Hoa theo mùa|Gửi một lời chúc cùng hoa tươi|GIAO TRONG NGÀY|550.000đ
retail|sneaker-concrete|Chạm đích|Giày tập cho những cung đường ngắn|ƯU ĐÃI THÀNH VIÊN|Giảm 20%
business|desk|Kế hoạch quý|Phiên họp điều hành|Chốt ba kết quả cần đạt cùng người phụ trách.|Đặt lịch kiểm tra tiến độ vào thứ Hai hằng tuần.
education|friends|Lớp học AI|Đào tạo nội bộ|Chọn một đầu việc lặp lại mỗi ngày và ghi thời gian xử lý.|Thử một quy trình mới với dữ liệu mẫu rồi so sánh kết quả.
tech|art/bauhaus-tube-lines-print.jpg|Bản đồ dữ liệu|Kế hoạch triển khai CRM|Liệt kê nơi lưu thông tin khách và người quản lý.|Thống nhất mã khách hàng trước khi nhập dữ liệu.
retail|market-produce|Báo cáo bán lẻ|Họp quản lý cửa hàng|Đối chiếu doanh thu từng nhóm hàng với tuần trước.|Chọn ba mặt hàng cần bổ sung và chốt ngày nhập.
business|city|Dự toán năm|Phiên lập ngân sách|Tách chi phí cố định khỏi chi phí theo đơn hàng.|Xem lại dòng tiền từng tháng ở ba mức doanh thu.
creative|art/riso-print-street.jpg|Câu chuyện~thương hiệu|Định hướng sáng tạo|Chọn câu chuyện thật của một khách hàng đã đồng ý chia sẻ.|Thử ba cách mở đầu và ghi nhận phản hồi của người đọc.
property|studio|Dự án căn hộ|Giới thiệu không gian sống|Đối chiếu mặt bằng với nhu cầu sinh hoạt của gia đình.|Chuẩn bị lịch xem nhà và bảng chi phí dự kiến.
wellness|runner-track|Ngày hội chạy|Kế hoạch tổ chức|Khảo sát cung đường và xác định điểm tiếp nước.|Chạy thử, ghi thời gian và phân công người điều phối.
events|crowd-gig|Kịch bản~sự kiện|Họp ban tổ chức|Chia thời lượng theo từng tiết mục và khoảng nghỉ.|Chạy thử âm thanh, ánh sáng và lối đón khách.
tech|art/mid-city-skyline.jpg|Sản phẩm mới|Buổi giới thiệu giải pháp|Mô tả một vấn đề khách đang gặp bằng ví dụ cụ thể.|Trình diễn cách xử lý và thống nhất lịch dùng thử.
business|desk|Chốt lịch hẹn|Hai bước sau cuộc gọi|Nhắc lại đúng vấn đề khách muốn giải quyết.|Đề xuất hai khung giờ và gửi lời mời sau khi khách chọn.
food|coffee|Pha phin~tại nhà|Hai mẹo cho buổi sáng|Tráng phin và ly bằng nước nóng trước khi pha.|Cho nước vừa đủ để cà phê nở đều rồi rót phần còn lại.
creative|flowers-studio|Chụp ảnh~sản phẩm|Tận dụng ánh sáng cửa sổ|Đặt sản phẩm bên cửa sổ có rèm mỏng để giảm bóng gắt.|Kê một tấm bìa trắng đối diện nguồn sáng để hắt sáng.
education|art/hand-marker-playground.png|Học cùng con|Gợi ý cho cha mẹ|Để con chọn một câu hỏi muốn tìm hiểu trong ngày.|Cùng con vẽ lại điều vừa học và kể cho cả nhà nghe.
tech|art/bauhaus-sun-blocks-print.jpg|Viết yêu cầu~cho AI|Hai cách giúp AI hiểu việc|Nêu người đọc và quyết định họ cần đưa ra.|Đưa một ví dụ đầu ra, rồi yêu cầu AI tự kiểm tra.
travel|mountain-lake|Đi gọn nhẹ|Chuẩn bị cho chuyến đi ngắn|Lập danh sách theo từng ngày và từng hoạt động.|Chọn các món có thể phối cùng nhau để giảm hành lý.
community|art/folk-flower-pair.png|Đổi đồ cũ|Hẹn nhau tại phiên chợ|Giặt sạch, kiểm tra rồi ghi rõ tình trạng của từng món.|Chia đồ theo nhóm và dành một góc cho đồ còn dư.
retail|sneaker|Chọn cỡ giày|Cách đo tại nhà|Đặt chân lên giấy, đánh dấu gót chân và ngón dài nhất.|Đo cả hai chân và đối chiếu với bảng cỡ của cửa hàng.
property|city|Xem nhà~lần đầu|Những điều cần ghi lại|Ghé căn nhà vào hai thời điểm để quan sát ánh sáng.|Thử hành trình từ nhà đến nơi làm việc vào giờ cao điểm.
beauty|flowers|Giữ hoa tươi|Hai việc đơn giản mỗi sáng|Rửa sạch bình và bỏ lá nằm dưới mặt nước.|Thay nước thường xuyên, tránh để bình cạnh cửa sổ nắng gắt.
events|concert|Đêm indie|Âm nhạc trên sân thượng|19h30|Khu A
community|dog|Ngày hội~thú cưng|Gặp gỡ những người bạn nhỏ|08h30|Cổng B
events|art/mid-jazz-sleeve.jpg|Jazz cuối phố|Đêm hòa nhạc tại phòng trà|20h00|Hàng 3
creative|art/riso-print-wildflowers.jpg|Mùa in lụa|Khai mạc triển lãm đồ họa|17h00|Tầng 2
wellness|runner-track|Giải chạy~tiếp sức|Nhận vật phẩm trước giờ xuất phát|05h00|Cự ly 5 km
education|art/academic-beetle-engraving.jpg|Thế giới nhỏ|Chuyên đề khám phá thiên nhiên|09h00|Phòng 5
food|market-produce|Chợ nông sản|Từ trang trại đến bàn ăn|07h00|Gian 12
tech|art/asia-city-pop-skyline.jpg|Ngày hội số|Trải nghiệm công nghệ mới|13h30|Sảnh C
events|crowd-gig|Sân khấu trẻ|Đêm diễn gây quỹ học bổng|18h30|Khán đài B
creative|hands-clay|Chạm đất|Buổi trải nghiệm làm gốm|14h00|Bàn 6
business|art/mid-atomic-starburst.png|Tư vấn chiến lược|Kế hoạch và vận hành|HẸN TRAO ĐỔI|01
tech|art/bauhaus-tube-lines-print.jpg|Kỹ sư phần mềm|Ứng dụng và tự động hóa|LIÊN HỆ|02
creative|art/hand-blue-ink-jug.png|Nghệ nhân gốm|Gốm trang trí nội thất|XƯỞNG SÁNG TẠO|03
education|art/botanical-plate-foxglove.jpg|Giảng viên|Đào tạo doanh nghiệp|KẾT NỐI|04
property|art/mid-city-skyline.jpg|Tư vấn căn hộ|Nhà ở và mặt bằng|ĐẶT LỊCH|05
beauty|art/lux-pressed-botanicals.jpg|Nhà tạo mẫu|Tư vấn phong cách|LỊCH HẸN|06
events|art/mid-jazz-sleeve.jpg|Điều phối sự kiện|Hội nghị và triển lãm|LIÊN HỆ|07
food|art/food-noodle-bowl-print.jpg|Đầu bếp|Tiệc riêng theo yêu cầu|ĐẶT BÀN|08
travel|art/mid-coast-poster.jpg|Hướng dẫn viên|Chuyến đi theo nhóm nhỏ|ĐẶT TOUR|09
wellness|art/nordic-birch-linocut.jpg|Huấn luyện viên|Thể thao ngoài trời|ĐẶT LỊCH|10
beauty|art/lux-wax-seal.png|Ngày của bạn|Dịch vụ chăm sóc da|Quà sinh nhật|200.000đ
retail|art/seventies-sun-rings.png|Mua lần đầu|Đơn từ 500.000đ|Khách hàng mới|Giảm 15%
food|coffee|Giờ vàng|Đồ uống thứ hai|14h – 16h|Giảm 50%
travel|art/mid-coast-poster.jpg|Nghỉ cuối tuần|Phòng đôi hai đêm|Đặt trực tiếp|500.000đ
education|art/academic-beetle-engraving.jpg|Học cùng bạn|Đăng ký theo nhóm|Từ 3 học viên|Giảm 20%
events|art/mid-jazz-sleeve.jpg|Hẹn hò|Hai vé nghe nhạc|Đặt trước 3 ngày|Tặng đồ uống
creative|art/hand-blue-marker-route.png|Vẽ cùng nhau|Vật liệu lớp ký họa|Đăng ký 2 người|Miễn phí
community|art/folk-flower-garland.png|Cảm ơn bạn|Món quà dành cho tình nguyện viên|Phiếu tri ân|100.000đ
wellness|runner|Thử buổi tập|Lớp chạy bộ cuối tuần|Thành viên mới|Tặng 1 buổi
business|art/bauhaus-sun-blocks-print.jpg|Ưu đãi hội viên|Phòng họp theo giờ|Áp dụng ngày thường|Giảm 10%`
export const briefs=rows.split('\n').map(row=>row.split('|'))
