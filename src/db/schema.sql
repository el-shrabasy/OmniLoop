-- =====================================================================
-- OmniLoop: Production PostgreSQL / Supabase Schema Definition
-- AI-Driven Supply Chain & E-Commerce Fulfillment Hub
-- =====================================================================

CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- 1. Customers & Historical Scoring
CREATE TABLE IF NOT EXISTS customers (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    full_name VARCHAR(255) NOT NULL,
    phone VARCHAR(32) NOT NULL UNIQUE,
    email VARCHAR(255),
    address_line TEXT NOT NULL,
    city VARCHAR(100) NOT NULL,
    zone_id VARCHAR(64),
    reliability_score INT DEFAULT 100 CHECK (reliability_score BETWEEN 0 AND 100),
    total_orders INT DEFAULT 0,
    successful_deliveries INT DEFAULT 0,
    rto_count INT DEFAULT 0,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 2. Inventory Items & Manufacturing Restocking Parameters
CREATE TABLE IF NOT EXISTS inventory_items (
    sku VARCHAR(64) PRIMARY KEY,
    title VARCHAR(255) NOT NULL,
    category VARCHAR(100) NOT NULL,
    variant_details JSONB DEFAULT '{}'::jsonb, -- e.g. {"color": "Navy Blue", "size": "L"}
    unit_cost NUMERIC(10, 2) NOT NULL, -- COGS
    retail_price NUMERIC(10, 2) NOT NULL,
    current_stock INT NOT NULL DEFAULT 0,
    reorder_threshold INT NOT NULL DEFAULT 20,
    standard_batch_qty INT NOT NULL DEFAULT 100,
    factory_lead_time_days INT NOT NULL DEFAULT 7,
    factory_email VARCHAR(255) NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 3. Couriers & Active Delivery Zones
CREATE TABLE IF NOT EXISTS couriers (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name VARCHAR(255) NOT NULL,
    provider_name VARCHAR(100) NOT NULL, -- e.g. 'Bosta', 'Aramex', 'Fleet'
    phone VARCHAR(32) NOT NULL,
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 4. Orders Lifecycle & Verification Status
DO $$ BEGIN
    CREATE TYPE order_status AS ENUM (
        'PENDING_VERIFICATION',
        'CONFIRMED',
        'PACKING',
        'DISPATCHED',
        'IN_TRANSIT',
        'DELIVERED',
        'RETURNED_TO_ORIGIN',
        'CANCELED'
    );
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

CREATE TABLE IF NOT EXISTS orders (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    order_number VARCHAR(64) UNIQUE NOT NULL,
    customer_id UUID NOT NULL REFERENCES customers(id) ON DELETE RESTRICT,
    status order_status DEFAULT 'PENDING_VERIFICATION',
    total_revenue NUMERIC(12, 2) NOT NULL,
    cogs_total NUMERIC(12, 2) NOT NULL,
    shipping_fee NUMERIC(10, 2) NOT NULL,
    ad_spend_allocated NUMERIC(10, 2) DEFAULT 0.00,
    packaging_cost NUMERIC(10, 2) DEFAULT 5.00,
    rto_sunk_cost NUMERIC(10, 2) DEFAULT 0.00,
    courier_id UUID REFERENCES couriers(id),
    tracking_number VARCHAR(128),
    current_zone VARCHAR(64),
    target_zone VARCHAR(64) NOT NULL,
    early_warning_sent BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 5. Order Line Items
CREATE TABLE IF NOT EXISTS order_items (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    order_id UUID NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
    sku VARCHAR(64) NOT NULL REFERENCES inventory_items(sku),
    quantity INT NOT NULL CHECK (quantity > 0),
    unit_price NUMERIC(10, 2) NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 6. Human-in-the-Loop (HITL) Exception Tickets
CREATE TABLE IF NOT EXISTS hitl_tickets (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    order_id UUID REFERENCES orders(id) ON DELETE CASCADE,
    severity VARCHAR(32) DEFAULT 'MEDIUM', -- 'LOW', 'MEDIUM', 'HIGH', 'CRITICAL'
    reason TEXT NOT NULL,
    transcript TEXT,
    is_resolved BOOLEAN DEFAULT FALSE,
    resolution_notes TEXT,
    resolved_by VARCHAR(128),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    resolved_at TIMESTAMP WITH TIME ZONE
);

-- 7. Factory Restock Purchase Orders (Autonomous POs)
CREATE TABLE IF NOT EXISTS purchase_orders (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    po_number VARCHAR(64) UNIQUE NOT NULL,
    sku VARCHAR(64) NOT NULL REFERENCES inventory_items(sku),
    quantity INT NOT NULL,
    unit_cost NUMERIC(10, 2) NOT NULL,
    total_amount NUMERIC(12, 2) NOT NULL,
    status VARCHAR(64) DEFAULT 'DISPATCHED_TO_FACTORY', -- 'DRAFT', 'DISPATCHED_TO_FACTORY', 'ACKNOWLEDGED', 'FULFILLED'
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 8. Customer Delivery & Quality Feedback
CREATE TABLE IF NOT EXISTS feedback_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    order_id UUID NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
    rating INT NOT NULL CHECK (rating BETWEEN 1 AND 5),
    feedback_text TEXT,
    target_team VARCHAR(64) NOT NULL, -- 'LOGISTICS_TEAM' or 'PRODUCT_MGMT'
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 9. Real-Time Net Profit View
CREATE OR REPLACE VIEW view_realtime_order_financials AS
SELECT 
    o.id AS order_id,
    o.order_number,
    o.status,
    o.total_revenue,
    o.cogs_total,
    o.shipping_fee,
    o.packaging_cost,
    o.ad_spend_allocated,
    o.rto_sunk_cost,
    CASE 
        WHEN o.status = 'DELIVERED' THEN 
            (o.total_revenue - (o.cogs_total + o.shipping_fee + o.packaging_cost + o.ad_spend_allocated))
        WHEN o.status = 'RETURNED_TO_ORIGIN' THEN 
            -(o.shipping_fee * 1.5 + o.packaging_cost + o.ad_spend_allocated)
        ELSE 0.00
    END AS net_profit
FROM orders o;

-- Indices for low-latency queries
CREATE INDEX IF NOT EXISTS idx_orders_status ON orders(status);
CREATE INDEX IF NOT EXISTS idx_orders_customer ON orders(customer_id);
CREATE INDEX IF NOT EXISTS idx_inventory_stock ON inventory_items(current_stock, reorder_threshold);
CREATE INDEX IF NOT EXISTS idx_hitl_unresolved ON hitl_tickets(is_resolved) WHERE is_resolved = FALSE;
