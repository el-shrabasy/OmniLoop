# Shared sheet compatibility

Source: [Shoe Store Database - reviewed](https://docs.google.com/spreadsheets/d/1CcKC6Qg_ODVIPQWSkHg_v6XGHcpHycNCbUAYpbFx4w4/edit?usp=sharing). Checked a read-only export on November 30, 2026. No live rows, quantities, statuses or refunds were changed.

The workbook has 11 tabs, 23 populated order lines representing 21 order IDs, 157 inventory variants and 6 shipment records. Inventory SKUs are unique and stock quantities are valid non-negative integers in the inspected snapshot.

## Required setup

| Location | Required change |
| --- | --- |
| Workbook | Add the `Returns` tab with `order_id,return_id,kind,return_status,phase,plan_json,updated_at` |
| `Order` | Add `variant_id` and `line_item_id`; the updated workflow saves Shopify values for new lines |
| n8n | Import the updated export, rebind Sheets and return-webhook Header Auth credentials, and follow the serialization and recovery procedure |

These are pending live setup steps. Google Drive is not connected in this chat. Browser access was sufficient to inspect and export the workbook, but no direct sheet edits were performed.

## Historical data

- Orders `#1011` and `#1012` each have repeated lines with different statuses. The workflow now rejects duplicate legacy lines even if their statuses are later made identical. Reconcile them against Shopify before returning either order. Do not delete a line based only on this check.
- Five older lines specify Black while their matching product and size has a blank inventory color: `#1003`, `#1004`, `#1005`, `#1008`, and `#1009`. The workflow refuses to guess the variant. Backfill the verified Shopify `variant_id` or reconcile the source metadata before a return.
- Order `#1003` has `Stage=returned` while its `Order_Status` remains Pending Confirmation. The tracking and survey guards now honor a returned Stage without rewriting the historical data.
- Most existing order lines lack variant IDs, and some omit colors. The existing exact product/size/color fallback resolves unambiguous matches. It does not choose the first row or another size.
- `Items` contains product COGS, while `Inventory` has quantity buckets. The return branch updates saleable `quantity` and `needs_restock`, not the existing bucket summaries. It does not treat the buckets or the legacy Stage field as proof of inspected stock or a paid refund.

## Read-only lifecycle checks

The shared n8n preparation code ran against the exported order and inventory rows, with an empty local return ledger. Request and receipt were simulated only in memory.

| Order | Existing delivery state | Simulated return | Merchandise refund liability |
| --- | --- | --- | ---: |
| #1016 | Shipped | RTO | 0 EGP |
| #1017 | delivered | Customer return | 2,699 EGP |
| #1019 | delivered | Customer return | 5,999 EGP |
| #1021 | delivered | Customer return | 4,499 EGP |
| #1024 | delivered | Customer return | 5,299 EGP |

These amounts are validation examples, not approved return requests or transfers. Every other order is blocked by its current state, unresolved variant metadata, or repeated source lines. The duplicate orders are explicitly checked for a 409 response.

The repository now passes 24 tests and the TypeScript build. Tests include a sanitized legacy row from the inspected sheet, duplicate-line rejection and stale tracking/survey rejection for a returned Stage. The source workbook and customer contact data remain outside the deliverable repository.

See [return setup and recovery](RETURN_WORKFLOW.md) before enabling live operations. A real test-workbook lifecycle with credentials is still required.
