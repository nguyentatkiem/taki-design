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
} satisfies Record<string,Preset>
export type CampaignKind=keyof typeof campaigns
