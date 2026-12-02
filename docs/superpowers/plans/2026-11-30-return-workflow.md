# Return Workflow Implementation Plan

> Execute inline with the executing-plans skill, using failing tests before implementation.

**Goal:** Complete return request, inspection/stock restoration, and refund recording in the API and n8n.
**Architecture:** Shared TypeScript return service with generated embedded n8n code. Preserve the existing in-memory API and Sheets backend.
**Tech Stack:** TypeScript, Express, Zod, Vitest, n8n, Google Sheets, PostgreSQL schema.
**Spec:** ../specs/2026-11-30-return-workflow-design.md

## Constraints
No live deployments, notifications or payment execution. One return per order, with partial item quantities supported. No new runtime dependency.

## Review focus
- Duplicate stage delivery must not double-restock or increment RTO history twice.
- Wrong SKU, fractional quantities or missing inspection must leave all state unchanged.
- Damaged items must remain out of saleable stock and retain COGS losses.
- Stale tracking/confirmation/feedback must not revive returned orders.
- n8n partial failures need replayable targets; conflicting intervening stock requires reconciliation.

## Tasks
- [x] Add failing HTTP return tests and financial examples; establish the baseline.
- [x] Implement shared request/receive/refund service, schemas, authenticated routes and terminal-state guards; run tests/build.
- [x] Add failing executable n8n tests; generate return webhook/ledger/stock branch and carrier return routing; run tests/build.
- [x] Add SQL definitions and operations guide; refresh Graphify, inspect final diff and package the changed repository and patch.

## Completion evidence

24 tests pass; build and diff whitespace checks pass. Independent review findings are resolved. Isolated n8n import and two Code-node smoke workflows pass. Live integrations and PostgreSQL execution remain outside local verification; see docs/RETURN_WORKFLOW.md.
