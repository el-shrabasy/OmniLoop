# Return workflow

Complete returns in both the Express demo and the existing n8n/Sheets workflow, as requested. Keep the current stack and existing workflows.

## Approach
Use one TypeScript return service, embedded into n8n by a deterministic generator. Independent implementations would drift; making n8n depend on the in-memory Express order store would lose its existing Sheets orders.

One return per order supports selected quantities across multiple SKUs. RTO requires a dispatched/in-transit order and includes all items; customer returns require delivery. A request reserves the return, receipt records inspection and restores only saleable units, and customer refunds close only with an explicit external payment reference. RTO closes at receipt (the demo assumes unpaid COD). Return shipping fees are explicit; no invented carrier fees, refund policy, or automatic payment execution.

Validate complete inputs before mutation. Repeated identical stages succeed without applying stock/counters twice; conflicting retries fail. Protect new operational endpoints with the configured API key and n8n header authentication. Block confirmation, zone and feedback routes from reviving returned orders. Financials recognize refund liability and recover saleable COGS on receipt.

The API remains an in-memory demo. n8n uses an explicit Returns sheet ledger with prepared absolute stock targets for interrupted-write recovery; concurrent Sheets stock writers require serialization and conflicting stock changes require reconciliation. No live service changes are authorized or necessary for local completion.

## Acceptance
Tests exercise HTTP lifecycle, invalid quantities/status/auth, partial/damaged receipts, duplicates/conflicts, financials, n8n Code execution and write plans. Existing tests and build must pass. Include SQL storage definitions, deployment instructions, examples, Graphify artifacts and a reviewable patch.
