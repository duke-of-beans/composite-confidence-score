# composite-confidence-score

A seven-axis weighted confidence function for AI output quality: evidence, reasoning, calibration, source, domain, coherence, and meta.

## The problem

A single confidence number - "I'm 80% sure" - tells you almost nothing useful. Eighty percent sure of what, exactly? Is the evidence thin, or is the evidence strong but the reasoning connecting it shaky? Is this a domain the system actually knows well, or one it's guessing its way through with confident-sounding language?

## What it does

Instead of one scalar, composite-confidence-score evaluates output quality across seven independent axes:

- **Evidence** - how much support exists for the claim
- **Reasoning** - how sound the inference from evidence to conclusion is
- **Calibration** - whether stated confidence matches historical accuracy in similar cases
- **Source** - reliability of what the evidence came from
- **Domain** - how well-covered this topic area actually is
- **Coherence** - internal consistency of the output
- **Meta** - confidence about the confidence estimate itself

Weighted and composed into a single score when a single number is needed, but the per-axis breakdown is what actually tells you *why* something scored the way it did - and what would need to change to fix it.

## Part of a family

One of several reasoning-layer engines built around scoring, routing, and gating AI output on epistemic grounds. See [davidkirsch.me/builds](https://davidkirsch.me/builds) for how they fit together.
