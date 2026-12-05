// Chạy: node --test tests/
const test = require("node:test");
const assert = require("node:assert/strict");
const C = require("../core.js");

const M1 = C.PRESETS.M1;                 // x ≥ 4
const M2 = C.PRESETS.M2;                 // 2x − y ≥ 6
const M3 = { ...M2, strict: true };      // 2x − y > 6
const ids = (rows) => rows.map((r) => r.id);

test("tỉ lệ đúng khớp đáp án Phiếu học tập số 2", () => {
  const cases = [
    [M1, "train", 10, ["Q11", "Q12"], "83,3"],
    [M1, "test", 4, ["K3", "K6"], "66,7"],
    [M2, "train", 12, [], "100"],
    [M2, "test", 5, ["K5"], "83,3"],
    [M3, "train", 12, [], "100"],
    [M3, "test", 6, [], "100"],
    [M3, "extra", 2, ["B3", "B4"], "50"],
  ];
  for (const [m, set, correct, wrong, pct] of cases) {
    const r = C.evaluate(m, C.POINTS[set]);
    assert.equal(r.correct, correct, `${C.formatIneq(m)} / ${set}`);
    assert.deepEqual(ids(r.wrong), wrong);
    assert.equal(C.percent(r.correct, r.total), pct);
  }
});

test("K5 nằm trên bờ của M2; giá trị 2x − y đúng như đáp án", () => {
  const r = C.evaluate(M2, C.POINTS.test);
  assert.deepEqual(r.rows.map((x) => x.v), [8, 3, 4, 9, 6, 5]);
  assert.equal(r.rows.find((x) => x.id === "K5").onBoundary, true);
  assert.deepEqual(C.evaluate(M2, C.POINTS.train).rows.map((x) => x.v), [4, 5, 8, 7, 9, 7, 10, 8, 1, 2, 3, 4]);
});

test("thử thách: Q8 là trung điểm K5–B4", () => {
  const k5 = C.POINTS.test.find((p) => p.id === "K5"), b4 = C.POINTS.extra.find((p) => p.id === "B4");
  const q8 = C.POINTS.train.find((p) => p.id === "Q8");
  assert.deepEqual({ x: (k5.x + b4.x) / 2, y: (k5.y + b4.y) / 2 }, { x: q8.x, y: q8.y });
});

test("định dạng bất phương trình", () => {
  assert.equal(C.formatIneq(M1), "x ≥ 4");
  assert.equal(C.formatIneq(M2), "2x − y ≥ 6");
  assert.equal(C.formatIneq(M3), "2x − y > 6");
  assert.equal(C.formatIneq({ a: -1, b: 3, c: -2, strict: false }), "−x + 3y ≥ −2");
  assert.equal(C.formatIneq({ a: 0, b: -2, c: 0, strict: true }), "−2y > 0");
});

test("đường thẳng qua hai điểm: hệ số nguyên tối giản, giữ phía cũ", () => {
  const m = C.lineFromPoints({ x: 3, y: 0 }, { x: 5, y: 4 }, M2);
  assert.deepEqual([m.a, m.b, m.c], [2, -1, 6]);
  const m2 = C.lineFromPoints({ x: 5, y: 4 }, { x: 3, y: 0 }, M2); // đảo thứ tự điểm vẫn giữ phía
  assert.deepEqual([m2.a, m2.b, m2.c], [2, -1, 6]);
  assert.equal(C.lineFromPoints({ x: 1, y: 1 }, { x: 1, y: 1 }, M2), null);
  assert.deepEqual(C.flip(M2), { ...M2, a: -2, b: 1, c: -6 });
});

test("điểm điều khiển nằm trên đường thẳng và trong lưới", () => {
  const grid = { xMin: 0, xMax: 10, yMin: 0, yMax: 9 };
  for (const m of [M1, M2, { a: 2, b: 2, c: 3, strict: false }]) {
    const h = C.handlePoints(m, grid);
    assert.ok(h && h.length === 2);
    for (const p of h) assert.ok(Math.abs(m.a * p.x + m.b * p.y - m.c) < 1e-9);
  }
  assert.equal(C.handlePoints({ a: 0, b: 0, c: 1 }, grid), null);
});

test("điểm điều khiển của M1, M2 không đè lên quả xoài nào", () => {
  const grid = { xMin: 0, xMax: 10, yMin: 0, yMax: 9 };
  const occupied = new Set(Object.values(C.POINTS).flat().map((p) => p.x + "," + p.y));
  for (const m of [M1, M2]) {
    for (const p of C.handlePoints(m, grid)) assert.ok(!occupied.has(p.x + "," + p.y), `${C.formatIneq(m)}: (${p.x}; ${p.y})`);
  }
});

test("miền nghiệm: đa giác nằm đúng phía", () => {
  const B = { xMin: -0.5, xMax: 10.5, yMin: -0.5, yMax: 9.5 };
  const poly = C.halfPlanePolygon(M2, B);
  assert.ok(poly.length >= 3);
  for (const p of poly) assert.ok(2 * p.x - p.y - 6 >= -1e-9);
});

test("phản hồi có mục tiêu không lộ đáp án", () => {
  const fb = (m, sets) => {
    const pts = sets.flatMap((s) => C.POINTS[s]);
    return C.feedback(m, pts, C.evaluate(m, pts)).map((x) => x.text).join(" | ");
  };
  assert.match(fb(M2, ["test"]), /K5 nằm đúng trên đường thẳng bờ/);
  assert.match(fb(M3, ["train", "extra"]), /Q1 và B3 trùng tọa độ/);
  assert.match(fb(M3, ["train", "extra"]), /B4 nằm xa vùng dữ liệu/);
  assert.match(fb(M1, ["train"]), /b = 0/);
  assert.match(fb(C.flip(M2), ["train"]), /Đổi phía/);
  assert.match(fb(M3, ["train", "test"]), /xếp đúng tất cả/);
  assert.match(fb({ a: 0, b: 0, c: 1, strict: false }, ["train"]), /không được đồng thời bằng 0/);
  assert.doesNotMatch(fb(M2, ["test"]), /2x − y > 6/); // không đưa ra mô hình đúng
});

test("giải thích phép tính cho một điểm", () => {
  assert.equal(C.explain(M3, { x: 3, y: 0 }).text, "2·3 + (−1)·0 = 6; 6 > 6 sai → Loại 2");
});
