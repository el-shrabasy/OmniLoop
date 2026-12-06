# Tracking flow v2

**n8n Workflow URL:** `https://18.212.161.38.sslip.io/workflow/4z6jCYuhSQH9dVGC`  
**Folder:** `Project collection` (`ahju6qKGMENTssDl`)

## Screenshot

![Tracking flow Screenshot](./tracking-flow.png)

---

## Workflow Footprint

| Property | Value |
| :--- | :--- |
| **Workflow ID** | `4z6jCYuhSQH9dVGC` |
| **Status** | Active (`active: true`) |
| **Created At** | `2026-11-30T17:56:20.667Z` |
| **Updated At** | `2026-12-05T14:10:28.847Z` |
| **Total Nodes** | 32 (31 functional, 1 sticky note, 0 disabled) |
| **Execution Order** | `v1` (`binaryMode: separate`, `availableInMCP: true`, `errorWorkflow: awUXnr14rarvgPJs`) |
| **Triggers (2)** | `POST /webhook/shipping-tracking`, `POST /webhook/bosta-webhook` (Header Auth) |
| **Integrations & Credentials** | `httpHeaderAuth` (`Header Auth account`), `googleSheetsOAuth2Api` (`Google Sheets account`), `evolutionApi` (`Evolution account`), `shopifyOAuth2Api` (`Shopify account`) |
| **Data Stores** | Google Sheets: `Shoe Store Database - reviewed` (`Shipments`, `Order` tabs); Shopify Admin GraphQL API (`2026-10`) |

---

## Architecture & Execution Flow

This workflow ingests shipment status updates from **Bosta** or a **manual/generic shipping webhook**, normalizes the carrier status, compares it against the stored order/shipment state in Google Sheets, sends WhatsApp notifications via Evolution API, **syncs fulfillment, delivery events, and COD payment status back to Shopify via Admin GraphQL**, updates the `Order` sheet, and triggers post-delivery surveys or Out-For-Delivery (OFD) alerts. Unhandled errors are routed centrally to **Error handling** (`awUXnr14rarvgPJs`).

```mermaid
flowchart LR
  A[POST /webhook/bosta-webhook] --> B[Normalize: Bosta Webhook1]
  C[POST /webhook/shipping-tracking] --> D[Normalize: Manual1]
  B --> E[Get Order from Sheet1]
  D --> E
  E --> F{Route by Carrier1}
  F -->|Bosta| G[Bosta Status Adapter1]
  F -->|Generic| H[Generic Status Adapter1]
  G --> I{Status Changed?1}
  H --> I
  I -->|No / Unknown| J[Unknown Status Only1] --> K[Log Unknown Carrier Status1]
  I -->|Yes| L[Build Message1] --> M{Skip Generic Email?1}
  M -->|Yes| SG{Shopify Status Gate}
  M -->|No| O[Send Tracking Notification1] --> SG
  SG -->|out_for_delivery / delivered| SL[Shopify: Load Order & Fulfillment Orders]
  SL --> PF[Prepare Shopify Fulfillment] --> CF{Shopify: Create Fulfillment?}
  CF -->|Yes| CF2[Shopify: Create Fulfillment] --> PD[Prepare Shopify Delivery Event]
  CF -->|No| PD
  PD --> RD{Shopify: Record Delivery Event?}
  RD -->|Yes| RD2[Shopify: Record Delivery Event] --> VD[Validate Shopify Delivery Event] --> MP{Shopify: Mark Paid?}
  RD -->|No| MP
  MP -->|Yes| MP2[Shopify: Mark Order as Paid] --> VP[Validate Shopify Payment] --> N[Update Order Status1]
  MP -->|No| N
  SG -->|Other statuses| N
  N --> P{Route by Status1}
  P -->|Delivered| Q[Wait Before Survey1] --> R[Send Survey1]
  P -->|OFD| S[Send OFD Customer Message1]
```

### Key Branches
1. **Ingestion & Normalization:**
   - `Bosta Webhook1` (`POST /webhook/bosta-webhook`, secured with `Header Auth account`) -> `Normalize: Bosta Webhook1`.
   - `Shipping Webhook1` (`POST /webhook/shipping-tracking`) -> `Normalize: Manual1`.
2. **Lookup & Carrier Adaptation:**
   - `Get Order from Sheet1` reads the `Shipments` tab of `Shoe Store Database - reviewed`.
   - `Route by Carrier1` splits between `Bosta Status Adapter1` (3,079 chars JS) and `Generic Status Adapter1` (1,755 chars JS).
3. **Change Detection & Customer Notification:**
   - `Status Changed?1` routes unchanged/unknown statuses to `Unknown Status Only1` -> `Log Unknown Carrier Status1` (`Order` tab).
   - Changed statuses proceed to `Build Message1` -> `Skip Generic Email?1` -> optional `Send Tracking Notification1` (WhatsApp via Evolution API).
4. **Shopify Admin GraphQL Sync (v2):**
   - `Shopify Status Gate` checks if status is `out_for_delivery` or `delivered`.
   - `Shopify: Load Order & Fulfillment Orders` queries Shopify Admin GraphQL (`2026-10`).
   - `Prepare Shopify Fulfillment` -> `Shopify: Create Fulfillment?` -> `Shopify: Create Fulfillment` creates fulfillment when needed.
   - `Prepare Shopify Delivery Event` -> `Shopify: Record Delivery Event?` -> `Shopify: Record Delivery Event` -> `Validate Shopify Delivery Event` records `OUT_FOR_DELIVERY` / `DELIVERED` fulfillment events.
   - `Shopify: Mark Paid?` -> `Shopify: Mark Order as Paid` -> `Validate Shopify Payment` marks COD orders as paid upon delivery.
5. **Sheet Update & Post-Update Actions:**
   - `Update Order Status1` updates the `Order` tab.
   - `Route by Status1` triggers `Wait Before Survey1` -> `Send Survey1` (WhatsApp) or `Send OFD Customer Message1` (WhatsApp).

---

## Node Inventory

| Node Name | Type | Version | Credentials | Role |
| :--- | :--- | :---: | :--- | :--- |
| `Shipping Webhook1` | `n8n-nodes-base.webhook` | 2 | — | `POST /webhook/shipping-tracking` entry point |
| `Normalize: Manual1` | `n8n-nodes-base.set` | 3.4 | — | Normalizes manual tracking payload |
| `Bosta Webhook1` | `n8n-nodes-base.webhook` | 2 | `httpHeaderAuth` | `POST /webhook/bosta-webhook` entry point |
| `Normalize: Bosta Webhook1` | `n8n-nodes-base.set` | 3.4 | — | Normalizes Bosta carrier payload |
| `Get Order from Sheet1` | `n8n-nodes-base.googleSheets` | 4.5 | `googleSheetsOAuth2Api` | Reads `Shipments` tab |
| `Route by Carrier1` | `n8n-nodes-base.switch` | 3.2 | — | Routes to Bosta or Generic adapter |
| `Bosta Status Adapter1` | `n8n-nodes-base.code` | 2 | — | Maps Bosta status codes (3,079 chars JS) |
| `Generic Status Adapter1` | `n8n-nodes-base.code` | 2 | — | Maps generic status codes (1,755 chars JS) |
| `Status Changed?1` | `n8n-nodes-base.if` | 2.2 | — | Checks if status changed |
| `Unknown Status Only1` | `n8n-nodes-base.filter` | 2.2 | — | Filters unrecognized carrier statuses |
| `Log Unknown Carrier Status1` | `n8n-nodes-base.googleSheets` | 4.5 | `googleSheetsOAuth2Api` | Logs unknown status to `Order` tab |
| `Build Message1` | `n8n-nodes-base.code` | 2 | — | Builds customer notification text (1,221 chars JS) |
| `Skip Generic Email?1` | `n8n-nodes-base.if` | 2.2 | — | Skips notification when flagged |
| `Send Tracking Notification1` | `n8n-nodes-evolution-api-english.evolutionApi` | 1 | `evolutionApi` | Sends WhatsApp tracking update |
| `Shopify Status Gate` | `n8n-nodes-base.if` | 2.2 | — | Gates Shopify sync to `out_for_delivery` or `delivered` |
| `Shopify: Load Order & Fulfillment Orders` | `n8n-nodes-base.httpRequest` | 4.5 | `shopifyOAuth2Api` | Queries order & fulfillment orders via Shopify GraphQL |
| `Prepare Shopify Fulfillment` | `n8n-nodes-base.code` | 2 | — | Builds fulfillment mutation input (1,692 chars JS) |
| `Shopify: Create Fulfillment?` | `n8n-nodes-base.if` | 2.2 | — | Checks if fulfillment needs creation |
| `Shopify: Create Fulfillment` | `n8n-nodes-base.httpRequest` | 4.5 | `shopifyOAuth2Api` | Creates Shopify fulfillment via GraphQL |
| `Prepare Shopify Delivery Event` | `n8n-nodes-base.code` | 2 | — | Builds fulfillment event payload (1,000 chars JS) |
| `Shopify: Record Delivery Event?` | `n8n-nodes-base.if` | 2.2 | — | Checks if delivery event should be recorded |
| `Shopify: Record Delivery Event` | `n8n-nodes-base.httpRequest` | 4.5 | `shopifyOAuth2Api` | Records delivery event via Shopify GraphQL |
| `Validate Shopify Delivery Event` | `n8n-nodes-base.code` | 2 | — | Validates GraphQL response for delivery event (363 chars JS) |
| `Shopify: Mark Paid?` | `n8n-nodes-base.if` | 2.2 | — | Checks if COD order should be marked paid |
| `Shopify: Mark Order as Paid` | `n8n-nodes-base.httpRequest` | 4.5 | `shopifyOAuth2Api` | Marks order paid in Shopify via GraphQL |
| `Validate Shopify Payment` | `n8n-nodes-base.code` | 2 | — | Validates GraphQL response for payment (392 chars JS) |
| `Update Order Status1` | `n8n-nodes-base.googleSheets` | 4.5 | `googleSheetsOAuth2Api` | Updates `Order` tab |
| `Route by Status1` | `n8n-nodes-base.switch` | 3.2 | — | Routes Delivered vs Out-For-Delivery |
| `Wait Before Survey1` | `n8n-nodes-base.wait` | 1.1 | — | Delays before sending feedback survey |
| `Send Survey1` | `n8n-nodes-evolution-api-english.evolutionApi` | 1 | `evolutionApi` | Sends WhatsApp satisfaction survey |
| `Send OFD Customer Message1` | `n8n-nodes-evolution-api-english.evolutionApi` | 1 | `evolutionApi` | Sends Out-For-Delivery WhatsApp message |
