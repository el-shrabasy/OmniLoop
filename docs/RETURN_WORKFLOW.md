# Return workflow

The API and `whole flow.json` now support return requests, warehouse inspection, stock restoration and manual refund confirmation. Both execute the same TypeScript state machine. `npm run workflow:returns` regenerates the n8n Code node from `src/services/returns/returnWorkflow.ts` and its adapters under `scripts/n8n/`.

## Behavior

| Event | Required state | Result |
| --- | --- | --- |
| Request RTO | DISPATCHED or IN_TRANSIT | RETURN_REQUESTED; all units must be included |
| Request customer return | DELIVERED | RETURN_REQUESTED; selected quantities may be included |
| Receive and inspect | Existing request | Only `restockQuantity` is saleable stock; the rest is quarantined/damaged |
| Receive RTO | Existing RTO request | RETURNED_TO_ORIGIN; increment RTO history once; close without refund under the unpaid COD assumption |
| Receive customer return | Existing customer request | RETURNED; refund liability equals the returned merchandise's original unit prices |
| Confirm refund | Received customer return | Close with an external refund reference; no payment API is called |

One return record per order is supported, including multiple SKUs and partial customer quantities. A second independent return against the same order is rejected. `receive` means **all requested units physically arrived and were inspected**. If a parcel is incomplete, leave the request open and reconcile with operations; do not invent an inspection. Saleable quantities may be zero. No restocking occurs at request time or from a carrier webhook.

Operations must approve eligibility, choose the kind, and enter the actual return fee. There is no invented return window or automated policy decision. RTO assumes no payment was collected. Prepaid failed deliveries need a payment-aware extension before use. The customer refund amount covers returned merchandise only; original outbound shipping is retained. Change this explicit demo policy before deploying if the store refunds shipping, discounts, taxes or other amounts. Shopify `Unit_Price` must represent the amount actually paid per unit; discounted orders need a reconciled paid unit price before approval.

Identical repeated stages succeed without repeating stock/history changes. Different return IDs, quantities, inspections or refund references conflict. The return record remains available through the GET endpoint after closure. Confirmation, dispatch, zone and feedback requests cannot revive a returned order.

## API

Run `npm ci`, `npm test`, `npm run build`, then `npm run dev`. Set a private `API_SECRET_KEY` in `.env`. Every return route requires `x-api-key: <API_SECRET_KEY>`:

| Method | Path | Body |
| --- | --- | --- |
| POST | `/api/orders/:id/returns` | Request below |
| GET | `/api/orders/:id/returns` | None |
| POST | `/api/orders/:id/returns/receive` | Inspection below |
| POST | `/api/orders/:id/returns/refund` | `{"reference":"bank-refund-123"}` |

Request example (use a real ID from `POST /api/orders`):

```json
{
  "returnId": "ret-101",
  "kind": "CUSTOMER_RETURN",
  "reason": "Customer approved size return",
  "items": [{ "sku": "SCRUB-NAVY-L", "quantity": 1 }],
  "returnShippingFee": 7
}
```

Inspection:

```json
{ "items": [{ "sku": "SCRUB-NAVY-L", "restockQuantity": 1 }] }
```

Responses use 201 for a new request, 200 for subsequent stages/replays, 400 for invalid data, 401 for missing/wrong key, 404 for missing orders/returns and 409 for conflicting state. Unknown fields and numeric strings are rejected. `inventoryUpdates` describes stock changes; a completed duplicate receipt returns an empty array.

Order ingestion validates quantities and monetary inputs before they can become refund liabilities.

The API retains the repository's in-memory demonstration storage: restarting loses orders/returns/stock changes. The seeded stock is the existing post-sale demo balance, and order creation does not deduct it. The API's other demo endpoints still accept customer history supplied by the caller and are not production authenticated. These existing limits are not changed into a production datastore by this feature.

## n8n setup

1. Back up the live workflow. Import the updated `whole flow.json` into a review/test workflow. It adds the `RT:` branch; do not run the production Shopify/Telegram/WhatsApp triggers while testing.
2. Rebind the existing Google Sheets credential and add a **Header Auth** credential to `RT: Returns Webhook`. Use a private header name/value, such as `x-api-key`. Keep the return webhook accessible only to authorized operations. The export intentionally contains no new credential secret.
3. Add `variant_id` and `line_item_id` to the `Order` tab. The updated ingestion mapping saves it for new orders. Older rows can resolve by exact product name, size and color only if that identifies exactly one inventory variant. Duplicate legacy lines require reconciliation; distinct Shopify line IDs distinguish legitimate repeated variants. Missing or ambiguous matches stop before writes. Do not sort/move order rows during return processing.
4. Create a `Returns` tab in the same workbook with these headers:

   ```text
   order_id,return_id,kind,return_status,phase,plan_json,updated_at
   ```

5. Keep these existing columns: `Order` needs `Order_ID`, `Order_Status`, `Product_Name`, `Size`, `Color`, `Quantity`, `Unit_Price`, `variant_id`, `line_item_id`; `Inventory` needs `variant_sku`, `variant_id`, `item_name`, `size`, `color`, `quantity`, `reorder_point`. Google Sheets reads must supply `row_number`. Do not insert duplicate inventory SKUs or return ledger order IDs.
6. Serialize **all inventory writers**, including ingestion, cancellations, supplier restocks and returns. For a dedicated single-process demo instance, `N8N_CONCURRENCY_PRODUCTION_LIMIT=1` serializes production executions; do not run manual inventory edits or manual parallel executions. This is an operational prerequisite, not a transaction guarantee. For production concurrency, move stock and return commits into one database transaction.
7. Review the failure procedure below before activation. No live workflow, sheet or credential was modified while building this change.

Use `POST /webhook/returns` (or n8n's test webhook URL during testing). The body uses the same fields as the API plus `action` and `order_id`, and includes `returnId` at every stage:

```json
{
  "action": "request",
  "order_id": "#101",
  "returnId": "ret-101",
  "kind": "CUSTOMER_RETURN",
  "reason": "Approved size return",
  "items": [{ "sku": "SHOE-42", "quantity": 1 }],
  "returnShippingFee": 30
}
```

```json
{
  "action": "receive",
  "order_id": "#101",
  "returnId": "ret-101",
  "items": [{ "sku": "SHOE-42", "restockQuantity": 1 }]
}
```

```json
{ "action": "refund", "order_id": "#101", "returnId": "ret-101", "reference": "bank-refund-123" }
```

The branch updates every order line by `row_number`, rather than silently selecting the first line. It accepts legacy `Shipped`, `picked_up`, `out_for_delivery` and `failed` as active delivery states. Customer return refunds use each selected SKU's original unit price. The Sheets branch records refund amounts, not full cost accounting; it has no authoritative COGS fields. Use the API/SQL accounting model only with actual costs.

### Carrier returns and surveys

Bosta domestic `45` maps to delivered, `46` to returned-to-business, and `60` to returned-to-stock. These mappings follow [Bosta's domestic webhook table](https://docs.bosta.co/docs/how-to/get-delivery-status-via-webhook/), rather than the different international state table. Return shipment direction is preserved so code 41 on an RTO is return-in-transit rather than out-for-delivery. The generic adapter accepts explicit return statuses too. Return requests and return-in-transit messages do not prove receipt. A return carrier event updates `Shipments`, not inventory or the order's financial/inspection state, and routes an operations alert. Operations choose RTO or customer return through the authenticated branch. The existing carrier webhook itself must be secured in the deployment; the return-operations key does not authenticate other existing triggers.

Current order state is checked before notifications so stale tracking cannot revive a returned order. After the survey wait, delivery status is re-read; returned/pending-return orders get no delivery survey. Shipment status is saved to suppress sequential duplicate tracking messages.

### Interrupted writes

Sheets has no multi-row transaction or compare-and-swap. Before stock changes, `RT: Save Prepared` writes the complete command and absolute before/after stock targets. After all stock writes, `RT: Save Committed` saves the resulting return. Order status is a recoverable mirror of that ledger.

If an execution fails after PREPARED:

1. Pause every stock writer and manual stock edit.
2. Retry the **same command body**, preserving item order. A stock value equal to the original or target value can safely converge to the saved target. Already-applied stock is not incremented again.
3. If stock differs from both values, the return responds 409 and requires manual reconciliation. Do not delete the ledger or retry a new return ID to bypass it. Check execution logs and physical stock, repair the ledger/stock deliberately, then retry.
4. Resume other writers only after COMMITTED and correct order rows are confirmed. A failed first ledger append with an uncertain remote result also requires checking for duplicate ledger rows before retrying.

The workflow does not claim exactly-once behavior under concurrent inventory writers, overlapping manual runs, independent Shopify edits, moved rows or an operator ignoring a PREPARED ledger.

## Financials and SQL

On receipt, recognize the merchandise refund liability before payment confirmation; recover COGS only for saleable stock. Retain COGS for damaged returned units. Deduct outbound shipping, packaging, advertising and the explicitly entered return shipping fee once. RTO recognizes zero revenue. `rtoSunkCost` now stores the entered return fee (also for customer returns), replacing the prior invented `shippingFee * 1.5` estimate. Margin uses retained revenue and is zero when retained revenue is zero.

For an existing PostgreSQL schema, apply `src/db/migrations/20261130_returns.sql` with psql autocommit. For fresh databases, use `src/db/schema.sql`. The migration adds return statuses, one return per order, inspected quantities and an updated financial view. It provides storage definitions; the sample API is not wired to PostgreSQL. Migration execution needs verification on a test database before deployment.

## Verification

`npm test` covers real local HTTP requests, multi-SKU atomicity, damaged items, retry conflicts, refund liability, n8n Code execution and graph connectivity. `npm run build` checks production TypeScript. `npm run workflow:returns` must leave the generated export unchanged on a second run.

Live Sheets, carrier callbacks, WhatsApp, Telegram, bank transfers and production n8n credentials are not exercised by these tests. Complete one request/receipt/refund in a test workbook before production activation.

## Shared workbook check

The supplied workbook was inspected through a read-only export. See [sheet compatibility and pending setup](SHEET_COMPATIBILITY.md) for the missing tab/columns, duplicate historical lines and successful local lifecycle checks. Legacy `Stage=returned` also blocks stale tracking and surveys. No live stock or order changes were made.
