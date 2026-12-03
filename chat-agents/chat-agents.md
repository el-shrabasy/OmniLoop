# Chat agents

**n8n Workflow URL:** `https://18.212.161.38.sslip.io/workflow/8cKrwNihwIvDlgjj`  
**Folder:** `Project collection` (`ahju6qKGMENTssDl`)

## Screenshot

![Chat agents Screenshot](./chat-agents.png)

---

## Workflow Footprint

| Property | Value |
| :--- | :--- |
| **Workflow ID** | `8cKrwNihwIvDlgjj` |
| **Status** | Active (`active: true`) |
| **Created At** | `2026-11-30T17:57:54.127Z` |
| **Updated At** | `2026-11-30T19:48:24.233Z` |
| **Total Nodes** | 20 (18 functional, 2 sticky notes, 0 disabled) |
| **Execution Order** | `v1` (`binaryMode: separate`, `availableInMCP: true`) |
| **Triggers (3)** | `When chat message received` ([Live OR Chat UI](https://18.212.161.38.sslip.io/webhook/58eed750-4b85-4102-b8bd-3166003bf594/chat)), `POST /webhook/chatbot`, `On Workflow Error` |
| **AI Models** | `nvidia/nemotron-3-ultra-550b-a55b:free` (OR Agent), `openai/gpt-4o-mini` (Store Assistant) via OpenRouter |
| **AI Tools & Memory** | `Conversation Memory`, `Conversation Memory1` (`memoryBufferWindow`), `Check Live Stock And Price` & `Get a product in Shopify` (`shopifyTool`) |
| **Integrations & Credentials** | `openRouterApi` (`OpenRouter account`), `shopifyOAuth2Api` (`Shopify account`), `telegramApi` (`Telegram account`) |
| **External HTTP Calls** | Dynamic `POST` to Docker OR Optimization Engine (`={{ $json.url }}`) |

---

## Architecture & Execution Flow

This workflow hosts **two distinct conversational AI agents** plus error alerting:

1. **Operations Research (OR) & Supply Chain Optimization Agent** (via `When chat message received` â€” **Live Business Owner Chat URL:** `https://18.212.161.38.sslip.io/webhook/58eed750-4b85-4102-b8bd-3166003bf594/chat`):
   - Uses `AI Agent` (`nvidia/nemotron-3-ultra-550b-a55b:free` + `Conversation Memory`).
   - Checks `Is OR Action Needed?` â€” if no solver action is needed, returns `Direct Chat Reply (No OR)`.
   - If OR optimization is needed, `Parse & Prepare OR Payload` builds the request, `Call OR Engine (Docker)` posts to the solver service, and `Format Solver Result (Arabic)` formats the output in Arabic.
2. **Customer Store Assistant** (via `POST /webhook/chatbot`):
   - Uses `Store Assistant` (`openai/gpt-4o-mini` + `Conversation Memory1`).
   - Equipped with live Shopify tools (`Check Live Stock And Price`, `Get a product in Shopify`).
   - Returns the reply via `Respond Chatbot`.

```mermaid
flowchart LR
  subgraph OR_Agent["OR & Supply Chain Assistant"]
    CT[When chat message received] --> AG[AI Agent]
    M1[Conversation Memory] -.-> AG
    L1[OpenRouter: nemotron-3-ultra] -.-> AG
    AG --> IF1{Is OR Action Needed?}
    IF1 -->|No| DC[Direct Chat Reply]
    IF1 -->|Yes| PP[Parse & Prepare OR Payload] --> OR[Call OR Engine Docker] --> FM[Format Solver Result Arabic]
  end

  subgraph Store_Bot["Customer Store Chatbot"]
    WH[POST /webhook/chatbot] --> SA[Store Assistant]
    M2[Conversation Memory1] -.-> SA
    L2[OpenRouter: gpt-4o-mini] -.-> SA
    T1[Check Live Stock And Price] -.-> SA
    T2[Get a product in Shopify] -.-> SA
    SA --> RS[Respond Chatbot]
  end

  ERR[On Workflow Error] --> TG[Alert Team On Error]
```

---

## Node Inventory

| Node Name | Type | Version | Credentials | Role |
| :--- | :--- | :---: | :--- | :--- |
| `When chat message received` | `@n8n/n8n-nodes-langchain.chatTrigger` | 1.1 | â€” | Chat trigger for OR assistant |
| `AI Agent` | `@n8n/n8n-nodes-langchain.agent` | 3.1 | â€” | OR & Supply Chain AI assistant |
| `OpenRouter Chat Model` | `@n8n/n8n-nodes-langchain.lmChatOpenRouter` | 1 | `openRouterApi` | `nvidia/nemotron-3-ultra-550b-a55b:free` |
| `Conversation Memory` | `@n8n/n8n-nodes-langchain.memoryBufferWindow` | 1.2 | â€” | Buffer window memory for OR agent |
| `Is OR Action Needed?` | `n8n-nodes-base.if` | 1 | â€” | Branches between direct reply and OR solver |
| `Direct Chat Reply (No OR)` | `n8n-nodes-base.set` | 3.4 | â€” | Formats non-OR chat response |
| `Parse & Prepare OR Payload` | `n8n-nodes-base.code` | 2 | â€” | Prepares solver URL & payload (2714 chars JS) |
| `Call OR Engine (Docker)` | `n8n-nodes-base.httpRequest` | 4.2 | â€” | `POST ={{ $json.url }}` to Docker OR engine |
| `Format Solver Result (Arabic)` | `n8n-nodes-base.code` | 2 | â€” | Formats solver output in Arabic (3524 chars JS) |
| `Webhook` | `n8n-nodes-base.webhook` | 2.2 | â€” | `POST /webhook/chatbot` |
| `Store Assistant` | `@n8n/n8n-nodes-langchain.agent` | 3.1 | â€” | Customer-facing Shopify assistant |
| `OpenRouter Chat Model1` | `@n8n/n8n-nodes-langchain.lmChatOpenRouter` | 1 | `openRouterApi` | `openai/gpt-4o-mini` |
| `Conversation Memory1` | `@n8n/n8n-nodes-langchain.memoryBufferWindow` | 1.4 | â€” | Buffer window memory for Store Assistant |
| `Check Live Stock And Price` | `n8n-nodes-base.shopifyTool` | 1 | `shopifyOAuth2Api` | Shopify `product:getAll` tool |
| `Get a product in Shopify` | `n8n-nodes-base.shopifyTool` | 1 | `shopifyOAuth2Api` | Shopify `product:get` tool |
| `Respond Chatbot` | `n8n-nodes-base.respondToWebhook` | 1.1 | â€” | Returns chatbot response to caller |
| `On Workflow Error` | `n8n-nodes-base.errorTrigger` | 1 | â€” | Captures workflow errors |
| `Alert Team On Error` | `n8n-nodes-base.telegram` | 1.2 | `telegramApi` | Sends error alert to Telegram |

## Sticky Notes
- **Sticky Note3:** `CUSTOMAR CHAT  BOT`
- **Sticky Note4:** `Taking disssuciun`

---

## OR Optimization Engine (Python Microservice)

The `Call OR Engine (Docker)` node posts to the `or-engine` Docker container (`127.0.0.1:8000` on the server, built from `/home/ubuntu/or-ai/or-engine`), which is included in [`./or-engine/`](./or-engine/):

- [`or-engine/app/main.py`](./or-engine/app/main.py) â€” FastAPI service exposing `GET /health`, `POST /optimize/transportation`, and `POST /optimize/lp`
- [`or-engine/app/schemas.py`](./or-engine/app/schemas.py) â€” Pydantic request/response models
- [`or-engine/app/solvers/transportation.py`](./or-engine/app/solvers/transportation.py) â€” Supply-chain transportation optimizer using PuLP (CBC Solver)
- [`or-engine/app/solvers/generic_lp.py`](./or-engine/app/solvers/generic_lp.py) â€” Generic Linear / Integer / MIP solver using PuLP (CBC Solver)
- [`or-engine/requirements.txt`](./or-engine/requirements.txt) & [`or-engine/Dockerfile`](./or-engine/Dockerfile) â€” Container build & Python dependencies

