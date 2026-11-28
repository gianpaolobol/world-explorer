# Builda — Evolutionary Program Learning Engine

Copyright 2026 Gian Paolo Franceschini. All rights reserved for original code; third-party licenses remain applicable.

## Approved roadmap
1. Verify WorldCraft public claims and available sources; distinguish observed behavior from inferred implementation.
2. Audit Arnis and Arnis-gen source, dependencies and licenses at pinned revisions.
3. Compare program synthesis, evolutionary search, FunSearch, AlphaEvolve and deterministic baselines.
4. Build a standalone engine with typed candidate rules, reproducible experiments, isolated evaluation, resource budgets, provenance and rollback. Never execute arbitrary generated code outside a restricted sandbox.
5. Bologna pilot: licensed OSM, DEM and aerial imagery; deterministic 3D baseline, explicit inferred geometry.
6. Benchmark against independent reference data: footprint IoU, elevation MAE, height MAE, topology, runtime and memory. Separate development and holdout regions; prevent leakage.
7. Integrate real Forgia workers with bounded jobs, independent evaluators and experiment ledger; no simulated agent claims.
8. Integrate World Explorer via versioned tile/mesh interface, feature flag and regression CI.
9. Add Forgia and Pianta Libera adapters; assess Catasto Italia AI and Stampa 3D Bologna.
10. Scale region by region with reproducible acquisition, attribution, caching, quotas and quality gates.

## Release gates
No claims of superiority without comparable measured baselines. No proprietary third-party code or unlicensed imagery. No purchases or secrets. Preserve World Explorer main and backups. Separate research from V1.0 critical path. Record actual SHA, tests, metrics and blockers. Initial status: branch created; implementation and source audit pending.
