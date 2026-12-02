/* Control Tower demo front end (brand from BRAND, see brand.js). Single page, EN/TH, no dependencies. Simulated data only. */
"use strict";
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const esc = (s) => String(s).replace(/[&<>]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" })[c]);

const VIEWS = { tower: "tower", control: "tower", play: "play", e2e: "play", record: "record", job: "record", customer: "customer", status: "customer", forecast: "forecast", predict: "forecast", eta: "forecast", heatmap: "heatmap", fleet: "heatmap", network: "heatmap", shipment: "shipment", ship: "shipment", boomi: "boomi", process: "boomi" };
const qs = new URLSearchParams(location.search);
const S = {
  lang: qs.get("lang") === "th" ? "th" : "en",
  view: VIEWS[qs.get("view")] || "tower",
  stage: STAGES.includes((qs.get("stage") || "").toUpperCase()) ? qs.get("stage").toUpperCase() : "IN_TRANSIT",
  sel: JOBS[0].no, filter: "ALL", pkgs: {}, mode: "mock", booted: false,
  no: (qs.get("no") || "").slice(0, 40), from: ["heatmap", "tower", "record"].includes(qs.get("from")) ? qs.get("from") : "", // Shipment detail: which shipment, and where to go back to
};
const t = (k) => { const v = T[k]; return v ? v[S.lang === "th" ? 1 : 0] : k; };
const L = (o) => o[S.lang === "th" ? "th" : "en"];
const hhmm = (iso) => (typeof iso === "string" ? iso.slice(11, 16).replace(/[^0-9:]/g, "") : ""); // digits and colon only: safe in HTML by construction
const nf = (n) => Number(n).toLocaleString("en-US", { maximumFractionDigits: 2 });

const IC = {
  check: "M5 12l5 5 9-10", truck: "M2 6h12v9H2z M14 9h5l3 3v3h-8z M6 18a2 2 0 100 .01 M17 18a2 2 0 100 .01", route: "M5 19a2 2 0 100 .01 M19 5a2 2 0 100 .01 M7 19h6a4 4 0 000-8h-2a4 4 0 010-8h6",
  doc: "M6 3h9l4 4v14H6z M9 12h7 M9 16h7", phone: "M8 3h8v18H8z M11 18h2", flow: "M4 6h6v4H4z M14 6h6v4h-6z M9 14h6v4H9z M7 10v2h10v-2", play: "M7 4l13 8-13 8z", bell: "M6 17h12l-2-3V10a4 4 0 00-8 0v4z M10 20h4",
  chat: "M4 5h16v11H9l-5 4z", list: "M4 6h16 M4 12h16 M4 18h16", pause: "M7 5h3v14H7z M14 5h3v14h-3z", next: "M6 5l9 7-9 7z M18 5v14", back: "M18 5l-9 7 9 7z M6 5v14", redo: "M4 12a8 8 0 108-8 M4 4v5h5",
  sun: "M12 8a4 4 0 100 8 4 4 0 000-8z M12 2v2 M12 20v2 M2 12h2 M20 12h2 M5 5l1.5 1.5 M17.5 17.5L19 19 M19 5l-1.5 1.5 M6.5 17.5L5 19", cloud: "M7 18h10a4 4 0 000-8 5 5 0 00-9.6-1A4.5 4.5 0 007 18z",
  rain: "M7 14h10a3.5 3.5 0 000-7 5 5 0 00-9.5-1A4 4 0 007 14z M8 17l-1 3 M12 17l-1 3 M16 17l-1 3", storm: "M7 13h10a3.5 3.5 0 000-7 5 5 0 00-9.5-1A4 4 0 007 13z M12 13l-2 4h3l-2 4",
  fog: "M4 8h16 M3 12h18 M6 16h12 M9 20h6", warn: "M12 3l10 18H2z M12 10v4 M12 17v.01",
};
const ico = (n) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${IC[n]}"/></svg>`;
const bar = (icon, title, right = "") => `<div class="bar">${ico(icon)}<span>${title}</span>${right ? `<span class="r">${right}</span>` : ""}</div>`;
const chipFor = (j) => j.delay > 60 ? `<span class="chip late">+${j.delay} ${t("delay_min")}</span>` : j.st === "DELIVERED" ? `<span class="chip ok">${t("st_DELIVERED")}</span>` : j.st === "BOOKED" || j.st === "DISPATCHED" ? `<span class="chip book">${t("st_" + j.st)}</span>` : `<span class="chip transit">${t("st_" + j.st)}</span>`;

/* ---------------- Boomi API ---------------- */
const csText = (r) => (S.lang === "th" && r.customerStatusTh) || r.customerStatus;
async function fetchRun(stage, live = true) {
  if (!live) return { mode: "mock", stage, ...S.pkgs[stage] }; // instant simulated run (no Boomi call)
  try {
    const r = await fetch("/api/boomi/run", { method: "POST", headers: { "Content-Type": "application/json", "X-Demo-Run": "1" }, body: JSON.stringify({ stage, jobNo: JOBS[0].no }) });
    const j = await r.json();
    if (!r.ok || !j.jobPackage) throw new Error(j.error || "bad response");
    S.mode = j.mode; setPill(); S.pkgs[stage] = j; return j;
  } catch (e) { return { mode: "mock", stage, ...S.pkgs[stage], liveError: String(e.message) }; }
}
function setPill() { const p = $("#modepill"); if (p) { p.className = "pill " + S.mode; p.textContent = S.mode === "live" ? t("mode_live") : t("mode_mock"); } }

/* ---------------- Header / footer ---------------- */
function renderChrome() {
  document.documentElement.lang = S.lang;
  const tabs = ["tower", "heatmap", "play", "record", "customer", "forecast", "boomi"].map((v) => `<button class="tab" data-view="${v}" ${S.view === v ? 'aria-current="page"' : ""}>${t("nav_" + v)}</button>`).join("");
  $("#top").innerHTML = `<div class="wrap navin"><a class="logo" href="?" aria-label="${escA(BRAND.name)}"><img src="${escA(BRAND.logo)}" alt="${escA(BRAND.name)}"></a>
    <nav class="tabs">${tabs}</nav><div class="navr"><span id="modepill"></span>
    <button class="btn" id="runtop">${ico("play")}${t("run")}</button>
    <span class="lang"><a data-lang="th" class="${S.lang === "th" ? "on" : ""}">TH</a> | <a data-lang="en" class="${S.lang === "en" ? "on" : ""}">EN</a></span></div></div>`;
  $("#foot").innerHTML = `<div class="foot-in">${t("foot_addr")}<br>${esc(BRAND.footer.email)} | ${t("foot_call")} ${esc(BRAND.footer.phone)}<br><span class="d">${t("foot_demo")} ${t("disc")}</span></div><div class="disc"><b>${t("disc")}</b></div>`;
  setPill();
  const nav = $("#top .tabs"), cur = nav && nav.querySelector("[aria-current]"); // phone: the tab row scrolls sideways; keep the current tab in view
  if (cur && nav.scrollWidth > nav.clientWidth) nav.scrollLeft = cur.offsetLeft - (nav.clientWidth - cur.offsetWidth) / 2;
}
document.addEventListener("click", (e) => {
  const v = e.target.closest("[data-view]"), l = e.target.closest("[data-lang]");
  if (v) go(v.dataset.view);
  if (l) { S.lang = l.dataset.lang; sync(); render(); }
  if (e.target.closest("#runtop")) { go("boomi"); setTimeout(() => $("#bm-run") && $("#bm-run").click(), 60); }
});
function sync() { const u = new URLSearchParams(); if (S.view !== "tower") u.set("view", S.view); if (S.view === "shipment") { if (S.no) u.set("no", S.no); if (S.from) u.set("from", S.from); } if (S.lang !== "en") u.set("lang", S.lang); history.replaceState(null, "", u.toString() ? "?" + u : location.pathname); }
function go(v) { S.view = v; sync(); render(); window.scrollTo(0, 0); }

/* ---------------- Map (control tower) ---------------- */
const nodeXY = (u) => { const i = Math.max(0, Math.min(4, Math.floor(u))), f = Math.min(1, u - i), a = NODES[i], b = NODES[i + 1]; return [a.x + (b.x - a.x) * f, a.y + (b.y - a.y) * f]; };
function rng(seed) { let s = seed; return () => (s = (s * 16807) % 2147483647) / 2147483647; }
function mapSVG() {
  const r = rng(7), sc = [];
  for (let i = 0; i < 41; i++) { const [x, y] = nodeXY(r() * 5), a = r() * 6.28, d = 18 + r() * 70; sc.push(`<circle class="sc" cx="${(x + Math.cos(a) * d).toFixed(0)}" cy="${(y + Math.sin(a) * d * .8).toFixed(0)}" r="2.6"/>`); }
  const pts = NODES.map((n) => `${n.x},${n.y}`).join(" ");
  const names = NODES.map((n) => `<circle class="city" cx="${n.x}" cy="${n.y}" r="6"/><text class="cityname" x="${n.x + (n.side === "r" ? 12 : -12)}" y="${n.y + 4}" text-anchor="${n.side === "r" ? "start" : "end"}">${L(n)}</text>`).join("");
  const trucks = JOBS.map((j, i) => `<g class="truck${j.hero ? " hero" : ""}" id="tk${i}" data-no="${j.no}" tabindex="0" role="button" aria-label="${j.no}">
    ${j.hero ? '<circle class="pulse" r="12"/>' : ""}<circle class="ring" r="${j.hero ? 14 : 11}" stroke="${LINES[j.line].color}"/>
    <circle class="body" r="${j.hero ? 8 : 5.5}" fill="${LINES[j.line].color}"/>${j.st === "DELIVERED" ? '<path d="M-3 0l2 2.5 4-5" stroke="#fff" stroke-width="1.6" fill="none"/>' : ""}</g>`).join("");
  return `<svg class="map" id="map" viewBox="0 0 800 480" role="img" aria-label="${t("bar_map")}">
    <path class="land" d="M40 20 L210 4 L330 30 L430 72 L560 110 L700 150 L780 230 L792 330 L765 455 L520 472 L430 440 L350 350 L230 300 L120 240 L70 150 Z"/>
    <path class="river" d="M508 271 C540 300 560 330 600 352 S650 400 668 418"/>
    ${sc.join("")}<polyline class="road0" points="${pts}"/><polyline class="road1" points="${pts}"/><polyline class="road2" points="${pts}"/>
    <polyline class="done" id="heroTrail" points=""/>${names}${trucks}
    <g class="herolabel" id="heroLabel"><rect rx="3" width="196" height="22"/><text x="8" y="15"></text></g></svg>`;
}
let raf = 0, t0 = 0;
function startMap() {
  cancelAnimationFrame(raf); t0 = performance.now();
  const els = JOBS.map((_, i) => $("#tk" + i)); if (!els[0]) return;
  const hl = $("#heroLabel"), tr = $("#heroTrail");
  const tick = (ts) => {
    const tt = (ts - t0) / 1000;
    JOBS.forEach((j, i) => {
      const moving = ["IN_TRANSIT", "ARRIVING", "ACTIVE"].includes(j.st); let u = j.pos, op = 1;
      if (moving) { const span = .45, sp = .018 + (i % 3) * .004, p = ((tt * sp + (j.hero ? 0 : i * .13)) % span) / span; u = j.pos + j.dir * p * span; op = p < .08 ? p / .08 : p > .92 ? (1 - p) / .08 : 1; }
      u = Math.max(Math.min(j.a, j.b), Math.min(Math.max(j.a, j.b), u));
      const [x, y] = nodeXY(u), jx = j.hero ? 0 : ((i * 37) % 17) - 8, jy = j.hero ? 0 : ((i * 53) % 15) - 7;
      els[i].setAttribute("transform", `translate(${(x + jx).toFixed(1)},${(y + jy).toFixed(1)})`); els[i].style.opacity = op;
      if (j.hero) {
        const pp = [];
        for (let k = 0; k <= Math.floor(u); k++) pp.push(NODES[k].x + "," + NODES[k].y);
        pp.push(x.toFixed(1) + "," + y.toFixed(1)); tr.setAttribute("points", pp.join(" "));
        hl.setAttribute("transform", `translate(${(x + 16).toFixed(0)},${(y - 30).toFixed(0)})`);
        $("text", hl).textContent = `0457  +75 ${t("delay_min")} · 245 ${t("km_left")}`;
      }
    });
    raf = requestAnimationFrame(tick);
  };
  raf = requestAnimationFrame(tick);
}
function countUp() {
  $$("[data-count]").forEach((el) => {
    const to = +el.dataset.count, s = performance.now();
    const f = (ts) => { const p = Math.min(1, (ts - s) / 900); el.textContent = nf(Math.round(to * (1 - Math.pow(1 - p, 3)))); if (p < 1) requestAnimationFrame(f); };
    requestAnimationFrame(f);
  });
}

/* ---------------- Views ---------------- */
function viewTower() {
  const late = JOBS.filter((j) => j.delay > 60).length, ontime = JOBS.length - late;
  const kpi = (n, label, tag, cls = "") => `<div class="kpi ${cls}"><div class="n">${n}</div><div class="l">${label}</div><div class="t">${tag || "&nbsp;"}</div></div>`;
  const tabs = ["ALL", ...Object.keys(LINES)].map((k) => `<button data-filter="${k}" aria-pressed="${S.filter === k}">${k === "ALL" ? t("all") : L(LINES[k])} ${k === "ALL" ? JOBS.length : JOBS.filter((j) => j.line === k).length}</button>`).join("");
  const legend = Object.values(LINES).map((l) => `<span><i style="background:${l.color}"></i>${L(l)}</span>`).join("");
  return `<section class="wrap view">
   <div class="kpis">
    ${kpi(`<span data-count="${JOBS.length}">0</span>`, t("k_active"), "")}
    ${kpi(`<span data-count="${ontime}">0</span><small>/${JOBS.length}</small>`, t("k_ontime"), "")}
    ${kpi(`<span data-count="${late}">0</span>`, t("k_exc"), "E1", "warn")}
    ${kpi(`<span data-count="186">0</span>`, t("k_calls"), t("illus"))}
    ${kpi(`<span data-count="412">0</span>`, t("k_min"), t("illus"))}
    ${kpi(`<span data-count="40">0</span>+`, t("k_sc"), t("companyStated"))}
   </div>
   <div class="towergrid">
    <div class="card">${bar("route", t("bar_map"), "13:10 +07:00 · 12 Nov 2026")}${mapSVG()}<div id="selcard" class="sel"></div><div class="legend">${legend}<span style="margin-left:auto"><i style="background:#fff;border:2px solid var(--brand)"></i>${t("lg_hero")}</span></div></div>
    <div class="card listcard">${bar("list", t("bar_jobs"), JOBS.length)}<div class="tabs2">${tabs}</div><div class="jobs" id="jobs"></div><div class="next">${ico("flow")}<span>${t("next_play3")}</span></div></div>
   </div>
   <div class="alert"><div class="big">1</div><div style="flex:1"><b>${t("hero_alert")}</b><div class="small">${t("hero_alert2")}</div></div>
     <button class="btn blue" data-view="record">${t("open_record")}</button><button class="btn" data-view="play">${ico("play")}${t("play_hero")}</button></div>
  </section>`;
}
function jobRow(j) {
  const ln = LINES[j.line], route = `${L(NODES[j.a])} → ${L(NODES[j.b])}`;
  return `<div class="jobrow"><button class="job${j.no === S.sel ? " sel" : ""}" data-job="${j.no}"><span><span class="sdot" style="background:${ln.color}"></span><span class="no">${j.no}</span>${j.hero ? ` <span class="chip exc">E1</span>` : ""}</span><span>${chipFor(j)}</span>
   <span class="sub">${esc(j.cust)}</span><span class="sub" style="text-align:right">${t("eta")} ${j.eta}</span></button><button class="jobgo" data-shipment="${j.no}" data-from="tower" title="${escA(t("sd_open"))}" aria-label="${escA(t("sd_open") + ": " + j.no)}">${ico("route")}<span>${t("sd_open_short")}</span></button></div>`;
}
function fillJobs() {
  const list = JOBS.filter((j) => S.filter === "ALL" || j.line === S.filter);
  $("#jobs").innerHTML = list.map(jobRow).join("");
}
function fillSel() {
  const j = JOBS.find((x) => x.no === S.sel) || JOBS[0], ln = LINES[j.line];
  $("#selcard").innerHTML = `<div><div class="jn"><span class="sdot" style="background:${ln.color}"></span>${j.no} ${chipFor(j)}</div>
   <div class="small mut">${esc(j.cust)} · ${L(ln)}${j.sub ? " · " + t("rental") : ""} · ${L(NODES[j.a])} → ${L(NODES[j.b])}</div><div class="small">${L(j.note)} · ${j.plate} · ${t("bill")} ${j.bill}</div></div>
   <div style="text-align:right"><div class="small mut">${t("eta")}</div><div style="font-size:24px;font-weight:600;color:${j.delay > 60 ? "var(--red)" : "inherit"}">${j.eta}</div><div class="small mut">${t("plan")} ${j.plan}</div><button class="btn sm" style="margin-top:6px" data-shipment="${j.no}" data-from="tower">${ico("route")}${t("sd_open")}</button></div>`;
  $$(".job").forEach((b) => b.classList.toggle("sel", b.dataset.job === j.no)); $$(".truck").forEach((g) => g.classList.toggle("sel", g.dataset.no === j.no));
}
document.addEventListener("click", (e) => {
  const f = e.target.closest("[data-filter]"), j = e.target.closest("[data-job]"), tk = e.target.closest(".truck");
  if (f) { S.filter = f.dataset.filter; $$("[data-filter]").forEach((b) => b.setAttribute("aria-pressed", b === f)); fillJobs(); fillSel(); }
  if (j || tk) { S.sel = j ? j.dataset.job : tk.dataset.no; fillSel(); }
});
document.addEventListener("keydown", (e) => { const tk = e.target.closest && e.target.closest(".truck"); if (tk && (e.key === "Enter" || e.key === " ")) { S.sel = tk.dataset.no; fillSel(); e.preventDefault(); } });

/* --- shared: record cards, customer widget, chat --- */
/* Track widget state: last Track answer per stage (real Boomi response, or the simulated fallback), one request at a time. */
const MOCK0 = {}; // pristine simulated packages from /api/mock/job, never replaced by live data
const TK = { res: {}, busy: false, stage: "", ctx: "", t0: 0, timer: 0, bill: JOBS[0].bill };
const pk = (stage) => ((TK.res[stage] && TK.res[stage].mode === "live" ? TK.res[stage] : S.pkgs[stage]) || {}).jobPackage; // a real Track answer feeds the record and exception panels
const rawOf = (stage) => { const p = pk(stage); return p ? p.jobRecord : null; };
const EXKEY = { "ETA within delay threshold": "E1", "Invoice matches quote": "E2" };
function cardsFor(r) {
  if (!r) return null;
  const j = r.job[0], g = r.tracking[0], p = r.pod[0], v = r.invoice[0];
  const dt = (iso) => (iso ? `${iso.slice(8, 10)} Nov ${hhmm(iso)}` : "");
  const has = (x) => (x === "" || x === 0 || x === undefined ? "" : x);
  return [
    { k: "r_booking", src: "LINE", cls: "line", st: "BOOKED", f: [["f_booked", dt(j.bookedAt)], ["f_channel", j.bookingChannel], ["bill", j.billNo], ["f_customer", j.customer.name], ["f_cargo", j.cargo.description], ["f_quote", nf(j.quotedPriceThb)]] },
    { k: "r_dispatch", src: "TMS", cls: "tms", st: "DISPATCHED", f: [["f_tms", j.tmsStatus], ["f_disp", dt(j.dispatchedAt)], ["f_pickup", dt(j.pickupAt)], ["f_plate", [j.vehicle.plate, j.vehicle.type].filter(Boolean).join(", ")], ["f_driver", j.driver.name], ["f_plan", hhmm(j.plannedEta)]] },
    { k: "r_tracking", src: "GPS", cls: "gps", st: "IN_TRANSIT", f: [["f_gps", g.gpsStatus], ["f_ping", dt(g.lastPing)], ["f_pos", g.lat ? `${g.lat}, ${g.lon}` : ""], ["f_speed", g.lastPing ? `${g.speedKmh} km/h · ${g.distanceRemainingKm} km` : ""], ["f_next", g.nextStop], ["f_peta", hhmm(g.predictedEta)], ["f_delay", g.delayMinutes ? `${g.delayMinutes} min` : g.lastPing ? "0 min" : ""]] },
    { k: "r_pod", src: "APP", cls: "app", st: "DELIVERED", f: [["f_podst", p.podStatus], ["f_signed", p.signedBy], ["f_signedat", dt(p.signedAt)], ["f_photo", p.photoRef]] },
    { k: "r_invoice", src: "ACC", cls: "acc", st: "BILLED", f: [["f_invst", v.invoiceStatus], ["f_invno", v.invoiceNo], ["f_amt", has(v.amountThb) ? nf(v.amountThb) : ""], ["f_var", v.invoiceNo ? nf(v.varianceThb) : ""], ["f_reason", v.varianceReason]] },
  ];
}
function recordHTML(stage, prevStage) {
  const cur = cardsFor(stage && rawOf(stage)), prev = cardsFor(prevStage && rawOf(prevStage));
  const empty = cardsFor(rawOf("BOOKED") ? { ...rawOf("BOOKED"), job: [{ ...rawOf("BOOKED").job[0], bookedAt: "", bookingChannel: "", billNo: "", customer: { name: "" }, cargo: { description: "" }, quotedPriceThb: 0, tmsStatus: "" }], tracking: [{ gpsStatus: "", lastPing: "", lat: 0, nextStop: "", predictedEta: "", delayMinutes: 0 }], pod: [{ podStatus: "", signedBy: "", signedAt: "", photoRef: "" }], invoice: [{ invoiceStatus: "", invoiceNo: "", amountThb: 0, varianceReason: "" }] } : null);
  const cards = cur || empty; if (!cards) return "";
  return `<div class="rec">${cards.map((c, i) => {
    const kv = c.f.map(([lk, val], fi) => {
      const changed = cur && String(val) !== String(prev ? prev[i].f[fi][1] : "") && val !== "";
      return `<dt>${T[lk] ? t(lk) : (lk === "bill" ? t("bill") : lk)}</dt><dd class="${changed ? "chg" : ""}">${val === "" ? '<span class="empty">-</span>' : esc(val)}</dd>`;
    }).join("");
    return `<div class="rcard ${cur && stage === c.st ? "act" : ""}"><h4>${t(c.k)}<span class="src ${c.cls}">${t("src_" + c.src)}</span></h4><dl class="kv">${kv}</dl></div>`;
  }).join("")}</div>`;
}
function excHTML(stage) {
  const p = stage && pk(stage); if (!p) return "";
  const ex = p.audit.exceptions;
  return `<ul class="exc">${ex.length ? ex.map((e) => `<li><b>${t(EXKEY[e.rule] || "E1")}</b><span>${esc(e.detail)}</span></li>`).join("") : `<li class="none"><b>OK</b><span>${t("rules_none")}</span></li>`}</ul>`;
}
const CUS = {
  BOOKED: ["Booking received", "รับงานแล้ว"], DISPATCHED: ["Truck assigned, pickup 06:35", "จัดรถแล้ว รับสินค้า 06:35"],
  IN_TRANSIT: ["On the way, about 75 min late, new ETA 16:45", "กำลังขนส่ง ล่าช้าประมาณ 75 นาที ETA ใหม่ 16:45"],
  DELIVERED: ["Delivered 16:40, signed by receiver", "ส่งสำเร็จ 16:40 ผู้รับลงนามแล้ว"], BILLED: ["Delivered 16:40, invoice being prepared", "ส่งสำเร็จ 16:40 กำลังออกใบแจ้งหนี้"],
};
const LOC = { BOOKED: ["-", "-"], DISPATCHED: ["Chiang Mai HQ, Faham", "สำนักงานใหญ่ ฟ้าฮ่าม เชียงใหม่"], IN_TRANSIT: ["Near Nakhon Sawan (15.7047, 100.1372)", "ใกล้นครสวรรค์ (15.7047, 100.1372)"], DELIVERED: ["Bang Na, Bangkok", "บางนา กรุงเทพฯ"], BILLED: ["Bang Na, Bangkok", "บางนา กรุงเทพฯ"] };
const shapeOK = (j) => { try { const r = j.jobPackage.jobRecord; return !!(r.job[0] && r.tracking[0] && r.pod[0] && r.invoice[0] && Array.isArray(r.tracking[0].checkpoints) && Array.isArray(j.jobPackage.audit.exceptions)); } catch { return false; } };
const lastDone = (g) => g.checkpoints.reduce((a, c, i) => (c.status === "DONE" ? i : a), -1);
function locText(g, j) { // location from the Boomi tracking record
  if (g.gpsStatus === "MOVING") { const k = lastDone(g); return `${t("loc_near")} ${k >= 0 && NODES[k] ? L(NODES[k]).split(",")[0] : ""} (${g.lat}, ${g.lon})`; }
  if (g.gpsStatus === "AT_ORIGIN") return S.lang === "th" ? t("loc_origin") : j.origin.name;
  if (g.gpsStatus === "ARRIVED") return S.lang === "th" ? t("loc_dest") : j.destination.name;
  return "-";
}
function trkBadge(e) {
  if (e.playSim) return `<div class="trkbadge sim">${t("trk_sim_step")}</div>`;
  if (e.mode === "live") return `<div class="trkbadge live"><i></i>${t("trk_live")} - ${Math.round(e.durationMs)} ms${e.via === "wss" ? " - " + t("trk_ws") : ""}</div>`;
  return `<div class="trkbadge sim">${t("trk_sim").replace("{r}", esc(String(e.liveError || t("trk_r_conf")).slice(0, 70)))}</div>`;
}
function trackHTML(stage) {
  const e = stage && TK.res[stage];
  if (TK.busy && stage === TK.stage) return `<div class="track">${trackIn()}<div class="trkwait" role="status"><span class="trkbar"><i></i></span><span>${t("trk_wait")} <b id="trk-sec">${Math.floor((Date.now() - TK.t0) / 1000)}</b> ${t("trk_sec")}</span></div></div>`;
  if (!e) return `<div class="track">${trackIn()}<p class="mut">${stage ? t("trk_press") : t("ready")}</p></div>`;
  const r = e.jobPackage.jobRecord, g = r.tracking[0], j = r.job[0], p = r.pod[0], v = r.invoice[0], moving = g.gpsStatus === "MOVING";
  const done = g.checkpoints.filter((c) => c.status === "DONE").length, nowIdx = g.gpsStatus === "AT_ORIGIN" ? 0 : moving ? done - 1 : -1;
  const pts = g.checkpoints.map((c, i) => `<div class="pt ${i < done ? "dn" : ""} ${i === nowIdx ? "now" : ""}"><i></i>${esc(NODES[i] ? L(NODES[i]).split(",")[0] : c.name)}<br><b style="font-weight:500;color:#333">${hhmm(c.time)}</b></div>`).join("");
  const kv = (a, b) => `<dt>${a}</dt><dd>${b}</dd>`;
  return `<div class="track">${trackIn()}
   <div class="tstat">${esc(csText(r))}</div>
   <div class="prog">${pts}</div>
   <dl class="kv" style="margin-top:12px">${kv(t("bill"), esc(j.billNo))}${kv(t("location"), esc(locText(g, j)))}
    ${moving ? kv(t("speed"), esc(g.speedKmh + " km/h · " + hhmm(g.lastPing))) + kv(t("remaining"), esc(g.distanceRemainingKm + " km")) + kv(t("eta"), esc(hhmm(g.predictedEta) + (g.delayMinutes > 0 ? ` (+${g.delayMinutes} ${t("delay_min")})` : ""))) : ""}
    ${j.vehicle.plate ? kv(t("vehicle"), esc([j.vehicle.plate, j.vehicle.type].filter(Boolean).join(" · "))) + kv(t("driver"), esc(j.driver.name)) : ""}
    ${kv(t("pod"), p.podStatus === "RECEIVED" ? t("received") + ", " + hhmm(p.signedAt) : t("not_yet"))}
    ${v.invoiceNo ? kv(t("f_invst"), t("inv_prep")) : ""}</dl>${trkBadge(e)}</div>`;
}
const trackIn = () => `<form class="trackin" id="trackform"><input id="billin" inputmode="numeric" maxlength="13" placeholder="${t("track_ph")}" value="${esc(TK.bill)}" aria-label="${t("track_ph")}"><button type="submit" ${TK.busy ? "disabled" : ""}>${t("track_btn")}</button></form>`;
const CHAT = {
  BOOKED: [{ me: 1, en: "Hi, please book a full truck load: 18 pallets of packed food, Chiang Mai to Bang Na, tomorrow.", th: "สวัสดีค่ะ ขอจองรถเต็มคัน อาหารแปรรูป 18 พาเลท เชียงใหม่ไปบางนา พรุ่งนี้ค่ะ", tm: "16:42" },
    { en: "Booking received. Bill no 2611120457018.", th: "รับงานแล้ว เลขบิล 2611120457018", link: 1, tm: "16:42" }],
  DISPATCHED: [{ en: "Truck assigned, pickup 06:35.", th: "จัดรถแล้ว รับสินค้า 06:35", tm: "06:10" }],
  IN_TRANSIT: [{ tag: 1, en: "Running about 75 min late, new ETA 16:45. No need to call: track it live here.", th: "ล่าช้าประมาณ 75 นาที ETA ใหม่ 16:45 ไม่ต้องโทรถาม ติดตามสดได้ที่นี่", link: 1, tm: "13:11" }],
  DELIVERED: [{ en: "Delivered 16:40, signed by receiver.", th: "ส่งสำเร็จ 16:40 ผู้รับลงนามแล้ว", tm: "16:52" }],
  BILLED: [{ en: "Invoice being prepared.", th: "กำลังออกใบแจ้งหนี้", tm: "17:06" }],
};
const REASON_TH = { "Fuel surcharge not on quote": "ค่าธรรมเนียมน้ำมันไม่อยู่ในใบเสนอราคา" };
function noticeFor(ex, r) { // customer-facing text for an exception raised by Boomi, built from the response fields
  const g = r.tracking[0], v = r.invoice[0], key = EXKEY[ex.rule];
  if (key === "E1") return { key, link: 1, en: `Running about ${g.delayMinutes} min late, new ETA ${hhmm(g.predictedEta)}. No need to call: track it live here.`, th: `ล่าช้าประมาณ ${g.delayMinutes} นาที ETA ใหม่ ${hhmm(g.predictedEta)} ไม่ต้องโทรถาม ติดตามสดได้ที่นี่` };
  if (key === "E2") return { key, en: `Invoice draft ${nf(v.amountThb)} THB differs from the quote ${nf(v.quotedPriceThb)} THB by ${nf(v.varianceThb)} THB (${v.varianceReason}). Held for review before it is sent.`, th: `ร่างใบแจ้งหนี้ ${nf(v.amountThb)} บาท ต่างจากใบเสนอราคา ${nf(v.quotedPriceThb)} บาท อยู่ ${nf(v.varianceThb)} บาท (${REASON_TH[v.varianceReason] || v.varianceReason}) กักไว้ตรวจสอบก่อนส่ง` };
  return { key: "", en: String(ex.detail || ex.rule), th: String(ex.detail || ex.rule) };
}
function msgsFor(stage, last) { // static story bubbles, or bubbles built from the Track answer for that stage
  const e = TK.res[stage], base = CHAT[stage];
  if (!e || !shapeOK(e)) return base;
  const r = e.jobPackage.jobRecord, tm = base[base.length - 1].tm, out = [];
  if (stage === "BOOKED") out.push(base[0]);
  out.push({ en: r.customerStatus, th: r.customerStatusTh || r.customerStatus, tm, link: stage === "BOOKED" ? 1 : 0 });
  if (last) e.jobPackage.audit.exceptions.forEach((ex) => out.push({ tag: 1, ...noticeFor(ex, r), tm }));
  return out;
}
function chatHTML(upto, newest) {
  const out = [];
  STAGES.slice(0, upto + 1).forEach((s, si) => msgsFor(s, si === upto).forEach((m) => out.push(`<div class="msg ${m.me ? "me" : "them"}${si === newest ? "" : " static"}">${m.tag ? `<span class="tag">${t("trk_notice")}${m.key ? " · " + m.key : ""}</span><br>` : ""}${esc(L(m))}${m.link ? `<br><span class="lnk">${t("trk_link")}</span>` : ""}<span class="tm">${m.tm}</span></div>`)));
  return (out.length ? `<div class="who">${esc(BRAND.name)}</div>` : '') + out.join("") || `<div class="msg them static mut">${t("ready")}</div>`;
}

/* --- Boomi canvas --- */
const SH = [
  { id: "trig", ty: "trig", x: 48, y: 80, l1: "Trigger: Control Tower", l2: "event (Boomi ExecutionRequest API)" },
  { id: "start", ty: "start", x: 160, y: 80, l1: "Start", l2: "" },
  { id: "set", ty: "set", x: 272, y: 80, l1: "Set Properties", l2: "DPP_JOB_NO, DPP_STAGE" },
  { id: "pc1", ty: "call", x: 384, y: 80, l1: "Process Call", l2: "TMS_GetJob_SimSubprocess" },
  { id: "cap1", ty: "set", x: 496, y: 80, l1: "Set Properties", l2: "Capture TMS" },
  { id: "pc2", ty: "call", x: 608, y: 80, l1: "Process Call", l2: "GPS_GetPosition_SimSubprocess" },
  { id: "cap2", ty: "set", x: 720, y: 80, l1: "Set Properties", l2: "Capture GPS" },
  { id: "pc3", ty: "call", x: 60, y: 215, l1: "Process Call", l2: "POD_GetProof_SimSubprocess" },
  { id: "cap3", ty: "set", x: 188, y: 215, l1: "Set Properties", l2: "Capture POD" },
  { id: "pc4", ty: "call", x: 316, y: 215, l1: "Process Call", l2: "ACC_GetInvoice_SimSubprocess" },
  { id: "cap4", ty: "set", x: 444, y: 215, l1: "Set Properties", l2: "Capture Invoice" },
  { id: "asm", ty: "msg", x: 572, y: 215, l1: "Message", l2: "Assemble Record" },
  { id: "rules", ty: "rules", x: 700, y: 215, l1: "Business Rules", l2: "R1 ETA, R2 Invoice" },
  { id: "pkgA", ty: "msg", x: 260, y: 360, l1: "Message", l2: "Package: NO_EXCEPTIONS" },
  { id: "map", ty: "map", x: 150, y: 470, l1: "Map", l2: "JobExceptions_XmlToJson_Map" },
  { id: "notify", ty: "notify", x: 290, y: 470, l1: "Notify", l2: "Log exceptions" },
  { id: "pkgR", ty: "msg", x: 430, y: 470, l1: "Message", l2: "Package: EXCEPTIONS_FOUND" },
  { id: "ret", ty: "ret", x: 640, y: 415, l1: "Return Documents", l2: "" },
];
const hz = (a, b) => { const A = SH.find((s) => s.id === a), B = SH.find((s) => s.id === b); return `M${A.x + 27} ${A.y} H${B.x - 31}`; };
const ED = [
  ["e0", hz("trig", "start")], ["e1", hz("start", "set")], ["e2", hz("set", "pc1")], ["e3", hz("pc1", "cap1")], ["e4", hz("cap1", "pc2")], ["e5", hz("pc2", "cap2")],
  ["w1", "M747 80 H800 V162 H20 V215 H29"], ["e6", hz("pc3", "cap3")], ["e7", hz("cap3", "pc4")], ["e8", hz("pc4", "cap4")], ["e9", hz("cap4", "asm")], ["e10", hz("asm", "rules")],
  ["w2", "M727 215 H812 V305 H20 V360"], ["tA", "M20 360 H229"], ["tR", "M20 360 V470 H119"], ["e11", hz("map", "notify")], ["e12", hz("notify", "pkgR")],
  ["rA", "M287 360 H640 V384"], ["rR", "M457 470 H570 V415 H609"],
];
const SEQ = [["trig", []], ["start", ["e0"]], ["set", ["e1"]], ["pc1", ["e2"]], ["cap1", ["e3"]], ["pc2", ["e4"]], ["cap2", ["e5"]], ["pc3", ["w1"]], ["cap3", ["e6"]], ["pc4", ["e7"]], ["cap4", ["e8"]], ["asm", ["e9"]], ["rules", ["e10"]]];
const SEQ_R = [["map", ["w2", "tR"]], ["notify", ["e11"]], ["pkgR", ["e12"]], ["ret", ["rR"]]], SEQ_A = [["pkgA", ["w2", "tA"]], ["ret", ["rA"]]];
const ICON = {
  trig: "M2-9L-5 1H0L-2 9 5-1H0Z", start: "M-5-7L8 0-5 7Z", set: "M-8-4H8M-8 4H8M-3-6v4M3 2v4", call: "M-9-7h18v14h-18ZM-4 0h8M0-3v6", msg: "M-9-6h18v12h-18ZM-9-6L0 1 9-6", rules: "M0-9L9 0 0 9-9 0ZM0-3v3M0 3v.5",
  map: "M-9-4H3M0-7L4-4 0-1M-9 4H3M0 1L4 4 0 7", notify: "M-6 5H6L4 0V-3A4 4 0 0 0 -4 -3V0ZM-2 8h4", ret: "M-7-7h14v14h-14ZM-3 0h6M1-3l3 3-3 3",
};
const COL = { trig: BRAND.theme.brand, start: "#2e9e6b", set: "#6c7a89", call: "#3C8DBC", msg: "#7B5EA7", rules: "#D92D20" /* exception decisions: status red, not brand */, map: "#3C8DBC", notify: "#e8a400", ret: "#333" };
const wrapLbl = (s, max = 20) => { const out = []; let cur = ""; (s.match(/[^_ ]+[_ ]?/g) || []).forEach((w) => { if ((cur + w).length > max && cur) { out.push(cur); cur = w; } else cur += w; }); if (cur) out.push(cur); return out; };
function canvasHTML(p) {
  const ed = ED.map(([id, d]) => `<path class="edge" id="${p}-e-${id}" d="${d}" marker-end="url(#${p}-ar)"/>`).join("");
  const sh = SH.map((s) => {
    const lines = [s.l1, ...wrapLbl(s.l2, s.id === "trig" ? 22 : 20)], lft = s.id === "trig"; // the trigger label is left-aligned so it cannot run off the canvas edge
    const lab = lines.map((ln, i) => `<text class="${i ? "lb2" : "lb1"}" x="${lft ? -27 : 0}" y="${42 + i * 13}" text-anchor="${lft ? "start" : "middle"}">${esc(ln)}</text>`).join("") + (lft ? "<title>Trigger: Control Tower event (Boomi ExecutionRequest API)</title>" : "");
    const extra = s.id === "rules" ? `<g class="xflag" id="${p}-x1" transform="translate(40,-36)"><rect width="26" height="16" rx="3"/><text x="13" y="12" text-anchor="middle">E1</text></g><g class="xflag" id="${p}-x2" transform="translate(40,-18)"><rect width="26" height="16" rx="3"/><text x="13" y="12" text-anchor="middle">E2</text></g>` : "";
    return `<g class="shape" id="${p}-n-${s.id}" transform="translate(${s.x},${s.y})">${s.id === "trig" ? '<circle class="trpulse" r="34"/>' : ""}<rect class="bx" x="-27" y="-27" width="54" height="54" rx="10"/>
      <path class="ico" d="${ICON[s.ty]}" stroke="${COL[s.ty]}" ${s.ty === "ret" ? "" : ""}/>${lab}
      <g class="bdg" transform="translate(0,-38)"><rect x="-38" y="-9" width="76" height="16" rx="8"/><text x="0" y="3" text-anchor="middle" id="${p}-b-${s.id}"></text></g>${extra}</g>`;
  }).join("");
  return `<svg class="canvas cv" id="${p}-cv" viewBox="0 0 840 560" role="img" aria-label="Job_Visibility_Orchestrator">
   <defs><marker id="${p}-ar" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="7" markerHeight="7" orient="auto"><path class="arrow" d="M0 0L8 4 0 8Z"/></marker></defs>
   ${ed}<text class="btxt acc" x="30" y="352">${t("accepted")}</text><text class="btxt rej" x="30" y="490" transform="translate(0,-12)">${t("rejected")}</text>${sh}</svg>`;
}
const MS = { trig: 2, start: 3, set: 7, pc1: 312, cap1: 5, pc2: 286, cap2: 5, pc3: 241, cap3: 4, pc4: 268, cap4: 5, asm: 22, rules: 18, map: 31, notify: 9, pkgR: 14, pkgA: 12, ret: 6 };
const msFor = (id, stage) => MS[id] + (["pc1", "pc2", "pc3", "pc4"].includes(id) ? STAGES.indexOf(stage) * 7 : 0);
const exCount = (pkg) => (pkg && pkg.jobPackage ? pkg.jobPackage.audit.exceptions.length : 0);
const docsFor = (id, n) => (id === "map" || id === "notify" ? Math.max(1, n) : 1);
function setBadge(p, id, text) { const b = $(`#${p}-b-${id}`); if (b) b.textContent = text; }
function resetCanvas(p) { $$(`#${p}-cv .shape`).forEach((e) => e.classList.remove("active", "done", "skip")); $$(`#${p}-cv .edge`).forEach((e) => e.classList.remove("on", "done", "skip")); $$(`#${p}-cv .xflag`).forEach((e) => e.classList.remove("on")); $$(`#${p}-cv .bdg text`).forEach((e) => (e.textContent = "")); }
function showFlags(p, pkg) { const ex = pkg.jobPackage.audit.exceptions.map((e) => EXKEY[e.rule]); [1, 2].forEach((n) => $(`#${p}-x${n}`) && $(`#${p}-x${n}`).classList.toggle("on", ex.includes("E" + n))); }
function finalCanvas(p, pkg, stage) {
  resetCanvas(p); if (!pkg) return;
  const n = exCount(pkg), tail = n ? SEQ_R : SEQ_A, skipS = n ? ["pkgA"] : ["map", "notify", "pkgR"], skipE = n ? ["tA", "rA"] : ["tR", "e11", "e12", "rR"];
  [...SEQ, ...tail].forEach(([id, es]) => { $(`#${p}-n-${id}`).classList.add("done"); es.forEach((e) => $(`#${p}-e-${e}`).classList.add("done")); setBadge(p, id, `${docsFor(id, n)} doc · ${msFor(id, stage)} ms`); });
  skipS.forEach((id) => $(`#${p}-n-${id}`).classList.add("skip")); skipE.forEach((e) => $(`#${p}-e-${e}`).classList.add("skip"));
  showFlags(p, pkg);
}
const RUNTOK = {};
async function runCanvas(p, pkg, stage, speed = 1) {
  const tok = (RUNTOK[p] = (RUNTOK[p] || 0) + 1); resetCanvas(p);
  const n = exCount(pkg), tail = n ? SEQ_R : SEQ_A;
  for (const [id, es] of [...SEQ, ...tail]) {
    if (RUNTOK[p] !== tok || !$(`#${p}-cv`)) return false;
    const node = $(`#${p}-n-${id}`); es.forEach((e) => $(`#${p}-e-${e}`).classList.add("on")); node.classList.add("active");
    await sleep((id.startsWith("pc") ? 240 : 110) / speed);
    if (RUNTOK[p] !== tok || !$(`#${p}-cv`)) return false; // tab left or run superseded while waiting
    node.classList.remove("active"); node.classList.add("done"); es.forEach((e) => { const el = $(`#${p}-e-${e}`); el.classList.remove("on"); el.classList.add("done"); });
    setBadge(p, id, `${docsFor(id, n)} doc · ${msFor(id, stage)} ms`);
    if (id === "rules") { showFlags(p, pkg); const skipS = n ? ["pkgA"] : ["map", "notify", "pkgR"], skipE = n ? ["tA", "rA"] : ["tR", "e11", "e12", "rR"]; skipS.forEach((x) => $(`#${p}-n-${x}`).classList.add("skip")); skipE.forEach((e) => $(`#${p}-e-${e}`).classList.add("skip")); }
  }
  return true;
}
const totalMs = (stage, n) => [...SEQ, ...(n ? SEQ_R : SEQ_A)].reduce((a, [id]) => a + msFor(id, stage), 0);

/* ---------------- Real Boomi triggers ----------------
   Fire-and-forget: POST /api/boomi/trigger returns at once, a serial server worker runs the deployed process (about 25 s each),
   and we poll GET /api/boomi/trigger/:id every 2 s. The page keeps showing its own instant, SIMULATED result meanwhile. */
const TRG = { recs: [], n: 0, timer: 0, busy: false, MAX_PENDING: 8, GIVE_UP_MS: 420000 };
const trgDone = (r) => r.state === "complete" || r.state === "error";
const trgPending = () => TRG.recs.filter((r) => !trgDone(r));
const escA = (s) => esc(s).replace(/"/g, "&quot;");
const shortId = (id) => id.replace(/^execution-/, "").slice(0, 8) + "…";
const trgCls = (r) => (r.state === "submitted" ? "running" : r.state);
const trgStateText = (r) => t({ queued: "rt_queued", running: "rt_running", submitted: "rt_running", complete: "rt_done", error: "rt_error" }[r.state]);
const trgSafeLink = (r) => (r.platformLink && /^https:\/\/platform\.boomi\.com\//.test(r.platformLink) ? r.platformLink : "");
const trgExc = (r) => { // exception count compared with the simulated one
  if (r.state !== "complete" || r.exceptionCount === null || r.exceptionCount === undefined) return "";
  const ec = Number(r.exceptionCount), se = Number(r.simExc), ok = ec === se;
  return `<b>${ec}</b> ${ok ? `<i class="okt" title="${escA(t("rt_match"))}">✓</i>` : `<i class="wnt" title="${escA(t("rt_mismatch"))}">⚠ ${t("rt_sim_n")} ${se}</i>`}`;
};
function rbHTML(r) { // compact badge (stepper cell, Boomi view result row)
  if (!r) return "";
  const real = r.mode === "live";
  const id = r.executionId ? ` <code title="${escA(r.executionId)}">${esc(shortId(r.executionId))}</code>` : "";
  const exc = r.state === "complete" ? ` · ${trgExc(r)} ${t("exc_s")}` : "";
  const err = r.state === "error" ? ` title="${escA(r.error || "")}"` : "";
  return `<span class="rbp ${real ? "live" : "sim"} st-${trgCls(r)}"${err}><span class="rbh">${real ? t("rt_badge") : t("rt_simbadge")}</span><span class="rbl"><i class="dotp"></i>${trgStateText(r)}${id}${exc}</span></span>`;
}
function trgPanelHTML(nested) {
  const h = ["time", "stage", "state", "id", "dur", "exc", "kind"].map((k) => `<span>${t("rt_h_" + k)}</span>`).join("");
  return `<div class="rt${nested ? " nested" : " card gap"}" id="rt-panel">${nested ? "" : bar("flow", t("rt_title"), '<span id="rt-count"></span>')}
   <div class="rtnote small mut"><span class="rbp ${S.mode === "live" ? "live" : "sim"}"><span class="rbh">${S.mode === "live" ? t("rt_badge") : t("rt_simbadge")}</span></span> <span id="rt-note"></span></div>
   <div class="rtscroll"><div class="rthead">${h}</div><div id="rt-rows" aria-live="polite"></div></div></div>`;
}
function trgRowHTML(r) {
  const real = r.mode === "live", link = trgSafeLink(r);
  const time = new Date(r.firedAt).toTimeString().slice(0, 8);
  const idc = r.state === "error" ? `<span class="er small" title="${escA(r.error || "")}">${esc(r.error || t("rt_error"))}</span>`
    : r.executionId ? `<button class="idbtn" data-copy="${escA(r.executionId)}" data-key="${r.key}" title="${escA(t("rt_copy"))}">${Date.now() - (r.copiedAt || 0) < 1500 ? t("rt_copied") : esc(shortId(r.executionId))}</button>` : `<span class="mut">${real ? "..." : "-"}</span>`;
  const dur = r.durationMs !== null && r.durationMs !== undefined && real && r.state !== "queued" && trgDone(r) ? Math.round(r.durationMs / 100) / 10 + " s" : "-";
  return `<div class="rtr st-${trgCls(r)}"><span class="mono">${time}</span><span>${t("s_" + r.stage)}</span><span><span class="sp st-${trgCls(r)}"><i class="dotp"></i>${trgStateText(r)}</span></span>
   <span>${idc}</span><span>${dur}</span><span>${trgExc(r) || "-"}</span><span class="kind ${real ? "real" : "simk"}">${real ? t("rt_real") : t("rt_simk")}${link && r.executionId ? ` <a class="rtlink" href="${escA(link)}" target="_blank" rel="noopener noreferrer">${t("rt_open")}</a>` : ""}</span></div>`;
}
function trgPanelFill() {
  const rows = $("#rt-rows"); if (!rows) return;
  rows.innerHTML = TRG.recs.length ? TRG.recs.map(trgRowHTML).join("") : `<div class="rtempty mut small">${t("rt_empty")}</div>`;
  const n = trgPending().length; $("#rt-count") && ($("#rt-count").textContent = `${TRG.recs.length}${n ? " · " + n + " " + t("rt_active") : ""}`);
  $("#rt-note").textContent = S.mode === "live" ? t("rt_note") : t("rt_note_mock");
}
function trgRefresh() {
  trgPanelFill();
  if (S.view === "play") STAGES.forEach((_, k) => { const el = $(`[data-rb="${k}"]`); if (el) el.innerHTML = rbHTML(P.rb[k]); });
  if (S.view === "boomi" && $("#bm-rt")) $("#bm-rt").innerHTML = B.rec ? rbHTML(B.rec) : "";
}
function pulseTrigger() { ["pl", "bm"].forEach((p) => { const el = $(`#${p}-n-trig`); if (el) { el.classList.add("fire"); setTimeout(() => el.classList.remove("fire"), 1700); } }); }
function fireTrigger(stage, source) { // never blocks and never throws; returns the local record at once
  const now = Date.now();
  const dup = TRG.recs.find((r) => r.stage === stage && r.source === source && now - r.firedAt < 1500);
  if (dup) return dup;
  const rec = { key: ++TRG.n, stage, source, state: "queued", firedAt: now, simExc: exCount(S.pkgs[stage]), mode: S.mode === "live" ? "live" : "mock", executionId: null, durationMs: null, exceptionCount: null };
  TRG.recs.unshift(rec); TRG.recs.length = Math.min(TRG.recs.length, 40);
  pulseTrigger();
  if (trgPending().length > TRG.MAX_PENDING) { rec.state = "error"; rec.error = t("rt_full"); trgRefresh(); return rec; } // the server queue holds 8: skip instead of provoking a 429
  fetch("/api/boomi/trigger", { method: "POST", headers: { "Content-Type": "application/json", "X-Demo-Run": "1" }, body: JSON.stringify({ stage, jobNo: JOBS[0].no, source }) })
    .then(async (r) => { const j = await r.json().catch(() => ({})); if (!r.ok || !j.triggerId) throw new Error(j.error || t("rt_neterr")); trgMerge(rec, j); })
    .catch((e) => { rec.state = "error"; rec.error = String(e && e.message ? e.message : t("rt_neterr")).slice(0, 80); })
    .finally(() => { trgRefresh(); trgResume(); });
  trgRefresh();
  return rec;
}
function trgMerge(rec, j) { ["triggerId", "state", "mode", "executionId", "boomiStatus", "durationMs", "exceptionCount", "exceptionStatus", "platformLink", "error"].forEach((k) => { if (j[k] !== undefined && j[k] !== null) rec[k] = j[k]; }); }
async function trgTick() {
  if (TRG.busy) return; TRG.busy = true;
  try {
    await Promise.all(trgPending().map(async (r) => {
      if (Date.now() - r.firedAt > TRG.GIVE_UP_MS) { r.state = "error"; r.error = t("rt_timeout"); return; }
      if (!r.triggerId) return;
      try {
        const res = await fetch("/api/boomi/trigger/" + encodeURIComponent(r.triggerId), { cache: "no-store" });
        if (res.status === 404) { r.state = "error"; r.error = t("rt_lost"); return; }
        if (!res.ok) throw new Error("http");
        trgMerge(r, await res.json()); r.fails = 0;
      } catch { if (++r.fails > 5) { r.state = "error"; r.error = t("rt_neterr"); } }
    }));
  } finally { TRG.busy = false; }
  if (!$("#rt-panel")) return trgStop();
  trgRefresh(); if (!trgPending().length) trgStop();
}
function trgStop() { clearInterval(TRG.timer); TRG.timer = 0; }
function trgResume(now) { // poll only while a view that shows triggers is on screen
  if (TRG.timer || !$("#rt-panel") || !trgPending().length) return;
  TRG.timer = setInterval(trgTick, 2000); if (now) trgTick();
}
document.addEventListener("click", (e) => {
  const b = e.target.closest("[data-copy]"); if (!b) return;
  const txt = b.dataset.copy, rec = TRG.recs.find((r) => String(r.key) === b.dataset.key);
  const done = () => { if (rec) rec.copiedAt = Date.now(); trgPanelFill(); setTimeout(trgPanelFill, 1600); };
  if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(txt).then(done, done);
  else { const ta = document.createElement("textarea"); ta.value = txt; document.body.appendChild(ta); ta.select(); try { document.execCommand("copy"); } catch { /* ignore */ } ta.remove(); done(); }
});

/* --- Play view --- */
const P = { i: -1, auto: false, busy: false, tok: 0, timer: 0, res: {}, trig: false, rb: {}, fired: {}, shown: -1 }; // fired = stages whose real trigger already went out in this pass

/* ---------------- Track button: one real Boomi call (fast web-service path) ---------------- */
const TRACK_TIMEOUT_MS = 45000;
async function trackFetch(stage, ctx) { // always resolves with an answer: the real response, or the simulated fallback with liveError
  TK.busy = true; TK.stage = stage; TK.ctx = ctx; TK.t0 = Date.now();
  clearInterval(TK.timer); TK.timer = setInterval(() => { const el = $("#trk-sec"); if (el) el.textContent = Math.floor((Date.now() - TK.t0) / 1000); }, 500);
  const ac = new AbortController(), to = setTimeout(() => ac.abort(), TRACK_TIMEOUT_MS);
  let e;
  try {
    const r = await fetch("/api/boomi/run", { method: "POST", headers: { "Content-Type": "application/json", "X-Demo-Run": "1" }, body: JSON.stringify({ stage, jobNo: JOBS[0].no, fast: true }), signal: ac.signal });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(j.error || "HTTP " + r.status);
    if (!shapeOK(j)) throw new Error(t("trk_r_shape"));
    e = j;
  } catch (err) {
    const why = err && err.name === "AbortError" ? t("trk_r_timeout") : err instanceof TypeError ? t("trk_r_net") : String(err && err.message ? err.message : t("trk_r_net"));
    e = { mode: "mock", stage, ...MOCK0[stage], liveError: why };
  } finally { clearTimeout(to); clearInterval(TK.timer); TK.busy = false; }
  if (e.mode !== "live" && !e.liveError) e.liveError = t("trk_r_conf");
  TK.res[stage] = e; return e;
}
function trkRedraw() { // repaint the widget wherever it is on screen
  if (S.view === "customer" && $("#ct-track")) custDraw();
  else if (S.view === "play" && $("#pl-track") && !P.busy) plTrackDraw();
}
document.addEventListener("input", (e) => { if (e.target.id === "billin") TK.bill = e.target.value; });
document.addEventListener("submit", (e) => {
  const f = e.target.closest && e.target.closest("#trackform"); if (!f) return; e.preventDefault();
  const v = $("#billin").value.trim(); TK.bill = v; const old = $("#ct-err"); if (old) old.remove();
  if (TK.busy || P.busy) return;
  if (!/^\d{13}$/.test(v) || v !== JOBS[0].bill) { f.insertAdjacentHTML("afterend", `<div class="err" id="ct-err">${!/^\d{13}$/.test(v) ? t("track_err") : t("track_nf")}</div>`); return; }
  if (S.view === "play") playTrack(); else if (S.view === "customer") custTrack();
});
async function custTrack() {
  const p = trackFetch(S.stage, "customer"); custDraw(); await p; trkRedraw();
}
function playTrack() { // Track on the stage shown (stage 1 if none yet): marks it played in the stepper like Next stage, and runs the real call
  P.auto = false; clearTimeout(P.timer);
  playStage(P.i < 0 ? 0 : P.i, true);
}
function viewPlay() {
  return `<section class="wrap view"><h1 class="h1">${t("play_title")}</h1><p class="lead">${t("play_lead")}</p>
   <div class="stepper" id="stepper"></div>
   <div class="ctrl"><button class="btn" id="pl-play"></button><button class="btn ghost" id="pl-back">${ico("back")}${t("prev")}</button><button class="btn ghost" id="pl-next">${t("next")}${ico("next")}</button><button class="btn ghost" id="pl-restart">${ico("redo")}${t("restart")}</button><label class="small trgtog"><input type="checkbox" id="pl-live" ${P.trig ? "checked" : ""}> ${t("live_each")}</label><span class="beat" id="pl-beat"></span></div>
   ${trgPanelHTML(false)}
   <div class="playgrid"><div class="card">${bar("chat", t("a_cust"), "LINE")}<div class="chat" id="pl-chat"></div><div id="pl-track"></div></div>
    <div class="card">${bar("flow", t("b_boomi"), `DPP_STAGE`)}<div class="cvtab"><b>${t("bm_title")}</b><span class="dpp">DPP_STAGE = <b id="pl-dpp">-</b></span><span class="mut small" id="pl-mode"></span></div>${canvasHTML("pl")}<div class="res" id="pl-res"></div></div></div>
   <div class="card gap">${bar("doc", t("c_rec"), t("customer_status") + ": <span id=\"pl-cs\">-</span>")}<div class="pad"><div id="pl-rec"></div></div><div id="pl-exc"></div></div></section>`;
}
function plUpdate() {
  const i = P.i, st = STAGES[i], prev = STAGES[i - 1];
  $("#stepper").innerHTML = STAGES.map((s, k) => {
    const cls = k < i || (k === i && !P.busy && P.res[k]) ? "past" : "", cur = k === i ? " cur" : "", n = P.res[k] ? exCount(P.res[k]) : null;
    return `<button class="step ${cls}${cur}" data-step="${k}"><div class="dot">${cls && k !== i ? "✓" : k + 1}</div><div class="nm">${t("s_" + s)}</div><div class="ex mut">${n === null ? "&nbsp;" : t("exc_n") + ": " + n + (n ? `<span class="exb">${n === 2 ? "E1+E2" : "E1"}</span>` : "")}</div><div class="rb" data-rb="${k}">${rbHTML(P.rb[k])}</div></button>`;
  }).join("");
  $("#pl-beat").textContent = i >= 0 ? t("beat_" + st) : t("ready");
  $("#pl-play").innerHTML = (P.auto ? ico("pause") + t("pause") : ico("play") + t("play"));
  $("#pl-back").disabled = i <= 0; $("#pl-next").disabled = i >= 4;
  $("#pl-dpp").textContent = i >= 0 ? st : "-";
}
function plTrackDraw() { const el = $("#pl-track"); if (el) el.innerHTML = trackHTML(TK.busy && TK.ctx === "play" ? TK.stage : STAGES[P.shown]); }
function plShow(i, done) { // render content for stage i; done=false shows pre-run state
  const shown = done ? i : i - 1, chat = $("#pl-chat"); P.shown = shown;
  chat.innerHTML = chatHTML(shown, done ? i : -1); chat.scrollTop = chat.scrollHeight;
  plTrackDraw();
  $("#pl-rec").innerHTML = recordHTML(STAGES[shown], STAGES[shown - 1]); $("#pl-exc").innerHTML = excHTML(STAGES[shown]);
  const r = shown >= 0 && rawOf(STAGES[shown]), e = shown >= 0 && TK.res[STAGES[shown]]; $("#pl-cs").textContent = r ? csText(r) : "-";
  $("#pl-mode").textContent = done ? (e && e.mode === "live" ? t("pl_live_rec") : t("sim_vis")) : "";
  $("#pl-res").innerHTML = "";
}
async function playStage(i, track) {
  if (!$("#stepper")) return; // never run while another tab is on screen
  const tok = ++P.tok, stage = STAGES[i]; clearTimeout(P.timer);
  P.i = i; P.busy = true;
  if (P.trig && !P.fired[i]) { P.fired[i] = true; P.rb[i] = fireTrigger(stage, "play"); } // real Boomi run in the background, at most once per stage per pass
  plUpdate(); plShow(i, false); trgResume();
  let res;
  if (track) { // real call (about 5 s) while the canvas animates; the animation is illustrative, the data comes from the response
    const call = trackFetch(stage, "play"); plTrackDraw(); pulseTrigger();
    [res] = await Promise.all([call, runCanvas("pl", S.pkgs[stage] || {}, stage, 0.4)]);
  } else {
    [res] = await Promise.all([fetchRun(stage, false), runCanvas("pl", S.pkgs[stage] || {}, stage, 1)]);
    if (!TK.res[stage]) TK.res[stage] = { mode: "mock", stage, ...MOCK0[stage], playSim: true }; // step-through content is simulated and labelled so
  }
  if (tok !== P.tok) return;
  P.res[i] = res; P.busy = false;
  if (!$("#pl-cv")) return; // left the tab meanwhile: state is saved, drawing happens on return
  finalCanvas("pl", res, stage); plShow(i, true); plUpdate();
  const n = exCount(res), live = track && res.mode === "live";
  $("#pl-res").innerHTML = `<span class="ok">${t("complete")}</span><span>${t("exstat")}: <b>${esc(res.jobPackage.audit.exceptionStatus)}</b></span><span>${t("exc_n")}: <b>${n}</b></span><span class="mut small">${live ? Math.round(res.durationMs) + " ms · " + t("trk_live") : totalMs(stage, n) + " ms · " + t("simulated")}</span>${res.liveError && !track ? `<span class="small mut">${t("live_err")} ${esc(res.liveError)}</span>` : ""}`;
  if (!track && P.auto) { if (i < 4) P.timer = setTimeout(() => P.auto && playStage(i + 1), 3600); else { P.auto = false; plUpdate(); } }
}
function bindPlay() {
  plUpdate(); plShow(P.i < 0 ? 0 : P.i, P.i >= 0 && !P.busy && !!P.res[P.i]); if (P.i >= 0 && P.res[P.i]) { finalCanvas("pl", P.res[P.i], STAGES[P.i]); } if (P.i < 0) { $("#pl-chat").innerHTML = chatHTML(-1, -1); plTrackDraw(); $("#pl-rec").innerHTML = recordHTML(null); }
  $("#pl-play").onclick = () => { if (P.auto) { P.auto = false; clearTimeout(P.timer); plUpdate(); return; } P.auto = true; if (P.i < 0 || (P.i === 4 && !P.busy)) playStage(0); else if (!P.busy && P.i < 4) { plUpdate(); P.timer = setTimeout(() => playStage(P.i + 1), 500); } else plUpdate(); };
  $("#pl-live").onchange = (e) => { P.trig = e.target.checked; };
  trgPanelFill(); trgResume(true);
  $("#pl-next").onclick = () => P.i < 4 && playStage(P.i + 1);
  $("#pl-back").onclick = () => P.i > 0 && playStage(P.i - 1);
  $("#pl-restart").onclick = () => { P.auto = false; P.tok++; clearTimeout(P.timer); P.i = -1; P.busy = false; P.res = {}; P.rb = {}; P.fired = {}; P.shown = -1; if (!TK.busy) TK.res = {}; render(); };
  $("#stepper").onclick = (e) => { const b = e.target.closest("[data-step]"); if (b) playStage(+b.dataset.step); };
  if (qs.get("autoplay") === "1" && P.i < 0) { qs.delete("autoplay"); P.auto = true; playStage(0); }
  else if (STAGES.includes(qs.get("stage")) && P.i < 0) { const k = STAGES.indexOf(qs.get("stage")); qs.delete("stage"); playStage(k); } // deep link: ?view=play&stage=BILLED
}

/* --- Record view --- */
function viewRecord() {
  const chips = STAGES.map((s) => `<button data-rstage="${s}" aria-pressed="${S.stage === s}">${t("s_" + s)}</button>`).join("");
  const r = rawOf(S.stage), p = pk(S.stage);
  return `<section class="wrap view"><h1 class="h1">${t("rec_title")}</h1><p class="lead">${t("rec_lead")}</p><div class="tabs3">${chips}</div>
   <div class="card">${bar("doc", `${JOBS[0].no}`, t("bill") + " " + JOBS[0].bill)}
    <div class="pad grey" style="border-width:0 0 1px"><div class="row" style="flex-wrap:wrap;gap:6px 28px"><div><span class="mut small">${t("customer_status")}</span><div style="font-size:19px;font-weight:500">${esc(csText(r))}</div></div>
     <div><span class="mut small">${t("flow")}</span><div style="font-size:15px">${esc(r.flow)}</div></div><div><span class="mut small">${esc(BRAND.name)} · ${esc(r.job[0].customer.name)}</span><div style="font-size:15px">${L(NODES[0])} → ${L(NODES[5])}</div></div>
     <div style="align-self:center"><button class="btn blue sm" data-shipment="${JOBS[0].no}" data-from="record">${ico("route")}${t("sd_open")}</button></div></div></div>
    <div class="pad">${recordHTML(S.stage, STAGES[STAGES.indexOf(S.stage) - 1])}</div>${excHTML(S.stage)}</div>
   <div class="card gap">${bar("list", t("json_title"))}<pre class="json">${hl(p)}</pre></div></section>`;
}
function hl(o) {
  return JSON.stringify(o, null, 2).replace(/[&<>]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" })[c]).replace(/("(?:[^"\\]|\\.)*")(\s*:)?|\b(true|false|null)\b|(-?\d+\.?\d*)/g, (m, s, c, b, n) => (s ? (c ? `<span class="k">${s}</span>${c}` : `<span class="s">${s}</span>`) : b ? `<span class="b">${b}</span>` : `<span class="n">${n}</span>`));
}

/* --- Customer view --- */
function viewCustomer() {
  const chips = STAGES.map((s) => `<button data-cstage="${s}" aria-pressed="${S.stage === s}">${t("s_" + s)}</button>`).join("");
  return `<section class="wrap view"><h1 class="h1">${t("cust_title")}</h1><p class="lead">${t("track_hint")}</p><div class="tabs3">${chips}</div>
   <div class="custgrid"><div class="card">${bar("check", t("bar_track"))}<div id="ct-track"></div></div>
   <div class="card">${bar("chat", t("line_bar"))}<div class="chat" id="ct-chat" style="max-height:none;min-height:360px"></div></div></div></section>`;
}
function custDraw() {
  const i = STAGES.indexOf(S.stage), has = TK.res[S.stage] && !(TK.busy && TK.stage === S.stage);
  $("#ct-track").innerHTML = trackHTML(S.stage);
  $("#ct-chat").innerHTML = has ? chatHTML(i, i) : `<div class="msg them static mut">${t("trk_chat_wait")}</div>`;
}
function bindCustomer() { custDraw(); }

/* --- Boomi view --- */
const B = { running: false, burst: null, rec: null };
function viewBoomi() {
  const opts = STAGES.map((s) => `<option value="${s}" ${s === S.stage ? "selected" : ""}>${s}</option>`).join("");
  return `<section class="wrap view"><div class="boomigrid"><div class="card">${bar("flow", t("nav_boomi"), "Control Tower / " + t("bm_title"))}
    <div class="cvtab"><b>${t("bm_title")}</b><label class="small">DPP_JOB_NO <span class="dpp">${JOBS[0].no}</span></label><label class="small">DPP_STAGE <select class="sel2" id="bm-stage">${opts}</select></label>
     <button class="btn sm" id="bm-run">${ico("play")}${t("run")}</button><span class="mut small" style="margin-left:auto">${t("step_note")}</span></div>
    ${canvasHTML("bm")}<div class="res" id="bm-res"><span class="mut">DPP_STAGE = ${S.stage}</span></div><div id="bm-exc"></div><div id="bm-json"></div>${trgPanelHTML(true)}</div>
   <div class="card">${bar("bell", t("burst"), t("simulated"))}<div class="pad" style="padding-bottom:4px"><button class="btn" id="bm-burst" style="width:100%;justify-content:center">${ico("bell")}${t("burst")}</button></div>
     <svg class="gauge" viewBox="0 0 300 175" aria-hidden="true"><path d="M30 150 A120 120 0 0 1 270 150" fill="none" stroke="#e6e6e6" stroke-width="18" stroke-linecap="round"/><path id="g-arc" d="M30 150 A120 120 0 0 1 270 150" fill="none" stroke="${BRAND.theme.brand}" stroke-width="18" stroke-linecap="round" stroke-dasharray="377" stroke-dashoffset="377"/>
      <line class="needle" id="g-needle" x1="150" y1="150" x2="150" y2="52" stroke="#333" stroke-width="3" stroke-linecap="round" style="transform:rotate(-90deg)"/><circle cx="150" cy="150" r="8" fill="#333"/>
      <text x="150" y="132" text-anchor="middle" font-size="34" font-weight="600" fill="#333" id="g-val" font-family="inherit">0</text><text x="150" y="172" text-anchor="middle" font-size="12" fill="#777">${t("jobs_min")} (${t("simulated")})</text></svg>
     <div class="cells" id="cells">${"<i></i>".repeat(40)}</div>
     <div class="stats"><div>${t("processed")}<b id="s-proc">0</b></div><div>${t("centres")}<b id="s-cen">0/40</b></div><div>${t("p95")}<b id="s-p95">-</b></div><div>${t("excflag")}<b id="s-exc">0</b></div></div>
     <div class="pad small mut" style="padding-top:0"><span class="simtag">${t("simulated")}</span> ${t("burst_note")}</div></div></div></section>`;
}
async function bmRun() {
  if (B.running) return; B.running = true; const btn = $("#bm-run"); btn.disabled = true; btn.textContent = t("running");
  const stage = $("#bm-stage").value; S.stage = stage; $("#bm-res").innerHTML = `<span class="mut">${t("running_p")}...</span>`; $("#bm-exc").innerHTML = ""; $("#bm-json").innerHTML = "";
  const spin = setInterval(() => {}, 1e4);
  // Fast path (Boomi web service, a few seconds): show the REAL result. Otherwise fire a background trigger and show the simulated one.
  if (S.instant) B.rec = null; else { B.rec = fireTrigger(stage, "boomi"); trgResume(); }
  const [res] = await Promise.all([fetchRun(stage, !!S.instant), runCanvas("bm", S.pkgs[stage] || {}, stage, 1)]); clearInterval(spin);
  B.running = false; if (!$("#bm-run")) return; btn.disabled = false; btn.innerHTML = ico("play") + t("run");
  finalCanvas("bm", res, stage); const n = exCount(res);
  $("#bm-res").innerHTML = `<span class="ok">${t("complete")}</span>${res.via === "wss" ? `<span class="pill live">${t("bm_real_ws")}</span>` : `<span class="simtag">${t("sim_vis")}</span>`}<span>${t("exstat")}: <b>${esc(res.jobPackage.audit.exceptionStatus)}</b></span><span class="mut small">${res.via === "wss" ? res.durationMs : totalMs(stage, n)} ms</span><span id="bm-rt">${B.rec ? rbHTML(B.rec) : ""}</span><button class="btn ghost sm" id="bm-jb" style="margin-left:auto">${t("show_json")}</button>`;
  $("#bm-exc").innerHTML = excHTML(stage);
  $("#bm-jb").onclick = () => { const j = $("#bm-json"); j.innerHTML = j.innerHTML ? "" : `<pre class="json">${hl(res.jobPackage)}</pre>`; $("#bm-jb").textContent = j.innerHTML ? t("hide_json") : t("show_json"); };
}
function bmBurst() {
  if (B.burst) { clearInterval(B.burst.iv); B.burst = null; $("#bm-burst").innerHTML = ico("bell") + t("burst"); return; }
  const cells = $$("#cells i"), ids = SH.map((s) => s.id).filter((id) => id !== "pkgA");
  finalCanvas("bm", { jobPackage: { audit: { exceptions: [{ rule: "ETA within delay threshold" }] } } }, "IN_TRANSIT");
  const st = { tick: 0, proc: 0, exc: 0 }; $("#bm-burst").textContent = t("burst_stop");
  st.iv = setInterval(() => {
    st.tick++; const ph = st.tick / 90, rate = Math.round(2800 * Math.min(1, ph * 2.2) * (ph > .85 ? Math.max(0, (1 - ph) / .15) : 1) * (.94 + Math.random() * .06));
    const per = rate / 600; st.proc += per; st.exc += per * .06; let on = 0;
    cells.forEach((c) => { const f = Math.random() < Math.min(.92, rate / 3000); c.classList.toggle("on", f); on += f; });
    $("#g-val").textContent = nf(rate); $("#g-needle").style.transform = `rotate(${-90 + 180 * Math.min(1, rate / 3000)}deg)`; $("#g-arc").style.strokeDashoffset = 377 * (1 - Math.min(1, rate / 3000));
    $("#s-proc").textContent = nf(Math.round(st.proc)); $("#s-cen").textContent = on + "/40"; $("#s-exc").textContent = nf(Math.round(st.exc)); $("#s-p95").textContent = rate ? 380 + Math.round(rate / 40) : "-";
    ids.forEach((id, k) => { const n = $(`#bm-n-${id}`); n.classList.toggle("active", (st.tick + k) % ids.length < 3); setBadge("bm", id, nf(Math.round(st.proc)) + " docs"); });
    if (st.tick >= 90) { clearInterval(st.iv); B.burst = null; $("#bm-burst").innerHTML = ico("bell") + t("burst"); $$("#bm-cv .shape").forEach((n) => n.classList.remove("active")); cells.forEach((c) => c.classList.remove("on")); }
  }, 100);
  B.burst = st;
}
function bindBoomi() {
  $("#bm-run").onclick = bmRun; $("#bm-burst").onclick = bmBurst; $("#bm-stage").onchange = (e) => (S.stage = e.target.value);
  const r = S.pkgs[S.stage]; if (r) finalCanvas("bm", r, S.stage);
  trgPanelFill(); trgResume(true);
}

/* ---------------- Router ---------------- */
let shownView = "";
function render() {
  if (shownView === "play" && S.view !== "play") { P.auto = false; clearTimeout(P.timer); } // leaving Play never leaves an autoplay timer behind
  if (shownView === "shipment" && S.view !== "shipment") shStop(); // leaving Shipment detail aborts its Boomi call and timers
  hmStop(); if (shownView === "heatmap" && S.view !== "heatmap") HM.sel = ""; // leaving the heatmap stops its simulation timer and closes its drawer
  shownView = S.view; trgStop(); cancelAnimationFrame(raf); if (B.burst) { clearInterval(B.burst.iv); B.burst = null; }
  renderChrome(); const m = $("#main");
  if (S.view === "tower") { m.innerHTML = viewTower(); fillJobs(); fillSel(); startMap(); countUp(); }
  else if (S.view === "play") { m.innerHTML = viewPlay(); bindPlay(); }
  else if (S.view === "record") { m.innerHTML = viewRecord(); }
  else if (S.view === "customer") { m.innerHTML = viewCustomer(); bindCustomer(); }
  else if (S.view === "forecast") { m.innerHTML = viewForecast(); bindForecast(); }
  else if (S.view === "heatmap") { m.innerHTML = viewHeatmap(); bindHeatmap(); }
  else if (S.view === "shipment") { m.innerHTML = viewShipment(); bindShipment(); }
  else { m.innerHTML = viewBoomi(); bindBoomi(); }
}
document.addEventListener("click", (e) => {
  const rs = e.target.closest("[data-rstage]"), cs = e.target.closest("[data-cstage]");
  if (rs) { S.stage = rs.dataset.rstage; render(); }
  if (cs) { S.stage = cs.dataset.cstage; render(); }
});
(async () => {
  try { const all = await (await fetch("/api/mock/job")).json(); STAGES.forEach((s) => (S.pkgs[s] = MOCK0[s] = { mode: "mock", stage: s, ...all[s] })); } catch { /* server offline: views show empty */ }
  try { const st = await (await fetch("/api/boomi/status")).json(); S.mode = st.mode; S.instant = !!st.instant; } catch { /* keep mock */ }
  P.trig = S.mode === "live"; // real triggers default ON only when the server is connected to Boomi
  render();
})();
