# shipping company

**n8n Workflow URL:** `https://18.212.161.38.sslip.io/workflow/ig4FAwYCz599Er8X`  
**Folder:** `Project collection` (`ahju6qKGMENTssDl`)

## Screenshot

![shipping company Screenshot](./shipping-company.png)

---

## Workflow Footprint

| Property | Value |
| :--- | :--- |
| **Workflow ID** | `ig4FAwYCz599Er8X` |
| **Status** | Active (`active: true`) |
| **Created At** | `2026-11-30T17:58:26.318Z` |
| **Updated At** | `2026-11-30T18:03:28.577Z` |
| **Total Nodes** | 16 (14 functional, 2 sticky notes, 0 disabled) |
| **Execution Order** | `v1` (`binaryMode: separate`, `availableInMCP: true`) |
| **Triggers (4)** | `Manual Trigger`, `POST /webhook/simulate-tracking`, `POST /webhook/virtual-courier-bosta`, `On Workflow Error` |
| **Integrations & Credentials** | `httpHeaderAuth` (`Header Auth account`), `evolutionApi` (`Evolution account`), `telegramApi` (`Telegram account`) |
| **External / Downstream Calls** | `POST https://18.212.161.38.sslip.io/webhook/bosta-webhook` (triggers `Tracking flow`) |

---

## Architecture & Execution Flow

This workflow acts as a **virtual courier & tracking simulator** (simulating Bosta) with two main flows plus error alerting:

1. **Tracking Stage Simulator** (`Manual Trigger` or `POST /webhook/simulate-tracking`):
   - `Build Tracking Stages` generates sequential shipment stages, `Split Stages` splits them out, and `Loop Over Stages` (`splitInBatches`) iterates through each stage, posting to `https://18.212.161.38.sslip.io/webhook/bosta-webhook` (`Tracking flow`) with `Wait 1 Minute` between stages.
2. **Virtual Waybill Generator** (`POST /webhook/virtual-courier-bosta`):
   - `Create Virtual Waybill` generates a virtual waybill payload.
   - Simultaneously notifies both the customer (`Notify Customer (WhatsApp)`) and store owner (`Notify Owner (WhatsApp)`) via Evolution API, then returns the waybill JSON via `Respond Waybill JSON`.

```mermaid
flowchart LR
  subgraph Simulator["Tracking Simulator"]
    MT[Manual Trigger] --> BTS[Build Tracking Stages]
    STW[POST /webhook/simulate-tracking] --> BTS
    BTS --> SS[Split Stages] --> LOS[Loop Over Stages]
    LOS --> SBW[POST /webhook/bosta-webhook] --> W1M[Wait 1 Minute] --> LOS
  end

  subgraph Waybill["Virtual Courier Waybill"]
    CW[POST /webhook/virtual-courier-bosta] --> CVW[Create Virtual Waybill]
    CVW --> NCW[Notify Customer WhatsApp] --> RWJ[Respond Waybill JSON]
    CVW --> NOW[Notify Owner WhatsApp]
  end

  ERR[On Workflow Error] --> TG[Alert Team On Error]
```

---

## Node Inventory

| Node Name | Type | Version | Credentials | Role |
| :--- | :--- | :---: | :--- | :--- |
| `Manual Trigger` | `n8n-nodes-base.manualTrigger` | 1 | — | Manual simulation trigger |
| `Simulate Tracking Webhook` | `n8n-nodes-base.webhook` | 2 | — | `POST /webhook/simulate-tracking` |
| `Build Tracking Stages` | `n8n-nodes-base.code` | 2 | — | Generates tracking stages (735 chars JS) |
| `Split Stages` | `n8n-nodes-base.splitOut` | 1 | — | Splits stages into individual items |
| `Loop Over Stages` | `n8n-nodes-base.splitInBatches` | 3 | — | Iterates stages one by one |
| `Send Status to Bosta Webhook` | `n8n-nodes-base.httpRequest` | 4.2 | `httpHeaderAuth` | `POST /webhook/bosta-webhook` |
| `Wait 1 Minute` | `n8n-nodes-base.wait` | 1.1 | — | Waits 1 minute between stages |
| `Courier Webhook` | `n8n-nodes-base.webhook` | 2 | — | `POST /webhook/virtual-courier-bosta` |
| `Create Virtual Waybill` | `n8n-nodes-base.code` | 2 | — | Builds virtual waybill JSON (1553 chars JS) |
| `Notify Customer (WhatsApp)` | `n8n-nodes-evolution-api-english.evolutionApi` | 1 | `evolutionApi` | Sends WhatsApp notification to customer |
| `Notify Owner (WhatsApp)` | `n8n-nodes-evolution-api-english.evolutionApi` | 1 | `evolutionApi` | Sends WhatsApp notification to owner |
| `Respond Waybill JSON` | `n8n-nodes-base.respondToWebhook` | 1.1 | — | Returns waybill JSON response |
| `On Workflow Error` | `n8n-nodes-base.errorTrigger` | 1 | — | Captures workflow errors |
| `Alert Team On Error` | `n8n-nodes-base.telegram` | 1.2 | `telegramApi` | Sends error alert to Telegram |

## Sticky Notes
- **Sticky Note7:** `TRACKING`
- **Sticky Note9:** `make order`
