/* Network heatmap screen (?view=heatmap). Loaded before app.js; uses its helpers (t, L, esc, escA, nf, ico, bar, go, shapeOK, EXKEY, $, $$) only at call time.
   Everything here is SIMULATED and deterministic (seeded PRNG: every load starts the same). The only real call is the hero shipment's "Check live in Boomi" button
   (POST /api/boomi/run, fast web-service path, exactly like the Track button). Server values are shape-checked and escaped before they are drawn. */
"use strict";
const HM_NOW0 = 13 * 60 + 10; // simulated clock starts at 13:10, as on the Control Tower
const HM_HERO = IDP + "FRT-261112-0457";
const HM_SEED = 20261112;
const HM_LIVE_TIMEOUT_MS = 45000;
const HM_TICK_MS = 3000;
const HM_ORDER = ["RED", "AMBER", "GREY", "GREEN", "BLUE"]; // severity order inside a row, red first
const HM_REG = [
  { id: "N", en: "North", th: "ภาคเหนือ", se: "North", st: "เหนือ" }, { id: "NE", en: "Northeast", th: "ภาคตะวันออกเฉียงเหนือ", se: "Northeast", st: "อีสาน" },
  { id: "C", en: "Central / Bangkok", th: "ภาคกลาง / กรุงเทพฯ", se: "Central", st: "กลาง" }, { id: "E", en: "East", th: "ภาคตะวันออก", se: "East", st: "ตะวันออก" },
  { id: "W", en: "West", th: "ภาคตะวันตก", se: "West", st: "ตะวันตก" }, { id: "S", en: "South", th: "ภาคใต้", se: "South", st: "ใต้" },
];
// id, English, Thai, region, shipments on the board (hubs have more). Names are provinces: a SAMPLE list of service centres.
const HM_CENTRES = [
  ["CM", "Chiang Mai", "เชียงใหม่", "N", 12], ["CRI", "Chiang Rai", "เชียงราย", "N", 7], ["LP", "Lampang", "ลำปาง", "N", 7], ["LPN", "Lamphun", "ลำพูน", "N", 4],
  ["PHE", "Phrae", "แพร่", "N", 5], ["TK", "Tak", "ตาก", "N", 5], ["PSL", "Phitsanulok", "พิษณุโลก", "N", 7], ["NAN", "Nan", "น่าน", "N", 4],
  ["KKN", "Khon Kaen", "ขอนแก่น", "NE", 10], ["UDN", "Udon Thani", "อุดรธานี", "NE", 7], ["NMA", "Nakhon Ratchasima", "นครราชสีมา", "NE", 8], ["UBN", "Ubon Ratchathani", "อุบลราชธานี", "NE", 6],
  ["SKN", "Sakon Nakhon", "สกลนคร", "NE", 4], ["BRM", "Buri Ram", "บุรีรัมย์", "NE", 4],
  ["BKK", "Bangkok, Bang Na", "กรุงเทพฯ บางนา", "C", 14], ["PTH", "Pathum Thani", "ปทุมธานี", "C", 7], ["SPK", "Samut Prakan", "สมุทรปราการ", "C", 7], ["NPT", "Nakhon Pathom", "นครปฐม", "C", 5],
  ["AY", "Ayutthaya", "อยุธยา", "C", 7], ["NS", "Nakhon Sawan", "นครสวรรค์", "C", 6], ["SBR", "Saraburi", "สระบุรี", "C", 6], ["LBR", "Lopburi", "ลพบุรี", "C", 4],
  ["CBI", "Chonburi", "ชลบุรี", "E", 8], ["RYG", "Rayong", "ระยอง", "E", 7], ["CTI", "Chanthaburi", "จันทบุรี", "E", 4], ["PBR", "Prachinburi", "ปราจีนบุรี", "E", 4], ["CCO", "Chachoengsao", "ฉะเชิงเทรา", "E", 5],
  ["KRI", "Kanchanaburi", "กาญจนบุรี", "W", 5], ["RBR", "Ratchaburi", "ราชบุรี", "W", 6], ["PBI", "Phetchaburi", "เพชรบุรี", "W", 4], ["PKN", "Prachuap Khiri Khan", "ประจวบคีรีขันธ์", "W", 4],
  ["CPN", "Chumphon", "ชุมพร", "S", 4], ["SNI", "Surat Thani", "สุราษฎร์ธานี", "S", 8], ["NST", "Nakhon Si Thammarat", "นครศรีธรรมราช", "S", 7], ["KBI", "Krabi", "กระบี่", "S", 4],
  ["HKT", "Phuket", "ภูเก็ต", "S", 6], ["TRG", "Trang", "ตรัง", "S", 4], ["HDY", "Hat Yai", "หาดใหญ่", "S", 10], ["PTN", "Pattani", "ปัตตานี", "S", 4], ["YLA", "Yala", "ยะลา", "S", 4],
];
const HM_PREFIX = { [LN.TRANSPORT]: "FRT", [LN.COLD]: "CLD", [LN.MOVING]: "MOV", [LN.PARCEL]: "PCL" };
const HM_LINE_W = [[LN.TRANSPORT, 0.55], [LN.PARCEL, 0.22], [LN.COLD, 0.15], [LN.MOVING, 0.08]];
const HM_CUST = {
  [LN.TRANSPORT]: [["Lanna", "Isan", "Andaman", "Mekong", "Gulf", "Chao Phraya", "Doi Suthep", "Bangkok Metro", "Royal Orchid", "Nakorn"], ["Steel Works", "Rice Trading", "Packaging", "Auto Parts", "Plastics", "Electronics", "Building Supply", "Fertiliser", "Textiles", "Beverages", "Furniture", "Paper Mills"], " Co., Ltd."],
  [LN.COLD]: [["Frost", "Polar", "Arctic", "Chill", "Fresh Bay", "Cool Delta", "Blue Ice", "Evergreen"], ["Seafood Trading", "Fruit Exporters", "Dairy Co-op", "Meat Processing", "Vegetable Growers", "Bakery Supply"], " Co., Ltd."],
  [LN.MOVING]: [["Baan Suan", "Mae Ping", "Rim Nam", "Sunrise", "Greenfield", "Lotus Garden", "Kaew Ta"], ["Household", "Accounting Office", "Dental Clinic", "Law Office", "Design Studio", "Language School"], ""],
  [LN.PARCEL]: [["Naree", "Mali", "Siam Style", "Kanom", "Plearn", "Daow", "Ton Nam", "Fah Sai"], ["Fashion Online", "Online Shop", "Gadget Store", "Beauty Shop", "Craft Store", "Pet Shop"], ""],
};
const HM_CARGO = {
  [LN.TRANSPORT]: [["Packed food", "อาหารแปรรูป"], ["Ceramics", "เครื่องเคลือบ"], ["Furniture", "เฟอร์นิเจอร์"], ["Auto parts", "อะไหล่รถยนต์"], ["Building materials", "วัสดุก่อสร้าง"], ["Textiles", "สิ่งทอ"], ["Bottled drinks", "เครื่องดื่ม"], ["Paper rolls", "ม้วนกระดาษ"], ["Rice", "ข้าวสาร"], ["Plastic pellets", "เม็ดพลาสติก"]],
  [LN.COLD]: [["Chilled fruit", "ผลไม้แช่เย็น", 4], ["Frozen seafood", "อาหารทะเลแช่แข็ง", -18], ["Dairy", "ผลิตภัณฑ์นม", 4], ["Frozen meat", "เนื้อแช่แข็ง", -18], ["Fresh vegetables", "ผักสด", 6]],
};
const HM_CAUSE = [{ en: "heavy traffic near {p}", th: "การจราจรหนาแน่นใกล้{p}" }, { en: "heavy rain near {p}", th: "ฝนตกหนักใกล้{p}" }, { en: "roadworks near {p}", th: "ซ่อมถนนใกล้{p}" }];
const HM_INV_WHY = [{ en: "fuel surcharge not on the quote", th: "ค่าธรรมเนียมน้ำมันไม่อยู่ในใบเสนอราคา" }, { en: "waiting time charged", th: "ค่ารอคิวที่ไม่ได้ตกลงไว้" }, { en: "extra drop-off point", th: "จุดส่งเพิ่ม" }];

const HM = {
  C: [], ships: [], byNo: {}, r: null, clock: HM_NOW0, ticks: 0, paused: false, timer: 0, sel: "", seq: {},
  f: { health: "", line: "ALL", region: "ALL", hour: -1, q: "" }, feed: [], pulse: {},
  live: { busy: false, t0: 0, res: null, timer: 0 },
};
const hmRand = (seed) => () => { seed |= 0; seed = (seed + 0x6D2B79F5) | 0; let a = Math.imul(seed ^ (seed >>> 15), 1 | seed); a = (a + Math.imul(a ^ (a >>> 7), 61 | a)) ^ a; return ((a ^ (a >>> 14)) >>> 0) / 4294967296; };
const hmInt = (r, a, b) => a + Math.floor(r() * (b - a + 1));
const hmPick = (r, arr) => arr[Math.floor(r() * arr.length)];
const hmWPick = (r, list) => { let x = r(), a = 0; for (const [v, w] of list) { a += w; if (x < a) return v; } return list[list.length - 1][0]; };
const hmP = (en, th) => ({ en, th });
const hmPad = (n) => String(n).padStart(2, "0");
const hmT = (m) => { m = ((Math.round(m) % 1440) + 1440) % 1440; return `${hmPad(Math.floor(m / 60))}:${hmPad(m % 60)}`; };
const hmMin = (s) => { const m = /^(\d\d):(\d\d)$/.exec(s); return m ? +m[1] * 60 + +m[2] : 0; };
const hmFill = (s, o) => s.replace(/\{(\w+)\}/g, (_, k) => (k in o ? o[k] : "")); // values passed in are already escaped
const hmBucket = (s) => { const b = Math.floor((s.eta / 60 - 6) / 2); return b >= 0 && b <= 7 ? b : -1; };
const hmReg = (s) => HM.C[s.o].reg;
const hmRisk = (s) => s.health === "AMBER" || s.health === "RED";

/* ---------------- simulated data ---------------- */
function hmPlace(s, r) { const c = HM.C[hmPick(r, [s.o, s.d, s.o, s.d, Math.floor(r() * HM.C.length)])]; return hmP(c.en, c.th); }
function hmReason(code, s, r, sev) {
  const red = sev === "RED", pl = hmPlace(s, r), eta = hmT(s.eta), plan = hmT(s.plan), d = s.delay, now = hmT(HM.clock), dest = HM.C[s.d];
  switch (code) {
    case "E1": {
      const c = hmPick(r, HM_CAUSE), ce = c.en.replace("{p}", pl.en), ct = c.th.replace("{p}", pl.th);
      const hero = s.no === HM_HERO;
      return { code, src: hmP("GPS tracker + traffic feed", "เครื่อง GPS + ข้อมูลจราจร"),
        title: red ? hmP("ETA delay over threshold", "ETA ล่าช้าเกินเกณฑ์") : hmP("ETA delay approaching threshold", "ETA ล่าช้าใกล้เกินเกณฑ์"),
        detail: hero ? hmP(`Predicted ETA ${eta} against a plan of ${plan}: +${d} min (threshold 60 min). The ETA slipped at Nakhon Sawan (heavy traffic and roadworks). The customer was notified automatically.`, `ETA ที่คาด ${eta} เทียบแผน ${plan}: ช้า ${d} นาที (เกณฑ์ 60 นาที) ETA เลื่อนที่นครสวรรค์ (จราจรหนาแน่นและซ่อมถนน) ลูกค้าได้รับแจ้งอัตโนมัติแล้ว`)
          : hmP(`Predicted ETA ${eta} against a plan of ${plan}: +${d} min (threshold 60 min). Cause: ${ce}.`, `ETA ที่คาด ${eta} เทียบแผน ${plan}: ช้า ${d} นาที (เกณฑ์ 60 นาที) สาเหตุ: ${ct}`),
        act: red ? hmP("Notify the customer now and ask dispatch to look for a faster route.", "แจ้งลูกค้าทันที และให้ผู้จัดรถหาเส้นทางที่เร็วกว่า") : hmP("Watch the ETA and prepare a delay notice for the customer in case it passes 60 min.", "เฝ้าดู ETA และเตรียมแจ้งลูกค้าหากช้าเกิน 60 นาที") };
    }
    case "E2": {
      const pct = red ? 4 + r() * 5 : 1 + r() * 1.5, v = Math.max(50, Math.round((s.quote * pct) / 100 / 50) * 50), why = hmPick(r, HM_INV_WHY);
      return { code, src: hmP("Accounting system vs the LINE quote", "ระบบบัญชี เทียบกับใบเสนอราคาใน LINE"), title: hmP("Invoice differs from the quote", "ใบแจ้งหนี้ไม่ตรงกับใบเสนอราคา"),
        detail: hmP(`Invoice draft ${nf(s.quote + v)} THB differs from the quote ${nf(s.quote)} THB by ${nf(v)} THB (${why.en}). Held for review before it is sent.`, `ร่างใบแจ้งหนี้ ${nf(s.quote + v)} บาท ต่างจากใบเสนอราคา ${nf(s.quote)} บาท อยู่ ${nf(v)} บาท (${why.th}) กักไว้ตรวจสอบก่อนส่ง`),
        act: hmP("Keep the draft on hold and ask accounting to confirm the charge with the customer.", "กักร่างใบแจ้งหนี้ไว้ และให้ฝ่ายบัญชียืนยันค่าใช้จ่ายกับลูกค้า") };
    }
    case "E3":
      return { code, src: hmP("Driver app (proof of delivery)", "แอปคนขับ (หลักฐานส่งมอบ)"), title: hmP("Proof of delivery missing after delivery", "ยังไม่มีหลักฐานส่งมอบ (POD) หลังส่งสินค้า"),
        detail: hmP(`Delivered at ${eta}, but no signed POD has arrived as of ${now}.`, `ส่งสินค้าเมื่อ ${eta} แต่ยังไม่ได้รับ POD ที่ลงนาม ณ ${now}`),
        act: hmP("Call the driver to upload the photo and signature; if it is still missing in 1 h, escalate to the destination service centre.", "โทรหาคนขับให้อัปโหลดรูปและลายเซ็น หากยังไม่ได้ใน 1 ชั่วโมงให้ส่งต่อศูนย์บริการปลายทาง") };
    case "E4": {
      const lim = s.tempC, up = red ? 3 + Math.floor(r() * 4) : 1 + Math.floor(r() * 2), m = red ? hmInt(r, 25, 70) : hmInt(r, 6, 18);
      return { code, src: hmP("Cold-chain temperature sensor", "เซนเซอร์อุณหภูมิห่วงโซ่ความเย็น"), title: hmP("Cold-chain temperature excursion", "อุณหภูมิสินค้าผิดปกติ (ห่วงโซ่ความเย็น)"),
        detail: hmP(`Cargo temperature ${lim + up} C against a limit of ${lim} C for ${m} min.`, `อุณหภูมิสินค้า ${lim + up} องศา เกินเกณฑ์ ${lim} องศา นาน ${m} นาที`),
        act: hmP("Call the driver, check the reefer unit and move the cargo to the nearest cold store if it does not recover.", "โทรหาคนขับ ตรวจเครื่องทำความเย็น และย้ายสินค้าเข้าห้องเย็นที่ใกล้ที่สุดหากไม่ดีขึ้น") };
    }
    case "E5": {
      const mm = hmInt(r, 8, 35), h1 = HM.clock + hmInt(r, 20, 90);
      return { code, src: hmP("Weather feed (simulated)", "ข้อมูลพยากรณ์อากาศ (จำลอง)"), title: hmP("Weather risk on the route", "ความเสี่ยงสภาพอากาศบนเส้นทาง"),
        detail: hmP(`Forecast of ${mm} mm/h rain near ${pl.en} between ${hmT(h1)} and ${hmT(h1 + 120)}. The ETA may slip by about ${Math.max(10, d)} min.`, `พยากรณ์ฝน ${mm} มม./ชม. ใกล้${pl.th} ช่วง ${hmT(h1)}-${hmT(h1 + 120)} ETA อาจเลื่อนประมาณ ${Math.max(10, d)} นาที`),
        act: hmP("Warn the driver, consider a short hold at the next service centre, and check the forecast page for this route.", "แจ้งเตือนคนขับ พิจารณาพักที่ศูนย์ถัดไป และดูหน้าพยากรณ์ของเส้นทางนี้") };
    }
    case "E6": {
      const near = hmPlace(s, r), m = hmInt(r, 25, 110);
      return { code, src: hmP("TMS + driver report", "TMS + รายงานคนขับ"), title: hmP("Vehicle breakdown", "รถขัดข้อง"),
        detail: hmP(`The truck reported an engine fault near ${pl.en} and has been stopped for about ${m} min.`, `รถแจ้งเครื่องยนต์ขัดข้องใกล้${pl.th} และหยุดอยู่ประมาณ ${m} นาที`),
        act: hmP(`Send a replacement truck from the nearest service centre (${near.en}) and transfer the cargo.`, `ส่งรถทดแทนจากศูนย์ที่ใกล้ที่สุด (${near.th}) และย้ายสินค้า`) };
    }
    case "E7": {
      const m = hmInt(r, 15, 80);
      return { code, src: hmP("Driver app", "แอปคนขับ"), title: hmP("Consignee not available", "ผู้รับไม่อยู่"),
        detail: hmP(`The receiver at ${dest.en} did not answer in the delivery window; the truck has waited ${m} min.`, `ผู้รับที่ ${dest.th} ไม่รับสายในช่วงเวลาส่ง รถรอมาแล้ว ${m} นาที`),
        act: hmP("Call the receiver and agree a new window, or return the load to the destination service centre.", "โทรหาผู้รับเพื่อนัดเวลาใหม่ หรือนำสินค้ากลับไปที่ศูนย์บริการปลายทาง") };
    }
    default: { // E8
      const m = red ? hmInt(r, 45, 120) : hmInt(r, 12, 30);
      return { code: "E8", src: hmP("GPS tracker", "เครื่อง GPS"), title: hmP("GPS signal lost", "สัญญาณ GPS หาย"),
        detail: hmP(`No GPS ping for ${m} min (last seen near ${pl.en}) as of ${now}.`, `ไม่มีสัญญาณ GPS นาน ${m} นาที (ตำแหน่งล่าสุดใกล้${pl.th}) ณ ${now}`),
        act: hmP("Call the driver and check the tracker.", "โทรหาคนขับและตรวจเครื่องติดตาม") };
    }
  }
}
function hmPickCode(health, mode, cold, r) {
  if (mode === "P") return hmWPick(r, [["E3", 0.6], ["E2", 0.4]]);
  if (health === "AMBER") return hmWPick(r, cold ? [["E4", 0.3], ["E1", 0.35], ["E5", 0.2], ["E8", 0.15]] : [["E1", 0.5], ["E5", 0.28], ["E8", 0.12], ["E7", 0.1]]);
  return hmWPick(r, cold ? [["E4", 0.55], ["E1", 0.2], ["E6", 0.15], ["E8", 0.1]] : [["E1", 0.42], ["E6", 0.25], ["E7", 0.15], ["E8", 0.18]]);
}
function hmDelayFor(code, health, r) {
  if (health === "AMBER") return code === "E1" ? hmInt(r, 20, 59) : code === "E5" ? hmInt(r, 10, 35) : code === "E7" ? hmInt(r, 10, 40) : code === "E8" ? hmInt(r, 0, 15) : hmInt(r, 0, 10);
  return code === "E1" ? 61 + Math.floor(r() * r() * 180) : code === "E6" ? hmInt(r, 90, 200) : code === "E7" ? hmInt(r, 45, 90) : code === "E8" ? hmInt(r, 20, 60) : hmInt(r, 0, 20);
}
/* Set a shipment to a health state. o: init (first build, also sets the plan time), mode "T" in transit / "P" after delivery, code, delay, stage. */
function hmAssign(s, health, r, o = {}) {
  const now = HM.clock;
  s.health = health; s.reasons = [];
  if (health === "GREY") {
    s.stage = o.stage || (r() < 0.45 ? "BOOKED" : "DISPATCHED"); s.delay = 0;
    if (o.init) s.plan = hmInt(r, 14 * 60, 22 * 60 + 30);
    s.eta = s.plan; return;
  }
  if (health === "GREEN") {
    s.stage = "IN_TRANSIT"; s.delay = o.delay !== undefined ? o.delay : Math.floor(r() * r() * 16);
    if (o.init) s.plan = hmInt(r, now + 30, 21 * 60 + 30);
    s.eta = s.plan + s.delay; return;
  }
  if (health === "BLUE") {
    s.stage = o.stage || (o.init ? (r() < 0.5 ? "DELIVERED" : "BILLED") : s.stage === "BILLED" ? "BILLED" : "DELIVERED");
    if (o.init) { s.eta = hmInt(r, 7 * 60, now - 20); s.plan = s.eta + hmInt(r, -20, 30); } else if (o.deliver) s.eta = now;
    s.delay = Math.max(0, s.eta - s.plan); return;
  }
  const mode = o.mode || "T", code = o.code || hmPickCode(health, mode, s.line === LN.COLD && s.tempC !== undefined, r);
  if (mode === "P") {
    s.stage = code === "E3" ? "DELIVERED" : "BILLED";
    if (o.init) { s.eta = code === "E3" ? now - (health === "RED" ? hmInt(r, 125, 330) : hmInt(r, 15, 110)) : hmInt(r, 7 * 60, now - 130); s.plan = s.eta + hmInt(r, -10, 30); }
    s.delay = Math.max(0, s.eta - s.plan); s.reasons = [hmReason(code, s, r, health)]; return;
  }
  s.stage = "IN_TRANSIT"; s.delay = o.delay !== undefined ? o.delay : hmDelayFor(code, health, r);
  if (o.init) s.plan = Math.min(hmInt(r, now + 30, 21 * 60 + 30), 23 * 60 + 40 - s.delay);
  s.eta = s.plan + s.delay;
  s.reasons = [hmReason(code, s, r, health)];
  if (code === "E6") s.reasons.push(hmReason("E1", s, r, "RED"));
}
function hmIdentity(s, r) { // new shipment number, customer, destination and cargo (used when a shipment is first built and when a closed one is replaced by a new booking)
  const line = s.line, pre = HM_PREFIX[line] || "FRT", used = (HM.seq[pre] = HM.seq[pre] || {});
  let q; do q = hmInt(r, 100, 989); while (used[q]);
  used[q] = 1; s.seq = q; s.no = `${IDP}${pre}-261112-${String(q).padStart(4, "0")}`; s.bill = `261112${String(q).padStart(4, "0")}${String(hmInt(r, 10, 190)).padStart(3, "0")}`;
  const cu = HM_CUST[line]; s.cust = `${hmPick(r, cu[0])} ${hmPick(r, cu[1])}${cu[2]}`;
  const o = s.o, bk = HM.C.findIndex((c) => c.id === "BKK"), cm = HM.C.findIndex((c) => c.id === "CM");
  let d; do d = o === cm && r() < 0.75 ? bk : r() < 0.4 && o !== bk ? bk : Math.floor(r() * HM.C.length); while (d === o);
  s.d = d; s.quote = hmInt(r, 80, 600) * 100; delete s.tempC;
  if (line === LN.COLD) { const c = hmPick(r, HM_CARGO[LN.COLD]), n = hmInt(r, 2, 8); s.tempC = c[2]; s.cargo = hmP(`${c[0]}, ${n} pallets, ${c[2]} C`, `${c[1]} ${n} พาเลท ${c[2]} องศา`); }
  else if (line === LN.TRANSPORT) { const c = hmPick(r, HM_CARGO[LN.TRANSPORT]), n = hmInt(r, 4, 24); s.cargo = hmP(`${c[0]}, ${n} pallets`, `${c[1]} ${n} พาเลท`); }
  else if (line === LN.MOVING) { const n = hmInt(r, 2, 6); s.cargo = r() < 0.5 ? hmP(`Office relocation, ${n} rooms`, `ย้ายสำนักงาน ${n} ห้อง`) : hmP(`Home move, ${n} rooms`, `ย้ายบ้าน ${n} ห้อง`); }
  else { const n = hmInt(r, 60, 480); s.cargo = hmP(`${n} parcels, line-haul run`, `พัสดุ ${n} ชิ้น รอบสายหลัก`); }
}
function hmBuild() {
  if (HM.ships.length) return;
  const r = (HM.r = hmRand(HM_SEED)), idx = {};
  HM.C = HM_CENTRES.map(([id, en, th, reg, n], i) => { idx[id] = i; return { id, en, th, reg, n }; });
  const per = HM.C.map(() => 0);
  JOBS.forEach((j) => { // the 14 Control Tower jobs, same numbers, customers and status
    const o = idx[NODES[j.a].id], d = idx[NODES[j.b].id], pre = j.no.split("-")[1], used = (HM.seq[pre] = HM.seq[pre] || {}), q = +j.no.slice(-4);
    used[q] = 1;
    const s = { no: j.no, bill: j.bill, line: j.line, cust: j.cust, o, d, seq: q, quote: 18500, cargo: hmP(j.note.en, j.note.th), plate: j.plate, hero: !!j.hero, fixed: !!j.hero, towerSt: j.st, reasons: [] };
    const tm = /(-?\d+) C/.exec(j.note.en); if (tm) s.tempC = +tm[1];
    s.plan = hmMin(j.plan); s.eta = hmMin(j.eta); s.delay = j.delay;
    s.stage = j.st === "DELIVERED" ? "DELIVERED" : j.st === "BOOKED" ? "BOOKED" : j.st === "DISPATCHED" || j.st === "PACKING" ? "DISPATCHED" : "IN_TRANSIT";
    s.health = j.st === "DELIVERED" ? "BLUE" : s.stage === "BOOKED" || s.stage === "DISPATCHED" ? "GREY" : j.delay > 60 ? "RED" : j.delay >= 20 ? "AMBER" : "GREEN";
    if (s.health === "RED" || s.health === "AMBER") s.reasons = [hmReason("E1", s, r, s.health)];
    HM.ships.push(s); per[o]++;
  });
  HM.C.forEach((c, i) => {
    for (let k = per[i]; k < c.n; k++) {
      const s = { o: i, line: hmWPick(r, HM_LINE_W), reasons: [], towerSt: "" };
      hmIdentity(s, r);
      const h = hmWPick(r, [["GREY", 0.08], ["GREEN", 0.62], ["AMBER", 0.15], ["RED", 0.07], ["BLUE", 0.08]]);
      hmAssign(s, h, r, { init: true, mode: (h === "AMBER" || h === "RED") && r() < 0.12 ? "P" : "T" });
      HM.ships.push(s);
    }
  });
  HM.ships.forEach((s) => (HM.byNo[s.no] = s));
  HM.r = hmRand(HM_SEED + 1); // a second stream for the live simulation, so the starting picture never depends on how long the page was open
}

/* ---------------- live simulation (SIMULATED): every few seconds a few shipments change ---------------- */
function hmEvent(s, k, c, d) { HM.feed.unshift({ no: s.no, k, c: c || null, d: d === undefined ? "" : d, at: HM.clock }); HM.feed.length = Math.min(HM.feed.length, 6); }
function hmStep(s, r) { // returns true when the shipment changed
  const h = s.health, x = r(), post = s.stage === "DELIVERED" || s.stage === "BILLED", c0 = s.reasons[0] ? s.reasons[0].code : "";
  if (h === "GREY") {
    if (s.stage === "BOOKED") { s.stage = "DISPATCHED"; hmEvent(s, "disp"); } else { hmAssign(s, "GREEN", r); hmEvent(s, "depart"); }
    return true;
  }
  if ((h === "AMBER" || h === "RED") && post) { if (x < 0.5) { hmAssign(s, "BLUE", r); hmEvent(s, "fixed"); return true; } return false; }
  if (h === "GREEN") {
    if (x < 0.07) { hmAssign(s, "BLUE", r, { deliver: true }); hmEvent(s, "deliv"); }
    else if (x < 0.17) { hmAssign(s, "AMBER", r); hmEvent(s, "risk", s.reasons[0].title); }
    else if (x < 0.19) { hmAssign(s, "RED", r); hmEvent(s, "exc", s.reasons[0].title); }
    else if (x < 0.35) { s.delay = hmInt(r, 0, 14); s.eta = s.plan + s.delay; } // small wobble in the delay, no event
    else return false;
    return true;
  }
  if (h === "AMBER") {
    if (x < 0.35) {
      if (c0 === "E1") { const d = s.delay + hmInt(r, 15, 35); hmAssign(s, d > 60 ? "RED" : "AMBER", r, { code: "E1", delay: d }); hmEvent(s, d > 60 ? "exc" : "grow", d > 60 ? s.reasons[0].title : null, d); }
      else { hmAssign(s, "RED", r); hmEvent(s, "exc", s.reasons[0].title); }
    } else if (x < 0.75) { hmAssign(s, "GREEN", r); hmEvent(s, "clear"); }
    else if (c0 === "E1") { const d = Math.min(59, s.delay + hmInt(r, 3, 9)); hmAssign(s, "AMBER", r, { code: "E1", delay: d }); }
    else return false;
    return true;
  }
  if (h === "RED") {
    if (x < 0.4) { hmAssign(s, "GREEN", r); hmEvent(s, "clear"); }
    else if (x < 0.65) { hmAssign(s, "AMBER", r); hmEvent(s, "mit", s.reasons[0].title); }
    else if (x < 0.8 && c0 === "E1") { const d = s.delay + hmInt(r, 20, 40); hmAssign(s, "RED", r, { code: "E1", delay: d }); hmEvent(s, "grow", null, d); }
    else return false;
    return true;
  }
  // BLUE: delivered -> billed -> replaced by a new booking; now and then an after-delivery exception appears
  if (s.stage === "DELIVERED") {
    if (x < 0.5) { s.stage = "BILLED"; hmEvent(s, "bill"); return true; }
    if (x < 0.62 && s.eta >= HM.clock - 110) { hmAssign(s, "AMBER", r, { mode: "P", code: "E3" }); hmEvent(s, "exc", s.reasons[0].title); return true; }
    return false;
  }
  if (x < 0.6) { // replace the closed shipment by a new booking at the same centre
    delete HM.byNo[s.no]; hmIdentity(s, r); HM.byNo[s.no] = s;
    s.plan = HM.clock + hmInt(r, 60, 480); hmAssign(s, "GREY", r, { stage: "BOOKED" }); hmEvent(s, "book"); return true;
  }
  if (x < 0.7) { const sev = r() < 0.6 ? "AMBER" : "RED"; hmAssign(s, sev, r, { mode: "P", code: "E2" }); hmEvent(s, "exc", s.reasons[0].title); return true; }
  return false;
}
function hmTick() {
  if (S.view !== "heatmap" || !$("#hm-grid")) return hmStop();
  const r = HM.r, want = hmInt(r, 2, 4), touched = [];
  HM.clock += 1; HM.ticks++; HM.pulse = {};
  for (let g = 0; touched.length < want && g < 40; g++) {
    const s = HM.ships[Math.floor(r() * HM.ships.length)];
    if (s.fixed || HM.pulse[s.no]) continue;
    if (hmStep(s, r)) { HM.pulse[s.no] = 1; touched.push(s); }
  }
  hmRefresh(touched);
}
function hmStop() { clearInterval(HM.timer); HM.timer = 0; clearInterval(HM.live.timer); HM.live.timer = 0; }
function hmStart() { if (HM.timer || HM.paused) return; HM.timer = setInterval(hmTick, HM_TICK_MS); }

/* ---------------- filters ---------------- */
const hmFiltered = () => !!(HM.f.health || HM.f.line !== "ALL" || HM.f.region !== "ALL" || HM.f.hour >= 0 || HM.f.q);
function hmPass(s, skipHealth, skipHour) {
  const f = HM.f;
  if (!skipHealth && f.health && s.health !== f.health) return false;
  if (f.line !== "ALL" && s.line !== f.line) return false;
  if (f.region !== "ALL" && hmReg(s) !== f.region) return false;
  if (!skipHour && f.hour >= 0 && hmBucket(s) !== f.hour) return false;
  if (f.q) { const q = f.q.toLowerCase(); if (!s.no.toLowerCase().includes(q) && !s.cust.toLowerCase().includes(q)) return false; }
  return true;
}
const hmSev = (s) => HM_ORDER.indexOf(s.health);
const hmCmp = (a, b) => hmSev(a) - hmSev(b) || b.delay - a.delay || (a.no < b.no ? -1 : 1);
const hmShade = (s) => { const d = s.delay; return s.health === "GREEN" ? (d <= 5 ? 1 : d <= 10 ? 2 : 3) : s.health === "AMBER" ? (d <= 35 ? 1 : d <= 50 ? 2 : 3) : s.health === "RED" ? (d >= 150 ? 3 : d >= 90 ? 2 : d > 60 ? 1 : 2) : 1; };
const HM_MARK = { RED: "!", AMBER: "~", BLUE: "✓", GREY: "", GREEN: "" };
const hmStatus = (s) => `${t("hm_h_" + s.health)} · ${t("s_" + s.stage)}${s.delay > 0 && s.stage === "IN_TRANSIT" ? ` · +${nf(s.delay)} ${t("delay_min")}` : ""}`;

/* ---------------- view ---------------- */
function viewHeatmap() {
  hmBuild();
  const lines = ["ALL", ...Object.keys(LINES)].map((k) => `<button data-hmline="${k}" aria-pressed="${HM.f.line === k}">${k === "ALL" ? t("all") : esc(L(LINES[k]))}</button>`).join("");
  const regs = [`<option value="ALL">${t("hm_all_regions")}</option>`, ...HM_REG.map((g) => `<option value="${g.id}" ${HM.f.region === g.id ? "selected" : ""}>${esc(L(g))}</option>`)].join("");
  const lg = (h) => `<span class="hmlg"><i class="hmt h-${h} l1"></i>${t("hm_h_" + h)}</span>`;
  return `<section class="wrap view hm" id="hm-root"><h1 class="h1">${t("hm_title")}</h1><p class="lead">${t("hm_lead")}</p>
   <div class="hmbar"><div class="tabs3" id="hm-lines" role="group" aria-label="${escA(t("hm_f_line"))}">${lines}</div>
    <label class="small hmsel">${t("hm_f_region")} <select class="sel2" id="hm-region">${regs}</select></label>
    <input type="search" id="hm-q" value="${escA(HM.f.q)}" placeholder="${escA(t("hm_search"))}" aria-label="${escA(t("hm_search"))}" autocomplete="off" maxlength="40">
    <button class="btn ghost sm" id="hm-clear">${t("hm_clear")}</button>
    <span class="hmsim"><span class="simtag">${t("hm_sim")}</span><span class="small mut" id="hm-clock"></span><button class="btn sm" id="hm-pause"></button></span></div>
   <div class="hmkpis" id="hm-kpis"></div>
   <div class="hmtop"><div class="card">${bar("list", t("hm_sum"), t("hm_sample"))}<div class="pad"><div id="hm-sum"></div><p class="small mut" style="margin:10px 0 0">${t("hm_sum_note")}</p></div></div>
    <div class="card">${bar("check", t("hm_legend"), t("hm_sim_tag"))}<div class="pad hmleg"><div class="hmlgrow">${["RED", "AMBER", "GREEN", "GREY", "BLUE"].map(lg).join("")}</div>
      <div class="hmshades small mut"><span class="hmlg"><i class="hmt h-GREEN l1"></i><i class="hmt h-GREEN l2"></i><i class="hmt h-GREEN l3"></i></span><span class="hmlg"><i class="hmt h-AMBER l1"></i><i class="hmt h-AMBER l2"></i><i class="hmt h-AMBER l3"></i></span><span class="hmlg"><i class="hmt h-RED l1"></i><i class="hmt h-RED l2"></i><i class="hmt h-RED l3"></i></span> ${t("hm_lg_shade")}</div>
      <div class="small mut hmlgnote"><i class="hmt h-RED l1 hero"></i>${t("hm_lg_hero")} · ${t("hm_lg_sort")}</div>
      <div class="hmfeedh small"><b>${t("hm_feed")}</b> <span class="simtag">${t("hm_s_simulated")}</span></div><ul class="hmfeed" id="hm-feed" aria-live="off"></ul></div></div></div>
   <div class="card gap">${bar("flow", t("hm_grid"), t("hm_sample"))}<div class="hmnote small mut"><span id="hm-fstat"></span><span>${t("hm_note_sample")}</span></div><div id="hm-grid"></div></div>
   <div class="hmback" id="hm-back" hidden></div><aside class="hmdrawer" id="hm-drawer" role="dialog" aria-modal="false" aria-labelledby="hm-dt" hidden tabindex="-1"></aside><div class="hmtip" id="hm-tip" role="tooltip" hidden></div></section>`;
}
function hmTile(s) {
  const lab = `${s.no}, ${s.cust}, ${hmStatus(s)}`;
  return `<button class="hmt h-${s.health} l${hmShade(s)}${s.hero ? " hero" : ""}${HM.pulse[s.no] ? " pulse" : ""}" data-no="${escA(s.no)}" aria-label="${escA(lab)}"${HM.sel === s.no ? ' aria-current="true"' : ""}>${HM_MARK[s.health]}</button>`;
}
function hmRowHTML(c, ci) {
  const all = HM.ships.filter((s) => s.o === ci), list = all.filter((s) => hmPass(s)).sort(hmCmp);
  if (!list.length) return "";
  const reds = all.filter((s) => s.health === "RED").length, shown = hmFiltered() ? `${list.length}/${all.length}` : all.length;
  return `<div class="hmrow" data-c="${ci}"><div class="hmlab"><button class="hmcn" data-hmreg="${c.reg}" title="${escA(L(HM_REG.find((g) => g.id === c.reg)))}">${esc(L(c))}</button><span class="hmcnt" title="${escA(t("hm_cnt"))}">${shown}</span>${reds ? `<span class="hmrc" title="${escA(t("hm_h_RED"))}">${reds}</span>` : ""}</div><div class="hmtiles">${list.map(hmTile).join("")}</div></div>`;
}
function hmGridHTML() {
  let out = "";
  HM_REG.forEach((g) => {
    const rows = HM.C.map((c, ci) => (c.reg === g.id ? hmRowHTML(c, ci) : "")).join("");
    if (!rows) return;
    const cs = HM.C.filter((c) => c.reg === g.id).length;
    out += `<div class="hmreg"><b>${esc(L(g))}</b> <span class="small mut">${cs} ${t("hm_centres")} · <span class="simtag">${t("hm_sample")}</span></span></div>${rows}`;
  });
  return out || `<p class="pad mut">${t("hm_none")}</p>`;
}
function hmDrawGrid() {
  const g = $("#hm-grid"); if (!g) return;
  const a = document.activeElement, keep = a && a.dataset && a.dataset.no && g.contains(a) ? a.dataset.no : "";
  g.innerHTML = hmGridHTML();
  if (keep) { const el = g.querySelector(`[data-no="${CSS.escape(keep)}"]`); if (el) el.focus({ preventScroll: true }); }
  hmTipHide();
}
function hmRefreshRows(list) { // only the rows that changed; focus on a tile in such a row is kept
  const cis = [...new Set(list.map((s) => s.o))], a = document.activeElement, keep = a && a.dataset && a.dataset.no ? a.dataset.no : "";
  for (const ci of cis) {
    const row = $(`.hmrow[data-c="${ci}"]`), html = hmRowHTML(HM.C[ci], ci);
    if (!row || !html) return false;
    const tmp = document.createElement("div"); tmp.innerHTML = html; row.replaceWith(tmp.firstElementChild);
  }
  if (keep) { const el = $(`#hm-grid [data-no="${CSS.escape(keep)}"]`); if (el) el.focus({ preventScroll: true }); }
  return true;
}
function hmKpis() {
  const base = HM.ships.filter((s) => hmPass(s, true)), cnt = (h) => base.filter((s) => s.health === h).length;
  const k = (h, n, label) => `<button class="hmk h-${h || "ALL"}" data-hmk="${h}" aria-pressed="${HM.f.health === h}"><span class="n">${nf(n)}</span><span class="l">${label}</span></button>`;
  $("#hm-kpis").innerHTML = k("", base.length, t("hm_all")) + ["GREY", "GREEN", "AMBER", "RED", "BLUE"].map((h) => k(h, cnt(h), t("hm_h_" + h))).join("");
}
function hmSummary() {
  const el = $("#hm-sum"); if (!el) return;
  const head = `<div class="hmsh"></div>${[0, 1, 2, 3, 4, 5, 6, 7].map((b) => `<div class="hmsh" title="${hmT((6 + b * 2) * 60)}-${hmT((8 + b * 2) * 60)}">${hmPad(6 + b * 2)}</div>`).join("")}`;
  const base = HM.ships.filter((s) => hmBucket(s) >= 0 && (HM.f.line === "ALL" || s.line === HM.f.line));
  const rows = HM_REG.map((g) => {
    const cells = [0, 1, 2, 3, 4, 5, 6, 7].map((b) => {
      const list = base.filter((s) => hmReg(s) === g.id && hmBucket(s) === b), n = list.length, k = list.filter(hmRisk).length, p = n ? k / n : 0, on = HM.f.region === g.id && HM.f.hour === b;
      const label = hmFill(t("hm_sum_cell"), { r: esc(L(g)), h: `${hmT((6 + b * 2) * 60)}-${hmT((8 + b * 2) * 60)}`, k: k, n: n, p: Math.round(p * 100) });
      if (!n) return `<span class="hmsc none" aria-label="${escA(label)}">-</span>`;
      const a = (0.1 + Math.min(1, p / 0.5) * 0.85).toFixed(2);
      return `<button class="hmsc" data-hmcell="${g.id}|${b}" aria-pressed="${on}" aria-label="${escA(label)}" title="${escA(`${k}/${n}`)}" style="background:${k ? `rgba(var(--red-rgb),${a})` : "#e4f2ea"};color:${k && a > 0.5 ? "#fff" : "var(--ink)"}">${Math.round(p * 100)}%</button>`;
    }).join("");
    return `<div class="hmsr">${esc(L({ en: g.se, th: g.st }))}</div>${cells}`;
  }).join("");
  el.innerHTML = `<div class="hmsum" role="group" aria-label="${escA(t("hm_sum"))}">${head}${rows}</div>`;
}
function hmFeed() {
  const el = $("#hm-feed"); if (!el) return;
  el.innerHTML = HM.feed.length ? HM.feed.map((e) => {
    const txt = hmFill(t("hm_ev_" + e.k), { d: nf(e.d || 0), c: e.c ? esc(L(e.c)) : "" });
    return `<li><button data-no="${escA(e.no)}"><span class="mono">${hmT(e.at)}</span> <b>${esc(e.no.slice(IDP.length))}</b> ${txt}</button></li>`;
  }).join("") : `<li class="small mut">${t("hm_feed_none")}</li>`;
}
function hmControls() {
  const p = $("#hm-pause"); if (p) { p.innerHTML = (HM.paused ? ico("play") + t("hm_resume") : ico("pause") + t("pause")); p.setAttribute("aria-pressed", HM.paused); }
  const c = $("#hm-clock"); if (c) c.textContent = `${t("hm_clock")} ${hmT(HM.clock)}${HM.paused ? " · " + t("hm_paused") : ""}`;
  const x = $("#hm-clear"); if (x) x.hidden = !hmFiltered();
  $$("[data-hmline]").forEach((b) => b.setAttribute("aria-pressed", HM.f.line === b.dataset.hmline));
  const rs = $("#hm-region"); if (rs) rs.value = HM.f.region;
  const fs = $("#hm-fstat"); if (fs) { const bits = []; if (HM.f.health) bits.push(t("hm_h_" + HM.f.health)); if (HM.f.region !== "ALL") bits.push(L(HM_REG.find((g) => g.id === HM.f.region))); if (HM.f.hour >= 0) bits.push(`${hmT((6 + HM.f.hour * 2) * 60)}-${hmT((8 + HM.f.hour * 2) * 60)}`); if (HM.f.q) bits.push(`"${HM.f.q}"`); fs.textContent = bits.length ? `${t("hm_filter")}: ${bits.join(" · ")} · ` : ""; }
}
function hmDrawAll() { hmControls(); hmKpis(); hmSummary(); hmFeed(); hmDrawGrid(); }
function hmRefresh(touched) { // after a simulation tick
  hmControls(); hmKpis(); hmSummary(); hmFeed();
  if (hmFiltered() || !hmRefreshRows(touched)) hmDrawGrid();
  if (HM.sel && touched.some((s) => s.no === HM.sel)) hmDrawer(true);
}

/* ---------------- hover tooltip ---------------- */
function hmTipShow(btn) {
  const s = HM.byNo[btn.dataset.no], tip = $("#hm-tip"); if (!s || !tip) return;
  tip.innerHTML = `<b>${esc(s.no)}</b><br>${esc(s.cust)}<br><span>${esc(hmStatus(s))}</span>`; tip.hidden = false;
  const b = btn.getBoundingClientRect(), w = tip.offsetWidth, h = tip.offsetHeight;
  tip.style.left = Math.max(8, Math.min(window.innerWidth - w - 8, b.left + b.width / 2 - w / 2)) + "px";
  tip.style.top = (b.top - h - 8 < 8 ? b.bottom + 8 : b.top - h - 8) + "px";
}
function hmTipHide() { const tip = $("#hm-tip"); if (tip) tip.hidden = true; }

/* ---------------- detail drawer ---------------- */
/* Small pieces shared with the Shipment detail screen (shipment.js). */
function hmShipment(no) { hmBuild(); const s = HM.byNo[no]; return s ? { s, o: HM.C[s.o], d: HM.C[s.d] } : null; } // lookup, so no other file duplicates the dataset
function hmStagesHTML(s) {
  const idx = STAGES.indexOf(s.stage);
  return `<div class="prog hmprog" role="img" aria-label="${escA(t("hm_d_stage") + ": " + t("s_" + s.stage))}">${STAGES.map((st, i) => `<div class="pt ${i <= idx ? "dn" : ""} ${i === idx ? "now" : ""}"><i></i>${t("s_" + st)}</div>`).join("")}</div>`;
}
function hmReasonsHTML(s) {
  return s.reasons.length ? `<ul class="hmrs">${s.reasons.map((rs) => `<li class="h-${s.health}"><div class="hmrh"><b>${esc(rs.code)}</b> ${esc(L(rs.title))}</div><p>${esc(L(rs.detail))}</p>
     <div class="small"><span class="mut">${t("hm_d_src")}:</span> ${esc(L(rs.src))}</div><div class="small"><span class="mut">${t("hm_d_act")}:</span> ${esc(L(rs.act))}</div></li>`).join("")}</ul>` : `<p class="small hmnr">${t("hm_nr_" + s.health)}</p>`;
}
function hmDrawerHTML(s) {
  const o = HM.C[s.o], d = HM.C[s.d], ln = LINES[s.line], hero = s.no === HM_HERO;
  const late = s.delay > 0 && s.stage === "IN_TRANSIT";
  const reasons = hmReasonsHTML(s);
  const corridor = s.line === LN.TRANSPORT && o.id === "CM" && d.id === "BKK";
  const hrefFc = "?view=forecast" + (S.lang === "th" ? "&lang=th" : "");
  const acts = `<button class="btn" data-shipment="${escA(s.no)}" data-from="heatmap">${ico("route")}${t("sd_open")}</button>` + (hero ? `<button class="btn blue sm" data-hmrec="1">${ico("doc")}${t("hm_open_rec")}</button>` : "") + (corridor ? `<a class="btn ghost sm" href="${hrefFc}">${ico("route")}${t("hm_fc_link")}</a>` : "");
  return `<div class="bar">${ico("truck")}<span id="hm-dt">${esc(s.no)}</span><button class="hmx" id="hm-close" aria-label="${escA(t("hm_close"))}">&times;</button></div>
   <div class="hmdbody"><div class="hmdtop"><span class="hmbadge h-${s.health}">${t("hm_h_" + s.health)}</span><span class="simtag">${t("hm_sim_all")}</span>${hero ? ` <span class="chip brand">${t("lg_hero")}</span>` : ""}</div>
    <dl class="kv hmkv"><dt>${t("hm_d_cust")}</dt><dd>${esc(s.cust)}</dd><dt>${t("hm_d_line")}</dt><dd><span class="sdot" style="background:${ln.color}"></span>${esc(L(ln))}</dd>
     <dt>${t("hm_d_route")}</dt><dd>${esc(L(o))} → ${esc(L(d))}</dd><dt>${t("hm_d_cargo")}</dt><dd>${esc(L(s.cargo))}</dd>${s.plate ? `<dt>${t("vehicle")}</dt><dd>${esc(s.plate)}</dd>` : ""}<dt>${t("bill")}</dt><dd>${esc(s.bill)}</dd></dl>
    ${hmStagesHTML(s)}
    <div class="hmeta"><div><div class="small mut">${t("hm_d_plan")}</div><div class="hmbig">${hmT(s.plan)}</div></div><div><div class="small mut">${t("hm_d_pred")}</div><div class="hmbig${late ? " late" : ""}">${hmT(s.eta)}</div></div>
     <div><div class="small mut">${t("hm_d_delay")}</div><div class="hmbig${late ? " late" : ""}">${late ? "+" + nf(s.delay) + " <small>" + t("fc_min") + "</small>" : "-"}</div></div></div>
    <h3 class="hmh">${t("hm_d_reasons")} <span class="simtag">${t("hm_s_simulated")}</span></h3>${reasons}
    ${hero ? `<h3 class="hmh">${t("hm_live_head")}</h3><div class="hmlive"><button class="btn sm" id="hm-live-go">${ico("play")}${t("hm_live_btn")}</button><div id="hm-live"></div></div>` : ""}
    <div class="hmacts">${acts}</div>
    <p class="small mut hmfoot">${hero ? t("hm_d_foot_hero") : t("hm_d_foot")}</p></div>`;
}
function hmDrawer(keepScroll) {
  const el = $("#hm-drawer"), s = HM.byNo[HM.sel]; if (!el || !s) return;
  const sc = keepScroll ? el.querySelector(".hmdbody") : null, top = sc ? sc.scrollTop : 0, a = document.activeElement, fid = keepScroll && a && el.contains(a) ? a.id : "";
  el.innerHTML = hmDrawerHTML(s); el.hidden = false; const bk = $("#hm-back"); if (bk) bk.hidden = false;
  if (s.no === HM_HERO) hmLiveDraw();
  if (keepScroll) { const nb = el.querySelector(".hmdbody"); if (nb) nb.scrollTop = top; if (fid && $("#" + fid)) $("#" + fid).focus({ preventScroll: true }); }
}
function hmOpen(no) {
  if (!HM.byNo[no]) return;
  const prev = $('.hmt[aria-current="true"]'); if (prev) prev.removeAttribute("aria-current");
  HM.sel = no; const tile = $(`#hm-grid [data-no="${CSS.escape(no)}"]`); if (tile) tile.setAttribute("aria-current", "true");
  hmDrawer(false); const c = $("#hm-close"); if (c) c.focus({ preventScroll: true });
}
function hmClose() {
  const no = HM.sel; if (!no) return; HM.sel = "";
  const el = $("#hm-drawer"), bk = $("#hm-back"); if (el) el.hidden = true; if (bk) bk.hidden = true;
  const tile = $(`#hm-grid [data-no="${CSS.escape(no)}"]`); if (tile) { tile.removeAttribute("aria-current"); tile.focus({ preventScroll: true }); }
}

/* ---------------- hero only: the one real Boomi call on this page ---------------- */
function hmLiveHTML() {
  const v = HM.live;
  if (v.busy) return `<div class="trkwait" role="status"><span class="trkbar"><i></i></span><span>${t("hm_live_wait")} <b id="hm-lsec">${Math.floor((Date.now() - v.t0) / 1000)}</b> ${t("trk_sec")}</span></div>`;
  if (!v.res) return `<p class="small mut" style="margin:8px 0 0">${t("hm_live_hint")}</p>`;
  const r = v.res;
  if (!r.ok) return `<div class="trkbadge sim">${hmFill(t("hm_live_fail"), { r: esc(r.why) })}</div>`;
  const ex = r.ex.length ? `<ul class="exc">${r.ex.map((e) => `<li><b>${EXKEY[e.rule] ? esc(t(EXKEY[e.rule])) : esc(e.rule)}</b><span>${esc(e.detail)}</span></li>`).join("")}</ul>` : `<ul class="exc"><li class="none"><b>OK</b><span>${t("hm_live_none")}</span></li></ul>`;
  return `<div class="trkbadge live"><i></i>${t("hm_live_ok")} - ${nf(Math.round(r.ms))} ms - ${t("trk_ws")}</div>${ex}`;
}
function hmLiveDraw() {
  const el = $("#hm-live"); if (el) el.innerHTML = hmLiveHTML();
  const b = $("#hm-live-go"); if (b) b.disabled = HM.live.busy;
}
async function hmCheckLive() {
  const v = HM.live; if (v.busy) return;
  v.busy = true; v.t0 = Date.now(); v.res = null; hmLiveDraw();
  clearInterval(v.timer); v.timer = setInterval(() => { const el = $("#hm-lsec"); if (el) el.textContent = Math.floor((Date.now() - v.t0) / 1000); }, 500);
  const ac = new AbortController(), to = setTimeout(() => ac.abort(), HM_LIVE_TIMEOUT_MS);
  let res;
  try {
    const r = await fetch("/api/boomi/run", { method: "POST", headers: { "Content-Type": "application/json", "X-Demo-Run": "1" }, body: JSON.stringify({ stage: "IN_TRANSIT", jobNo: HM_HERO, fast: true }), signal: ac.signal });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(j.error || "HTTP " + r.status);
    if (!shapeOK(j)) throw new Error(t("trk_r_shape"));
    if (j.mode === "live") res = { ok: true, ms: Number(j.durationMs) || 0, ex: j.jobPackage.audit.exceptions.slice(0, 10).map((e) => ({ rule: String((e && e.rule) || "").slice(0, 80), detail: String((e && e.detail) || "").slice(0, 300) })) };
    else res = { ok: false, why: String(j.liveError || t("trk_r_conf")).slice(0, 120) };
  } catch (err) {
    res = { ok: false, why: (err && err.name === "AbortError" ? t("trk_r_timeout") : err instanceof TypeError ? t("trk_r_net") : String(err && err.message ? err.message : t("trk_r_net"))).slice(0, 120) };
  } finally { clearTimeout(to); clearInterval(v.timer); v.timer = 0; v.busy = false; }
  v.res = res; if (S.view === "heatmap" || S.view === "shipment") hmLiveDraw(); // the Shipment detail screen shows the same hero block
}

/* ---------------- events ---------------- */
function bindHeatmap() {
  hmBuild(); const root = $("#hm-root");
  hmDrawAll(); if (HM.sel) hmDrawer(false);
  root.onclick = (e) => {
    const g = (sel) => e.target.closest(sel); let x;
    if ((x = g("[data-no]"))) return hmOpen(x.dataset.no);
    if (g("#hm-close") || g("#hm-back")) return hmClose();
    if (g("#hm-live-go")) return hmCheckLive();
    if (g("[data-hmrec]")) { S.stage = "IN_TRANSIT"; return go("record"); }
    if ((x = g("[data-hmk]"))) { HM.f.health = HM.f.health === x.dataset.hmk ? "" : x.dataset.hmk; return hmDrawAll(); }
    if ((x = g("[data-hmline]"))) { HM.f.line = x.dataset.hmline; return hmDrawAll(); }
    if ((x = g("[data-hmcell]"))) { const [rg, h] = x.dataset.hmcell.split("|"); const same = HM.f.region === rg && HM.f.hour === +h; HM.f.region = same ? "ALL" : rg; HM.f.hour = same ? -1 : +h; return hmDrawAll(); }
    if ((x = g("[data-hmreg]"))) { HM.f.region = HM.f.region === x.dataset.hmreg ? "ALL" : x.dataset.hmreg; if (HM.f.region === "ALL") HM.f.hour = -1; return hmDrawAll(); }
    if (g("#hm-clear")) { HM.f = { health: "", line: "ALL", region: "ALL", hour: -1, q: "" }; const q = $("#hm-q"); if (q) q.value = ""; return hmDrawAll(); }
    if (g("#hm-pause")) { HM.paused = !HM.paused; if (HM.paused) { clearInterval(HM.timer); HM.timer = 0; } else hmStart(); return hmControls(); }
  };
  $("#hm-region").onchange = (e) => { HM.f.region = e.target.value; if (HM.f.region === "ALL") HM.f.hour = -1; hmDrawAll(); };
  $("#hm-q").oninput = (e) => { HM.f.q = e.target.value.trim().slice(0, 40); hmControls(); hmKpis(); hmDrawGrid(); };
  const grid = $("#hm-grid");
  grid.onmouseover = (e) => { const b = e.target.closest(".hmt"); if (b) hmTipShow(b); };
  grid.onmouseout = (e) => { if (e.target.closest(".hmt")) hmTipHide(); };
  grid.onfocusin = (e) => { const b = e.target.closest(".hmt"); if (b) hmTipShow(b); };
  grid.onfocusout = hmTipHide;
  hmStart();
}
document.addEventListener("keydown", (e) => { if (e.key === "Escape" && S.view === "heatmap" && HM.sel) hmClose(); });
