# Tracking flow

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
| **Updated At** | `2026-11-30T18:04:24.720Z` |
| **Total Nodes** | 22 (21 functional, 1 sticky note, 0 disabled) |
| **Execution Order** | `v1` (`binaryMode: separate`, `availableInMCP: true`) |
| **Triggers (3)** | `POST /webhook/shipping-tracking`, `POST /webhook/bosta-webhook` (Header Auth), `On Workflow Error` |
| **Integrations & Credentials** | `httpHeaderAuth` (`Header Auth account`), `googleSheetsOAuth2Api` (`Google Sheets account`), `evolutionApi` (`Evolution account`), `telegramApi` (`Telegram account`) |
| **Data Stores** | Google Sheets: `Shoe Store Database - reviewed` (`Shipments`, `Order` tabs) |

---

## Architecture & Execution Flow

This workflow ingests shipment status updates from **Bosta** or a **manual/generic shipping webhook**, normalizes the carrier status, compares it against the stored order/shipment state in Google Sheets, sends WhatsApp notifications via Evolution API, updates the `Order` sheet, and triggers post-delivery surveys or Out-For-Delivery (OFD) alerts.

```mermaid
flowchart LR
  A[POST /webhook/bosta-webhook] --> B[Normalize: Bosta Webhook]
  C[POST /webhook/shipping-tracking] --> D[Normalize: Manual]
  B --> E[Get Order from Sheet]
  D --> E
  E --> F{Route by Carrier}
  F -->|Bosta| G[Bosta Status Adapter]
  F -->|Generic| H[Generic Status Adapter]
  G --> I{Status Changed?}
  H --> I
  I -->|No / Unknown| J[Unknown Status Only] --> K[Log Unknown Carrier Status]
  I -->|Yes| L[Build Message] --> M{Skip Generic Email?}
  M -->|Yes| N[Update Order Status]
  M -->|No| O[Send Tracking Notification] --> N
  N --> P{Route by Status}
  P -->|Delivered| Q[Wait Before Survey] --> R[Send Survey]
  P -->|OFD| S[Send OFD Customer Message]
  T[On Workflow Error] --> U[Alert Team On Error]
```

### Key Branches
1. **Ingestion & Normalization:**
   - `Bosta Webhook` (`POST /webhook/bosta-webhook`, secured with `Header Auth account`) -> `Normalize: Bosta Webhook`.
   - `Shipping Webhook` (`POST /webhook/shipping-tracking`) -> `Normalize: Manual`.
2. **Lookup & Carrier Adaptation:**
   - `Get Order from Sheet` reads the `Shipments` tab of `Shoe Store Database - reviewed`.
   - `Route by Carrier` splits between `Bosta Status Adapter` (JS) and `Generic Status Adapter` (JS).
3. **Change Detection & Notification:**
   - `Status Changed?` routes unchanged/unknown statuses to `Unknown Status Only` -> `Log Unknown Carrier Status` (`Order` tab).
   - Changed statuses proceed to `Build Message` -> `Skip Generic Email?` -> optional `Send Tracking Notification` (WhatsApp via Evolution API) -> `Update Order Status` (`Order` tab).
4. **Post-Update Actions:**
   - `Route by Status` triggers `Wait Before Survey` -> `Send Survey` (WhatsApp) or `Send OFD Customer Message` (WhatsApp).
5. **Error Handling:**
   - `On Workflow Error` -> `Alert Team On Error` (Telegram).

---

## Node Inventory

| Node Name | Type | Version | Credentials | Role |
| :--- | :--- | :---: | :--- | :--- |
| `Shipping Webhook` | `n8n-nodes-base.webhook` | 2 | — | `POST /webhook/shipping-tracking` entry point |
| `Normalize: Manual` | `n8n-nodes-base.set` | 3.4 | — | Normalizes manual tracking payload |
| `Bosta Webhook` | `n8n-nodes-base.webhook` | 2 | `httpHeaderAuth` | `POST /webhook/bosta-webhook` entry point |
| `Normalize: Bosta Webhook` | `n8n-nodes-base.set` | 3.4 | — | Normalizes Bosta carrier payload |
| `Get Order from Sheet` | `n8n-nodes-base.googleSheets` | 4.5 | `googleSheetsOAuth2Api` | Reads `Shipments` tab |
| `Route by Carrier` | `n8n-nodes-base.switch` | 3.2 | — | Routes to Bosta or Generic adapter |
| `Bosta Status Adapter` | `n8n-nodes-base.code` | 2 | — | Maps Bosta status codes (2862 chars JS) |
| `Generic Status Adapter` | `n8n-nodes-base.code` | 2 | — | Maps generic status codes (1704 chars JS) |
| `Status Changed?` | `n8n-nodes-base.if` | 2.2 | — | Checks if status changed |
| `Unknown Status Only` | `n8n-nodes-base.filter` | 2.2 | — | Filters unrecognized carrier statuses |
| `Log Unknown Carrier Status` | `n8n-nodes-base.googleSheets` | 4.5 | `googleSheetsOAuth2Api` | Logs unknown status to `Order` tab |
| `Build Message` | `n8n-nodes-base.code` | 2 | — | Builds customer notification text (1224 chars JS) |
| `Skip Generic Email?` | `n8n-nodes-base.if` | 2.2 | — | Skips notification when flagged |
| `Send Tracking Notification` | `n8n-nodes-evolution-api-english.evolutionApi` | 1 | `evolutionApi` | Sends WhatsApp tracking update |
| `Update Order Status` | `n8n-nodes-base.googleSheets` | 4.5 | `googleSheetsOAuth2Api` | Updates `Order` tab |
| `Route by Status` | `n8n-nodes-base.switch` | 3.2 | — | Routes Delivered vs Out-For-Delivery |
| `Wait Before Survey` | `n8n-nodes-base.wait` | 1.1 | — | Delays before sending feedback survey |
| `Send Survey` | `n8n-nodes-evolution-api-english.evolutionApi` | 1 | `evolutionApi` | Sends WhatsApp satisfaction survey |
| `Send OFD Customer Message` | `n8n-nodes-evolution-api-english.evolutionApi` | 1 | `evolutionApi` | Sends Out-For-Delivery WhatsApp message |
| `On Workflow Error` | `n8n-nodes-base.errorTrigger` | 1 | — | Captures workflow errors |
| `Alert Team On Error` | `n8n-nodes-base.telegram` | 1.2 | `telegramApi` | Sends error alert to Telegram |
