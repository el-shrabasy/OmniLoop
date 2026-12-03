# OmniLoop — n8n Workflow Documentation Index

**n8n Folder:** `Project collection` (`ahju6qKGMENTssDl`)  
**Workspace:** `https://18.212.161.38.sslip.io`

This repository contains the complete documentation, exported n8n workflow JSON, and visual canvas screenshot for every workflow in the **Project collection** folder.

---

## Workflow Index

| Workflow | ID | Status | Nodes | Primary Function | Documentation | Workflow JSON | Screenshot |
| :--- | :--- | :---: | :---: | :--- | :--- | :--- | :--- |
| **Shopify part** | `kJ44fl198FpDxmnM` | Active | 21 | Ingests new Shopify orders into Google Sheets, deducts inventory, sends Telegram low-stock alerts, and syncs Sheet inventory changes back to Shopify via GraphQL. | [shopify-part.md](./shopify-part/shopify-part.md) | [shopify-part.json](./shopify-part/shopify-part.json) | [shopify-part.png](./shopify-part/shopify-part.png) |
| **Confirmation & creating waybill** | `qmbuj7w2PzzqXRUx` | Active | 33 | Sends WhatsApp order confirmation prompts, processes customer Confirm/Cancel replies, handles Telegram packing approval, restores stock on cancellation, and generates Bosta waybills. | [confirmation-creating-waybill.md](./confirmation-creating-waybill/confirmation-creating-waybill.md) | [confirmation-creating-waybill.json](./confirmation-creating-waybill/confirmation-creating-waybill.json) | [confirmation-creating-waybill.png](./confirmation-creating-waybill/confirmation-creating-waybill.png) |
| **shipping company** | `ig4FAwYCz599Er8X` | Active | 16 | Simulates Bosta courier tracking stages (posting updates to `Tracking flow`) and acts as a virtual courier endpoint to create waybills and notify customer & owner on WhatsApp. | [shipping-company.md](./shipping-company/shipping-company.md) | [shipping-company.json](./shipping-company/shipping-company.json) | [shipping-company.png](./shipping-company/shipping-company.png) |
| **Tracking flow** | `4z6jCYuhSQH9dVGC` | Active | 22 | Receives Bosta and manual shipping webhooks, normalizes carrier status, updates Google Sheets, sends WhatsApp tracking/OFD updates, and triggers post-delivery surveys. | [tracking-flow.md](./tracking-flow/tracking-flow.md) | [tracking-flow.json](./tracking-flow/tracking-flow.json) | [tracking-flow.png](./tracking-flow/tracking-flow.png) |
| **Returned** | `OKoOfCiDI0lpDz8C` | Active | 20 | Transactional return-operations webhook (`POST /webhook/returns`) with two-phase ledger logging (`Returns` tab), inventory restocking, and order status updates. | [returned.md](./returned/returned.md) | [returned.json](./returned/returned.json) | [returned.png](./returned/returned.png) |
| **Supply chain** | `r8frdiuIBQ0ABnZM` | Active | 39 | Daily 9:00 AM supplier restock file generator + interactive Telegram bot supporting Full, None, or Partial restock via XLSX, CSV, or Gemini Vision invoice OCR. | [supply-chain.md](./supply-chain/supply-chain.md) | [supply-chain.json](./supply-chain/supply-chain.json) | [supply-chain.png](./supply-chain/supply-chain.png) |
| **Chat agents** | `8cKrwNihwIvDlgjj` | Active | 20 | Hosts two AI assistants: an Operations Research & Supply Chain optimization agent (with Docker OR solver) and a Shopify Store Assistant chatbot. | [chat-agents.md](./chat-agents/chat-agents.md) | [chat-agents.json](./chat-agents/chat-agents.json) | [chat-agents.png](./chat-agents/chat-agents.png) |
| **Error handling** | `awUXnr14rarvgPJs` | Inactive | 0 | Empty placeholder workflow (0 nodes). Active workflows currently use inline `On Workflow Error` → Telegram alert nodes. | [error-handling.md](./error-handling/error-handling.md) | [error-handling.json](./error-handling/error-handling.json) | [error-handling.png](./error-handling/error-handling.png) |

---

## End-to-End System Flow

```mermaid
flowchart LR
  SH[Shopify part] -->|Appends Order & Updates Inventory| GS[(Google Sheets: Shoe Store Database)]
  GS -->|New Order Trigger| CW[Confirmation & creating waybill]
  CW -->|POST /webhook/virtual-courier-bosta| SC_COURIER[shipping company]
  CW -->|POST /webhook/simulate-tracking| SC_COURIER
  SC_COURIER -->|POST /webhook/bosta-webhook| TF[Tracking flow]
  TF -->|Updates Order & Shipments| GS
  RT[Returned] -->|Reads/Updates Order, Returns, Inventory| GS
  SUP[Supply chain] -->|Daily 9 AM & Telegram OCR/XLSX/CSV Restock| GS
  CA[Chat agents] -->|Live Product/Stock Tools| SH_API[(Shopify & OR Engine)]
```

---

## Repository Structure

Each workflow has its own folder containing:
- `<workflow-slug>.md` — Full documentation, footprint, Mermaid diagram, and node inventory
- `<workflow-slug>.json` — Raw n8n workflow JSON export
- `<workflow-slug>.png` — Visual workflow canvas screenshot
