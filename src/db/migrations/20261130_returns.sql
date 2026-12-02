-- Apply to an existing OmniLoop schema, using psql autocommit (no BEGIN wrapper).
-- Return workflow storage. The Express sample still uses in-memory maps.
-- On existing installations, run enum additions outside an explicit transaction.
ALTER TYPE order_status ADD VALUE IF NOT EXISTS 'RETURN_REQUESTED';
ALTER TYPE order_status ADD VALUE IF NOT EXISTS 'RETURNED';

CREATE TABLE IF NOT EXISTS order_returns (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    order_id UUID NOT NULL UNIQUE REFERENCES orders(id) ON DELETE RESTRICT,
    return_id VARCHAR(128) NOT NULL UNIQUE,
    kind VARCHAR(32) NOT NULL CHECK (kind IN ('RTO', 'CUSTOMER_RETURN')),
    status VARCHAR(32) NOT NULL CHECK (status IN ('REQUESTED', 'RECEIVED', 'CLOSED')),
    reason TEXT NOT NULL CHECK (length(trim(reason)) > 0),
    original_status order_status NOT NULL,
    return_shipping_fee NUMERIC(10, 2) NOT NULL DEFAULT 0 CHECK (return_shipping_fee >= 0),
    refund_amount NUMERIC(12, 2) NOT NULL DEFAULT 0 CHECK (refund_amount >= 0),
    recovered_cogs NUMERIC(12, 2) NOT NULL DEFAULT 0 CHECK (recovered_cogs >= 0),
    refund_reference VARCHAR(256),
    requested_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    received_at TIMESTAMPTZ,
    closed_at TIMESTAMPTZ,
    CHECK ((status = 'REQUESTED' AND received_at IS NULL AND closed_at IS NULL)
        OR (status = 'RECEIVED' AND received_at IS NOT NULL AND closed_at IS NULL)
        OR (status = 'CLOSED' AND received_at IS NOT NULL AND closed_at IS NOT NULL
            AND refund_reference IS NOT NULL AND length(trim(refund_reference)) > 0)),
    CHECK (kind <> 'RTO' OR refund_amount = 0)
);

CREATE TABLE IF NOT EXISTS order_return_items (
    return_id UUID NOT NULL REFERENCES order_returns(id) ON DELETE CASCADE,
    sku VARCHAR(64) NOT NULL REFERENCES inventory_items(sku),
    quantity INT NOT NULL CHECK (quantity > 0),
    restock_quantity INT CHECK (restock_quantity BETWEEN 0 AND quantity),
    PRIMARY KEY (return_id, sku)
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
        WHEN r.received_at IS NOT NULL THEN
            (CASE WHEN r.kind = 'RTO' THEN 0 ELSE o.total_revenue - r.refund_amount END)
            - (o.cogs_total - r.recovered_cogs + o.shipping_fee + o.packaging_cost
                + o.ad_spend_allocated + r.return_shipping_fee)
        WHEN o.status::text = 'RETURNED_TO_ORIGIN' THEN
            -(o.shipping_fee + o.rto_sunk_cost + o.packaging_cost + o.ad_spend_allocated)
        WHEN o.status::text = 'CANCELED' THEN -o.ad_spend_allocated
        ELSE o.total_revenue - (o.cogs_total + o.shipping_fee + o.packaging_cost + o.ad_spend_allocated)
    END AS net_profit,
    CASE WHEN o.status::text = 'RETURNED_TO_ORIGIN' THEN 0
        ELSE o.total_revenue - CASE WHEN r.received_at IS NOT NULL THEN r.refund_amount ELSE 0 END
    END AS recognized_revenue,
    o.cogs_total - CASE WHEN r.received_at IS NOT NULL THEN r.recovered_cogs ELSE 0 END AS recognized_cogs
FROM orders o
LEFT JOIN order_returns r ON r.order_id = o.id;
