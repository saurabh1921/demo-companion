/* Shipment detail screen (?view=shipment&no=<shipment no>[&from=heatmap|tower|record]). Loaded after heatmap.js, before app.js; uses helpers from
   app.js (t, L, S, esc, escA, hhmm, nf, ico, bar, go, $, $$, sleep), forecast.js (bkkStr, fill, fmtDur, lit, dshort, wxIco, stacked, fcDelay, pshort, stLabel,
   BKK_MS) and heatmap.js (hmShipment, hmStagesHTML, hmReasonsHTML, hmCheckLive, hmLiveDraw, hmT, HM, HM_HERO) only at call time.

   Real vs simulated, in one place:
   - The shipment itself (customer, cargo, stage, health, reasons, plan/ETA) comes from the heatmap dataset: SIMULATED sample data.
   - Corridor shipments (Transport line, Chiang Mai -> Bangkok, stage DISPATCHED or IN_TRANSIT): ONE real call per open (plus Refresh),
     POST /api/boomi/forecast {departAt: now (Bangkok), scenario: NONE, fromSeq: current segment}. Weather = LIVE (Open-Meteo via Boomi), traffic = SIMULATED (Boomi).
     If Boomi is unavailable, or its answer lacks the matching fromSeq (older deployment), a client-side SIMULATED forecast is drawn, with the reason shown.
   - Every other shipment: a plausible SIMULATED route, traffic and weather generated here (no Boomi call). Delivered/billed: completed route, actual vs plan.
   - The hero's "Check live in Boomi" is the same real Track call as in the heatmap drawer (hmCheckLive).
   Truck position (all SIMULATED): the 13 non-hero demo jobs use `pos` (corridor node units, see SD_NODE_KM); the rest is placed from the predicted ETA. */
"use strict";
// Chiang Mai -> Bangkok forecast route, from docs/forecast-design.md (id, name, road, km, free-flow km/h, midpoint lat/lon, terrain factor)
const SD_CORR = [
  { seq: 1, id: "CNX-LPG", name: "Chiang Mai - Lampang", road: "Hwy 11", km: 95, ff: 65, lat: 18.55, lon: 99.24, terr: 1.15 },
  { seq: 2, id: "LPG-DCH", name: "Lampang - Den Chai", road: "Hwy 11", km: 85, ff: 70, lat: 18.13, lon: 99.77, terr: 1.10 },
  { seq: 3, id: "DCH-PLK", name: "Den Chai - Phitsanulok", road: "Hwy 11", km: 150, ff: 80, lat: 17.40, lon: 100.15, terr: 1 },
  { seq: 4, id: "PLK-NSN", name: "Phitsanulok - Nakhon Sawan", road: "Hwy 117", km: 135, ff: 85, lat: 16.26, lon: 100.19, terr: 1 },
  { seq: 5, id: "NSN-AYA", name: "Nakhon Sawan - Ayutthaya", road: "Hwy 32", km: 150, ff: 85, lat: 15.02, lon: 100.35, terr: 1 },
  { seq: 6, id: "AYA-BNA", name: "Ayutthaya - Bang Na", road: "Hwy 1, Ring Rd 9", km: 80, ff: 55, lat: 14.01, lon: 100.58, terr: 1 },
];
/* Control Tower map nodes 0..5 (Chiang Mai, Lampang, Tak, Nakhon Sawan, Ayutthaya, Bangkok) -> km along the 695 km forecast route. Chiang Mai 0, Lampang 95 and
   Nakhon Sawan 465 are exact segment boundaries; Ayutthaya 615 and Bang Na 695 too; the map's "Tak" node is a stylised stop between Lampang and Nakhon Sawan, put at
   km 255 (middle of Den Chai - Phitsanulok). A job's `pos` is linearly interpolated between these. The hero (pos 3.12) lands at km 483: just past Nakhon Sawan. */
const SD_NODE_KM = [0, 95, 255, 465, 615, 695];
const SD_SLA = 690, SD_TIMEOUT_MS = 30000;
const SD_PROV = [{ id: "ecmwf_ifs025", name: "ECMWF IFS" }, { id: "gfs_seamless", name: "NOAA GFS" }, { id: "icon_seamless", name: "DWD ICON" }];
const SD_ROADS = ["Hwy 1", "Hwy 2", "Hwy 4", "Hwy 11", "Hwy 24", "Hwy 32", "Hwy 35", "Hwy 41", "Hwy 304", "Hwy 331"]; // invented assignment, sample road names
const SD_VEH = { [LN.TRANSPORT]: { en: "6-wheel truck", th: "รถ 6 ล้อ" }, [LN.COLD]: { en: "Reefer truck", th: "รถห้องเย็น" }, [LN.MOVING]: { en: "Moving truck", th: "รถขนย้าย" }, [LN.PARCEL]: { en: "Line-haul trailer", th: "รถเทรเลอร์สายหลัก" } };
// approximate lat, lon of the 40 sample service centres: only used to make simulated route lengths plausible
const SD_XY = {
  CM: [18.8, 98.98], CRI: [19.9, 99.8], LP: [18.3, 99.5], LPN: [18.6, 99.0], PHE: [18.1, 100.15], TK: [16.9, 99.1], PSL: [16.8, 100.26], NAN: [18.8, 100.8],
  KKN: [16.4, 102.8], UDN: [17.4, 102.8], NMA: [14.97, 102.1], UBN: [15.2, 104.85], SKN: [17.15, 104.15], BRM: [15.0, 103.1],
  BKK: [13.67, 100.6], PTH: [14.02, 100.53], SPK: [13.6, 100.6], NPT: [13.8, 100.05], AY: [14.35, 100.57], NS: [15.7, 100.13], SBR: [14.5, 100.9], LBR: [14.8, 100.65],
  CBI: [13.36, 100.98], RYG: [12.7, 101.28], CTI: [12.6, 102.1], PBR: [14.05, 101.4], CCO: [13.7, 101.07], KRI: [14.0, 99.5], RBR: [13.5, 99.8], PBI: [13.1, 99.95], PKN: [11.8, 99.8],
  CPN: [10.5, 99.2], SNI: [9.14, 99.33], NST: [8.43, 99.96], KBI: [8.06, 98.9], HKT: [7.9, 98.4], TRG: [7.55, 99.6], HDY: [7.0, 100.47], PTN: [6.87, 101.25], YLA: [6.54, 101.28],
};
const SD = { busy: false, t0: 0, timer: 0, ac: null, res: {}, err: "", ctx: null }; // res: last forecast result per shipment no, kept while the screen is open (and across a language switch)

/* ---------------- small helpers ---------------- */
const sdHash = (s) => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; };
const sdClamp = (x, a, b) => Math.max(a, Math.min(b, x));
const sdIso = (ms) => bkkStr(ms) + "+07:00";
const sdHour = (ms) => new Date(ms + BKK_MS).getUTCHours();
const sdStart = () => Math.ceil(Date.now() / 6e4) * 6e4; // next full minute: always inside the "now to +48 h" window the Boomi service accepts
const sdLevel = (f) => (f < 1.1 ? "FREE" : f < 1.35 ? "SLOW" : "HEAVY");
const sdFw = (mm, code) => { // weather factor, as in docs/forecast-design.md (null = missing = 1.00)
  if (mm === null || mm === undefined) return 1;
  let f = mm < 0.5 ? 1 : mm < 2 ? 1.08 : mm < 5 ? 1.18 : 1.3;
  if (code >= 95) f = Math.max(f, 1.35); if (code === 45 || code === 48) f = Math.max(f, 1.15);
  return f;
};
const sdWRisk = (f) => (f >= 1.18 ? "HIGH" : f >= 1.08 ? "MEDIUM" : "LOW");
const sdSegName = (g) => (S.lang === "th" && (g.th || SEG_TH[g.id])) || g.name;
const sdPlate = (s) => s.plate || `${70 + (sdHash(s.no) % 8)}-${1000 + (sdHash(s.no + "p") % 9000)} ${HM.C[s.o].id.slice(0, 2)}`;
const sdVeh = (s) => L(SD_VEH[s.line] || SD_VEH[LN.TRANSPORT]);
const sdCorrKm = (u) => { u = sdClamp(u, 0, 5); const i = Math.min(4, Math.floor(u)); return SD_NODE_KM[i] + (SD_NODE_KM[i + 1] - SD_NODE_KM[i]) * (u - i); };
const sdPromise = (km) => Math.round((km / 70) * 60 + 30 * Math.floor(((km / 70) * 60) / 240) + 35); // sample promise for an invented route (the corridor uses the documented 690)

/* ---------------- routes ---------------- */
function sdCorridorRoute() {
  let acc = 0;
  const segs = SD_CORR.map((g) => { const x = { ...g, th: SEG_TH[g.id], start: acc, end: acc + g.km }; acc += g.km; return x; });
  return { segs, totalKm: acc, promise: SD_SLA };
}
const sdDist = (a, b) => { // great-circle km
  const r = Math.PI / 180, dLat = (b[0] - a[0]) * r, dLon = (b[1] - a[1]) * r, x = Math.sin(dLat / 2) ** 2 + Math.cos(a[0] * r) * Math.cos(b[0] * r) * Math.sin(dLon / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(x));
};
function sdBuildRoute(s, o, d) { // SIMULATED route origin -> destination: 3-5 segments, intermediate stops taken from centres that lie near the straight line
  const A = SD_XY[o.id] || [13.7, 100.5], B = SD_XY[d.id] || [13.7, 100.5];
  const total = Math.max(60, Math.round(sdDist(A, B) * 1.3)), n = sdClamp(Math.round(total / 170), 3, 5);
  const kx = Math.cos((((A[0] + B[0]) / 2) * Math.PI) / 180), vx = (B[1] - A[1]) * kx, vy = B[0] - A[0], len2 = vx * vx + vy * vy || 1, cand = [];
  HM.C.forEach((c) => {
    const P = SD_XY[c.id]; if (!P || c.id === o.id || c.id === d.id) return;
    const px = (P[1] - A[1]) * kx, py = P[0] - A[0], tt = (px * vx + py * vy) / len2, perp = (Math.abs(px * vy - py * vx) / Math.sqrt(len2)) * 111;
    if (tt > 0.1 && tt < 0.9 && perp < Math.max(25, total * 0.12)) cand.push({ c, tt });
  });
  const nodes = [{ en: o.en, th: o.th, t: 0 }], used = new Set();
  for (let k = 1; k < n; k++) {
    const target = k / n; let best = null;
    cand.forEach((x) => { const dd = Math.abs(x.tt - target); if (!used.has(x.c.id) && dd < 0.5 / n && (!best || dd < best.dd)) best = { x, dd }; });
    if (best && best.x.tt > nodes[nodes.length - 1].t + 0.06) { used.add(best.x.c.id); nodes.push({ en: best.x.c.en, th: best.x.c.th, t: best.x.tt }); }
    else { const km = Math.round(target * total); nodes.push({ en: `km ${km}`, th: `กม. ${km}`, t: target }); }
  }
  nodes.push({ en: d.en, th: d.th, t: 1 });
  const cum = nodes.map((x) => Math.round(x.t * total)), segs = [];
  for (let i = 0; i < nodes.length - 1; i++) {
    const h = sdHash(s.no + "|" + i);
    segs.push({ seq: i + 1, id: "S" + (i + 1), name: `${nodes[i].en} - ${nodes[i + 1].en}`, th: `${nodes[i].th} - ${nodes[i + 1].th}`, road: SD_ROADS[h % SD_ROADS.length], km: Math.max(8, cum[i + 1] - cum[i]), ff: [62, 68, 74, 80][(h >>> 4) % 4], terr: h % 5 === 0 ? 1.1 : 1, start: 0, end: 0 });
  }
  let acc = 0; segs.forEach((g) => { g.start = acc; acc += g.km; g.end = acc; });
  return { segs, totalKm: acc, promise: sdPromise(acc) };
}

/* ---------------- context for one shipment ---------------- */
function sdContext(no) {
  const h = hmShipment(no); if (!h) return null;
  const s = h.s, o = h.o, d = h.d, job = JOBS.find((j) => j.no === no) || null;
  const post = s.stage === "DELIVERED" || s.stage === "BILLED", corridor = s.line === LN.TRANSPORT && o.id === "CM" && d.id === "BKK";
  const onRoad = s.stage === "DISPATCHED" || s.stage === "IN_TRANSIT";
  const c = { no, s, o, d, job, post, corridor, onRoad, liveOK: corridor && onRoad, hero: no === HM_HERO };
  c.route = corridor ? sdCorridorRoute() : sdBuildRoute(s, o, d);
  const total = c.route.totalKm; let km;
  if (post) km = total;
  else if (s.stage === "BOOKED" || s.stage === "DISPATCHED") km = 0;
  else if (job && corridor) km = sdCorrKm(job.pos); // Control Tower map position -> km on the forecast route
  else if (job && job.a !== job.b) km = sdClamp(job.dir === 1 ? (job.pos - job.a) / (job.b - job.a) : (job.a - job.pos) / (job.a - job.b), 0.03, 0.97) * total;
  else km = sdClamp(1 - Math.max(0, s.eta - HM.clock) / c.route.promise, 0.04, 0.96) * total; // generated shipments: from the predicted ETA vs the promise
  c.km = km;
  const idx = post ? c.route.segs.length : Math.max(0, c.route.segs.findIndex((g) => km < g.end));
  c.cur = idx; c.fromSeq = post ? 0 : c.route.segs[idx].seq;
  const g = c.route.segs[idx]; c.curFrac = g ? sdClamp((km - g.start) / g.km, 0, 1) : 1;
  return c;
}

/* ---------------- SIMULATED remaining-route forecast (same model as docs/forecast-design.md, run in the browser) ---------------- */
function sdCode(mm, r, hr) { return mm < 0.1 ? (r < 0.5 ? 0 : 3) : mm < 0.5 ? (hr < 8 && r < 0.12 ? 45 : 3) : mm < 2 ? (r < 0.5 ? 51 : 61) : mm < 5 ? (r < 0.5 ? 63 : 80) : mm < 8 ? 65 : 95; }
function sdSimulate(c, startMs) {
  const s = c.s, segs = c.route.segs.filter((g) => g.seq >= c.fromSeq), code0 = s.reasons[0] ? s.reasons[0].code : "";
  const fixed = segs.map((g, i) => {
    const r = hmRand(sdHash(s.no + "|" + g.id)); // the same shipment always gets the same sky and the same roads
    let tb = 1 + r() * 0.14; if (r() < 0.15) tb = 1.12 + r() * 0.2;
    let rw = r() < 0.12 ? 10 + Math.floor(r() * 3) * 5 : 0;
    const mm0 = r() < 0.35 ? 0.3 + r() * 4.5 : r() * 0.3;
    let mm = [0, 1, 2].map(() => Math.max(0, mm0 * (0.35 + r() * 1.3))), cr = [r(), r(), r()];
    if (i < 2 && code0 === "E1" && s.health === "RED") { tb = Math.max(tb, 1.42 + r() * 0.3); if (i === 0) rw = Math.max(rw, 20); }
    else if (i < 2 && code0 === "E1" && s.health === "AMBER") tb = Math.max(tb, 1.2 + r() * 0.12);
    if (i < 2 && code0 === "E5") mm = mm.map((x) => Math.max(x, 6 + r() * 8));
    return { tb, rw, mm: mm.map((x) => Math.round(x * 10) / 10), cr };
  });
  const walk = (pi) => {
    let t = startMs, drive = 0; const w = { segs: [], base: 0, tr: 0, wx: 0, rw: 0, rest: 0, L: { b: 0, te: 0, tr: 0, w: 0, i: 0 } };
    segs.forEach((g, i) => {
      const f = fixed[i], hr = sdHour(t), rush = (hr >= 7 && hr <= 9) || (hr >= 16 && hr <= 18) ? 0.07 : 0, ft = Math.round(f.tb * (1 + rush) * 100) / 100;
      const code = pi < 0 ? 0 : sdCode(f.mm[pi], f.cr[pi], hr), fw = pi < 0 ? 1 : sdFw(f.mm[pi], code), base = (g.km / g.ff) * 60, dm = base * ft * fw, enter = t;
      t += (dm + f.rw) * 6e4; const before = drive; drive += dm; const crossed = Math.floor(drive / 240) - Math.floor(before / 240);
      w.segs.push({ g, enter, exit: t, minutes: dm + f.rw, ft }); w.base += base; w.tr += base * (ft - 1); w.wx += base * ft * (fw - 1); w.rw += f.rw;
      if (crossed > 0) { w.rest += 30 * crossed; t += 30 * crossed * 6e4; }
      const bl = (g.km * 22) / 100; w.L.b += bl; w.L.te += bl * (g.terr - 1); w.L.tr += bl * g.terr * 0.6 * (ft - 1); w.L.w += bl * g.terr * (1 + 0.6 * (ft - 1)) * 0.5 * (fw - 1); w.L.i += (f.rw / 60) * 1.5;
    });
    w.end = t; w.transit = (t - startMs) / 6e4; w.litres = w.L.b + w.L.te + w.L.tr + w.L.w + w.L.i; return w;
  };
  const ws = [0, 1, 2].map(walk), order = [0, 1, 2].sort((a, b) => ws[a].end - ws[b].end), med = ws[order[1]], km = segs.reduce((a, g) => a + g.km, 0), r1 = (x) => Math.round(x * 10) / 10;
  const hrOf = (w, i) => sdHour(w.segs[i].enter);
  return {
    departAt: sdIso(startMs), fromSeq: c.fromSeq, slaMinutes: c.route.promise, scenario: "NONE", route: { distanceKm: km },
    eta: { p50: sdIso(med.end), earliest: sdIso(ws[order[0]].end), latest: sdIso(ws[order[2]].end), transitMinutesP50: Math.round(med.transit) },
    delayBreakdown: { baseDriveMin: Math.round(med.base), trafficMin: Math.round(med.tr), weatherMin: Math.round(med.wx), roadworksMin: Math.round(med.rw), restMin: Math.round(med.rest) },
    providers: SD_PROV.map((p, i) => ({ id: p.id, name: p.name, available: true, eta: sdIso(ws[i].end), transitMinutes: Math.round(ws[i].transit), weatherMin: Math.round(ws[i].wx), maxPrecipMm: Math.max(...fixed.map((f) => f.mm[i])), fuelLitres: r1(ws[i].litres) })),
    segments: med.segs.map((x, i) => {
      const f = fixed[i], precip = {}, code = {};
      SD_PROV.forEach((p, k) => { precip[p.id] = f.mm[k]; code[p.id] = sdCode(f.mm[k], f.cr[k], hrOf(med, i)); });
      const worst = Math.max(...SD_PROV.map((p) => sdFw(precip[p.id], code[p.id])));
      return { seq: x.g.seq, id: x.g.id, name: x.g.name, th: x.g.th, road: x.g.road, km: x.g.km, enterAt: sdIso(x.enter), exitAt: sdIso(x.exit), minutes: Math.round(x.minutes), trafficFactor: x.ft, trafficLevel: sdLevel(x.ft), roadworksMin: f.rw, weather: { precipMm: precip, code, risk: sdWRisk(worst) } };
    }),
    fuel: { litres: r1(med.litres), lPer100km: r1((med.litres / km) * 100), dieselThbPerLitre: 32, priceSource: "SAMPLE", costThb: Math.round(med.litres * 32), co2Kg: Math.round(med.litres * 2.68), breakdown: { baseL: r1(med.L.b), terrainL: r1(med.L.te), trafficL: r1(med.L.tr), weatherL: r1(med.L.w), idleL: r1(med.L.i) } },
    sources: { weather: "SIMULATED", traffic: "SIMULATED", weatherProvider: "Open-Meteo" },
  };
}
const sdSimResult = (c, why) => ({ kind: "sim", f: sdSimulate(c, sdStart()), why });
const sdWhy = (c) => (!c.corridor ? t("sd_w_route") : t("sd_w_stage"));

/* ---------------- the one real call (corridor shipments on the road) ---------------- */
function sdTick() { const el = $("#sd-sec"); if (el) el.textContent = Math.floor((Date.now() - SD.t0) / 1000); }
function shStop() { // leaving the screen: abort the call, stop the counter
  if (SD.ac) { const a = SD.ac; SD.ac = null; a.abort(); }
  clearInterval(SD.timer); SD.timer = 0; SD.busy = false;
}
function sdAccept(j, fromSeq) { // a live answer must be the real forecast and must start at the segment we asked for; otherwise return the reason (my own text, safe)
  if (!j || j.mode !== "live") return { why: !j || !j.liveError || j.liveError === "not configured on this server" ? t("trk_r_conf") : String(j.liveError).slice(0, 120) };
  if (!j.forecast || checkForecast(j.forecast)) return { why: t("trk_r_shape") };
  const f = j.forecast;
  if (f.fromSeq !== fromSeq || f.segments[0].seq !== fromSeq) return { why: t("sd_w_old") };
  return { res: { kind: "live", f, ms: Number(j.durationMs) || 0 } };
}
async function shLoad(manual) {
  const c = SD.ctx; if (!c || !c.liveOK || SD.busy) return;
  const no = c.no, ac = new AbortController(); let timedOut = false;
  SD.ac = ac; SD.busy = true; SD.t0 = Date.now(); SD.err = ""; sdDraw();
  clearInterval(SD.timer); SD.timer = setInterval(sdTick, 500);
  const to = setTimeout(() => { timedOut = true; ac.abort(); }, SD_TIMEOUT_MS), asked = { departAt: bkkStr(sdStart()), scenario: "NONE", fromSeq: c.fromSeq };
  let res = null, why = "";
  try {
    for (let k = 0; k < (manual ? 1 : 2); k++) { // on first open one quiet retry, in case the Forecast screen just used the server's 1 s spacing gate
      const r = await fetch("/api/boomi/forecast", { method: "POST", headers: { "Content-Type": "application/json", "X-Demo-Run": "1" }, body: JSON.stringify(asked), signal: ac.signal });
      const j = await r.json().catch(() => ({}));
      if (r.status === 409 || r.status === 429) { why = t("sd_w_busy"); SD.err = t("fc_err_busy"); if (!manual && k === 0) { await sleep(1400); continue; } break; }
      SD.err = "";
      if (r.status === 400 || r.status === 403) { why = String(j.error || "HTTP " + r.status).slice(0, 120); break; }
      if (!r.ok) throw new Error(j.error || "HTTP " + r.status);
      const a = sdAccept(j, asked.fromSeq); if (a.res) res = a.res; else why = a.why; break;
    }
  } catch (err) {
    if (SD.ac !== ac) return; // screen left or superseded: nothing to draw
    why = String(timedOut ? t("fc_r_timeout") : err instanceof TypeError ? t("trk_r_net") : (err && err.message) || t("trk_r_net")).slice(0, 120);
  } finally { clearTimeout(to); }
  if (SD.ac !== ac) return;
  clearInterval(SD.timer); SD.timer = 0; SD.ac = null; SD.busy = false;
  if (res) SD.res[no] = res; // a fresh live answer replaces whatever was shown
  else if (!SD.err || !SD.res[no]) { SD.res[no] = sdSimResult(c, why || t("trk_r_conf")); } // no answer: SIMULATED fallback with the reason (a "just asked" refusal keeps the previous answer)
  if (S.view === "shipment" && S.no === no) sdDraw();
}

/* ---------------- screen ---------------- */
function viewShipment() {
  const c = (SD.ctx = sdContext(S.no)), target = S.from || "heatmap";
  const back = `<button class="btn ghost sm sdback" data-shback="${target}">${ico("back")}${t("sd_back_" + target)}</button>`;
  if (!c) return `<section class="wrap view sd" id="sd-root">${back}<h1 class="h1">${t("sd_nf_title")}</h1><div class="card"><div class="pad"><p style="margin:0">${fill(t("sd_nf_text"), { no: `<b>${esc(S.no || "-")}</b>` })}</p></div></div></section>`;
  const s = c.s;
  return `<section class="wrap view sd" id="sd-root">${back}<h1 class="h1">${t("sd_title")}: ${esc(s.no)}</h1><p class="lead">${t("sd_lead")}</p>
   ${sdHeader(c)}<div id="sd-out"></div></section>`;
}
function sdHeader(c) {
  const s = c.s, o = c.o, d = c.d, ln = LINES[s.line], late = s.delay > 0 && s.stage === "IN_TRANSIT", hero = c.hero;
  const veh = fill(t("sd_vehicle_sim"), { v: `${esc(sdPlate(s))} · ${esc(sdVeh(s))}` });
  return `<div class="card">${bar("truck", esc(s.no), `<span class="simtag">${t("hm_sim_all")}</span>`)}
   <div class="pad sdhead"><div><div class="hmdtop"><span class="hmbadge h-${s.health}">${t("hm_h_" + s.health)}</span><span class="simtag">${t("hm_s_simulated")}</span>${hero ? ` <span class="chip brand">${t("lg_hero")}</span>` : ""}</div>
     <dl class="kv hmkv"><dt>${t("hm_d_cust")}</dt><dd>${esc(s.cust)}</dd><dt>${t("hm_d_line")}</dt><dd><span class="sdot" style="background:${ln.color}"></span>${esc(L(ln))}</dd>
      <dt>${t("hm_d_route")}</dt><dd>${esc(L(o))} → ${esc(L(d))}</dd><dt>${t("hm_d_cargo")}</dt><dd>${esc(L(s.cargo))}</dd><dt>${t("vehicle")}</dt><dd>${veh}</dd><dt>${t("bill")}</dt><dd>${esc(s.bill)}</dd></dl></div>
    <div>${hmStagesHTML(s)}<div class="small mut">${t("sd_times_sim")} <span class="simtag">${t("hm_s_simulated")}</span></div>
     <div class="hmeta"><div><div class="small mut">${t("hm_d_plan")}</div><div class="hmbig">${hmT(s.plan)}</div></div><div><div class="small mut">${t("hm_d_pred")}</div><div class="hmbig${late ? " late" : ""}">${hmT(s.eta)}</div></div>
      <div><div class="small mut">${t("hm_d_delay")}</div><div class="hmbig${late ? " late" : ""}">${late ? "+" + nf(s.delay) + " <small>" + t("fc_min") + "</small>" : "-"}</div></div></div></div></div>
   <div class="pad sdwhy"><h3 class="hmh" style="margin-top:0">${t("hm_d_reasons")} <span class="simtag">${t("hm_s_simulated")}</span></h3>${hmReasonsHTML(s)}
    ${hero ? `<h3 class="hmh">${t("sd_live_head")}</h3><div class="hmlive"><button class="btn sm" id="hm-live-go">${ico("play")}${t("hm_live_btn")}</button><div id="hm-live"></div></div>` : ""}</div></div>`;
}
function bindShipment() {
  const root = $("#sd-root"), c = SD.ctx; if (!root) return;
  root.onclick = (e) => {
    const b = e.target.closest("[data-shback]");
    if (b) { if (b.dataset.shback === "heatmap" && c) HM.sel = c.no; return go(b.dataset.shback); } // the heatmap reopens this shipment's drawer
    if (e.target.closest("#hm-live-go")) return hmCheckLive();
    if (e.target.closest("[data-shrefresh]")) return shLoad(true);
  };
  if (!c) return;
  if (c.hero) hmLiveDraw();
  if (!c.post && !c.liveOK && !SD.res[c.no]) SD.res[c.no] = sdSimResult(c, sdWhy(c));
  sdDraw();
  if (c.liveOK && !SD.res[c.no] && !SD.busy) shLoad(false); // one call per open
}
document.addEventListener("click", (e) => { // "Open shipment detail" buttons on the heatmap drawer, the Control Tower and the One Job Record
  const b = e.target.closest("[data-shipment]"); if (b) shOpen(b.dataset.shipment, b.dataset.from);
});
function shOpen(no, from) {
  shStop(); S.no = String(no).slice(0, 40); S.from = ["heatmap", "tower", "record"].includes(from) ? from : S.view === "tower" || S.view === "record" ? S.view : "heatmap";
  delete SD.res[S.no]; SD.err = ""; // every open asks again
  go("shipment");
}

/* ---------------- result drawing ---------------- */
function sdDraw() {
  const o = $("#sd-out"), c = SD.ctx; if (!o || !c) return;
  o.innerHTML = c.post ? sdDone(c) : sdActive(c);
}
function sdRows(c, f) {
  return c.route.segs.map((g, i) => ({ g, state: c.post || i < c.cur ? "done" : i === c.cur ? "cur" : "ahead", fc: f ? f.segments.find((x) => x.seq === g.seq) || null : null }));
}
function sdStrip(c, rows) {
  const total = c.route.totalKm, pct = sdClamp((c.km / total) * 100, 0, 100);
  const blocks = rows.map((r) => `<div class="sdb ${r.state}${r.fc && r.state !== "done" ? " tl-" + r.fc.trafficLevel : ""}" style="flex:${r.g.km} 1 0" title="${escA(sdSegName(r.g) + " · " + r.g.km + " km")}"><span>${nf(r.g.seq)}</span></div>`).join("");
  const truck = c.post ? "" : `<span class="sdtruck" style="left:${sdClamp(pct, 2.5, 97.5).toFixed(1)}%" title="${escA(t("sd_lg_truck"))}">${ico("truck")}</span>`;
  const lg = (cls, label) => `<span><i class="sdb ${cls}"></i>${label}</span>`;
  return `<div class="sdstrip" role="img" aria-label="${escA(fill(t("sd_route_aria"), { n: rows.length, p: Math.round(pct) }))}">${truck}<div class="sdbar">${blocks}</div>
    <div class="sdends small"><span>${esc(L(c.o))}</span><span>${esc(L(c.d))}</span></div></div>
   <div class="sdleg small"><span><i class="sdb done"></i>${t("sd_done")}</span>${["FREE", "SLOW", "HEAVY"].map((k) => `<span><i class="sdb tl-${k}"></i>${t("fc_tl_" + k)}</span>`).join("")}<span>${ico("truck")}${t("sd_lg_truck")}</span></div>`;
}
function sdSegCard(c, r) {
  const g = r.g, fc = r.fc, ahead = r.state !== "done" && fc;
  const head = r.state === "done" ? `<span class="tlb mut">${t("sd_done")}</span>` : fc ? `<span class="tlb">${t("fc_tl_" + fc.trafficLevel)} ×${nf(fc.trafficFactor)}</span>` : "";
  const here = r.state === "cur" ? `<div class="sdhere">${ico("truck")}${t("sd_here")}${c.km === 0 ? " · " + t("sd_origin") : ` · ${fill(t("sd_driven_pct"), { p: Math.round(c.curFrac * 100) })}`}</div>` : "";
  return `<div class="seg ${r.state === "done" ? "done" : "tl-" + (fc ? fc.trafficLevel : "FREE")}${r.state === "cur" ? " cur" : ""}"><div class="sh"><span class="sn">${nf(g.seq)}</span>${head}</div>
   <div class="sname">${esc(sdSegName(g))}</div><div class="small mut">${esc(g.road)} · ${nf(g.km)} km</div>${here}
   ${ahead ? `<div class="smin"><b>${hhmm(fc.enterAt)}</b> → ${hhmm(fc.exitAt)}<br>${nf(fc.minutes)} ${t("fc_min")} ${t("sd_expect")}</div>` : ""}
   ${ahead && Number(fc.roadworksMin) > 0 ? `<div class="rw">${ico("warn")}${t("fc_rw")} +${nf(fc.roadworksMin)} ${t("fc_min")}</div>` : ""}</div>`;
}
function sdTraffic(c, r, rows) {
  const note = c.post ? t("sd_traffic_done") : r.kind === "live" ? t("sd_traffic_live") : t("sd_traffic_sim");
  const live = r && r.kind === "live";
  return `<div class="card gap">${bar("route", t("sd_traffic"), `${t("fc_traffic")}: ${stLabel("SIMULATED")}`)}<div class="pad">${sdStrip(c, rows)}
   <div class="sdsegs" style="--n:${rows.length}">${rows.map((x) => sdSegCard(c, x)).join("")}</div>
   <p class="small mut" style="margin:10px 0 0"><span class="simtag">${t("hm_s_simulated")}</span> ${note}${c.post ? "" : `<br>${t("sd_pos_note")}`}${live && c.cur < rows.length ? `<br>${t("sd_cur_note")}` : ""}</p></div></div>`;
}
function sdWeatherCard(c, r) {
  const f = r.f, live = r.kind === "live", wxS = live ? f.sources.weather : "SIMULATED", segs = f.segments;
  const head = `<div class="sdwh">${t("sd_w_seg")}</div>${f.providers.map((p) => `<div class="sdwh" title="${escA(p.name)}">${pshort(p)}${p.available ? "" : " -"}</div>`).join("")}`;
  const rows = segs.map((s) => {
    const cells = f.providers.map((p) => {
      const mm = s.weather.precipMm[p.id], code = s.weather.code[p.id];
      if (!p.available || mm === undefined || mm === null) return `<div class="sdw off">-</div>`;
      return `<div class="sdw r-${sdWRisk(sdFw(mm, code))}">${wxIco(code, mm)}<span>${nf(mm)} mm</span></div>`;
    }).join("");
    return `<div class="sdwn"><b>${nf(s.seq)}</b> ${esc(sdSegName(s))}<br><span class="small">${t("fc_wrisk")}: <b class="wr-${s.weather.risk}">${t("fc_risk_" + s.weather.risk)}</b></span></div>${cells}`;
  }).join("");
  const ns = wxS === "LIVE" ? t("sd_w_live") : wxS === "UNAVAILABLE" ? t("sd_w_unav") : t("sd_w_sim");
  return `<div class="card gap">${bar("sun", t("sd_weather"), `${t("fc_weather")}: ${stLabel(wxS)}`)}<div class="pad"><div class="sdwx" role="table" aria-label="${escA(t("sd_weather"))}">${head}${rows}</div>
   <p class="small" style="margin:10px 0 4px"><b>${sdAgreement(f)}</b></p><p class="small mut" style="margin:0">${live ? "" : `<span class="simtag">${t("hm_s_simulated")}</span> `}${ns} ${t("sd_w_rain")}.</p></div></div>`;
}
function sdAgreement(f) { // do the available models tell the same story on each remaining segment?
  const av = f.providers.filter((p) => p.available), diff = []; let gap = null;
  f.segments.forEach((s) => {
    const v = av.map((p) => ({ p, mm: s.weather.precipMm[p.id], code: s.weather.code[p.id] })).filter((x) => x.mm !== undefined && x.mm !== null);
    if (v.length < 2) return;
    if (new Set(v.map((x) => sdWRisk(sdFw(x.mm, x.code)))).size > 1) diff.push(s.seq);
    const hi = v.reduce((a, b) => (b.mm > a.mm ? b : a)), lo = v.reduce((a, b) => (b.mm < a.mm ? b : a));
    if (hi.mm - lo.mm >= 0.5 && (!gap || hi.mm - lo.mm > gap.d)) gap = { d: hi.mm - lo.mm, s: s.seq, hi, lo };
  });
  const n = f.segments.length;
  let out = diff.length ? fill(t("sd_agree_n"), { a: n - diff.length, n, l: diff.join(", ") }) : t("sd_agree_all");
  if (gap) out += " " + fill(t("sd_gap"), { s: gap.s, hi: esc(gap.hi.p.name), hm: nf(gap.hi.mm), lo: esc(gap.lo.p.name), lm: nf(gap.lo.mm) });
  const ts = av.map((p) => Date.parse(p.eta)).filter((x) => isFinite(x));
  if (ts.length > 1 && Math.max(...ts) - Math.min(...ts) >= 6e4) out += " " + fill(t("sd_spread"), { m: fmtDur((Math.max(...ts) - Math.min(...ts)) / 6e4) });
  return out;
}
function sdEtaCard(c, r) {
  const f = r.f, e = f.eta, km = Number(f.route.distanceKm), live = r.kind === "live", promise = Number(f.slaMinutes) || c.route.promise;
  const budget = Math.round((promise * km) / c.route.totalKm), diff = Math.round(e.transitMinutesP50 - budget), start = Date.parse(f.departAt), planAt = isFinite(start) ? sdIso(start + budget * 6e4) : "";
  const cls = diff <= 0 ? "LOW" : diff <= 60 ? "MEDIUM" : "HIGH";
  const verdict = diff < 0 ? fill(t("sd_ontime"), { m: fmtDur(diff) }) : diff === 0 ? t("sd_ontime0") : fill(t("sd_late"), { m: fmtDur(diff) });
  return `<div class="card gap">${bar("check", t("sd_eta"), `<span class="rk inbar rk-${cls}">${verdict}</span>`)}<div class="pad"><div class="fcbig">
    <div><div class="small mut">${t("sd_arrives")}</div><div class="fceta">${hhmm(e.p50)} <small>${dshort(e.p50)}</small></div></div>
    <div><div class="small mut">${t("fc_range")}</div><div class="fcmid">${hhmm(e.earliest)} - ${hhmm(e.latest)}</div></div>
    <div><div class="small mut">${t("sd_togo")}</div><div class="fcmid">${fmtDur(e.transitMinutesP50)}</div><div class="small mut">${nf(km)} km ${t("sd_kmgo").toLowerCase()}</div></div>
    <div><div class="small mut">${t("sd_plan_t")}</div><div class="fcmid">${planAt ? hhmm(planAt) : "-"} <small>${fmtDur(budget)}</small></div><div class="small ${diff > 0 ? "fclate" : "fcok"}">${verdict}</div></div></div>
   <p class="small mut" style="margin:10px 0 0">${fill(t("sd_plan_note"), { p: fmtDur(promise), k: nf(c.route.totalKm), r: nf(km) })} <span class="simtag">${live ? t("fc_calc") : t("hm_s_simulated")}</span></p></div></div>
   <div class="fc2 gap"><div class="card">${bar("list", t("sd_delay"), `${t("fc_traffic")}: ${stLabel("SIMULATED")}`)}${fcDelay(f)}</div>${sdFuel(f, live)}</div>`;
}
function sdFuel(f, live) {
  const u = f.fuel; if (!u) return "";
  const b = u.breakdown;
  return `<div class="card">${bar("truck", t("sd_fuel"), live ? t("fc_calc") : t("fc_s_SIMULATED"))}<div class="pad">
   <div class="fcfuel"><div><div class="fceta">${lit(u.litres)} <small>${t("fc_l")}</small></div></div><div><div class="small mut">${t("fc_f_100")}</div><div class="fcmid">${lit(u.lPer100km)}</div></div>
    <div><div class="small mut">${t("fc_f_cost")}</div><div class="fcmid">${nf(u.costThb)} <small>${t("fc_thb")}</small></div></div><div><div class="small mut">CO2</div><div class="fcmid">${nf(u.co2Kg)} <small>${t("fc_kg")}</small></div></div></div>
   <p class="small"><span class="simtag">${esc(String(u.priceSource).slice(0, 20))}</span> ${fill(t("fc_f_price"), { p: nf(u.dieselThbPerLitre) })}</p>
   ${stacked([["b", t("fc_f_base"), b.baseL, "#5b6b7b"], ["t", t("fc_f_terrain"), b.terrainL, "var(--green)"], ["r", t("fc_f_traffic"), b.trafficL, "var(--amber)"], ["w", t("fc_f_weather"), b.weatherL, "var(--blue)"], ["i", t("fc_f_idle"), b.idleL, "var(--violet)"]], t("fc_l"))}
   <p class="small mut" style="margin:10px 0 0">${live ? t("fc_f_note") : t("sd_f_sim")}</p></div></div>`;
}
function sdSources(c, r) {
  const f = r.f, live = r.kind === "live", wxS = live ? f.sources.weather : "SIMULATED", wcls = wxS === "LIVE" ? "live" : wxS === "UNAVAILABLE" ? "off" : "sim";
  const names = f.providers.map((p) => esc(p.name)).join(", "), bd = (cls, h) => `<span class="srcb ${cls}">${h}</span>`;
  return `<div class="fcsrc">${bd(wcls, `<b>${t("fc_weather")}</b> ${stLabel(wxS)}${wxS === "LIVE" ? ` (${esc(f.sources.weatherProvider)}: ${names})` : ""}`)}${bd("sim", `<b>${t("fc_traffic")}</b> ${stLabel("SIMULATED")}`)}
   ${live ? bd("live", `<b>${t("fc_src_proc")}</b> Delivery_Forecast_API · ${nf(Math.round(r.ms))} ms`) : bd("sim", `<b>${t("fc_src_proc")}</b> ${c.liveOK ? t("fc_src_sample") : t("sd_src_nocall")}`)}
   ${typeof f.forecastId === "string" ? `<span class="small mut" style="width:100%">${esc(f.forecastId)} · ${t("fc_src_gen")} ${dshort(f.generatedAt)} ${hhmm(f.generatedAt)}</span>` : ""}</div>`;
}
function sdStatus(c, r) { // the note, the banner (live or simulated, with the reason), the sources line and the Refresh button
  const note = `<p class="small mut" style="margin:0 0 8px">${fill(t("sd_clock"), { c: hmT(HM.clock) })}${c.onRoad ? "" : " " + t("sd_stage_dep")}</p>`;
  if (!r) return `${note}<div class="card"><div class="track"><div class="trkwait" role="status"><span class="trkbar"><i></i></span><span>${t("sd_asking")} <b id="sd-sec">${Math.floor((Date.now() - SD.t0) / 1000)}</b> ${t("trk_sec")}</span></div></div></div>`;
  const live = r.kind === "live", banner = live ? `<div class="trkbadge live"><i></i>${fill(t("sd_live_banner"), { s: nf(c.fromSeq), ms: nf(Math.round(r.ms)) })}</div>` : `<div class="trkbadge sim">${fill(t("sd_sim_banner"), { r: esc(r.why || "") })}</div>`;
  const btn = c.liveOK ? `<button class="btn sm" data-shrefresh="1" ${SD.busy ? "disabled" : ""}>${SD.busy ? `${t("sd_asking_s")} <b id="sd-sec">${Math.floor((Date.now() - SD.t0) / 1000)}</b> ${t("trk_sec")}` : ico("redo") + t("sd_refresh")}</button>` : "";
  return `${note}<div class="sdbanner">${banner}${btn}</div>${SD.err ? `<div class="err" role="alert" style="margin:6px 0 0">${esc(SD.err)}</div>` : ""}<div style="margin-top:8px">${sdSources(c, r)}</div>`;
}
function sdActive(c) {
  const r = SD.res[c.no];
  if (!r) return sdStatus(c, null);
  return `${sdStatus(c, r)}${sdTraffic(c, r, sdRows(c, r.f))}${sdWeatherCard(c, r)}${sdEtaCard(c, r)}`;
}
function sdDone(c) { // delivered / billed: completed route, actual against plan, no forecast
  const s = c.s, diff = s.eta - s.plan, rows = sdRows(c, null);
  const verdict = diff < 0 ? fill(t("sd_done_early"), { m: fmtDur(diff) }) : diff === 0 ? t("sd_done_exact") : fill(t("sd_done_late"), { m: fmtDur(diff) });
  return `${sdTraffic(c, { kind: "sim" }, rows)}
   <div class="card gap">${bar("check", t("sd_done_h"), `<span class="simtag">${t("hm_s_simulated")}</span>`)}<div class="pad"><div class="fcbig">
    <div><div class="small mut">${t("sd_planned")}</div><div class="fcmid">${hmT(s.plan)}</div></div><div><div class="small mut">${t("sd_actual")}</div><div class="fcmid">${hmT(s.eta)}</div></div>
    <div><div class="small mut">${t("sd_variance")}</div><div class="fcmid"><span class="${diff > 0 ? "fclate" : "fcok"}">${verdict}</span></div></div></div>
    <p class="small mut" style="margin:10px 0 0">${t("sd_done_note")}</p></div></div>`;
}
