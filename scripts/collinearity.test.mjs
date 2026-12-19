import test from "node:test";
import assert from "node:assert/strict";
import {
  AXES,
  analyze,
  averageRanks,
  compareRankings,
  correlationMatrix,
  invert,
  pearson,
  ranking,
  spearman,
  varianceInflation,
} from "./collinearity.mjs";

test("pearson is 1 for a positive line and -1 for a negative line", () => {
  assert.equal(pearson([1, 2, 3], [2, 4, 6]), 1);
  assert.equal(pearson([1, 2, 3], [6, 4, 2]), -1);
});

test("correlation matrix is symmetric with a unit diagonal", () => {
  const rows = [
    { a: 1, b: 2 },
    { a: 2, b: 4 },
    { a: 3, b: 6 },
    { a: 4, b: 9 },
  ];
  const { matrix } = correlationMatrix(rows, ["a", "b"]);
  assert.equal(matrix[0][0], 1);
  assert.equal(matrix[1][1], 1);
  assert.ok(Math.abs(matrix[0][1] - matrix[1][0]) < 1e-12);
});

test("invert returns the inverse of a 2x2 matrix", () => {
  const inv = invert([
    [4, 7],
    [2, 6],
  ]);
  assert.ok(Math.abs(inv[0][0] - 0.6) < 1e-12);
  assert.ok(Math.abs(inv[0][1] + 0.7) < 1e-12);
  assert.ok(Math.abs(inv[1][0] + 0.2) < 1e-12);
  assert.ok(Math.abs(inv[1][1] - 0.4) < 1e-12);
});

test("VIF is about 1 for an uncorrelated axis", () => {
  const rows = [
    { a: 1, b: 1 },
    { a: 2, b: -1 },
    { a: 3, b: 0 },
    { a: 4, b: 0 },
    { a: 5, b: -1 },
    { a: 6, b: 1 },
  ];
  const vifs = varianceInflation(rows, ["a", "b"]);
  assert.ok(vifs.every((v) => v < 1.05), `expected near-1 VIFs, got ${vifs}`);
});

test("VIF is very large when an axis is duplicated", () => {
  const rows = [
    { a: 1, b: 1 },
    { a: 2, b: 2 },
    { a: 3, b: 3 },
    { a: 4, b: 4 },
    { a: 5, b: 5 },
  ];
  const vifs = varianceInflation(rows, ["a", "b"]);
  assert.ok(vifs.every((v) => v > 1e6 || !Number.isFinite(v)), `got ${vifs}`);
});

test("average ranks handle ties and spearman sees a monotone transform as 1", () => {
  assert.deepEqual(averageRanks([10, 20, 20, 30]), [1, 2.5, 2.5, 4]);
  assert.equal(spearman([1, 2, 3, 4], [10, 20, 30, 40]), 1);
});

test("ranking scores by weighted composite and breaks ties by id", () => {
  const rows = [
    { id: "b", a: 1, c: 1 },
    { id: "a", a: 1, c: 1 },
    { id: "c", a: 4, c: 0 },
  ];
  const { scored } = ranking(rows, { a: 0.5, c: 0.5 }, ["a", "c"]);
  assert.equal(scored[0].id, "c");
  assert.equal(scored[1].id, "a");
});

test("identical rankings compare perfectly", () => {
  const rows = [
    { id: "a", a: 3 },
    { id: "b", a: 2 },
    { id: "c", a: 1 },
  ];
  const base = ranking(rows, { a: 1 }, ["a"]);
  const cmp = compareRankings(base, base, 2);
  assert.equal(cmp.spearman, 1);
  assert.equal(cmp.maxRankShift, 0);
  assert.equal(cmp.topOverlap, 2);
});

test("analyze flags and drops a perfectly correlated pair", () => {
  const rows = [
    { id: "r1", evidence: 42, reasoning: 35, coherence: 35, calibration: 71, source: 28, domain: 63, meta: 84 },
    { id: "r2", evidence: 77, reasoning: 68, coherence: 68, calibration: 23, source: 91, domain: 14, meta: 41 },
    { id: "r3", evidence: 18, reasoning: 22, coherence: 22, calibration: 88, source: 47, domain: 79, meta: 67 },
    { id: "r4", evidence: 93, reasoning: 81, coherence: 81, calibration: 44, source: 12, domain: 36, meta: 26 },
    { id: "r5", evidence: 55, reasoning: 47, coherence: 47, calibration: 16, source: 66, domain: 88, meta: 73 },
    { id: "r6", evidence: 31, reasoning: 29, coherence: 29, calibration: 63, source: 39, domain: 51, meta: 58 },
    { id: "r7", evidence: 68, reasoning: 59, coherence: 59, calibration: 37, source: 83, domain: 22, meta: 11 },
    { id: "r8", evidence: 24, reasoning: 19, coherence: 19, calibration: 92, source: 21, domain: 69, meta: 87 },
    { id: "r9", evidence: 86, reasoning: 74, coherence: 74, calibration: 52, source: 57, domain: 43, meta: 34 },
    { id: "r10", evidence: 49, reasoning: 41, coherence: 41, calibration: 9, source: 74, domain: 95, meta: 62 },
  ];
  for (const r of rows) {
    for (const a of AXES) assert.equal(typeof r[a], "number");
  }
  const report = analyze(rows);
  assert.equal(report.n, 10);
  assert.ok(report.redundant.includes("reasoning"));
  assert.ok(report.redundant.includes("coherence"));
  assert.ok(report.dropSet);
  assert.ok(report.dropSet.axes.includes("reasoning"));
  assert.ok(report.dropSet.axes.includes("coherence"));
});
