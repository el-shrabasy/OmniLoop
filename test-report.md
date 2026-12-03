# OmniLoop — Test Report (Unit & End-to-End Integration)

**Date:** `2026-12-03`  
**Environment:**
- **n8n Workspace:** `https://18.212.161.38.sslip.io` (Folder: `Project collection` / `ahju6qKGMENTssDl`)
- **Evolution API:** `https://evo.18.212.161.38.sslip.io` (`AUTO` / `201040253661` ↔ `Ahmed Hamed` / `201006193690`)
- **Shopify Storefront:** `https://1rhuuc-at.myshopify.com/`

---

## 1. Isolated / Unit Test Results

| Workflow | ID | Test Case | Execution ID | Status | Details |
| :--- | :--- | :--- | :---: | :---: | :--- |
| **Error handling** | `awUXnr14rarvgPJs` | Controlled error trigger via temporary webhook | `6788` | **PASS** | `mode: error`, `status: success`; Telegram alert delivered and temp workflow cleaned up. |
| **Chat agents** | `8cKrwNihwIvDlgjj` | `POST /webhook/chatbot` live Shopify query | `6785` | **PASS** | `200 OK`; returned live Arabic shoe catalog, prices, sizes, and CDN images. |
| **OR Engine (Docker)** | `or-engine:8000` | `/health`, `/optimize/transportation`, `/optimize/lp` | — | **PASS** | `health: ok`; Transportation `Optimal` (`13850.0`, `384.85ms`); LP `Optimal` (`2900.0`, `20.97ms`). |
| **shipping company** | `ig4FAwYCz599Er8X` | `POST /webhook/virtual-courier-bosta` (`#TEST-9901`) | `6786` | **PASS** | `200 OK`; generated `BST-2026-TEST-9901` and sent WhatsApp notification to `+201006193690`. |
| **Tracking flow** | `4z6jCYuhSQH9dVGC` | `POST /webhook/shipping-tracking` (`#TEST-9901`) | `6789` | **PASS** | `200 OK`; workflow executed cleanly (`status: success`). |
| **Returned** | `OKoOfCiDI0lpDz8C` | `POST /webhook/returns` (Auth guard check) | — | **PASS** | `403 Authorization data is wrong!` confirmed Header Auth enforcement. |
| **Supply chain** | `r8frdiuIBQ0ABnZM` | Scheduled/trigger execution baseline | `6779` | **PASS** | Verified `status: success` on trigger execution; Telegram & Sheets integration active. |

---

## 2. End-to-End (E2E) Integration Test — Order `#1029`

**Test Order:** `#1029` — *New Balance 574* (Size `40`, Qty `1`, Total `3417 EGP`, Customer Phone `01006193690`)  
**Tracking Number Generated:** `BST-2026-1029`

| Step | Workflow | Execution ID | Timestamp (UTC) | Status | Verified Outcome |
| :---: | :--- | :---: | :---: | :---: | :--- |
| 1 | **Shopify part** (`kJ44fl198FpDxmnM`) | `6791` | `15:05:54Z` | **PASS** | Ingested Shopify order `#1029`, appended to `Order` sheet, deducted `Inventory`. |
| 2 | **Confirmation & creating waybill** (`qmbuj7w2PzzqXRUx`) | `6792` | `15:06:41Z` | **PASS** | Sent WhatsApp confirmation prompt (`101` / `202`) from `AUTO` to `201006193690`. |
| 3 | **Confirmation & creating waybill** (`qmbuj7w2PzzqXRUx`) | `6794` | `15:11:29Z → 15:12:18Z` | **PASS** | Received `101` from `Ahmed Hamed`, awaited Business Owner Telegram approval, generated waybill, appended `Shipments`, deducted physical stock, updated `Order` to `Shipped`. |
| 4 | **shipping company** (`ig4FAwYCz599Er8X`) | `6795` | `15:12:14Z` | **PASS** | Created virtual Bosta waybill `BST-2026-1029` and sent WhatsApp waybill notifications. |
| 5 | **shipping company** (`ig4FAwYCz599Er8X`) | `6796` | `15:12:18Z` | **PASS** | `simulate-tracking` dispatched all 4 carrier status stages. |
| 6 | **Tracking flow** (`4z6jCYuhSQH9dVGC`) | `6797` | `15:12:18Z` | **PASS** | Stage 1: Picked up by carrier → WhatsApp notification sent to `201006193690`. |
| 7 | **Tracking flow** (`4z6jCYuhSQH9dVGC`) | `6798` | `15:12:29Z` | **PASS** | Stage 2: In transit (`Cairo`) → WhatsApp notification sent to `201006193690`. |
| 8 | **Tracking flow** (`4z6jCYuhSQH9dVGC`) | `6799` | `15:12:40Z` | **PASS** | Stage 3: Out for delivery (OFD) → WhatsApp notification sent to `201006193690`. |
| 9 | **Tracking flow** (`4z6jCYuhSQH9dVGC`) | `6800` | `15:12:49Z` | **PASS** | Stage 4: Delivered → WhatsApp delivery confirmation + Google Form survey sent at `15:12:53Z`. |
| 10 | **Error handling** (`awUXnr14rarvgPJs`) | — | — | **PASS** | Zero unhandled errors triggered during the entire E2E run. |

---

## 3. Observations & Notes
- **Confirmation Keyword:** `Confirmation & creating waybill` (`Parse WhatsApp Reply`) strictly checks for `101` (confirm) or `202` (cancel); free-text replies like `"تأكيد"` are intentionally ignored (`6793`).
- **Overall Result:** All 8 workflows in `Project collection` are verified and operational.
