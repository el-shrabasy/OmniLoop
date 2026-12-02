# ?? OmniLoop: Autonomous AI-Driven Supply Chain & E-Commerce Fulfillment Hub

[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)
[![TypeScript](https://img.shields.io/badge/Language-TypeScript-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Node.js](https://img.shields.io/badge/Runtime-Node.js%20v20+-339933?logo=node.js&logoColor=white)](https://nodejs.org/)
[![PostgreSQL / Supabase](https://img.shields.io/badge/Database-PostgreSQL%20%2F%20Supabase-3ECF8E?logo=supabase&logoColor=white)](https://supabase.com/)
[![Architecture](https://img.shields.io/badge/Architecture-Event--Driven%20HITL-FF6B6B)](#system-architecture)
[![Graduation Project](https://img.shields.io/badge/Status-Active%20Development%20(Graduation%20Project)-8A2BE2)](#project-roadmap)

> **OmniLoop** functions as an **Autonomous "Virtual COO" (Chief Operating Officer)** for modern e-commerce enterprises, direct-to-consumer (D2C) brands, and manufacturing networks. It autonomously orchestrates the entire operational lifecycle between storefronts, warehouses, third-party logistics (3PL) couriers, and production factories through conversational verification agents, real-time geofenced delivery tracking, autonomous procurement engines, and a fault-tolerant **Human-in-the-Loop (HITL)** safeguard.

---

## ?? Table of Contents
1. [Executive Summary](#-executive-summary)
2. [Problem Statement & Proposed Solutions](#-problem-statement--proposed-solutions)
3. [End-to-End Operational Lifecycle: Medical Scrubs Case Study](#-end-to-end-operational-lifecycle-medical-scrubs-case-study)
4. [System Architecture](#-system-architecture)
5. [Core Functional Modules](#-core-functional-modules)
6. [Database Schema & Entity Model](#-database-schema--entity-model)
7. [Security & Enterprise Governance](#-security--enterprise-governance)
8. [Cost-Benefit Analysis (B2B Value Proposition)](#-cost-benefit-analysis-b2b-value-proposition)
9. [Project Roadmap & Delivery Milestones](#-project-roadmap--delivery-milestones)
10. [Local Development & Quick Start](#-local-development--quick-start)

---

## ?? Executive Summary

In traditional e-commerce and retail supply chains, operations are crippled by siloed systems:
- Storefront orders rarely communicate seamlessly with dynamic inventory.
- Fake or unverified orders leak massive capital in non-refundable two-way courier fees (Return-to-Origin / RTO).
- Couriers operate on opaque delivery windows, resulting in customer absence at the moment of handover.
- Raw material and finished-goods stockouts happen abruptly because restocking calculations rely on static batch queries rather than real-time sales velocity.

**OmniLoop** solves this through a unified, event-driven intelligence layer that:
- **Reduces human intervention by ~90%** across routine fulfillment steps.
- **Provides real-time 360° visibility** into live order statuses, active delivery zones, and real-time net margins.
- **Guarantees operational reliability** by routing ambiguous or anomalous edge cases directly to human support teams with complete audit context.

---

## ? Problem Statement & Proposed Solutions

| # | Critical Pain Point | Impact | OmniLoop Proposed Solution |
|---|---|---|---|
| **1** | **Fake & Spam Orders** | Substantial shipping losses, wasted packaging, and dead stock in transit. | **Smart Multi-Channel AI Confirmation Agent:** Immediate conversational verification (Voice/Chat) confirming item, size, variant, and geo-address before warehouse packaging. |
| **2** | **Customer Unavailability at Delivery** | Skyrocketing return rates (RTO) because customers are away when couriers arrive. | **Dynamic Geofenced Early Warning System:** Route segmented into sequential zones. Proactive SMS/Telegram alerts fire when the courier enters the customer's delivery quadrant (2–3 stops away). |
| **3** | **Siloed Sales, 3PL & Manufacturing** | Misaligned records, overselling, and inventory reconciliation delays. | **Real-Time Distributed Event Synchronization:** Instant bi-directional webhooks connect storefront checkout, 3PL dispatch APIs, and factory inventory pools. |
| **4** | **Stockouts of Best-Selling SKUs** | Lost revenue and missed advertising momentum on top-performing products. | **Autonomous Predictive Procurement Agent:** Continuous monitoring of sales velocity by SKU variant (e.g., color, size); automatically drafts or issues Factory Purchase Orders (POs) prior to threshold breach. |
| **5** | **AI Hallucinations & Complex Exceptions** | Customer frustration and broken workflows during ambiguous customer inquiries. | **Human-in-the-Loop (HITL) Protocol:** 90% full automation; anomalous sentiment, address conflicts, or low-confidence intents immediately escalate to a designated Telegram ops room with full transcript context. |
| **6** | **Opaque Net Profit & Financial Blindspots** | Delayed accounting and misleading gross revenue figures that hide high return fees and ad spend. | **Real-Time Interactive Financial BI:** Live net profit calculation deducting advertising spend (Meta/Google), product COGS, packaging, shipping, and return overhead dynamically. |

---

## ?? End-to-End Operational Lifecycle: Medical Scrubs Case Study

The following workflow exemplifies OmniLoop processing an order for a high-demand apparel item (e.g., **Medical Scrub Set - Navy Blue / Size L**):

```mermaid
sequenceDiagram
    autonumber
    actor Customer
    participant Storefront as E-Commerce Store
    participant OmniLoop as OmniLoop Core Engine
    participant ScoringDB as Customer Scoring DB
    participant AIAgent as Smart Confirmation Agent (Voice/Chat)
    participant Warehouse as 3PL / Warehouse API
    participant Courier as Courier Geofencing
    participant Factory as Factory Procurement
    actor OpsTeam as Human Ops (Telegram HITL)

    Customer->>Storefront: Places Order (Medical Scrub - Navy Blue / L)
    Storefront->>OmniLoop: Webhook: order.created
    OmniLoop->>ScoringDB: Evaluate Customer History & Scoring
    ScoringDB-->>OmniLoop: Reliability Score: 88/100 (Low Risk)
    
    rect rgb(30, 41, 59)
        note over OmniLoop, AIAgent: Autonomous Verification Stage
        OmniLoop->>AIAgent: Trigger Confirmation (WhatsApp/Voice)
        AIAgent->>Customer: "Hi! Confirm order for Navy Blue Scrub (Size L) to New Cairo?"
        Customer-->>AIAgent: "Yes, confirmed!"
        AIAgent-->>OmniLoop: Verification Status: CONFIRMED
    end

    alt Order Confirmed
        OmniLoop->>Warehouse: Route to Fulfillment & Generate Waybill
        Warehouse-->>OmniLoop: Assigned Tracking ID & Courier Route
    else Order Canceled / Address Ambiguous
        OmniLoop->>Storefront: Flag Canceled (Save Packaging & Courier Sunk Cost)
        OmniLoop->>OpsTeam: [HITL] Notify Human Support if assistance requested
    end

    rect rgb(15, 23, 42)
        note over Courier, Customer: Dynamic Delivery & Early Warning
        Courier->>OmniLoop: Courier reaches Waypoint 3 (Zone Entry)
        OmniLoop->>Customer: SMS/Telegram Alert: "Courier is in your zone! Arrival in ~20 mins."
        Courier->>Customer: Order Handed Over & Marked Delivered
        Courier-->>OmniLoop: Webhook: order.delivered
    end

    rect rgb(30, 41, 59)
        note over OmniLoop, OpsTeam: Feedback & Sentiment Triage
        OmniLoop->>Customer: Delivery Survey (1-5 Rating)
        Customer-->>OmniLoop: Rating: 3/5 ("Delivery driver was fast, but size runs slightly large")
        OmniLoop->>OmniLoop: Route Feedback: Size feedback -> Product Dev; Courier speed -> Logistics Log
    end

    rect rgb(15, 23, 42)
        note over OmniLoop, Factory: Predictive Inventory & Restocking
        OmniLoop->>OmniLoop: Analyze SKU Velocity (Navy Blue / L balance = 12 units, threshold = 25)
        OmniLoop->>Factory: Automated Purchase Order (PO-9482: 150 units Navy Blue / L)
    end
```

---

## ?? System Architecture

OmniLoop is constructed around an **Event-Driven Architecture (EDA)** with strict modular decoupling:

```
                               +--------------------------------+
                               ¦     Storefronts & Channels     ¦
                               ¦  Shopify | WooCommerce | Web   ¦
                               +--------------------------------+
                                               ¦ (Webhook / REST)
                                               ?
+----------------------------------------------------------------------------------------+
¦                                    OMNILOOP ENGINE                                     ¦
¦                                                                                        ¦
¦   +---------------------+      +---------------------+      +----------------------+   ¦
¦   ¦   Customer Scoring  ¦?----?¦  Verification Agent ¦?----?¦  Human-in-the-Loop   ¦   ¦
¦   ¦    & Fraud Filter   ¦      ¦    (Voice / Chat)   ¦      ¦    (Telegram Ops)    ¦   ¦
¦   +---------------------+      +---------------------+      +----------------------+   ¦
¦              ¦                            ¦                            ¦               ¦
¦              +----------------------------+----------------------------+               ¦
¦                                           ¦                                            ¦
¦   +---------------------+      +----------?----------+      +----------------------+   ¦
¦   ¦ Courier Zone Engine ¦?----?¦ 3PL Dispatch Router ¦?----?¦ Autonomous Inventory ¦   ¦
¦   ¦ & Proactive Alerts  ¦      ¦   & Waybill Hub     ¦      ¦  & Factory Restock   ¦   ¦
¦   +---------------------+      +---------------------+      +----------------------+   ¦
¦                                                                        ¦               ¦
¦   +--------------------------------------------------------------+     ¦               ¦
¦   ¦       Real-Time Financial & Net Margin Analytics Engine      ¦?----+               ¦
¦   +--------------------------------------------------------------+                     ¦
+----------------------------------------------------------------------------------------+
                                                ¦
                 +-------------------------------------------------------------+
                 ?                                                             ?
  +-----------------------------+                               +-----------------------------+
  ¦   PostgreSQL / Supabase     ¦                               ¦ Google Sheets Fast Connector¦
  ¦   (Production Relational)   ¦                               ¦    (Micro-SMB & Quick MVP)  ¦
  +-----------------------------+                               +-----------------------------+
```

---

## ?? Core Functional Modules

### 1. Customer Scoring & Fraud Mitigation Engine
- Calculates a dynamic reliability index (0 to 100) based on:
  - Historical delivery acceptance rates.
  - Previous RTO (Return-to-Origin) occurrences.
  - Geographical address accuracy.
- High-risk orders are flagged for mandatory upfront payment or two-tier identity validation.

### 2. Multi-Channel Conversational Confirmation Agent
- Communicates via voice telephony (Twilio / WebRTC) or messaging (WhatsApp Business API / Telegram).
- Captures affirmative confirmation, customer-requested reschedule dates, or immediate order cancellations.
- Extracts updated landmark and address notes using Natural Language Processing (NLP).

### 3. Dynamic Courier Zone Tracking & Proactive Alerts
- Divides courier transit routes into discrete delivery zones (Zones 1 through 5).
- Continuously ingests courier GPS coordinates or milestone check-ins.
- Triggers push notifications / SMS to the recipient when the driver crosses into their local delivery sector, significantly dropping failed delivery attempts.

### 4. Human-in-the-Loop (HITL) Exception Escalation
- Automated operations cover ~90% of all workflows.
- For unresolved edge cases (address ambiguities, customer escalations, hostile sentiment):
  - A real-time incident ticket is dispatched to an internal Telegram management room.
  - Contextual conversation transcripts and one-click resolution buttons (`Approve`, `Reschedule`, `Cancel`) enable instant human remediation.

### 5. Autonomous Factory Procurement & SKU Forecasting
- Tracks inventory burn rate against lead times per variant.
- Reorder threshold:
  $$\text{Reorder Point} = (\text{Daily Demand Rate} \times \text{Lead Time Days}) + \text{Safety Stock}$$
- Automatically formats and emails/API-dispatches official Purchase Orders (POs) to contract manufacturing facilities.

### 6. Real-Time Net Profit & Unit Economics Calculator
- Ingests gross order values and subtracts operational costs in real time:
  $$\text{Net Profit} = \text{Revenue} - (\text{COGS} + \text{Ad Spend} + \text{Packaging} + \text{Shipping Fee} + \text{RTO Overhead})$$
- Displays live unit economics on an interactive dashboard for immediate executive decision-making.

---

## ?? Database Schema & Entity Model

The core relational schema is designed for high-concurrency PostgreSQL / Supabase installations:

```sql
-- Customers & Historical Scoring
CREATE TABLE customers (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    full_name VARCHAR(255) NOT NULL,
    phone VARCHAR(32) NOT NULL UNIQUE,
    email VARCHAR(255),
    reliability_score INT DEFAULT 100,
    total_orders INT DEFAULT 0,
    successful_deliveries INT DEFAULT 0,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Orders & Verification Status
CREATE TYPE order_status AS ENUM (
    'PENDING_VERIFICATION', 'CONFIRMED', 'PACKING', 
    'DISPATCHED', 'IN_TRANSIT', 'DELIVERED', 'RETURNED', 'CANCELED'
);

CREATE TABLE orders (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    customer_id UUID REFERENCES customers(id),
    order_number VARCHAR(64) UNIQUE NOT NULL,
    total_amount NUMERIC(12, 2) NOT NULL,
    cogs_amount NUMERIC(12, 2) NOT NULL,
    shipping_fee NUMERIC(10, 2) NOT NULL,
    ad_spend_allocated NUMERIC(10, 2) DEFAULT 0.00,
    status order_status DEFAULT 'PENDING_VERIFICATION',
    delivery_address TEXT NOT NULL,
    delivery_zone VARCHAR(64),
    courier_id UUID,
    tracking_number VARCHAR(128),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Inventory & Autonomous Restocking
CREATE TABLE inventory_items (
    sku VARCHAR(64) PRIMARY KEY,
    name VARCHAR(255) NOT NULL,
    variant_details JSONB,
    current_stock INT NOT NULL,
    reorder_threshold INT NOT NULL,
    standard_batch_order INT NOT NULL,
    factory_lead_time_days INT NOT NULL,
    factory_contact_email VARCHAR(255)
);

-- Human-in-the-Loop Tickets
CREATE TABLE hitl_tickets (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    order_id UUID REFERENCES orders(id),
    severity VARCHAR(32) DEFAULT 'MEDIUM',
    reason TEXT NOT NULL,
    conversation_transcript TEXT,
    resolved BOOLEAN DEFAULT FALSE,
    resolved_by VARCHAR(128),
    resolved_at TIMESTAMP WITH TIME ZONE
);
```

---

## ?? Security & Enterprise Governance

- **Data In-Transit & At-Rest:** Strictly encrypted via **TLS 1.3 / HTTPS** and **AES-256**.
- **Webhook Integrity:** HMAC-SHA256 digital signature validation on all incoming orders and courier payloads.
- **Granular Access Control:** Role-Based Access Control (RBAC) with scoped API keys for external store endpoints, warehouse scanners, and manufacturing partners.
- **Privacy Compliance:** Personally Identifiable Information (PII) masked during third-party logging.

---

## ?? Cost-Benefit Analysis (B2B Value Proposition)

### For Startups & Growing SMBs:
- **Zero Heavy Overhead:** Replaces full-time customer confirmation phone agents with an autonomous 24/7 AI agent.
- **Drastic RTO Reduction:** Eliminates 30%–50% of return shipping expenses by filtering bad addresses and uncommitted buyers before packaging.
- **Rapid Time-to-Value:** Native support for Google Sheets ensures non-technical founders can deploy in hours.

### For Large Enterprises:
- **Agile Alternative to Legacy ERPs:** Bypasses cumbersome multimillion-dollar enterprise installations with modular microservices.
- **Capital Optimization:** Restocking algorithms prevent warehouse over-storage fees and capital stagnation in slow-moving inventory.
- **Executive Real-Time Insights:** Eliminates end-of-month financial reconciliation lag.

---

## ?? Project Roadmap & Delivery Milestones

- **Phase 1 (Target Delivery: December 1, 2026):**
  - [x] Architectural Specification & Data Modeling.
  - [x] Core Event Pipeline & Express/Fastify Server.
  - [x] Human-in-the-Loop (HITL) Telegram Escalation Bridge.
  - [x] AI Confirmation Agent Logic & Customer Scoring.
  - [ ] Exception Management Dashboard UI.

- **Phase 2:**
  - [ ] Dynamic Courier Waypoint & Zone Notification Engine.
  - [ ] Historical Customer Scoring & Delivery Reliability Machine Learning.
  - [ ] Multi-Carrier 3PL API Connectors (Bosta, Aramex, ShipBob).

- **Phase 3:**
  - [ ] Autonomous Factory Restocking & Predictive Demand Forecasting.
  - [ ] Real-Time Profitability & Financial Unit Economics Dashboard.
  - [ ] Enterprise ERP Connector Sync (SAP, Odoo).

---

## ?? Local Development & Quick Start

### Prerequisites
- **Node.js**: v20.x or higher
- **npm** or **pnpm**
- **Git**
- Supabase account (or local PostgreSQL) & Telegram Bot Token

### 1. Clone the Repository
```bash
git clone https://github.com/el-shrabasy/OmniLoop.git
cd OmniLoop
```

### 2. Install Dependencies
```bash
npm install
```

### 3. Environment Configuration
Copy the example environment template and configure your keys:
```bash
cp .env.example .env
```

### 4. Database Setup
Execute the PostgreSQL initialization script on your Supabase / PostgreSQL instance:
```bash
# Execute src/db/schema.sql in your Supabase SQL editor or psql console
```

### 5. Launch Development Server
```bash
npm run dev
```

---

## ?? Authors & Academic Attribution
- **Project Name:** OmniLoop — AI-Driven Supply Chain & Fulfillment Hub
- **Academic Context:** Senior Graduation Project Proposal (AI & Autonomous Systems Engineering)
- **Author:** Ahmed Hamed ([@el-shrabasy](https://github.com/el-shrabasy))
- **License:** Distributed under the [MIT License](LICENSE).

## Return Operations

Return requests, warehouse inspection, saleable stock restoration and manual refund confirmation are available in both the API and the n8n export. See [Return workflow setup, API examples and retry recovery](docs/RETURN_WORKFLOW.md). Regenerate the embedded shared logic with `npm run workflow:returns`.

## Staff returns portal

The [private hosted portal](https://omniloop-staff-returns.totalbasin1.chatgpt.site) lets staff request returns, record warehouse receipt, and confirm externally paid refunds. Each submission triggers authenticated n8n `POST /webhook/returns`; spreadsheet edits do not trigger it.

- [Portal source, setup and current limitations](apps/returns-portal/README.md)
- [Isolated n8n workflow export](apps/returns-portal/workflows/omniloop-staff-returns-v1.json)
- [Return lifecycle and ledger](docs/RETURN_WORKFLOW.md)

Google Sheets OAuth must be reconnected before live submissions. The hosted portal still depends on Docker n8n and its temporary scoped HTTPS bridge on the owner's Mac.
