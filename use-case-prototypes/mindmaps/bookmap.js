/* Book view: the cover sits in the true centre and chapters branch out on both
   sides. Used for maps with "layout: book" in the front matter (see FORMAT.md).
   Same interface as markmap here: rescale(k), fit(), destroy().
   Uses inline(), highlight() and esc() from app.js. */
"use strict";

function createBookMap(wrap, map, opts) {
  const re = opts.re, level = opts.level;
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const GAP_X = 56, GAP_Y = [0, 14, 10, 12, 0];
  wrap.textContent = "";
  const stage = document.createElement("div");
  stage.className = "bm-stage";
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("class", "bm-links");
  svg.setAttribute("aria-hidden", "true");
  stage.append(svg);
  wrap.append(stage);

  /* ---------- Nodes ---------- */

  const text = (s) => { const h = inline(s); return re && re.test(s) ? highlight(h, re) : h; };
  const deepHit = (n) => !!re && (re.test(n.content) || n.children.some(deepHit));

  // depth 1 = chapter, 2 = section (Main ideas, Key quotes, ...), 3 = card.
  // Anything below a card is shown inside it as its notes.
  // "Additional Resources" holds whole parts (preface, introduction, ...), so everything
  // in it sits one column further out: depth is the column, lv is how the node looks.
  const GROUP = /^additional resources$/i;
  function make(src, col, side, hue, kind, shift = 0) {
    const depth = col - shift, n = { src, depth: col, lv: depth, side, kids: [], open: false };
    const group = col === 1 && GROUP.test(src.content.trim());
    if (depth === 2) kind = /quote/i.test(src.content) ? "quote" : /summary/i.test(src.content) ? "summary" : "point";
    const branch = depth < 3 && src.children.length > 0;
    n.el = document.createElement(branch ? "button" : "div");
    n.el.className = `bm-node bm-d${depth} bm-${side < 0 ? "left" : "right"}` + (depth === 3 ? " bm-" + kind : "");
    n.el.style.setProperty("--h", hue);
    if (depth < 3) n.el.innerHTML = `<span>${text(src.content)}</span>`;
    else {
      const notes = [];
      (function walk(list) { list.forEach((c) => { notes.push(`<p>${text(c.content)}</p>`); walk(c.children); }); })(src.children);
      n.el.innerHTML = `<div class="bm-head">${text(src.content)}</div>` + notes.join("");
    }
    if (branch) {
      n.kids = src.children.map((c) => make(c, col + 1, side, hue, kind, group ? 1 : shift));
      n.open = re ? src.children.some(deepHit) : level < 0 || col < level;
      n.el.addEventListener("click", () => toggle(n));
    }
    n.hit = !!re && (re.test(src.content) || (depth === 3 && deepHit(src)));
    stage.append(n.el);
    return n;
  }

  const chapters = map.root.children, half = Math.ceil(chapters.length / 2);
  const tops = chapters.map((c, i) => make(c, 1, i < half ? 1 : -1, Math.round(215 + i * 137.5) % 360));
  const all = [];
  (function walk(list) { list.forEach((n) => { all.push(n); walk(n.kids); }); })(tops);

  const root = { x: 0, y: 0, el: document.createElement("div") };
  root.el.className = "bm-node bm-root";
  if (map.cover) {
    const img = new Image();
    img.alt = "Cover of " + map.title;
    img.draggable = false;
    img.onload = () => { layout(); home(false); };
    img.onerror = () => { root.el.textContent = map.title; root.el.classList.add("bm-nocover"); layout(); home(false); };
    img.src = map.cover;
    root.el.append(img);
  } else { root.el.textContent = map.title; root.el.classList.add("bm-nocover"); }
  stage.append(root.el);

  /* ---------- Layout ---------- */

  const shown = (n) => (n.open ? n.kids : []);

  function layout() {
    (function mark(list, on) {
      list.forEach((n) => { n.on = on; n.el.hidden = !on; mark(n.kids, on && n.open); });
    })(tops, true);
    root.w = root.el.offsetWidth; root.h = root.el.offsetHeight;
    all.forEach((n) => { if (n.on) { n.w = n.el.offsetWidth; n.h = n.el.offsetHeight; } });

    const paths = [];
    [1, -1].forEach((side) => {
      const list = tops.filter((n) => n.side === side);
      const colW = [0, 0, 0, 0, 0];
      all.forEach((n) => { if (n.on && n.side === side) colW[n.depth] = Math.max(colW[n.depth], n.w); });
      const colX = [0, root.w / 2 + GAP_X * 1.6];
      colX[2] = colX[1] + colW[1] + GAP_X; colX[3] = colX[2] + colW[2] + GAP_X; colX[4] = colX[3] + colW[3] + GAP_X;
      const size = (n) => {
        const k = shown(n);
        n.kh = k.reduce((s, c) => s + size(c), 0) + Math.max(0, k.length - 1) * (k.length ? GAP_Y[k[0].lv] : 0);
        return (n.th = Math.max(n.h, n.kh));
      };
      const place = (n, top) => {
        n.y = top + n.th / 2;
        n.x = side > 0 ? colX[n.depth] + n.w / 2 : -colX[n.depth] - n.w / 2;
        let t = n.y - n.kh / 2;
        shown(n).forEach((c) => { place(c, t); t += c.th + GAP_Y[c.lv]; });
      };
      const total = list.reduce((s, n) => s + size(n), 0) + Math.max(0, list.length - 1) * GAP_Y[1];
      let t = -total / 2;
      list.forEach((n) => { place(n, t); t += n.th + GAP_Y[1]; });

      const link = (p, c, i, count) => {
        // Spread the lines along the cover's edge so they do not meet in one point.
        const y1 = p === root ? ((i + 0.5) / count - 0.5) * root.h * 0.8 : p.y;
        const x1 = p.x + side * p.w / 2, tip = c.x - side * (c.w / 2 + 3), a = [0, 13, 11, 9][c.lv];
        const x2 = tip - side * a * 0.8, mx = (x1 + x2) / 2, hue = `style="--h:${c.el.style.getPropertyValue("--h")}"`;
        paths.push(`<path class="bm-l${c.lv}" ${hue} d="M${x1},${y1}C${mx},${y1} ${mx},${c.y} ${x2},${c.y}"/>`,
          `<path class="bm-tip" ${hue} d="M${tip},${c.y}L${tip - side * a},${c.y - a / 2}V${c.y + a / 2}Z"/>`);
        shown(c).forEach((g, j, l) => link(c, g, j, l.length));
      };
      list.forEach((n, i) => link(root, n, i, list.length));
    });
    svg.innerHTML = paths.join("");
    [root, ...all].forEach((n) => {
      if (n !== root && !n.on) return;
      n.el.style.transform = `translate(${n.x - n.w / 2}px, ${n.y - n.h / 2}px)`;
      if (n.el.tagName === "BUTTON") n.el.setAttribute("aria-expanded", n.open);
    });
  }

  /* ---------- Pan and zoom ---------- */

  const sel = d3.select(wrap);
  const zoom = d3.zoom().scaleExtent([0.03, 3])
    .filter((e) => (e.type === "wheel" ? e.ctrlKey || e.metaKey : !e.button))
    .on("zoom", (e) => { stage.style.transform = `translate(${e.transform.x}px, ${e.transform.y}px) scale(${e.transform.k})`; });
  sel.call(zoom).on("dblclick.zoom", null);
  // Scroll pans; pinch or Ctrl/Cmd + scroll zooms (as in the other maps).
  const wheel = (e) => {
    if (e.ctrlKey || e.metaKey) return;
    e.preventDefault();
    const k = d3.zoomTransform(wrap).k, u = e.deltaMode === 1 ? 16 : 1;
    sel.interrupt().call(zoom.translateBy, -e.deltaX * u / k, -e.deltaY * u / k);
  };
  wrap.addEventListener("wheel", wheel, { passive: false });
  const move = (t, smooth) => (smooth && !calm ? sel.transition().duration(350) : sel.interrupt()).call(zoom.transform, t);

  function boxOf(nodes) {
    return nodes.reduce((b, n) => [Math.min(b[0], n.x - n.w / 2), Math.min(b[1], n.y - n.h / 2),
      Math.max(b[2], n.x + n.w / 2), Math.max(b[3], n.y + n.h / 2)], [Infinity, Infinity, -Infinity, -Infinity]);
  }
  function scaleFor(b, max) {
    const pad = wrap.clientWidth < 600 ? 12 : 36;
    return Math.min(max, (wrap.clientWidth - 2 * pad) / (b[2] - b[0]), (wrap.clientHeight - 2 * pad) / (b[3] - b[1]));
  }
  function show(b, k, smooth) {
    // Too tall for this scale: start at the top instead of the middle.
    const tall = (b[3] - b[1]) * k > wrap.clientHeight - 16;
    const y = tall ? 16 - k * b[1] : wrap.clientHeight / 2 - k * (b[1] + b[3]) / 2;
    move(d3.zoomIdentity.translate(wrap.clientWidth / 2 - k * (b[0] + b[2]) / 2, y).scale(k), smooth);
  }
  function fit(smooth) {
    const b = boxOf([root, ...all.filter((n) => n.on)]);
    // Keep the cover in the middle of the screen, not the middle of the box.
    const x = Math.max(-b[0], b[2]), y = Math.max(-b[1], b[3]), c = [-x, -y, x, y];
    show(c, scaleFor(c, 1.4), smooth !== false);
  }
  // First view: everything, or the first match when the matches are far apart.
  function home(smooth) {
    fit(smooth);
    const first = re && all.find((n) => n.on && n.hit);
    if (first && d3.zoomTransform(wrap).k < 0.4) focus(first, smooth);
  }
  function focus(n, smooth) {
    const list = [];
    (function walk(x) { list.push(x); shown(x).forEach(walk); })(n);
    const holds = (c) => c === n || c.kids.some(holds);
    let up = tops.find(holds);
    if (up !== n && GROUP.test(up.src.content.trim())) up = up.kids.find(holds);
    let b = boxOf([up, ...list]), k = scaleFor(b, 1.25);
    if (k < 0.75) { b = boxOf(list); k = scaleFor(b, 1.25); }   // no room for the chapter as well
    if (k < 0.75 && list.length > 1) { b = boxOf(shown(n)); k = scaleFor(b, 1.25); }   // small screen: the opened nodes only
    show(b, Math.max(k, Math.min(0.75, (wrap.clientWidth - 24) / (b[2] - b[0]))), smooth !== false);
  }

  function toggle(n) {
    const x = n.x, y = n.y, t = d3.zoomTransform(wrap);
    n.open = !n.open;
    layout();
    // Hold the clicked node still while the others make room, then move to it.
    move(d3.zoomIdentity.translate(t.x + t.k * (x - n.x), t.y + t.k * (y - n.y)).scale(t.k), false);
    if (n.open) focus(n); else show(boxOf([n]), t.k, true);
  }

  // Tabbing to a node outside the view brings it in.
  const onFocus = (e) => {
    wrap.scrollLeft = wrap.scrollTop = 0;
    const n = all.find((a) => a.el === e.target);
    if (!n || !e.target.matches(":focus-visible")) return;
    const r = e.target.getBoundingClientRect(), w = wrap.getBoundingClientRect();
    if (r.left < w.left || r.right > w.right || r.top < w.top || r.bottom > w.bottom) show(boxOf([n]), Math.max(0.75, d3.zoomTransform(wrap).k), true);
  };
  wrap.addEventListener("focusin", onFocus);

  layout();
  home(false);
  return {
    fit,
    rescale: (k) => (calm ? sel : sel.transition().duration(200)).call(zoom.scaleBy, k),
    destroy() {
      sel.interrupt().on(".zoom", null);
      wrap.removeEventListener("wheel", wheel);
      wrap.removeEventListener("focusin", onFocus);
      wrap.textContent = "";
    },
  };
}
