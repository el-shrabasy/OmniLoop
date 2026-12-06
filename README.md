<div align="center">

# OmniLoop — End-to-End E-Commerce, AI & Operations Research Automation

**Production-grade n8n orchestration + FastAPI/PuLP Operations Research microservice for automated footwear retail operations**

[![n8n Workflows](https://img.shields.io/badge/n8n%20Workflows-8%20Active-FF6D5A?style=for-the-badge&logo=n8n&logoColor=white)](https://18.212.161.38.sslip.io)
[![E2E Verified](https://img.shields.io/badge/E2E%20Test-PASS%20(Order%20%231029)-10B981?style=for-the-badge)](#testing--quality-assurance)
[![OR Engine](https://img.shields.io/badge/OR%20Engine-FastAPI%20%2B%20PuLP-009688?style=for-the-badge&logo=fastapi&logoColor=white)](./chat-agents/or-engine/app/main.py)
[![WhatsApp](https://img.shields.io/badge/WhatsApp-Evolution%20API-25D366?style=for-the-badge&logo=whatsapp&logoColor=white)](#integrations)
[![Shopify](https://img.shields.io/badge/Storefront-Shopify%20GraphQL-96BF48?style=for-the-badge&logo=shopify&logoColor=white)](./shopify-part/shopify-part.md)

[Workflow Index](#workflow-index) • [System Architecture](#system-architecture) • [OR Microservice](#or-optimization-microservice) • [Test Report](./test-report.md) • [Evaluation](./evaluation.md)

</div>

---

## Overview

**OmniLoop** automates the complete lifecycle of an online shoe store—from **Shopify order ingestion** and **WhatsApp customer confirmation**, through **Telegram human-in-the-loop (HITL) packing approval**, **courier waybill generation & real-time shipment tracking**, **transactional returns**, **AI/OCR-assisted supply chain restocking**, and **Operations Research (OR) optimization**—all protected by a **centralized error-handling pipeline**.

---

## System Architecture

```mermaid
flowchart LR
  SH[Shopify Storefront] -->|New Order Webhook| SP[1. Shopify part]
  SP -->|Append Order & Deduct Stock| GS[(Google Sheets: Shoe Store DB)]
  GS <-->|Inventory Sync GraphQL| SP
  SP -->|Low Stock Alert| TG((Telegram Ops))

  GS -->|New Order Trigger| CW[2. Confirmation & creating waybill]
  CW <-->|WhatsApp 101/202| WA((WhatsApp / Evolution API))
  CW <-->|Packing Approval HITL| TG
  CW -->|Create Waybill| SC[3. shipping company]
  SC -->|Waybill + Tracking Stages| TF[4. Tracking flow]
  TF -->|Status, OFD & Survey| WA
  TF -->|Update Order & Shipments| GS

  RET[5. Returned] -->|Two-Phase Ledger & Restock| GS
  SUP[6. Supply chain] -->|Daily 9 AM + OCR/XLSX/CSV| GS
  SUP <-->|Full / None / Partial| TG

  CA[7. Chat agents] -->|Live Catalog| SH
  CA -->|Optimize| OR[or-engine: FastAPI + PuLP]

  EH[8. Error handling] -.->|Watches All 7 Workflows| TG
  EH -.->|Logs Errors| GS
```

---

## Workflow Index

Every workflow in **Project collection** (`ahju6qKGMENTssDl`) has its own dedicated folder containing full Markdown documentation, raw n8n JSON export, and visual canvas screenshot:

| # | Workflow | ID | Status | Nodes | Core Responsibility | Docs | JSON | Visual |
| :-: | :--- | :--- | :---: | :---: | :--- | :---: | :---: | :---: |
| 1 | **Shopify part** | `kJ44fl198FpDxmnM` | Active | 19 | Bidirectional Shopify ↔ Google Sheets order ingestion, stock deduction, low-stock Telegram alerts, and GraphQL stock sync | [Docs](./shopify-part/shopify-part.md) | [JSON](./shopify-part/shopify-part.json) | [PNG](./shopify-part/shopify-part.png) |
| 2 | **Confirmation & creating waybill** | `qmbuj7w2PzzqXRUx` | Active | 31 | WhatsApp confirmation (`101`/`202`), Telegram packing approval (`sendAndWait`), stock restore on cancel, and waybill dispatch | [Docs](./confirmation-creating-waybill/confirmation-creating-waybill.md) | [JSON](./confirmation-creating-waybill/confirmation-creating-waybill.json) | [PNG](./confirmation-creating-waybill/confirmation-creating-waybill.png) |
| 3 | **shipping company** | `ig4FAwYCz599Er8X` | Active | 14 | Virtual Bosta courier endpoint (`/webhook/virtual-courier-bosta`) and multi-stage tracking simulator (`/webhook/simulate-tracking`) | [Docs](./shipping-company/shipping-company.md) | [JSON](./shipping-company/shipping-company.json) | [PNG](./shipping-company/shipping-company.png) |
| 4 | **Tracking flow v2** | `4z6jCYuhSQH9dVGC` | Active | 32 | Carrier status normalization (Bosta & manual), Shopify GraphQL Fulfillment/Delivery/Payment sync, Sheet updates, WhatsApp tracking/OFD alerts & survey | [Docs](./tracking-flow/tracking-flow.md) | [JSON](./tracking-flow/tracking-flow.json) | [PNG](./tracking-flow/tracking-flow.png) |
| 5 | **Returned** | `OKoOfCiDI0lpDz8C` | Active | 44 | Transactional Shopify return pipeline (`POST /webhook/shopify-return-requested`) with two-phase `Returns` ledger, Telegram Seller HITL approval, reverse-pickup waybill, WhatsApp updates & warehouse auto-restock | [Docs](./returned/returned.md) | [JSON](./returned/Returned_v2.json) | [PNG](./returned/returned.png) |
| 6 | **Supply chain** | `r8frdiuIBQ0ABnZM` | Active | 37 | Daily 9 AM supplier restock reports + interactive Telegram bot supporting Full, None, or Partial restock (XLSX / CSV / Gemini OCR) | [Docs](./supply-chain/supply-chain.md) | [JSON](./supply-chain/supply-chain.json) | [PNG](./supply-chain/supply-chain.png) |
| 7 | **Chat agents** | `8cKrwNihwIvDlgjj` | Active | 18 | Dual AI agents: Operations Research & Supply Chain Optimizer (`nemotron-3-ultra` + Docker OR Engine) & Shopify Store Assistant (`gpt-4o-mini`) | [Docs](./chat-agents/chat-agents.md) | [JSON](./chat-agents/chat-agents.json) | [PNG](./chat-agents/chat-agents.png) |
| 8 | **Error handling** | `awUXnr14rarvgPJs` | Active | 5 | Centralized error handler wired to all 7 workflows: classifies severity/integration, logs to `Errors` sheet, and alerts Telegram | [Docs](./error-handling/error-handling.md) | [JSON](./error-handling/error-handling.json) | [PNG](./error-handling/error-handling.png) |

---

## OR Optimization Microservice

Located in [`chat-agents/or-engine/`](./chat-agents/or-engine/), this containerized **FastAPI + PuLP (CBC Solver)** microservice powers supply-chain decision-making for the OR AI Agent:

- **Business Owner OR Decision Chat URL:** https://18.212.161.38.sslip.io/webhook/58eed750-4b85-4102-b8bd-3166003bf594/chat

| Endpoint | Method | Solver Module | Purpose |
| :--- | :---: | :--- | :--- |
| `/health` | `GET` | [`main.py`](./chat-agents/or-engine/app/main.py) | Service & solver health check |
| `/optimize/transportation` | `POST` | [`transportation.py`](./chat-agents/or-engine/app/solvers/transportation.py) | Minimizes shipping cost across warehouses and stores |
| `/optimize/lp` | `POST` | [`generic_lp.py`](./chat-agents/or-engine/app/solvers/generic_lp.py) | Solves generic Linear / Integer / MIP models |

---

## Testing & Quality Assurance

All workflows were validated through both **isolated unit tests** and a **live End-to-End (E2E) integration run** (Order `#1029`, Waybill `BST-2026-1029`):

- **Full Test Report (Unit + E2E Executions `6785`–`6800`):** [test-report.md](./test-report.md)
- **System Evaluation, Audit Scorecard (8.5/10) & Evolution API Footprint:** [evaluation.md](./evaluation.md)

---

## Integrations

- **Storefront:** Shopify Admin GraphQL & Order Webhooks
- **Database / Ledger:** Google Sheets (`Shoe Store Database - reviewed`: `Order`, `Inventory`, `Shipments`, `Returns`, `Suppliers`, `Items`, `Errors`)
- **Messaging:** Evolution API (WhatsApp `AUTO` instance) & Telegram Bot API
- **AI & Optimization:** OpenRouter (`gpt-4o-mini`, `nemotron-3-ultra-550b`), Google Gemini Vision OCR, and FastAPI + PuLP CBC

---

## Repository Structure

```text
OmniLoop/
├── README.md                              # Master project showcase & index
├── test-report.md                         # Unit & E2E integration test results
├── evaluation.md                          # Workflow audit scorecard & Evolution API map
├── .gitattributes                         # Linguist configuration for JSON detection
├── shopify-part/                          # Workflow #1 (.md, .json, .png)
├── confirmation-creating-waybill/         # Workflow #2 (.md, .json, .png)
├── shipping-company/                      # Workflow #3 (.md, .json, .png)
├── tracking-flow/                         # Workflow #4 (.md, .json, .png)
├── returned/                              # Workflow #5 (.md, .json, .png)
├── supply-chain/                          # Workflow #6 (.md, .json, .png)
├── chat-agents/                           # Workflow #7 (.md, .json, .png + or-engine/)
│   └── or-engine/                         # FastAPI + PuLP optimization microservice
└── error-handling/                        # Workflow #8 (.md, .json, .png)
```
