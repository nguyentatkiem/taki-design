export type CampaignBrief = {title:string; brand:string; date:string; speaker:string; venue:string; recipient:string; contact:string}
type Preset = {name:string;labels:CampaignBrief;example:CampaignBrief;action:string}

export const campaigns = {
  training:{
    name:'Khai giảng',action:'Đăng ký tham dự',
    labels:{title:'Tên chương trình',brand:'Đơn vị tổ chức',date:'Ngày khai giảng',speaker:'Giảng viên',venue:'Địa điểm',recipient:'Tên học viên trên chứng nhận',contact:'Thông tin đăng ký'},
    example:{title:'AI Business Systems',brand:'TAKI Academy',date:'20/12/2026',speaker:'Nguyễn Tất Kiểm',venue:'Hà Nội',recipient:'Nguyễn Minh Anh',contact:'taki.vn'}
  },
  launch:{
    name:'Ra mắt sản phẩm',action:'Khám phá sản phẩm',
    labels:{title:'Tên sản phẩm',brand:'Thương hiệu',date:'Ngày ra mắt',speaker:'Lợi ích nổi bật',venue:'Kênh phân phối',recipient:'Lời mời khách hàng',contact:'Địa chỉ đặt hàng'},
    example:{title:'Đèn livestream Sunwave',brand:'HULAKO',date:'15/01/2027',speaker:'Hai nguồn sáng điều chỉnh độc lập',venue:'Cửa hàng trực tuyến',recipient:'Đăng ký trải nghiệm sản phẩm',contact:'hello@example.com'}
  },
  enrollment:{
    name:'Tuyển sinh',action:'Đăng ký giữ chỗ',
    labels:{title:'Tên khóa tuyển sinh',brand:'Đơn vị đào tạo',date:'Hạn ghi danh',speaker:'Đối tượng học viên',venue:'Hình thức học',recipient:'Điều kiện ghi danh',contact:'Kênh đăng ký'},
    example:{title:'AI cho đội Sales',brand:'TAKI Academy',date:'15 tháng 4',speaker:'Dành cho người mới bắt đầu',venue:'Lớp buổi tối tại Hà Nội',recipient:'Đăng ký trước buổi học thử',contact:'taki.vn'}
  },
  livestream:{
    name:'Livestream',action:'Vào xem trực tiếp',
    labels:{title:'Tên phiên livestream',brand:'Thương hiệu',date:'Ngày và giờ lên sóng',speaker:'Nội dung chính',venue:'Kênh phát sóng',recipient:'Thông tin dành cho người xem',contact:'Địa chỉ xem trực tiếp'},
    example:{title:'Chọn quà cuối tuần',brand:'Mộc Studio',date:'20:00 thứ Sáu',speaker:'Mở hộp bộ sưu tập mới',venue:'Fanpage Mộc Studio',recipient:'Gửi câu hỏi cho người dẫn ở phần bình luận',contact:'@mocstudio'}
  },
  clinic:{
    name:'Phòng khám',action:'Đặt lịch hẹn',
    labels:{title:'Tiêu đề thông báo',brand:'Tên phòng khám',date:'Giờ tiếp nhận',speaker:'Thông tin nổi bật',venue:'Nơi tiếp nhận',recipient:'Lưu ý khi đến hẹn',contact:'Kênh đặt lịch'},
    example:{title:'Lịch tiếp nhận trong tuần',brand:'Phòng khám An Tâm',date:'Thứ Hai đến thứ Bảy',speaker:'Tiếp nhận theo lịch hẹn',venue:'Quầy lễ tân · Tầng 1',recipient:'Vui lòng báo lễ tân nếu cần đổi giờ',contact:'Bộ phận chăm sóc khách hàng'}
  },
  hiring:{
    name:'Tuyển dụng',action:'Gửi hồ sơ',
    labels:{title:'Vị trí tuyển dụng',brand:'Doanh nghiệp',date:'Hạn nộp hồ sơ',speaker:'Mức lương',venue:'Nơi làm việc',recipient:'Yêu cầu chính',contact:'Nơi nhận hồ sơ'},
    example:{title:'Chuyên viên nội dung',brand:'TAKI Academy',date:'31/01/2027',speaker:'15–20 triệu đồng/tháng',venue:'Hà Nội',recipient:'Có kinh nghiệm viết nội dung giáo dục',contact:'tuyendung@example.com'}
  },
  promotion:{
    name:'Khuyến mãi',action:'Nhận ưu đãi',
    labels:{title:'Tên chương trình ưu đãi',brand:'Thương hiệu',date:'Thời gian áp dụng',speaker:'Mức ưu đãi',venue:'Nơi áp dụng',recipient:'Điều kiện áp dụng',contact:'Địa chỉ nhận ưu đãi'},
    example:{title:'Tuần lễ thành viên',brand:'TAKI Store',date:'05–12/01/2027',speaker:'Giảm 25%',venue:'Toàn bộ cửa hàng',recipient:'Áp dụng cho đơn từ 500.000 đồng',contact:'muasam.example.com'}
  }
  ,certificate:{
    name:'Cấp chứng nhận',action:'Xác thực chứng nhận',
    labels:{title:'Tên chương trình',brand:'Đơn vị cấp',date:'Ngày cấp',speaker:'Người ký',venue:'Nơi cấp',recipient:'Tên người nhận',contact:'Địa chỉ tra cứu'},
    example:{title:'AI Business Systems',brand:'TAKI Academy',date:'20/12/2026',speaker:'Ban đào tạo',venue:'Hà Nội',recipient:'Nguyễn Minh Anh',contact:'taki.vn'}
  },workshop:{
    name:'Workshop thủ công',action:'Giữ chỗ',
    labels:{title:'Tên workshop',brand:'Tên xưởng',date:'Thời gian',speaker:'Nghệ nhân',venue:'Địa điểm',recipient:'Đối tượng',contact:'Kênh đăng ký'},
    example:{title:'Đất & Tay',brand:'Xưởng Gốm',date:'Chiều thứ Bảy',speaker:'Làm gốm thủ công',venue:'Xưởng sáng tạo',recipient:'Người mới bắt đầu',contact:'Quầy đăng ký'}
  },catalog:{
    name:'Bộ sưu tập bán lẻ',action:'Xem bộ sưu tập',
    labels:{title:'Bộ sưu tập',brand:'Nhãn hàng',date:'Ngày lên kệ',speaker:'Thông điệp',venue:'Điểm bán',recipient:'Khách hàng',contact:'Kênh đặt hàng'},
    example:{title:'Bứt tốc mùa hè',brand:'PACE ATHLETICS',date:'Mùa hè 2027',speaker:'Tự do trên từng bước chạy',venue:'Cửa hàng thể thao',recipient:'Người yêu chạy bộ',contact:'Cửa hàng trực tuyến'}
  },menu:{
    name:'Thực đơn theo mùa',action:'Đặt bàn',
    labels:{title:'Tên thực đơn',brand:'Nhà hàng',date:'Thời gian phục vụ',speaker:'Món nổi bật',venue:'Địa chỉ',recipient:'Ghi chú',contact:'Kênh đặt bàn'},
    example:{title:'Bếp theo mùa',brand:'Bếp Mộc',date:'Thứ Sáu – Chủ nhật',speaker:'Thực đơn cuối tuần',venue:'Bàn ăn chung',recipient:'Có món chay',contact:'Lễ tân nhà hàng'}
  },event:{
    name:'Sự kiện cộng đồng',action:'Đăng ký tham gia',
    labels:{title:'Tên sự kiện',brand:'Ban tổ chức',date:'Giờ bắt đầu',speaker:'Chủ đề',venue:'Địa điểm',recipient:'Khách tham dự',contact:'Kênh đăng ký'},
    example:{title:'Ngày kết nối',brand:'Cộng đồng Minh Trí',date:'Sáng Chủ nhật',speaker:'Kết nối doanh nhân',venue:'Không gian sự kiện',recipient:'Thành viên cộng đồng',contact:'Ban tổ chức'}
  }
} satisfies Record<string,Preset>
export type CampaignKind=keyof typeof campaigns
