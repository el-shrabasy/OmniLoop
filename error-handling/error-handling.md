# Error handling

**n8n Workflow URL:** `https://18.212.161.38.sslip.io/workflow/awUXnr14rarvgPJs`  
**Folder:** `Project collection` (`ahju6qKGMENTssDl`)

## Screenshot

![Error handling Screenshot](./error-handling.png)

---

## Workflow Footprint

| Property | Value |
| :--- | :--- |
| **Workflow ID** | `awUXnr14rarvgPJs` |
| **Status** | Active (`active: true`) |
| **Total Nodes** | 5 (4 functional, 1 sticky note, 0 disabled) |
| **Execution Order** | `v1` (`binaryMode: separate`, `availableInMCP: true`) |
| **Triggers (1)** | `On Any Workflow Error` (`n8n-nodes-base.errorTrigger`) |
| **Integrations & Credentials** | `googleSheetsOAuth2Api` (`Google Sheets account`), `telegramApi` (`Telegram account`) |
| **Data Stores** | Google Sheets: `Shoe Store Database - reviewed` (`Errors` tab) |
| **Protected Workflows (7)** | `Tracking flow v2`, `Chat agents`, `Returned`, `shipping company`, `Shopify part`, `Confirmation & creating waybill`, `Supply chain` (all wired via `settings.errorWorkflow = "awUXnr14rarvgPJs"`) |

---

## Architecture & Execution Flow

This workflow is the **centralized error handler** for all 7 active workflows in `Project collection`. Whenever any unhandled error occurs in a wired workflow, n8n invokes `On Any Workflow Error` with the execution metadata and error details.

```mermaid
flowchart LR
  ET[On Any Workflow Error] --> NC[Normalize & Classify Error]
  NC --> GS[Log Error to Sheet - Continue On Fail]
  GS --> TG[Alert Team Telegram]
```

### Execution Steps
1. **`On Any Workflow Error` (`errorTrigger`):** Receives `workflow` and `execution` context from any failing workflow.
2. **`Normalize & Classify Error` (`code`):**
   - Classifies severity (`CRITICAL`, `HIGH`, `MEDIUM`) based on workflow ID.
   - Identifies the impacted integration (`Google Sheets`, `Shopify`, `Evolution API (WhatsApp)`, `Telegram`, `OR Engine (Docker)`, `AI / LLM`, `Courier / Webhook`, or `n8n / Code`).
   - Builds a concise, formatted `telegram_message` with a direct link to the failed n8n execution.
3. **`Log Error to Sheet` (`googleSheets`):** Appends a structured row (`timestamp`, `severity`, `workflow_id`, `workflow_name`, `execution_id`, `execution_url`, `execution_mode`, `failed_node`, `integration`, `error_message`, `error_stack`) to the `Errors` tab of `Shoe Store Database - reviewed`. Configured with `onError: continueRegularOutput` so a Google Sheets outage never blocks Telegram alerting.
4. **`Alert Team (Telegram)` (`telegram`):** Sends the formatted alert to Telegram chat `1304860675`.

---

## Node Inventory

| Node Name | Type | Version | Credentials | Role |
| :--- | :--- | :---: | :--- | :--- |
| `On Any Workflow Error` | `n8n-nodes-base.errorTrigger` | 1 | â€” | Captures unhandled errors from all 7 wired workflows |
| `Normalize & Classify Error` | `n8n-nodes-base.code` | 2 | â€” | Classifies severity & integration, formats alert |
| `Log Error to Sheet` | `n8n-nodes-base.googleSheets` | 4.5 | `googleSheetsOAuth2Api` | Appends error record to `Errors` tab (continue on fail) |
| `Alert Team (Telegram)` | `n8n-nodes-base.telegram` | 1.2 | `telegramApi` | Sends formatted Telegram alert to team |

