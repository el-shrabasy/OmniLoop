# Shopify part

**n8n Workflow URL:** `https://18.212.161.38.sslip.io/workflow/kJ44fl198FpDxmnM`  
**Folder:** `Project collection` (`ahju6qKGMENTssDl`)

## Screenshot

![Shopify part Screenshot](./shopify-part.png)

---

## Workflow Footprint

| Property | Value |
| :--- | :--- |
| **Workflow ID** | `kJ44fl198FpDxmnM` |
| **Status** | Active (`active: true`) |
| **Created At** | `2026-11-30T17:57:18.105Z` |
| **Updated At** | `2026-11-30T18:02:16.420Z` |
| **Total Nodes** | 21 (19 functional, 2 sticky notes, 0 disabled) |
| **Execution Order** | `v1` (`binaryMode: separate`, `availableInMCP: true`) |
| **Triggers (3)** | `New Shopify Order1` (`shopifyTrigger`), `Google Sheets Trigger` (`Inventory` tab), `On Workflow Error` |
| **Integrations & Credentials** | `shopifyOAuth2Api` (`Shopify account`), `googleSheetsOAuth2Api` (`Google Sheets account`), `googleSheetsTriggerOAuth2Api` (`Google Sheets Trigger account 2`), `telegramApi` (`habits`, `Telegram account`) |
| **External APIs** | Shopify Admin GraphQL API (`https://1rhuuc-at.myshopify.com/admin/api/2026-10/graphql.json`) |
| **Data Stores** | Google Sheets: `Shoe Store Database - reviewed` (`Order`, `Inventory` tabs) |

---

## Architecture & Execution Flow

This workflow provides **bidirectional synchronization** between **Shopify** and **Google Sheets** (`Shoe Store Database - reviewed`):

1. **Shopify → Google Sheets (New Order Ingestion):**
   - `New Shopify Order1` fires on new Shopify orders -> `Split Order Items1` -> `Shape Order Row1`.
   - Parallel branches:
     - Appends the order row to the `Order` tab (`Add Order To Sheet1`).
     - Looks up the item in `Inventory` (`Find Item In Inventory1`) -> `Calculate New Stock1` -> `Deduct Stock In Sheet1` -> `Needs Restock?1` -> sends `Telegram Restock Alert1` (`habits` bot) if at/below reorder point.
2. **Google Sheets → Shopify (Inventory Stock Sync):**
   - `Google Sheets Trigger` watches the `Inventory` tab -> `Find Changed Rows` -> `Any Changes?` -> `Read Shopify Quantities` (GraphQL) -> `Compare With Shopify` -> `Anything To Update?` -> `Set Shopify Quantities` (GraphQL) -> `Check Shopify Result`.
3. **Error Handling:**
   - `On Workflow Error` -> `Alert Team On Error` (Telegram).

```mermaid
flowchart LR
  subgraph Shopify_To_Sheets["Shopify -> Google Sheets"]
    NSO[New Shopify Order1] --> SOI[Split Order Items1] --> SOR[Shape Order Row1]
    SOR --> AOS[Add Order To Sheet1]
    SOR --> FII[Find Item In Inventory1] --> CNS[Calculate New Stock1] --> DSS[Deduct Stock In Sheet1] --> NR{Needs Restock?1}
    NR -->|Yes| TRA[Telegram Restock Alert1]
  end

  subgraph Sheets_To_Shopify["Google Sheets -> Shopify Sync"]
    GST[Google Sheets Trigger] --> FCR[Find Changed Rows] --> AC{Any Changes?}
    AC -->|Yes| RSQ[Read Shopify Quantities] --> CWS[Compare With Shopify] --> ATU{Anything To Update?}
    ATU -->|Yes| SSQ[Set Shopify Quantities] --> CSR[Check Shopify Result]
  end

  ERR[On Workflow Error] --> TG[Alert Team On Error]
```

---

## Node Inventory

| Node Name | Type | Version | Credentials | Role |
| :--- | :--- | :---: | :--- | :--- |
| `New Shopify Order1` | `n8n-nodes-base.shopifyTrigger` | 1 | `shopifyOAuth2Api` | Triggers on new Shopify order |
| `Split Order Items1` | `n8n-nodes-base.splitOut` | 1.1 | — | Splits line items |
| `Shape Order Row1` | `n8n-nodes-base.set` | 3.5 | — | Shapes order fields for Sheet |
| `Add Order To Sheet1` | `n8n-nodes-base.googleSheets` | 4.7 | `googleSheetsOAuth2Api` | Appends to `Order` tab |
| `Find Item In Inventory1` | `n8n-nodes-base.googleSheets` | 4.7 | `googleSheetsOAuth2Api` | Looks up SKU in `Inventory` tab |
| `Calculate New Stock1` | `n8n-nodes-base.set` | 3.5 | — | Computes deducted stock |
| `Deduct Stock In Sheet1` | `n8n-nodes-base.googleSheets` | 4.7 | `googleSheetsOAuth2Api` | Updates `Inventory` tab |
| `Needs Restock?1` | `n8n-nodes-base.if` | 2.2 | — | Checks reorder point threshold |
| `Telegram Restock Alert1` | `n8n-nodes-base.telegram` | 1.2 | `telegramApi` (`habits`) | Sends Arabic low-stock alert |
| `Google Sheets Trigger` | `n8n-nodes-base.googleSheetsTrigger` | 1 | `googleSheetsTriggerOAuth2Api` | Watches `Inventory` tab for changes |
| `Find Changed Rows` | `n8n-nodes-base.code` | 2 | — | Detects changed inventory rows (1297 chars JS) |
| `Any Changes?` | `n8n-nodes-base.if` | 2.2 | — | Guards empty diffs |
| `Read Shopify Quantities` | `n8n-nodes-base.httpRequest` | 4.3 | `shopifyOAuth2Api` | GraphQL query to Shopify Admin API |
| `Compare With Shopify` | `n8n-nodes-base.code` | 2 | — | Diffs Sheet vs Shopify stock (903 chars JS) |
| `Anything To Update?` | `n8n-nodes-base.if` | 2.2 | — | Guards unnecessary mutations |
| `Set Shopify Quantities` | `n8n-nodes-base.httpRequest` | 4.3 | `shopifyOAuth2Api` | GraphQL mutation to Shopify Admin API |
| `Check Shopify Result` | `n8n-nodes-base.code` | 2 | — | Validates GraphQL response (693 chars JS) |
| `On Workflow Error` | `n8n-nodes-base.errorTrigger` | 1 | — | Captures workflow errors |
| `Alert Team On Error` | `n8n-nodes-base.telegram` | 1.2 | `telegramApi` | Sends error alert to Telegram |

## Sticky Notes
- **دليل توثيق الـ Workflow:** Arabic guide documenting the Shopify → Sheets + Stock + Telegram order flow.
- **Sticky Note6:** `Google Sheet → Shopify Stock Sync (Scheduled)`
