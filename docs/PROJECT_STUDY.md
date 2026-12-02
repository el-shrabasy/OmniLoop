# OmniLoop project study and return handoff

OmniLoop contains two implementations. The TypeScript package is an Express demonstration of the supply-chain lifecycle. `whole flow.json` is the larger n8n implementation that coordinates a Shopify shoe store, Google Sheets, WhatsApp, Telegram, supplier restocks and an operations-research service.

## Existing project

| Area | Existing behavior |
| --- | --- |
| API ingestion | Stores orders in memory and evaluates caller-provided customer history |
| Confirmation | Uses deterministic keyword matching, including Arabic keywords |
| Dispatch | Generates a simulated carrier waybill rather than calling Bosta |
| Tracking | Produces a simulated early-arrival notification |
| Feedback | Categorizes logistics or product feedback |
| Procurement | Calculates a reorder threshold and drafts a simulated factory PO |
| Financials | Calculates an order margin in memory |
| Database | Supplies PostgreSQL definitions and a financial view, without a runtime database adapter |
| n8n export | Originally contains 142 nodes across order intake, confirmation, packing, tracking, stock synchronization, restocking, chat, optimization and error handling |

The README describes a broader production vision. The implementation does not establish the advertised automation percentages, transport security guarantees, fraud protection or production durability. The included PDF describes the existing n8n workflow as deployed, but that live installation was not accessed during this task.

## Return gap and resulting change

The API originally defines `RETURNED_TO_ORIGIN` and an estimated loss calculation but has no return operation. The n8n export maps carrier returns into generic failure and has no request, inspection or refund branch. Cancellation restores stock before shipment, which is a different event from a physical return.

The completed local implementation adds a shared return service and an authenticated n8n operations branch. A return request selects quantities. Inspection restores only saleable units. Customer refunds close with an external confirmation reference. RTO and customer returns have distinct accounting and history effects. The updated export has 170 nodes.

Bosta domestic state mappings now distinguish delivered, returned-to-business and returned-to-stock. Return shipment direction also prevents an RTO journey from producing a customer out-for-delivery message. These mappings use the [domestic Bosta webhook documentation](https://docs.bosta.co/docs/how-to/get-delivery-status-via-webhook/).

A code review found and resolved repeated Sheets reads after multi-line order results and a nullable SQL refund-reference constraint. The review found no remaining proven correctness issue within the documented demonstration scope.

## Verification and limits

- The original baseline passes 8 tests and the TypeScript build.
- The completed implementation passes 24 tests, including actual local HTTP requests, return-state and stock effects, executable n8n Code nodes, carrier mappings and retry recovery.
- The production TypeScript build and `git diff --check` pass.
- Repeated workflow generation produces identical export bytes.
- The full workflow imports into an isolated local n8n 2.35.7 database with activation disabled.
- Two local n8n smoke workflows pass: the shared return lifecycle and the multi-line Sheets adapter with fixture data.
- The installed n8n VM expression engine cannot initialize its native bridge. The isolated smoke runs use the supported legacy expression engine setting, without changing the user's installed configuration.
- Live Sheets writes, paired-item behavior through actual Google nodes, external notifications, carrier callbacks and payment transfers remain unverified.
- PostgreSQL migration execution remains unverified. The Docker daemon is unavailable and no local PostgreSQL server is configured.
- `npm ci` reports 9 pre-existing dependency vulnerabilities. Dependency upgrades are outside this return change.

See [return workflow setup and recovery](RETURN_WORKFLOW.md) for payloads, credentials, sheet headers, financial assumptions and failure recovery. The API remains in memory. Sheets operations require serialized inventory writers and deliberate recovery of interrupted commits. Production activation requires a complete test-workbook lifecycle.

## Graphify map

Graphify extracts the TypeScript and script structure. `scripts/enrich-project-graph.py` adds every n8n node and exact workflow connection, plus documentation file entries. This makes the operational workflow navigable rather than treating the JSON export as an opaque file. The guide PDF and SQL are read separately. Graphify's installed SQL parser dependency is absent, and documentation entries are an index rather than semantic extraction.

The generated graph exposes the authenticated return webhook's path through validation, order and ledger reads, preparation, stock updates and responses. A direct `embeds` edge connects `RT: Prepare Return` to the shared TypeScript service.

Regenerate from the repository root:

```bash
graphify extract . --code-only --no-cluster --out ../../work/project-graph
python3 scripts/enrich-project-graph.py ../../work/project-graph/graphify-out/graph.json
graphify cluster-only . --graph ../../work/project-graph/graphify-out/graph.json --no-label
graphify path 'RT: Returns Webhook' 'RT: Apply Inventory' --graph ../../work/project-graph/graphify-out/graph.json
```

## Follow-up with the shared workbook

The workbook was subsequently accessible through the browser. A read-only export was checked against the return adapter. This pass added duplicate source-line rejection, Shopify line-ID preservation and protection for legacy returned Stage values. See [the workbook findings and pending setup](SHEET_COMPATIBILITY.md). Remote writes and payment execution remain untested.
