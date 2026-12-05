/* Lõi tính toán – dùng chung cho trình duyệt (window.Core) và Node (module.exports).
 * Mô hình: quả là "Loại 1" khi a·x + b·y ≥ c (strict = false) hoặc a·x + b·y > c (strict = true). */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.Core = factory();
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  // x = khối lượng (trăm gam), y = số vết đốm, label: 1 = Loại 1, 2 = Loại 2 (số liệu giả định)
  const DATA = {
    train: [
      ["Q1", 2, 0, 2], ["Q2", 3, 1, 2], ["Q3", 4, 0, 1], ["Q4", 4, 1, 1], ["Q5", 5, 1, 1], ["Q6", 5, 3, 1],
      ["Q7", 6, 2, 1], ["Q8", 6, 4, 1], ["Q9", 2, 3, 2], ["Q10", 3, 4, 2], ["Q11", 4, 5, 2], ["Q12", 5, 6, 2],
    ],
    test: [["K1", 5, 2, 1], ["K2", 2, 1, 2], ["K3", 4, 4, 2], ["K4", 6, 3, 1], ["K5", 3, 0, 2], ["K6", 5, 5, 2]],
    extra: [["B1", 6, 1, 1], ["B2", 3, 5, 2], ["B3", 2, 0, 1], ["B4", 9, 8, 2]],
  };
  const SET_NAMES = { train: "Huấn luyện", test: "Kiểm tra", extra: "Bổ sung" };
  const POINTS = {};
  for (const set of Object.keys(DATA)) {
    POINTS[set] = DATA[set].map(([id, x, y, label]) => ({ id, x, y, label, set }));
  }
  const TRAIN_RANGE = { xMin: 2, xMax: 6, yMin: 0, yMax: 6 };
  const PRESETS = {
    M1: { a: 1, b: 0, c: 4, strict: false },
    M2: { a: 2, b: -1, c: 6, strict: false },
  };

  function gcd(a, b) {
    a = Math.abs(a); b = Math.abs(b);
    while (b) [a, b] = [b, a % b];
    return a;
  }

  function normalize(m) {
    const g = gcd(gcd(m.a, m.b), m.c) || 1;
    return { ...m, a: m.a / g, b: m.b / g, c: m.c / g };
  }

  const isDegenerate = (m) => m.a === 0 && m.b === 0;
  const value = (m, p) => m.a * p.x + m.b * p.y;
  const satisfies = (m, p) => (m.strict ? value(m, p) > m.c : value(m, p) >= m.c);
  const predict = (m, p) => (satisfies(m, p) ? 1 : 2);

  function evaluate(m, points) {
    const rows = points.map((p) => {
      const v = value(m, p);
      const pred = predict(m, p);
      return { ...p, v, pred, ok: pred === p.label, onBoundary: v === m.c };
    });
    const correct = rows.filter((r) => r.ok).length;
    return { rows, correct, total: rows.length, wrong: rows.filter((r) => !r.ok) };
  }

  function percent(correct, total) {
    if (!total) return "0";
    const p = Math.round((correct / total) * 1000) / 10;
    return Number.isInteger(p) ? String(p) : p.toFixed(1).replace(".", ",");
  }

  /* Đường thẳng qua hai điểm, hệ số nguyên tối giản. Giữ hướng vectơ pháp tuyến (a; b)
   * cùng phía với mô hình cũ để miền "Loại 1" không bị lật khi kéo. */
  function lineFromPoints(p1, p2, prev) {
    if (p1.x === p2.x && p1.y === p2.y) return null;
    let a = p2.y - p1.y;
    let b = p1.x - p2.x;
    let m = normalize({ a, b, c: a * p1.x + b * p1.y, strict: prev ? prev.strict : false });
    if (prev && m.a * prev.a + m.b * prev.b < 0) m = { ...m, a: -m.a, b: -m.b, c: -m.c };
    return { ...m, a: m.a + 0, b: m.b + 0, c: m.c + 0 }; // bỏ -0
  }

  const flip = (m) => ({ ...m, a: -m.a + 0, b: -m.b + 0, c: -m.c + 0 });

  /* Đa giác miền a·x + b·y ≥ c cắt trong khung chữ nhật (Sutherland–Hodgman). */
  function halfPlanePolygon(m, B) {
    let poly = [
      { x: B.xMin, y: B.yMin }, { x: B.xMax, y: B.yMin },
      { x: B.xMax, y: B.yMax }, { x: B.xMin, y: B.yMax },
    ];
    const f = (p) => m.a * p.x + m.b * p.y - m.c;
    const out = [];
    for (let i = 0; i < poly.length; i++) {
      const P = poly[i], Q = poly[(i + 1) % poly.length];
      const fp = f(P), fq = f(Q);
      if (fp >= 0) out.push(P);
      if ((fp >= 0) !== (fq >= 0)) {
        const t = fp / (fp - fq);
        out.push({ x: P.x + t * (Q.x - P.x), y: P.y + t * (Q.y - P.y) });
      }
    }
    return out;
  }

  /* Đoạn của đường thẳng nằm trong khung (để vẽ). */
  function clipLine(m, B) {
    if (isDegenerate(m)) return null;
    const pts = [];
    const add = (x, y) => {
      if (x >= B.xMin - 1e-9 && x <= B.xMax + 1e-9 && y >= B.yMin - 1e-9 && y <= B.yMax + 1e-9 &&
          !pts.some((p) => Math.abs(p.x - x) < 1e-9 && Math.abs(p.y - y) < 1e-9)) pts.push({ x, y });
    };
    if (m.b !== 0) { add(B.xMin, (m.c - m.a * B.xMin) / m.b); add(B.xMax, (m.c - m.a * B.xMax) / m.b); }
    if (m.a !== 0) { add((m.c - m.b * B.yMin) / m.a, B.yMin); add((m.c - m.b * B.yMax) / m.a, B.yMax); }
    return pts.length >= 2 ? [pts[0], pts[1]] : null;
  }

  /* Hai điểm điều khiển trên đường thẳng: ưu tiên điểm nguyên trong lưới, xa nhau nhất. */
  const ALL_POINTS = [].concat(...Object.values(DATA)).map(([, x, y]) => x + "," + y);

  function handlePoints(m, grid) {
    if (isDegenerate(m)) return null;
    let lattice = [];
    for (let x = grid.xMin; x <= grid.xMax; x++)
      for (let y = grid.yMin; y <= grid.yMax; y++)
        if (m.a * x + m.b * y === m.c) lattice.push({ x, y });
    // tránh đặt điểm điều khiển đè lên quả xoài hoặc nằm trên trục tọa độ (nếu còn đủ lựa chọn)
    const free = lattice.filter((p) => !ALL_POINTS.includes(p.x + "," + p.y));
    if (free.length >= 2) lattice = free;
    const offAxis = lattice.filter((p) => p.x !== 0 && p.y !== 0);
    if (offAxis.length >= 2) lattice = offAxis;
    if (lattice.length >= 2) {
      let best = [lattice[0], lattice[1]], d = -1;
      for (let i = 0; i < lattice.length; i++)
        for (let j = i + 1; j < lattice.length; j++) {
          const dd = (lattice[i].x - lattice[j].x) ** 2 + (lattice[i].y - lattice[j].y) ** 2;
          if (dd > d) { d = dd; best = [lattice[i], lattice[j]]; }
        }
      return best;
    }
    const seg = clipLine(m, grid);
    if (!seg) return null;
    const lerp = (t) => ({ x: seg[0].x + t * (seg[1].x - seg[0].x), y: seg[0].y + t * (seg[1].y - seg[0].y) });
    return [lerp(0.25), lerp(0.75)];
  }

  /* Hiển thị bất phương trình: 2x − y > 6, x ≥ 4, −x + 3y ≥ 0 ... */
  function formatIneq(m) {
    const term = (k, v, first) => {
      if (k === 0) return "";
      const sign = k < 0 ? (first ? "−" : " − ") : first ? "" : " + ";
      const abs = Math.abs(k);
      return sign + (abs === 1 ? "" : abs) + v;
    };
    let left = term(m.a, "x", true);
    left += term(m.b, "y", left === "");
    if (left === "") left = "0";
    const c = m.c < 0 ? "−" + Math.abs(m.c) : String(m.c);
    return `${left} ${m.strict ? ">" : "≥"} ${c}`;
  }

  const fmt = (n) => (n < 0 ? "−" + Math.abs(n) : String(n));

  /* Phép tính minh họa cho một điểm: 2·5 + (−1)·2 = 8 */
  function explain(m, p) {
    const part = (k, v) => (k < 0 ? `(${fmt(k)})·${fmt(v)}` : `${k}·${fmt(v)}`);
    const v = value(m, p);
    const ok = satisfies(m, p);
    return {
      v,
      text: `${part(m.a, p.x)} + ${part(m.b, p.y)} = ${fmt(v)}; ${fmt(v)} ${m.strict ? ">" : "≥"} ${fmt(m.c)} ${ok ? "đúng" : "sai"} → Loại ${ok ? 1 : 2}`,
    };
  }

  /* Phản hồi có mục tiêu: gợi mở, không đưa đáp án. */
  function feedback(m, points, res) {
    const msgs = [];
    if (isDegenerate(m)) {
      return [{ kind: "error", text: "a và b không được đồng thời bằng 0 – khi đó đây không còn là bất phương trình bậc nhất hai ẩn." }];
    }
    if (!res.total) return [{ kind: "info", text: "Hãy bật ít nhất một bộ dữ liệu." }];

    // hai quả trùng tọa độ nhưng khác nhãn
    const seen = new Map();
    for (const p of points) {
      const k = p.x + "," + p.y;
      if (seen.has(k) && seen.get(k).label !== p.label) {
        msgs.push({ kind: "data", text: `${seen.get(k).id} và ${p.id} trùng tọa độ (${p.x}; ${p.y}) nhưng khác nhãn. Không đường thẳng nào tách được hai điểm trùng nhau – lỗi nằm ở mô hình hay ở dữ liệu?` });
      } else if (!seen.has(k)) seen.set(k, p);
    }
    const dupIds = new Set();
    for (const p of points) for (const q of points) if (p !== q && p.x === q.x && p.y === q.y && p.label !== q.label) dupIds.add(p.id);

    const wrong = res.wrong.filter((w) => !dupIds.has(w.id));
    const boundary = wrong.filter((w) => w.onBoundary);
    if (boundary.length) {
      msgs.push({ kind: "hint", text: `${boundary.map((w) => w.id).join(", ")} nằm đúng trên đường thẳng bờ (giá trị bằng ${fmt(m.c)}) và đang bị xếp sai. Dấu “≥” hay “>” quyết định điểm trên bờ thuộc loại nào – thử đổi dấu?` });
    }
    const far = wrong.filter((w) => w.x < TRAIN_RANGE.xMin || w.x > TRAIN_RANGE.xMax || w.y < TRAIN_RANGE.yMin || w.y > TRAIN_RANGE.yMax);
    if (far.length) {
      msgs.push({ kind: "data", text: `${far.map((w) => w.id).join(", ")} nằm xa vùng dữ liệu huấn luyện (x từ 2 đến 6, y từ 0 đến 6). Mô hình đã “thấy” đủ quả ở vùng này chưa?` });
    }
    if (res.wrong.length > res.total / 2) {
      msgs.push({ kind: "hint", text: "Hơn một nửa số quả bị xếp sai – có thể miền “Loại 1” đang nằm ở phía ngược lại. Thử nút “Đổi phía”." });
    }
    if (wrong.length && m.b === 0) {
      msgs.push({ kind: "hint", text: "Quy tắc hiện tại có b = 0 nên không dùng số vết đốm y. Các quả bị sai có điểm gì chung về y?" });
    } else if (wrong.length && m.a === 0) {
      msgs.push({ kind: "hint", text: "Quy tắc hiện tại có a = 0 nên không dùng khối lượng x. Các quả bị sai có điểm gì chung về x?" });
    }
    if (!res.wrong.length) {
      msgs.push({ kind: "ok", text: "Mô hình xếp đúng tất cả các quả đang hiển thị. Thử bật thêm bộ dữ liệu khác để kiểm tra." });
    } else if (!msgs.length) {
      msgs.push({ kind: "hint", text: "Quan sát các quả được khoanh “SAI”: chúng nằm ở phía nào của đường thẳng? Thử xoay hoặc dịch đường thẳng." });
    }
    return msgs;
  }

  return {
    DATA, POINTS, SET_NAMES, PRESETS, TRAIN_RANGE,
    gcd, normalize, isDegenerate, value, satisfies, predict, evaluate, percent,
    lineFromPoints, flip, halfPlanePolygon, clipLine, handlePoints, formatIneq, explain, feedback,
  };
});
