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
  purpose: 'ใช้เป็นลานจอดรถยนต์และรถจักรยานยนต์ สำหรับแขกผู้เข้าพัก ผู้มาติดต่อ และพนักงาน',
  business: '',            // ชื่อโรงแรม/กิจการที่ใช้ลานจอด
  bannedVehicles: 'รถบรรทุกตั้งแต่ 6 ล้อขึ้นไป รถบรรทุกวัตถุอันตรายหรือวัตถุไวไฟ และเครื่องจักรกลหนัก (เว้นแต่รถโดยสารของแขกผู้เข้าพัก)',
  rent: 5000,
  dueDay: 5,
  payMethod: 'transfer',
  bank: { name: '', acct: '', holder: '' },
  advanceMonths: 2,        // ค่าเช่าล่วงหน้าที่รับในวันทำสัญญา (เดือน)
  advanceApply: 'first',   // first = เป็นค่าเช่าเดือนแรก ๆ (เริ่มเก็บรายเดือนเดือนถัดไป), last = เป็นค่าเช่างวดท้าย
  securityMonths: 0,       // เงินประกันความเสียหาย (แยกจากค่าเช่าล่วงหน้า) 0 = ไม่มี
  earlyExit: 'offset',     // ผู้เช่าบอกเลิกถูกต้อง: offset = หักค่าเช่าล่วงหน้าเป็นค่าเช่า/คืนส่วนเหลือ, forfeit = ไม่คืน
  lateFee: 300,
  lateMaxDays: 30,
  landTaxBy: 'lessor',
  stampBy: 'lessee',
  works:
    'ปรับเกลี่ยหน้าดินให้เสมอพื้นถนน และลงหินกรวดเพื่อทำลานจอดรถ โดยดินและหินที่นำมาลงต้องเป็นวัสดุสะอาด ไม่มีเศษปูนหรือสิ่งปฏิกูลอื่นปะปน\n' +
    'ทำรั้วรอบบริเวณเขตที่ดินที่เช่าด้วยเสาเหล็กและแผ่นเมทัลชีท โดยรั้วด้านที่ติดกับบ้านของผู้ให้เช่าให้ทำเป็นรั้วตะแกรงเหล็ก และมีประตู 1 ช่อง เพื่อใช้เป็นทางเข้า-ออกในการตรวจพื้นที่เช่า',
  renewNotice: 30,
  renewOptionYears: 0,     // สิทธิผู้เช่าต่ออายุ: ระยะเวลาเช่ารวมสูงสุด (ปี) 0 = ไม่ให้สิทธิ
  increaseCap: 5,
  terminateNotice: 30,
  cureDays: 15,
  moveOutDays: 30,
  moveOutRent: 'prorata',  // ระหว่างขนย้าย: prorata = คิดค่าใช้ที่ดินรายวัน, free = ไม่คิด
  overstayFee: 300,
  w1: '', w2: '',
  extra: '',
  attach: 'สำเนาบัตรประจำตัวประชาชนของผู้ให้เช่าและผู้เช่า\nสำเนาทะเบียนบ้านของผู้ให้เช่าและผู้เช่า\nสำเนาเอกสารสิทธิ์ที่ดิน\nแผนที่สังเขปแสดงขอบเขตที่ดินที่เช่า'
};

// แปลงข้อมูลสัญญารุ่นเก่าให้มีช่องข้อมูลครบ (ไม่แก้ของเดิม คืนสำเนาใหม่)
export function migrate(d) {
  const o = JSON.parse(JSON.stringify(d || {}));
  if (o.advanceMonths === undefined && o.depositType !== undefined) {
    o.advanceMonths = o.depositType === 'advance' ? o.depositMonths : 0;
    o.securityMonths = o.depositType === 'security' ? o.depositMonths : DEFAULTS.securityMonths;
  }
  delete o.depositType; delete o.depositMonths;
  for (const [k, v] of Object.entries(DEFAULTS)) if (o[k] === undefined) o[k] = JSON.parse(JSON.stringify(v));
  return o;
}
