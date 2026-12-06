# Returned

**n8n Workflow URL:** `https://18.212.161.38.sslip.io/workflow/OKoOfCiDI0lpDz8C`  
**Folder:** `Project collection` (`ahju6qKGMENTssDl`)

## Screenshot

![Returned Screenshot](./returned.png)

---

## Workflow Footprint

| Property | Value |
| :--- | :--- |
| **Workflow ID** | `OKoOfCiDI0lpDz8C` |
| **Status** | Active (`active: true`) |
| **Created At** | `2026-11-30T18:08:59.276Z` |
| **Updated At** | `2026-12-04T15:27:02.593Z` |
| **Total Nodes** | 44 (43 functional, 1 sticky note, 0 disabled) |
| **Execution Order** | `v1` (`binaryMode: separate`, `availableInMCP: true`, `errorWorkflow: awUXnr14rarvgPJs`) |
| **Triggers (1)** | `POST /webhook/shopify-return-requested` (Token Query Validation) |
| **Integrations & Credentials** | `googleSheetsOAuth2Api` (`Google Sheets account`), `telegramApi` (`Crypto anal`), `evolutionApi` (`Evolution account`), `httpHeaderAuth` (`Header Auth account`) |
| **Data Stores** | Google Sheets: `Shoe Store Database - reviewed` (`Order`, `Returns`, `Inventory`, `Shipments` tabs) |

---

## Architecture & Execution Flow

This workflow implements a **complete end-to-end transactional return-operations pipeline** triggered from Shopify Flow (`POST /webhook/shopify-return-requested`): it validates webhook tokens and payloads, executes a **two-phase `Returns` ledger commit**, manages **Telegram Seller HITL Approval / Rejection**, dispatches **reverse-pickup courier waybills** via `shipping company` + `Tracking flow v2`, notifies customers on **WhatsApp**, and handles **Warehouse Receive Confirmation** (full or partial auto-restock).

```mermaid
flowchart LR
  WH[POST /webhook/shopify-return-requested] --> VT[SH: Validate Webhook Token] --> AO{SH: Auth OK?}
  AO -->|Yes| VI[RT: Validate Input] --> VIF{RT: Valid Input?}
  VIF -->|No| TA[SH: Telegram Reject Alert]
  VIF -->|Yes| RO[RT: Read Order] --> RL[RT: Read Ledger] --> RI[RT: Read Inventory]
  RI --> PR[RT: Prepare Return] --> VP{RT: Valid Plan?}
  VP -->|No| TA
  VP -->|Yes| SP[RT: Save Prepared] --> HI{RT: Has Inventory Updates?}
  HI -->|Yes| EI[RT: Expand Inventory Updates] --> AI[RT: Apply Inventory] --> FR[RT: Finish Return]
  HI -->|No| FR
  FR --> SC[RT: Save Committed] --> EO[RT: Expand Order Updates] --> UO[RT: Update Order]
  UO --> NSA{RT: Needs Seller Approval?}
  NSA -->|No| BR[RT: Build Response]
  NSA -->|Yes| NCU[RT: Notify Customer Under Review] --> RSC[RT: Request Seller Confirmation] --> SA{RT: Seller Approved?}
  SA -->|No| ARR[RT: Ask Rejection Reason] --> PRR[RT: Prepare Rejected Return] --> SRL[RT: Save Rejected Ledger] --> ROS[RT: Restore Order Status] --> NCR[RT: Notify Customer Rejected] --> BR
  SA -->|Yes| PAR[RT: Prepare Approved Return] --> SAL[RT: Save Approved Ledger] --> UOA[RT: Update Order Approved] --> CVC[RT: Call Virtual Courier] --> ARS[RT: Append Return to Shipments Tab] --> RRT[RT: Register Return in Tracking Flow] --> SRT[RT: Save Return Tracking] --> NCA[RT: Notify Customer Approved & Waybill] --> CWR[RT: Confirm Warehouse Receive] --> FRA{RT: Full Restock Approved?}
  FRA -->|Yes| BFI[RT: Build Full Receive Input] --> EAR[RT: Execute Auto Receive] --> BR
  FRA -->|No| ARQ[RT: Ask Restock Quantity] --> BPI[RT: Build Partial Receive Input] --> EAR
```

### Execution Stages
1. **Entry & Token Verification:** `SH: Return Webhook` (`POST /webhook/shopify-return-requested`) passes the request to `SH: Validate Webhook Token` and `SH: Auth OK?`.
2. **Input Validation & State Loading:** `RT: Validate Input` checks structure (`action`, `kind`, `order_id`, `returnId`, `items`, `reason`, `returnShippingFee`). Invalid payloads or invalid plans trigger `SH: Telegram Reject Alert`. Otherwise, `RT: Read Order`, `RT: Read Ledger`, and `RT: Read Inventory` load state from Google Sheets.
3. **Two-Phase Ledger & Initial Commit:** `RT: Prepare Return` (17,783 chars JS) computes the return plan. `RT: Save Prepared` writes `PREPARED` to `Returns`, optional inventory updates are applied via `RT: Apply Inventory`, `RT: Save Committed` marks `COMMITTED`, and `RT: Update Order` updates `Order`.
4. **Seller HITL Approval (Telegram) & Customer Notification:**
   - When `RT: Needs Seller Approval?` is true (`PENDING_SELLER_APPROVAL`), `RT: Notify Customer Under Review` informs the customer on WhatsApp, and `RT: Request Seller Confirmation` asks the seller on Telegram.
   - **If Rejected:** `RT: Ask Rejection Reason` -> `RT: Prepare Rejected Return` -> `RT: Save Rejected Ledger` -> `RT: Restore Order Status` -> `RT: Notify Customer Rejected` (WhatsApp).
   - **If Approved:** `RT: Prepare Approved Return` -> `RT: Save Approved Ledger` -> `RT: Update Order Approved` -> `RT: Call Virtual Courier (Return Waybill)` (`/webhook/virtual-courier-bosta`) -> `RT: Append Return to Shipments Tab` -> `RT: Register Return in Tracking Flow` (`/webhook/bosta-webhook`) -> `RT: Save Return Tracking` -> `RT: Notify Customer Approved & Waybill` (WhatsApp).
5. **Warehouse Receive & Auto-Restock:** `RT: Confirm Warehouse Receive` prompts the warehouse on Telegram. Depending on `RT: Full Restock Approved?`, either `RT: Build Full Receive Input` or `RT: Ask Restock Quantity` -> `RT: Build Partial Receive Input` triggers `RT: Execute Auto Receive` (`POST /webhook/shopify-return-requested`) to commit the physical restock.

---

## Node Inventory

| Node Name | Type | Version | Credentials | Role |
| :--- | :--- | :---: | :--- | :--- |
| `SH: Return Webhook` | `n8n-nodes-base.webhook` | 2.2 | — | `POST /webhook/shopify-return-requested` |
| `SH: Validate Webhook Token` | `n8n-nodes-base.code` | 2 | — | Validates webhook token (291 chars JS) |
| `SH: Auth OK?` | `n8n-nodes-base.if` | 2.2 | — | Guards authenticated requests |
| `SH: Telegram Reject Alert` | `n8n-nodes-base.telegram` | 1.2 | `telegramApi` | Alerts team on validation/plan rejection |
| `RT: Validate Input` | `n8n-nodes-base.code` | 2 | — | Validates return request payload (3,091 chars JS) |
| `RT: Valid Input?` | `n8n-nodes-base.if` | 2.2 | — | Guards against invalid input |
| `RT: Read Order` | `n8n-nodes-base.googleSheets` | 4.5 | `googleSheetsOAuth2Api` | Reads `Order` tab |
| `RT: Read Ledger` | `n8n-nodes-base.googleSheets` | 4.5 | `googleSheetsOAuth2Api` | Reads `Returns` tab |
| `RT: Read Inventory` | `n8n-nodes-base.googleSheets` | 4.5 | `googleSheetsOAuth2Api` | Reads `Inventory` tab |
| `RT: Prepare Return` | `n8n-nodes-base.code` | 2 | — | Core return & stock calculation logic (17,783 chars JS) |
| `RT: Valid Plan?` | `n8n-nodes-base.if` | 2.2 | — | Guards against invalid return plans |
| `RT: Save Prepared` | `n8n-nodes-base.googleSheets` | 4.5 | `googleSheetsOAuth2Api` | `appendOrUpdate` on `Returns` tab (`PREPARED`) |
| `RT: Has Inventory Updates?` | `n8n-nodes-base.if` | 2.2 | — | Checks if inventory restock is needed |
| `RT: Expand Inventory Updates` | `n8n-nodes-base.code` | 2 | — | Expands inventory update items (100 chars JS) |
| `RT: Apply Inventory` | `n8n-nodes-base.googleSheets` | 4.5 | `googleSheetsOAuth2Api` | Updates `Inventory` tab |
| `RT: Finish Return` | `n8n-nodes-base.code` | 2 | — | Restores single item after inventory loop (56 chars JS) |
| `RT: Save Committed` | `n8n-nodes-base.googleSheets` | 4.5 | `googleSheetsOAuth2Api` | `appendOrUpdate` on `Returns` tab (`COMMITTED`) |
| `RT: Expand Order Updates` | `n8n-nodes-base.code` | 2 | — | Expands order update items (156 chars JS) |
| `RT: Update Order` | `n8n-nodes-base.googleSheets` | 4.5 | `googleSheetsOAuth2Api` | Updates `Order` tab |
| `RT: Needs Seller Approval?` | `n8n-nodes-base.if` | 2.2 | — | Checks if status is `PENDING_SELLER_APPROVAL` |
| `RT: Notify Customer Under Review` | `n8n-nodes-evolution-api-english.evolutionApi` | 1 | `evolutionApi` | Notifies customer via WhatsApp that return is under review |
| `RT: Request Seller Confirmation` | `n8n-nodes-base.telegram` | 1.2 | `telegramApi` | Sends Telegram approval prompt (`sendAndWait`) |
| `RT: Seller Approved?` | `n8n-nodes-base.if` | 2.2 | — | Routes seller approval vs rejection |
| `RT: Ask Rejection Reason` | `n8n-nodes-base.telegram` | 1.2 | `telegramApi` | Prompts seller for rejection reason on Telegram |
| `RT: Prepare Rejected Return` | `n8n-nodes-base.code` | 2 | — | Builds rejected ledger/order payload (494 chars JS) |
| `RT: Save Rejected Ledger` | `n8n-nodes-base.googleSheets` | 4.5 | `googleSheetsOAuth2Api` | Updates `Returns` tab with rejection |
| `RT: Restore Order Status` | `n8n-nodes-base.googleSheets` | 4.5 | `googleSheetsOAuth2Api` | Restores `Order` status in `Order` tab |
| `RT: Notify Customer Rejected` | `n8n-nodes-evolution-api-english.evolutionApi` | 1 | `evolutionApi` | Sends WhatsApp rejection notice with reason |
| `RT: Prepare Approved Return` | `n8n-nodes-base.code` | 2 | — | Builds approved return payload (1,388 chars JS) |
| `RT: Save Approved Ledger` | `n8n-nodes-base.googleSheets` | 4.5 | `googleSheetsOAuth2Api` | Updates `Returns` tab with approval |
| `RT: Update Order Approved` | `n8n-nodes-base.googleSheets` | 4.5 | `googleSheetsOAuth2Api` | Updates `Order` tab as approved |
| `RT: Call Virtual Courier (Return Waybill)` | `n8n-nodes-base.httpRequest` | 4.2 | — | Calls `/webhook/virtual-courier-bosta` for return waybill |
| `RT: Append Return to Shipments Tab` | `n8n-nodes-base.googleSheets` | 4.5 | `googleSheetsOAuth2Api` | Appends return shipment to `Shipments` tab |
| `RT: Register Return in Tracking Flow` | `n8n-nodes-base.httpRequest` | 4.2 | `httpHeaderAuth` | Registers return tracking via `/webhook/bosta-webhook` |
| `RT: Save Return Tracking` | `n8n-nodes-base.googleSheets` | 4.5 | `googleSheetsOAuth2Api` | Saves return tracking number to `Order` tab |
| `RT: Notify Customer Approved & Waybill` | `n8n-nodes-evolution-api-english.evolutionApi` | 1 | `evolutionApi` | Sends WhatsApp approval & return waybill |
| `RT: Confirm Warehouse Receive` | `n8n-nodes-base.telegram` | 1.2 | `telegramApi` | Prompts warehouse on Telegram (`sendAndWait`) |
| `RT: Full Restock Approved?` | `n8n-nodes-base.if` | 2.2 | — | Routes full vs partial warehouse restock |
| `RT: Build Full Receive Input` | `n8n-nodes-base.code` | 2 | — | Builds full receive payload (265 chars JS) |
| `RT: Ask Restock Quantity` | `n8n-nodes-base.telegram` | 1.2 | `telegramApi` | Prompts warehouse for partial restock quantity |
| `RT: Build Partial Receive Input` | `n8n-nodes-base.code` | 2 | — | Builds partial receive payload (535 chars JS) |
| `RT: Execute Auto Receive` | `n8n-nodes-base.httpRequest` | 4.2 | — | Calls `/webhook/shopify-return-requested` to commit restock |
| `RT: Build Response` | `n8n-nodes-base.code` | 2 | — | Formats final execution summary (923 chars JS) |

## Sticky Notes
- **RT: Return Operations Guide:** Documents `POST /webhook/shopify-return-requested?token=...`, `Shoe Store Database - reviewed` (`Order`, `Inventory`, `Returns` tabs), and return validation rules.
