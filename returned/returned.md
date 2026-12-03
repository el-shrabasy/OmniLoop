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
| **Updated At** | `2026-11-30T20:18:01.252Z` |
| **Total Nodes** | 20 (19 functional, 1 sticky note, 0 disabled) |
| **Execution Order** | `v1` (`binaryMode: separate`, `availableInMCP: true`) |
| **Triggers (1)** | `POST /webhook/returns` (Header Auth) |
| **Integrations & Credentials** | `httpHeaderAuth` (`Header Auth account`), `googleSheetsOAuth2Api` (`Google Sheets account`) |
| **Data Stores** | Google Sheets: `Shoe Store Database - reviewed` (`Order`, `Returns`, `Inventory` tabs) |

---

## Architecture & Execution Flow

This workflow implements a **transactional return-operations pipeline** (`request → receive/inspect → refund reference`) with idempotency/ledger tracking and automatic inventory restocking.

```mermaid
flowchart LR
  WH[POST /webhook/returns] --> VI[RT: Validate Input]
  VI --> VIF{RT: Valid Input?}
  VIF -->|No| RE[RT: Respond Error]
  VIF -->|Yes| RO[RT: Read Order] --> RL[RT: Read Ledger] --> RI[RT: Read Inventory]
  RI --> PR[RT: Prepare Return] --> VP{RT: Valid Plan?}
  VP -->|No| RE
  VP -->|Yes| SP[RT: Save Prepared] --> HI{RT: Has Inventory Updates?}
  HI -->|Yes| EI[RT: Expand Inventory Updates] --> AI[RT: Apply Inventory] --> FR[RT: Finish Return]
  HI -->|No| FR
  FR --> SC[RT: Save Committed] --> EO[RT: Expand Order Updates] --> UO[RT: Update Order] --> BR[RT: Build Response] --> RS[RT: Respond Success]
```

### Execution Steps
1. **Authentication & Validation:** `RT: Returns Webhook` (`POST /webhook/returns`, Header Auth) passes payload to `RT: Validate Input`. Invalid requests immediately return `RT: Respond Error`.
2. **State Loading:** Sequentially reads `Order`, `Returns` (ledger), and `Inventory` tabs from `Shoe Store Database - reviewed`.
3. **Return Planning:** `RT: Prepare Return` (14,664 chars JS) computes the return plan, validates state transitions, and calculates inventory/order deltas. Invalid plans exit via `RT: Respond Error`.
4. **Two-Phase Commit:**
   - Writes prepared state to `Returns` (`RT: Save Prepared`).
   - If inventory restocking is required (`RT: Has Inventory Updates?`), expands and applies updates to `Inventory` (`RT: Apply Inventory`).
   - Commits final state to `Returns` (`RT: Save Committed`), updates `Order` (`RT: Update Order`), and returns `RT: Respond Success`.

---

## Node Inventory

| Node Name | Type | Version | Credentials | Role |
| :--- | :--- | :---: | :--- | :--- |
| `RT: Returns Webhook` | `n8n-nodes-base.webhook` | 2 | `httpHeaderAuth` | `POST /webhook/returns` |
| `RT: Validate Input` | `n8n-nodes-base.code` | 2 | — | Validates return request payload (2344 chars JS) |
| `RT: Valid Input?` | `n8n-nodes-base.if` | 2.2 | — | Guards against invalid input |
| `RT: Read Order` | `n8n-nodes-base.googleSheets` | 4.5 | `googleSheetsOAuth2Api` | Reads `Order` tab |
| `RT: Read Ledger` | `n8n-nodes-base.googleSheets` | 4.5 | `googleSheetsOAuth2Api` | Reads `Returns` tab |
| `RT: Read Inventory` | `n8n-nodes-base.googleSheets` | 4.5 | `googleSheetsOAuth2Api` | Reads `Inventory` tab |
| `RT: Prepare Return` | `n8n-nodes-base.code` | 2 | — | Core return & stock calculation logic (14664 chars JS) |
| `RT: Valid Plan?` | `n8n-nodes-base.if` | 2.2 | — | Guards against invalid return plans |
| `RT: Save Prepared` | `n8n-nodes-base.googleSheets` | 4.5 | `googleSheetsOAuth2Api` | `appendOrUpdate` on `Returns` tab |
| `RT: Has Inventory Updates?` | `n8n-nodes-base.if` | 2.2 | — | Checks if inventory restock is needed |
| `RT: Expand Inventory Updates` | `n8n-nodes-base.code` | 2 | — | Expands inventory update items |
| `RT: Apply Inventory` | `n8n-nodes-base.googleSheets` | 4.5 | `googleSheetsOAuth2Api` | Updates `Inventory` tab |
| `RT: Finish Return` | `n8n-nodes-base.code` | 2 | — | Marks return as committed |
| `RT: Save Committed` | `n8n-nodes-base.googleSheets` | 4.5 | `googleSheetsOAuth2Api` | `appendOrUpdate` on `Returns` tab |
| `RT: Expand Order Updates` | `n8n-nodes-base.code` | 2 | — | Expands order update items |
| `RT: Update Order` | `n8n-nodes-base.googleSheets` | 4.5 | `googleSheetsOAuth2Api` | Updates `Order` tab |
| `RT: Build Response` | `n8n-nodes-base.code` | 2 | — | Formats API response |
| `RT: Respond Success` | `n8n-nodes-base.respondToWebhook` | 1.4 | — | Returns 200 success JSON |
| `RT: Respond Error` | `n8n-nodes-base.respondToWebhook` | 1.4 | — | Returns error JSON |

## Sticky Notes
- **RT: Return Operations Guide:** Documents `POST /webhook/returns (Header Auth)`, `request → receive/inspect → refund reference`, and `Shoe Store Database - reviewed` (`Order`, `Inventory`, `Returns` tabs).
