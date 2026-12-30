/* Downloads of the open map: a PNG of the whole map or of what is open now,
   and a Markdown document with headings.
   The PNG is painted onto a canvas from the laid-out page (boxes, text, lines),
   which works in every browser, for both map types. */
"use strict";

function saveBlob(blob, name) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = name;
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 60000);
}

/* ---------- Markdown document ---------- */

function mapToDoc(m) {
  const out = [`# ${m.title}`, [m.source, m.date].filter(Boolean).map((s) => `*${s}*`).join("  \n")];
  const flat = (n) => [n.content, ...n.children.flatMap(flat)];
  const bullets = (list, pad) => list.flatMap((n) => [`${pad}- ${n.content}`, ...bullets(n.children, pad + "  ")]);
  m.root.children.forEach((branch) => {
    out.push("---", `## ${branch.content}`);
    const section = (sec, h) => {
      out.push(`${h} ${sec.content}`);
      sec.children.forEach((c) => {
        if (/quote/i.test(sec.content)) out.push(flat(c).map((t) => "> " + t).join("\n>\n"));
        else if (c.children.length) out.push(`${h}# ${c.content}`, ...c.children.flatMap(flat));
        else out.push(c.content);
      });
    };
    if (m.layout === "book" && /^additional resources$/i.test(branch.content.trim())) branch.children.forEach((part) => {
      out.push(`### ${part.content}`);
      part.children.forEach((sec) => section(sec, "####"));
    });
    else if (m.layout === "book") branch.children.forEach((sec) => section(sec, "###"));
    else {
      let loose = [], headed = false;   // a point after a ### heading needs its own heading
      const flush = () => { if (loose.length) out.push(bullets(loose, "").join("\n")); loose = []; };
      branch.children.forEach((c) => {
        if (!c.children.length && !headed) return loose.push(c);
        flush(); headed = true; out.push(`### ${c.content}`, bullets(c.children, "").join("\n"));
      });
      flush();
    }
  });
  return out.filter(Boolean).join("\n\n") + "\n";
}

/* ---------- PNG ---------- */

// Paint every visible element of box. Its map must be at scale 1.
function paint(ctx, box) {
  const seen = (c) => c && c !== "transparent" && !/(,|\/)\s*0\)$/.test(c);
  const svgShape = (el, cs) => {
    const t = el.getScreenCTM(), tag = el.tagName;
    if (!t) return;
    const at = (k) => el[k].baseVal.value;
    let p;
    if (tag === "path") p = new Path2D(el.getAttribute("d") || "");
    else { p = new Path2D(); if (tag === "line") { p.moveTo(at("x1"), at("y1")); p.lineTo(at("x2"), at("y2")); } else p.arc(at("cx"), at("cy"), at("r"), 0, 7); }
    ctx.save();
    ctx.transform(t.a, t.b, t.c, t.d, t.e, t.f);
    if (tag !== "line" && cs.fill !== "none" && seen(cs.fill)) { ctx.fillStyle = cs.fill; ctx.fill(p); }
    if (cs.stroke !== "none" && seen(cs.stroke)) { ctx.strokeStyle = cs.stroke; ctx.lineWidth = parseFloat(cs.strokeWidth) || 1; ctx.stroke(p); }
    ctx.restore();
  };
  const boxOf = (el, cs) => {
    const border = parseFloat(cs.borderTopWidth) || 0, fill = seen(cs.backgroundColor);
    if (el.tagName !== "IMG" && !fill && !border) return;
    for (const r of el.getClientRects()) {
      const i = border / 2, w = r.width - border, h = r.height - border;
      const rad = Math.min(parseFloat(cs.borderTopLeftRadius) || 0, w / 2, h / 2);
      const p = new Path2D(), x = r.left + i, y = r.top + i;
      p.moveTo(x + rad, y); p.arcTo(x + w, y, x + w, y + h, rad); p.arcTo(x + w, y + h, x, y + h, rad);
      p.arcTo(x, y + h, x, y, rad); p.arcTo(x, y, x + w, y, rad); p.closePath();
      if (el.tagName === "IMG") {
        ctx.save(); ctx.shadowColor = "rgba(0,0,0,.28)"; ctx.shadowBlur = 34; ctx.shadowOffsetY = 10; ctx.fillStyle = "#888"; ctx.fill(p); ctx.restore();
        ctx.save(); ctx.clip(p); ctx.drawImage(el, r.left, r.top, r.width, r.height); ctx.restore();
        continue;
      }
      if (fill) { ctx.fillStyle = cs.backgroundColor; ctx.fill(p); }
      if (border && seen(cs.borderTopColor)) { ctx.strokeStyle = cs.borderTopColor; ctx.lineWidth = border; ctx.stroke(p); }
    }
  };
  const range = document.createRange();
  const words = (node, cs) => {
    ctx.font = `${cs.fontStyle} ${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
    ctx.fillStyle = cs.color;
    const f = ctx.measureText("x");
    for (const w of node.data.matchAll(/\S+/g)) {
      range.setStart(node, w.index); range.setEnd(node, w.index + w[0].length);
      const rects = range.getClientRects();
      // A long word can break at a hyphen: then place it letter by letter.
      const parts = rects.length > 1 ? [...w[0]].map((c, i, l) => [c, w.index + l.slice(0, i).join("").length]) : null;
      const put = (s, r) => r && ctx.fillText(s, r.left, r.top + (r.height + f.fontBoundingBoxAscent - f.fontBoundingBoxDescent) / 2);
      if (!parts) put(w[0], rects[0]);
      else parts.forEach(([c, i]) => { range.setStart(node, i); range.setEnd(node, i + c.length); put(c, range.getClientRects()[0]); });
    }
  };
  (function walk(el) {
    const cs = getComputedStyle(el);
    if (cs.display === "none" || cs.visibility === "hidden" || el.tagName === "STYLE") return;
    if (/^(path|line|circle)$/.test(el.tagName)) return svgShape(el, cs);
    if (el instanceof HTMLElement && el !== box) boxOf(el, cs);
    for (const c of el.childNodes) {
      if (c.nodeType === 1) walk(c);
      else if (c.nodeType === 3 && c.data.trim() && el instanceof HTMLElement) words(c, cs);
    }
  })(box);
}

// The extent of what paint() will draw.
function extent(box) {
  let b = [Infinity, Infinity, -Infinity, -Infinity];
  box.querySelectorAll(".bm-node, .bm-links path, .markmap-foreign > div, .markmap path, .markmap circle").forEach((el) => {
    const r = el.getBoundingClientRect();
    if (r.width || r.height) b = [Math.min(b[0], r.left), Math.min(b[1], r.top), Math.max(b[2], r.right), Math.max(b[3], r.bottom)];
  });
  return b;
}

async function mapToPng(box, bg) {
  const book = box.querySelector(".bm-stage"), g = book || box.querySelector("svg > g");
  const old = book ? g.style.transform : g.getAttribute("transform");
  const set = (v) => (book ? (g.style.transform = v) : v ? g.setAttribute("transform", v) : g.removeAttribute("transform"));
  const pad = 40, canvas = document.createElement("canvas");
  // Browsers limit the canvas size, phones the most: go down until one works.
  for (const area of [120e6, 60e6, 16e6]) {
    d3.select(book ? box : g.parentNode).interrupt();
    set(book ? "none" : "");
    try {
      const b = extent(box), w = b[2] - b[0] + 2 * pad, h = b[3] - b[1] + 2 * pad;
      const k = Math.min(2, 16000 / w, 16000 / h, Math.sqrt(area / (w * h)));
      canvas.width = Math.floor(w * k); canvas.height = Math.floor(h * k);
      const ctx = canvas.getContext("2d");
      ctx.fillStyle = bg; ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.scale(k, k); ctx.translate(pad - b[0], pad - b[1]);
      paint(ctx, box);
    } finally { set(old); }
    const blob = await new Promise((r) => canvas.toBlob(r, "image/png"));
    if (blob) return blob;
  }
  throw new Error("This map is too large for an image here. Open fewer branches and use “PNG: what is open”.");
}

/* ---------- The Download menu ---------- */

async function download(kind) {
  const m = MAPS.find((x) => x.slug === current), menu = $("dl"), label = menu.querySelector("summary");
  menu.open = false;
  if (!m) return;
  if (kind === "md") return saveBlob(new Blob([mapToDoc(m)], { type: "text/markdown" }), m.slug + ".md");
  const bg = getComputedStyle(document.body).backgroundColor;
  let tmp = null, mm = null;
  label.textContent = "Preparing…";
  try {
    await new Promise((r) => setTimeout(r, 30));   // let the label show
    let box = document.querySelector("#view .svgwrap");
    if (kind === "all") {
      // Draw a second, fully open copy outside the screen; the view stays as it is.
      tmp = document.createElement("div");
      tmp.className = "svgwrap offscreen";
      document.body.append(tmp);
      if (m.layout === "book") mm = createBookMap(tmp, m, { re: null, level: -1 });
      else {
        const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
        tmp.append(svg);
        mm = Markmap.create(svg, deriveOptions({ maxWidth: 380, duration: 0, initialExpandLevel: -1 }), toMarkmap(m.root, null, 0, -1).node);
      }
      box = tmp;
      await Promise.all([...tmp.querySelectorAll("img")].map((i) => i.decode().catch(() => {})));
      await new Promise((r) => setTimeout(r, 400));
    }
    saveBlob(await mapToPng(box, bg), m.slug + (kind === "all" ? "" : "-view") + ".png");
  } catch (e) { alert("The image could not be made. " + e.message); }
  if (mm) try { mm.destroy(); } catch (e) {}
  if (tmp) tmp.remove();
  label.textContent = "Download";
}

document.addEventListener("click", (e) => { if (!e.target.closest("#dl")) $("dl").open = false; });
document.addEventListener("keydown", (e) => { if (e.key === "Escape") $("dl").open = false; });
