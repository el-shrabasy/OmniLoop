# Supply chain

**n8n Workflow URL:** `https://18.212.161.38.sslip.io/workflow/r8frdiuIBQ0ABnZM`  
**Folder:** `Project collection` (`ahju6qKGMENTssDl`)

## Screenshot

![Supply chain Screenshot](./supply-chain.png)

---

## Workflow Footprint

| Property | Value |
| :--- | :--- |
| **Workflow ID** | `r8frdiuIBQ0ABnZM` |
| **Status** | Active (`active: true`) |
| **Created At** | `2026-11-30T18:06:47.480Z` |
| **Updated At** | `2026-11-30T18:10:11.271Z` |
| **Total Nodes** | 39 (37 functional, 2 sticky notes, 0 disabled) |
| **Execution Order** | `v1` (`binaryMode: separate`, `availableInMCP: true`) |
| **Triggers (3)** | `Every Day 9 AM` (`scheduleTrigger`), `SC: Telegram Trigger` (`telegramTrigger`), `On Workflow Error` |
| **AI / OCR Nodes** | `SC: OCR Gemini Vision` (`@n8n/n8n-nodes-langchain.googleGemini` image analyze) |
| **Integrations & Credentials** | `googleSheetsOAuth2Api` (`Google Sheets account`), `telegramApi` (`habits`, `Telegram account`), `googlePalmApi` (`Google Gemini(PaLM) Api account 2`) |
| **Data Stores** | Google Sheets: `Shoe Store Database - reviewed` (`Suppliers`, `Items`, `Inventory` tabs) |

---

## Architecture & Execution Flow

This workflow automates **daily supplier restock ordering** and **interactive Telegram-based restock confirmation** (Full, None, or Partial via XLSX/CSV/Image OCR):

1. **Daily 9:00 AM Low-Stock Report (`Every Day 9 AM`):**
   - Reads `Suppliers`, `Items`, and `Inventory` from `Shoe Store Database - reviewed`.
   - `Build Order File Per Supplier` generates per-supplier order documents and sends them to the owner via `Send Order File To Owner` (Telegram `sendDocument`) with inline action buttons (`Full`, `None`, `Partial`).
2. **Interactive Telegram Restock Handler (`SC: Telegram Trigger`):**
   - `SC: Classify Update` classifies callback button presses or uploaded files/images, and `SC: Switch Route` dispatches to one of 7 routes:
     - **Full:** Answers callback, removes inline buttons, reads `Items` & `Inventory`, computes full restock (`SC: Calculate Full Restock`), updates `Inventory`, and sends summary (`SC: Confirm Full (TG)`).
     - **None:** Answers callback, removes buttons, and logs/confirms no order placed (`SC: Confirm None (TG)`).
     - **Partial (Button):** Answers callback, removes buttons, and prompts the user to upload an `.xlsx`, `.csv`, or invoice image (`SC: Ask Partial Upload (TG)`).
     - **Partial (File/Image Upload):** Routes to `SC: Extract XLSX`, `SC: Extract CSV`, or `SC: OCR Gemini Vision` -> `SC: Normalize Parsed Items` -> reads `Inventory` -> `SC: Match & Calculate Partial Stock` -> `SC: Has Valid Updates?` -> updates `Inventory` and confirms (`SC: Confirm Partial (TG)`) or notifies if no SKU match (`SC: Notify No Match (TG)`).
     - **Already Done:** Answers callback (`SC: Answer Already Done`).
3. **Error Handling:**
   - `On Workflow Error` -> `Alert Team On Error` (Telegram).

```mermaid
flowchart LR
  S9[Every Day 9 AM] --> GS[Get Suppliers] --> GI[Get Items] --> GLS[Get Low Stock] --> BOF[Build Order File Per Supplier] --> SOF[Send Order File To Owner TG]

  TGT[SC: Telegram Trigger] --> CL[SC: Classify Update] --> SW{SC: Switch Route}
  SW -->|Full| AF[Answer & Remove Buttons] --> RF[Read Items & Inventory] --> CF[Calculate Full Restock] --> UF[Update Inventory Full] --> CFT[Confirm Full TG]
  SW -->|None| AN[Answer & Remove Buttons] --> CNT[Confirm None TG]
  SW -->|Partial Btn| AP[Answer & Remove Buttons] --> APT[Ask Partial Upload TG]
  SW -->|XLSX| EX[SC: Extract XLSX] --> NP[SC: Normalize Parsed Items]
  SW -->|CSV| EC[SC: Extract CSV] --> NP
  SW -->|Image| OCR[SC: OCR Gemini Vision] --> NP
  NP --> RI[Read Inventory Partial] --> MC[Match & Calculate Partial Stock] --> HV{Has Valid Updates?}
  HV -->|Yes| UP[Update Inventory Partial] --> CPT[Confirm Partial TG]
  HV -->|No| NMT[Notify No Match TG]
  SW -->|Already Done| AD[SC: Answer Already Done]

  ERR[On Workflow Error] --> TG[Alert Team On Error]
```

---

## Node Inventory

| Node Name | Type | Version | Credentials | Role |
| :--- | :--- | :---: | :--- | :--- |
| `Every Day 9 AM` | `n8n-nodes-base.scheduleTrigger` | 1.3 | — | Daily 09:00 schedule trigger |
| `Get Suppliers` | `n8n-nodes-base.googleSheets` | 4.7 | `googleSheetsOAuth2Api` | Reads `Suppliers` tab |
| `Get Items` | `n8n-nodes-base.googleSheets` | 4.7 | `googleSheetsOAuth2Api` | Reads `Items` tab |
| `Get Low Stock` | `n8n-nodes-base.googleSheets` | 4.7 | `googleSheetsOAuth2Api` | Reads `Inventory` tab |
| `Build Order File Per Supplier` | `n8n-nodes-base.code` | 2 | — | Builds per-supplier order files (2749 chars JS) |
| `Send Order File To Owner` | `n8n-nodes-base.telegram` | 1.2 | `telegramApi` (`habits`) | Sends order file & action buttons |
| `SC: Telegram Trigger` | `n8n-nodes-base.telegramTrigger` | 1.1 | `telegramApi` (`habits`) | Listens for callbacks & file uploads |
| `SC: Classify Update` | `n8n-nodes-base.code` | 2 | — | Classifies Telegram update type (2439 chars JS) |
| `SC: Switch Route` | `n8n-nodes-base.switch` | 3.2 | — | Routes 7 update branches |
| `SC: Answer Full` / `None` / `Partial` / `Already Done` | `n8n-nodes-base.telegram` | 1.2 | `telegramApi` (`habits`) | Answers Telegram callback queries |
| `SC: Remove Buttons (Full)` / `(None)` / `(Partial)` | `n8n-nodes-base.telegram` | 1.2 | `telegramApi` (`habits`) | Edits message to lock status |
| `SC: Read Items (Full)` | `n8n-nodes-base.googleSheets` | 4.7 | `googleSheetsOAuth2Api` | Reads `Items` tab |
| `SC: Read Inventory (Full)` | `n8n-nodes-base.googleSheets` | 4.7 | `googleSheetsOAuth2Api` | Reads `Inventory` tab |
| `SC: Calculate Full Restock` | `n8n-nodes-base.code` | 2 | — | Computes full restock quantities |
| `SC: Update Inventory (Full)` | `n8n-nodes-base.googleSheets` | 4.7 | `googleSheetsOAuth2Api` | Updates `Inventory` tab |
| `SC: Format Full Summary` | `n8n-nodes-base.code` | 2 | — | Formats Telegram summary |
| `SC: Confirm Full (TG)` | `n8n-nodes-base.telegram` | 1.2 | `telegramApi` (`habits`) | Sends full-restock confirmation |
| `SC: Confirm None (TG)` | `n8n-nodes-base.telegram` | 1.2 | `telegramApi` (`habits`) | Sends no-order confirmation |
| `SC: Ask Partial Upload (TG)` | `n8n-nodes-base.telegram` | 1.2 | `telegramApi` (`habits`) | Prompts for XLSX/CSV/Image upload |
| `SC: Extract XLSX` | `n8n-nodes-base.extractFromFile` | 1.1 | — | Extracts rows from `.xlsx` |
| `SC: Extract CSV` | `n8n-nodes-base.extractFromFile` | 1.1 | — | Extracts rows from `.csv` |
| `SC: OCR Gemini Vision` | `@n8n/n8n-nodes-langchain.googleGemini` | 1.2 | `googlePalmApi` | Extracts SKUs & quantities from invoice images |
| `SC: Normalize Parsed Items` | `n8n-nodes-base.code` | 2 | — | Normalizes extracted items (1982 chars JS) |
| `SC: Read Inventory (Partial)` | `n8n-nodes-base.googleSheets` | 4.7 | `googleSheetsOAuth2Api` | Reads `Inventory` tab |
| `SC: Match & Calculate Partial Stock` | `n8n-nodes-base.code` | 2 | — | Matches SKUs & computes new stock |
| `SC: Has Valid Updates?` | `n8n-nodes-base.if` | 2.2 | — | Checks if any SKUs matched |
| `SC: Update Inventory (Partial)` | `n8n-nodes-base.googleSheets` | 4.7 | `googleSheetsOAuth2Api` | Updates `Inventory` tab |
| `SC: Format Partial Summary` | `n8n-nodes-base.code` | 2 | — | Formats partial restock summary |
| `SC: Confirm Partial (TG)` | `n8n-nodes-base.telegram` | 1.2 | `telegramApi` (`habits`) | Sends partial-restock confirmation |
| `SC: Notify No Match (TG)` | `n8n-nodes-base.telegram` | 1.2 | `telegramApi` (`habits`) | Notifies user of unmatched SKUs |
| `On Workflow Error` | `n8n-nodes-base.errorTrigger` | 1 | — | Captures workflow errors |
| `Alert Team On Error` | `n8n-nodes-base.telegram` | 1.2 | `telegramApi` | Sends error alert to Telegram |

## Sticky Notes
- **Sticky Note:** `RESUPPLAY`
- **Sticky Note10:** `RESUPPLAY`
