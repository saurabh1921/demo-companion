/* Delivery forecast screen (?view=forecast). Loaded before app.js; uses its helpers (t, L, esc, escA, hhmm, nf, ico, bar, $) only at call time.
   One Predict press = one real Boomi call (POST /api/boomi/forecast). Everything from the server is shape-checked (checkForecast) and escaped before it is drawn. */
"use strict";
const FC = { chip: "in1h", dt: "", storm: false, busy: false, t0: 0, timer: 0, res: null, err: "" };
const FC_TIMEOUT_MS = 30000; // the server's own web-service timeout is 25 s, so the server always answers first
const BKK_MS = 7 * 36e5, HOUR_MS = 36e5;
const bkkStr = (ms) => new Date(ms + BKK_MS).toISOString().slice(0, 16); // yyyy-MM-ddTHH:mm in Bangkok time, whatever the browser's time zone is
const bkkMs = (s) => Date.parse(s + ":00+07:00");
const nowMin = () => Math.floor(Date.now() / 6e4) * 6e4;
const fill = (s, o) => s.replace(/\{(\w+)\}/g, (_, k) => (k in o ? o[k] : "")); // values passed in are already safe (numbers, escaped text)
const CHIPS = ["in1h", "tonight", "t5", "t8"];
function chipVal(k) {
  const n = nowMin();
  if (k === "in1h") return bkkStr(n + HOUR_MS);
  if (k === "tonight") return bkkStr(n).slice(0, 10) + "T20:00";
  return bkkStr(n + 24 * HOUR_MS).slice(0, 10) + (k === "t5" ? "T05:00" : "T08:00");
}
const chipOk = (k) => bkkMs(chipVal(k)) > nowMin(); // "Tonight 20:00" is not offered once it has passed
const dshort = (iso) => `${+iso.slice(8, 10)} ${L(MONTHS)[+iso.slice(5, 7) - 1] || ""}`;
const fmtDur = (m) => { m = Math.round(Math.abs(Number(m))); const h = Math.floor(m / 60); return (h ? `${h} ${t("fc_h")} ` : "") + `${m % 60} ${t("fc_min")}`; };
const lit = (n) => nf(Math.round(Number(n) * 10) / 10);
const PSHORT = { ecmwf_ifs025: "ECMWF", gfs_seamless: "GFS", icon_seamless: "ICON" };
const pshort = (p) => esc(PSHORT[p.id] || p.name.slice(0, 6));
const stLabel = (v) => t("fc_s_" + v); // v is one of LIVE / SIMULATED / UNAVAILABLE
const wxName = (code, mm) => (code >= 95 ? "storm" : code === 45 || code === 48 ? "fog" : mm >= 0.5 || (code >= 51 && code <= 67) || (code >= 80 && code <= 82) ? "rain" : code === 0 || code === 1 ? "sun" : "cloud");
const wxIco = (code, mm) => `<span class="wxi ${wxName(code, mm)}">${ico(wxName(code, mm))}</span>`;
const segName = (s) => (S.lang === "th" && SEG_TH[s.id]) || s.name;
const riskBadge = (r) => `<span class="rk rk-${r}">${t("fc_risk_" + r)}</span>`;

/* ---------------- view ---------------- */
function viewForecast() {
  const chips = CHIPS.map((k) => `<button data-fcchip="${k}" aria-pressed="${FC.chip === k}" ${chipOk(k) ? "" : "disabled"}>${t("fc_chip_" + k)}</button>`).join("");
  if (!FC.dt || FC.chip === "in1h") FC.dt = chipVal("in1h");
  const n = nowMin();
  return `<section class="wrap view"><h1 class="h1">${t("fc_title")}</h1><p class="lead">${t("fc_lead")}</p>
   <div class="card">${bar("route", t("fc_from") + " → " + t("fc_to"), "695 km")}
    <div class="pad fcpick">
     <div class="small mut">${t("fc_from")} → ${t("fc_to")} · 695 km · Hwy 11, 117, 32, 1 <span class="simtag">${t("fc_route_note")}</span></div>
     <div class="fcrow"><span class="fclab">${t("fc_depart")}</span><div class="tabs3" style="margin:0">${chips}</div>
      <input type="datetime-local" id="fc-dt" value="${escA(FC.dt)}" min="${bkkStr(n)}" max="${bkkStr(n + 48 * HOUR_MS)}" step="60" aria-label="${escA(t("fc_depart"))}"><span class="small mut">${t("fc_range_hint")}</span></div>
     <div class="fcrow"><label class="trgtog fcstorm"><input type="checkbox" id="fc-storm" ${FC.storm ? "checked" : ""}> <b>${t("fc_storm")}</b> <span class="simtag">${t("fc_s_SIMULATED")}</span> <span class="small mut">${t("fc_storm_d")}</span></label>
      <button class="btn" id="fc-go"></button><span class="err" id="fc-err" style="margin:0" role="alert"></span></div>
    </div></div>
   <div id="fc-out"></div></section>`;
}
function fcButton() {
  const b = $("#fc-go"); if (!b) return;
  b.disabled = FC.busy;
  b.innerHTML = FC.busy ? `${t("fc_predicting")} <b id="fc-sec">${Math.floor((Date.now() - FC.t0) / 1000)}</b> ${t("trk_sec")}` : ico("play") + t("fc_predict");
  const e = $("#fc-err"); if (e) e.textContent = FC.err;
}
function bindForecast() {
  fcButton(); fcOut();
  $("#fc-go").onclick = fcPredict;
  $("#fc-storm").onchange = (e) => { FC.storm = e.target.checked; };
  $("#fc-dt").onchange = (e) => { FC.dt = e.target.value; FC.chip = ""; $$("[data-fcchip]").forEach((b) => b.setAttribute("aria-pressed", "false")); };
  $$("[data-fcchip]").forEach((b) => (b.onclick = () => { FC.chip = b.dataset.fcchip; FC.dt = chipVal(FC.chip); $("#fc-dt").value = FC.dt; $$("[data-fcchip]").forEach((x) => x.setAttribute("aria-pressed", x === b)); }));
  if (qs.get("predict") === "1" && !FC.res && !FC.busy) { qs.delete("predict"); sync(); fcPredict(); } // deep link: ?view=forecast&predict=1
}

/* ---------------- one Predict press = one Boomi call ---------------- */
async function fcPredict() {
  if (FC.busy) return;
  const v = FC.chip === "in1h" ? chipVal("in1h") : FC.dt, n = nowMin(), ms = /^\d{4}-\d\d-\d\dT\d\d:\d\d$/.test(v || "") ? bkkMs(v) : NaN;
  FC.err = "";
  if (!(ms >= n) || ms > n + 48 * HOUR_MS) { FC.err = t("fc_err_range"); fcButton(); return; }
  FC.dt = v; if ($("#fc-dt")) $("#fc-dt").value = v;
  FC.busy = true; FC.t0 = Date.now(); fcButton(); fcOut();
  clearInterval(FC.timer); FC.timer = setInterval(() => { const el = $("#fc-sec"); if (el) el.textContent = Math.floor((Date.now() - FC.t0) / 1000); }, 500);
  const ac = new AbortController(), to = setTimeout(() => ac.abort(), FC_TIMEOUT_MS), asked = { departAt: v, scenario: FC.storm ? "STORM" : "NONE" };
  let res = null;
  try {
    const r = await fetch("/api/boomi/forecast", { method: "POST", headers: { "Content-Type": "application/json", "X-Demo-Run": "1" }, body: JSON.stringify(asked), signal: ac.signal });
    const j = await r.json().catch(() => ({}));
    if (r.status === 409 || r.status === 429) FC.err = t("fc_err_busy"); // keep the previous result, nothing was asked of Boomi
    else if (r.status === 400 || r.status === 403) FC.err = String(j.error || "HTTP " + r.status).slice(0, 120);
    else {
      if (!r.ok) throw new Error(j.error || "HTTP " + r.status);
      if (!j || !j.forecast || checkForecast(j.forecast)) throw new Error(t("trk_r_shape"));
      res = { mode: j.mode === "live" ? "live" : "mock", durationMs: Number(j.durationMs) || 0, liveError: String(j.liveError || "").slice(0, 160), forecast: j.forecast };
    }
  } catch (err) {
    res = { mode: "mock", durationMs: 0, forecast: FORECAST_SAMPLE, liveError: err && err.name === "AbortError" ? t("fc_r_timeout") : err instanceof TypeError ? t("trk_r_net") : String(err && err.message ? err.message : t("trk_r_net")) };
  } finally { clearTimeout(to); clearInterval(FC.timer); FC.busy = false; }
  if (res) { if (res.mode !== "live" && !res.liveError) res.liveError = "not configured on this server"; res.asked = asked; FC.res = res; }
  if (S.view === "forecast") { fcButton(); fcOut(); }
}

/* ---------------- result ---------------- */
function fcOut() {
  const o = $("#fc-out"); if (!o) return;
  if (FC.busy && !FC.res) { o.innerHTML = `<div class="card gap"><div class="track"><div class="trkwait" role="status"><span class="trkbar"><i></i></span><span>${t("fc_predicting")}</span></div></div></div>`; return; }
  if (!FC.res) { o.innerHTML = `<p class="mut gap">${t("fc_press")}</p>`; return; }
  const r = FC.res, f = r.forecast, live = r.mode === "live";
  const wxS = live ? f.sources.weather : "SIMULATED", trS = "SIMULATED"; // a sample is never shown as live, whatever its own sources field says
  const le = r.liveError === "not configured on this server" ? t("trk_r_conf") : esc(r.liveError || "");
  const banner = live ? `<div class="trkbadge live"><i></i>${t("fc_live")} - ${nf(Math.round(r.durationMs))} ms - ${t("trk_ws")}</div>`
    : `<div class="trkbadge sim">${fill(t("fc_sim_banner"), { r: le, d: `${dshort(f.departAt)} ${hhmm(f.departAt)}` })}</div>`;
  const storm = f.scenario === "STORM" ? `<div class="trkbadge sim">${t("fc_storm_banner")}</div>` : "";
  o.innerHTML = `<div class="gap fcbanners">${banner}${storm}</div>${fcHead(f)}
   <div class="card gap">${bar("route", t("fc_segs"), `${t("fc_weather")}: ${stLabel(wxS)} · ${t("fc_traffic")}: ${stLabel(trS)}`)}<div class="fcsegs">${fcSegs(f)}</div></div>
   <div class="card gap">${bar("flow", t("fc_prov"), `${t("fc_weather")}: ${stLabel(wxS)}`)}<div class="fcprovs">${fcProviders(f)}</div></div>
   <div class="fc2 gap"><div class="card">${bar("list", t("fc_delay"), `${t("fc_traffic")}: ${stLabel(trS)}`)}${fcDelay(f)}</div>${fcFuel(f, live)}</div>
   <div class="card gap">${bar("next", t("fc_alt"), t("fc_calc"))}${fcAlts(f)}</div>
   <div class="card gap">${bar("doc", t("fc_src"))}${fcSources(f, r, wxS)}</div>`;
}
function fcHead(f) {
  const e = f.eta, p50 = Date.parse(e.p50), pr = Date.parse(f.promisedBy), diff = Math.round((p50 - pr) / 6e4);
  const cmp = fill(t(diff > 0 ? "fc_late" : "fc_early"), { m: fmtDur(diff) });
  const pts = [Date.parse(e.earliest), Date.parse(e.latest), p50, pr], tr = e.trafficOnly ? Date.parse(e.trafficOnly) : NaN;
  if (isFinite(tr)) pts.push(tr);
  const lo = Math.min(...pts), hi = Math.max(...pts), span = Math.max(hi - lo, 30 * 6e4), a = lo - span * 0.2, b = lo + span * 1.2;
  const pos = (x) => (((x - a) / (b - a)) * 100).toFixed(1), ea = Date.parse(e.earliest), la = Date.parse(e.latest);
  const bw = Math.max(0.8, ((la - ea) / (b - a)) * 100).toFixed(1);
  return `<div class="card gap fchead">${bar("check", t("fc_eta"), riskBadge(f.onTimeRisk).replace("rk ", "rk inbar "))}
   <div class="pad"><div class="fcbig"><div><div class="small mut">${t("fc_eta")}</div><div class="fceta">${hhmm(e.p50)} <small>${dshort(e.p50)}</small></div><div class="small ${diff > 0 ? "fclate" : "fcok"}">${cmp}</div></div>
    <div><div class="small mut">${t("fc_range")}</div><div class="fcmid">${hhmm(e.earliest)} - ${hhmm(e.latest)}</div><div class="small mut">${t("fc_promised")} ${hhmm(f.promisedBy)} (${dshort(f.promisedBy)})</div></div>
    <div><div class="small mut">${t("fc_transit")}</div><div class="fcmid">${fmtDur(e.transitMinutesP50)}</div><div class="small mut">${t("fc_depart")}: ${hhmm(f.departAt)} (${dshort(f.departAt)})</div></div>
    <div><div class="small mut">${t("fc_risk_cap")}</div><div style="margin-top:4px">${riskBadge(f.onTimeRisk)}</div></div></div>
   <div class="rng" role="img" aria-label="${escA(t("fc_range") + " " + hhmm(e.earliest) + " - " + hhmm(e.latest) + ", " + t("fc_promised") + " " + hhmm(f.promisedBy))}">
    <i class="trk"></i><i class="band" style="left:${pos(ea)}%;width:${bw}%"></i>${isFinite(tr) ? `<i class="tk" style="left:${pos(tr)}%" title="${escA(t("fc_lg_traffic") + " " + hhmm(e.trafficOnly))}"></i>` : ""}
    <i class="dot" style="left:${pos(p50)}%"></i><i class="prom" style="left:${pos(pr)}%"></i><span class="pl" style="left:${pos(pr)}%">${t("fc_lg_prom")} ${hhmm(f.promisedBy)}</span>
    <span class="el" style="left:${pos(ea)}%">${hhmm(e.earliest)}</span><span class="ll" style="left:${pos(la)}%">${hhmm(e.latest)}</span></div>
   <div class="fcleg small mut"><span><i class="dot"></i>${t("fc_lg_p50")} ${hhmm(e.p50)}</span><span><i class="bd"></i>${t("fc_lg_band")}</span><span><i class="pm"></i>${t("fc_lg_prom")}</span>${isFinite(tr) ? `<span><i class="tkl"></i>${t("fc_lg_traffic")} ${hhmm(e.trafficOnly)}</span>` : ""}</div></div></div>`;
}
function fcSegs(f) {
  return f.segments.map((s) => {
    const wx = f.providers.map((p) => {
      const mm = s.weather.precipMm[p.id], c = s.weather.code[p.id];
      if (!p.available || mm === undefined || mm === null) return `<span class="wxr off"><i>${pshort(p)}</i> -</span>`;
      return `<span class="wxr">${wxIco(c, mm)}<i>${pshort(p)}</i> ${nf(mm)} mm</span>`;
    }).join("");
    return `<div class="seg tl-${s.trafficLevel}"><div class="sh"><span class="sn">${nf(s.seq)}</span><span class="tlb">${t("fc_tl_" + s.trafficLevel)} ×${nf(s.trafficFactor)}</span></div>
     <div class="sname">${esc(segName(s))}</div><div class="small mut">${esc(s.road)} · ${nf(s.km)} km</div>
     <div class="smin"><b>${hhmm(s.enterAt)}</b> → ${hhmm(s.exitAt)}<br>${nf(s.minutes)} ${t("fc_min")}</div>
     ${Number(s.roadworksMin) > 0 ? `<div class="rw">${ico("warn")}${t("fc_rw")} +${nf(s.roadworksMin)} ${t("fc_min")}</div>` : ""}
     ${typeof s.fuelLitres === "number" ? `<div class="sfuel">${lit(s.fuelLitres)} ${t("fc_l")}${typeof s.terrainFactor === "number" && s.terrainFactor > 1 ? ` <span class="small mut">(${t("fc_f_terrain")} ×${nf(s.terrainFactor)})</span>` : ""}</div>` : ""}
     <div class="wx">${wx}</div><div class="small wrk">${t("fc_wrisk")}: <b class="wr-${s.weather.risk}">${t("fc_risk_" + s.weather.risk)}</b></div></div>`;
  }).join("");
}
function fcProviders(f) {
  return f.providers.map((p) => {
    if (!p.available) return `<div class="fcprov off"><div class="pn">${esc(p.name)}</div><div class="small">${t("fc_prov_unav")}</div></div>`;
    const med = p.eta === f.eta.p50;
    return `<div class="fcprov"><div class="pn">${esc(p.name)}${med ? ` <span class="chip transit">${t("fc_median")}</span>` : ""}</div>
     <div class="pe">${hhmm(p.eta)} <small>${dshort(p.eta)}</small></div><div class="small">${fmtDur(p.transitMinutes)}</div>
     <div class="small mut">${Number(p.weatherMin) >= 0 ? "+" : "-"}${nf(Math.abs(p.weatherMin))} ${t("fc_min")} ${t("fc_wmin")}</div><div class="small mut">${t("fc_maxrain")} ${nf(p.maxPrecipMm)} mm</div>
     ${typeof p.fuelLitres === "number" ? `<div class="small mut">${t("fc_fuel")} ${lit(p.fuelLitres)} ${t("fc_l")}</div>` : ""}</div>`;
  }).join("");
}
function stacked(items, unit) { // items: [key, label, value, css colour]; one stacked bar plus a legend that carries the numbers
  const tot = items.reduce((a, i) => a + Math.max(0, i[2]), 0) || 1;
  return `<div class="stk" role="img" aria-label="${escA(items.map((i) => i[1] + " " + nf(i[2]) + " " + unit).join(", "))}">${items.filter((i) => i[2] > 0).map((i) => `<i style="flex:${(i[2] / tot).toFixed(4)} 1 0;background:${i[3]}" title="${escA(i[1])}"></i>`).join("")}</div>
   <div class="fcleg2">${items.map((i) => `<span><i style="background:${i[3]}"></i>${i[1]} <b>${nf(i[2])}</b> ${unit}</span>`).join("")}</div>`;
}
function fcDelay(f) {
  const d = f.delayBreakdown, tot = d.baseDriveMin + d.trafficMin + d.weatherMin + d.roadworksMin + d.restMin;
  return `<div class="pad">${stacked([["b", t("fc_d_base"), d.baseDriveMin, "#5b6b7b"], ["t", t("fc_d_traffic"), d.trafficMin, "var(--amber)"], ["w", t("fc_d_weather"), d.weatherMin, "var(--blue)"], ["r", t("fc_d_rw"), d.roadworksMin, "var(--violet)"], ["z", t("fc_d_rest"), d.restMin, "#b9c2cb"]], t("fc_min"))}
   <div class="small mut" style="margin-top:8px">${t("fc_d_total")}: <b>${fmtDur(tot)}</b></div></div>`;
}
function fcFuel(f, live) {
  const u = f.fuel; if (!u) return "";
  const b = u.breakdown, v = f.vehicle && typeof f.vehicle === "object" ? f.vehicle : null;
  const veh = v && typeof v.payloadKg === "number" && typeof v.baseLPer100km === "number" && typeof v.type === "string" ? `<p class="small mut">${fill(t("fc_f_veh"), { v: esc(v.type.slice(0, 40)), k: nf(v.payloadKg), b: nf(v.baseLPer100km) })}</p>` : "";
  return `<div class="card">${bar("truck", t("fc_fuel"), live ? t("fc_calc") + " · " + t("fc_s_LIVE").split(" ")[0] : t("fc_s_SIMULATED"))}<div class="pad">
   <div class="fcfuel"><div><div class="fceta">${lit(u.litres)} <small>${t("fc_l")}</small></div></div>
    <div><div class="small mut">${t("fc_f_100")}</div><div class="fcmid">${lit(u.lPer100km)}</div></div>
    <div><div class="small mut">${t("fc_f_cost")}</div><div class="fcmid">${nf(u.costThb)} <small>${t("fc_thb")}</small></div></div>
    <div><div class="small mut">CO2</div><div class="fcmid">${nf(u.co2Kg)} <small>${t("fc_kg")}</small></div></div></div>
   <p class="small"><span class="simtag">${esc(String(u.priceSource).slice(0, 20))}</span> ${fill(t("fc_f_price"), { p: nf(u.dieselThbPerLitre) })}</p>
   ${stacked([["b", t("fc_f_base"), b.baseL, "#5b6b7b"], ["t", t("fc_f_terrain"), b.terrainL, "var(--green)"], ["r", t("fc_f_traffic"), b.trafficL, "var(--amber)"], ["w", t("fc_f_weather"), b.weatherL, "var(--blue)"], ["i", t("fc_f_idle"), b.idleL, "var(--violet)"]], t("fc_l"))}
   ${veh}<p class="small mut" style="margin-bottom:0">${t("fc_f_note")}</p></div></div>`;
}
function fcRecText(f) {
  const c = f.recommendation; if (!c) return "";
  if (c.departAt === f.departAt || (c.savesMinutes <= 0 && !(Math.abs(c.fuelSavedLitres || 0) >= 0.05))) return t("fc_rec_best");
  const parts = [];
  if (c.savesMinutes > 0) parts.push(fill(t("fc_rec_min"), { m: nf(Math.round(c.savesMinutes)) }));
  const fs = typeof c.fuelSavedLitres === "number" ? c.fuelSavedLitres : 0;
  if (fs >= 0.05) parts.push(fill(t(parts.length ? "fc_rec_fsave2" : "fc_rec_fsave"), { l: lit(fs) })); else if (fs <= -0.05) parts.push(fill(t("fc_rec_fmore"), { l: lit(-fs) }));
  return fill(t("fc_rec"), { t: hhmm(c.departAt), d: dshort(c.departAt), e: hhmm(c.etaP50) }) + (parts.length ? (S.lang === "th" ? " " : ", ") + parts.join(S.lang === "th" ? " " : " and ") : "") + (S.lang === "th" ? "" : ".");
}
function fcAlts(f) {
  const rows = [{ departAt: f.departAt, etaP50: f.eta.p50, transitMinutes: f.eta.transitMinutesP50, onTimeRisk: f.onTimeRisk, fuelLitres: f.fuel ? f.fuel.litres : undefined, req: true },
    ...f.alternatives.filter((a) => a.departAt !== f.departAt)].sort((x, y) => (x.departAt < y.departAt ? -1 : 1));
  const mx = Math.max(...rows.map((x) => x.transitMinutes), 1), c = f.recommendation;
  const body = f.alternatives.length ? rows.map((x) => {
    const best = c && x.departAt === c.departAt;
    return `<div class="alt${best ? " rec" : ""}${x.req ? " req" : ""}"><span class="at">${hhmm(x.departAt)}<small>${dshort(x.departAt)}</small></span>
     <span class="ab"><i style="width:${Math.max(2, (x.transitMinutes / mx) * 100).toFixed(1)}%"></i></span>
     <span class="ax">${t("fc_arrive")} <b>${hhmm(x.etaP50)}</b> · ${fmtDur(x.transitMinutes)}${typeof x.fuelLitres === "number" ? ` · ${lit(x.fuelLitres)} ${t("fc_l")}` : ""} ${riskBadge(x.onTimeRisk)}${best ? ` <span class="chip brand">${t("fc_alt_best")}</span>` : ""}${x.req ? ` <span class="chip book">${t("fc_alt_chosen")}</span>` : ""}</span></div>`;
  }).join("") : `<p class="small mut" style="margin:0">${t("fc_alt_none")}</p>`;
  return `<div class="pad">${c ? `<p class="fcrec">${fcRecText(f)}</p>` : ""}${body}</div>`;
}
function fcSources(f, r, wxS) {
  const live = r.mode === "live", wcls = wxS === "LIVE" ? "live" : wxS === "UNAVAILABLE" ? "off" : "sim";
  const names = f.providers.map((p) => esc(p.name)).join(", ");
  const bd = (cls, html) => `<span class="srcb ${cls}">${html}</span>`;
  return `<div class="pad fcsrc">${bd(wcls, `<b>${t("fc_weather")}</b> ${stLabel(wxS)}${wxS === "LIVE" ? ` · ${esc(f.sources.weatherProvider)}: ${names}` : ""}`)}
   ${bd("sim", `<b>${t("fc_traffic")}</b> ${stLabel("SIMULATED")}`)}
   ${live ? bd("live", `<b>${t("fc_src_proc")}</b> Delivery_Forecast_API · ${(r.durationMs / 1000).toFixed(1)} s`) : bd("sim", `<b>${t("fc_src_proc")}</b> ${t("fc_src_sample")}`)}
   ${f.scenario === "STORM" ? bd("sim", t("fc_src_storm")) : ""}${bd("sim", t("fc_src_route"))}
   <div class="small mut" style="width:100%">${esc(f.forecastId)} · ${t("fc_src_gen")} ${dshort(f.generatedAt)} ${hhmm(f.generatedAt)} · ${esc(f.jobNo)}</div></div>`;
}
