# OmniLoop — Workflows Evaluation & Audit Report

**Date:** `2026-12-03`  
**Scope:** All 8 workflows in n8n folder `Project collection` (`ahju6qKGMENTssDl`) + `or-engine` microservice

---

## 1. Executive Summary & Scorecard

| Workflow | ID | Status | Test Result | Reliability | Security | Overall Rating |
| :--- | :--- | :---: | :---: | :---: | :---: | :---: |
| **Shopify part** | `kJ44fl198FpDxmnM` | Active | **PASS** (`6791`) | Good | Good | **8.5 / 10** |
| **Confirmation & creating waybill** | `qmbuj7w2PzzqXRUx` | Active | **PASS** (`6792`, `6794`) | High | Medium-High | **8.5 / 10** |
| **shipping company** | `ig4FAwYCz599Er8X` | Active | **PASS** (`6786`, `6795`, `6796`) | Good | Medium | **8.0 / 10** |
| **Tracking flow** | `4z6jCYuhSQH9dVGC` | Active | **PASS** (`6789`, `6797–6800`) | High | Good | **8.5 / 10** |
| **Returned** | `OKoOfCiDI0lpDz8C` | Active | **PASS** (Auth `403`) | Very High | High | **9.0 / 10** |
| **Supply chain** | `r8frdiuIBQ0ABnZM` | Active | **PASS** (`6779`) | High | Good | **8.5 / 10** |
| **Chat agents** | `8cKrwNihwIvDlgjj` | Active | **PASS** (`6785`, OR Engine) | Good | Medium | **8.0 / 10** |
| **Error handling** | `awUXnr14rarvgPJs` | Active | **PASS** (`6788`) | High | Good | **9.0 / 10** |

**Overall System Score:** **8.5 / 10 (Production-Ready Prototype)**

---

## 2. Per-Workflow Evaluation

### 1. Shopify part (`kJ44fl198FpDxmnM`)
- **Strengths:** Clean bidirectional sync between Shopify and Google Sheets (`Order` + `Inventory` tabs), automatic reorder-point Telegram alerts, GraphQL inventory sync.
- **Observed Risks / Gaps:**
  - Google Sheets row lookups under concurrent Shopify orders can race if two orders hit the same SKU simultaneously.
- **Recommendation:** Add a short lock/queue or move high-concurrency inventory counters to Postgres/Redis while keeping Google Sheets as the reporting view.

### 2. Confirmation & creating waybill (`qmbuj7w2PzzqXRUx`)
- **Strengths:** Complete human-in-the-loop flow: WhatsApp confirmation (`101` / `202`), Telegram packing approval (`sendAndWait`), automatic stock restoration on cancellation, and waybill + shipment creation.
- **Observed Risks / Gaps:**
  - `Parse WhatsApp Reply` strictly requires `101` or `202`; customers replying with free text (e.g., `"نعم"` / `"أه"`) are silently ignored (`6793`).
  - `Z3: Call Virtual Courier` and `Z3: Send Waybill to Customer` call unauthenticated internal webhooks.
- **Recommendation:** Support common Arabic/English confirmation synonyms alongside `101`/`202` (or reply with a short hint when an invalid text is received for a pending order), and add Header Auth to internal courier webhooks.

### 3. shipping company (`ig4FAwYCz599Er8X`)
- **Strengths:** Accurately simulates Bosta waybill generation and multi-stage tracking updates (`6795`–`6796`), posting to `Tracking flow` with Header Auth.
- **Observed Risks / Gaps:**
  - `POST /webhook/virtual-courier-bosta` and `POST /webhook/simulate-tracking` have no authentication configured.
  - `Create Virtual Waybill` has `owner_wa_phone: '+201006193690'` hardcoded in JS.
- **Recommendation:** Enable Header Auth on both webhooks and move `owner_wa_phone` to an n8n environment variable or Google Sheet config.

### 4. Tracking flow (`4z6jCYuhSQH9dVGC`)
- **Strengths:** Supports both Bosta (`Header Auth`) and manual webhooks, normalizes carrier statuses via dedicated adapters, skips duplicate notifications when status is unchanged, logs unknown statuses, and triggers OFD alerts + post-delivery survey.
- **Observed Risks / Gaps:**
  - `Wait Before Survey` pauses execution in memory; long waits can accumulate if volume scales.
- **Recommendation:** Keep `Wait Before Survey` short or use a scheduled check on delivered timestamps for high order volumes.

### 5. Returned (`OKoOfCiDI0lpDz8C`)
- **Strengths:** Strongest architectural design in the project—Header Auth enforced (`403` verified), strict input schema validation (`RT: Validate Input`), two-phase ledger commit (`Returns` tab: Prepared → Committed), and safe inventory restocking.
- **Observed Risks / Gaps:**
  - Sequential Google Sheets reads (`Order` → `Returns` → `Inventory`) add latency per request.
- **Recommendation:** Cache or parallelize sheet reads if return volume grows.

### 6. Supply chain (`r8frdiuIBQ0ABnZM`)
- **Strengths:** Automates daily 9:00 AM supplier restock files and supports interactive Telegram approvals (`Full`, `None`, `Partial`) with XLSX, CSV, and Gemini Vision invoice OCR.
- **Observed Risks / Gaps:**
  - Invoice OCR accuracy depends on image quality; unmatched SKUs notify the user (`SC: Notify No Match (TG)`) but require re-upload.
- **Recommendation:** Add a confirmation preview before committing partial OCR restocks.

### 7. Chat agents (`8cKrwNihwIvDlgjj`)
- **Strengths:** Clean separation between the Customer Store Assistant (`openai/gpt-4o-mini` + live Shopify tools, verified `6785`) and the Operations Research Assistant (`nvidia/nemotron-3-ultra-550b-a55b:free` + Docker `or-engine` PuLP CBC solver).
- **Observed Risks / Gaps:**
  - `POST /webhook/chatbot` has no authentication or rate limiting.
  - Window buffer memory (`memoryBufferWindow`) is in-memory and resets on n8n container restarts.
- **Recommendation:** Add rate limiting / token check on `/webhook/chatbot` and back memory with Postgres/Redis for persistence.

### 8. Error handling (`awUXnr14rarvgPJs`)
- **Strengths:** Newly centralized and active; all 7 active workflows are wired via `settings.errorWorkflow = "awUXnr14rarvgPJs"`. Classifies severity (`CRITICAL` / `HIGH` / `MEDIUM`), tags impacted integration, logs to `Errors` tab with `continueRegularOutput`, and alerts Telegram with a direct execution URL (verified `6788`).
- **Recommendation:** Ensure the `Errors` tab exists in `Shoe Store Database - reviewed` with matching columns so Sheet logging populates alongside Telegram alerts.

---

## 3. Evolution API (WhatsApp) Integration Footprint

| Workflow | Evolution API Role | Instance Used | Direction |
| :--- | :--- | :--- | :--- |
| **Confirmation & creating waybill** | Sends order confirmation (`101`/`202`), receives customer replies (`Evolution API Trigger`), sends confirmed/cancelled notices | `AUTO` (`201040253661`) | Bidirectional |
| **shipping company** | Sends virtual waybill creation notices to customer and owner | `AUTO` (`201040253661`) | Outbound |
| **Tracking flow** | Sends tracking stage updates, Out-For-Delivery (OFD) alert, and post-delivery Google Form survey | `AUTO` (`201040253661`) | Outbound |
| **Other 5 workflows** | Do not call Evolution API directly | — | — |
