// ค่าเริ่มต้นของสัญญาใหม่ — แก้ไขได้ตามต้องการ
// (เงื่อนไขอ้างอิงจากสัญญาเช่าที่ดินฉบับเดิม; ไม่ใส่ชื่อ/เลขบัตรประชาชนจริงไว้ในไฟล์นี้ เพราะ repo อาจเป็นสาธารณะ)
export const DEFAULTS = {
  place: '',
  lessor: { name: '', age: '', idcard: '', address: '', phone: '', contact: '' },
  lessee: { name: '', age: '', idcard: '', address: '', phone: '', contact: '' },
  land: {
    docType: 'โฉนดที่ดิน', docNo: '', landNo: '', surveyPage: '',
    tambon: '', amphoe: '', province: '',
    area: '',
    portion: 'เฉพาะส่วนจากหน้าขอบถนนลึกเข้าไป 20 เมตร',
    map: true
  },
  purpose: 'ใช้เป็นลานจอดรถ',
  rent: 5000,
  dueDay: 5,
  payMethod: 'transfer',
  bank: { name: '', acct: '', holder: '' },
  depositType: 'advance',
  depositMonths: 3,
  lateFee: 300,
  lateMaxDays: 30,
  landTaxBy: 'lessor',
  stampBy: 'lessee',
  works:
    'ปรับเกลี่ยหน้าดินให้เสมอพื้นถนน และลงหินกรวดเพื่อทำลานจอดรถ โดยดินและหินที่นำมาลงต้องเป็นวัสดุสะอาด ไม่มีเศษปูนหรือสิ่งปฏิกูลอื่นปะปน\n' +
    'ทำรั้วรอบบริเวณเขตที่ดินที่เช่าด้วยเสาเหล็กและแผ่นเมทัลชีท โดยรั้วด้านที่ติดกับบ้านของผู้ให้เช่าให้ทำเป็นรั้วตะแกรงเหล็ก และมีประตู 1 ช่อง เพื่อใช้เป็นทางเข้า-ออกในการตรวจพื้นที่เช่า',
  renewNotice: 30,
  increaseCap: 5,
  terminateNotice: 30,
  cureDays: 15,
  moveOutDays: 30,
  overstayFee: 300,
  w1: '', w2: '',
  extra: '',
  attach: 'สำเนาบัตรประจำตัวประชาชนของผู้ให้เช่าและผู้เช่า\nสำเนาทะเบียนบ้านของผู้ให้เช่าและผู้เช่า\nสำเนาเอกสารสิทธิ์ที่ดิน\nแผนที่สังเขปแสดงขอบเขตที่ดินที่เช่า'
};
