# Confirmation & creating waybill

**n8n Workflow URL:** `https://18.212.161.38.sslip.io/workflow/qmbuj7w2PzzqXRUx`  
**Folder:** `Project collection` (`ahju6qKGMENTssDl`)

## Screenshot

![Confirmation & creating waybill Screenshot](./confirmation-creating-waybill.png)

---

## Workflow Footprint

| Property | Value |
| :--- | :--- |
| **Workflow ID** | `qmbuj7w2PzzqXRUx` |
| **Status** | Active (`active: true`) |
| **Created At** | `2026-11-30T18:05:41.186Z` |
| **Updated At** | `2026-12-02T21:31:41.461Z` |
| **Total Nodes** | 33 (31 functional, 2 sticky notes, 0 disabled) |
| **Execution Order** | `v1` (`binaryMode: separate`, `availableInMCP: true`) |
| **Triggers (3)** | `New Order In Sheet` (`googleSheetsTrigger`), `Evolution API Trigger` (WhatsApp reply webhook), `On Workflow Error` |
| **Integrations & Credentials** | `googleSheetsTriggerOAuth2Api` (`Google Sheets Trigger account 2`), `googleSheetsOAuth2Api` (`Google Sheets account`), `evolutionApi` (`Evolution account`), `telegramApi` (`Crypto anal`, `habits`, `Telegram account`) |
| **External / Downstream Calls** | `POST https://18.212.161.38.sslip.io/webhook/virtual-courier-bosta` (`shipping company`), `POST https://18.212.161.38.sslip.io/webhook/simulate-tracking` (`shipping company`) |
| **Data Stores** | Google Sheets: `Shoe Store Database - reviewed` (`Order`, `Shipments`, `Inventory` tabs) |

---

## Architecture & Execution Flow

This workflow manages **order confirmation via WhatsApp**, **packing team approval via Telegram**, **stock restoration on cancellation**, and **waybill creation + shipment dispatch**:

1. **New Order Confirmation Request:**
   - `New Order In Sheet` -> `Is New Order?` -> `Set Status Pending` (`Order` tab) -> `Send text` (sends WhatsApp confirmation request via Evolution API).
2. **Customer WhatsApp Reply Handling:**
   - `Evolution API Trigger` -> `Parse WhatsApp Reply` -> `Is Valid Reply?` -> `Get Pending Orders` -> `Match Customer Order` -> `Customer Confirmed?`
   - **If Confirmed:** `Update Status Confirmed` -> notifies customer (`Notify Customer Confirmed`) AND sends interactive approval to packing team (`Notify Packing Team` via Telegram `sendAndWait`).
   - **If Cancelled:** `Update Status Cancelled` -> `Find Item in Inventory (Restore)` -> `Calculate Restored Stock` -> `Restore Stock In Sheet` -> notifies both customer (`Notify Customer Cancelled`) and owner (`Notify Owner Cancelled` via Telegram).
3. **Packing & Waybill Creation (`Z3` Pipeline):**
   - `Packing Confirmed?` -> `Z3: Get Order Details` -> `Z3: Validate & Generate Bosta Waybill` -> `Z3: Call Virtual Courier` (`POST /webhook/virtual-courier-bosta`) -> `Z3: Append to Shipments Tab` -> `Z3: Find Item in Inventory (Deduct)` -> `Z3: Calculate Physical Stock Deduction` -> `Z3: Update Inventory Physical Stock` -> `Z3: Update Order to Shipped` -> `Z3: Send Waybill to Customer` (`POST /webhook/simulate-tracking`).

```mermaid
flowchart LR
  NO[New Order In Sheet] --> INO{Is New Order?} -->|Yes| SSP[Set Status Pending] --> ST[Send text WhatsApp]

  EAT[Evolution API Trigger] --> PWR[Parse WhatsApp Reply] --> IVR{Is Valid Reply?}
  IVR -->|Yes| GPO[Get Pending Orders] --> MCO[Match Customer Order] --> CC{Customer Confirmed?}
  CC -->|Yes| USC[Update Status Confirmed]
  USC --> NCC[Notify Customer Confirmed]
  USC --> NPT[Notify Packing Team TG] --> PC{Packing Confirmed?}
  PC -->|Yes| Z3G[Z3: Get Order Details] --> Z3V[Z3: Validate & Generate Waybill] --> Z3C[Z3: Call Virtual Courier]
  Z3C --> Z3A[Z3: Append to Shipments] --> Z3D[Z3: Deduct Physical Stock] --> Z3S[Z3: Update Order Shipped] --> Z3W[Z3: Send Waybill / Simulate Tracking]

  CC -->|No| USX[Update Status Cancelled] --> FIR[Restore Stock In Sheet]
  FIR --> NCX[Notify Customer Cancelled]
  FIR --> NOX[Notify Owner Cancelled]

  ERR[On Workflow Error] --> TG[Alert Team On Error]
```

---

## Node Inventory

| Node Name | Type | Version | Credentials | Role |
| :--- | :--- | :---: | :--- | :--- |
| `New Order In Sheet` | `n8n-nodes-base.googleSheetsTrigger` | 1 | `googleSheetsTriggerOAuth2Api` | Watches `Order` tab for new orders |
| `Is New Order?` | `n8n-nodes-base.if` | 2.2 | — | Filters for new orders |
| `Set Status Pending` | `n8n-nodes-base.googleSheets` | 4.7 | `googleSheetsOAuth2Api` | Sets order status to Pending |
| `Send text` | `n8n-nodes-evolution-api-english.evolutionApi` | 1 | `evolutionApi` | Sends WhatsApp confirmation prompt |
| `Evolution API Trigger` | `n8n-nodes-evolution-api-english.evolutionApiTrigger` | 1 | `evolutionApi` | Receives WhatsApp replies |
| `Parse WhatsApp Reply` | `n8n-nodes-base.code` | 2 | — | Parses customer confirmation/cancel reply |
| `Is Valid Reply?` | `n8n-nodes-base.if` | 2.2 | — | Filters valid replies |
| `Get Pending Orders` | `n8n-nodes-base.googleSheets` | 4.5 | `googleSheetsOAuth2Api` | Reads `Order` tab |
| `Match Customer Order` | `n8n-nodes-base.code` | 2 | — | Matches reply to pending order |
| `Customer Confirmed?` | `n8n-nodes-base.if` | 2.2 | — | Branches Confirm vs Cancel |
| `Update Status Confirmed` | `n8n-nodes-base.googleSheets` | 4.7 | `googleSheetsOAuth2Api` | Marks order Confirmed |
| `Notify Customer Confirmed` | `n8n-nodes-evolution-api-english.evolutionApi` | 1 | `evolutionApi` | Sends WhatsApp confirmation |
| `Notify Packing Team` | `n8n-nodes-base.telegram` | 1.2 | `telegramApi` (`Crypto anal`) | `sendAndWait` approval for packing |
| `Packing Confirmed?` | `n8n-nodes-base.if` | 2.2 | — | Checks packing approval |
| `Update Status Cancelled` | `n8n-nodes-base.googleSheets` | 4.7 | `googleSheetsOAuth2Api` | Marks order Cancelled |
| `Find Item in Inventory (Restore)` | `n8n-nodes-base.googleSheets` | 4.5 | `googleSheetsOAuth2Api` | Reads `Inventory` tab |
| `Calculate Restored Stock` | `n8n-nodes-base.code` | 2 | — | Adds cancelled qty back to stock |
| `Restore Stock In Sheet` | `n8n-nodes-base.googleSheets` | 4.5 | `googleSheetsOAuth2Api` | Updates `Inventory` tab |
| `Notify Customer Cancelled` | `n8n-nodes-evolution-api-english.evolutionApi` | 1 | `evolutionApi` | Sends WhatsApp cancellation notice |
| `Notify Owner Cancelled` | `n8n-nodes-base.telegram` | 1.2 | `telegramApi` (`habits`) | Sends Telegram cancellation alert |
| `Z3: Get Order Details` | `n8n-nodes-base.googleSheets` | 4.5 | `googleSheetsOAuth2Api` | Reads `Order` tab |
| `Z3: Validate & Generate Bosta Waybill` | `n8n-nodes-base.code` | 2 | — | Builds Bosta waybill payload |
| `Z3: Call Virtual Courier` | `n8n-nodes-base.httpRequest` | 4.2 | — | `POST /webhook/virtual-courier-bosta` |
| `Z3: Append to Shipments Tab` | `n8n-nodes-base.googleSheets` | 4.5 | `googleSheetsOAuth2Api` | Appends to `Shipments` tab |
| `Z3: Find Item in Inventory (Deduct)` | `n8n-nodes-base.googleSheets` | 4.5 | `googleSheetsOAuth2Api` | Reads `Inventory` tab |
| `Z3: Calculate Physical Stock Deduction` | `n8n-nodes-base.code` | 2 | — | Computes physical stock deduction |
| `Z3: Update Inventory Physical Stock` | `n8n-nodes-base.googleSheets` | 4.5 | `googleSheetsOAuth2Api` | Updates `Inventory` tab |
| `Z3: Update Order to Shipped` | `n8n-nodes-base.googleSheets` | 4.5 | `googleSheetsOAuth2Api` | Updates `Order` tab to Shipped |
| `Z3: Send Waybill to Customer` | `n8n-nodes-base.httpRequest` | 4.2 | — | `POST /webhook/simulate-tracking` |
| `On Workflow Error` | `n8n-nodes-base.errorTrigger` | 1 | — | Captures workflow errors |
| `Alert Team On Error` | `n8n-nodes-base.telegram` | 1.2 | `telegramApi` | Sends error alert to Telegram |

## Sticky Notes
- **Sticky Note1:** `confirmation flow`
- **Sticky Note5:** `make order`
