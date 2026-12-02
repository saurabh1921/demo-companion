/* SIMULATED sample forecast for the Delivery forecast screen: follows the response contract in docs/forecast-design.md.
   Brand-dependent values (ids, HQ name) come from the global BRAND (set by brand.js in the browser, by server.js in Node). Invented numbers (traffic and weather are made up), produced by running the documented model once; NOT live data.
   Used by the server when Boomi is unavailable and by the browser if the server cannot be reached.
   Contract extension: sources.weather is "SIMULATED" here (the contract allows LIVE or UNAVAILABLE) so the file never claims live weather. */
const FORECAST_SAMPLE = {"forecastId":BRAND.short + "-FC-20261113150500","generatedAt":"2026-11-13T15:05:00+07:00","jobNo":BRAND.short + "-FRT-261112-0457","scenario":"NONE","route":{"from":BRAND.hq,"to":"Customer DC, Bang Na","distanceKm":695,"via":"Hwy 11, 117, 32, 1"},"departAt":"2026-11-13T18:00+07:00","promisedBy":"2026-11-14T05:30+07:00","slaMinutes":690,"eta":{"p50":"2026-11-14T05:21+07:00","earliest":"2026-11-14T05:20+07:00","latest":"2026-11-14T06:02+07:00","transitMinutesP50":681,"trafficOnly":"2026-11-14T05:04+07:00"},"onTimeRisk":"MEDIUM","delayBreakdown":{"baseDriveMin":561,"trafficMin":28,"weatherMin":16,"roadworksMin":15,"restMin":60},"providers":[{"id":"ecmwf_ifs025","name":"ECMWF IFS","eta":"2026-11-14T05:21+07:00","transitMinutes":681,"fuelLitres":165.5,"weatherMin":16,"maxPrecipMm":1.2,"available":true},{"id":"gfs_seamless","name":"NOAA GFS","eta":"2026-11-14T06:02+07:00","transitMinutes":723,"fuelLitres":171.3,"weatherMin":53,"maxPrecipMm":3.1,"available":true},{"id":"icon_seamless","name":"DWD ICON","eta":"2026-11-14T05:20+07:00","transitMinutes":681,"fuelLitres":165.5,"weatherMin":16,"maxPrecipMm":0.4,"available":true}],"segments":[{"seq":1,"id":"CNX-LPG","name":"Chiang Mai - Lampang","road":"Hwy 11","km":95,"lat":18.55,"lon":99.24,"enterAt":"2026-11-13T18:00+07:00","exitAt":"2026-11-13T19:54+07:00","minutes":114,"trafficFactor":1.3,"trafficLevel":"SLOW","roadworksMin":0,"terrainFactor":1.15,"fuelLitres":28.4,"weather":{"precipMm":{"ecmwf_ifs025":0,"gfs_seamless":0,"icon_seamless":0},"code":{"ecmwf_ifs025":3,"gfs_seamless":3,"icon_seamless":3},"risk":"LOW"}},{"seq":2,"id":"LPG-DCH","name":"Lampang - Den Chai","road":"Hwy 11","km":85,"lat":18.13,"lon":99.77,"enterAt":"2026-11-13T19:54+07:00","exitAt":"2026-11-13T21:09+07:00","minutes":75,"trafficFactor":1.03,"trafficLevel":"FREE","roadworksMin":0,"terrainFactor":1.1,"fuelLitres":20.9,"weather":{"precipMm":{"ecmwf_ifs025":0,"gfs_seamless":0,"icon_seamless":0},"code":{"ecmwf_ifs025":3,"gfs_seamless":3,"icon_seamless":3},"risk":"LOW"}},{"seq":3,"id":"DCH-PLK","name":"Den Chai - Phitsanulok","road":"Hwy 11","km":150,"lat":17.4,"lon":100.15,"enterAt":"2026-11-13T21:09+07:00","exitAt":"2026-11-13T23:16+07:00","minutes":128,"trafficFactor":1,"trafficLevel":"FREE","roadworksMin":15,"terrainFactor":1,"fuelLitres":33.4,"weather":{"precipMm":{"ecmwf_ifs025":0,"gfs_seamless":0.6,"icon_seamless":0},"code":{"ecmwf_ifs025":3,"gfs_seamless":61,"icon_seamless":3},"risk":"MEDIUM"}},{"seq":4,"id":"PLK-NSN","name":"Phitsanulok - Nakhon Sawan","road":"Hwy 117","km":135,"lat":16.26,"lon":100.19,"enterAt":"2026-11-13T23:46+07:00","exitAt":"2026-11-14T01:29+07:00","minutes":103,"trafficFactor":1,"trafficLevel":"FREE","roadworksMin":0,"terrainFactor":1,"fuelLitres":30.9,"weather":{"precipMm":{"ecmwf_ifs025":1.2,"gfs_seamless":2.4,"icon_seamless":0.4},"code":{"ecmwf_ifs025":61,"gfs_seamless":61,"icon_seamless":80},"risk":"HIGH"}},{"seq":5,"id":"NSN-AYA","name":"Nakhon Sawan - Ayutthaya","road":"Hwy 32","km":150,"lat":15.02,"lon":100.35,"enterAt":"2026-11-14T01:29+07:00","exitAt":"2026-11-14T03:23+07:00","minutes":114,"trafficFactor":1,"trafficLevel":"FREE","roadworksMin":0,"terrainFactor":1,"fuelLitres":34.3,"weather":{"precipMm":{"ecmwf_ifs025":0.6,"gfs_seamless":3.1,"icon_seamless":0.2},"code":{"ecmwf_ifs025":80,"gfs_seamless":63,"icon_seamless":45},"risk":"HIGH"}},{"seq":6,"id":"AYA-BNA","name":"Ayutthaya - Bang Na","road":"Hwy 1, Ring Rd 9","km":80,"lat":14.01,"lon":100.58,"enterAt":"2026-11-14T03:53+07:00","exitAt":"2026-11-14T05:21+07:00","minutes":87,"trafficFactor":1,"trafficLevel":"FREE","roadworksMin":0,"terrainFactor":1,"fuelLitres":17.6,"weather":{"precipMm":{"ecmwf_ifs025":0,"gfs_seamless":0.8,"icon_seamless":0},"code":{"ecmwf_ifs025":3,"gfs_seamless":51,"icon_seamless":3},"risk":"MEDIUM"}}],"alternatives":[{"departAt":"2026-11-13T16:00+07:00","etaP50":"2026-11-14T02:59+07:00","transitMinutes":660,"fuelLitres":162.2,"onTimeRisk":"LOW"},{"departAt":"2026-11-13T17:00+07:00","etaP50":"2026-11-14T04:21+07:00","transitMinutes":681,"fuelLitres":165.5,"onTimeRisk":"MEDIUM"},{"departAt":"2026-11-13T19:00+07:00","etaP50":"2026-11-14T06:16+07:00","transitMinutes":677,"fuelLitres":164.6,"onTimeRisk":"MEDIUM"},{"departAt":"2026-11-13T20:00+07:00","etaP50":"2026-11-14T07:31+07:00","transitMinutes":692,"fuelLitres":165.9,"onTimeRisk":"HIGH"}],"recommendation":{"departAt":"2026-11-13T16:00+07:00","etaP50":"2026-11-14T02:59+07:00","savesMinutes":21,"fuelSavedLitres":3.3},"sources":{"weather":"SIMULATED","weatherProvider":"Open-Meteo","traffic":"SIMULATED"},"vehicle":{"type":"6-wheel truck","fuel":"diesel","payloadKg":4200,"baseLPer100km":22},"fuel":{"litres":165.5,"lPer100km":23.8,"dieselThbPerLitre":32,"priceSource":"SAMPLE","costThb":5296,"co2Kg":444,"breakdown":{"baseL":152.9,"terrainL":5,"trafficL":4.7,"weatherL":2.5,"idleL":0.4}}};

/* Shape check shared by the server (before it passes a Boomi answer on) and the browser (before it draws one).
   Returns "" when the forecast is usable, otherwise the path of the first bad field (my own constants, safe to show).
   Fuel fields are optional so an older Boomi answer without them still renders, only without the fuel card. */
function checkForecast(f) {
  const ISO = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2})?[+-]\d{2}:\d{2}$/, ID = /^[\w .\/-]{1,60}$/, RISK = ["LOW", "MEDIUM", "HIGH"];
  const num = (n) => typeof n === "number" && isFinite(n), obj = (o) => o !== null && typeof o === "object" && !Array.isArray(o);
  const str = (s, max) => typeof s === "string" && s.length > 0 && s.length <= max, iso = (s) => typeof s === "string" && ISO.test(s);
  const opt = (o, k, ok) => o[k] === undefined || o[k] === null || ok(o[k]);
  const bad = (p) => p;
  if (!obj(f)) return bad("forecast");
  if (!iso(f.departAt)) return bad("departAt"); if (!iso(f.promisedBy)) return bad("promisedBy"); if (!num(f.slaMinutes)) return bad("slaMinutes");
  if (f.scenario !== "NONE" && f.scenario !== "STORM") return bad("scenario"); if (!RISK.includes(f.onTimeRisk)) return bad("onTimeRisk");
  if (!str(f.forecastId, 60)) return bad("forecastId"); if (!str(f.generatedAt, 40)) return bad("generatedAt"); if (!ID.test(String(f.jobNo))) return bad("jobNo");
  const r = f.route; if (!obj(r) || !str(r.from, 80) || !str(r.to, 80) || !num(r.distanceKm) || !str(r.via, 60)) return bad("route");
  const e = f.eta; if (!obj(e) || !iso(e.p50) || !iso(e.earliest) || !iso(e.latest) || !num(e.transitMinutesP50) || !opt(e, "trafficOnly", iso)) return bad("eta");
  const d = f.delayBreakdown; if (!obj(d) || ["baseDriveMin", "trafficMin", "weatherMin", "roadworksMin", "restMin"].some((k) => !num(d[k]))) return bad("delayBreakdown");
  if (!Array.isArray(f.providers) || f.providers.length < 1 || f.providers.length > 6) return bad("providers");
  for (const [i, p] of f.providers.entries()) {
    if (!obj(p) || !ID.test(String(p.id)) || !str(p.name, 40) || typeof p.available !== "boolean") return bad("providers[" + i + "]");
    if (p.available && (!iso(p.eta) || !num(p.transitMinutes) || !num(p.weatherMin) || !num(p.maxPrecipMm))) return bad("providers[" + i + "].eta");
    if (!opt(p, "fuelLitres", num)) return bad("providers[" + i + "].fuelLitres");
  }
  if (!Array.isArray(f.segments) || f.segments.length < 1 || f.segments.length > 12) return bad("segments");
  for (const [i, s] of f.segments.entries()) {
    const at = "segments[" + i + "]";
    if (!obj(s) || !num(s.seq) || !ID.test(String(s.id)) || !str(s.name, 60) || !str(s.road, 40) || !num(s.km)) return bad(at);
    if (!iso(s.enterAt) || !iso(s.exitAt) || !num(s.minutes) || !num(s.trafficFactor) || !num(s.roadworksMin)) return bad(at + ".times");
    if (!["FREE", "SLOW", "HEAVY"].includes(s.trafficLevel)) return bad(at + ".trafficLevel");
    const w = s.weather; if (!obj(w) || !obj(w.precipMm) || !obj(w.code) || !RISK.includes(w.risk)) return bad(at + ".weather");
    for (const k of Object.keys(w.precipMm)) if (!(w.precipMm[k] === null || num(w.precipMm[k]))) return bad(at + ".weather.precipMm");
    for (const k of Object.keys(w.code)) if (!(w.code[k] === null || num(w.code[k]))) return bad(at + ".weather.code");
    if (!opt(s, "fuelLitres", num) || !opt(s, "terrainFactor", num)) return bad(at + ".fuel");
  }
  if (!Array.isArray(f.alternatives) || f.alternatives.length > 10) return bad("alternatives");
  for (const [i, a] of f.alternatives.entries()) {
    if (!obj(a) || !iso(a.departAt) || !iso(a.etaP50) || !num(a.transitMinutes) || !RISK.includes(a.onTimeRisk) || !opt(a, "fuelLitres", num)) return bad("alternatives[" + i + "]");
  }
  const c = f.recommendation;
  if (c !== undefined && c !== null && (!obj(c) || !iso(c.departAt) || !iso(c.etaP50) || !num(c.savesMinutes) || !opt(c, "fuelSavedLitres", num))) return bad("recommendation");
  const s = f.sources; if (!obj(s) || !["LIVE", "UNAVAILABLE", "SIMULATED"].includes(s.weather) || !str(s.traffic, 20) || !str(s.weatherProvider, 40)) return bad("sources");
  const u = f.fuel;
  if (u !== undefined && u !== null) {
    if (!obj(u) || !["litres", "lPer100km", "dieselThbPerLitre", "costThb", "co2Kg"].every((k) => num(u[k])) || !str(u.priceSource, 20)) return bad("fuel");
    const b = u.breakdown; if (!obj(b) || ["baseL", "terrainL", "trafficL", "weatherL", "idleL"].some((k) => !num(b[k]))) return bad("fuel.breakdown");
  }
  return "";
}
if (typeof module !== "undefined") module.exports = { FORECAST_SAMPLE, checkForecast };
