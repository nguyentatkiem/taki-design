import {makeShape,makeText} from '../doc/factory'
import type {Element,ShapeKind,TextElement} from '../doc/types'
import type {TemplateDef} from './index'

// Original vector artwork. Every motif, rule and text box remains editable.
const paper='#FFF9EE', navy='#10223E', lemon='#E4FF55', white='#FFFFFF'
const shape=(kind:ShapeKind,x:number,y:number,w:number,h:number,color:string,rotation=0)=>
  makeShape(kind,{x,y,w,h,rotation,fill:{type:'solid',color}})
const rect=(x:number,y:number,w:number,h:number,color:string,radius=0)=>({...shape('rect',x,y,w,h,color),radius})
const dot=(x:number,y:number,d:number,c:string)=>shape('ellipse',x,y,d,d,c)
const repeat=(n:number,make:(i:number)=>Element)=>Array.from({length:n},(_,i)=>make(i))
function text(value:string,x:number,y:number,w:number,size:number,color:string,weight=600,align:TextElement['align']='left',font='Inter') {
  const lineHeight = size>=70 ? 1.11 : 1.24
  const tracking = size>=70 ? -42 : size<30 ? 25 : -10
  return makeText({x,y,w,h:Math.ceil(value.split('\n').length*size*lineHeight),text:value,
    fontFamily:font,fontSize:size,fontWeight:weight,align,lineHeight,color,letterSpacing:tracking,
    ...(value.includes('{{') ? {takiPattern:value} : {})})
}
const center=(s:string,y:number,size:number,c:string,weight=600,font='Inter')=>text(s,60,y,960,size,c,weight,'center',font)
const rule=(y:number,c:string)=>rect(72,y,936,3,c)
function poster(id:string,name:string,industry:string,group:string,height:number,bg:string,elements:Element[]) {
  const def:TemplateDef={id,name,category:group,width:1080,height,
    pages:[{background:{type:'solid',color:bg},elements}]}
  const fields=[...new Set(elements.flatMap(el=>el.type==='text' ?
    [...el.text.matchAll(/\{\{(\w+)\}\}/g)].map(m=>m[1]) : []))]
  return {def,record:{key:'vn:'+id,name,group,w:1080,h:height,pages:1,layers:elements.length,
    slug:id,fields,industries:[industry],original:'TAKI Việt Nam '+name}}
}
const forest='#0C4937', gold='#FFC94B', pink='#FFBBD7', orange='#FF5F32', blue='#254DFF'
const serif='Playfair Display'
export const VIETNAM = [
  poster('clinic-week','Lịch tiếp nhận trong tuần của phòng khám','wellness','Lịch làm việc',1350,'#F2F8F3',[
    rect(0,0,1080,190,'#0B4943'),text('Phòng khám An Tâm',72,62,760,48,white,750),
    rect(920,56,26,78,'#ADDFB3'),rect(894,82,78,26,'#ADDFB3'),
    text('Lịch tiếp nhận',65,250,950,112,'#0B4943',800),text('Tuần 12–17 tháng 4',74,420,900,54,'#26655C'),
    rule(547,'#81AA9B'),text('THỨ HAI – THỨ SÁU',74,614,930,35,'#26655C',750),
    text('08:00 – 17:00',70,684,940,92,navy,750),rule(842,'#81AA9B'),
    text('THỨ BẢY',74,912,650,35,'#26655C',750),text('08:00 – 12:00',70,974,950,78,navy,750),
    rect(0,1156,1080,194,'#0B4943'),text('Đặt lịch qua quầy tiếp nhận',72,1221,936,43,white),
  ]),
  poster('clinic-appointment','Phiếu nhắc lịch hẹn phòng khám','wellness','Phiếu hẹn',1080,'#EEEAFB',[
    text('Phòng khám An Tâm',72,64,840,40,'#3A285D',750),rule(154,'#B3A4D2'),
    text('Nhắc lịch hẹn',69,209,935,103,'#352356',800),
    rect(70,393,940,425,white,32),rect(70,422,10,360,'#775CB2'),
    text('NGÀY HẸN',115,448,455,29,'#684F8E',750),text('17 tháng 4',110,500,550,75,'#352356',750),
    text('GIỜ HẸN',697,448,280,29,'#684F8E',750),text('09:30',688,514,276,68,'#352356',750),
    text('Quầy tiếp nhận · Tầng 1',117,700,815,43,'#4F4169'),
    text('Đổi lịch qua bộ phận lễ tân',73,902,936,42,'#493463'),
  ]),
  poster('live-schedule','Lịch livestream bán hàng','retail','Bán hàng',1350,'#241941',[
    rect(75,66,182,62,'#DAFF57',31),text('LÊN SÓNG',83,82,166,24,'#241941',800,'center'),
    text('Mộc Studio',574,68,432,43,white,700,'right'),text('Lịch livestream',66,205,958,108,white,800),
    text('Bộ sưu tập mùa hè',73,377,926,58,'#D3C6F7'),rule(524,'#8D77B3'),
    text('THỨ SÁU',74,606,500,44,'#DAFF57',800),text('20:00',64,688,910,166,white,850),
    text('Ngày 16 tháng 4',76,912,928,45,'#D3C6F7'),rect(72,1100,936,128,'#DAFF57',62),
    text('Xem tại kênh Mộc Studio',106,1140,868,39,'#241941',750,'center'),
  ]),
  poster('live-cover','Ảnh bìa phiên livestream bán hàng','retail','Ảnh bìa',608,'#151B33',[
    rect(772,0,308,608,'#F88F70'),dot(795,157,256,'#FCB8A0'),dot(834,196,178,'#F88F70'),
    shape('triangle',889,249,74,75,'#151B33',90),
    text('Mộc Studio',58,43,645,34,'#FFD4C4',720),text('LIVESTREAM',55,136,665,79,white,850),
    text('Chọn quà cuối tuần',58,262,666,55,white,700),rect(58,389,630,3,'#F88F70'),
    text('20:00 · Thứ Sáu',59,434,630,44,'#FFD4C4',750),
    text('Gặp nhau trên kênh Mộc Studio',60,521,650,32,white),
  ]),

  poster('ai-sales','Lớp AI cho đội bán hàng','education','Đào tạo',1350,'#121C43',[
    text('{{organisation}}',70,62,620,35,white,750),text('LỚP TRỰC TUYẾN',680,72,326,24,lemon,700,'right'),rule(142,'#667097'),
    text('AI cho đội\nbán hàng',60,190,1000,164,white,830),
    text('Từ cuộc gọi đầu tiên đến lịch hẹn',74,604,946,42,'#B4C6FF',500),
    ...repeat(6,i=>shape('squircle',88+i*115,735-i*7,305,305,[blue,'#3C67FF','#5D83FF','#88B1FF','#B6DDFF',lemon][i],i*8)),
    shape('star4',745,777,148,148,'#101B41'),rule(1114,'#667097'),
    text('{{date}}',72,1175,490,49,white,700),rect(585,1156,423,104,lemon,52),
    text('Đăng ký ngay  ↗',602,1184,390,34,navy,700,'center'),
  ]),
  poster('cafe-sang','Ưu đãi cà phê buổi sáng','food','Ẩm thực',1350,'#FFDF9B',[
    center('{{company}}',55,32,'#793017',750),
    center('Cà phê sáng',135,130,'#662B1C',800,serif),
    center('MUA 2 TẶNG 1',331,42,'#A23522',700),
    dot(170,450,740,'#FFAF47'),...repeat(3,i=>shape('pill',422+i*102,493+(i%2)*33,24,122,paper,19)),
    dot(674,696,227,'#A23522'),dot(720,740,136,'#FFAF47'),
    shape('arch',243,662,525,346,'#C04A2E',180),
    shape('ellipse',243,616,525,107,'#FFFAE6'),shape('ellipse',274,642,460,65,'#57291B'),
    shape('heart',439,775,132,111,'#FFE29F'),rect(164,1006,755,31,'#692C1C',16),
    rect(0,1138,1080,212,'#662B1C'),center('07h00 – 10h00  /  Thứ Hai đến thứ Sáu',1187,35,paper),
    center('{{phone}}',1252,31,'#FFDF9B'),
  ]),
  poster('summer-sale','Khuyến mại giữa mùa','retail','Bán hàng',1080,'#EC3654',[
    rect(0,0,1080,102,'#1E1326'),text('{{company}}',63,27,590,34,paper,770),
    text('BỘ SƯU TẬP MỚI',688,34,322,24,pink,750,'right'),
    text('GIỮA MÙA',54,140,984,145,'#FFF5DA',900),
    shape('burst',493,313,611,591,'#FFDF43',12),text('GIẢM',70,360,390,88,'#241226',850),
    text('đến',76,464,380,60,paper,600),text('50%',46,503,990,332,'#241226',900),
    rect(60,925,960,91,'#FFF5DA',46),text('Mua tại  {{website}}',82,947,916,37,'#1E1326',680,'center'),
  ]),
  poster('tech-meetup','Gặp gỡ cộng đồng công nghệ','tech','Hội thảo',1350,'#092A2B',[
    text('TECH   /   TALK',63,66,538,31,'#72F4CA',740),
    text('{{venue}}',608,62,406,37,white,670,'right'),
    ...repeat(11,i=>({...shape('ellipse',117+i*31,225-i*7,490,488,'#092A2B',0),
      stroke:{width:8,color:i===10?'#DDFB60':'#51D6C4',dash:'solid' as const}})),
    shape('star4',582,295,215,215,'#DDFB60'),
    text('Dữ liệu thành\nquyết định',65,753,973,124,white,770),
    rule(1100,'#3F7471'),text('Giao lưu cùng đội ngũ kỹ thuật',73,1148,937,38,'#8DE3CB',530),
    text('{{date}}',73,1221,850,44,white,750),
  ]),
  poster('nhac-hien','Đêm nhạc ngoài hiên','events','Sự kiện',1350,'#311650',[
    center('ĐÊM NHẠC MỘC    /    {{venue}}',74,30,'#FFC3C6'),
    center('Ngoài hiên',164,146,'#FFF3DC',730,serif),
    shape('arch',153,417,774,682,'#FF7952'),
    dot(355,510,370,'#FFD674'),
    ...repeat(5,i=>shape('arch',155+i*143,897-52*i,198,204+52*i,['#FFA492','#FFBFAC','#F6B0E1','#AC7FD6','#724D9A'][i])),
    dot(363,828,186,'#311650'),rect(510,553,39,371,'#311650'),shape('rect',524,577,221,52,'#311650',13),
    rect(0,1098,1080,252,'#311650'),center('19h30     •     {{date}}',1160,52,paper,650),
    center('Đặt chỗ  {{phone}}',1250,30,pink),
  ]),
  poster('running','Hẹn chạy cuối tuần','wellness','Thể thao',1350,'#DCFF65',[
    text('CHẠY CÙNG NHAU',63,55,739,38,navy,800),text('05 KM',709,52,304,40,navy,760,'right'),rule(137,navy),
    ...repeat(5,i=>shape('chevron',-110+i*200,232,365,380,[navy,blue,'#5B7AF3','#98B3FF',white][i])),
    text('Chủ nhật\nlên đường!',55,659,981,157,navy,850),
    rule(1090,navy),text('05h30  /  {{date}}',71,1150,942,47,navy,720),
    text('Điểm hẹn  •  {{venue}}',71,1232,918,33,navy),
  ]),
  poster('bien','Kỳ nghỉ bên biển','travel','Du lịch',1350,'#A9E1F3',[
    center('{{company}}',65,31,'#15406C',760),center('Hẹn biển',142,158,'#103561',720,serif),
    center('3 NGÀY   /   2 ĐÊM',372,31,'#103561',660),
    dot(341,525,398,'#FF8B46'),shape('triangle',572,632,265,245,paper),shape('triangle',474,701,153,173,'#F8CB49'),
    rect(0,875,1080,476,'#127E9B'),
    ...repeat(4,i=>shape('ellipse',-175+i*300,815+(i%2)*46,580,271,'#12829E')),
    ...repeat(4,i=>shape('ellipse',-265+i*320,933-(i%2)*44,670,327,'#095A83')),
    rect(0,1073,1080,277,'#103561'),text('Lịch khởi hành',67,1125,830,31,'#A9E1F3',540),
    text('{{date}}',65,1181,630,72,paper,750),text('{{phone}}',620,1213,390,35,paper,600,'right'),
  ]),
  poster('studio','Tuyển chuyên viên thiết kế','creative','Tuyển dụng',1080,'#F6F4ED',[
    rect(46,46,988,988,'#251B37',28),text('{{company}}',100,102,637,32,paper,730),
    text('TUYỂN DỤNG',649,105,319,25,'#A3DFF5',700,'right'),
    shape('flower',739,179,220,220,'#AF94FF'),dot(808,248,82,'#251B37'),
    text('Tìm bạn\nthiết kế',92,252,900,158,paper,805),
    text('Toàn thời gian   /   {{venue}}',105,681,852,41,'#C9BBF1',520),
    rect(97,826,883,127,'#FFC895',18),text('Gửi hồ sơ   →   {{email}}',121,868,841,34,'#251B37',690,'center'),
  ]),
  poster('ke-hoach','Lập kế hoạch kinh doanh','business','Hội thảo',1350,navy,[
    text('{{organisation}}',70,61,720,35,paper,750),text('WORKSHOP',691,69,319,26,gold,700,'right'),rule(150,'#668598'),
    text('Kế hoạch\nkinh doanh',64,211,971,141,paper,800),
    text('Chia mục tiêu năm thành việc mỗi tuần',75,565,946,38,'#BBD4ED',480),
    ...repeat(7,i=>rect(73+136*i,965-i*52,107,108+i*52,i===6?gold:['#225D96','#2C79BD','#5397D7'][i%3],12)),
    rule(1118,'#668598'),text('{{date}}',72,1182,576,60,gold,720),
    text('{{venue}}',650,1200,353,41,paper,620,'right'),
  ]),
  poster('hoa','Phiếu quà tặng chăm sóc sắc đẹp','beauty','Phiếu quà tặng',1080,'#FFEBEA',[
    ...repeat(8,i=>shape('ellipse',540+227*Math.cos(i*Math.PI/4)-105,495+227*Math.sin(i*Math.PI/4)-218,210,436,'#F7ABAF',i*45+90)),
    dot(197,151,686,'#FFF6E9'),center('{{company}}',50,29,'#7C2243',690),
    center('Quà tặng',307,99,'#802846',750,serif),center('300.000đ',453,109,'#7C2243',760),
    center('Dành cho lần hẹn đầu tiên',616,33,'#8C3951',490),
    center('Hạn sử dụng  •  {{date}}',930,33,'#7C2243',640),
  ]),
  poster('nha','Thư mời xem căn hộ mẫu','property','Bất động sản',1350,'#F1EDDE',[
    text('THƯ MỜI  /  MỞ CỬA TỰ DO',73,65,940,28,forest,760),
    text('Ghé xem nhà',63,153,963,135,forest,700,'left',serif),
    rect(74,396,931,610,'#BDD2C0'),dot(665,464,230,'#FEE9AB'),
    rect(158,572,322,434,forest),rect(471,701,351,305,'#447C61'),
    ...repeat(5,i=>rect(181+i*57,607,21,358,'#9FC4A1')),
    ...repeat(5,i=>rect(501+i*64,739,39,231,'#F1EDDE')),
    rect(580,905,336,101,'#253F33'),rule(1078,forest),
    text('{{venue}}   /   {{date}}',72,1128,925,47,forest,710),
    text('Hẹn lịch riêng  •  {{phone}}',74,1221,928,36,forest,480),
  ]),
  poster('doi-sach','Ngày hội đổi sách','community','Sự kiện',1350,'#F9ECBD',[
    center('NGÀY HỘI CỘNG ĐỒNG',65,29,'#143E34',760),
    center('Đổi sách',138,164,'#143E34',800,serif),center('Một cuốn cũ, một câu chuyện mới',365,36,'#245343',530),
    ...repeat(5,i=>rect(126+35*(i%3),550+101*i,760-33*(i%2),96,[orange,forest,blue,'#CA6683','#ED9E2B'][i],21)),
    ...repeat(5,i=>rect(189+35*(i%3),567+101*i,13,63,paper,4)),
    ...repeat(5,i=>rect(705+32*(i%3),590+101*i,92,12,paper,4)),
    shape('star4',820,438,175,175,orange),
    rule(1111,'#245343'),center('{{date}}    /    {{venue}}',1179,54,'#143E34',740),
  ]),
]
