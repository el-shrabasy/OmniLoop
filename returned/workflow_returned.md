# Workflow: Returned

**Workflow Documentation & Node Reference Guide**

---

## Overview

1. The customer requests a return from their account page on Shopify (`Return items` button).
2. **Shopify Flow** (named `Tag return requests`) triggers as soon as a return is requested, adds the `RETURN-REQUESTED` tag to the order, and then sends an HTTP request to **n8n**.
3. The workflow validates the request, reads the order and inventory from Google Sheets, and records the return in the `Returns` tab.
4. It immediately increments the inventory (`quantity` and `qty_returned` in the `Inventory` tab).
5. It updates the order status in the `Order` tab to `RETURN_REQUESTED`.
6. If the request is rejected for any logical reason, an alert message is sent on Telegram.

---

## Node Breakdown

### Entry & Token Verification Stage (SH)

| Node | Type | Description |
| :--- | :--- | :--- |
| **SH: Return Webhook** | `Webhook (POST)` | Entry point. Receives the request from Shopify Flow on the `shopify-return-requested` path and immediately responds with `"Workflow got started."` |
| **SH: Validate Webhook Token** | `Code` | Compares the `token` in the request URL against the secret token. If invalid, sets `authorized: false`. |
| **SH: Auth OK?** | `IF` | If `authorized = true`, continues to `RT: Validate Input`. Otherwise, the request stops here without any alert. |

---

### Input Validation Stage

| Node | Type | Description |
| :--- | :--- | :--- |
| **RT: Validate Input** | `Code` | Verifies that the `body` has the expected structure: `action = request`, `kind = CUSTOMER_RETURN`, `order_id` and `returnId` are valid strings, `items` contains 1 to 100 items where each item only has `sku` and `quantity` (an integer greater than 0), `reason` is present, and `returnShippingFee` is a non-negative number. If there is an issue, returns `httpStatus: 400` with the error reason. |
| **RT: Valid Input?** | `IF` | If `httpStatus = 200`, continues to read from the Google Sheet. Otherwise, routes to `SH: Telegram Reject Alert`. |

---

### Sheet Data Reading Stage

| Node | Type | Description |
| :--- | :--- | :--- |
| **RT: Read Order** | `Google Sheets (Read)` | Reads all order rows from the `Order` tab by `Order_ID`. |
| **RT: Read Ledger** | `Google Sheets (Read)` | Reads the return ledger for the same order from the `Returns` tab (to check whether the request was already sent previously). |
| **RT: Read Inventory** | `Google Sheets (Read)` | Reads the entire `Inventory` tab (current quantities and reorder point). |

---

### Calculations & Rules Stage

| Node | Type | Description |
| :--- | :--- | :--- |
| **RT: Prepare Return** | `Code (Largest)` | The core of the workflow. Applies the business rules and generates a `"plan"` without writing to the sheet. (Details in Section 4.) |
| **RT: Restock on Request** | `Code` | Adds inventory updates to the plan: for each returned SKU, calculates the new `quantity` (current + returned quantity), the new `qty_returned`, and `needs_restock` (`YES` if the new quantity is less than or equal to `reorder_point`). If the SKU is missing from `Inventory` or the quantity is invalid, rejects the request. If the request is a duplicate (`replayed`), leaves the plan as-is so inventory is not incremented twice. |
| **RT: Valid Plan?** | `IF` | If the plan is valid (`httpStatus = 200`), proceeds to the writing stage. Otherwise, routes to `SH: Telegram Reject Alert`. |

---

### Writing Stage (Two-phase ledger)

> Two-phase writing ensures that if the workflow stops mid-way, it can resume without duplicating side effects (idempotent).

| Node | Type | Description |
| :--- | :--- | :--- |
| **RT: Save Prepared** | `Google Sheets (Append/Update)` | Writes a row in the `Returns` tab with `phase = PREPARED` and saves the full plan in `plan_json`. The key is `order_id`. |
| **RT: Has Inventory Updates?** | `IF` | If there are inventory updates in the plan, routes to `Expand Inventory Updates`; otherwise, goes directly to `Finish Return`. |
| **RT: Expand Inventory Updates** | `Code` | Splits the list of inventory updates into separate items (one per SKU). |
| **RT: Apply Inventory** | `Google Sheets (Update)` | Writes to the `Inventory` tab for each `variant_sku`: `quantity`, `qty_returned`, and `needs_restock`. The values are absolute (not incremental), so if executed twice, they will not double-count. |
| **RT: Finish Return** | `Code` | Restores the plan back into a single item so the remaining nodes can continue after `Apply Inventory` outputs multiple items. |
| **RT: Save Committed** | `Google Sheets (Append/Update)` | Updates the `Returns` row to `phase = COMMITTED`, indicating the operation is complete. |
| **RT: Expand Order Updates** | `Code` | Prepares an update for each row of the order: `row_number` and the new `Order_Status`. |
| **RT: Update Order** | `Google Sheets (Update)` | Writes `Order_Status = RETURN_REQUESTED` in all rows of the order in the `Order` tab. |
| **RT: Build Response** | `Code` | Builds the result summary (order number, status, return record, inventory updates). There is no HTTP response sent to the caller because the webhook responds immediately, so the summary appears in the `Execution` log only. |
