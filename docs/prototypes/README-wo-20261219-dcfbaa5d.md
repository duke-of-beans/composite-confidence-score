# Prototype: collinearity check for the composite sub-scores

Work order `wo-20261219-dcfbaa5d`.

## Why

Your HIRM audit found Phi and D correlated at 0.822 and Phi alone matched any
combination. The same failure mode can hide in a seven-axis composite: the parts
look independent but are really measuring the same latent quality. Before
Composite Scoring Spec v1.0.0 is locked, run the same check on its sub-scores.

## What this is

A dependency-free Node module and CLI that, given scored records with the seven
axes (evidence, reasoning, calibration, source, domain, coherence, meta):

- computes the full Pearson correlation matrix,
- computes variance inflation factors (VIF) for every axis (regressing each axis
  on the other six),
- flags axes whose `|r| >= 0.8` or `VIF >= 5`,
- re-scores the composite with each axis dropped (weights renormalized) and with
  the whole flagged set dropped, and reports Spearman rho, max rank shift and
  top-5 overlap against the baseline ranking.

Files:

- `scripts/collinearity.mjs` - the analysis library (Pearson, VIF, Spearman,
  ranking-sensitivity).
- `scripts/collinearity-check.mjs` - the CLI.
- `scripts/collinearity.test.mjs` - `node:test` suite.
- `scripts/make-sample-data.mjs` - regenerates the deterministic fixture.
- `docs/prototypes/sample-scored-data.json` - 40-record **synthetic** fixture.

## How to try it

From the repo root:

```
node scripts/collinearity-check.mjs
```

Machine-readable output (full matrix, VIFs, drops):

```
node scripts/collinearity-check.mjs --json
```

Run it on another file (array, or an object with `records`, `samples` or
`items`):

```
node scripts/collinearity-check.mjs path/to/scored.json
```

Tests:

```
npm test
```

## What it found

On the synthetic fixture (40 records): the strongest pair is
**reasoning-coherence at r = 0.810**, then evidence-source 0.781 and
calibration-meta 0.704. All seven VIFs are below 5 (max evidence 3.41), so only
reasoning (VIF 2.99) and coherence (VIF 3.06) trip the `|r| >= 0.8` flag.
Dropping that flagged pair keeps Spearman rho = 0.864 against the baseline, but
moves one item 20 places and swaps one of the top five - mild collinearity, but
rankings are not robust to dropping the redundant pair.

These numbers are from an illustrative fixture, **not real scoring output**.
No real scored export exists in this repo, so the finding is directional only.

## What I would do next

1. Run the CLI on a real Fine Print / composite scored export. The synthetic
   fixture only establishes that the method works.
2. Once real data is in hand, compare the full seven-axis composite against the
   five-axis variant that drops reasoning + coherence, behind a flag, before
   locking the spec.
3. If reasoning and coherence stay correlated on real data, either merge them or
   define them operationally so each carries distinct variance.
