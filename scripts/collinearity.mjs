export const AXES = [
  "evidence",
  "reasoning",
  "calibration",
  "source",
  "domain",
  "coherence",
  "meta",
];

export const DEFAULT_WEIGHTS = Object.fromEntries(AXES.map((a) => [a, 1 / AXES.length]));

export function pearson(a, b) {
  const n = a.length;
  if (n === 0 || n !== b.length) return NaN;
  const ma = a.reduce((s, x) => s + x, 0) / n;
  const mb = b.reduce((s, x) => s + x, 0) / n;
  let num = 0;
  let da = 0;
  let db = 0;
  for (let i = 0; i < n; i += 1) {
    const x = a[i] - ma;
    const y = b[i] - mb;
    num += x * y;
    da += x * x;
    db += y * y;
  }
  if (da === 0 || db === 0) return NaN;
  return num / Math.sqrt(da * db);
}

export function correlationMatrix(rows, axes = AXES) {
  const cols = Object.fromEntries(
    axes.map((a) => [a, rows.map((r) => Number(r[a]))]),
  );
  const matrix = axes.map((a) => axes.map((b) => pearson(cols[a], cols[b])));
  return { axes, matrix };
}

export function invert(matrix) {
  const n = matrix.length;
  const a = matrix.map((row, i) => [
    ...row.map(Number),
    ...Array.from({ length: n }, (_, j) => (i === j ? 1 : 0)),
  ]);
  for (let col = 0; col < n; col += 1) {
    let pivot = col;
    for (let r = col + 1; r < n; r += 1) {
      if (Math.abs(a[r][col]) > Math.abs(a[pivot][col])) pivot = r;
    }
    if (Math.abs(a[pivot][col]) < 1e-12) {
      throw new Error("correlation matrix is singular; cannot compute VIF");
    }
    [a[col], a[pivot]] = [a[pivot], a[col]];
    const p = a[col][col];
    for (let j = 0; j < 2 * n; j += 1) a[col][j] /= p;
    for (let r = 0; r < n; r += 1) {
      if (r === col) continue;
      const f = a[r][col];
      if (f === 0) continue;
      for (let j = 0; j < 2 * n; j += 1) a[r][j] -= f * a[col][j];
    }
  }
  return a.map((row) => row.slice(n));
}

export function varianceInflation(rows, axes = AXES) {
  const n = rows.length;
  const cols = axes.map((a) => rows.map((r) => Number(r[a])));
  const vifs = [];
  for (let target = 0; target < axes.length; target += 1) {
    const predictors = axes.map((_, i) => i).filter((i) => i !== target);
    const k = predictors.length + 1;
    const xtx = Array.from({ length: k }, () => new Array(k).fill(0));
    const xty = new Array(k).fill(0);
    let sst = 0;
    let meanY = 0;
    for (let i = 0; i < n; i += 1) meanY += cols[target][i];
    meanY /= n;
    for (let i = 0; i < n; i += 1) {
      const x = [1, ...predictors.map((p) => cols[p][i])];
      const y = cols[target][i];
      for (let a = 0; a < k; a += 1) {
        xty[a] += x[a] * y;
        for (let b = 0; b < k; b += 1) xtx[a][b] += x[a] * x[b];
      }
      sst += (y - meanY) ** 2;
    }
    for (let a = 1; a < k; a += 1) xtx[a][a] += 1e-9;
    let beta;
    try {
      beta = solve(xtx, xty);
    } catch {
      vifs.push(Infinity);
      continue;
    }
    let sse = 0;
    for (let i = 0; i < n; i += 1) {
      const x = [1, ...predictors.map((p) => cols[p][i])];
      const pred = x.reduce((s, v, j) => s + v * beta[j], 0);
      sse += (cols[target][i] - pred) ** 2;
    }
    const r2 = sst === 0 ? 0 : 1 - sse / sst;
    vifs.push(r2 >= 1 - 1e-12 ? Infinity : 1 / (1 - r2));
  }
  return vifs;
}

function solve(matrix, vector) {
  const n = vector.length;
  const a = matrix.map((row, i) => [...row.map(Number), Number(vector[i])]);
  for (let col = 0; col < n; col += 1) {
    let pivot = col;
    for (let r = col + 1; r < n; r += 1) {
      if (Math.abs(a[r][col]) > Math.abs(a[pivot][col])) pivot = r;
    }
    if (Math.abs(a[pivot][col]) < 1e-14) throw new Error("singular normal equations");
    [a[col], a[pivot]] = [a[pivot], a[col]];
    const p = a[col][col];
    for (let j = col; j <= n; j += 1) a[col][j] /= p;
    for (let r = 0; r < n; r += 1) {
      if (r === col) continue;
      const f = a[r][col];
      if (f === 0) continue;
      for (let j = col; j <= n; j += 1) a[r][j] -= f * a[col][j];
    }
  }
  return a.map((row) => row[n]);
}

export function averageRanks(values) {
  const order = values
    .map((v, i) => ({ v, i }))
    .sort((x, y) => x.v - y.v);
  const ranks = new Array(values.length);
  let i = 0;
  while (i < order.length) {
    let j = i;
    while (j + 1 < order.length && order[j + 1].v === order[i].v) j += 1;
    const avg = (i + j) / 2 + 1;
    for (let k = i; k <= j; k += 1) ranks[order[k].i] = avg;
    i = j + 1;
  }
  return ranks;
}

export function spearman(a, b) {
  return pearson(averageRanks(a), averageRanks(b));
}

export function composite(row, weights = DEFAULT_WEIGHTS, axes = AXES) {
  return axes.reduce((s, a) => s + Number(row[a]) * (weights[a] ?? 0), 0);
}

export function ranking(rows, weights = DEFAULT_WEIGHTS, axes = AXES, idKey = "id") {
  const scored = rows.map((r, i) => ({
    id: r[idKey] ?? String(i),
    value: composite(r, weights, axes),
  }));
  scored.sort((x, y) => y.value - x.value || String(x.id).localeCompare(String(y.id)));
  const rank = new Map();
  scored.forEach((s, i) => rank.set(s.id, i + 1));
  return { scored, rank };
}

export function compareRankings(base, variant, topN = 5) {
  const ids = [...base.rank.keys()];
  const baseVals = ids.map((id) => -base.rank.get(id));
  const varVals = ids.map((id) => -variant.rank.get(id));
  let maxShift = 0;
  let shifted = 0;
  for (const id of ids) {
    const d = Math.abs(base.rank.get(id) - variant.rank.get(id));
    if (d > maxShift) maxShift = d;
    if (d > 0) shifted += 1;
  }
  const baseTop = base.scored.slice(0, topN).map((s) => s.id);
  const varTop = new Set(variant.scored.slice(0, topN).map((s) => s.id));
  const topOverlap = baseTop.filter((id) => varTop.has(id)).length;
  return {
    spearman: spearman(baseVals, varVals),
    maxRankShift: maxShift,
    itemsShifted: shifted,
    topN,
    topOverlap,
    topChanged: baseTop.some((id, i) => variant.scored[i]?.id !== id),
  };
}

function renormalize(weights, drop) {
  const dropSet = new Set(Array.isArray(drop) ? drop : [drop]);
  const kept = AXES.filter((a) => !dropSet.has(a));
  const total = kept.reduce((s, a) => s + (weights[a] ?? 0), 0);
  const out = {};
  for (const a of kept) out[a] = total === 0 ? 1 / kept.length : (weights[a] ?? 0) / total;
  return { weights: out, axes: kept };
}

export function analyze(rows, options = {}) {
  const {
    weights = DEFAULT_WEIGHTS,
    axes = AXES,
    idKey = "id",
    highCorrelation = 0.8,
    highVif = 5,
    topN = 5,
  } = options;
  if (!Array.isArray(rows) || rows.length < 3) {
    throw new Error("need at least 3 scored records");
  }
  for (const r of rows) {
    for (const a of axes) {
      if (typeof r[a] !== "number" || Number.isNaN(r[a])) {
        throw new Error(`record ${r[idKey] ?? "?"} is missing numeric axis ${a}`);
      }
    }
  }

  const { matrix } = correlationMatrix(rows, axes);
  const vifs = varianceInflation(rows, axes);
  const pairs = [];
  for (let i = 0; i < axes.length; i += 1) {
    for (let j = i + 1; j < axes.length; j += 1) {
      pairs.push({ a: axes[i], b: axes[j], r: matrix[i][j] });
    }
  }
  pairs.sort((x, y) => Math.abs(y.r) - Math.abs(x.r));

  const vifTable = axes.map((a, i) => ({
    axis: a,
    vif: vifs[i],
    highCorrelation: pairs.some((p) => (p.a === a || p.b === a) && Math.abs(p.r) >= highCorrelation),
    highVif: vifs[i] >= highVif,
  }));
  const redundant = vifTable
    .filter((v) => v.highVif || v.highCorrelation)
    .map((v) => v.axis);

  const baseline = ranking(rows, weights, axes, idKey);
  const drops = {};
  for (const axis of axes) {
    const { weights: w, axes: kept } = renormalize(weights, axis);
    const variant = ranking(rows, w, kept, idKey);
    drops[axis] = {
      ...compareRankings(baseline, variant, topN),
      weights: w,
    };
  }

  let dropSet = null;
  if (redundant.length > 0 && redundant.length < axes.length - 1) {
    const { weights: w, axes: kept } = renormalize(weights, redundant);
    const variant = ranking(rows, w, kept, idKey);
    dropSet = {
      axes: redundant,
      ...compareRankings(baseline, variant, topN),
      weights: w,
    };
  }

  return {
    n: rows.length,
    axes,
    weights,
    correlations: { axes, matrix, pairs },
    vif: vifTable,
    redundant,
    thresholds: { highCorrelation, highVif },
    baseline: baseline.scored,
    drops,
    dropSet,
  };
}
