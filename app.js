/* Giao diện "Đường thẳng phân loại" – JavaScript thuần, không thư viện, không gọi mạng. */
(function () {
  "use strict";
  const C = window.Core;
  const $ = (id) => document.getElementById(id);
  const NS = "http://www.w3.org/2000/svg";

  // ---------- hệ tọa độ SVG
  const B = { xMin: -0.6, xMax: 10.6, yMin: -0.6, yMax: 9.6 };   // khung vẽ
  const GRID = { xMin: 0, xMax: 10, yMin: 0, yMax: 9 };         // lưới điểm nguyên cho điểm điều khiển
  const U = 52, PADL = 30, PADR = 16, PADT = 18, PADB = 34;
  const W = PADL + (B.xMax - B.xMin) * U + PADR;
  const H = PADT + (B.yMax - B.yMin) * U + PADB;
  const sx = (x) => PADL + (x - B.xMin) * U;
  const sy = (y) => PADT + (B.yMax - y) * U;

  const teacher = new URLSearchParams(location.search).get("gv") === "1";
  const INITIAL = () => ({
    model: { ...C.PRESETS.M1 },
    handles: null,
    sets: { train: true, test: false, extra: false },
    live: false,
    revealed: false,
    prediction: null,
    probe: null,
    challenge: false,
  });
  let S = INITIAL();
  S.handles = C.handlePoints(S.model, GRID);

  const svg = $("plane");
  svg.setAttribute("viewBox", `0 0 ${W} ${H}`);

  function el(name, attrs, parent, text) {
    const e = document.createElementNS(NS, name);
    for (const k in attrs) e.setAttribute(k, attrs[k]);
    if (text != null) e.textContent = text;
    if (parent) parent.appendChild(e);
    return e;
  }

  const shownPoints = () => Object.keys(S.sets).filter((k) => S.sets[k]).flatMap((k) => C.POINTS[k]);

  // ---------- thay đổi trạng thái
  function changed(opts = {}) {
    if (!S.live) S.revealed = false;
    if (opts.recomputeHandles) S.handles = C.handlePoints(S.model, GRID);
    render();
  }

  function setModel(m, opts = { recomputeHandles: true }) {
    S.model = { ...m };
    changed(opts);
  }

  // ---------- vẽ mặt phẳng
  function drawPlane(res) {
    svg.textContent = "";
    const m = S.model;

    // lưới
    const g = el("g", { class: "grid" }, svg);
    for (let x = Math.ceil(B.xMin); x <= B.xMax; x++) el("line", { x1: sx(x), y1: sy(B.yMin), x2: sx(x), y2: sy(B.yMax) }, g);
    for (let y = Math.ceil(B.yMin); y <= B.yMax; y++) el("line", { x1: sx(B.xMin), y1: sy(y), x2: sx(B.xMax), y2: sy(y) }, g);

    // miền Loại 1
    if (!C.isDegenerate(m)) {
      const poly = C.halfPlanePolygon(m, B);
      if (poly.length >= 3) {
        el("polygon", { class: "region", points: poly.map((p) => `${sx(p.x)},${sy(p.y)}`).join(" ") }, svg);
        const cx = poly.reduce((s, p) => s + p.x, 0) / poly.length;
        const cy = poly.reduce((s, p) => s + p.y, 0) / poly.length;
        el("text", { class: "region-label", x: sx(cx), y: sy(cy), "text-anchor": "middle" }, svg, "miền Loại 1");
      }
    }

    // trục
    el("line", { class: "axis", x1: sx(B.xMin), y1: sy(0), x2: sx(B.xMax) + 8, y2: sy(0) }, svg);
    el("line", { class: "axis", x1: sx(0), y1: sy(B.yMin), x2: sx(0), y2: sy(B.yMax) - 8 }, svg);
    el("path", { d: `M${sx(B.xMax) + 12},${sy(0)} l-10,-5 v10 z`, fill: "#222" }, svg);
    el("path", { d: `M${sx(0)},${sy(B.yMax) - 12} l-5,10 h10 z`, fill: "#222" }, svg);
    for (let x = 0; x <= 10; x++) el("text", { class: "tick", x: sx(x), y: sy(0) + 18, "text-anchor": "middle" }, svg, x === 0 ? "O" : x);
    for (let y = 1; y <= 9; y++) el("text", { class: "tick", x: sx(0) - 8, y: sy(y) + 4, "text-anchor": "end" }, svg, y);
    el("text", { class: "axis-name", x: sx(B.xMax) - 4, y: sy(0) - 8, "text-anchor": "end" }, svg, "x (trăm gam)");
    el("text", { class: "axis-name", x: sx(0) + 8, y: sy(B.yMax) + 6 }, svg, "y (vết đốm)");

    // đường thẳng bờ
    const seg = C.clipLine(m, B);
    if (seg) {
      el("line", {
        class: "bline", x1: sx(seg[0].x), y1: sy(seg[0].y), x2: sx(seg[1].x), y2: sy(seg[1].y),
        "stroke-dasharray": m.strict ? "10 7" : "none",
      }, svg);
    }

    // thử thách trung điểm
    if (S.challenge) {
      el("line", { class: "challenge", x1: sx(3), y1: sy(0), x2: sx(9), y2: sy(8) }, svg);
      el("rect", { class: "challenge-mid", x: sx(6) - 13, y: sy(4) - 13, width: 26, height: 26, rx: 4 }, svg);
      el("text", { class: "wrong-text", x: sx(6) + 16, y: sy(4) + 22, fill: "#8a5a00", style: "fill:#8a5a00" }, svg, "trung điểm K5B4");
    }

    // các quả
    const showWrong = S.revealed || S.live;
    const wrongIds = new Set(res.wrong.map((w) => w.id));
    const offsets = labelOffsets(shownPoints());
    for (const p of shownPoints()) {
      const o = offsets[p.id];
      const X = sx(p.x) + o.shift, Y = sy(p.y) - o.shift; // quả trùng tọa độ được dịch nhẹ để thấy cả hai
      const grp = el("g", {}, svg);
      el("title", {}, grp, `${p.id} (${p.x}; ${p.y}) – nhãn Loại ${p.label} – bộ ${C.SET_NAMES[p.set]}` +
        (o.shift ? " – vẽ lệch nhẹ vì trùng tọa độ với quả khác" : ""));
      const fill = p.set === "train" ? "#111" : p.set === "test" ? "#fff" : "#8a8a8a";
      if (p.label === 1) {
        el("circle", { cx: X, cy: Y, r: 8, fill, stroke: "#111", "stroke-width": p.set === "train" ? 1 : 2.4 }, grp);
      } else {
        const d = `M${X - 7},${Y - 7}L${X + 7},${Y + 7}M${X + 7},${Y - 7}L${X - 7},${Y + 7}`;
        if (p.set !== "train") el("path", { d, stroke: "#111", "stroke-width": 7, "stroke-linecap": "round" }, grp);
        el("path", { d, stroke: fill, "stroke-width": p.set === "train" ? 4.5 : 3.2, "stroke-linecap": "round" }, grp);
      }
      el("text", { class: "pt-label", x: X + o.dx, y: Y + o.dy, "text-anchor": o.anchor }, grp, p.id);
      if (showWrong && wrongIds.has(p.id)) {
        el("circle", { class: "wrong-ring", cx: X, cy: Y, r: 15 }, grp);
        el("text", { class: "wrong-text", x: X, y: Y + 28, "text-anchor": "middle" }, grp, "SAI");
      }
    }

    // điểm thử
    if (S.probe && S.probe.x >= B.xMin && S.probe.x <= B.xMax && S.probe.y >= B.yMin && S.probe.y <= B.yMax) {
      const X = sx(S.probe.x), Y = sy(S.probe.y);
      el("path", { class: "probe", d: `M${X},${Y - 10}L${X + 10},${Y}L${X},${Y + 10}L${X - 10},${Y}Z` }, svg);
      el("text", { class: "pt-label", x: X + 12, y: Y - 10 }, svg, `M(${S.probe.x}; ${S.probe.y})`);
    }

    // điểm điều khiển
    if (S.handles) S.handles.forEach((h, i) => drawHandle(h, i));
  }

  // tránh nhãn đè nhau khi hai điểm trùng hoặc sát nhau
  function labelOffsets(points) {
    const out = {};
    const byPos = {};
    for (const p of points) (byPos[p.x + "," + p.y] = byPos[p.x + "," + p.y] || []).push(p);
    for (const k in byPos) {
      byPos[k].forEach((p, i) => {
        const alone = byPos[k].length === 1;
        out[p.id] = i === 0
          ? { dx: alone ? 10 : -10, dy: -9, anchor: alone ? "start" : "end", shift: 0 }
          : { dx: 12, dy: -10, anchor: "start", shift: 9 * i };
      });
    }
    return out;
  }

  // ---------- kéo điểm điều khiển
  function drawHandle(h, i) {
    // vùng chạm lớn, trong suốt – dễ kéo trên điện thoại
    const hit = el("circle", { cx: sx(h.x), cy: sy(h.y), r: 26, fill: "transparent", style: "cursor:grab" }, svg);
    const c = el("circle", {
      class: "handle", cx: sx(h.x), cy: sy(h.y), r: 11, tabindex: 0, role: "slider",
      "aria-label": `Điểm điều khiển ${i + 1} của đường thẳng, tọa độ (${fmtNum(h.x)}; ${fmtNum(h.y)}). Dùng phím mũi tên để di chuyển.`,
    }, svg);
    c.addEventListener("pointerdown", (ev) => startDrag(ev, i, c));
    hit.addEventListener("pointerdown", (ev) => startDrag(ev, i, hit));
    c.addEventListener("keydown", (ev) => {
      const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] }[ev.key];
      if (!d) return;
      ev.preventDefault();
      moveHandle(i, { x: Math.round(S.handles[i].x) + d[0], y: Math.round(S.handles[i].y) + d[1] });
      const again = svg.querySelectorAll(".handle")[i];
      if (again) again.focus();
    });
  }

  function toPlane(ev) {
    const pt = svg.createSVGPoint();
    pt.x = ev.clientX; pt.y = ev.clientY;
    const p = pt.matrixTransform(svg.getScreenCTM().inverse());
    return { x: (p.x - PADL) / U + B.xMin, y: B.yMax - (p.y - PADT) / U };
  }

  const clampGrid = (p) => ({
    x: Math.min(GRID.xMax, Math.max(GRID.xMin, Math.round(p.x))),
    y: Math.min(GRID.yMax, Math.max(GRID.yMin, Math.round(p.y))),
  });

  function moveHandle(i, target) {
    const hs = S.handles.map((h) => clampGrid(h)); // làm tròn cả hai để hệ số luôn nguyên
    hs[i] = clampGrid(target);
    const m = C.lineFromPoints(hs[0], hs[1], S.model);
    if (!m) return; // hai điểm trùng nhau
    S.handles = hs;
    S.model = m;
    changed({ recomputeHandles: false });
  }

  function startDrag(ev, i, node) {
    ev.preventDefault();
    node.setPointerCapture && node.setPointerCapture(ev.pointerId);
    let last = null;
    const move = (e) => {
      const p = clampGrid(toPlane(e));
      if (last && p.x === last.x && p.y === last.y) return;
      last = p;
      moveHandle(i, p);
    };
    const up = () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", up);
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", up);
  }

  const fmtNum = (n) => {
    const r = Math.round(n * 100) / 100;
    const s = Number.isInteger(r) ? String(r) : String(r).replace(".", ",");
    return s.replace("-", "−");
  };

  // ---------- bảng điều khiển
  function renderControls() {
    const m = S.model;
    for (const k of ["a", "b", "c"]) {
      const inp = $("in-" + k);
      if (document.activeElement !== inp || inp.value === "" || Number(inp.value) !== m[k]) {
        if (document.activeElement !== inp) inp.value = m[k];
      }
    }
    $("ineq").textContent = C.isDegenerate(m) ? "—" : C.formatIneq(m);
    $("sign-ge").setAttribute("aria-pressed", String(!m.strict));
    $("sign-gt").setAttribute("aria-pressed", String(m.strict));
    const err = $("model-error");
    err.hidden = !C.isDegenerate(m);
    err.textContent = "a và b không được đồng thời bằng 0.";
    for (const k of ["train", "test", "extra"]) $("set-" + k).checked = S.sets[k];
    $("live").checked = S.live;
    $("t-challenge").setAttribute("aria-pressed", String(S.challenge));
  }

  function renderResults(res) {
    const pts = shownPoints();
    $("n-shown").textContent = pts.length;
    $("in-predict").max = pts.length;
    const show = S.revealed || S.live;
    $("predict-box").hidden = S.live || S.revealed;
    $("result-box").hidden = !show;
    if (!show) return;

    const m = S.model;
    const deg = C.isDegenerate(m);
    $("result-summary").textContent = deg
      ? "Chưa có mô hình hợp lệ."
      : `Máy xếp đúng ${res.correct}/${res.total} quả = ${C.percent(res.correct, res.total)}%`;

    const ul = $("result-sets");
    ul.textContent = "";
    if (!deg) {
      for (const k of ["train", "test", "extra"]) {
        if (!S.sets[k]) continue;
        const r = C.evaluate(m, C.POINTS[k]);
        const li = document.createElement("li");
        li.textContent = `${C.SET_NAMES[k]}: ${r.correct}/${r.total} = ${C.percent(r.correct, r.total)}%` +
          (r.wrong.length ? ` · sai: ${r.wrong.map((w) => w.id).join(", ")}` : "");
        ul.appendChild(li);
      }
      if (S.prediction != null && !S.live) {
        const li = document.createElement("li");
        li.textContent = `Em dự đoán ${S.prediction} quả – thực tế ${res.correct} quả` +
          (S.prediction === res.correct ? " (chính xác!)" : ".");
        ul.appendChild(li);
      }
    }

    const fb = $("feedback");
    fb.textContent = "";
    const tags = { error: "Lỗi", hint: "Gợi ý", data: "Dữ liệu", ok: "Tốt", info: "Lưu ý" };
    for (const msg of C.feedback(m, pts, res)) {
      const p = document.createElement("p");
      p.className = "msg " + msg.kind;
      const b = document.createElement("b");
      b.className = "tag";
      b.textContent = tags[msg.kind];
      p.append(b, document.createTextNode(msg.text));
      fb.appendChild(p);
    }

    const t = $("result-table");
    t.textContent = "";
    if (deg) return;
    const head = t.insertRow();
    for (const h of ["Quả", "(x; y)", "Nhãn", `Giá trị ${leftSide(m)}`, "Máy xếp", "Kết quả"]) {
      const th = document.createElement("th"); th.textContent = h; head.appendChild(th);
    }
    for (const r of res.rows) {
      const tr = t.insertRow();
      const cells = [r.id, `(${r.x}; ${r.y})`, `Loại ${r.label}`, fmtNum(r.v) + (r.onBoundary ? " (trên bờ)" : ""), `Loại ${r.pred}`, r.ok ? "Đúng" : "SAI"];
      cells.forEach((v, i) => {
        const td = tr.insertCell(); td.textContent = v;
        if (i === 5) td.className = r.ok ? "good" : "bad";
      });
    }
  }

  const leftSide = (m) => C.formatIneq(m).split(/ [≥>] /)[0];

  function renderProbe() {
    const out = $("probe-out");
    if (!S.probe) { out.textContent = ""; return; }
    out.textContent = C.isDegenerate(S.model) ? "Chưa có mô hình hợp lệ." : `M(${S.probe.x}; ${S.probe.y}): ` + C.explain(S.model, S.probe).text;
  }

  function render() {
    const res = C.isDegenerate(S.model)
      ? { rows: [], correct: 0, total: shownPoints().length, wrong: [] }
      : C.evaluate(S.model, shownPoints());
    drawPlane(res);
    renderControls();
    renderResults(res);
    renderProbe();
  }

  // ---------- sự kiện
  const LIMIT = { a: 20, b: 20, c: 99 };
  const clampCoef = (k, v) => Math.max(-LIMIT[k], Math.min(LIMIT[k], v));

  for (const k of ["a", "b", "c"]) {
    $("in-" + k).addEventListener("input", (e) => {
      const v = parseInt(e.target.value, 10);
      if (Number.isNaN(v)) return;
      setModel({ ...S.model, [k]: clampCoef(k, v) });
    });
    $("in-" + k).addEventListener("blur", () => renderControls());
  }
  document.querySelectorAll("[data-step]").forEach((btn) =>
    btn.addEventListener("click", () => {
      const [k, d] = btn.dataset.step.split(":");
      setModel({ ...S.model, [k]: clampCoef(k, S.model[k] + Number(d)) });
    })
  );
  $("sign-ge").addEventListener("click", () => setModel({ ...S.model, strict: false }, {}));
  $("sign-gt").addEventListener("click", () => setModel({ ...S.model, strict: true }, {}));
  $("btn-flip").addEventListener("click", () => setModel(C.flip(S.model), {}));
  document.querySelectorAll("[data-preset]").forEach((btn) =>
    btn.addEventListener("click", () => setModel(C.PRESETS[btn.dataset.preset]))
  );
  for (const k of ["train", "test", "extra"]) {
    $("set-" + k).addEventListener("change", (e) => { S.sets[k] = e.target.checked; changed(); });
  }
  $("live").addEventListener("change", (e) => { S.live = e.target.checked; S.revealed = false; render(); });

  function check() {
    const n = shownPoints().length;
    const raw = $("in-predict").value.trim();
    const v = Number(raw);
    const err = $("predict-error");
    if (raw === "" || !Number.isInteger(v) || v < 0 || v > n) {
      err.hidden = false;
      err.textContent = `Hãy nhập một số nguyên từ 0 đến ${n} trước khi kiểm tra.`;
      return;
    }
    err.hidden = true;
    S.prediction = v;
    S.revealed = true;
    render();
  }
  $("btn-check").addEventListener("click", check);
  $("in-predict").addEventListener("keydown", (e) => { if (e.key === "Enter") check(); });

  function probe() {
    const x = parseInt($("probe-x").value, 10), y = parseInt($("probe-y").value, 10);
    if (Number.isNaN(x) || Number.isNaN(y)) { S.probe = null; $("probe-out").textContent = "Nhập x và y là số nguyên."; drawPlane(currentRes()); return; }
    S.probe = { x, y };
    render();
  }
  const currentRes = () => (C.isDegenerate(S.model) ? { rows: [], correct: 0, total: 0, wrong: [] } : C.evaluate(S.model, shownPoints()));
  $("btn-probe").addEventListener("click", probe);
  for (const id of ["probe-x", "probe-y"]) $(id).addEventListener("keydown", (e) => { if (e.key === "Enter") probe(); });
  $("btn-probe-clear").addEventListener("click", () => { S.probe = null; $("probe-x").value = ""; $("probe-y").value = ""; render(); });

  $("btn-text").addEventListener("click", (e) => {
    const on = document.documentElement.classList.toggle("big");
    e.currentTarget.setAttribute("aria-pressed", String(on));
  });
  $("btn-reset").addEventListener("click", () => {
    S = INITIAL();
    S.handles = C.handlePoints(S.model, GRID);
    $("in-predict").value = "";
    $("probe-x").value = ""; $("probe-y").value = "";
    $("predict-error").hidden = true;
    render();
  });

  if (teacher) {
    $("teacher-badge").hidden = false;
    $("teacher-card").hidden = false;
    $("t-answer").addEventListener("click", () => {
      S.sets.train = true; S.sets.test = true;
      setModel({ a: 2, b: -1, c: 6, strict: true });
    });
    $("t-challenge").addEventListener("click", () => {
      S.challenge = !S.challenge;
      if (S.challenge) { S.sets.train = S.sets.test = S.sets.extra = true; }
      changed();
    });
  }

  render();
})();
