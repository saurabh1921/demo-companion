/* Mindmap Local: library, full-text search, viewer and editor for the
   Markdown mind maps in ./maps/ (format: FORMAT.md). Rendering uses
   markmap-view, the same as BookOS. */
"use strict";

const { Markmap, deriveOptions } = window.markmap;
const API = "/api/maps";
const $ = (id) => document.getElementById(id);

let MAPS = [];          // [{slug, md, mtime, title, source, date, tags, root, lines}]
let current = null;     // slug shown in the viewer
let editing = null;     // slug in the editor, or null for a new map
let viewMM = null, editMM = null, viewIsBook = false;
let activeTag = "";

const TEMPLATE = `---
title: New mind map
source:
date: ${new Date().toISOString().slice(0, 10)}
tags:
---

# New mind map

## First branch
- A point
  - A sub-point
- Another point

## Second branch
- A point
`;

/* ---------- Parsing: Markdown -> markmap tree ---------- */

function esc(s) {
  return s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
}

function inline(text) {
  return esc(text)
    .replace(/`([^`]+)`/g, "<code>$1</code>")
    .replace(/\*\*([^*]+)\*\*/g, "<b>$1</b>")
    .replace(/(^|[^*])\*([^*]+)\*/g, "$1<i>$2</i>")
    .replace(/\[([^\]]+)\]\((https?:[^)\s]+)\)/g, '<a href="$2" target="_blank" rel="noopener">$1</a>');
}

function parseMap(md) {
  let body = md.replace(/\r\n?/g, "\n");
  const meta = {};
  const fm = body.match(/^---[ \t]*\n([\s\S]*?)\n---[ \t]*(\n|$)/);
  if (fm) {
    body = body.slice(fm[0].length);
    fm[1].split("\n").forEach((l) => {
      const m = l.match(/^([A-Za-z_]+)\s*:\s*(.*)$/);
      if (m) meta[m[1].toLowerCase()] = m[2].trim().replace(/^["']|["']$/g, "");
    });
  }
  const tags = (meta.tags || "").replace(/^\[|\]$/g, "").split(",")
    .map((t) => t.trim().toLowerCase()).filter(Boolean);

  // Build the tree. Each line gets a depth; its parent is the nearest
  // earlier line with a smaller depth.
  const tops = [], stack = [], lines = [];
  let headDepth = 0;
  const add = (text, depth) => {
    const node = { content: text, children: [], payload: {}, _d: depth };
    while (stack.length && stack[stack.length - 1]._d >= depth) stack.pop();
    (stack.length ? stack[stack.length - 1].children : tops).push(node);
    stack.push(node);
    lines.push(text);
  };
  body.split("\n").forEach((raw) => {
    if (!raw.trim()) return;
    let m;
    if ((m = raw.match(/^(#{1,6})\s+(.+?)\s*#*\s*$/))) {
      headDepth = m[1].length;
      add(m[2], headDepth);
    } else if ((m = raw.match(/^([ \t]*)(?:[-*+]|\d+[.)])\s+(.+)$/))) {
      const width = m[1].replace(/\t/g, "  ").length;
      add(m[2].trim(), headDepth + 1 + Math.floor(width / 2));
    } else {
      add(raw.trim(), headDepth + 1);
    }
  });

  const h1s = tops.filter((n) => n._d === 1);
  const title = meta.title || (h1s[0] && h1s[0].content) || "Untitled";
  const root = tops.length === 1 && h1s.length === 1 ? tops[0] : { content: title, children: tops, payload: {}, _d: 0 };
  // Book maps (bookmap.js) name a cover image in covers/.
  const cover = /^covers\/[a-z0-9-]+\.(jpg|png|webp)$/.test(meta.cover || "") ? meta.cover : "";
  return { title, source: meta.source || "", date: meta.date || "", tags, root, lines, cover, layout: meta.layout || "" };
}

/* Copy the tree for markmap: HTML content, optional search highlighting and
   folding so that every match is visible. Returns {node, hit}. */
function toMarkmap(node, re, depth, foldDepth) {
  const kids = node.children.map((c) => toMarkmap(c, re, depth + 1, foldDepth));
  const selfHit = re ? re.test(node.content) : false;
  const hit = selfHit || kids.some((k) => k.hit);
  let html = inline(node.content);
  if (selfHit) html = highlight(html, re);
  const payload = {};
  if (kids.length) {
    if (re) payload.fold = kids.some((k) => k.hit) ? 0 : 1;   // open only the paths to matches
    else if (foldDepth >= 0 && depth >= foldDepth) payload.fold = 1;
  }
  return { node: { content: html, children: kids.map((k) => k.node), payload }, hit };
}

function highlight(html, re) {
  // Highlight in text only, never inside tags.
  return html.replace(/(^|>)([^<]+)/g, (all, gt, text) => gt + text.replace(new RegExp(re.source, "gi"), "<mark>$&</mark>"));
}

function queryRegex(q) {
  const words = q.trim().split(/\s+/).filter(Boolean).map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
  return words.length ? new RegExp(words.join("|"), "i") : null;
}

/* ---------- Rendering ---------- */

function render(svgId, oldMM, tree, opts) {
  // A fresh <svg> each time is the simplest clean reset for markmap.
  const old = $(svgId), svg = old.cloneNode(false);
  old.replaceWith(svg);
  if (oldMM && oldMM.destroy) try { oldMM.destroy(); } catch (e) {}
  // Draw the first frame with no animation (an animated first fit can leave
  // the map scaled to nothing), then animate folding and zooming.
  const mm = Markmap.create(svg, deriveOptions(Object.assign({ maxWidth: 380 }, opts, { duration: 0 })), tree);
  // Focus: opening a node zooms to it and its children; closing one centres it.
  const toggle = mm.toggleNode.bind(mm);
  mm.toggleNode = async (data, recursive) => {
    await toggle(data, recursive);
    if (data.payload && data.payload.fold) mm.centerNode(data);
    else focusOn(mm, data);
  };
  // create() fits the view asynchronously, so restore the animation after that.
  const dur = opts.duration === undefined ? 300 : opts.duration;
  if (dur) setTimeout(() => { mm.options.duration = dur; }, 800);
  return mm;
}

// Zoom so a node and its visible descendants fill the view (never above 1.5x).
function focusOn(mm, data) {
  let x1 = Infinity, y1 = Infinity, x2 = -Infinity, y2 = -Infinity;
  (function walk(n) {
    const r = n.state && n.state.rect;
    if (r) {
      x1 = Math.min(x1, r.x); y1 = Math.min(y1, r.y);
      x2 = Math.max(x2, r.x + r.width); y2 = Math.max(y2, r.y + r.height);
    }
    if (!(n.payload && n.payload.fold)) (n.children || []).forEach(walk);
  })(data);
  if (!isFinite(x1)) return;
  const box = mm.svg.node().getBoundingClientRect(), pad = 40;
  const k = Math.min(1.5, (box.width - 2 * pad) / Math.max(x2 - x1, 1), (box.height - 2 * pad) / Math.max(y2 - y1, 1));
  const t = d3.zoomIdentity
    .translate(box.width / 2 - k * (x1 + x2) / 2, box.height / 2 - k * (y1 + y2) / 2)
    .scale(k);
  mm.svg.transition().duration(mm.options.duration || 300).call(mm.zoom.transform, t);
}

function applyTheme() {
  const dark = matchMedia("(prefers-color-scheme: dark)").matches;
  document.documentElement.classList.toggle("markmap-dark", dark);
}

/* ---------- Data ---------- */

async function api(method, path, body) {
  const res = await fetch(path, {
    method, headers: body ? { "Content-Type": "application/json", "X-MM": "1" } : { "X-MM": "1" },
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || res.statusText);
  return data;
}

// Opened as a file (no server): read-only data from maps.js.
const FILE_MODE = location.protocol === "file:";

/* Online copy (built by publish.mjs): data.json holds the maps and covers,
   encrypted with the password. The key is remembered on this device until Lock. */
const SITE = !!window.MM_SITE, KEY_STORE = "mindmaps-key";
const unb64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
const store = {
  get() { try { return localStorage.getItem(KEY_STORE); } catch (e) { return null; } },
  set(v) { try { v ? localStorage.setItem(KEY_STORE, v) : localStorage.removeItem(KEY_STORE); } catch (e) {} },
};

async function openSite(box, raw) {
  const key = await crypto.subtle.importKey("raw", raw, "AES-GCM", false, ["decrypt"]);
  const plain = await crypto.subtle.decrypt({ name: "AES-GCM", iv: unb64(box.iv) }, key, unb64(box.data));
  const { maps, covers } = JSON.parse(new TextDecoder().decode(plain));
  MAPS = maps.map((r) => { const m = Object.assign(r, parseMap(r.md)); m.cover = covers[m.cover] || ""; return m; });
  MAPS.sort((a, b) => (b.date || "").localeCompare(a.date || "") || b.mtime - a.mtime);
}

async function loadSite() {
  document.body.classList.add("site", "locked");
  let box;
  try {
    const res = await fetch("data.json", { cache: "no-cache" });
    if (!res.ok) throw new Error(res.status);
    box = await res.json();
  } catch (e) {
    show("lock"); $("lockBtn").disabled = true;
    $("lockMsg").textContent = "The maps could not be loaded. Check your connection and reload the page.";
    return new Promise(() => {});
  }
  const saved = store.get();
  if (saved) try { await openSite(box, unb64(saved)); document.body.classList.remove("locked"); return; } catch (e) { store.set(null); }
  show("lock"); $("lockPw").focus();
  await new Promise((done) => {
    $("lockForm").onsubmit = async (ev) => {
      ev.preventDefault();
      $("lockBtn").disabled = true; $("lockMsg").textContent = "";
      try {
        const pw = await crypto.subtle.importKey("raw", new TextEncoder().encode($("lockPw").value.normalize("NFKC")), "PBKDF2", false, ["deriveBits"]);
        const raw = new Uint8Array(await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt: unb64(box.salt), iterations: box.iter }, pw, 256));
        await openSite(box, raw);
        store.set(btoa(String.fromCharCode(...raw)));
        $("lockPw").value = ""; done();
      } catch (e) { $("lockMsg").textContent = "Wrong password. Try again."; $("lockPw").select(); }
      $("lockBtn").disabled = false;
    };
  });
  document.body.classList.remove("locked");
}

function lockSite() { store.set(null); location.reload(); }

async function loadMaps() {
  if (SITE) return loadSite();
  if (FILE_MODE) {
    const covers = window.COVERS_BUNDLE || {};
    MAPS = (window.MAPS_BUNDLE || []).map((r) => { const m = Object.assign({}, r, parseMap(r.md)); m.cover = covers[m.cover] || m.cover; return m; });
    MAPS.sort((a, b) => (b.date || "").localeCompare(a.date || "") || b.mtime - a.mtime);
    $("offlineText").textContent = window.MAPS_BUNDLE
      ? "Opened as a file: browsing and search work, and Save downloads the .md file. To save straight into maps/, use the server."
      : "Opened as a file and maps.js is missing. Run python3 server.py --build once.";
    $("offline").classList.toggle("info", !!window.MAPS_BUNDLE);
    $("offline").style.display = "block";
    return;
  }
  try {
    const rows = await api("GET", API);
    MAPS = rows.map((r) => Object.assign(r, parseMap(r.md)));
    MAPS.sort((a, b) => (b.date || "").localeCompare(a.date || "") || b.mtime - a.mtime);
    $("offline").style.display = "none";
  } catch (e) {
    MAPS = [];
    $("offline").style.display = "block";
  }
}

/* ---------- Library + search ---------- */

function scoreMap(m, words) {
  // Every word must appear somewhere. Title and tag hits rank higher.
  let score = 0;
  for (const w of words) {
    const inTitle = m.title.toLowerCase().includes(w);
    const inTags = m.tags.some((t) => t.includes(w));
    const inSource = m.source.toLowerCase().includes(w);
    const inBody = m.lines.some((l) => l.toLowerCase().includes(w));
    if (!(inTitle || inTags || inSource || inBody)) return 0;
    score += (inTitle ? 10 : 0) + (inTags ? 5 : 0) + (inSource ? 2 : 0) + (inBody ? 1 : 0);
  }
  return score;
}

function renderLibrary() {
  const q = $("q").value.trim().toLowerCase();
  const words = q.split(/\s+/).filter(Boolean);
  const re = queryRegex(q);

  const allTags = [...new Set(MAPS.flatMap((m) => m.tags))].sort();
  $("tags").innerHTML = allTags.map((t) =>
    `<span class="chip${t === activeTag ? " on" : ""}" data-tag="${esc(t)}">${esc(t)}</span>`).join("");

  let list = MAPS.filter((m) => !activeTag || m.tags.includes(activeTag));
  if (words.length) {
    list = list.map((m) => [m, scoreMap(m, words)]).filter((x) => x[1] > 0)
      .sort((a, b) => b[1] - a[1]).map((x) => x[0]);
  }
  $("count").textContent = words.length || activeTag
    ? `${list.length} of ${MAPS.length} maps match`
    : `${MAPS.length} map${MAPS.length === 1 ? "" : "s"}`;

  $("grid").innerHTML = list.length ? list.map((m) => {
    const hits = re ? m.lines.filter((l) => re.test(l) && l !== m.title).slice(0, 4) : [];
    const hl = (s) => re ? highlight(esc(s), re) : esc(s);
    return `<div class="card${m.cover ? " book" : ""}" data-slug="${m.slug}">
      ${m.cover ? `<img class="thumb" src="${m.cover}" alt="" loading="lazy">` : ""}
      <h2>${hl(m.title)}</h2>
      <div class="meta">${[m.source, m.date, m.lines.length + " nodes"].filter(Boolean).map(hl).join(" · ")}</div>
      ${m.tags.length ? `<div class="ctags">${m.tags.map((t) => `<span>${hl(t)}</span>`).join("")}</div>` : ""}
      ${hits.length ? `<ul class="hits">${hits.map((h) => `<li>${hl(h)}</li>`).join("")}</ul>` : ""}
    </div>`;
  }).join("") : `<div class="empty">${MAPS.length ? "No map matches." : "No maps yet. Click <b>+ New map</b>."}</div>`;
}

$("tags").addEventListener("click", (e) => {
  const t = e.target.dataset.tag;
  if (t === undefined) return;
  activeTag = activeTag === t ? "" : t;
  renderLibrary();
});
$("grid").addEventListener("click", (e) => {
  const card = e.target.closest(".card");
  if (card) go("#/map/" + card.dataset.slug);
});
let qTimer;
$("q").addEventListener("input", () => {
  clearTimeout(qTimer);
  qTimer = setTimeout(() => {
    if (location.hash.startsWith("#/map/")) showMap(current);   // re-highlight the open map
    else if (!location.hash.startsWith("#/edit") && location.hash !== "#/new") renderLibrary();
  }, 150);
});
$("q").addEventListener("keydown", (e) => {
  if (e.key === "Enter" && !location.hash.startsWith("#/map/")) go("#/");
  if (e.key === "Escape") { $("q").value = ""; route(); }
});

/* ---------- Viewer ---------- */

function showMap(slug, expandLevel) {
  const m = MAPS.find((x) => x.slug === slug);
  if (!m) { go("#/"); return; }
  current = slug;
  $("vTitle").textContent = m.title;
  $("vMeta").textContent = [m.source, m.date, m.tags.join(", ")].filter(Boolean).join(" · ");
  document.title = m.title + " · Mind maps";
  const re = expandLevel === undefined ? queryRegex($("q").value) : null;
  const level = expandLevel === undefined ? 1 : expandLevel;   // 1 = centre + main branches
  const book = m.layout === "book";
  $("vBook").hidden = !book;
  $("vSvg").style.display = book ? "none" : "";
  if (viewMM && (book || viewIsBook)) { try { viewMM.destroy(); } catch (e) {} viewMM = null; }
  viewIsBook = book;
  viewMM = book ? createBookMap($("vBook"), m, { re, level })
    : render("vSvg", viewMM, toMarkmap(m.root, re, 0, level).node, { initialExpandLevel: -1 });
}

/* ---------- Editor ---------- */

let previewTimer;
function preview() {
  clearTimeout(previewTimer);
  previewTimer = setTimeout(() => {
    const p = parseMap($("src").value);
    $("eTitle").textContent = (editing ? "Edit: " : "New: ") + p.title;
    editMM = render("eSvg", editMM, toMarkmap(p.root, null, 0, -1).node, { initialExpandLevel: -1, duration: 0 });
  }, 250);
}
$("src").addEventListener("input", () => { msg(""); preview(); });

function openEditor(slug) {
  editing = slug;
  const m = slug ? MAPS.find((x) => x.slug === slug) : null;
  if (slug && !m) { go("#/"); return; }
  $("src").value = m ? m.md : TEMPLATE;
  $("delBtn").style.display = m && !FILE_MODE ? "" : "none";
  document.title = (m ? "Edit " + m.title : "New map") + " · Mind maps";
  msg(m ? "File: maps/" + slug + ".md" : "Paste or type a map. See the format guide.");
  preview();
  $("src").focus();
}

function insertTemplate() {
  if ($("src").value.trim() && !confirm("Replace the editor text with the template?")) return;
  $("src").value = TEMPLATE;
  preview();
}

function openFile(input) {
  const f = input.files[0];
  if (!f) return;
  f.text().then((t) => { $("src").value = t; preview(); msg("Loaded " + f.name + ". Click Save to add it."); });
  input.value = "";
}

function msg(text, err) {
  $("editMsg").textContent = text;
  $("editMsg").className = err ? "err" : "";
}

async function saveMap() {
  const md = $("src").value;
  const p = parseMap(md);
  if (!p.lines.length) { msg("The map is empty.", true); return; }
  if (FILE_MODE) {
    const name = (editing || p.title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "mindmap") + ".md";
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([md], { type: "text/markdown" }));
    a.download = name;
    a.click();
    msg("Downloaded " + name + ". Move it into maps/, then run python3 server.py --build (or start.command).");
    return;
  }
  try {
    const r = editing ? await api("PUT", API + "/" + editing, { md }) : await api("POST", API, { md });
    await loadMaps();
    go("#/map/" + r.slug, true);
  } catch (e) { msg("Save failed: " + e.message, true); }
}

async function trashMap() {
  if (!editing || !confirm("Move this map to maps/_trash/? The file is kept there and can be moved back.")) return;
  try {
    await api("DELETE", API + "/" + editing);
    await loadMaps();
    go("#/", true);
  } catch (e) { msg("Could not move it: " + e.message, true); }
}

/* ---------- Generate with AI ---------- */

let gFileData = null;   // {name, text} or {name, pdf_b64}

function genReady() {
  if (FILE_MODE) gmsg("AI generation needs the server: double-click start.command.", true);
  else if (!$("gBtn").disabled) gmsg("");
}

function gmsg(text, err) {
  $("gMsg").textContent = text;
  $("gMsg").className = err ? "err" : "";
}

async function takeFile(f) {
  if (!f) return;
  const isPdf = /\.pdf$/i.test(f.name) || f.type === "application/pdf";
  if (isPdf) {
    const buf = new Uint8Array(await f.arrayBuffer());
    let bin = "";
    for (let i = 0; i < buf.length; i += 0x8000) bin += String.fromCharCode.apply(null, buf.subarray(i, i + 0x8000));
    gFileData = { name: f.name, pdf_b64: btoa(bin) };
  } else {
    gFileData = { name: f.name, text: await f.text() };
  }
  $("gFileLabel").textContent = "Selected: " + f.name + " (" + Math.round(f.size / 1024) + " KB). Click to change.";
  if (!$("gTitle").value) {
    // Guess a title from the file name: drop the extension and any "(...)" tails.
    $("gTitle").value = f.name.replace(/\.[^.]+$/, "").replace(/\s*\([^)]*\)/g, "").replace(/[_]+/g, " ").trim().slice(0, 100);
  }
}

$("gFile").addEventListener("change", (e) => { takeFile(e.target.files[0]); e.target.value = ""; });
["dragover", "dragenter"].forEach((ev) => $("gDrop").addEventListener(ev, (e) => { e.preventDefault(); $("gDrop").classList.add("over"); }));
["dragleave", "drop"].forEach((ev) => $("gDrop").addEventListener(ev, () => $("gDrop").classList.remove("over")));
$("gDrop").addEventListener("drop", (e) => { e.preventDefault(); takeFile(e.dataTransfer.files[0]); });

async function generateMap() {
  if (FILE_MODE) { genReady(); return; }
  const text = $("gText").value.trim();
  const body = { title: $("gTitle").value.trim(), source: $("gSource").value.trim() };
  if (text) body.text = text;
  else if (gFileData) Object.assign(body, gFileData.pdf_b64 ? { pdf_b64: gFileData.pdf_b64 } : { text: gFileData.text });
  else { gmsg("Paste some text or upload a file first.", true); return; }

  const words = (body.text || "").split(/\s+/).filter(Boolean).length;
  const btn = $("gBtn");
  btn.disabled = true;
  const t0 = Date.now();
  const tick = setInterval(() => {
    const s = Math.round((Date.now() - t0) / 1000);
    gmsg("Generating… " + s + "s. A transcript takes about a minute; a whole book can take several minutes.");
  }, 1000);
  try {
    const r = await api("POST", "/api/generate", body);
    await loadMaps();
    $("gText").value = ""; gFileData = null;
    $("gTitle").value = ""; $("gSource").value = "";
    $("gFileLabel").textContent = "Upload a file: PDF, TXT, MD, SRT or VTT (or drop it here)";
    gmsg("");
    go("#/map/" + r.slug);
  } catch (e) {
    gmsg("Failed: " + e.message, true);
  } finally {
    clearInterval(tick);
    btn.disabled = false;
  }
}

/* ---------- Routing ---------- */

function go(hash, replace) {
  if (replace) history.replaceState(null, "", hash);
  else if (location.hash !== hash) { location.hash = hash; return; }
  route();
}

function show(id) {
  document.querySelectorAll(".view").forEach((v) => v.classList.toggle("on", v.id === id));
}

function route() {
  if (document.body.classList.contains("locked")) return;
  let h = location.hash || "#/";
  // "#/?q=word" or "#/map/slug?q=word" pre-fills the search (bookmarkable).
  const qi = h.indexOf("?q=");
  if (qi >= 0) {
    $("q").value = decodeURIComponent(h.slice(qi + 3).replace(/\+/g, " "));
    h = h.slice(0, qi) || "#/";
  }
  if (SITE && /^#\/(edit|new)/.test(h)) { h = "#/"; history.replaceState(null, "", h); }   // the online copy is read-only
  let m;
  if ((m = h.match(/^#\/map\/([a-z0-9-]+)/))) { show("view"); showMap(m[1]); }
  else if ((m = h.match(/^#\/edit\/([a-z0-9-]+)/))) { show("edit"); openEditor(m[1]); }
  else if (h === "#/new") { show("gen"); document.title = "New map · Mind maps"; genReady(); }
  else if (h === "#/new/manual") { show("edit"); openEditor(null); }
  else { show("lib"); document.title = "Mind maps"; renderLibrary(); }
}

window.addEventListener("hashchange", route);
matchMedia("(prefers-color-scheme: dark)").addEventListener("change", () => { applyTheme(); route(); });
applyTheme();
loadMaps().then(route);
