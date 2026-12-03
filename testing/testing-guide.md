# WhatsApp & Evolution API Testing Guide

This document describes the live **Evolution API** setup on AWS EC2 (`18.212.161.38`) and how to use it as an automated testing tool to interact with the **AUTO** WhatsApp chatbot instance (`AUTO BOT`) from the owner's connected WhatsApp instance (**Ahmed Hamed**).

---

## 1. Infrastructure Footprint

| Component | Value |
| :--- | :--- |
| **Evolution API URL** | `https://evo.18.212.161.38.sslip.io` (Docker `evolution_api` on port `8080`) |
| **Test Sender Instance** | `Ahmed Hamed` (`201006193690@s.whatsapp.net`, status: `open`, webhook: `disabled`) |
| **Chatbot Target Instance** | `AUTO` / `AUTO BOT` (`201040253661@s.whatsapp.net`, status: `open`) |
| **AUTO Webhook Target** | `https://18.212.161.38.sslip.io/webhook/6617cf64-fbe1-46bc-8ec9-e839583baeba/webhook` (`MESSAGES_UPSERT`, `enabled: true`) |
| **n8n Triggered Workflow** | `Confirmation & creating waybill` (`qmbuj7w2PzzqXRUx`) → `Evolution API Trigger` |

---

## 2. How Testing Works

Because both **Ahmed Hamed** (`201006193690`) and **AUTO** (`201040253661`) are active Baileys WhatsApp sessions on the same Evolution API server:
1. The test tool sends a real WhatsApp message **from `Ahmed Hamed` → to `201040253661` (`AUTO`)** via `POST /message/sendText/Ahmed%20Hamed`.
2. `AUTO` receives the WhatsApp message and fires its `MESSAGES_UPSERT` webhook to n8n (`Evolution API Trigger`).
3. n8n processes the reply (or chatbot flow) and sends a WhatsApp response back from `AUTO` to `201006193690`.
4. The test tool polls `POST /chat/findMessages/Ahmed%20Hamed` to capture and display `AUTO`'s reply in the terminal.

---

## 3. Using the Testing CLI (`whatsapp-test-tool.mjs`)

Set your Evolution API key in the environment (never commit secrets to Git):

```powershell
$env:EVOLUTION_API_KEY = "<YOUR_EVOLUTION_API_KEY>"
```

### Check Instance & Webhook Status
```powershell
node whatsapp-test-tool.mjs status
```

### Send a Test Message & Wait for Bot Reply
```powershell
node whatsapp-test-tool.mjs ask "تأكيد" 15
```

### Send a One-Way Test Message
```powershell
node whatsapp-test-tool.mjs send "إلغاء"
```

### View Recent Chat History Between Owner & Bot
```powershell
node whatsapp-test-tool.mjs history 15
```

---

## 4. Recommended End-to-End Test Scenarios

| Scenario | Test Message / Action | Expected n8n Behavior |
| :--- | :--- | :--- |
| **1. Health Check** | `node whatsapp-test-tool.mjs status` | Both `Ahmed Hamed` and `AUTO` report `open`; `AUTO` webhook is `enabled`. |
| **2. Order Confirmation** | Place/insert a `Pending` order for `201006193690`, then run `ask "نعم" 15` | `Confirmation & creating waybill` matches the pending order, updates status to `Confirmed`, notifies customer & packing team. |
| **3. Order Cancellation** | Place/insert a `Pending` order for `201006193690`, then run `ask "إلغاء" 15` | Updates status to `Cancelled`, restores stock in `Inventory` sheet, notifies customer & owner. |
| **4. Invalid / Unmatched Reply** | `ask "hello test" 10` | `Is Valid Reply?` filters it out cleanly without crashing or modifying orders. |
| **5. Error Handling Check** | Trigger an execution failure in any wired workflow | `Error handling` (`awUXnr14rarvgPJs`) logs to `Errors` tab and sends a formatted Telegram alert. |
