#!/usr/bin/env node
import { readFileSync } from "node:fs";
import { AXES, DEFAULT_WEIGHTS, analyze } from "./collinearity.mjs";

function load(path) {
  const parsed = JSON.parse(readFileSync(path, "utf8"));
  if (Array.isArray(parsed)) return parsed;
  return parsed.records ?? parsed.samples ?? parsed.items ?? [];
}

const args = process.argv.slice(2);
const jsonOut = args.includes("--json");
const path = args.find((a) => !a.startsWith("--")) ?? "docs/prototypes/sample-scored-data.json";

let report;
try {
  report = analyze(load(path), { weights: DEFAULT_WEIGHTS });
} catch (err) {
  console.error(`collinearity check failed: ${err.message}`);
  process.exit(2);
}

if (jsonOut) {
  console.log(JSON.stringify(report, null, 2));
  process.exit(0);
}

const fmt = (x, d = 3) => (Number.isFinite(x) ? x.toFixed(d) : String(x));
console.log(`Composite sub-score collinearity check - ${report.n} records, ${report.axes.length} axes\n`);

console.log("Top pairwise correlations (Pearson):");
for (const p of report.correlations.pairs.slice(0, 8)) {
  console.log(`  ${p.a.padEnd(12)} ${p.b.padEnd(12)} r = ${fmt(p.r)}`);
}

console.log("\nVariance inflation factors:");
for (const v of report.vif.slice().sort((a, b) => b.vif - a.vif)) {
  const flag = v.highVif || v.highCorrelation ? "  <- redundant signal" : "";
  console.log(`  ${v.axis.padEnd(12)} VIF = ${fmt(v.vif, 2)}${flag}`);
}

console.log(`\nFlagged axes: ${report.redundant.length ? report.redundant.join(", ") : "none"}`);
console.log(`Thresholds: |r| >= ${report.thresholds.highCorrelation}, VIF >= ${report.thresholds.highVif}\n`);

console.log("Ranking sensitivity when each axis is dropped (weights renormalized):");
for (const axis of report.axes) {
  const d = report.drops[axis];
  console.log(
    `  drop ${axis.padEnd(12)} rho = ${fmt(d.spearman, 3)}  max shift = ${d.maxRankShift}  top-${d.topN} overlap = ${d.topOverlap}/${d.topN}${d.topChanged ? "  TOP ORDER CHANGES" : ""}`,
  );
}

const worst = report.axes
  .map((axis) => ({ axis, ...report.drops[axis] }))
  .sort((a, b) => a.spearman - b.spearman)[0];
console.log(
  `\nMost consequential single drop: ${worst.axis} (rho = ${fmt(worst.spearman, 3)}, max shift = ${worst.maxRankShift}).`,
);

if (report.dropSet) {
  const d = report.dropSet;
  console.log(
    `Dropping the whole flagged set [${d.axes.join(", ")}] keeps rho = ${fmt(d.spearman, 3)}, max shift = ${d.maxRankShift}, top-${d.topN} overlap = ${d.topOverlap}/${d.topN}.`,
  );
}
